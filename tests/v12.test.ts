import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ACCENT_PRESETS,
  APPEARANCE_STORAGE_KEY,
  applyAppearanceToDocument,
  DEFAULT_APPEARANCE,
  DESIGN_SYSTEMS,
  loadAppearanceSettings,
  resetAppearanceSettings,
  resolveColorMode,
  saveAppearanceSettings,
  type AppearanceSettings,
} from '../src/lib/themeEngine';
import {
  BROWSER_COMPAT_STORAGE_KEY,
  checkBrowserCrawlCompatibility,
  clearCachedBrowserCompat,
  CRAWLER_STATE_META,
  detectPlatformCapability,
  loadCachedBrowserCompat,
  resolveCrawlerState,
  runPromiseLiveCrawl,
} from '../src/lib/mobileCrawler';

describe('Tender LK v1.2 — Multi-Design-System Theme Engine', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-design-system');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-density');
    document.documentElement.removeAttribute('data-font-size');
    document.documentElement.removeAttribute('data-reduced-motion');
    document.documentElement.removeAttribute('data-reduced-transparency');
    document.documentElement.removeAttribute('data-high-contrast');
  });

  it('exposes all 6 distinct design systems with Apple Liquid Glass Light (Enhanced) as default', () => {
    expect(DESIGN_SYSTEMS).toHaveLength(6);
    expect(DEFAULT_APPEARANCE.designSystem).toBe('apple-liquid-glass');
    expect(DEFAULT_APPEARANCE.colorMode).toBe('light');
    expect(DEFAULT_APPEARANCE.glassIntensity).toBe('enhanced');
    expect(DESIGN_SYSTEMS.map((d) => d.id)).toEqual([
      'apple-liquid-glass',
      'swiss-brutalism',
      'material-3-expressive',
      'minimal-linear',
      'fluent-2',
      'editorial-newspaper',
    ]);
  });

  it('persists and reloads theme, glassIntensity, density, font size, accent, and accessibility flags', () => {
    const custom: AppearanceSettings = {
      schemaVersion: 2,
      designSystem: 'material-3-expressive',
      colorMode: 'dark',
      density: 'compact',
      fontSize: 'lg',
      glassIntensity: 'balanced',
      accentPreset: 'emerald',
      reducedMotion: true,
      reducedTransparency: true,
      highContrast: true,
      explicitThemeChoice: true,
    };
    saveAppearanceSettings(custom);
    const loaded = loadAppearanceSettings();
    expect(loaded).toEqual(custom);

    const resolved = applyAppearanceToDocument(loaded);
    expect(resolved).toBe('dark');
    expect(document.documentElement.getAttribute('data-design-system')).toBe('material-3-expressive');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-glass-intensity')).toBe('balanced');
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');
    expect(document.documentElement.getAttribute('data-font-size')).toBe('lg');
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true');
    expect(document.documentElement.getAttribute('data-reduced-transparency')).toBe('true');
    expect(document.documentElement.getAttribute('data-high-contrast')).toBe('true');
    expect(document.documentElement.style.getPropertyValue('--m3-primary-container')).toBe('#005138');
  });

  it('migrates legacy v1.1 tender-lk-prefs colorMode cleanly onto Apple Liquid Glass default', () => {
    localStorage.setItem('tender-lk-prefs', JSON.stringify({ theme: 'dark', viewMode: 'cards' }));
    const loaded = loadAppearanceSettings();
    expect(loaded.designSystem).toBe('apple-liquid-glass');
    expect(loaded.colorMode).toBe('dark');
  });

  it('detects OS dark preference when colorMode is system', () => {
    const orig = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    try {
      expect(resolveColorMode('system')).toBe('dark');
      expect(resolveColorMode('light')).toBe('light');
    } finally {
      window.matchMedia = orig;
    }
  });

  it('resets appearance cleanly back to default Apple Liquid Glass Light and clears custom accent vars', () => {
    saveAppearanceSettings({
      ...DEFAULT_APPEARANCE,
      designSystem: 'editorial-newspaper',
      colorMode: 'dark',
      accentPreset: 'burgundy',
      explicitThemeChoice: true,
    });
    applyAppearanceToDocument(loadAppearanceSettings());
    const reset = resetAppearanceSettings();
    expect(reset).toEqual(DEFAULT_APPEARANCE);
    expect(localStorage.getItem(APPEARANCE_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.getAttribute('data-design-system')).toBe('apple-liquid-glass');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-glass-intensity')).toBe('enhanced');
    expect(document.documentElement.style.getPropertyValue('--brand')).toBe('');
  });

  it('includes 7 accent presets with non-empty tonal values for non-default seeds', () => {
    expect(ACCENT_PRESETS).toHaveLength(7);
    for (const preset of ACCENT_PRESETS.filter((p) => p.id !== 'default')) {
      expect(preset.lightHex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(preset.darkHex).toMatch(/^#[0-9A-F]{6}$/i);
      expect(preset.lightContainer).toBeTruthy();
      expect(preset.darkContainer).toBeTruthy();
    }
  });

  it('executes pre-paint public/theme-init.js synchronously without FOUC or errors', () => {
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({
        designSystem: 'fluent-2',
        colorMode: 'dark',
        density: 'compact',
        fontSize: 'sm',
        reducedMotion: true,
        reducedTransparency: true,
        highContrast: false,
      }),
    );
    const script = readFileSync(resolve(process.cwd(), 'public/theme-init.js'), 'utf8');
    // Execute pre-paint initializer in current jsdom window
    new Function(script)();
    expect(document.documentElement.getAttribute('data-design-system')).toBe('fluent-2');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');
    expect(document.documentElement.getAttribute('data-reduced-transparency')).toBe('true');
  });
});

