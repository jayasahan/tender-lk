import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import type { SourceRegistryEntry } from '../../src/types/tender.ts';

export type HttpFailureKind =
  | 'none'
  | 'dns'
  | 'tcp-timeout'
  | 'tls-error'
  | 'http-4xx'
  | 'http-5xx'
  | 'rate-limited'
  | 'parse-error'
  | 'robots-disallowed'
  | 'cooldown'
  | 'empty-result';

export interface HttpCacheEntry {
  etag?: string;
  lastModified?: string;
  checkedAt?: string;
}

export interface SafeFetchResult {
  ok: boolean;
  status: number;
  notModified: boolean;
  bodyText: string;
  buffer: Buffer;
  contentType: string;
  etag?: string;
  lastModified?: string;
  finalUrl: string;
  failureKind: HttpFailureKind;
  errorMessage: string | null;
}

export const USER_AGENT_V14 =
  'TenderLK/1.4 (+https://github.com/jayasahan/tender-lk; Sri Lanka Public Procurement Monitor)';

const DEFAULT_MAX_BYTES = 8 * 1024 * 1024; // 8 MB safety ceiling (prevents OOM on huge archives)
const hostLastRequestMs = new Map<string, number>();

export function isPrivateOrUnsafeIp(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    clean === 'localhost' ||
    clean === '::1' ||
    clean === '0.0.0.0' ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal')
  ) {
    return true;
  }
  const ipVer = net.isIP(clean);
  if (ipVer === 4) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }
  if (ipVer === 6) {
    if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80') || clean === '::') {
      return true;
    }
    if (clean.startsWith('::ffff:')) {
      return isPrivateOrUnsafeIp(clean.slice(7));
    }
  }
  return false;
}

export function buildAllowedHostSet(registry?: SourceRegistryEntry[]): Set<string> {
  const hosts = new Set<string>([
    'www.promise.lk',
    'promise.lk',
    'www.treasury.gov.lk',
    'treasury.gov.lk',
    'search.worldbank.org',
    'projects.worldbank.org',
    'documents.gov.lk',
    'epms.nprocom.gov.lk',
  ]);
  const list = registry ?? loadRegistryHostsSafe();
  for (const entry of list) {
    if (entry.state === 'restricted') continue;
    for (const u of [entry.officialWebsite, entry.listingUrl]) {
      try {
        const parsed = new URL(u);
        if (parsed.protocol === 'https:') hosts.add(parsed.hostname.toLowerCase());
      } catch {
        // ignore invalid URLs
      }
    }
  }
  return hosts;
}

function loadRegistryHostsSafe(): SourceRegistryEntry[] {
  try {
    const p = path.join(process.cwd(), 'config', 'sources.json');
    if (!fs.existsSync(p)) return [];
    return JSON.parse(fs.readFileSync(p, 'utf8')) as SourceRegistryEntry[];
  } catch {
    return [];
  }
}

