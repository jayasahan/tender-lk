import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  CloudUpload,
  Download,
  ExternalLink,
  KeyRound,
  Laptop,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import type { CrawlRunTelemetry, TenderRecord } from '../types/tender';
import {
  ANDROID_APK_RELEASE_URL,
  ANDROID_DEEP_LINK_CRAWL,
  checkBrowserCrawlCompatibility,
  clearCachedBrowserCompat,
  CRAWLER_STATE_META,
  detectPlatformCapability,
  IOS_SHORTCUT_RUN_URL,
  IOS_SHORTCUT_STEPS,
  loadCachedBrowserCompat,
  resolveCrawlerState,
  runPromiseLiveCrawl,
  type BrowserCompatCheck,
  type LiveCrawlTransportMethod,
} from '../lib/mobileCrawler';
import {
  getDesktopBridge,
  type DesktopScheduleConfig,
} from '../lib/desktopBridge';
import { parseStructuredImportUniversal, mergeCrawledTenders } from '../lib/crawlerCore';
import {
  enrichTendersWithGemini,
  getStoredGeminiApiKey,
  loadGeminiSettings,
} from '../lib/geminiClient';
import {
  clearSessionGitHubToken,
  getSessionGitHubToken,
  publishPublicTendersViaGitHubPr,
  setSessionGitHubToken,
} from '../lib/githubSync';
import { formatColomboDateTime } from '../lib/format';

interface CrawlPromisePageProps {
  existingTenders: TenderRecord[];
  localCrawledTenders: TenderRecord[];
  crawlHistory: CrawlRunTelemetry[];
  autoImportClipboard?: boolean;
  onSaveLocalRecords: (records: TenderRecord[]) => Promise<void>;
  onSaveCrawlRun: (run: CrawlRunTelemetry) => Promise<void>;
  onOpenDashboard: () => void;
  onOpenGeminiChat: () => void;
  onOpenAiSettings: () => void;
  onOpenDownloads?: () => void;
  onOpenImportModal: () => void;
  onToast: (msg: string) => void;
}

