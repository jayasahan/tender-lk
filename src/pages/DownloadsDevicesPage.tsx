import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  classifyReleaseAssets,
  compareSemver,
  CURRENT_APP_VERSION,
  fetchLatestGitHubRelease,
  formatBytes,
  GITHUB_RELEASES_WEB_URL,
  type GitHubReleaseInfo,
} from '../lib/desktopBridge';
import {
  ANDROID_DEEP_LINK_CRAWL,
  detectPlatformCapability,
  IOS_SHORTCUT_RUN_URL,
  IOS_SHORTCUT_STEPS,
} from '../lib/mobileCrawler';
import { formatColomboDate } from '../lib/format';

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
  const [release, setRelease] = useState<GitHubReleaseInfo | null>(null);
  const [loadingRelease, setLoadingRelease] = useState(true);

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
  }, []);

  const artifacts = classifyReleaseAssets(release?.assets ?? []);
  const latestVersion = release?.tag_name?.replace(/^v/i, '') ?? CURRENT_APP_VERSION;
  const hasUpdate = release ? compareSemver(latestVersion, CURRENT_APP_VERSION) > 0 : false;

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
          <div className="page-eyebrow">01 // Cross-Platform Installation &amp; Releases</div>
          <h1 className="page-title">Downloads &amp; Devices</h1>
          <p className="page-subtitle">
            One-click installation for Windows, macOS, iPhone, iPad, and Android — zero developer tools,
            zero PowerShell scripts, and $0 recurring costs.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn" onClick={() => void loadRelease()} disabled={loadingRelease}>
            <RefreshCw size={14} className={loadingRelease ? 'spin' : ''} />
            {loadingRelease ? 'Checking Releases…' : 'Check for Updates'}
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
            <span className="badge badge-muted">Installed: v{CURRENT_APP_VERSION}</span>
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

      {/* Four Clear Platform Sections */}
      <div className="two-col-grid" style={{ marginBottom: 18 }}>
        {/* 1. Windows */}
        <section
          className="surface surface-padded"
          style={recommendedKey === 'windows' ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 2px var(--brand-soft)' } : undefined}
          data-testid="downloads-card-windows"
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Laptop size={18} color="var(--brand)" />
              <h2 style={{ margin: 0, fontSize: 16.5, fontFamily: 'var(--font-display)' }}>Windows</h2>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {recommendedKey === 'windows' && <span className="badge badge-brand">Recommended for This Device</span>}
              <span className="badge badge-muted">Unsigned · Free</span>
            </div>
          </div>

          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Single-file desktop installer (<code>TenderLK-Setup.exe</code>) bundling the full Tender LK app, native
            Sri Lankan PROMISe crawler, Desktop &amp; Start Menu shortcuts, clean uninstall, and optional graphical
            scheduling (08:00, 12:00, 18:00 LKT + login catch-up). No Git, Node.js, or PowerShell commands needed.
          </p>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
            <div><strong>Compatibility:</strong> Windows 10 &amp; Windows 11 (64-bit, per-user install, no admin required)</div>
            <div>
              <strong>Status:</strong>{' '}
              {capability.platform === 'desktop-windows'
                ? 'Running inside Tender LK for Windows'
                : artifacts.windowsInstaller
                  ? `Available (${formatBytes(artifacts.windowsInstaller.size)})`
                  : 'Published with v1.3.0+ GitHub Releases'}
            </div>
            <div><strong>Signing:</strong> Unsigned open-source build (verify via SHA-256 checksum; Windows may display a reputation prompt for newly published freeware)</div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {artifacts.windowsInstaller ? (
              <a
                className="btn btn-primary btn-sm"
                href={artifacts.windowsInstaller.browser_download_url}
                data-testid="download-windows-exe"
              >
                <Download size={14} /> Download TenderLK-Setup.exe ({formatBytes(artifacts.windowsInstaller.size)})
              </a>
            ) : (
              <a
                className="btn btn-primary btn-sm"
                href={release?.html_url ?? GITHUB_RELEASES_WEB_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={14} /> View Windows Release
              </a>
            )}
            <a className="btn btn-sm" href={ANDROID_DEEP_LINK_CRAWL}>
              Open Installed App
            </a>
          </div>
        </section>

        {/* 2. macOS */}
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
            user-level LaunchAgent scheduling — plus the free Apple Shortcut option that needs zero app installation.
          </p>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 12 }}>
            <div><strong>Signing Disclosure:</strong> Built without a paid Apple Developer certificate (unsigned). If you prefer not to run unsigned desktop builds on macOS, use the free Apple Shortcut below. Never disable macOS Gatekeeper.</div>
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

        {/* 3. iPhone and iPad */}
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
            <strong>Tender LK — Crawl PROMISe</strong> Apple Shortcut (supports both direct fetch and Safari Share
            Sheet capture for JavaScript-rendered pages).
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
              <a
                className="btn btn-sm"
                href={artifacts.unsignedAppleShortcut.browser_download_url}
              >
                <Download size={14} /> Shortcut Blueprint (Requires Mac Signing)
              </a>
            ) : null}
            <a className="btn btn-primary btn-sm" href={IOS_SHORTCUT_RUN_URL}>
              <Play size={13} /> Run Crawler Shortcut
            </a>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate('crawl?import=clipboard')}
            >
              Import Results
            </button>
          </div>
          {!artifacts.signedAppleShortcut && (
            <p style={{ margin: '8px 0 0', fontSize: 11.5, color: 'var(--text-tertiary)' }}>
              Apple requires `.shortcut` files to be signed on macOS (`shortcuts sign -m anyone`) or shared via iCloud
              from an Apple Account before iOS imports them. See <code>docs/APPLE_SHORTCUT.md</code>.
            </p>
          )}
        </section>

        {/* 4. Android */}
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
            Download the single-file Tender LK Android APK (<code>lk.tender.app</code>). Uses Android&apos;s native
            TLS-validating HTTP stack directly over your Sri Lankan mobile/Wi-Fi network with zero Play Store fees
            and minimal <code>INTERNET</code> permission.
          </p>

          <ol style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 12, color: 'var(--text-secondary)' }}>
            <li>Tap <strong>Download Android APK</strong> below.</li>
            <li>Open the downloaded file and approve installation from your browser/files app.</li>
            <li>Open Tender LK and tap <strong>Crawl PROMISe Now</strong> (updates preserve all local data).</li>
          </ol>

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

      {/* Transparent Zero-Cost Security & Platform Disclosure */}
      <div className="banner banner-info">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <ShieldAlert size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 12.5 }}>
            <strong>Zero-Cost Distribution &amp; Integrity Guarantee:</strong> Every release artifact is compiled
            reproducibly on public GitHub Actions runners from <code>jayasahan/tender-lk</code> with published{' '}
            <code>SHA256SUMS.txt</code> checksums. Because Tender LK avoids paid code-signing certificates ($0/year),
            Windows and macOS installers are unsigned. Never disable SmartScreen, Gatekeeper, or antivirus software —
            verify checksums or use the PWA + Apple Shortcut if you prefer zero unsigned binaries.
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
