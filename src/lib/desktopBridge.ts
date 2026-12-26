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

export interface TenderLkDesktopApi {
  isDesktop: boolean;
  platform: 'win32' | 'darwin' | 'linux' | string;
  arch: string;
  appVersion: string;
  fetchOfficialUrl: (url: string) => Promise<{ status: number; body: string; finalUrl: string }>;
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

export const CURRENT_APP_VERSION = '1.3.0';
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
    return (await res.json()) as GitHubReleaseInfo;
  } catch {
    return null;
  }
}

export interface ClassifiedReleaseArtifacts {
  windowsInstaller: GitHubReleaseAsset | null;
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
    windowsInstaller: find(/TenderLK-Setup\.exe$/i) ?? find(/\.exe$/i),
    macArm64Dmg: find(/TenderLK-macOS-arm64\.dmg$/i),
    macX64Dmg: find(/TenderLK-macOS-x64\.dmg$/i),
    androidApk: find(/TenderLK-android\.apk$/i) ?? find(/\.apk$/i),
    signedAppleShortcut: find(/TenderLK-Crawl-PROMISe\.shortcut$/i),
    unsignedAppleShortcut: find(/TenderLK-Crawl-PROMISe-unsigned\.shortcut$/i),
    checksumsFile: find(/SHA256SUMS\.txt$/i),
  };
}
