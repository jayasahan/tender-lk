import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type {
  CrawlExecutionMethod,
  CrawlFailureCategory,
  CrawlerState,
  CrawlRunTelemetry,
  TenderRecord,
} from '../types/tender';
import {
  assertOfficialProcurementUrl,
  mergeCrawledTenders,
  parsePromisePageUniversal,
  PROMISE_PUBLIC_URLS,
} from './crawlerCore';

export type DetectedPlatform =
  | 'capacitor-android'
  | 'android-browser'
  | 'ios-browser'
  | 'windows-desktop'
  | 'macos-desktop'
  | 'other-desktop';

export interface PlatformCapability {
  platform: DetectedPlatform;
  platformLabel: string;
  isNativeCapacitor: boolean;
  recommendedMethod: CrawlExecutionMethod;
  supportsDirectNativeCrawl: boolean;
  summary: string;
  recommendedNextAction: string;
}

export interface PlatformDetectionInput {
  isNativePlatform?: boolean;
  nativePlatform?: string;
  userAgent?: string;
  navigatorPlatform?: string;
  maxTouchPoints?: number;
}

export function detectPlatformCapability(override?: PlatformDetectionInput): PlatformCapability {
  const isNative =
    override?.isNativePlatform !== undefined
      ? override.isNativePlatform
      : typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  const nativePlatform =
    override?.nativePlatform !== undefined
      ? override.nativePlatform
      : typeof Capacitor !== 'undefined'
        ? Capacitor.getPlatform()
        : 'web';

  // Strictly prioritize native Capacitor HTTP engine inside the Android APK
  if (isNative && nativePlatform === 'android') {
    return {
      platform: 'capacitor-android',
      platformLabel: 'Tender LK Android App (Native)',
      isNativeCapacitor: true,
      recommendedMethod: 'android-native-capacitor',
      supportsDirectNativeCrawl: true,
      summary:
        'Native Android HTTP engine active (standard TLS validation, no browser CORS limit). Tap Crawl PROMISe Now to fetch public notices over your Sri Lankan mobile/Wi-Fi network.',
      recommendedNextAction: 'Tap Crawl PROMISe Now to run a native Sri Lankan network crawl.',
    };
  }

  const ua = override?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const navPlatform =
    override?.navigatorPlatform ?? (typeof navigator !== 'undefined' ? navigator.platform : '');
  const touchPoints =
    override?.maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0);

  if (/Android/i.test(ua)) {
    return {
      platform: 'android-browser',
      platformLabel: 'Android Mobile Browser (PWA)',
      isNativeCapacitor: false,
      recommendedMethod: 'android-native-capacitor',
      supportsDirectNativeCrawl: false,
      summary:
        'Mobile browsers cannot read cross-origin HTML from promise.lk unless the portal enables CORS headers. Use the free Tender LK Android APK for 1-tap native crawling over your Sri Lankan connection.',
      recommendedNextAction:
        'Install or open the Tender LK Android APK (tenderlk://crawl) for native crawling, or use Manual HTML Import.',
    };
  }

  if (/iPhone|iPad|iPod/i.test(ua) || (navPlatform === 'MacIntel' && touchPoints > 1)) {
    return {
      platform: 'ios-browser',
      platformLabel: 'iPhone / iPad (iOS Safari PWA)',
      isNativeCapacitor: false,
      recommendedMethod: 'ios-shortcut',
      supportsDirectNativeCrawl: false,
      summary:
        'iOS Safari restricts cross-origin reads from promise.lk. Run the free Apple Shortcut ("Tender LK Crawl PROMISe") over your Sri Lankan network and return directly for 1-tap clipboard import.',
      recommendedNextAction: 'Run the Apple Shortcut and tap Import from Clipboard (zero developer fees).',
    };
  }

  if (/Windows/i.test(ua)) {
    return {
      platform: 'windows-desktop',
      platformLabel: 'Windows Desktop Browser',
      isNativeCapacitor: false,
      recommendedMethod: 'windows-local',
      supportsDirectNativeCrawl: false,
      summary:
        'Standard desktop browsers cannot read promise.lk HTML if CORS is disabled. Use the optional Windows Local Crawler for automated Sri Lankan crawling or import saved PROMISe HTML/CSV files.',
      recommendedNextAction:
        'Run the optional Windows Local Crawler or save the official PROMISe page and use Manual Import.',
    };
  }

  if (/Macintosh|Mac OS/i.test(ua)) {
    return {
      platform: 'macos-desktop',
      platformLabel: 'macOS Desktop Browser',
      isNativeCapacitor: false,
      recommendedMethod: 'manual-fallback',
      supportsDirectNativeCrawl: false,
      summary:
        'Web browsers enforce same-origin rules when promise.lk does not send CORS headers. Open the official PROMISe portal to check connectivity, run the local CLI crawler, or import saved HTML/CSV.',
      recommendedNextAction:
        'Open promise.lk to verify access from your network, then use Manual HTML/CSV/JSON Import.',
    };
  }

  return {
    platform: 'other-desktop',
    platformLabel: 'Web Browser (PWA)',
    isNativeCapacitor: false,
    recommendedMethod: 'manual-fallback',
    supportsDirectNativeCrawl: false,
    summary:
      'Direct cross-origin browser crawling requires promise.lk to expose CORS headers. Use the Android APK, Apple Shortcut, Windows Local Crawler, or sanitized Manual Import.',
    recommendedNextAction:
      'Use the Android APK, Apple Shortcut, Windows Crawler, or Manual HTML/CSV/JSON Import.',
  };
}

