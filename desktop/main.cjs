const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const { applyDesktopSchedule, defaultScheduleConfig } = require('./scheduler.cjs');

const APP_VERSION = '1.3.1';
const ALLOWED_CRAWL_HOSTS = new Set(['www.promise.lk', 'promise.lk']);
const PROMISE_SEED_URLS = [
  'https://www.promise.lk/',
  'https://www.promise.lk/eprocurement/notices',
  'https://www.promise.lk/eprocurement/tenders',
];

let mainWindow = null;
let pendingDeepLinkRoute = null;
const activeCrawlControllers = new Set();
const startupErrors = [];
const crawlerErrors = [];

function scrubSensitiveText(input) {
  return String(input || '')
    .replace(/AIza[0-9A-Za-z_-]{15,}/g, '[REDACTED_API_KEY]')
    .replace(/(github_pat_|ghp_|gho_|ghu_)[0-9A-Za-z_]{10,}/g, '[REDACTED_GITHUB_TOKEN]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
}

function getDataFile(filename) {
  return path.join(app.getPath('userData'), filename);
}

function appendLog(line) {
  try {
    const logFile = getDataFile('desktop.log');
    const stamp = new Date().toISOString();
    fs.appendFileSync(logFile, `[${stamp}] ${scrubSensitiveText(line)}\n`, 'utf8');
  } catch {
    // non-fatal
  }
}

function detectInstallMode() {
  if (process.defaultApp) return 'dev';
  if (process.env.PORTABLE_EXECUTABLE_FILE) return 'portable';
  const execDir = path.dirname(process.execPath).toLowerCase();
  if (process.platform === 'win32') {
    const localAppData = String(process.env.LOCALAPPDATA || '').toLowerCase();
    const programFiles = String(process.env.ProgramFiles || 'c:\\program files').toLowerCase();
    if (localAppData && execDir.startsWith(path.join(localAppData, 'programs').toLowerCase())) {
      return 'per-user';
    }
    if (execDir.startsWith(programFiles)) {
      return 'per-machine';
    }
    if (fs.existsSync(path.join(path.dirname(process.execPath), 'Uninstall Tender LK.exe'))) {
      return 'per-user';
    }
    return 'zip-extract';
  }
  return 'desktop-bundle';
}

function getInstallLogPath() {
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    return path.join(localAppData, 'Tender LK', 'install.log');
  }
  return getDataFile('desktop.log');
}

function parseInstallLogSummary(lines) {
  let lastStage = 'unknown';
  let lastStatus = 'unknown';
  let lockedFileWarning = null;
  let legacyProgramFilesDetected = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (line.includes('DETECTED_LEGACY_PROGRAM_FILES=')) legacyProgramFilesDetected = true;
    const stageMatch = line.match(/STAGE=([^\s]+)/);
    if (stageMatch) lastStage = stageMatch[1];
    const statusMatch = line.match(/STATUS=([^\s]+)/);
    if (statusMatch) lastStatus = statusMatch[1];
    if (line.includes('HANDLE_LOCK_WARNING:') || line.includes('MISSING=')) {
      lockedFileWarning = scrubSensitiveText(line);
    }
  }
  return { lastStage, lastStatus, lockedFileWarning, legacyProgramFilesDetected };
}

function checkWindowsSigningStatus(targetExe) {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve({ status: 'Unsigned (non-Windows)', signer: null });
      return;
    }
    const escaped = targetExe.replace(/'/g, "''");
    const cmd = `$s = Get-AuthenticodeSignature -FilePath '${escaped}'; "$($s.Status)|$($s.SignerCertificate.Subject)"`;
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', cmd],
      { windowsHide: true, timeout: 6000 },
      (err, stdout) => {
        if (err) {
          resolve({ status: 'Unavailable', signer: null });
          return;
        }
        const [statusRaw, signerRaw] = String(stdout || '').trim().split('|');
        resolve({
          status: statusRaw || 'NotSigned',
          signer: signerRaw ? scrubSensitiveText(signerRaw) : null,
        });
      },
    );
  });
}

