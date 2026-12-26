export interface DesktopScheduleConfig {
  enabled: boolean;
  runAtLogin: boolean;
  catchUpMissed: boolean;
  slots: string[];
  timezone: 'Asia/Colombo';
  lastAppliedAt: string | null;
  statusNote: string;
}

export interface DesktopScheduledCapture {
  url: string;
  capturedAt: string;
  status: number;
  html: string;
}

export interface DesktopDiagnosticsReport {
  generatedAt: string;
  appVersion: string;
  electronVersion: string;
  chromeVersion: string;
  nodeVersion: string;
  platform: string;
  arch: string;
  osRelease: string;
  osVersion: string;
  installMode: 'per-user' | 'per-machine' | 'portable' | 'zip-extract' | 'dev' | 'desktop-bundle' | string;
  installDir: string;
  userDataDir: string;
  installLogPath: string;
  lastInstallerStage: string;
  lastInstallerStatus: string;
  lockedFileWarning: string | null;
  legacyProgramFilesDetected: boolean;
  installLogTail: string[];
  signingStatus: string;
  signingSubject: string | null;
  startupErrors: string[];
  crawlerErrors: string[];
  codeIntegrityLogPath: string;
  codeIntegrityEventIds: number[];
  privacyNotice: string;
}

export interface TenderLkDesktopApi {
  isDesktop: boolean;
  platform: 'win32' | 'darwin' | 'linux' | string;
  arch: string;
  appVersion: string;
  fetchOfficialUrl: (url: string) => Promise<{ status: number; body: string; finalUrl: string }>;
  getDiagnostics?: () => Promise<DesktopDiagnosticsReport>;
  getScheduleConfig: () => Promise<DesktopScheduleConfig>;
  saveScheduleConfig: (
    config: Partial<DesktopScheduleConfig>,
  ) => Promise<{ ok: boolean; config: DesktopScheduleConfig }>;
  consumeScheduledCaptures: () => Promise<DesktopScheduledCapture[]>;
  getDesktopLogs: () => Promise<string[]>;
  checkForUpdates: () => Promise<GitHubReleaseInfo>;
  saveProtectedSecret: (key: 'gemini-api-key' | 'github-pat', value: string) => Promise<{ saved: boolean; reason?: string }>;
  loadProtectedSecret: (key: 'gemini-api-key' | 'github-pat') => Promise<string>;
  deleteProtectedSecret: (key: 'gemini-api-key' | 'github-pat') => Promise<boolean>;
  openExternalUrl: (url: string) => Promise<void>;
  onDeepLink: (callback: (route: string) => void) => () => void;
}

declare global {
  interface Window {
    tenderLkDesktop?: TenderLkDesktopApi;
  }
}

export const CURRENT_APP_VERSION = '1.5.0';
export const GITHUB_REPO_SLUG = 'jayasahan/tender-lk';
export const GITHUB_RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases/latest`;
export const GITHUB_RELEASES_WEB_URL = `https://github.com/${GITHUB_REPO_SLUG}/releases/latest`;

export function getDesktopBridge(): TenderLkDesktopApi | null {
  if (typeof window !== 'undefined' && window.tenderLkDesktop?.isDesktop) {
    return window.tenderLkDesktop;
  }
  return null;
}

export interface GitHubReleaseAsset {
  name: string;
  size: number;
  browser_download_url: string;
  content_type?: string;
  updated_at?: string;
}