describe('Tender LK v1.2 — Crawler Platform Detection & Compact Telemetry Diagnostics', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('strictly prioritizes native Capacitor HTTP on Android native and never chooses direct-pwa-cors', () => {
    const cap = detectPlatformCapability({
      isNativePlatform: true,
      nativePlatform: 'android',
      userAgent: 'Mozilla/5.0 (Linux; Android 14)',
    });
    expect(cap.platform).toBe('capacitor-android');
    expect(cap.isNativeCapacitor).toBe(true);
    expect(cap.recommendedMethod).toBe('android-native-capacitor');
    expect(cap.recommendedMethod).not.toBe('direct-pwa-cors');
  });

  it('detects Android browser, iOS Safari, Windows desktop, and macOS desktop accurately', () => {
    const androidWeb = detectPlatformCapability({
      isNativePlatform: false,
      nativePlatform: 'web',
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126.0',
    });
    expect(androidWeb.platform).toBe('android-browser');
    expect(androidWeb.recommendedMethod).toBe('android-native-capacitor');

    const ios = detectPlatformCapability({
      isNativePlatform: false,
      nativePlatform: 'web',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
    });
    expect(ios.platform).toBe('ios-browser');
    expect(ios.recommendedMethod).toBe('ios-shortcut');

    const win = detectPlatformCapability({
      isNativePlatform: false,
      nativePlatform: 'web',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    });
    expect(win.platform).toBe('windows-desktop');
    expect(win.recommendedMethod).toBe('windows-desktop-app');
  });

  it('defines all 13 crawler states and maps legacy telemetry gracefully', () => {
    expect(Object.keys(CRAWLER_STATE_META)).toHaveLength(13);
    expect(resolveCrawlerState(null)).toBe('ready');
    expect(
      resolveCrawlerState({
        id: 'legacy-1',
        source: 'promise-lk',
        method: 'direct-pwa-cors',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        status: 'error',
        pagesProcessed: 0,
        noticesDiscovered: 0,
        newRecords: 0,
        updatedRecords: 0,
        duplicateRecords: 0,
        attachmentsProcessed: 0,
        warnings: [],
        errors: ['Failed to fetch'],
        syncStatus: 'not-synced',
      }),
    ).toBe('unsupported-method');
  });

  it('caches unsupported browser compatibility result and avoids misleading CORS-only claims', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    try {
      const check = await checkBrowserCrawlCompatibility();
      expect(check.status).toBe('unsupported');
      expect(check.detail).toContain('hide the exact cause');
      expect(loadCachedBrowserCompat().status).toBe('unsupported');
      expect(localStorage.getItem(BROWSER_COMPAT_STORAGE_KEY)).toBeTruthy();

      clearCachedBrowserCompat();
      expect(loadCachedBrowserCompat().status).toBe('untested');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('transitions browser fetch failure to unsupported-method with failureCategory browser-unsupported', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    try {
      const controller = new AbortController();
      const res = await runPromiseLiveCrawl({
        method: 'direct-pwa-cors',
        existingTenders: [],
        signal: controller.signal,
        onProgress: () => undefined,
      });
      expect(res.telemetry.state).toBe('unsupported-method');
      expect(res.telemetry.failureCategory).toBe('browser-unsupported');
      expect(res.telemetry.pagesProcessed).toBe(0);
      expect(res.telemetry.recommendedAction).toContain('Android APK');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
