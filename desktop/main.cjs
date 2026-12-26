const fs = require('node:fs');
const path = require('node:path');
const { app, BrowserWindow, ipcMain, safeStorage, shell } = require('electron');
const { applyDesktopSchedule, defaultScheduleConfig } = require('./scheduler.cjs');

const ALLOWED_CRAWL_HOSTS = new Set(['www.promise.lk', 'promise.lk']);
const PROMISE_SEED_URLS = [
  'https://www.promise.lk/',
  'https://www.promise.lk/eprocurement/notices',
  'https://www.promise.lk/eprocurement/tenders',
];

let mainWindow = null;
let pendingDeepLinkRoute = null;

function getDataFile(filename) {
  return path.join(app.getPath('userData'), filename);
}

function appendLog(line) {
  try {
    const logFile = getDataFile('desktop.log');
    const stamp = new Date().toISOString();
    fs.appendFileSync(logFile, `[${stamp}] ${line}\n`, 'utf8');
  } catch {
    // non-fatal
  }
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
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(safeUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'User-Agent': `TenderLK-Desktop/1.3 (${process.platform}; +https://github.com/jayasahan/tender-lk)`,
      },
    });
    // Re-verify final redirected host
    assertAllowedPromiseUrl(res.url || safeUrl);
    const body = await res.text();
    appendLog(`Fetched ${safeUrl} -> HTTP ${res.status} (${body.length} bytes)`);
    return { status: res.status, body, finalUrl: res.url || safeUrl };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog(`Fetch error for ${safeUrl}: ${msg}`);
    throw new Error(msg);
  } finally {
    clearTimeout(timer);
  }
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

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 380,
    minHeight: 620,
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

// Register tenderlk:// custom URL scheme
if (process.defaultApp && process.argv.length >= 2) {
  app.setAsDefaultProtocolClient('tenderlk', process.execPath, [path.resolve(process.argv[1])]);
} else {
  app.setAsDefaultProtocolClient('tenderlk');
}

const isHeadless = process.argv.includes('--headless-crawl');

if (isHeadless) {
  app.whenReady().then(() => runHeadlessScheduledCrawl());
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
      if (process.platform !== 'darwin') app.quit();
    });
  }
}

// IPC Handlers (Strict Allowlisting & OS-Protected Secret Storage)
ipcMain.handle('desktop:fetchOfficialUrl', async (_event, url) => {
  return fetchPromiseNative(url);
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
    return fs.readFileSync(file, 'utf8').trim().split('\n').slice(-80);
  } catch {
    return [];
  }
});

ipcMain.handle('desktop:checkForUpdates', async () => {
  const res = await fetch('https://api.github.com/repos/jayasahan/tender-lk/releases/latest', {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'TenderLK-Desktop/1.3' },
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
