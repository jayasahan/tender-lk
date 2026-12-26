const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');

const TASK_PREFIX = 'TenderLK-AutoCrawl';
const LAUNCH_AGENT_LABEL = 'lk.tender.crawler';

function execFileAsync(file, args) {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true }, (error, stdout, stderr) => {
      resolve({ ok: !error, stdout: String(stdout || ''), stderr: String(stderr || ''), error });
    });
  });
}

function normalizeTime(hhmm, fallback) {
  const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallback;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function defaultScheduleConfig() {
  return {
    enabled: false,
    runAtLogin: false,
    catchUpMissed: true,
    slots: ['08:00', '12:00', '18:00'],
    timezone: 'Asia/Colombo',
    lastAppliedAt: null,
    statusNote: 'Automatic desktop scheduling is disabled until you turn it on.',
  };
}

function buildWindowsTaskXml({ execPath, startBoundaryTime, runAtLogin, catchUpMissed }) {
  const escapedExec = execPath.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const today = new Date().toISOString().slice(0, 10);
  const triggerXml = runAtLogin
    ? `<LogonTrigger><Enabled>true</Enabled></LogonTrigger>`
    : `<CalendarTrigger>
        <StartBoundary>${today}T${startBoundaryTime}:00</StartBoundary>
        <Enabled>true</Enabled>
        <ScheduleByDay><DaysInterval>1</DaysInterval></ScheduleByDay>
      </CalendarTrigger>`;

  return `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Description>Tender LK — Optional local Sri Lanka PROMISe crawl (runs only while PC is powered on)</Description>
  </RegistrationInfo>
  <Triggers>
    ${triggerXml}
  </Triggers>
  <Principals>
    <Principal id="Author">
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>${catchUpMissed ? 'true' : 'false'}</StartWhenAvailable>
    <RunOnlyIfNetworkAvailable>true</RunOnlyIfNetworkAvailable>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>${escapedExec}</Command>
      <Arguments>--headless-crawl</Arguments>
    </Exec>
  </Actions>
</Task>`;
}

async function applyWindowsSchedule(config, execPath, userDataDir) {
  const knownTasks = [
    `${TASK_PREFIX}-Slot1`,
    `${TASK_PREFIX}-Slot2`,
    `${TASK_PREFIX}-Slot3`,
    `${TASK_PREFIX}-Slot4`,
    `${TASK_PREFIX}-Login`,
  ];

  // Clean prior user-level Tender LK tasks first (no admin privileges needed)
  for (const name of knownTasks) {
    await execFileAsync('schtasks.exe', ['/Delete', '/TN', name, '/F']);
  }

  if (!config.enabled) {
    return { ok: true, message: 'Windows Task Scheduler tasks removed (automatic crawling disabled).' };
  }

  const xmlDir = path.join(userDataDir, 'task-xml');
  fs.mkdirSync(xmlDir, { recursive: true });
  const errors = [];

  const slots = (config.slots || ['08:00', '12:00', '18:00']).slice(0, 4);
  for (let i = 0; i < slots.length; i++) {
    const t = normalizeTime(slots[i], '08:00');
    const taskName = `${TASK_PREFIX}-Slot${i + 1}`;
    const xmlPath = path.join(xmlDir, `${taskName}.xml`);
    fs.writeFileSync(
      xmlPath,
      buildWindowsTaskXml({
        execPath,
        startBoundaryTime: t,
        runAtLogin: false,
        catchUpMissed: Boolean(config.catchUpMissed),
      }),
      'utf16le',
    );
    const res = await execFileAsync('schtasks.exe', ['/Create', '/TN', taskName, '/XML', xmlPath, '/F']);
    if (!res.ok) errors.push(`${taskName}: ${res.stderr || res.stdout}`);
  }

  if (config.runAtLogin) {
    const loginTask = `${TASK_PREFIX}-Login`;
    const xmlPath = path.join(xmlDir, `${loginTask}.xml`);
    fs.writeFileSync(
      xmlPath,
      buildWindowsTaskXml({
        execPath,
        startBoundaryTime: '08:00',
        runAtLogin: true,
        catchUpMissed: Boolean(config.catchUpMissed),
      }),
      'utf16le',
    );
    const res = await execFileAsync('schtasks.exe', ['/Create', '/TN', loginTask, '/XML', xmlPath, '/F']);
    if (!res.ok) errors.push(`${loginTask}: ${res.stderr || res.stdout}`);
  }

  if (errors.length > 0) {
    return { ok: false, message: `Some Windows tasks could not be registered: ${errors.join('; ')}` };
  }
  return {
    ok: true,
    message: `Registered ${slots.length} daily Windows Task Scheduler job(s)${config.runAtLogin ? ' + login trigger' : ''} (runs only while your PC is powered on).`,
  };
}

function buildMacLaunchAgentPlist(config, execPath, logPath) {
  const intervals = (config.slots || ['08:00', '12:00', '18:00'])
    .slice(0, 4)
    .map((s) => {
      const [h, m] = normalizeTime(s, '08:00').split(':').map(Number);
      return `    <dict>
      <key>Hour</key><integer>${h}</integer>
      <key>Minute</key><integer>${m}</integer>
    </dict>`;
    })
    .join('\n');

  const escapedExec = execPath.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escapedLog = logPath.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LAUNCH_AGENT_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${escapedExec}</string>
    <string>--headless-crawl</string>
  </array>
  <key>RunAtLoad</key>
  <${config.runAtLogin ? 'true' : 'false'}/>
  <key>StartCalendarInterval</key>
  <array>
${intervals}
  </array>
  <key>StandardOutPath</key>
  <string>${escapedLog}</string>
  <key>StandardErrorPath</key>
  <string>${escapedLog}</string>
</dict>
</plist>
`;
}

async function applyMacSchedule(config, execPath, userDataDir) {
  const launchAgentsDir = path.join(os.homedir(), 'Library', 'LaunchAgents');
  const plistPath = path.join(launchAgentsDir, `${LAUNCH_AGENT_LABEL}.plist`);

  await execFileAsync('launchctl', ['unload', plistPath]);

  if (!config.enabled) {
    if (fs.existsSync(plistPath)) fs.unlinkSync(plistPath);
    return { ok: true, message: 'macOS user LaunchAgent removed (automatic crawling disabled).' };
  }

  fs.mkdirSync(launchAgentsDir, { recursive: true });
  const logPath = path.join(userDataDir, 'launchagent.log');
  fs.writeFileSync(plistPath, buildMacLaunchAgentPlist(config, execPath, logPath), 'utf8');
  const loadRes = await execFileAsync('launchctl', ['load', plistPath]);
  if (!loadRes.ok) {
    return { ok: false, message: `Could not load LaunchAgent: ${loadRes.stderr || loadRes.stdout}` };
  }
  return {
    ok: true,
    message: `Installed user-level macOS LaunchAgent (${LAUNCH_AGENT_LABEL}) for ${(config.slots || []).join(', ')} (runs only while Mac is awake).`,
  };
}

async function applyDesktopSchedule(config, execPath, userDataDir) {
  if (process.platform === 'win32') {
    return applyWindowsSchedule(config, execPath, userDataDir);
  }
  if (process.platform === 'darwin') {
    return applyMacSchedule(config, execPath, userDataDir);
  }
  return {
    ok: true,
    message: 'Schedule preferences saved locally (OS scheduler auto-registration is available on Windows and macOS).',
  };
}

module.exports = {
  defaultScheduleConfig,
  applyDesktopSchedule,
  buildWindowsTaskXml,
  buildMacLaunchAgentPlist,
};
