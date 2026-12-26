import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type {
  CrawlExecutionMethod,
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
  summary: string;
}

export function detectPlatformCapability(): PlatformCapability {
  const isNative = typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  const nativePlatform = typeof Capacitor !== 'undefined' ? Capacitor.getPlatform() : 'web';

  if (isNative && nativePlatform === 'android') {
    return {
      platform: 'capacitor-android',
      platformLabel: 'Tender LK Android App (Native)',
      isNativeCapacitor: true,
      recommendedMethod: 'android-native-capacitor',
      summary:
        'Native Android HTTP engine active — tap Crawl PROMISe Now to fetch public PROMISe notices directly over your Sri Lankan mobile/Wi-Fi connection.',
    };
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/Android/i.test(ua)) {
    return {
      platform: 'android-browser',
      platformLabel: 'Android Mobile Browser (PWA)',
      isNativeCapacitor: false,
      recommendedMethod: 'android-native-capacitor',
      summary:
        'Browsers restrict cross-origin reads from promise.lk unless CORS headers are enabled. Install the free Tender LK Android APK for 1-tap native crawling, or test direct PWA fetch / manual HTML import below.',
    };
  }
  if (/iPhone|iPad|iPod/i.test(ua) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return {
      platform: 'ios-browser',
      platformLabel: 'iPhone / iPad (iOS Safari PWA)',
      isNativeCapacitor: false,
      recommendedMethod: 'ios-shortcut',
      summary:
        'Use the free Apple Shortcut ("Tender LK Crawl PROMISe") to fetch promise.lk over your Sri Lankan mobile network and return results to Tender LK in 2 taps — no Apple Developer account required.',
    };
  }
  if (/Windows/i.test(ua)) {
    return {
      platform: 'windows-desktop',
      platformLabel: 'Windows Desktop Browser',
      isNativeCapacitor: false,
      recommendedMethod: 'windows-local',
      summary:
        'Try direct CORS probe, import saved PROMISe HTML/CSV, or install the optional Tender LK Windows Local Crawler for automated Sri Lankan desktop crawling.',
    };
  }
  if (/Macintosh|Mac OS/i.test(ua)) {
    return {
      platform: 'macos-desktop',
      platformLabel: 'macOS Desktop Browser',
      isNativeCapacitor: false,
      recommendedMethod: 'direct-pwa-cors',
      summary:
        'Test direct PWA fetch (if PROMISe enables CORS), run the CLI crawler locally, or use manual HTML/CSV/JSON import.',
    };
  }
  return {
    platform: 'other-desktop',
    platformLabel: 'Web Browser',
    isNativeCapacitor: false,
    recommendedMethod: 'direct-pwa-cors',
    summary: 'Supports direct CORS probe and sanitized HTML/CSV/JSON import.',
  };
}

export const ANDROID_APK_RELEASE_URL =
  'https://github.com/jayasahan/tender-lk/releases/latest';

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
        'User-Agent': 'TenderLK-Mobile/1.1 (+https://github.com/jayasahan/tender-lk)',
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

  const telemetry: CrawlRunTelemetry = {
    id: `crawl-${Date.now()}`,
    source: 'promise-lk',
    method: options.method,
    startedAt,
    completedAt: null,
    status: 'running',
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
      telemetry.warnings.push('Crawl cancelled by user.');
      break;
    }

    const nextUrl = queue.shift()!;
    if (visited.has(nextUrl)) continue;
    visited.add(nextUrl);

    if (telemetry.pagesProcessed > 0) {
      await sleep(450); // conservative politeness interval
    }

    try {
      const { status, body } = await fetchUrlForCrawler(nextUrl, options.method, options.signal);
      telemetry.pagesProcessed++;

      if (status < 200 || status >= 400) {
        telemetry.warnings.push(`${nextUrl} returned HTTP ${status}.`);
        options.onProgress({ ...telemetry });
        continue;
      }

      const parsed = parsePromisePageUniversal(body, nextUrl, crawlChannel, new Date().toISOString());
      if (parsed.captchaDetected) {
        telemetry.errors.push(`CAPTCHA / anti-bot check detected on ${nextUrl}. Respected (not bypassed).`);
        options.onProgress({ ...telemetry });
        break;
      }
      if (parsed.loginRequired) {
        telemetry.warnings.push(`${nextUrl} requires vendor login (skipped; public notices only).`);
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
        telemetry.warnings.push('Crawl cancelled by user.');
        break;
      }

      if (options.method === 'direct-pwa-cors') {
        telemetry.errors.push(
          `Direct browser fetch blocked or unreachable for ${nextUrl} (${rawMsg}). Standard browsers block cross-origin HTML reads when promise.lk omits CORS headers, or promise.lk may be unreachable on this network. Use the free Tender LK Android APK, Apple Shortcut (iOS), Windows Local Crawler, or Manual HTML Import.`,
        );
        break; // fail fast on browser CORS block instead of hammering 4 URLs
      } else {
        telemetry.errors.push(`${nextUrl}: ${rawMsg}`);
      }
      options.onProgress({ ...telemetry });
    }
  }

  const mergeRes = mergeCrawledTenders(options.existingTenders, discovered, new Date().toISOString());
  telemetry.newRecords = mergeRes.newCount;
  telemetry.updatedRecords = mergeRes.updatedCount;
  telemetry.duplicateRecords = mergeRes.duplicateCount;
  telemetry.completedAt = new Date().toISOString();

  if (telemetry.status !== 'cancelled') {
    if (discovered.length > 0) {
      telemetry.status = telemetry.errors.length > 0 ? 'partial' : 'success';
      telemetry.syncStatus = 'local-only';
    } else if (telemetry.errors.length > 0) {
      telemetry.status = 'error';
    } else {
      telemetry.status = 'partial';
      telemetry.warnings.push(
        'Connected to PROMISe, but zero public HTML tender tables matched the expected structure. You can save the public notices page in your browser and import it via Manual HTML Import.',
      );
    }
  }

  options.onProgress({ ...telemetry });
  return {
    telemetry,
    discoveredRecords: discovered,
    mergedLocalRecords: mergeRes.changedRecords,
  };
}
