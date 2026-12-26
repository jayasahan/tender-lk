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
import { getDesktopBridge } from './desktopBridge';

export type DetectedPlatform =
  | 'capacitor-android'
  | 'desktop-windows'
  | 'desktop-macos'
  | 'android-browser'
  | 'ios-browser'
  | 'windows-desktop'
  | 'macos-desktop'
  | 'other-desktop';

export interface PlatformCapability {
  platform: DetectedPlatform;
  platformLabel: string;
  isNativeCapacitor: boolean;
  isDesktopApp: boolean;
  recommendedMethod: CrawlExecutionMethod;
  supportsDirectNativeCrawl: boolean;
  summary: string;
  recommendedNextAction: string;
}

export interface PlatformDetectionInput {
  isNativePlatform?: boolean;
  nativePlatform?: string;
  desktopPlatform?: 'win32' | 'darwin' | 'linux' | null;
  userAgent?: string;
  navigatorPlatform?: string;
  maxTouchPoints?: number;
}

export function detectPlatformCapability(override?: PlatformDetectionInput): PlatformCapability {
  const desktopBridge = getDesktopBridge();
  const desktopPlatform =
    override?.desktopPlatform !== undefined
      ? override.desktopPlatform
      : desktopBridge
        ? desktopBridge.platform
        : null;

  if (desktopPlatform === 'win32') {
    return {
      platform: 'desktop-windows',
      platformLabel: 'Tender LK for Windows (Native Desktop)',
      isNativeCapacitor: false,
      isDesktopApp: true,
      recommendedMethod: 'windows-desktop-app',
      supportsDirectNativeCrawl: true,
      summary:
        'Native Windows HTTPS engine active (zero browser CORS limits, standard TLS validation). Click Crawl PROMISe Now to fetch public notices over your Sri Lankan connection.',
      recommendedNextAction: 'Click Crawl PROMISe Now or turn on optional automatic desktop scheduling below.',
    };
  }

  if (desktopPlatform === 'darwin') {
    return {
      platform: 'desktop-macos',
      platformLabel: 'Tender LK for macOS (Native Desktop)',
      isNativeCapacitor: false,
      isDesktopApp: true,
      recommendedMethod: 'macos-desktop-app',
      supportsDirectNativeCrawl: true,
      summary:
        'Native macOS HTTPS engine active (zero browser CORS limits, standard TLS validation). Click Crawl PROMISe Now to collect public notices over your Mac connection.',
      recommendedNextAction: 'Click Crawl PROMISe Now or configure optional user-level scheduling below.',
    };
  }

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
      isDesktopApp: false,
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
      isDesktopApp: false,
      recommendedMethod: 'android-native-capacitor',
      supportsDirectNativeCrawl: false,
      summary:
        'Download the free Tender LK Android app for 1-tap native PROMISe crawling over your Sri Lankan mobile or Wi-Fi connection.',
      recommendedNextAction:
        'Download the Tender LK Android APK or tap Open Installed App (tenderlk://crawl).',
    };
  }

  if (/iPhone|iPad|iPod/i.test(ua) || (navPlatform === 'MacIntel' && touchPoints > 1)) {
    return {
      platform: 'ios-browser',
      platformLabel: 'iPhone / iPad (iOS Safari PWA)',
      isNativeCapacitor: false,
      isDesktopApp: false,
      recommendedMethod: 'ios-shortcut',
      supportsDirectNativeCrawl: false,
      summary:
        'Run the free "Tender LK — Crawl PROMISe" Apple Shortcut over your iPhone Sri Lankan connection and return directly to import your new tenders.',
      recommendedNextAction: 'Tap Add iPhone Crawler once, then tap Crawl PROMISe Now whenever you want updates.',
    };
  }

  if (/Windows/i.test(ua)) {
    return {
      platform: 'windows-desktop',
      platformLabel: 'Windows Web Browser (PWA)',
      isNativeCapacitor: false,
      isDesktopApp: false,
      recommendedMethod: 'windows-desktop-app',
      supportsDirectNativeCrawl: false,
      summary:
        'Download the single-file Tender LK Windows installer (TenderLK-Setup.exe) for 1-click native PROMISe crawling and optional scheduling — no scripts, Git, or Node.js required.',
      recommendedNextAction:
        'Download TenderLK-Setup.exe from Downloads & Devices, or launch your installed app via tenderlk://crawl.',
    };
  }

  if (/Macintosh|Mac OS/i.test(ua)) {
    return {
      platform: 'macos-desktop',
      platformLabel: 'macOS Web Browser (PWA)',
      isNativeCapacitor: false,
      isDesktopApp: false,
      recommendedMethod: 'macos-desktop-app',
      supportsDirectNativeCrawl: false,
      summary:
        'Use the Tender LK macOS desktop app (Apple Silicon & Intel) or the free Apple Shortcut to crawl PROMISe over your Mac Sri Lankan connection.',
      recommendedNextAction:
        'Open Downloads & Devices for macOS DMG & Apple Shortcut options, or use Manual Import.',
    };
  }

  return {
    platform: 'other-desktop',
    platformLabel: 'Web Browser (PWA)',
    isNativeCapacitor: false,
    isDesktopApp: false,
    recommendedMethod: 'manual-fallback',
    supportsDirectNativeCrawl: false,
    summary:
      'Use the Android app, Windows installer, macOS app/Shortcut, or sanitized Manual Import to collect public PROMISe tenders over your Sri Lankan connection.',
    recommendedNextAction:
      'Open Downloads & Devices to install Tender LK on your phone or computer, or use Manual Import.',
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

export const IOS_SHORTCUT_NAME = 'Tender LK — Crawl PROMISe';
export const IOS_SHORTCUT_RUN_URL = `shortcuts://run-shortcut?name=${encodeURIComponent(IOS_SHORTCUT_NAME)}`;

export const IOS_SHORTCUT_STEPS = [
  'Download "TenderLK-Crawl-PROMISe.shortcut" from Downloads & Devices (or create it once in Apple Shortcuts named "Tender LK — Crawl PROMISe").',
  'It fetches https://www.promise.lk/ over your iPhone/iPad Sri Lankan network (or captures a JavaScript-rendered page from Safari Share Sheet).',
  'It copies the public HTML to your clipboard safely (no credentials or large data in URLs) and opens Tender LK automatically.',
  'Tap "Import Crawl Results" in Tender LK to parse, deduplicate, and view your new tenders immediately.',
];

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

export type LiveCrawlTransportMethod =
  | 'android-native-capacitor'
  | 'windows-desktop-app'
  | 'macos-desktop-app'
  | 'direct-pwa-cors';

async function fetchUrlForCrawler(
  url: string,
  method: LiveCrawlTransportMethod,
  signal: AbortSignal,
): Promise<{ status: number; body: string }> {
  assertOfficialProcurementUrl(url, true);

  if (method === 'windows-desktop-app' || method === 'macos-desktop-app') {
    if (signal.aborted) throw new Error('Crawl cancelled by user.');
    const bridge = getDesktopBridge();
    if (!bridge) {
      throw new Error('Tender LK Desktop native runtime is not active in this window.');
    }
    const res = await bridge.fetchOfficialUrl(url);
    return { status: res.status, body: res.body };
  }

  if (method === 'android-native-capacitor') {
    if (signal.aborted) throw new Error('Crawl cancelled by user.');
    const res = await CapacitorHttp.get({
      url,
      connectTimeout: 15000,
      readTimeout: 20000,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': 'TenderLK-Mobile/1.3 (+https://github.com/jayasahan/tender-lk)',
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
  method: LiveCrawlTransportMethod;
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
    options.method === 'android-native-capacitor'
      ? 'mobile-capacitor'
      : options.method === 'windows-desktop-app' || options.method === 'macos-desktop-app'
        ? 'windows-local'
        : 'mobile-pwa';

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