async function collectDesktopDiagnostics() {
  const installLogPath = getInstallLogPath();
  let installLogTail = [];
  try {
    if (fs.existsSync(installLogPath)) {
      installLogTail = fs
        .readFileSync(installLogPath, 'utf8')
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .slice(-40)
        .map(scrubSensitiveText);
    }
  } catch {
    installLogTail = [];
  }

  const installSummary = parseInstallLogSummary(installLogTail);
  const signing = await checkWindowsSigningStatus(process.execPath);

  return {
    generatedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    electronVersion: process.versions.electron || 'unknown',
    chromeVersion: process.versions.chrome || 'unknown',
    nodeVersion: process.versions.node || 'unknown',
    platform: process.platform,
    arch: process.arch,
    osRelease: os.release(),
    osVersion: typeof os.version === 'function' ? os.version() : os.release(),
    installMode: detectInstallMode(),
    installDir: path.dirname(process.execPath),
    userDataDir: app.getPath('userData'),
    installLogPath,
    lastInstallerStage: installSummary.lastStage,
    lastInstallerStatus: installSummary.lastStatus,
    lockedFileWarning: installSummary.lockedFileWarning,
    legacyProgramFilesDetected: installSummary.legacyProgramFilesDetected,
    installLogTail,
    signingStatus: signing.status,
    signingSubject: signing.signer,
    startupErrors: startupErrors.slice(-15).map(scrubSensitiveText),
    crawlerErrors: crawlerErrors.slice(-15).map(scrubSensitiveText),
    codeIntegrityLogPath:
      'Event Viewer -> Applications and Services Logs -> Microsoft -> Windows -> CodeIntegrity -> Operational',
    codeIntegrityEventIds: [3077, 3033],
    privacyNotice:
      'Diagnostics exclude API keys, GitHub tokens, saved tenders, private notes, business profiles, and Gemini conversations.',
  };
}

function assertAllowedPromiseUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only official HTTPS procurement URLs are permitted.');
  }
  if (!ALLOWED_CRAWL_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Host "${parsed.hostname}" is outside the verified PROMISe allowlist.`);
  }
  return parsed.toString();
}

async function fetchPromiseNative(rawUrl) {
  const safeUrl = assertAllowedPromiseUrl(rawUrl);
  const controller = new AbortController();
  activeCrawlControllers.add(controller);
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(safeUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': `TenderLK-Desktop/${APP_VERSION} (${process.platform}; +https://github.com/jayasahan/tender-lk)`,
      },
    });
    assertAllowedPromiseUrl(res.url || safeUrl);
    const body = await res.text();
    appendLog(`Fetched ${safeUrl} -> HTTP ${res.status} (${body.length} bytes)`);
    return { status: res.status, body, finalUrl: res.url || safeUrl };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    crawlerErrors.push(`${new Date().toISOString()} ${safeUrl}: ${msg}`);
    appendLog(`Fetch error for ${safeUrl}: ${msg}`);
    throw new Error(msg);
  } finally {
    clearTimeout(timer);
    activeCrawlControllers.delete(controller);
  }
}

function cancelAllActiveCrawls() {
  for (const controller of activeCrawlControllers) {
    try {
      controller.abort();
    } catch {
      // ignore
    }
  }
  activeCrawlControllers.clear();
}