export const CRAWLER_STATE_META: Record<
  CrawlerState,
  { label: string; badgeClass: string; isActive: boolean }
> = {
  ready: { label: 'Ready', badgeClass: 'badge-muted', isActive: false },
  'checking-compatibility': { label: 'Checking compatibility', badgeClass: 'badge-ai', isActive: true },
  connecting: { label: 'Connecting', badgeClass: 'badge-ai', isActive: true },
  'fetching-pages': { label: 'Fetching pages', badgeClass: 'badge-brand', isActive: true },
  parsing: { label: 'Parsing notices', badgeClass: 'badge-brand', isActive: true },
  'processing-attachments': { label: 'Processing attachments', badgeClass: 'badge-brand', isActive: true },
  validating: { label: 'Validating schema', badgeClass: 'badge-ai', isActive: true },
  completed: { label: 'Completed', badgeClass: 'badge-ok', isActive: false },
  'partial-success': { label: 'Partial success', badgeClass: 'badge-warn', isActive: false },
  'unsupported-method': { label: 'Unsupported in browser', badgeClass: 'badge-warn', isActive: false },
  'connection-failure': { label: 'Connection failure', badgeClass: 'badge-danger', isActive: false },
  'source-unavailable': { label: 'Source unavailable', badgeClass: 'badge-warn', isActive: false },
  cancelled: { label: 'Cancelled', badgeClass: 'badge-muted', isActive: false },
};

export function resolveCrawlerState(telemetry: CrawlRunTelemetry | null): CrawlerState {
  if (!telemetry) return 'ready';
  if (telemetry.state) return telemetry.state;
  switch (telemetry.status) {
    case 'idle':
      return 'ready';
    case 'running':
      return 'fetching-pages';
    case 'success':
      return 'completed';
    case 'partial':
      return 'partial-success';
    case 'cancelled':
      return 'cancelled';
    case 'error':
      return telemetry.method === 'direct-pwa-cors' ? 'unsupported-method' : 'connection-failure';
    default:
      return 'ready';
  }
}

export const BROWSER_COMPAT_STORAGE_KEY = 'tender-lk-browser-crawl-compat-v1';

export interface BrowserCompatCheck {
  status: 'untested' | 'supported' | 'unsupported';
  checkedAt: string | null;
  detail: string;
}

