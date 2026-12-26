import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import {
  APPEARANCE_STORAGE_KEY,
  applyAppearanceToDocument,
  DEFAULT_APPEARANCE,
  loadAppearanceSettings,
} from '../src/lib/themeEngine';
import { detectPlatformCapability, IOS_SHORTCUT_NAME } from '../src/lib/mobileCrawler';
import {
  classifyReleaseAssets,
  compareSemver,
  formatBytes,
} from '../src/lib/desktopBridge';
import { runViewTransition } from '../src/lib/motion';

const require = createRequire(import.meta.url);
const desktopScheduler = require('../desktop/scheduler.cjs') as {
  buildWindowsTaskXml: (opts: {
    execPath: string;
    startBoundaryTime: string;
    runAtLogin: boolean;
    catchUpMissed: boolean;
  }) => string;
  buildMacLaunchAgentPlist: (
    config: { slots: string[]; runAtLogin: boolean },
    execPath: string,
    logPath: string,
  ) => string;
};

describe('Tender LK v1.3 — Liquid Glass Migration, Desktop Schedulers & Release Artifacts', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('migrates unmodified v1.2 Swiss Brutalism default cleanly to Apple Liquid Glass Light (Enhanced)', () => {
    // Simulate a v1.2 install that never explicitly chose a theme
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({
        designSystem: 'swiss-brutalism',
        colorMode: 'system',
        density: 'compact',
        fontSize: 'md',
        accentPreset: 'default',
        reducedMotion: false,
        reducedTransparency: false,
        highContrast: false,
      }),
    );
    const loaded = loadAppearanceSettings();
    expect(loaded.designSystem).toBe('apple-liquid-glass');
    expect(loaded.colorMode).toBe('light');
    expect(loaded.glassIntensity).toBe('enhanced');
    expect(loaded.density).toBe('compact'); // preserves other user tweaks
  });

  it('preserves intentionally selected user themes during v1.3 upgrade', () => {
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({
        designSystem: 'editorial-newspaper',
        colorMode: 'dark',
        density: 'comfortable',
        fontSize: 'md',
        accentPreset: 'burgundy',
      }),
    );
    const loaded = loadAppearanceSettings();
    expect(loaded.designSystem).toBe('editorial-newspaper');
    expect(loaded.colorMode).toBe('dark');

    // Explicit Swiss Brutalism selection is also preserved
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 2,
        designSystem: 'swiss-brutalism',
        colorMode: 'light',
        explicitThemeChoice: true,
      }),
    );
    expect(loadAppearanceSettings().designSystem).toBe('swiss-brutalism');
  });

  it('applies data-glass-intensity subtle, balanced, and enhanced cleanly on documentElement', () => {
    for (const intensity of ['subtle', 'balanced', 'enhanced'] as const) {
      applyAppearanceToDocument({ ...DEFAULT_APPEARANCE, glassIntensity: intensity });
      expect(document.documentElement.getAttribute('data-glass-intensity')).toBe(intensity);
    }
  });

  it('pre-paint theme-init.js defaults fresh installs to Apple Liquid Glass Light Enhanced', () => {
    const script = readFileSync(resolve(process.cwd(), 'public/theme-init.js'), 'utf8');
    new Function(script)();
    expect(document.documentElement.getAttribute('data-design-system')).toBe('apple-liquid-glass');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-glass-intensity')).toBe('enhanced');
  });

  it('detects Windows and macOS Electron native desktop runtimes with direct native crawling', () => {
    const winApp = detectPlatformCapability({ desktopPlatform: 'win32' });
    expect(winApp.platform).toBe('desktop-windows');
    expect(winApp.isDesktopApp).toBe(true);
    expect(winApp.recommendedMethod).toBe('windows-desktop-app');
    expect(winApp.supportsDirectNativeCrawl).toBe(true);

    const macApp = detectPlatformCapability({ desktopPlatform: 'darwin' });
    expect(macApp.platform).toBe('desktop-macos');
    expect(macApp.isDesktopApp).toBe(true);
    expect(macApp.recommendedMethod).toBe('macos-desktop-app');
    expect(macApp.supportsDirectNativeCrawl).toBe(true);
  });

  it('generates least-privilege Windows Task Scheduler XML and macOS LaunchAgent plist', () => {
    const xml = desktopScheduler.buildWindowsTaskXml({
      execPath: 'C:\\Users\\User\\AppData\\Local\\Programs\\Tender LK\\Tender LK.exe',
      startBoundaryTime: '08:00',
      runAtLogin: false,
      catchUpMissed: true,
    });
    expect(xml).toContain('<RunLevel>LeastPrivilege</RunLevel>');
    expect(xml).toContain('<StartWhenAvailable>true</StartWhenAvailable>');
    expect(xml).toContain('--headless-crawl');

    const plist = desktopScheduler.buildMacLaunchAgentPlist(
      { slots: ['08:00', '12:00', '18:00'], runAtLogin: true },
      '/Applications/Tender LK.app/Contents/MacOS/Tender LK',
      '/Users/user/Library/Application Support/Tender LK/launchagent.log',
    );
    expect(plist).toContain('lk.tender.crawler');
    expect(plist).toContain('<integer>18</integer>');
    expect(plist).toContain('--headless-crawl');
  });

  it('builds a credential-free Apple Shortcut plist named Tender LK — Crawl PROMISe', () => {
    expect(IOS_SHORTCUT_NAME).toBe('Tender LK — Crawl PROMISe');
    const plist = readFileSync(
      resolve(process.cwd(), 'shortcuts/TenderLK-Crawl-PROMISe-unsigned.shortcut'),
      'utf8',
    );
    expect(plist).toContain('is.workflow.actions.downloadurl');
    expect(plist).toContain('is.workflow.actions.setclipboard');
    expect(plist).toContain('https://www.promise.lk/');
    expect(plist).toContain('https://jayasahan.github.io/tender-lk/#/crawl?import=clipboard');
    expect(plist).not.toMatch(/AIza[0-9A-Za-z_-]{10,}|github_pat_|ghp_/);
  });

  it('classifies real GitHub Release assets and compares semver cleanly', () => {
    const classified = classifyReleaseAssets([
      { name: 'TenderLK-Setup.exe', size: 82_000_000, browser_download_url: 'https://example.test/win.exe' },
      { name: 'TenderLK-macOS-arm64.dmg', size: 95_000_000, browser_download_url: 'https://example.test/mac-arm.dmg' },
      { name: 'TenderLK-android.apk', size: 5_400_000, browser_download_url: 'https://example.test/app.apk' },
      { name: 'TenderLK-Crawl-PROMISe.shortcut', size: 14_000, browser_download_url: 'https://example.test/sc.shortcut' },
      { name: 'SHA256SUMS.txt', size: 600, browser_download_url: 'https://example.test/SHA256SUMS.txt' },
    ]);
    expect(classified.windowsInstaller?.name).toBe('TenderLK-Setup.exe');
    expect(classified.macArm64Dmg?.name).toBe('TenderLK-macOS-arm64.dmg');
    expect(classified.androidApk?.name).toBe('TenderLK-android.apk');
    expect(classified.signedAppleShortcut?.name).toBe('TenderLK-Crawl-PROMISe.shortcut');
    expect(classified.checksumsFile?.name).toBe('SHA256SUMS.txt');

    expect(compareSemver('1.3.0', '1.2.0')).toBeGreaterThan(0);
    expect(compareSemver('v1.3.0', '1.3.0')).toBe(0);
    expect(formatBytes(5_242_880)).toBe('5.00 MB');
  });

  it('runs runViewTransition immediately without delaying navigation when reducedMotion is enabled', () => {
    const spy = vi.fn();
    runViewTransition(spy, true);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