async function runHeadlessScheduledCrawl() {
  appendLog('Starting headless scheduled PROMISe crawl...');
  const captures = [];
  for (const url of PROMISE_SEED_URLS) {
    try {
      const res = await fetchPromiseNative(url);
      if (res.status >= 200 && res.status < 400 && res.body.length > 0) {
        captures.push({
          url: res.finalUrl,
          capturedAt: new Date().toISOString(),
          status: res.status,
          html: res.body.slice(0, 500000),
        });
      }
    } catch (err) {
      appendLog(`Headless crawl skipped ${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (captures.length > 0) {
    const file = getDataFile('scheduled-captures.json');
    let existing = [];
    try {
      if (fs.existsSync(file)) existing = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      existing = [];
    }
    const merged = [...captures, ...existing].slice(0, 12);
    fs.writeFileSync(file, JSON.stringify(merged, null, 2), 'utf8');
    appendLog(`Saved ${captures.length} scheduled capture(s) for automatic import on next launch.`);
  }
  app.quit();
}

function parseDeepLinkRoute(argvOrUrl) {
  const raw = Array.isArray(argvOrUrl)
    ? argvOrUrl.find((a) => typeof a === 'string' && a.startsWith('tenderlk://'))
    : argvOrUrl;
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase();
    if (host === 'crawl') return 'crawl';
    if (host === 'downloads') return 'downloads';
    if (host === 'appearance') return 'appearance';
    if (host === 'settings') return 'settings';
    if (host === 'gemini') return 'gemini';
    if (host === 'calendar') return 'calendar';
    return 'dashboard';
  } catch {
    return null;
  }
}

function dispatchDeepLink(route) {
  if (!route) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
    mainWindow.webContents.send('desktop:deepLink', route);
  } else {
    pendingDeepLinkRoute = route;
  }
}

function getSmokeReportArg() {
  const arg = process.argv.find((a) => a.startsWith('--smoke-report='));
  return arg ? arg.slice('--smoke-report='.length) : null;
}

const isSmokeTest = process.argv.includes('--smoke-test');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 380,
    minHeight: 620,
    show: !isSmokeTest,
    title: 'Tender LK — Sri Lankan Government Procurement Intelligence',
    backgroundColor: '#EEF3FA',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  const webIndex = path.join(__dirname, 'web', 'index.html');
  if (!fs.existsSync(webIndex)) {
    const msg = `Bundled UI entrypoint missing: ${webIndex}`;
    startupErrors.push(msg);
    appendLog(msg);
  }

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
    const msg = `Window did-fail-load (${errorCode}): ${errorDescription}`;
    startupErrors.push(msg);
    appendLog(msg);
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    const msg = `Renderer exited unexpectedly: ${details.reason}`;
    startupErrors.push(msg);
    appendLog(msg);
  });

  if (isSmokeTest) {
    const smokeTimeout = setTimeout(() => {
      appendLog('Smoke test timed out waiting for renderer load.');
      app.exit(1);
    }, 25000);

    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        const probe = await mainWindow.webContents.executeJavaScript(
          `(() => ({
            title: document.title,
            rootLen: (document.getElementById('root')?.innerText || '').trim().length,
            designSystem: document.documentElement.getAttribute('data-design-system'),
            hasDesktopBridge: Boolean(window.tenderLkDesktop && window.tenderLkDesktop.isDesktop),
            appVersion: window.tenderLkDesktop?.appVersion || null
          }))()`,
        );
        const diagnostics = await collectDesktopDiagnostics();
        const reportPath = getSmokeReportArg();
        const payload = { ok: probe.rootLen > 20 && probe.hasDesktopBridge, probe, diagnostics };
        if (reportPath) {
          fs.mkdirSync(path.dirname(reportPath), { recursive: true });
          fs.writeFileSync(reportPath, JSON.stringify(payload, null, 2), 'utf8');
        }
        clearTimeout(smokeTimeout);
        app.exit(payload.ok ? 0 : 1);
      } catch (err) {
        clearTimeout(smokeTimeout);
        appendLog(`Smoke test failed: ${err instanceof Error ? err.message : String(err)}`);
        app.exit(1);
      }
    });
  }

  mainWindow.loadFile(webIndex, pendingDeepLinkRoute ? { hash: `/${pendingDeepLinkRoute}` } : undefined);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

process.on('uncaughtException', (err) => {
  const msg = `uncaughtException: ${err instanceof Error ? err.message : String(err)}`;
  startupErrors.push(msg);
  appendLog(msg);
});

// Register tenderlk:// custom URL scheme (skip during portable/smoke runs to avoid stale registry entries)
if (!isSmokeTest && !process.env.PORTABLE_EXECUTABLE_FILE) {
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('tenderlk', process.execPath, [path.resolve(process.argv[1])]);
  } else {
    app.setAsDefaultProtocolClient('tenderlk');
  }
}

const isHeadless = process.argv.includes('--headless-crawl');

app.on('before-quit', () => {
  cancelAllActiveCrawls();
  appendLog('Tender LK Desktop shutting down cleanly.');
});

if (isHeadless) {
  app.whenReady().then(() => runHeadlessScheduledCrawl());
} else if (isSmokeTest) {
  app.whenReady().then(() => createWindow());
} else {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) {
    app.quit();
  } else {
    app.on('second-instance', (_event, argv) => {
      const route = parseDeepLinkRoute(argv) || 'dashboard';
      dispatchDeepLink(route);
    });

    app.on('open-url', (event, url) => {
      event.preventDefault();
      dispatchDeepLink(parseDeepLinkRoute(url) || 'crawl');
    });

    app.whenReady().then(() => {
      pendingDeepLinkRoute = parseDeepLinkRoute(process.argv);
      createWindow();

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
      });
    });

    app.on('window-all-closed', () => {
      cancelAllActiveCrawls();
      if (process.platform !== 'darwin') app.quit();
    });
  }
}

// IPC Handlers (Strict Allowlisting & OS-Protected Secret Storage)
ipcMain.handle('desktop:fetchOfficialUrl', async (_event, url) => {
  return fetchPromiseNative(url);
});

ipcMain.handle('desktop:getDiagnostics', async () => {
  return collectDesktopDiagnostics();
});

ipcMain.handle('desktop:getScheduleConfig', () => {
  const file = getDataFile('schedule.json');
  try {
    if (fs.existsSync(file)) {
      return { ...defaultScheduleConfig(), ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    }
  } catch {
    // ignore
  }
  return defaultScheduleConfig();
});

ipcMain.handle('desktop:saveScheduleConfig', async (_event, incoming) => {
  const next = {
    ...defaultScheduleConfig(),
    ...incoming,
    lastAppliedAt: new Date().toISOString(),
  };
  const applyRes = await applyDesktopSchedule(next, process.execPath, app.getPath('userData'));
  next.statusNote = applyRes.message;
  fs.writeFileSync(getDataFile('schedule.json'), JSON.stringify(next, null, 2), 'utf8');
  appendLog(`Schedule updated: enabled=${next.enabled} -> ${applyRes.message}`);
  return { ok: applyRes.ok, config: next };
});

ipcMain.handle('desktop:consumeScheduledCaptures', () => {
  const file = getDataFile('scheduled-captures.json');
  if (!fs.existsSync(file)) return [];
  try {
    const items = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.unlinkSync(file);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
});

ipcMain.handle('desktop:getDesktopLogs', () => {
  const file = getDataFile('desktop.log');
  if (!fs.existsSync(file)) return [];
  try {
    return fs.readFileSync(file, 'utf8').trim().split('\n').slice(-80).map(scrubSensitiveText);
  } catch {
    return [];
  }
});

ipcMain.handle('desktop:checkForUpdates', async () => {
  const res = await fetch('https://api.github.com/repos/jayasahan/tender-lk/releases/latest', {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': `TenderLK-Desktop/${APP_VERSION}` },
  });
  if (!res.ok) throw new Error(`GitHub Releases check returned HTTP ${res.status}`);
  return res.json();
});

ipcMain.handle('desktop:saveSecret', (_event, { key, value }) => {
  if (!['gemini-api-key', 'github-pat'].includes(key)) {
    throw new Error('Unsupported secret key name.');
  }
  if (!safeStorage.isEncryptionAvailable()) {
    return { saved: false, reason: 'OS credential encryption unavailable on this host.' };
  }
  const encrypted = safeStorage.encryptString(String(value || ''));
  const file = getDataFile(`secret-${key}.bin`);
  fs.writeFileSync(file, encrypted);
  return { saved: true };
});

ipcMain.handle('desktop:loadSecret', (_event, key) => {
  if (!['gemini-api-key', 'github-pat'].includes(key)) return '';
  const file = getDataFile(`secret-${key}.bin`);
  if (!fs.existsSync(file) || !safeStorage.isEncryptionAvailable()) return '';
  try {
    return safeStorage.decryptString(fs.readFileSync(file));
  } catch {
    return '';
  }
});

ipcMain.handle('desktop:deleteSecret', (_event, key) => {
  if (!['gemini-api-key', 'github-pat'].includes(key)) return false;
  const file = getDataFile(`secret-${key}.bin`);
  if (fs.existsSync(file)) fs.unlinkSync(file);
  return true;
});

ipcMain.handle('desktop:openExternalUrl', (_event, url) => {
  if (/^https?:\/\//i.test(String(url))) {
    return shell.openExternal(String(url));
  }
  return undefined;
});