export function assertSafeHttpsUrl(
  rawUrl: string,
  allowedHosts?: Set<string>,
  options?: { allowAnyPublicHttps?: boolean },
): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS URL: ${rawUrl}`);
  }
  const hostname = parsed.hostname.toLowerCase();
  if (isPrivateOrUnsafeIp(hostname)) {
    throw new Error(`Blocked private/loopback/unsafe host: ${hostname}`);
  }
  if (!options?.allowAnyPublicHttps && allowedHosts && !allowedHosts.has(hostname)) {
    throw new Error(`Blocked non-allowlisted host: ${hostname}`);
  }
  return parsed;
}

export function classifyFetchError(err: unknown): { kind: HttpFailureKind; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const causeCode = (err as { cause?: { code?: string } } | null)?.cause?.code ?? '';
  const combined = `${causeCode} ${msg}`.toUpperCase();

  if (combined.includes('ENOTFOUND') || combined.includes('EAI_AGAIN')) {
    return { kind: 'dns', message: `DNS lookup failed (${causeCode || msg})` };
  }
  if (
    combined.includes('UNABLE_TO_VERIFY_LEAF_SIGNATURE') ||
    combined.includes('CERT_') ||
    combined.includes('ERR_TLS_') ||
    combined.includes('ERR_SSL_') ||
    combined.includes('DEPTH_ZERO_SELF_SIGNED')
  ) {
    return { kind: 'tls-error', message: `TLS certificate verification failed (${causeCode || msg})` };
  }
  if (
    combined.includes('TIMEOUT') ||
    combined.includes('ABORT') ||
    combined.includes('UND_ERR_CONNECT_TIMEOUT') ||
    combined.includes('ECONNREFUSED') ||
    combined.includes('ECONNRESET') ||
    combined.includes('EHOSTUNREACH')
  ) {
    return { kind: 'tcp-timeout', message: `Connection timed out or reset (${causeCode || msg})` };
  }
  if (combined.includes('NON-HTTPS') || combined.includes('BLOCKED PRIVATE') || combined.includes('BLOCKED NON-ALLOWLISTED')) {
    return { kind: 'robots-disallowed', message: msg };
  }
  return { kind: 'tcp-timeout', message: msg };
}

async function readBoundedBuffer(res: Response, maxBytes: number): Promise<Buffer> {
  const clHeader = Number(res.headers.get('content-length') ?? '0');
  if (clHeader > maxBytes) {
    await res.body?.cancel().catch(() => undefined);
    throw new Error(`Response content-length ${clHeader} exceeds limit ${maxBytes}`);
  }
  if (!res.body || typeof res.body.getReader !== 'function') {
    const ab = await res.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new Error(`Response body ${ab.byteLength} exceeds limit ${maxBytes}`);
    }
    return Buffer.from(ab);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error(`Response exceeded max byte cap (${maxBytes} bytes)`);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

async function sleepMs(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export interface SafeFetchOptions {
  method?: 'GET' | 'POST';
  body?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  crawlDelayMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  allowedHosts?: Set<string>;
  allowAnyPublicHttps?: boolean;
  cacheEntry?: HttpCacheEntry;
}

export async function safeFetch(url: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? 15000;
  const maxRetries = options.maxRetries ?? 2;
  const crawlDelayMs = options.crawlDelayMs ?? 1000;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxRedirects = options.maxRedirects ?? 4;

  let lastFailure: { kind: HttpFailureKind; message: string } = { kind: 'tcp-timeout', message: 'Request failed' };

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let currentUrl = url;
    try {
      for (let hop = 0; hop <= maxRedirects; hop++) {
        const parsed = assertSafeHttpsUrl(currentUrl, options.allowedHosts, {
          allowAnyPublicHttps: options.allowAnyPublicHttps,
        });
        const host = parsed.hostname.toLowerCase();
        const lastTs = hostLastRequestMs.get(host) ?? 0;
        const waitMs = Math.max(0, crawlDelayMs - (Date.now() - lastTs));
        if (waitMs > 0) await sleepMs(waitMs);
        hostLastRequestMs.set(host, Date.now());

        const headers: Record<string, string> = {
          'User-Agent': USER_AGENT_V14,
          Accept: 'text/html,application/json,application/pdf,*/*;q=0.8',
          ...(options.headers ?? {}),
        };
        if (hop === 0 && options.method !== 'POST') {
          if (options.cacheEntry?.etag) headers['If-None-Match'] = options.cacheEntry.etag;
          if (options.cacheEntry?.lastModified) headers['If-Modified-Since'] = options.cacheEntry.lastModified;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        let res: Response;
        try {
          res = await fetch(currentUrl, {
            method: hop === 0 ? options.method ?? 'GET' : 'GET',
            body: hop === 0 ? options.body : undefined,
            headers,
            redirect: 'manual',
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }

        // Safe manual redirect check at every hop
        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get('location');
          if (!location) {
            return {
              ok: false,
              status: res.status,
              notModified: false,
              bodyText: '',
              buffer: Buffer.alloc(0),
              contentType: '',
              finalUrl: currentUrl,
              failureKind: 'http-4xx',
              errorMessage: `HTTP ${res.status} redirect without Location header`,
            };
          }
          const nextUrl = new URL(location, currentUrl).toString();
          assertSafeHttpsUrl(nextUrl, options.allowedHosts, {
            allowAnyPublicHttps: options.allowAnyPublicHttps,
          });
          currentUrl = nextUrl;
          continue;
        }

        if (res.status === 304) {
          return {
            ok: true,
            status: 304,
            notModified: true,
            bodyText: '',
            buffer: Buffer.alloc(0),
            contentType: res.headers.get('content-type') ?? '',
            etag: res.headers.get('etag') ?? options.cacheEntry?.etag,
            lastModified: res.headers.get('last-modified') ?? options.cacheEntry?.lastModified,
            finalUrl: currentUrl,
            failureKind: 'none',
            errorMessage: null,
          };
        }

        if (res.status === 429) {
          lastFailure = { kind: 'rate-limited', message: `HTTP 429 Too Many Requests` };
          break; // triggers backoff
        }

        if (res.status >= 500) {
          lastFailure = { kind: 'http-5xx', message: `HTTP ${res.status} ${res.statusText}` };
          break; // triggers retry
        }

        if (!res.ok) {
          return {
            ok: false,
            status: res.status,
            notModified: false,
            bodyText: '',
            buffer: Buffer.alloc(0),
            contentType: res.headers.get('content-type') ?? '',
            finalUrl: currentUrl,
            failureKind: 'http-4xx',
            errorMessage: `HTTP ${res.status} ${res.statusText}`,
          };
        }

        const buffer = await readBoundedBuffer(res, maxBytes);
        const contentType = res.headers.get('content-type') ?? '';
        const isBinary = contentType.includes('pdf') || contentType.includes('image/') || contentType.includes('octet-stream');
        return {
          ok: true,
          status: res.status,
          notModified: false,
          bodyText: isBinary ? '' : buffer.toString('utf8'),
          buffer,
          contentType,
          etag: res.headers.get('etag') ?? undefined,
          lastModified: res.headers.get('last-modified') ?? undefined,
          finalUrl: currentUrl,
          failureKind: 'none',
          errorMessage: null,
        };
      }
    } catch (err) {
      lastFailure = classifyFetchError(err);
      // Do not retry hard TLS or security blocks
      if (lastFailure.kind === 'tls-error' || lastFailure.kind === 'robots-disallowed') {
        return {
          ok: false,
          status: 0,
          notModified: false,
          bodyText: '',
          buffer: Buffer.alloc(0),
          contentType: '',
          finalUrl: currentUrl,
          failureKind: lastFailure.kind,
          errorMessage: lastFailure.message,
        };
      }
    }

    if (attempt < maxRetries) {
      const backoff = Math.min(6000, 700 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
      await sleepMs(backoff);
    }
  }

  return {
    ok: false,
    status: 0,
    notModified: false,
    bodyText: '',
    buffer: Buffer.alloc(0),
    contentType: '',
    finalUrl: url,
    failureKind: lastFailure.kind,
    errorMessage: lastFailure.message,
  };
}
