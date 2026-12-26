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
  detectPlatformCapability,
  IOS_SHORTCUT_RUN_URL,
  IOS_SHORTCUT_STEPS,
  runPromiseLiveCrawl,
} from '../lib/mobileCrawler';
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
  onOpenImportModal,
  onToast,
}: CrawlPromisePageProps) {
  const capability = detectPlatformCapability();
  const [telemetry, setTelemetry] = useState<CrawlRunTelemetry | null>(crawlHistory[0] ?? null);
  const [running, setRunning] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [enrichProgress, setEnrichProgress] = useState('');
  const [showPublishPanel, setShowPublishPanel] = useState(false);
  const [ghToken, setGhToken] = useState(getSessionGitHubToken);
  const [publishing, setPublishing] = useState(false);
  const [prUrl, setPrUrl] = useState<string | null>(null);
  const [confirmPublicPublish, setConfirmPublicPublish] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const hasGeminiKey = getStoredGeminiApiKey().trim().length > 0;
  const unsyncedLocal = localCrawledTenders.filter((t) => t.syncState !== 'synced');

  useEffect(() => {
    if (autoImportClipboard) {
      onToast('Returned from Apple Shortcut — tap "Import from Clipboard" to load fetched PROMISe notices.');
    }
  }, [autoImportClipboard, onToast]);

  const handleStartCrawl = async (methodOverride?: 'android-native-capacitor' | 'direct-pwa-cors') => {
    const method =
      methodOverride ??
      (capability.isNativeCapacitor ? 'android-native-capacitor' : 'direct-pwa-cors');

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

      await onSaveCrawlRun(res.telemetry);
      if (res.mergedLocalRecords.length > 0) {
        await onSaveLocalRecords(res.mergedLocalRecords);
        onToast(
          `Collected ${res.discoveredRecords.length} PROMISe notice(s) (${res.telemetry.newRecords} new, ${res.telemetry.updatedRecords} updated).`,
        );
      } else if (res.telemetry.status === 'error') {
        onToast('Crawl could not access promise.lk with this method — see diagnostics below.');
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Crawl PROMISe Now</h1>
          <p className="page-subtitle">
            On-demand Sri Lankan procurement crawling over your own local Sri Lankan internet connection — PC not required
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a
            className="btn"
            href="https://www.promise.lk/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={15} /> Open PROMISe Portal
          </a>
          <button type="button" className="btn btn-ghost" onClick={onOpenDashboard}>
            View Dashboard
          </button>
        </div>
      </div>

      {/* Auto-Detected Platform Action Card */}
      <section className="surface surface-padded" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span className="badge badge-brand">{capability.platformLabel}</span>
              <span className="badge badge-muted">
                {navigator.onLine ? 'Online' : 'Offline'} · Foreground Execution
              </span>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', maxWidth: 680 }}>
              {capability.summary}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {!running ? (
              <button
                type="button"
                className="btn btn-primary"
                style={{ height: 44, padding: '0 20px', fontSize: 15, fontWeight: 600 }}
                disabled={!navigator.onLine}
                onClick={() => handleStartCrawl()}
              >
                <Play size={16} />
                {capability.isNativeCapacitor ? 'Crawl PROMISe Now (Native)' : 'Test Direct Crawl Now'}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-danger"
                style={{ height: 44, padding: '0 20px' }}
                onClick={handleCancel}
              >
                <Square size={15} /> Cancel Crawl
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Live Crawl Telemetry Panel */}
      {telemetry && (
        <section className="surface surface-padded" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {telemetry.status === 'success' ? (
                <CheckCircle2 size={18} color="var(--status-ok)" />
              ) : telemetry.status === 'running' ? (
                <RefreshCw size={18} color="var(--brand)" />
              ) : (
                <ShieldAlert size={18} color="var(--status-warn)" />
              )}
              <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)' }}>
                Crawl Telemetry — {telemetry.status.toUpperCase()}
              </h2>
              <span className="badge badge-muted">{telemetry.method}</span>
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              Started {formatColomboDateTime(telemetry.startedAt)}
            </span>
          </div>

          <div className="kpi-grid" style={{ marginBottom: 12 }}>
            <div className="kpi-card">
              <span className="kpi-label">Pages</span>
              <span className="kpi-value">{telemetry.pagesProcessed}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Discovered</span>
              <span className="kpi-value">{telemetry.noticesDiscovered}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">New</span>
              <span className="kpi-value" style={{ color: 'var(--brand)' }}>{telemetry.newRecords}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Updated</span>
              <span className="kpi-value">{telemetry.updatedRecords}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Duplicates</span>
              <span className="kpi-value">{telemetry.duplicateRecords}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Attachments</span>
              <span className="kpi-value">{telemetry.attachmentsProcessed}</span>
            </div>
          </div>

          {telemetry.errors.map((e, i) => (
            <div key={i} className="banner banner-warn" style={{ marginBottom: 8 }}>
              {e}
            </div>
          ))}
          {telemetry.warnings.map((w, i) => (
            <div key={i} className="banner banner-info" style={{ marginBottom: 8 }}>
              {w}
            </div>
          ))}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <button type="button" className="btn btn-sm" disabled={running} onClick={() => handleStartCrawl()}>
              <RefreshCw size={14} /> Retry Crawl
            </button>
            <button
              type="button"
              className="btn btn-ai btn-sm"
              disabled={enriching || localCrawledTenders.length === 0}
              onClick={handleAiEnrichLocal}
            >
              <Sparkles size={14} />
              {enriching
                ? enrichProgress
                : hasGeminiKey
                  ? 'Summarize Crawled Tenders (Gemini BYOK)'
                  : 'Set Up Gemini BYOK Summaries'}
            </button>
            <button type="button" className="btn btn-sm" onClick={onOpenGeminiChat}>
              <Sparkles size={14} /> Ask Gemini About Local Results
            </button>
            {unsyncedLocal.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowPublishPanel((s) => !s)}
              >
                <CloudUpload size={14} /> Sync {unsyncedLocal.length} Public Record(s) to GitHub
              </button>
            )}
          </div>
        </section>
      )}

      {/* Authenticated Public GitHub PR Sync Drawer */}
      {(showPublishPanel || unsyncedLocal.length > 0) && (
        <section className="surface surface-padded" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <CloudUpload size={17} /> Cross-Device Public GitHub Sync ({unsyncedLocal.length} local-only record{unsyncedLocal.length === 1 ? '' : 's'})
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

          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Publish validated public PROMISe records to <code>jayasahan/tender-lk</code> via a <strong>reviewable Pull Request</strong> using a repository-scoped Fine-Grained GitHub Token (<code>Contents: Read &amp; Write</code> + <code>Pull Requests: Read &amp; Write</code>). The token stays in <code>sessionStorage</code> only and is never embedded or saved permanently.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <input
              type="password"
              className="field-input"
              style={{ flex: 1, minWidth: 240, fontFamily: 'var(--font-mono)' }}
              placeholder="github_pat_... (fine-grained token scoped to jayasahan/tender-lk only)"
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
            I confirm only public government procurement notices will be submitted (zero private notes, business profiles, or API keys).
          </label>

          {prUrl && (
            <div className="banner banner-ok" style={{ marginTop: 10, marginBottom: 0 }}>
              <span>
                Pull Request created! Review and merge to publish to all devices:{' '}
                <a href={prUrl} target="_blank" rel="noopener noreferrer">
                  {prUrl} ↗
                </a>
              </span>
            </div>
          )}
        </section>
      )}

      {/* Platform Crawling Methods Matrix (Setup Wizard) */}
      <div className="section-heading">
        <h2>Supported Sri Lanka Local-Network Crawling Methods</h2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
        {/* Method B: Android Native App */}
        <section className="surface surface-padded">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Smartphone size={18} color="var(--brand)" />
            <h3 style={{ margin: 0, fontSize: 15 }}>Android Native App (Recommended for Android)</h3>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Capacitor-packaged Tender LK Android APK uses Android&apos;s native TLS-validating HTTP stack (no browser CORS block) over your Sri Lankan mobile/Wi-Fi connection. Minimal permissions (<code>INTERNET</code> only). Zero Play Store fees.
          </p>
          <a
            className="btn btn-primary btn-sm"
            href={ANDROID_APK_RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Download size={14} /> Download Android APK (GitHub Releases)
          </a>
        </section>

        {/* Method C: iOS Apple Shortcut */}
        <section className="surface surface-padded">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Smartphone size={18} color="var(--ai-accent)" />
            <h3 style={{ margin: 0, fontSize: 15 }}>iPhone &amp; iPad (Apple Shortcut)</h3>
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Uses Apple Shortcuts&apos; native <code>Get Contents of URL</code> (zero Apple Developer fee, no CORS restriction).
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
              <ClipboardPaste size={13} /> Import from Clipboard
            </button>
          </div>
        </section>

        {/* Method D & Windows Local Crawler */}
        <section className="surface surface-padded">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Laptop size={18} color="var(--text-secondary)" />
            <h3 style={{ margin: 0, fontSize: 15 }}>Manual Fallback &amp; Optional Windows Crawler</h3>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--text-secondary)' }}>
            <strong>Manual / Browser-Assisted Fallback:</strong> Open <code>promise.lk</code> in your browser, save the public notices HTML/CSV/JSON, and import safely (scripts stripped, never executed). Or install the optional Windows Task Scheduler script (<code>scripts/windows/install-windows-crawler.ps1</code>).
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
            <strong>Strict Compliance:</strong> No VPN, proxy, or geo-bypass is used. All requests enforce official allowlisted HTTPS domains, standard TLS verification, and conservative rate limits.
          </span>
        </div>
      </div>
    </div>
  );
}