export interface GitHubReleaseInfo {
  tag_name: string;
  name: string;
  published_at: string;
  html_url: string;
  body?: string;
  assets: GitHubReleaseAsset[];
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function compareSemver(a: string, b: string): number {
  const clean = (s: string) =>
    s
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const pa = clean(a);
  const pb = clean(b);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function fetchLatestGitHubRelease(): Promise<GitHubReleaseInfo | null> {
  const bridge = getDesktopBridge();
  if (bridge) {
    try {
      return await bridge.checkForUpdates();
    } catch {
      return null;
    }
  }
  try {
    const res = await fetch(GITHUB_RELEASES_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as GitHubReleaseInfo;
    if (data.assets && data.assets.length > 0) return data;
    try {
      const fbRes = await fetch(
        `https://api.github.com/repos/${GITHUB_REPO_SLUG}/releases/tags/v1.3.1`,
        { headers: { Accept: 'application/vnd.github+json' } },
      );
      if (fbRes.ok) {
        const fallback = (await fbRes.json()) as GitHubReleaseInfo;
        if (fallback.assets && fallback.assets.length > 0) {
          return { ...data, assets: fallback.assets };
        }
      }
    } catch {
      // ignore fallback network failure; return latest metadata as-is
    }
    return data;
  } catch {
    return null;
  }
}

export interface ClassifiedReleaseArtifacts {
  windowsInstaller: GitHubReleaseAsset | null;
  windowsPortable: GitHubReleaseAsset | null;
  windowsZip: GitHubReleaseAsset | null;
  macArm64Dmg: GitHubReleaseAsset | null;
  macX64Dmg: GitHubReleaseAsset | null;
  androidApk: GitHubReleaseAsset | null;
  signedAppleShortcut: GitHubReleaseAsset | null;
  unsignedAppleShortcut: GitHubReleaseAsset | null;
  checksumsFile: GitHubReleaseAsset | null;
}

export function classifyReleaseAssets(assets: GitHubReleaseAsset[]): ClassifiedReleaseArtifacts {
  const find = (re: RegExp) => assets.find((a) => re.test(a.name)) ?? null;
  return {
    windowsInstaller: find(/TenderLK-Setup-x64\.exe$/i) ?? find(/TenderLK-Setup\.exe$/i),
    windowsPortable: find(/TenderLK-Portable-x64\.exe$/i) ?? find(/Portable.*\.exe$/i),
    windowsZip: find(/TenderLK-Windows-x64\.zip$/i) ?? find(/Windows.*\.zip$/i),
    macArm64Dmg: find(/TenderLK-macOS-arm64\.dmg$/i),
    macX64Dmg: find(/TenderLK-macOS-x64\.dmg$/i),
    androidApk: find(/TenderLK-android\.apk$/i) ?? find(/\.apk$/i),
    signedAppleShortcut: find(/TenderLK-Crawl-PROMISe\.shortcut$/i),
    unsignedAppleShortcut: find(/TenderLK-Crawl-PROMISe-unsigned\.shortcut$/i),
    checksumsFile: find(/SHA256SUMS\.txt$/i),
  };
}

/**
 * Builds a privacy-safe, secret-free diagnostic JSON payload usable on both
 * the Web PWA and the Windows/macOS Desktop app. Never includes API keys,
 * GitHub PATs, private notes, business profiles, or chat messages.
 */
export async function buildSafeDiagnosticsExport(extra?: {
  platformLabel?: string;
  lastSyncAt?: string | null;
  totalTenders?: number;
}): Promise<Record<string, unknown>> {
  const bridge = getDesktopBridge();
  const desktopDiag = bridge?.getDiagnostics ? await bridge.getDiagnostics().catch(() => null) : null;
  return {
    product: 'Tender LK',
    exportedAt: new Date().toISOString(),
    appVersion: CURRENT_APP_VERSION,
    runtime: bridge ? 'desktop-electron' : 'web-pwa',
    platformLabel: extra?.platformLabel ?? (typeof navigator !== 'undefined' ? navigator.platform : 'unknown'),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    lastSyncAt: extra?.lastSyncAt ?? null,
    totalTenders: extra?.totalTenders ?? null,
    desktopDiagnostics: desktopDiag,
    windowsCodeIntegrityGuide: {
      eventViewerPath:
        'Event Viewer -> Applications and Services Logs -> Microsoft -> Windows -> CodeIntegrity -> Operational',
      relevantEventIds: [3077, 3033],
      note: 'Event ID 3077 indicates Windows Smart App Control / Code Integrity blocked an unsigned binary or DLL.',
    },
    privacyGuarantee:
      'Contains zero secrets, API keys, GitHub tokens, saved tenders, private notes, business profiles, or Gemini chat history.',
  };
}
