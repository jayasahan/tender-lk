import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  buildSafeDiagnosticsExport,
  classifyReleaseAssets,
  CURRENT_APP_VERSION,
} from '../src/lib/desktopBridge';

describe('Tender LK v1.3.1 — Windows 11 Installation Hotfix, Recovery & Diagnostics', () => {
  it('configures desktop/package.json v1.3.1 with electron-builder v26, per-user NSIS, Portable & ZIP', () => {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), 'desktop/package.json'), 'utf8')) as {
      version: string;
      description: string;
      devDependencies: Record<string, string>;
      build: {
        appId: string;
        win: { target: Array<{ target: string }>; verifyUpdateCodeSignature?: boolean };
        nsis: Record<string, unknown>;
        portable: { artifactName: string };
        zip: { artifactName: string };
      };
    };

    expect(pkg.version).toBe('1.3.1');
    expect(CURRENT_APP_VERSION).toBe('1.3.1');
    expect(pkg.description.length).toBeLessThan(80);
    expect(pkg.devDependencies['electron-builder']).toMatch(/^\^?26\./);
    expect(pkg.build.appId).toBe('lk.tender.desktop');

    const targets = pkg.build.win.target.map((t) => t.target);
    expect(targets).toEqual(expect.arrayContaining(['nsis', 'portable', 'zip']));

    expect(pkg.build.nsis.perMachine).toBe(false);
    expect(pkg.build.nsis.allowElevation).toBe(false);
    expect(pkg.build.nsis.packElevateHelper).toBe(false);
    expect(pkg.build.nsis.deleteAppDataOnUninstall).toBe(false);
    expect(pkg.build.nsis.artifactName).toBe('TenderLK-Setup-x64.exe');
    expect(pkg.build.nsis.include).toBe('installer.nsh');
    expect(pkg.build.portable.artifactName).toBe('TenderLK-Portable-x64.exe');
    expect(pkg.build.zip.artifactName).toBe('TenderLK-Windows-x64.zip');
  });

  it('hardens desktop/installer.nsh with per-user default, task suspension, scoped shutdown, recovery & rollback', () => {
    const nsh = readFileSync(resolve(process.cwd(), 'desktop/installer.nsh'), 'utf8');
    expect(nsh).toContain('!macro customInit');
    expect(nsh).toContain('!macro customInstallMode');
    expect(nsh).toContain('!macro customUnInstallCheck');
    expect(nsh).toContain('!macro customCheckAppRunning');
    expect(nsh).toContain('!macro customInstall');
    expect(nsh).toContain('!macro customUnInstall');
    expect(nsh).toContain('setInstallModePerUser');
    expect(nsh).toContain('TenderLK-AutoCrawl-Slot1');
    expect(nsh).toContain('CloseMainWindow()');
    expect(nsh).toContain('STAGE=verify-critical-files STATUS=FAILED');
    expect(nsh).toContain('SetErrorLevel 2');
    expect(nsh).toContain('CodeIntegrity');
    expect(nsh).toContain('3077');
    // Must never delete user AppData
    expect(nsh).not.toMatch(/RMDir\s+\/r\s+"\$APPDATA/i);
  });

  it('classifies v1.3.1 Windows Setup, Portable EXE, and Extract-and-Run ZIP accurately', () => {
    const classified = classifyReleaseAssets([
      { name: 'TenderLK-Setup-x64.exe', size: 84_000_000, browser_download_url: 'https://example.test/setup.exe' },
      { name: 'TenderLK-Portable-x64.exe', size: 83_000_000, browser_download_url: 'https://example.test/portable.exe' },
      { name: 'TenderLK-Windows-x64.zip', size: 112_000_000, browser_download_url: 'https://example.test/win.zip' },
      { name: 'SHA256SUMS.txt', size: 700, browser_download_url: 'https://example.test/SHA256SUMS.txt' },
    ]);

    expect(classified.windowsInstaller?.name).toBe('TenderLK-Setup-x64.exe');
    expect(classified.windowsPortable?.name).toBe('TenderLK-Portable-x64.exe');
    expect(classified.windowsZip?.name).toBe('TenderLK-Windows-x64.zip');
    expect(classified.checksumsFile?.name).toBe('SHA256SUMS.txt');
  });

  it('exports secret-free diagnostics including Windows Code Integrity Event ID 3077 guidance', async () => {
    const report = await buildSafeDiagnosticsExport({ platformLabel: 'Windows 11 Desktop' });
    const serialized = JSON.stringify(report);
    expect(report.appVersion).toBe('1.3.1');
    expect(serialized).toContain('CodeIntegrity');
    expect(serialized).toContain('3077');
    expect(serialized).not.toMatch(/AIza[0-9A-Za-z_-]{10,}|github_pat_|ghp_/);
  });
});
