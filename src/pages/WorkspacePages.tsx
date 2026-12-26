import { useState } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Download,
  ExternalLink,
  GitCompare,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AmendmentsFile,
  BusinessProfile,
  DigestEntry,
  RelevanceEvaluation,
  SyncStatus,
  TenderRecord,
  UserTenderState,
} from '../types/tender';
import type { LocalWorkspaceBackup, UiPreferences } from '../lib/storage';
import {
  formatColomboDateTime,
  formatCountdown,
  formatCurrency,
  formatRelativeTime,
} from '../lib/format';
import { statusBadgeClass, TenderCard } from '../components/TenderCard';

/* 1. Saved / Shortlist Page */
export function SavedPage({
  tenders,
  userStates,
  relevanceMap,
  compareIds,
  onOpenTender,
  onToggleSave,
  onToggleCompare,
  onShare,
  onAskGemini,
}: {
  tenders: TenderRecord[];
  userStates: Record<string, UserTenderState>;
  relevanceMap: Record<string, RelevanceEvaluation | null>;
  compareIds: string[];
  onOpenTender: (id: string) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tenders: TenderRecord[]) => void;
}) {
  const saved = tenders.filter((t) => userStates[t.id]?.saved);
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Shortlist & Saved Tenders</h1>
          <p className="page-subtitle">
            {saved.length} saved opportunity{saved.length === 1 ? '' : 's'} stored privately in your browser&apos;s IndexedDB
          </p>
        </div>
        {saved.length > 0 && (
          <button
            type="button"
            className="btn btn-ai"
            onClick={() => onAskGemini(saved.slice(0, 5))}
          >
            <Sparkles size={15} /> Analyze Shortlist in Gemini
          </button>
        )}
      </div>

      {saved.length === 0 ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Bookmark any tender to track its bid/no-bid decision, private notes, document checklist, and follow-up tasks here.
          </p>
        </div>
      ) : (
        <div className="tender-grid">
          {saved.map((t) => (
            <TenderCard
              key={t.id}
              tender={t}
              saved
              comparing={compareIds.includes(t.id)}
              relevance={relevanceMap[t.id] ?? null}
              onOpen={onOpenTender}
              onToggleSave={onToggleSave}
              onToggleCompare={onToggleCompare}
              onShare={onShare}
              onAskGemini={(item) => onAskGemini([item])}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* 2. Digests & Amendments Page */
export function DigestsPage({
  digests,
  amendments,
  tenders,
  onOpenTender,
}: {
  digests: DigestEntry[];
  amendments: AmendmentsFile | null;
  tenders: TenderRecord[];
  onOpenTender: (id: string) => void;
}) {
  const byId = new Map(tenders.map((t) => [t.id, t]));
  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Digests & Amendments</h1>
          <p className="page-subtitle">
            Morning (08:00), Midday (12:00), and Evening (18:00) Asia/Colombo procurement briefings & detected notice changes
          </p>
        </div>
      </div>

      <div className="section-heading" style={{ marginTop: 0 }}>
        <h2>Scheduled Digests</h2>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {digests.map((d) => (
          <section key={d.id} className="surface surface-padded">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-brand">{d.slotLabel}</span>
                <strong>{d.dateColombo}</strong>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                Generated {formatColomboDateTime(d.generatedAt)}
              </span>
            </div>
            <p style={{ margin: '10px 0', fontSize: 14, color: 'var(--text-secondary)' }}>{d.summary}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <span className="badge badge-ok">Active: {d.stats.totalActive}</span>
              <span className="badge badge-brand">New: {d.stats.newCount}</span>
              <span className="badge badge-danger">Closing ≤7d: {d.stats.closingSoonCount}</span>
              <span className="badge badge-warn">Amended: {d.stats.amendedCount}</span>
            </div>
            {d.newTenderIds.length > 0 && (
              <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {d.newTenderIds.slice(0, 6).map((tid) => {
                  const t = byId.get(tid);
                  if (!t) return null;
                  return (
                    <button
                      key={tid}
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onOpenTender(tid)}
                    >
                      {t.title.slice(0, 48)}…
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>

      <div className="section-heading">
        <h2>Amendments & Deadline Change Tracker</h2>
      </div>
      <section className="surface surface-padded">
        {!amendments || amendments.items.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            No post-publication amendments or deadline shifts detected yet. Every scheduled run hashes official fields and logs diffs automatically here.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {amendments.items.map((item, i) => (
              <div
                key={`${item.tenderId}-${i}`}
                style={{
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '10px 12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => onOpenTender(item.tenderId)}
                    style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 600, textAlign: 'left' }}
                  >
                    {item.tenderTitle}
                  </button>
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                    {formatColomboDateTime(item.detectedAt)}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                  {item.summary}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* 3. Deadline Calendar Page */
export function CalendarPage({
  tenders,
  onOpenTender,
}: {
  tenders: TenderRecord[];
  onOpenTender: (id: string) => void;
}) {
  const withDeadlines = tenders
    .filter((t) => t.closingAt && t.status !== 'awarded' && t.status !== 'cancelled')
    .sort((a, b) => Date.parse(a.closingAt!) - Date.parse(b.closingAt!));

  const downloadIcs = (t: TenderRecord) => {
    if (!t.closingAt) return;
    const dt = new Date(t.closingAt).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Tender LK//Sri Lanka Procurement//EN',
      'BEGIN:VEVENT',
      `UID:${t.id}@tender-lk`,
      `DTSTART:${dt}`,
      `DTEND:${dt}`,
      `SUMMARY:[Tender Deadline] ${t.title.replace(/\n/g, ' ')}`,
      `DESCRIPTION:Entity: ${t.procuringEntity}\\nRef: ${t.referenceNumber ?? t.sourceId}\\nOfficial URL: ${t.sourceUrl}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${t.id}-deadline.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Submission Deadline Calendar</h1>
          <p className="page-subtitle">
            Chronological bid closing dates in Sri Lanka Time (Asia/Colombo, UTC+05:30)
          </p>
        </div>
      </div>

      {withDeadlines.length === 0 ? (
        <div className="surface surface-padded">
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No tenders currently have explicit machine-parsed closing timestamps. Check individual notices and attached PDFs for exact dates.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {withDeadlines.map((t) => {
            const cd = formatCountdown(t.closingAt, t.status);
            return (
              <div
                key={t.id}
                className="surface surface-padded"
                style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className={statusBadgeClass(t.status)}>{cd.label}</span>
                    <span style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {formatColomboDateTime(t.closingAt)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTender(t.id)}
                    style={{ border: 'none', background: 'transparent', padding: 0, textAlign: 'left', fontWeight: 600, fontSize: 15 }}
                  >
                    {t.title}
                  </button>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {t.procuringEntity} {t.referenceNumber ? `· ${t.referenceNumber}` : ''}
                  </div>
                </div>
                <button type="button" className="btn btn-sm" onClick={() => downloadIcs(t)}>
                  <CalendarIcon size={14} /> Add .ics
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* 4. Side-by-Side Comparison Page */
export function ComparePage({
  tenders,
  compareIds,
  relevanceMap,
  onRemoveCompare,
  onClearCompare,
  onOpenTender,
  onAskGemini,
}: {
  tenders: TenderRecord[];
  compareIds: string[];
  relevanceMap: Record<string, RelevanceEvaluation | null>;
  onRemoveCompare: (id: string) => void;
  onClearCompare: () => void;
  onOpenTender: (id: string) => void;
  onAskGemini: (tenders: TenderRecord[]) => void;
}) {
  const selected = compareIds
    .map((id) => tenders.find((t) => t.id === id))
    .filter((t): t is TenderRecord => Boolean(t));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Compare Tenders</h1>
          <p className="page-subtitle">
            Evaluate up to 4 procurement opportunities side-by-side before making bid/no-bid commitments
          </p>
        </div>
        {selected.length > 0 && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-ai" onClick={() => onAskGemini(selected)}>
              <Sparkles size={15} /> Compare in Gemini AI Pro
            </button>
            <button type="button" className="btn" onClick={onClearCompare}>
              Clear All
            </button>
          </div>
        )}
      </div>

      {selected.length === 0 ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 40 }}>
          <GitCompare size={28} style={{ color: 'var(--text-tertiary)', marginBottom: 8 }} />
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Tap the Compare icon on any tender card in Dashboard or Explore to add up to 4 tenders here.
          </p>
        </div>
      ) : (
        <div className="surface table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 170 }}>Attribute</th>
                {selected.map((t) => (
                  <th key={t.id} style={{ minWidth: 230 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => onOpenTender(t.id)}
                        style={{ border: 'none', background: 'transparent', padding: 0, textAlign: 'left', fontWeight: 700, textTransform: 'none', fontSize: 13.5, color: 'var(--text-primary)' }}
                      >
                        {t.title.slice(0, 75)}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        aria-label="Remove"
                        onClick={() => onRemoveCompare(t.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Procuring Entity</strong></td>
                {selected.map((t) => <td key={t.id}>{t.procuringEntity}</td>)}
              </tr>
              <tr>
                <td><strong>Status</strong></td>
                {selected.map((t) => (
                  <td key={t.id}><span className={statusBadgeClass(t.status)}>{t.status}</span></td>
                ))}
              </tr>
              <tr>
                <td><strong>Closing Deadline</strong></td>
                {selected.map((t) => <td key={t.id}>{formatColomboDateTime(t.closingAt)}</td>)}
              </tr>
              <tr>
                <td><strong>Category / Group</strong></td>
                {selected.map((t) => <td key={t.id}>{t.category} ({t.procurementGroup})</td>)}
              </tr>
              <tr>
                <td><strong>Method</strong></td>
                {selected.map((t) => <td key={t.id}>{t.procurementMethod || 'Not specified'}</td>)}
              </tr>
              <tr>
                <td><strong>Disclosed Value</strong></td>
                {selected.map((t) => (
                  <td key={t.id}>
                    {formatCurrency(t.estimatedValue.amount, t.estimatedValue.currency, t.estimatedValue.raw)}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Bid Security / Fee</strong></td>
                {selected.map((t) => (
                  <td key={t.id}>
                    {[t.bidSecurity && `Security: ${t.bidSecurity}`, t.documentFee && `Fee: ${t.documentFee}`]
                      .filter(Boolean)
                      .join(' · ') || 'See official notice'}
                  </td>
                ))}
              </tr>
              <tr>
                <td><strong>Profile Fit</strong></td>
                {selected.map((t) => {
                  const r = relevanceMap[t.id];
                  return <td key={t.id}>{r ? `${r.recommendation} (${r.score}/100)` : 'No profile'}</td>;
                })}
              </tr>
              <tr>
                <td><strong>Official Source</strong></td>
                {selected.map((t) => (
                  <td key={t.id}>
                    <a href={t.sourceUrl} target="_blank" rel="noopener noreferrer">
                      Open Notice ↗
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* 5. Sync History & Source Health Page */
export function SyncHealthPage({
  syncStatus,
  localImportCount,
  localUnsyncedCount,
  crawlHistory,
  refreshing,
  onRefreshData,
  onOpenImportModal,
  onCrawlPromise,
}: {
  syncStatus: SyncStatus | null;
  localImportCount: number;
  localUnsyncedCount: number;
  crawlHistory: import('../types/tender').CrawlRunTelemetry[];
  refreshing: boolean;
  onRefreshData: () => void;
  onOpenImportModal: () => void;
  onCrawlPromise: () => void;
}) {
  const lastMobileCrawl = crawlHistory.find(
    (c) => c.method === 'android-native-capacitor' || c.method === 'direct-pwa-cors' || c.method === 'ios-shortcut',
  );
  const lastWindowsCrawl = crawlHistory.find((c) => c.method === 'windows-local');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Source Health &amp; Sync History</h1>
          <p className="page-subtitle">
            Unified monitoring across cloud schedulers (08:00, 12:00, 18:00 LKT), mobile Sri Lanka crawling, and optional Windows crawling
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={onCrawlPromise}>
            Crawl PROMISe Now
          </button>
          <button type="button" className="btn" onClick={onRefreshData} disabled={refreshing}>
            <RefreshCw size={15} /> {refreshing ? 'Checking…' : 'Reload Cloud Dataset'}
          </button>
          <button type="button" className="btn" onClick={onOpenImportModal}>
            <Upload size={15} /> Manual Fallback Import
          </button>
        </div>
      </div>

      {localUnsyncedCount > 0 && (
        <div className="banner banner-info">
          <span>
            <strong>Local-Only Records Active:</strong> {localUnsyncedCount} locally collected PROMISe tender{localUnsyncedCount > 1 ? 's are' : ' is'} visible on this device and not yet published to GitHub.
          </span>
          <button type="button" className="btn btn-sm btn-primary" onClick={onCrawlPromise}>
            Sync to GitHub PR
          </button>
        </div>
      )}

      <div className="banner banner-warn">
        <span style={{ fontSize: 12.5 }}>
          <strong>Coverage Disclosure:</strong> Cloud ingestion provides live Ministry of Finance Treasury and World Bank Sri Lanka notices. Comprehensive PROMISe (<code>promise.lk</code>) coverage requires executing <strong>Crawl PROMISe Now</strong> from a Sri Lankan mobile/Wi-Fi connection (Android APK, iOS Shortcut, or Windows Local Crawler).
        </span>
      </div>

      {syncStatus && (
        <>
          <div className="kpi-grid" style={{ marginBottom: 18 }}>
            <div className="kpi-card">
              <span className="kpi-label">Last Cloud Attempt</span>
              <span className="kpi-value" style={{ fontSize: 15 }}>
                {formatColomboDateTime(syncStatus.lastAttemptedAt)}
              </span>
              <span className="kpi-meta">{formatRelativeTime(syncStatus.lastAttemptedAt)}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Last Cloud Success</span>
              <span className="kpi-value" style={{ fontSize: 15, color: 'var(--brand)' }}>
                {formatColomboDateTime(syncStatus.lastSuccessfulAt)}
              </span>
              <span className="kpi-meta">Preserves dataset on outages</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Next Scheduled Run</span>
              <span className="kpi-value" style={{ fontSize: 15 }}>
                {formatColomboDateTime(syncStatus.nextScheduledColombo)}
              </span>
              <span className="kpi-meta">08:00 · 12:00 · 18:00 LKT</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Local Records</span>
              <span className="kpi-value">{localImportCount}</span>
              <span className="kpi-meta">{localUnsyncedCount} unsynced local-only</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Mobile Crawls</span>
              <span className="kpi-value">{crawlHistory.length}</span>
              <span className="kpi-meta">Recorded on this device</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Active Cloud Notices</span>
              <span className="kpi-value">{syncStatus.totals.active}</span>
              <span className="kpi-meta">{syncStatus.totals.all} total indexed</span>
            </div>
          </div>

          <div className="section-heading">
            <h2>All 5 Procurement Source Channels</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Cloud connectors: PROMISe Cloud, Treasury LK, World Bank LK */}
            {syncStatus.sources.map((s) => (
              <section key={s.sourceSystem} className="surface surface-padded">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {s.status === 'ok' ? (
                      <CheckCircle2 size={18} color="var(--status-ok)" />
                    ) : (
                      <ShieldAlert size={18} color="var(--status-warn)" />
                    )}
                    <strong>
                      {s.sourceSystem === 'promise-lk' ? '1. PROMISe Cloud Connection (GitHub Actions)' : s.label}
                    </strong>
                    <span className={`badge ${s.status === 'ok' ? 'badge-ok' : 'badge-warn'}`}>
                      {s.status.toUpperCase()}
                    </span>
                    <span className="badge badge-muted">Cloud Runner</span>
                  </div>
                  <a href={s.officialUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5 }}>
                    {s.officialUrl} <ExternalLink size={12} />
                  </a>
                </div>
                <p style={{ margin: '8px 0 4px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  {s.notes}
                </p>
                {s.errorMessage && (
                  <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--status-warn)' }}>
                    Diagnostic: {s.errorMessage}
                  </p>
                )}
                <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>
                  Fetched: {s.fetchedCount} · New: {s.newCount} · Updated: {s.updatedCount} · Last attempt: {formatColomboDateTime(s.lastAttemptedAt)}
                </div>
              </section>
            ))}

            {/* Channel 4: PROMISe Mobile Crawling */}
            <section className="surface surface-padded">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {lastMobileCrawl?.status === 'success' ? (
                    <CheckCircle2 size={18} color="var(--status-ok)" />
                  ) : (
                    <Smartphone size={18} color="var(--brand)" />
                  )}
                  <strong>PROMISe Mobile Crawling (Sri Lanka Device Network)</strong>
                  <span className={`badge ${lastMobileCrawl?.status === 'success' ? 'badge-ok' : 'badge-brand'}`}>
                    {lastMobileCrawl ? lastMobileCrawl.status.toUpperCase() : 'READY ON DEMAND'}
                  </span>
                  <span className="badge badge-muted">
                    {lastMobileCrawl?.method || 'Android APK / iOS Shortcut / PWA'}
                  </span>
                </div>
                <button type="button" className="btn btn-sm btn-primary" onClick={onCrawlPromise}>
                  Crawl Now
                </button>
              </div>
              <p style={{ margin: '8px 0 4px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                {lastMobileCrawl
                  ? `Last mobile crawl discovered ${lastMobileCrawl.noticesDiscovered} notice(s) (${lastMobileCrawl.newRecords} new, ${lastMobileCrawl.updatedRecords} updated). Sync status: ${lastMobileCrawl.syncStatus}.`
                  : 'No mobile crawl executed on this device yet. Tap Crawl Now on your Sri Lankan Wi-Fi or mobile network.'}
              </p>
              <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text-tertiary)' }}>
                Last attempt: {lastMobileCrawl ? formatColomboDateTime(lastMobileCrawl.startedAt) : 'Not yet run on this device'}
              </div>
            </section>

            {/* Channel 5: PROMISe Windows Local Crawler */}
            <section className="surface surface-padded">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle2 size={18} color="var(--text-tertiary)" />
                  <strong>PROMISe Windows Local Crawler (Optional)</strong>
                  <span className="badge badge-muted">
                    {lastWindowsCrawl ? lastWindowsCrawl.status.toUpperCase() : 'OPTIONAL PACKAGE READY'}
                  </span>
                  <span className="badge badge-muted">PowerShell + Task Scheduler</span>
                </div>
                <a
                  href="https://github.com/jayasahan/tender-lk/tree/main/scripts/windows"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 12.5 }}
                >
                  scripts/windows ↗
                </a>
              </div>
              <p style={{ margin: '8px 0 4px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Optional Windows Sri Lanka desktop package supporting deterministic HTTP + optional Playwright fallback, PDF extraction, Sinhala/Tamil/English text, and 08:00/12:00/18:00 Task Scheduler sync. PC is never required for mobile crawling.
              </p>
            </section>
          </div>

          <div className="section-heading">
            <h2>Recent Cloud Synchronization Runs</h2>
          </div>
          <div className="surface table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Run Time (LKT)</th>
                  <th>Trigger</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>New</th>
                  <th>Amended</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {syncStatus.recentRuns.map((run) => (
                  <tr key={run.runId}>
                    <td>{formatColomboDateTime(run.startedAt)}</td>
                    <td>{run.trigger}</td>
                    <td>
                      <span
                        className={`badge ${
                          run.status === 'success'
                            ? 'badge-ok'
                            : run.status === 'partial'
                              ? 'badge-warn'
                              : 'badge-danger'
                        }`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td>{run.totalTenders}</td>
                    <td>{run.newTenders}</td>
                    <td>{run.amendedTenders}</td>
                    <td>{(run.durationMs / 1000).toFixed(1)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* 6. Settings, Business Profiles, PWA Install & Private Data Backup Page */
export function SettingsPage({
  profiles,
  prefs,
  canInstallPwa,
  onInstallPwa,
  onSaveProfile,
  onDeleteProfile,
  onSelectActiveProfile,
  onUpdatePrefs,
  onExportBackup,
  onImportBackup,
  onClearAllPrivateData,
  onNavigate,
  onToast,
}: {
  profiles: BusinessProfile[];
  prefs: UiPreferences;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onSaveProfile: (p: BusinessProfile) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
  onSelectActiveProfile: (id: string) => Promise<void>;
  onUpdatePrefs: (next: UiPreferences) => void;
  onExportBackup: () => Promise<LocalWorkspaceBackup>;
  onImportBackup: (b: LocalWorkspaceBackup) => Promise<void>;
  onClearAllPrivateData: () => Promise<void>;
  onNavigate: (route: string) => void;
  onToast: (msg: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [industries, setIndustries] = useState('ICT & Digital Systems, Consultancy & Advisory');
  const [products, setProducts] = useState('software, cloud, cybersecurity, workstation, consulting');
  const [districts, setDistricts] = useState('All Island');
  const [minVal, setMinVal] = useState('');
  const [maxVal, setMaxVal] = useState('50000000');
  const [yearsExp, setYearsExp] = useState('5');
  const [certs, setCerts] = useState('ISO 9001, Business Registration');
  const [resources, setResources] = useState('');
  const [excluded, setExcluded] = useState('');

  const handleSave = async () => {
    if (!name.trim()) {
      onToast('Please enter a company / profile name.');
      return;
    }
    const splitList = (s: string) =>
      s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);

    const profile: BusinessProfile = {
      id: editingId || `profile-${Date.now()}`,
      name: name.trim(),
      industries: splitList(industries),
      productsAndServices: splitList(products),
      districts: splitList(districts),
      minContractValueLkr: minVal ? Number(minVal) : null,
      maxContractValueLkr: maxVal ? Number(maxVal) : null,
      yearsExperience: Number(yearsExp) || 0,
      certifications: splitList(certs),
      availableResources: resources.trim(),
      excludedCategories: splitList(excluded),
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
    await onSaveProfile(profile);
    setEditingId(null);
    setName('');
    onToast(`Saved business profile "${profile.name}" locally in IndexedDB.`);
  };

  const handleDownloadBackup = async () => {
    const backup = await onExportBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tender-lk-private-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Private workspace backup downloaded.');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings &amp; Business Profiles</h1>
          <p className="page-subtitle">
            All profiles, saved tenders, and notes are stored strictly on your device (IndexedDB) — never sent to GitHub
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('crawl')}>
            Crawl PROMISe Now
          </button>
          <button type="button" className="btn btn-ai" onClick={() => onNavigate('ai-settings')}>
            <Sparkles size={14} /> Gemini API Key (BYOK)
          </button>
        </div>
      </div>

      {/* Appearance & PWA Install */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 20 }}>
        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 12px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
            Appearance
          </h2>
          <div className="segmented-control">
            {(['system', 'light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`segmented-btn ${prefs.theme === mode ? 'active' : ''}`}
                onClick={() => onUpdatePrefs({ ...prefs, theme: mode })}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>
        </section>

        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 8px', fontSize: 16, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Smartphone size={17} /> Install Tender LK App (PWA)
          </h2>
          {canInstallPwa ? (
            <button type="button" className="btn btn-primary" onClick={onInstallPwa}>
              Install Tender LK on This Device
            </button>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <li><strong>iPhone / iPad (Safari):</strong> Tap Share → <em>Add to Home Screen</em>.</li>
              <li><strong>Android (Chrome):</strong> Tap menu (⋮) → <em>Install app</em>.</li>
              <li><strong>macOS / Windows (Chrome / Edge):</strong> Click the install icon in the address bar.</li>
            </ul>
          )}
        </section>
      </div>

      {/* Business Profiles */}
      <section className="surface surface-padded" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 17, fontFamily: 'var(--font-display)' }}>
          Business Profiles (Relevance Ranking)
        </h2>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Configure one or more company profiles to rank tenders transparently as <strong>Pursue</strong>, <strong>Investigate</strong>, or <strong>Low Fit</strong>.
        </p>

        {profiles.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
            {profiles.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${p.isActive ? 'var(--brand)' : 'var(--border-hairline)'}`,
                  background: p.isActive ? 'var(--brand-soft)' : 'var(--bg-canvas)',
                }}
              >
                <div>
                  <strong>{p.name}</strong> {p.isActive && <span className="badge badge-ok">Active</span>}
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                    Industries: {p.industries.join(', ')} · Districts: {p.districts.join(', ')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {!p.isActive && (
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => onSelectActiveProfile(p.id)}>
                      Set Active
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setEditingId(p.id);
                      setName(p.name);
                      setIndustries(p.industries.join(', '));
                      setProducts(p.productsAndServices.join(', '));
                      setDistricts(p.districts.join(', '));
                      setMinVal(p.minContractValueLkr ? String(p.minContractValueLkr) : '');
                      setMaxVal(p.maxContractValueLkr ? String(p.maxContractValueLkr) : '');
                      setYearsExp(String(p.yearsExperience));
                      setCerts(p.certifications.join(', '));
                      setResources(p.availableResources);
                      setExcluded(p.excludedCategories.join(', '));
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => onDeleteProfile(p.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <div>
            <label className="field-label" htmlFor="bp-name">Company / Profile Name</label>
            <input id="bp-name" className="field-input" style={{ width: '100%' }} placeholder="e.g., LankaTech Solutions (Pvt) Ltd" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-ind">Target Industries (comma-separated)</label>
            <input id="bp-ind" className="field-input" style={{ width: '100%' }} value={industries} onChange={(e) => setIndustries(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-prod">Products & Services Keywords</label>
            <input id="bp-prod" className="field-input" style={{ width: '100%' }} value={products} onChange={(e) => setProducts(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-dist">Districts (or &quot;All Island&quot;)</label>
            <input id="bp-dist" className="field-input" style={{ width: '100%' }} value={districts} onChange={(e) => setDistricts(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-min">Min Contract Value (LKR)</label>
            <input id="bp-min" type="number" className="field-input" style={{ width: '100%' }} placeholder="Optional" value={minVal} onChange={(e) => setMinVal(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-max">Max Contract Value (LKR)</label>
            <input id="bp-max" type="number" className="field-input" style={{ width: '100%' }} value={maxVal} onChange={(e) => setMaxVal(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-exp">Years of Experience</label>
            <input id="bp-exp" type="number" className="field-input" style={{ width: '100%' }} value={yearsExp} onChange={(e) => setYearsExp(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-cert">Certifications (CIDA, ISO, etc.)</label>
            <input id="bp-cert" className="field-input" style={{ width: '100%' }} value={certs} onChange={(e) => setCerts(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-excl">Excluded Categories / Keywords</label>
            <input id="bp-excl" className="field-input" style={{ width: '100%' }} placeholder="e.g., Pharmaceuticals, Uniforms" value={excluded} onChange={(e) => setExcluded(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="bp-res">Available Resources</label>
            <input id="bp-res" className="field-input" style={{ width: '100%' }} placeholder="e.g., 12 engineers, Colombo warehouse" value={resources} onChange={(e) => setResources(e.target.value)} />
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            <Plus size={15} /> {editingId ? 'Update Profile' : 'Save Business Profile'}
          </button>
        </div>
      </section>

      {/* Private Local Data Backup & Reset */}
      <section className="surface surface-padded">
        <h2 style={{ margin: '0 0 6px', fontSize: 17, fontFamily: 'var(--font-display)' }}>
          Private Local Data Portability & Privacy
        </h2>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Transfer your private bookmarks, notes, tasks, and business profiles between your phone and laptop using an encrypted-safe local JSON file — zero cloud database required.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button type="button" className="btn" onClick={handleDownloadBackup}>
            <Download size={15} /> Export Private Backup (.json)
          </button>
          <label className="btn" style={{ display: 'inline-flex' }}>
            <Upload size={15} /> Import Private Backup
            <input
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const parsed = JSON.parse(await f.text()) as LocalWorkspaceBackup;
                  await onImportBackup(parsed);
                  onToast('Private workspace backup restored.');
                } catch {
                  onToast('Invalid backup JSON file.');
                }
              }}
            />
          </label>
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (window.confirm('Clear all private saved tenders, notes, profiles, and local imports on this device?')) {
                await onClearAllPrivateData();
                onToast('All private local data cleared.');
              }
            }}
          >
            <Trash2 size={15} /> Clear Local Private Data
          </button>
        </div>
      </section>
    </div>
  );
}