export function loadCachedBrowserCompat(): BrowserCompatCheck {
  try {
    const raw = localStorage.getItem(BROWSER_COMPAT_STORAGE_KEY);
    if (!raw) {
      return {
        status: 'untested',
        checkedAt: null,
        detail: 'Direct browser compatibility has not been tested in this browser yet.',
      };
    }
    const parsed = JSON.parse(raw) as Partial<BrowserCompatCheck>;
    if (parsed.status === 'supported' || parsed.status === 'unsupported') {
      return {
        status: parsed.status,
        checkedAt: typeof parsed.checkedAt === 'string' ? parsed.checkedAt : null,
        detail: typeof parsed.detail === 'string' ? parsed.detail : '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    status: 'untested',
    checkedAt: null,
    detail: 'Direct browser compatibility has not been tested in this browser yet.',
  };
}

export function saveCachedBrowserCompat(result: BrowserCompatCheck): void {
  try {
    localStorage.setItem(BROWSER_COMPAT_STORAGE_KEY, JSON.stringify(result));
  } catch {
    // ignore storage errors
  }
}

export function clearCachedBrowserCompat(): void {
  try {
    localStorage.removeItem(BROWSER_COMPAT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function checkBrowserCrawlCompatibility(
  signal?: AbortSignal,
): Promise<BrowserCompatCheck> {
  const targetUrl = PROMISE_PUBLIC_URLS[0];
  assertOfficialProcurementUrl(targetUrl, true);
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
      headers: { Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    });
    const result: BrowserCompatCheck = {
      status: res.ok ? 'supported' : 'unsupported',
      checkedAt: new Date().toISOString(),
      detail: res.ok
        ? `Browser CORS request succeeded (HTTP ${res.status}). Direct browser crawling is available.`
        : `Browser connected to promise.lk, but the portal returned HTTP ${res.status}.`,
    };
    saveCachedBrowserCompat(result);
    return result;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const result: BrowserCompatCheck = {
      status: 'unsupported',
      checkedAt: new Date().toISOString(),
      detail: `Direct browser fetch could not read ${targetUrl} (${rawMsg}). Browsers hide the exact cause of a failed cross-origin fetch — it may be missing CORS headers on promise.lk, DNS/network routing, or portal downtime. Open promise.lk directly to test network reachability, or use the Android APK / Apple Shortcut / Windows Crawler.`,
    };
    saveCachedBrowserCompat(result);
    return result;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}

export const ANDROID_APK_RELEASE_URL =
  'https://github.com/jayasahan/tender-lk/releases/latest';
export const ANDROID_DEEP_LINK_CRAWL = 'tenderlk://crawl';

export const IOS_SHORTCUT_NAME = 'Tender LK Crawl PROMISe';
export const IOS_SHORTCUT_RUN_URL = `shortcuts://run-shortcut?name=${encodeURIComponent(IOS_SHORTCUT_NAME)}`;

export const IOS_SHORTCUT_STEPS = [
  'Open Apple Shortcuts on your iPhone/iPad and tap "+" to create a Shortcut named "Tender LK Crawl PROMISe".',
  'Add action "URL" → enter https://www.promise.lk/',
  'Add action "Get Contents of URL" (uses your iPhone Sri Lankan mobile/Wi-Fi network directly, no CORS block).',
  'Add action "Copy to Clipboard" (copies the retrieved HTML page).',
  'Add action "Open URLs" → enter https://jayasahan.github.io/tender-lk/#/crawl?import=clipboard',
  'Save once! Now tapping "Launch Apple Shortcut" in Tender LK fetches PROMISe and brings you right back for 1-tap import.',
];

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

async function fetchUrlForCrawler(
  url: string,
  method: 'android-native-capacitor' | 'direct-pwa-cors',
  signal: AbortSignal,
): Promise<{ status: number; body: string }> {
  assertOfficialProcurementUrl(url, true);

  if (method === 'android-native-capacitor') {
    if (signal.aborted) throw new Error('Crawl cancelled by user.');
    const res = await CapacitorHttp.get({
      url,
      connectTimeout: 15000,
      readTimeout: 20000,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'TenderLK-Mobile/1.2 (+https://github.com/jayasahan/tender-lk)',
      },
    });
    const body = typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
    return { status: res.status, body };
  }

  // Method A: Genuine CORS-mode browser fetch (never uses opaque no-cors tricks)
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal.addEventListener('abort', onAbort, { once: true });
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      signal: controller.signal,
      headers: { Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' },
    });
    const body = await res.text();
    return { status: res.status, body };
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', onAbort);
  }
}

export interface RunPromiseCrawlOptions {
  method: 'android-native-capacitor' | 'direct-pwa-cors';
  existingTenders: TenderRecord[];
  maxPages?: number;
  signal: AbortSignal;
  onProgress: (telemetry: CrawlRunTelemetry) => void;
}

export async function runPromiseLiveCrawl(
  options: RunPromiseCrawlOptions,
): Promise<{
  telemetry: CrawlRunTelemetry;
  discoveredRecords: TenderRecord[];
  mergedLocalRecords: TenderRecord[];
}> {
  const startedAt = new Date().toISOString();
  const maxPages = Math.min(10, Math.max(1, options.maxPages ?? 6));
  const queue: string[] = [...PROMISE_PUBLIC_URLS];
  const visited = new Set<string>();
  const discovered: TenderRecord[] = [];
  let attachmentsProcessed = 0;
  let httpErrorCount = 0;
  let captchaHit = false;
  let failureCategory: CrawlFailureCategory | null = null;

  const telemetry: CrawlRunTelemetry = {
    id: `crawl-${Date.now()}`,
    source: 'promise-lk',
    method: options.method,
    startedAt,
    completedAt: null,
    status: 'running',
    state: options.method === 'direct-pwa-cors' ? 'checking-compatibility' : 'connecting',
    failureCategory: null,
    summaryMessage:
      options.method === 'direct-pwa-cors'
        ? 'Checking whether this browser can read public pages from promise.lk…'
        : 'Connecting to official PROMISe portal using native Android HTTPS…',
    recommendedAction: '',
    diagnostics: [`Execution method: ${options.method}`, `Seed URLs: ${PROMISE_PUBLIC_URLS.length}`],
    pagesProcessed: 0,
    noticesDiscovered: 0,
    newRecords: 0,
    updatedRecords: 0,
    duplicateRecords: 0,
    attachmentsProcessed: 0,
    warnings: [],
    errors: [],
    syncStatus: 'not-synced',
  };

  options.onProgress({ ...telemetry });

  const crawlChannel: TenderRecord['crawlChannel'] =
    options.method === 'android-native-capacitor' ? 'mobile-capacitor' : 'mobile-pwa';

  while (queue.length > 0 && telemetry.pagesProcessed < maxPages) {
    if (options.signal.aborted) {
      telemetry.status = 'cancelled';
      telemetry.state = 'cancelled';
      failureCategory = 'cancelled';
      telemetry.warnings.push('Crawl cancelled by user.');
      break;
    }

    const nextUrl = queue.shift()!;
    if (visited.has(nextUrl)) continue;
    visited.add(nextUrl);

    if (telemetry.pagesProcessed > 0) {
      await sleep(450); // conservative politeness interval
    }

    telemetry.state = telemetry.pagesProcessed === 0 ? 'connecting' : 'fetching-pages';
    telemetry.summaryMessage = `Requesting ${nextUrl}…`;
    options.onProgress({ ...telemetry });

    try {
      const { status, body } = await fetchUrlForCrawler(nextUrl, options.method, options.signal);
      telemetry.pagesProcessed++;
      telemetry.diagnostics?.push(`GET ${nextUrl} → HTTP ${status} (${body.length} bytes)`);

      if (status < 200 || status >= 400) {
        httpErrorCount++;
        telemetry.warnings.push(`${nextUrl} returned HTTP ${status}.`);
        options.onProgress({ ...telemetry });
        continue;
      }

      if (options.method === 'direct-pwa-cors' && telemetry.pagesProcessed === 1) {
        saveCachedBrowserCompat({
          status: 'supported',
          checkedAt: new Date().toISOString(),
          detail: `Browser CORS check succeeded with HTTP ${status}.`,
        });
      }

      telemetry.state = 'parsing';
      telemetry.summaryMessage = `Parsing procurement notices from ${nextUrl}…`;
      options.onProgress({ ...telemetry });

      const parsed = parsePromisePageUniversal(body, nextUrl, crawlChannel, new Date().toISOString());
      if (parsed.captchaDetected) {
        captchaHit = true;
        failureCategory = 'captcha-blocked';
        telemetry.errors.push(`CAPTCHA / anti-bot check detected on ${nextUrl}. Respected (not bypassed).`);
        telemetry.diagnostics?.push(`Stopped: anti-bot gate on ${nextUrl}`);
        options.onProgress({ ...telemetry });
        break;
      }
      if (parsed.loginRequired) {
        telemetry.warnings.push(`${nextUrl} requires vendor login (skipped; public notices only).`);
      }

      if (parsed.records.some((r) => r.attachments.length > 0)) {
        telemetry.state = 'processing-attachments';
        telemetry.summaryMessage = 'Indexing official document links…';
        options.onProgress({ ...telemetry });
      }

      for (const r of parsed.records) {
        discovered.push(r);
        attachmentsProcessed += r.attachments.length;
      }
      telemetry.warnings.push(...parsed.warnings);
      telemetry.noticesDiscovered = discovered.length;
      telemetry.attachmentsProcessed = attachmentsProcessed;

      for (const pagUrl of parsed.paginationLinks) {
        if (!visited.has(pagUrl) && queue.length < maxPages * 2) {
          queue.push(pagUrl);
        }
      }
      options.onProgress({ ...telemetry });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (options.signal.aborted) {
        telemetry.status = 'cancelled';
        telemetry.state = 'cancelled';
        failureCategory = 'cancelled';
        telemetry.warnings.push('Crawl cancelled by user.');
        break;
      }

      telemetry.diagnostics?.push(`ERROR ${nextUrl}: ${rawMsg}`);

      if (options.method === 'direct-pwa-cors') {
        failureCategory = 'browser-unsupported';
        const compatDetail = `Direct browser fetch could not read ${nextUrl} (${rawMsg}). Standard browsers cannot distinguish between missing CORS headers, DNS/routing blocks, or portal downtime on a failed cross-origin fetch.`;
        saveCachedBrowserCompat({
          status: 'unsupported',
          checkedAt: new Date().toISOString(),
          detail: compatDetail,
        });
        telemetry.errors.push(compatDetail);
        break; // fail fast without hammering additional URLs
      } else {
        failureCategory = 'network-connection';
        telemetry.errors.push(`Native network error reaching ${nextUrl}: ${rawMsg}`);
      }
      options.onProgress({ ...telemetry });
    }
  }

  telemetry.state = 'validating';
  telemetry.summaryMessage = 'Validating & deduplicating discovered records…';
  options.onProgress({ ...telemetry });

  const mergeRes = mergeCrawledTenders(options.existingTenders, discovered, new Date().toISOString());
  telemetry.newRecords = mergeRes.newCount;
  telemetry.updatedRecords = mergeRes.updatedCount;
  telemetry.duplicateRecords = mergeRes.duplicateCount;
  telemetry.completedAt = new Date().toISOString();
  telemetry.failureCategory = failureCategory;

  if (telemetry.status === 'cancelled') {
    telemetry.state = 'cancelled';
    telemetry.summaryMessage = 'Crawl cancelled by user before completion.';
    telemetry.recommendedAction = 'Tap Retry whenever you are ready to run again.';
  } else if (discovered.length > 0) {
    telemetry.status = telemetry.errors.length > 0 || httpErrorCount > 0 ? 'partial' : 'success';
    telemetry.state = telemetry.status === 'success' ? 'completed' : 'partial-success';
    telemetry.syncStatus = 'local-only';
    telemetry.summaryMessage = `Collected ${discovered.length} public PROMISe notice(s) across ${telemetry.pagesProcessed} page(s): ${telemetry.newRecords} new, ${telemetry.updatedRecords} updated, ${telemetry.duplicateRecords} unchanged.`;
    telemetry.recommendedAction =
      'Review local results on the Dashboard, summarize with Gemini, or open a reviewable GitHub PR to sync across devices.';
  } else if (failureCategory === 'browser-unsupported') {
    telemetry.status = 'error';
    telemetry.state = 'unsupported-method';
    telemetry.summaryMessage =
      'Direct browser crawling is unsupported for promise.lk in this web browser (cannot distinguish CORS restriction vs network unavailability).';
    telemetry.recommendedAction =
      'Open promise.lk in a browser tab to check portal availability, then use the Tender LK Android APK, Apple Shortcut, Windows Local Crawler, or Manual Import.';
  } else if (captchaHit) {
    telemetry.status = 'error';
    telemetry.state = 'source-unavailable';
    telemetry.summaryMessage = 'PROMISe presented an anti-bot verification check, so crawling stopped respectfully.';
    telemetry.recommendedAction = 'Open promise.lk directly in your browser and use sanitized Manual HTML Import.';
  } else if (telemetry.pagesProcessed === 0 && telemetry.errors.length > 0) {
    telemetry.status = 'error';
    telemetry.state = 'connection-failure';
    telemetry.summaryMessage =
      'Could not establish an HTTPS connection to promise.lk over the current network.';
    telemetry.recommendedAction =
      'Confirm you are on a Sri Lankan mobile/Wi-Fi network, open promise.lk directly to test reachability, and retry.';
  } else if (httpErrorCount > 0 && httpErrorCount === telemetry.pagesProcessed) {
    telemetry.status = 'error';
    telemetry.state = 'source-unavailable';
    telemetry.failureCategory = 'source-unavailable';
    telemetry.summaryMessage = 'PROMISe responded with HTTP error statuses on all public endpoints.';
    telemetry.recommendedAction = 'Check promise.lk status in your browser and try again later.';
  } else {
    telemetry.status = 'partial';
    telemetry.state = 'partial-success';
    telemetry.failureCategory = 'parser-mismatch';
    telemetry.summaryMessage =
      'Connected to promise.lk successfully, but zero public HTML tender tables matched the expected structure.';
    telemetry.recommendedAction =
      'Save the official public notices page from your browser and import it via Manual HTML/CSV/JSON Import.';
    telemetry.warnings.push(
      'Connection succeeded (HTTP 200), but parser found 0 structured rows — PROMISe markup may be client-rendered or updated.',
    );
  }

  options.onProgress({ ...telemetry });
  return {
    telemetry,
    discoveredRecords: discovered,
    mergedLocalRecords: mergeRes.changedRecords,
  };
}