export function CrawlPromisePage({
  existingTenders,
  localCrawledTenders,
  crawlHistory,
  autoImportClipboard = false,
  onSaveLocalRecords,
  onSaveCrawlRun,
  onOpenDashboard,
  onOpenGeminiChat,
  onOpenAiSettings,
  onOpenDownloads,
  onOpenImportModal,
  onToast,
}: CrawlPromisePageProps) {
  const capability = detectPlatformCapability();
  const desktopBridge = getDesktopBridge();
  const [compat, setCompat] = useState<BrowserCompatCheck>(() => loadCachedBrowserCompat());
  const [checkingCompat, setCheckingCompat] = useState(false);
  const [telemetry, setTelemetry] = useState<CrawlRunTelemetry | null>(crawlHistory[0] ?? null);
  const [running, setRunning] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState('');
  const [showPublishPanel, setShowPublishPanel] = useState(false);
  const [ghToken, setGhToken] = useState(getSessionGitHubToken);
  const [publishing, setPublishing] = useState(false);
  const [prUrl, setPrUrl] = useState<string | null>(null);
  const [confirmPublicPublish, setConfirmPublicPublish] = useState(false);
  const [scheduleCfg, setScheduleCfg] = useState<DesktopScheduleConfig | null>(null);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [desktopLogs, setDesktopLogs] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const hasGeminiKey = getStoredGeminiApiKey().trim().length > 0;
  const unsyncedLocal = localCrawledTenders.filter((t) => t.syncState !== 'synced');
  const lastSuccessfulRun = crawlHistory.find(
    (r) => r.status === 'success' || r.noticesDiscovered > 0,
  );

  const activeState = checkingCompat
    ? 'checking-compatibility'
    : !capability.supportsDirectNativeCrawl && compat.status === 'unsupported' && !telemetry
      ? 'unsupported-method'
      : resolveCrawlerState(telemetry);
  const stateMeta = CRAWLER_STATE_META[activeState];
  const hasMeaningfulStats = Boolean(
    telemetry && (telemetry.pagesProcessed > 0 || telemetry.noticesDiscovered > 0),
  );

  useEffect(() => {
    if (autoImportClipboard) {
      onToast('Returned from Apple Shortcut — tap "Import Crawl Results" to load fetched PROMISe notices.');
    }
  }, [autoImportClipboard, onToast]);

  useEffect(() => {
    if (!desktopBridge) return;
    void desktopBridge.getScheduleConfig().then(setScheduleCfg);
    void desktopBridge.getDesktopLogs().then(setDesktopLogs);
  }, [desktopBridge]);

  const handleSaveDesktopSchedule = async (patch: Partial<DesktopScheduleConfig>) => {
    if (!desktopBridge || !scheduleCfg) return;
    setSavingSchedule(true);
    try {
      const next = { ...scheduleCfg, ...patch };
      const res = await desktopBridge.saveScheduleConfig(next);
      setScheduleCfg(res.config);
      onToast(res.config.statusNote);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update desktop schedule.');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleCheckCompatibility = async () => {
    setCheckingCompat(true);
    try {
      const res = await checkBrowserCrawlCompatibility();
      setCompat(res);
      if (res.status === 'supported') {
        onToast('Direct browser CORS check succeeded — you can run a direct browser crawl.');
      } else {
        onToast('Direct browser fetch is unsupported here. Use the recommended platform method below.');
      }
    } finally {
      setCheckingCompat(false);
    }
  };

  const handleStartCrawl = async (methodOverride?: LiveCrawlTransportMethod) => {
    const defaultNativeMethod: LiveCrawlTransportMethod = capability.isNativeCapacitor
      ? 'android-native-capacitor'
      : capability.platform === 'desktop-windows'
        ? 'windows-desktop-app'
        : capability.platform === 'desktop-macos'
          ? 'macos-desktop-app'
          : 'direct-pwa-cors';

    const method: LiveCrawlTransportMethod = methodOverride ?? defaultNativeMethod;

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setPrUrl(null);

    try {
      const res = await runPromiseLiveCrawl({
        method,
        existingTenders,
        maxPages: 6,
        signal: controller.signal,
        onProgress: (t) => setTelemetry({ ...t }),
      });

      if (method === 'direct-pwa-cors') {
        setCompat(loadCachedBrowserCompat());
      }
      if (desktopBridge) {
        void desktopBridge.getDesktopLogs().then(setDesktopLogs);
      }

      await onSaveCrawlRun(res.telemetry);
      if (res.mergedLocalRecords.length > 0) {
        await onSaveLocalRecords(res.mergedLocalRecords);
        onToast(
          `Collected ${res.discoveredRecords.length} PROMISe notice(s) (${res.telemetry.newRecords} new, ${res.telemetry.updatedRecords} updated).`,
        );
      } else if (res.telemetry.state === 'unsupported-method') {
        onToast('Direct browser crawl unsupported here — use the platform option below.');
      } else if (res.telemetry.status === 'error') {
        onToast('Could not retrieve notices from promise.lk — check diagnostics.');
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleClipboardImport = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        onToast('Clipboard is empty. Run your Apple Shortcut or copy PROMISe HTML/CSV first.');
        return;
      }
      const nowIso = new Date().toISOString();
      const parsed = parseStructuredImportUniversal(clip, 'clipboard-shortcut', 'ios-shortcut', nowIso);
      if (parsed.length === 0) {
        onToast('No PROMISe tender rows found in clipboard content.');
        return;
      }
      const merged = mergeCrawledTenders(existingTenders, parsed, nowIso);
      await onSaveLocalRecords(merged.changedRecords);
      const run: CrawlRunTelemetry = {
        id: `crawl-ios-${Date.now()}`,
        source: 'promise-lk',
        method: 'ios-shortcut',
        startedAt: nowIso,
        completedAt: new Date().toISOString(),
        status: 'success',
        state: 'completed',
        summaryMessage: `Imported ${parsed.length} PROMISe notice(s) via Apple Shortcut clipboard transfer.`,
        recommendedAction: 'Review local results on the Dashboard or open a reviewable GitHub PR.',
        diagnostics: [`Clipboard payload: ${clip.length} chars`, `Parsed records: ${parsed.length}`],
        pagesProcessed: 1,
        noticesDiscovered: parsed.length,
        newRecords: merged.newCount,
        updatedRecords: merged.updatedCount,
        duplicateRecords: merged.duplicateCount,
        attachmentsProcessed: parsed.reduce((acc, r) => acc + r.attachments.length, 0),
        warnings: [],
        errors: [],
        syncStatus: 'local-only',
      };
      setTelemetry(run);
      await onSaveCrawlRun(run);
      onToast(`Imported ${parsed.length} PROMISe notice(s) from clipboard into Tender LK!`);
    } catch {
      onToast('Clipboard permission denied — use Manual File/Paste Import below instead.');
    }
  };

  const handleAiEnrichLocal = async () => {
    const apiKey = getStoredGeminiApiKey();
    if (!apiKey) {
      onOpenAiSettings();
      return;
    }
    const targets = localCrawledTenders.length > 0 ? localCrawledTenders : existingTenders.slice(0, 5);
    setEnriching(true);
    setEnrichProgress('Starting Gemini enrichment…');
    try {
      const settings = loadGeminiSettings();
      const res = await enrichTendersWithGemini({
        apiKey,
        model: settings.model,
        tenders: targets,
        maxTenders: 8,
        onProgress: (done, total) => setEnrichProgress(`Summarizing ${done}/${total} tender(s)…`),
      });
      await onSaveLocalRecords(res.enriched);
      onToast(
        res.stoppedReason
          ? `Enriched ${res.enrichedCount} tender(s); stopped early: ${res.stoppedReason}`
          : `Gemini summarized ${res.enrichedCount} newly crawled tender(s).`,
      );
    } finally {
      setEnriching(false);
      setEnrichProgress('');
    }
  };

  const handlePublishGitHub = async () => {
    if (!confirmPublicPublish) {
      onToast('Please confirm that only public procurement notices will be published.');
      return;
    }
    setPublishing(true);
    try {
      setSessionGitHubToken(ghToken);
      const res = await publishPublicTendersViaGitHubPr({
        token: ghToken,
        localRecords: unsyncedLocal,
        sourceLabel: capability.platformLabel,
      });
      setPrUrl(res.pullRequestUrl);
      if (telemetry) {
        const updatedRun: CrawlRunTelemetry = {
          ...telemetry,
          syncStatus: 'published-pr',
          pullRequestUrl: res.pullRequestUrl,
        };
        setTelemetry(updatedRun);
        await onSaveCrawlRun(updatedRun);
      }
      onToast(`Opened reviewable GitHub PR with ${res.newCount} new & ${res.updatedCount} updated notice(s).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'GitHub synchronization failed.');
    } finally {
      setPublishing(false);
    }
  };

  const statusExplanation =
    telemetry?.summaryMessage ??
    (!capability.isNativeCapacitor && compat.status === 'unsupported'
      ? compat.detail
      : capability.summary);

  const recommendedNext =
    telemetry?.recommendedAction || capability.recommendedNextAction;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // On-Demand Sri Lankan Network Collector</div>
          <h1 className="page-title">Crawl PROMISe Now</h1>
          <p className="page-subtitle">
            Collect public PROMISe tenders over your own Sri Lankan internet connection — no overseas proxy,
            no VPN, and no always-on PC required.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {onOpenDownloads && (
            <button type="button" className="btn btn-primary" onClick={onOpenDownloads}>
              <Download size={14} /> Downloads &amp; Devices
            </button>
          )}
          <a
            className="btn"
            href="https://www.promise.lk/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={14} /> Troubleshoot Connection
          </a>
          <button type="button" className="btn btn-ghost" onClick={onOpenDashboard}>
            Dashboard
          </button>
        </div>
      </div>

      {/* Compact Crawler Status & Primary Action Panel */}
      <section className="crawler-status-panel" style={{ marginBottom: 18 }} data-testid="crawler-status-panel">
        <div className="crawler-status-head">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            {activeState === 'completed' ? (
              <CheckCircle2 size={18} color="var(--status-ok)" />
            ) : stateMeta.isActive ? (
              <RefreshCw size={18} color="var(--brand)" />
            ) : activeState === 'ready' ? (
              <ShieldCheck size={18} color="var(--text-secondary)" />
            ) : (
              <ShieldAlert size={18} color="var(--status-warn)" />
            )}
            <strong style={{ fontSize: 15, fontFamily: 'var(--font-display)' }}>
              PROMISe Collector
            </strong>
            <span className={`badge ${stateMeta.badgeClass}`} data-testid="crawler-state-badge">
              {stateMeta.label}
            </span>
            <span className="badge badge-muted">{capability.platformLabel}</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {running ? (
              <button type="button" className="btn btn-danger" onClick={handleCancel}>
                <Square size={14} /> Cancel Crawl
              </button>
            ) : capability.supportsDirectNativeCrawl ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!navigator.onLine}
                onClick={() => handleStartCrawl()}
                data-testid="crawl-native-btn"
              >
                <Play size={15} /> Crawl PROMISe Now
              </button>
            ) : capability.platform === 'android-browser' ? (
              <>
                <a
                  className="btn btn-primary"
                  href={ANDROID_APK_RELEASE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="download-apk-primary-btn"
                >
                  <Download size={15} /> Download Android APK
                </a>
                <a className="btn" href={ANDROID_DEEP_LINK_CRAWL}>
                  <Smartphone size={14} /> Open Installed App
                </a>
              </>
            ) : capability.platform === 'ios-browser' ? (
              <>
                <a className="btn btn-primary" href={IOS_SHORTCUT_RUN_URL}>
                  <Play size={14} /> Crawl PROMISe Now
                </a>
                <button type="button" className="btn" onClick={handleClipboardImport}>
                  <ClipboardPaste size={14} /> Import Crawl Results
                </button>
                {onOpenDownloads && (
                  <button type="button" className="btn" onClick={onOpenDownloads}>
                    <Download size={14} /> Add iPhone Crawler
                  </button>
                )}
              </>
            ) : capability.platform === 'windows-desktop' || capability.platform === 'macos-desktop' ? (
              <>
                {onOpenDownloads && (
                  <button type="button" className="btn btn-primary" onClick={onOpenDownloads}>
                    <Download size={14} />
                    {capability.platform === 'windows-desktop'
                      ? 'Download Windows Installer'
                      : 'Get macOS App / Shortcut'}
                  </button>
                )}
                <a className="btn" href={ANDROID_DEEP_LINK_CRAWL}>
                  <Laptop size={14} /> Open Installed App
                </a>
                <button type="button" className="btn" onClick={onOpenImportModal}>
                  <Upload size={14} /> Manual Import
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-primary" onClick={onOpenImportModal}>
                  <Upload size={14} /> Manual HTML / CSV Import
                </button>
                {compat.status === 'supported' ? (
                  <button
                    type="button"
                    className="btn"
                    disabled={!navigator.onLine}
                    onClick={() => handleStartCrawl('direct-pwa-cors')}
                  >
                    <Play size={14} /> Run Direct Browser Crawl
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn"
                    disabled={checkingCompat || !navigator.onLine}
                    onClick={handleCheckCompatibility}
                    data-testid="check-compat-btn"
                  >
                    <RefreshCw size={14} />
                    {checkingCompat
                      ? 'Checking…'
                      : compat.status === 'unsupported'
                        ? 'Re-test Compatibility'
                        : 'Test Browser Compatibility'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Smooth Animated Crawler Progress Bar */}
        {(running || stateMeta.isActive) && (
          <div className="crawl-progress-track" role="progressbar" aria-label="Crawl progress">
            <div
              className={`crawl-progress-fill ${
                !telemetry || telemetry.pagesProcessed === 0 ? 'indeterminate' : ''
              }`}
              style={
                telemetry && telemetry.pagesProcessed > 0
                  ? { width: `${Math.min(100, Math.round((telemetry.pagesProcessed / 6) * 100))}%` }
                  : undefined
              }
            />
          </div>
        )}

        {/* Concise Metadata Line */}
        <div className="crawler-meta-line">
          <span>
            <strong>Source:</strong> <code>www.promise.lk</code>
          </span>
          <span>
            <strong>Execution Method:</strong>{' '}
            <code>{telemetry?.method ?? capability.recommendedMethod}</code>
          </span>
          <span>
            <strong>Last Successful Crawl:</strong>{' '}
            {lastSuccessfulRun ? formatColomboDateTime(lastSuccessfulRun.completedAt ?? lastSuccessfulRun.startedAt) : 'None yet on this device'}
          </span>
          <span>
            <strong>Network:</strong> {navigator.onLine ? 'Online (Foreground)' : 'Offline'}
          </span>
        </div>

        {/* Plain-English Status Explanation & Recommended Next Action */}
        <div
          className={`banner ${
            activeState === 'completed'
              ? 'banner-ok'
              : activeState === 'connection-failure'
                ? 'banner-danger'
                : activeState === 'unsupported-method' || activeState === 'source-unavailable' || activeState === 'partial-success'
                  ? 'banner-warn'
                  : 'banner-info'
          }`}
          style={{ marginBottom: 0 }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>{statusExplanation}</span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              <strong>Recommended next action:</strong> {recommendedNext}
            </span>
          </div>
        </div>

        {/* Show Numeric Stats Strip ONLY when meaningful (> 0 pages or notices) */}
        {hasMeaningfulStats && telemetry && (
          <div className="crawler-stats-strip" data-testid="crawler-stats-strip">
            <div className="crawler-stat-cell">
              <strong>{telemetry.pagesProcessed}</strong>
              <span>Pages</span>
            </div>
            <div className="crawler-stat-cell">
              <strong>{telemetry.noticesDiscovered}</strong>
              <span>Discovered</span>
            </div>
            <div className="crawler-stat-cell">
              <strong style={{ color: 'var(--brand-text)' }}>{telemetry.newRecords}</strong>
              <span>New</span>
            </div>
            <div className="crawler-stat-cell">
              <strong>{telemetry.updatedRecords}</strong>
              <span>Updated</span>
            </div>
            <div className="crawler-stat-cell">
              <strong>{telemetry.duplicateRecords}</strong>
              <span>Duplicates</span>
            </div>
            <div className="crawler-stat-cell">
              <strong>{telemetry.attachmentsProcessed}</strong>
              <span>Attachments</span>
            </div>
          </div>
        )}

        {/* Secondary Action Row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {capability.supportsDirectNativeCrawl && telemetry && !running && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => handleStartCrawl()}
            >
              <RefreshCw size={13} /> Retry Crawl
            </button>
          )}
          <button
            type="button"
            className="btn btn-ai btn-sm"
            disabled={enriching || localCrawledTenders.length === 0}
            onClick={handleAiEnrichLocal}
          >
            <Sparkles size={13} />
            {enriching
              ? enrichProgress
              : hasGeminiKey
                ? 'Summarize Local Tenders (Gemini)'
                : 'Configure Gemini BYOK'}
          </button>
          <button type="button" className="btn btn-sm" onClick={onOpenGeminiChat}>
            <Sparkles size={13} /> Ask Gemini
          </button>
          {unsyncedLocal.length > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowPublishPanel((s) => !s)}
            >
              <CloudUpload size={13} /> Sync {unsyncedLocal.length} Record(s) to GitHub
            </button>
          )}
        </div>

        {/* Progressive Disclosure: Advanced Details & Diagnostics */}
        <details className="diagnostics-details">
          <summary>Advanced Details &amp; Technical Diagnostics</summary>
          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              <strong>Browser Compatibility Check:</strong> {compat.status}
              {compat.checkedAt ? ` (checked ${formatColomboDateTime(compat.checkedAt)})` : ''}
              {!capability.supportsDirectNativeCrawl && compat.status !== 'untested' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginLeft: 8 }}
                  onClick={() => {
                    clearCachedBrowserCompat();
                    setCompat(loadCachedBrowserCompat());
                    onToast('Cleared cached browser compatibility result.');
                  }}
                >
                  Reset Check
                </button>
              )}
            </div>
            {telemetry?.failureCategory && (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                <strong>Failure Category:</strong> <code>{telemetry.failureCategory}</code>
              </div>
            )}
            {telemetry?.errors.map((e, i) => (
              <div key={`err-${i}`} className="mono" style={{ fontSize: 11.5, color: 'var(--status-danger)' }}>
                [ERROR] {e}
              </div>
            ))}
            {telemetry?.warnings.map((w, i) => (
              <div key={`warn-${i}`} className="mono" style={{ fontSize: 11.5, color: 'var(--status-warn)' }}>
                [WARN] {w}
              </div>
            ))}
            {telemetry?.diagnostics?.map((d, i) => (
              <div key={`diag-${i}`} className="mono" style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                • {d}
              </div>
            ))}
            {desktopLogs.length > 0 && (
              <div style={{ marginTop: 6 }}>
                <strong style={{ fontSize: 12 }}>Desktop Crawler Log (latest entries):</strong>
                <pre
                  style={{
                    margin: '6px 0 0',
                    padding: 10,
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 'var(--radius-xs)',
                    fontSize: 11,
                    maxHeight: 160,
                    overflow: 'auto',
                  }}
                >
                  {desktopLogs.slice(-20).join('\n')}
                </pre>
              </div>
            )}
            {!telemetry && desktopLogs.length === 0 && (
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                No crawl execution log recorded in this session yet.
              </div>
            )}
          </div>
        </details>
      </section>

      {/* Graphical Automatic Desktop Scheduling (Electron Windows & macOS only, explicit opt-in) */}
      {desktopBridge && scheduleCfg && (
        <section className="surface surface-padded" style={{ marginBottom: 18 }} data-testid="desktop-scheduler-card">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontFamily: 'var(--font-display)' }}>
              Optional Automatic Desktop Crawling ({scheduleCfg.timezone})
            </h2>
            <span className={`badge ${scheduleCfg.enabled ? 'badge-ok' : 'badge-muted'}`}>
              {scheduleCfg.enabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Configure automatic local Sri Lankan PROMISe crawls with zero scripts or admin rights. Only runs while
            your computer is powered on (cannot run while completely switched off; cloud ingestion runs separately).
          </p>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Enable Automatic Crawling</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Automatically configures {capability.platform === 'desktop-windows' ? 'Windows Task Scheduler' : 'macOS user LaunchAgent'}
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Enable Automatic Crawling"
              disabled={savingSchedule}
              checked={scheduleCfg.enabled}
              onChange={(e) => void handleSaveDesktopSchedule({ enabled: e.target.checked })}
              style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
            />
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Run at Login &amp; Catch Up on Missed Crawls</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Collects missed opportunities automatically when your computer wakes up
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Run at Login"
              disabled={savingSchedule || !scheduleCfg.enabled}
              checked={scheduleCfg.runAtLogin}
              onChange={(e) =>
                void handleSaveDesktopSchedule({ runAtLogin: e.target.checked, catchUpMissed: true })
              }
              style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
            />
          </div>

          <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600 }}>Daily Crawl Slots (LKT):</span>
            {scheduleCfg.slots.map((slot, idx) => (
              <input
                key={idx}
                type="time"
                aria-label={`Crawl slot ${idx + 1}`}
                className="field-input"
                style={{ width: 120 }}
                disabled={savingSchedule || !scheduleCfg.enabled}
                value={slot}
                onChange={(e) => {
                  const nextSlots = [...scheduleCfg.slots];
                  nextSlots[idx] = e.target.value;
                  void handleSaveDesktopSchedule({ slots: nextSlots });
                }}
              />
            ))}
          </div>
          {scheduleCfg.statusNote && (
            <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-tertiary)' }}>
              {scheduleCfg.statusNote}
            </div>
          )}
        </section>
      )}

      {/* Authenticated Public GitHub PR Sync Drawer */}
      {(showPublishPanel || unsyncedLocal.length > 0) && (
        <section className="surface surface-padded" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <CloudUpload size={16} /> Cross-Device Public GitHub Sync ({unsyncedLocal.length} local-only)
            </h2>
            {ghToken && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  clearSessionGitHubToken();
                  setGhToken('');
                  onToast('GitHub session token cleared.');
                }}
              >
                Clear Token
              </button>
            )}
          </div>

          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Publish validated public PROMISe notices to <code>jayasahan/tender-lk</code> via a{' '}
            <strong>reviewable Pull Request</strong> using a repository-scoped Fine-Grained Token. Kept in{' '}
            <code>sessionStorage</code> only.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <input
              type="password"
              className="field-input"
              style={{ flex: 1, minWidth: 240, fontFamily: 'var(--font-mono)' }}
              placeholder="github_pat_... (scoped to jayasahan/tender-lk only)"
              value={ghToken}
              onChange={(e) => setGhToken(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary"
              disabled={publishing || !ghToken.trim() || unsyncedLocal.length === 0}
              onClick={handlePublishGitHub}
            >
              <KeyRound size={14} /> {publishing ? 'Opening PR…' : 'Open Reviewable PR'}
            </button>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={confirmPublicPublish}
              onChange={(e) => setConfirmPublicPublish(e.target.checked)}
            />
            I confirm only public procurement notices will be submitted (zero private notes, profiles, or API keys).
          </label>

          {prUrl && (
            <div className="banner banner-ok" style={{ marginTop: 10, marginBottom: 0 }}>
              <span>
                Pull Request created:{' '}
                <a href={prUrl} target="_blank" rel="noopener noreferrer">
                  {prUrl} ↗
                </a>
              </span>
            </div>
          )}
        </section>
      )}

      {/* Platform Crawling Methods Matrix */}
      <div className="section-heading">
        <h2>
          <span className="section-index">02</span> Platform Crawling Options (Zero Cost)
        </h2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        {/* Method B: Android Native App */}
        <section className="surface surface-padded">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Smartphone size={17} color="var(--brand)" />
              <h3 style={{ margin: 0, fontSize: 14.5 }}>Android Native App</h3>
            </div>
            <span className="badge badge-brand">Preferred Mobile</span>
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Capacitor Android APK uses native TLS-validated Android HTTP directly over your Sri Lankan mobile/Wi-Fi
            connection (no browser CORS block, <code>INTERNET</code> permission only). Supports{' '}
            <code>tenderlk://crawl</code>.
          </p>
          <ol style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 12, color: 'var(--text-secondary)' }}>
            <li>Download <code>TenderLK-android.apk</code> from GitHub Releases.</li>
            <li>Allow installation from your browser/files app on Android.</li>
            <li>Open Tender LK and tap <strong>Crawl PROMISe Now</strong> on a Sri Lankan network.</li>
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <a
              className="btn btn-primary btn-sm"
              href={ANDROID_APK_RELEASE_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Download size={13} /> Download Android APK
            </a>
            <a className="btn btn-sm" href={ANDROID_DEEP_LINK_CRAWL}>
              Open App Link
            </a>
          </div>
        </section>

        {/* Method C: iOS Apple Shortcut */}
        <section className="surface surface-padded">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Smartphone size={17} color="var(--ai-accent)" />
              <h3 style={{ margin: 0, fontSize: 14.5 }}>iPhone &amp; iPad (Apple Shortcut)</h3>
            </div>
            <span className="badge badge-muted">Device Test Req.</span>
          </div>
          <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Uses Apple Shortcuts&apos; native <code>Get Contents of URL</code> (zero Apple Developer fee). Requires
            one-time setup and physical-device verification in Sri Lanka.
          </p>
          <ol style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 12, color: 'var(--text-secondary)' }}>
            {IOS_SHORTCUT_STEPS.map((s, idx) => (
              <li key={idx} style={{ marginBottom: 3 }}>
                {s}
              </li>
            ))}
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <a className="btn btn-sm btn-primary" href={IOS_SHORTCUT_RUN_URL}>
              <Play size={13} /> Launch Shortcut
            </a>
            <button type="button" className="btn btn-sm" onClick={handleClipboardImport}>
              <ClipboardPaste size={13} /> Import Clipboard
            </button>
          </div>
        </section>

        {/* Method D & Windows Local Crawler */}
        <section className="surface surface-padded">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Laptop size={17} color="var(--text-secondary)" />
              <h3 style={{ margin: 0, fontSize: 14.5 }}>Windows Crawler &amp; Manual Import</h3>
            </div>
            <span className="badge badge-muted">Optional PC</span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
            <strong>Manual Fallback:</strong> Save public PROMISe HTML/CSV/JSON from your browser and import safely
            (all scripts stripped). <strong>Windows Crawler:</strong> Optional PowerShell Task Scheduler package
            (08:00, 12:00, 18:00 Asia/Colombo + startup catch-up).
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={onOpenImportModal}>
              <Upload size={13} /> Manual HTML / CSV / JSON Import
            </button>
            <a
              className="btn btn-sm"
              href="https://github.com/jayasahan/tender-lk/tree/main/scripts/windows"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={13} /> Windows Package
            </a>
          </div>
        </section>
      </div>

      <div className="banner banner-ok" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
          <ShieldCheck size={16} />
          <span>
            <strong>Strict Compliance:</strong> Zero proxies, VPNs, CAPTCHA bypasses, or relaxed TLS checks. All
            requests stay within allowlisted official HTTPS procurement hosts.
          </span>
        </div>
      </div>
    </div>
  );
}
