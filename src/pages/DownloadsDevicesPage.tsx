import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  ExternalLink,
  FileJson,
  Laptop,
  Package,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import {
  buildSafeDiagnosticsExport,
  classifyReleaseAssets,
  compareSemver,
  CURRENT_APP_VERSION,
  fetchLatestGitHubRelease,
  formatBytes,
  getDesktopBridge,
  GITHUB_RELEASES_WEB_URL,
  type DesktopDiagnosticsReport,
  type GitHubReleaseInfo,
} from '../lib/desktopBridge';
import {
  ANDROID_DEEP_LINK_CRAWL,
  detectPlatformCapability,
  IOS_SHORTCUT_RUN_URL,
  IOS_SHORTCUT_STEPS,
} from '../lib/mobileCrawler';
import { formatColomboDate } from '../lib/format';
import { BrandLogo } from '../components/BrandLogo';

interface DownloadsDevicesPageProps {
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onNavigate: (route: string) => void;
  onToast: (msg: string) => void;
}

export function DownloadsDevicesPage({
  canInstallPwa,
  onInstallPwa,
  onNavigate,
  onToast,
}: DownloadsDevicesPageProps) {
  const capability = detectPlatformCapability();
  const desktopBridge = getDesktopBridge();
  const [release, setRelease] = useState<GitHubReleaseInfo | null>(null);
  const [loadingRelease, setLoadingRelease] = useState(true);
  const [desktopDiag, setDesktopDiag] = useState<DesktopDiagnosticsReport | null>(null);

  const loadRelease = async () => {
    setLoadingRelease(true);
    try {
      const info = await fetchLatestGitHubRelease();
      setRelease(info);
    } finally {
      setLoadingRelease(false);
    }
  };

  useEffect(() => {
    void loadRelease();
    if (desktopBridge?.getDiagnostics) {
      void desktopBridge
        .getDiagnostics()
        .then(setDesktopDiag)
        .catch(() => setDesktopDiag(null));
    }
  }, [desktopBridge]);

  const handleExportDiagnostics = async () => {
    const report = await buildSafeDiagnosticsExport({
      platformLabel: capability.platformLabel,
    });
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tender-lk-diagnostics-v${CURRENT_APP_VERSION}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Exported secret-free diagnostics JSON.');
  };

  const artifacts = classifyReleaseAssets(release?.assets ?? []);
  const latestVersion = release?.tag_name?.replace(/^v/i, '') ?? CURRENT_APP_VERSION;
  const hasUpdate = release ? compareSemver(latestVersion, CURRENT_APP_VERSION) > 0 : false;
  const isSupersededV130Release = release?.tag_name === 'v1.3.0';

  const recommendedKey: 'windows' | 'macos' | 'ios' | 'android' =
    capability.platform === 'desktop-windows' || capability.platform === 'windows-desktop'
      ? 'windows'
      : capability.platform === 'desktop-macos' || capability.platform === 'macos-desktop'
        ? 'macos'
        : capability.platform === 'ios-browser'
          ? 'ios'
          : 'android';

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <BrandLogo variant="wordmark" size={28} />
            <span className="badge badge-brand">v1.6 Folded T Icons · PWA, Android &amp; Desktop</span>
          </div>
          <div className="page-eyebrow">01 // Cross-Platform Installation &amp; Releases</div>
          <h1 className="page-title">Downloads &amp; Devices</h1>
          <p className="page-subtitle">
            The <strong>cloud-hosted Tender LK PWA</strong> is the primary nationwide experience (requires zero installation and runs while your computer is off). Official <strong>v1.6 Folded T brand icons</strong> are integrated across PWA manifests, Android adaptive launchers, and Windows/macOS desktop resources. Optional local crawlers below remain available solely for direct Sri Lankan network access to <code>promise.lk</code>.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn" onClick={() => void loadRelease()} disabled={loadingRelease}>
            <RefreshCw size={14} className={loadingRelease ? 'spin' : ''} />
            {loadingRelease ? 'Checking Releases…' : 'Check for Updates'}
          </button>
          <button type="button" className="btn" onClick={() => void handleExportDiagnostics()}>
            <FileJson size={14} /> Export Diagnostics
          </button>
          <a
            className="btn"
            href={release?.html_url ?? GITHUB_RELEASES_WEB_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={14} /> GitHub Releases
          </a>
        </div>
      </div>

      {/* Live Release & Version Status Strip */}
      <section className="surface surface-padded" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span className="badge badge-brand">Detected: {capability.platformLabel}</span>
            <span className="badge badge-muted">App: v{CURRENT_APP_VERSION}</span>
            {release && (
              <span className={`badge ${hasUpdate ? 'badge-warn' : 'badge-ok'}`}>
                {hasUpdate ? `Update Available: ${release.tag_name}` : `Latest Release: ${release.tag_name}`}
              </span>
            )}
            {release?.published_at && (
              <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Released {formatColomboDate(release.published_at)}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {artifacts.checksumsFile && (
              <a
                className="btn btn-sm"
                href={artifacts.checksumsFile.browser_download_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ShieldCheck size={13} /> SHA-256 Checksums ({formatBytes(artifacts.checksumsFile.size)})
              </a>
            )}
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('crawl')}>
              <Play size={13} /> Crawl PROMISe Now
            </button>
          </div>
        </div>
      </section>

      {/* Windows Dedicated Full-Width Section (v1.3.1 Hotfix Formats + Recovery + Smart App Control) */}
      <section
        className="surface surface-padded"
        style={{
          marginBottom: 18,
          ...(recommendedKey === 'windows'
            ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 2px var(--brand-soft)' }
            : {}),
        }}
        data-testid="downloads-card-windows"
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Laptop size={19} color="var(--brand)" />
            <h2 style={{ margin: 0, fontSize: 17.5, fontFamily: 'var(--font-display)' }}>
              Windows 10 &amp; Windows 11 (x64) — v1.3.1 Hotfix
            </h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {recommendedKey === 'windows' && <span className="badge badge-brand">Recommended for This Device</span>}
            <span className="badge badge-ok">Per-User · No Admin Required</span>
            <span className="badge badge-warn">Unsigned · Zero-Cost Build</span>
          </div>
        </div>

        <div className="banner banner-warn" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>v1.3.0 Installer Superseded:</strong> The earlier <code>v1.3.0</code> Windows installer (
              <code>TenderLK-Setup.exe</code>) had defects on Windows 11 (false &ldquo;cannot be closed&rdquo; prompt,{' '}
              <code>Program Files</code> write error on <code>Uninstall Tender LK.exe</code>, and NSIS plugin DLL blocks).
              Use <strong>v1.3.1</strong> below — it installs per-user into{' '}
              <code>%LOCALAPPDATA%\Programs\Tender LK</code>, safely recovers incomplete <code>v1.3.0</code> installs,
              and preserves all private data in <code>%APPDATA%\Tender LK</code>.
            </div>
          </div>
        </div>

        {/* Three Official Windows Formats */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 12,
            marginBottom: 14,
          }}
        >
          {/* Format 1: Corrected Installer */}
          <div
            style={{
              padding: 13,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <strong style={{ fontSize: 13.5 }}>1. Per-User Installer</strong>
              <span className="badge badge-brand">Recommended</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              <code>TenderLK-Setup-x64.exe</code> — Installs into <code>%LOCALAPPDATA%\Programs\Tender LK</code> with
              Start Menu &amp; Desktop shortcuts, v1.3.0 recovery, clean uninstall, and optional graphical scheduler.
            </div>
            <div style={{ marginTop: 'auto' }}>
              {artifacts.windowsInstaller && !isSupersededV130Release ? (
                <a
                  className="btn btn-primary btn-sm"
                  href={artifacts.windowsInstaller.browser_download_url}
                  data-testid="download-windows-exe"
                  style={{ width: '100%' }}
                >
                  <Download size={14} /> Download Setup ({formatBytes(artifacts.windowsInstaller.size)})
                </a>
              ) : (
                <a
                  className="btn btn-primary btn-sm"
                  href={release?.html_url ?? GITHUB_RELEASES_WEB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ width: '100%' }}
                >
                  <ExternalLink size={14} /> View v1.3.1 Release
                </a>
              )}
            </div>
          </div>

          {/* Format 2: Extract-and-Run ZIP */}
          <div
            style={{
              padding: 13,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-hairline)',
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <strong style={{ fontSize: 13.5 }}>2. Extract &amp; Run ZIP</strong>
              <span className="badge badge-ok">No NSIS Installer</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              <code>TenderLK-Windows-x64.zip</code> — Zero installer plugins or uninstaller binary. Extract anywhere in
              your user folder and run <code>Tender LK.exe</code>. Best alternative if an installer fails.
            </div>
            <div style={{ marginTop: 'auto' }}>
              {artifacts.windowsZip ? (
                <a
                  className="btn btn-sm"
                  href={artifacts.windowsZip.browser_download_url}
                  data-testid="download-windows-zip"
                  style={{ width: '100%' }}
                >
                  <Archive size={14} /> Download ZIP ({formatBytes(artifacts.windowsZip.size)})
                </a>
              ) : (
                <a
                  className="btn btn-sm"
                  href={release?.html_url ?? GITHUB_RELEASES_WEB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ width: '100%' }}
                >
                  <Archive size={14} /> ZIP on GitHub Releases
                </a>
              )}
            </div>
          </div>

          {/* Format 3: Single-File Portable EXE */}
          <div
            style={{
              padding: 13,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-hairline)',
              background: 'var(--bg-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <strong style={{ fontSize: 13.5 }}>3. Portable Single EXE</strong>
              <span className="badge badge-muted">No Install</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              <code>TenderLK-Portable-x64.exe</code> — Single self-contained executable with integrated UI and local
              PROMISe crawler. Leaves no Program Files or uninstall registry footprint.
            </div>
            <div style={{ marginTop: 'auto' }}>
              {artifacts.windowsPortable ? (
                <a
                  className="btn btn-sm"
                  href={artifacts.windowsPortable.browser_download_url}
                  data-testid="download-windows-portable"
                  style={{ width: '100%' }}
                >
                  <Package size={14} /> Download Portable ({formatBytes(artifacts.windowsPortable.size)})
                </a>
              ) : (
                <a
                  className="btn btn-sm"
                  href={release?.html_url ?? GITHUB_RELEASES_WEB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ width: '100%' }}
                >
                  <Package size={14} /> Portable on GitHub Releases
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Windows 11 Smart App Control & Recovery Disclosure */}
        <details className="surface" style={{ padding: '10px 14px', marginBottom: 10 }}>
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Wrench size={14} /> Windows 11 Smart App Control Compatibility &amp; Failed v1.3.0 Recovery
          </summary>
          <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>
              <strong>Signing &amp; Smart App Control Honesty:</strong> Under Tender LK&apos;s $0 recurring cost model,
              Windows releases do not yet carry a paid Authenticode certificate. On Windows 11 devices where{' '}
              <strong>Smart App Control</strong> is in <em>Enforcement</em> mode, Windows may block unsigned binaries or
              installer DLLs regardless of format (Setup, Portable, or ZIP). Portable and ZIP builds solve installer
              file-lock/permission failures, not Smart App Control enforcement. Eligible free open-source signing via{' '}
              <strong>SignPath Foundation</strong> is documented in <code>docs/WINDOWS_SIGNING_REPORT.md</code>.{' '}
              <strong>Never disable Windows Defender, Smart App Control, SmartScreen, or antivirus protection.</strong>
            </div>
            <div>
              <strong>Inspecting Blocked Files (Event ID 3077):</strong> Open{' '}
              <code>Event Viewer → Applications and Services Logs → Microsoft → Windows → CodeIntegrity → Operational</code>{' '}
              and look for Event ID <code>3077</code> or <code>3033</code> to see the exact blocked file path.
            </div>
            <div>
              <strong>Recovering From a Failed v1.3.0 Install:</strong> Simply run <code>TenderLK-Setup-x64.exe</code>{' '}
              (v1.3.1). It automatically installs cleanly into <code>%LOCALAPPDATA%\Programs\Tender LK</code>, suspends
              any Tender LK scheduled tasks during setup, closes only Tender LK-owned processes, verifies critical files
              with rollback on failure, and writes a diagnostic log to <code>%LOCALAPPDATA%\Tender LK\install.log</code>{' '}
              while preserving your saved tenders, notes, profiles, and chats in <code>%APPDATA%\Tender LK</code>.
            </div>
          </div>
        </details>

        {desktopDiag && (
          <details className="surface" style={{ padding: '10px 14px', marginBottom: 10 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
              Live Desktop Diagnostics ({desktopDiag.installMode} · Signing: {desktopDiag.signingStatus})
            </summary>
            <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)', display: 'grid', gap: 4 }}>
              <div><strong>Version:</strong> v{desktopDiag.appVersion} (Electron {desktopDiag.electronVersion})</div>
              <div><strong>OS:</strong> {desktopDiag.osVersion} ({desktopDiag.arch})</div>
              <div><strong>Install Mode &amp; Path:</strong> {desktopDiag.installMode} — <code>{desktopDiag.installDir}</code></div>
              <div><strong>Last Installer Stage:</strong> {desktopDiag.lastInstallerStage} ({desktopDiag.lastInstallerStatus})</div>
              <div><strong>Authenticode Signature:</strong> {desktopDiag.signingStatus}{desktopDiag.signingSubject ? ` (${desktopDiag.signingSubject})` : ''}</div>
              {desktopDiag.lockedFileWarning && (
                <div style={{ color: 'var(--status-danger)' }}><strong>Locked File Warning:</strong> {desktopDiag.lockedFileWarning}</div>
              )}
              <div><strong>Install Log:</strong> <code>{desktopDiag.installLogPath}</code></div>
            </div>
          </details>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a className="btn btn-sm" href={ANDROID_DEEP_LINK_CRAWL}>
            Open Installed Desktop App
          </a>
          <button type="button" className="btn btn-sm" onClick={() => void handleExportDiagnostics()}>
            <FileJson size={13} /> Export Windows Diagnostics
          </button>
        </div>
      </section>

      {/* Other Platforms: macOS, iPhone/iPad, Android */}
      <div className="two-col-grid" style={{ marginBottom: 18 }}>
        {/* macOS */}
        <section
          className="surface surface-padded"
          style={recommendedKey === 'macos' ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 2px var(--brand-soft)' } : undefined}
          data-testid="downloads-card-macos"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Laptop size={18} color="var(--brand)" />
              <h2 style={{ margin: 0, fontSize: 16.5, fontFamily: 'var(--font-display)' }}>macOS (MacBook)</h2>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {recommendedKey === 'macos' && <span className="badge badge-brand">Recommended for This Device</span>}
              <span className="badge badge-muted">Apple Silicon &amp; Intel</span>
            </div>
          </div>

          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Unified macOS desktop app with native Sri Lankan PROMISe crawling, Keychain secret storage, and optional
            user-level LaunchAgent scheduling — plus the free Apple Shortcut option.
          </p>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
            <strong>Signing Disclosure:</strong> Built without a paid Apple Developer certificate (unsigned). If you
            prefer not to run unsigned desktop builds on macOS, use the free Apple Shortcut below. Never disable macOS
            Gatekeeper.
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {artifacts.macArm64Dmg && (
              <a className="btn btn-primary btn-sm" href={artifacts.macArm64Dmg.browser_download_url}>
                <Download size={14} /> Apple Silicon DMG ({formatBytes(artifacts.macArm64Dmg.size)})
              </a>
            )}
            {artifacts.macX64Dmg && (
              <a className="btn btn-sm" href={artifacts.macX64Dmg.browser_download_url}>
                <Download size={14} /> Intel Mac DMG ({formatBytes(artifacts.macX64Dmg.size)})
              </a>
            )}
            {!artifacts.macArm64Dmg && !artifacts.macX64Dmg && (
              <a
                className="btn btn-sm"
                href={release?.html_url ?? GITHUB_RELEASES_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={14} /> View macOS Release
              </a>
            )}
            <a className="btn btn-sm" href={IOS_SHORTCUT_RUN_URL}>
              <Play size={13} /> Run Apple Shortcut
            </a>
          </div>
        </section>

        {/* iPhone and iPad */}
        <section
          className="surface surface-padded"
          style={recommendedKey === 'ios' ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 2px var(--brand-soft)' } : undefined}
          data-testid="downloads-card-ios"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Smartphone size={18} color="var(--brand)" />
              <h2 style={{ margin: 0, fontSize: 16.5, fontFamily: 'var(--font-display)' }}>iPhone &amp; iPad</h2>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {recommendedKey === 'ios' && <span className="badge badge-brand">Recommended for This Device</span>}
              <span className="badge badge-ok">Free · No Dev Account</span>
            </div>
          </div>

          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Install the Tender LK PWA via Safari (<strong>Share → Add to Home Screen</strong>) and add the{' '}
            <strong>Tender LK — Crawl PROMISe</strong> Apple Shortcut.
          </p>

          <ol style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 12, color: 'var(--text-secondary)' }}>
            {IOS_SHORTCUT_STEPS.map((step, i) => (
              <li key={i} style={{ marginBottom: 3 }}>
                {step}
              </li>
            ))}
          </ol>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {artifacts.signedAppleShortcut ? (
              <a
                className="btn btn-primary btn-sm"
                href={artifacts.signedAppleShortcut.browser_download_url}
                data-testid="download-signed-shortcut"
              >
                <Download size={14} /> Add Apple Shortcut ({formatBytes(artifacts.signedAppleShortcut.size)})
              </a>
            ) : artifacts.unsignedAppleShortcut ? (
              <a className="btn btn-sm" href={artifacts.unsignedAppleShortcut.browser_download_url}>
                <Download size={14} /> Shortcut Blueprint (Requires Mac Signing)
              </a>
            ) : null}
            <a className="btn btn-primary btn-sm" href={IOS_SHORTCUT_RUN_URL}>
              <Play size={13} /> Run Crawler Shortcut
            </a>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('crawl?import=clipboard')}>
              Import Results
            </button>
          </div>
        </section>

        {/* Android */}
        <section
          className="surface surface-padded"
          style={recommendedKey === 'android' ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 2px var(--brand-soft)' } : undefined}
          data-testid="downloads-card-android"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Smartphone size={18} color="var(--ai-accent)" />
              <h2 style={{ margin: 0, fontSize: 16.5, fontFamily: 'var(--font-display)' }}>Android</h2>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {recommendedKey === 'android' && <span className="badge badge-brand">Recommended for This Device</span>}
              <span className="badge badge-ok">1-Tap Native Crawl</span>
            </div>
          </div>

          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Single-file Tender LK Android APK (<code>lk.tender.app</code>) using Android&apos;s native TLS-validating
            HTTP stack directly over your Sri Lankan mobile/Wi-Fi network.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {artifacts.androidApk ? (
              <a
                className="btn btn-primary btn-sm"
                href={artifacts.androidApk.browser_download_url}
                data-testid="download-android-apk"
              >
                <Download size={14} /> Download Android APK ({formatBytes(artifacts.androidApk.size)})
              </a>
            ) : (
              <a
                className="btn btn-primary btn-sm"
                href={release?.html_url ?? GITHUB_RELEASES_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Download size={14} /> Download Android APK
              </a>
            )}
            <a className="btn btn-sm" href={ANDROID_DEEP_LINK_CRAWL}>
              Open Native App
            </a>
            {canInstallPwa && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onInstallPwa();
                  onToast('Opened browser PWA installation prompt.');
                }}
              >
                Install Web PWA
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Zero-Cost Security & Integrity Guarantee */}
      <div className="banner banner-info">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 12.5 }}>
            <strong>Zero-Cost Distribution &amp; Integrity Guarantee:</strong> Every release artifact is compiled
            reproducibly on public GitHub Actions runners from <code>jayasahan/tender-lk</code> with published{' '}
            <code>SHA256SUMS.txt</code> checksums. Never disable Windows Defender, Smart App Control, SmartScreen, or
            macOS Gatekeeper — verify checksums or use the HTTPS PWA if your device enforces strict unsigned-binary
            policies.
          </div>
        </div>
      </div>

      <div className="banner banner-ok" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
          <CheckCircle2 size={16} />
          <span>
            Cloud procurement ingestion for Ministry of Finance Treasury &amp; World Bank Sri Lanka continues running
            automatically 3× daily (08:00, 12:00, 18:00 LKT) even when all your devices are switched off.
          </span>
        </div>
      </div>
    </div>
  );
}
