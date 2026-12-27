import { useMemo, useState } from 'react';
import {
  Bell,
  BookmarkCheck,
  CheckCircle2,
  CloudUpload,
  Download,
  ExternalLink,
  FolderOpen,
  GitCompare,
  Info,
  KeyRound,
  Palette,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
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
  WorkflowStage,
} from '../types/tender';
import {
  defaultUserTenderState,
  normalizeWorkflowStage,
  WORKFLOW_STAGES,
  type CanonicalWorkflowStage,
  type LocalWorkspaceBackup,
  type UiPreferences,
} from '../lib/storage';
import {
  DESIGN_SYSTEMS,
  type AppearanceSettings,
} from '../lib/themeEngine';
import { detectPlatformCapability } from '../lib/mobileCrawler';
import { buildSafeDiagnosticsExport, CURRENT_APP_VERSION } from '../lib/desktopBridge';
import { getStoredGeminiApiKey } from '../lib/geminiClient';
import {
  loadPersonalizationConfig,
  PERSONALIZATION_DISCLAIMER,
  resetPersonalization,
  savePersonalizationConfig,
} from '../lib/personalization';
import {
  formatColomboDate,
  formatColomboDateTime,
  formatCountdown,
  formatCurrency,
  formatRelativeTime,
} from '../lib/format';
import { sourceShortLabel, statusBadgeClass } from '../components/TenderCard';
import { BrandLogo } from '../components/BrandLogo';

function computePrepProgress(tender: TenderRecord, state: UserTenderState | undefined) {
  const docs = tender.requiredDocuments ?? [];
  const manualItems = state?.manualChecklistItems ?? [];
  const tasks = state?.tasks ?? [];

  let completedDocs = 0;
  for (const doc of docs) {
    if (state?.checklistCompleted?.[doc]) completedDocs += 1;
  }
  const completedManual = manualItems.filter((item) => item.completed).length;
  const completedTasks = tasks.filter((task) => task.done).length;

  const total = docs.length + manualItems.length + tasks.length;
  const completed = completedDocs + completedManual + completedTasks;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { completed, total, percent };
}

/* 1. Unified Tender Workspace (Saved / Shortlist Page) */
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
  onUpdateUserState,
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
  onUpdateUserState?: (next: UserTenderState) => void | Promise<void>;
}) {
  const [stageFilter, setStageFilter] = useState<CanonicalWorkflowStage | 'all'>('all');

  const saved = useMemo(
    () => tenders.filter((t) => userStates[t.id]?.saved),
    [tenders, userStates],
  );

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: saved.length };
    for (const s of WORKFLOW_STAGES) counts[s.id] = 0;
    for (const t of saved) {
      const normalized = normalizeWorkflowStage(userStates[t.id]?.stage);
      counts[normalized] = (counts[normalized] ?? 0) + 1;
    }
    return counts;
  }, [saved, userStates]);

  const visibleSaved = useMemo(() => {
    if (stageFilter === 'all') return saved;
    return saved.filter(
      (t) => normalizeWorkflowStage(userStates[t.id]?.stage) === stageFilter,
    );
  }, [saved, stageFilter, userStates]);

  const handleStageChange = (tenderId: string, nextStage: WorkflowStage) => {
    if (!onUpdateUserState) return;
    const prev = userStates[tenderId] ?? defaultUserTenderState(tenderId);
    void onUpdateUserState({
      ...prev,
      saved: true,
      stage: nextStage,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Unified Tender Workspace</h1>
          <p className="page-subtitle">
            <span className="tabular-nums">{saved.length}</span> saved opportunity
            {saved.length === 1 ? '' : 's'} tracked privately in your browser&apos;s IndexedDB across all 10 workflow stages
          </p>
        </div>
        {saved.length > 0 && (
          <button
            type="button"
            className="btn btn-ai"
            onClick={() => onAskGemini(visibleSaved.length > 0 ? visibleSaved.slice(0, 5) : saved.slice(0, 5))}
          >
            <Sparkles size={15} /> Analyze Shortlist in Gemini
          </button>
        )}
      </div>

      {/* 10-Stage Workflow Filter Pills */}
      {saved.length > 0 && (
        <div
          className="surface surface-padded"
          style={{ marginBottom: 16 }}
        >
          <div
            role="group"
            aria-label="Filter saved tenders by workflow stage"
            style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
          >
            <button
              type="button"
              className={`btn btn-sm ${stageFilter === 'all' ? 'btn-primary' : 'btn-ghost'}`}
              aria-pressed={stageFilter === 'all'}
              onClick={() => setStageFilter('all')}
            >
              All <span className="tabular-nums">({stageCounts.all})</span>
            </button>
            {WORKFLOW_STAGES.map((stage) => (
              <button
                key={stage.id}
                type="button"
                className={`btn btn-sm ${stageFilter === stage.id ? 'btn-primary' : 'btn-ghost'}`}
                aria-pressed={stageFilter === stage.id}
                onClick={() => setStageFilter(stage.id)}
              >
                {stage.label}{' '}
                <span className="tabular-nums">({stageCounts[stage.id] ?? 0})</span>
              </button>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 8 }}>
            Preparation progress bars track your local document checklist and follow-up tasks only — not official eligibility or qualification.
          </div>
        </div>
      )}

      {saved.length === 0 ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Bookmark any tender to track its workflow stage, bid/no-bid decision, private notes, document checklist, supplier quotes, and follow-up tasks here.
          </p>
        </div>
      ) : visibleSaved.length === 0 ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 36 }}>
          <p style={{ margin: '0 0 10px', color: 'var(--text-secondary)' }}>
            No saved tenders are currently in the <strong>{WORKFLOW_STAGES.find((s) => s.id === stageFilter)?.label}</strong> stage.
          </p>
          <button type="button" className="btn btn-sm" onClick={() => setStageFilter('all')}>
            Show All Saved ({saved.length})
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {visibleSaved.map((t) => {
            const state = userStates[t.id] ?? defaultUserTenderState(t.id);
            const normalizedStage = normalizeWorkflowStage(state.stage);
            const progress = computePrepProgress(t, state);
            const countdown = formatCountdown(t.closingAt, t.status);
            const relevance = relevanceMap[t.id] ?? null;
            const comparing = compareIds.includes(t.id);

            return (
              <article
                key={t.id}
                className="surface surface-padded"
                aria-label={`Workspace item: ${t.title}`}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 8,
                  }}
                >
                  <span className={statusBadgeClass(t.status)}>
                    {t.status === 'closing-soon'
                      ? 'Closing Soon'
                      : t.status.charAt(0).toUpperCase() + t.status.slice(1)}
                  </span>
                  <span className="badge badge-muted">
                    {sourceShortLabel(t.sourceSystem, t.sourceLabel)}
                  </span>
                  {t.district && <span className="badge badge-muted">{t.district}</span>}
                  {relevance && (
                    <span
                      className={
                        relevance.recommendation === 'Pursue'
                          ? 'badge badge-ok'
                          : relevance.recommendation === 'Investigate'
                            ? 'badge badge-info'
                            : 'badge badge-muted'
                      }
                    >
                      Fit {relevance.score} · {relevance.recommendation}
                    </span>
                  )}
                  <span
                    className="tabular-nums"
                    style={{
                      marginLeft: 'auto',
                      fontSize: 12,
                      fontWeight: countdown.urgency === 'urgent' ? 700 : 500,
                      color:
                        countdown.urgency === 'urgent'
                          ? 'var(--status-danger)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {countdown.label}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 12,
                    marginBottom: 10,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <button
                      type="button"
                      onClick={() => onOpenTender(t.id)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 0,
                        textAlign: 'left',
                        fontSize: 16,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        lineHeight: 1.35,
                        cursor: 'pointer',
                      }}
                    >
                      {t.title}
                    </button>
                    <div
                      style={{
                        fontSize: 12.5,
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '4px 12px',
                      }}
                    >
                      <span>{t.procuringEntity}</span>
                      {t.referenceNumber && <span className="tabular-nums">Ref: {t.referenceNumber}</span>}
                      {t.closingAt && (
                        <span className="tabular-nums">Closes: {formatColomboDate(t.closingAt)}</span>
                      )}
                      {state.assignee && <span>Owner: {state.assignee}</span>}
                    </div>
                  </div>

                  {/* Workflow Stage Selector */}
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 185 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Workflow Stage
                    </span>
                    <select
                      className="field-select"
                      aria-label={`Workflow stage for ${t.title}`}
                      value={normalizedStage}
                      disabled={!onUpdateUserState}
                      onChange={(e) => handleStageChange(t.id, e.target.value as WorkflowStage)}
                    >
                      {WORKFLOW_STAGES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Checklist + Task Preparation Progress Bar */}
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-canvas)',
                    border: '1px solid var(--border-hairline)',
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12,
                      marginBottom: 5,
                    }}
                  >
                    <span className="tabular-nums" style={{ fontWeight: 600 }}>
                      {progress.completed} of {progress.total} prep items completed
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      Tracks preparation tasks only — not official eligibility
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Preparation progress for ${t.title}`}
                    aria-valuenow={progress.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    style={{
                      height: 6,
                      borderRadius: 999,
                      background: 'var(--border-hairline)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${progress.percent}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: progress.percent === 100 ? 'var(--status-ok)' : 'var(--brand)',
                        transition: 'width 200ms var(--ease-fluid, ease)',
                      }}
                    />
                  </div>
                </div>

                {/* Quick Workspace Actions */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onOpenTender(t.id)}
                  >
                    <FolderOpen size={14} /> Open Workspace
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onShare(t)}
                  >
                    <Share2 size={14} /> Share Brief
                  </button>
                  <button
                    type="button"
                    className="btn btn-ai btn-sm"
                    onClick={() => onAskGemini([t])}
                  >
                    <Sparkles size={14} /> Ask Gemini
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${comparing ? 'btn-primary' : 'btn-ghost'}`}
                    onClick={() => onToggleCompare(t.id)}
                  >
                    <GitCompare size={14} /> {comparing ? 'Comparing' : 'Compare'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onToggleSave(t.id)}
                  >
                    <BookmarkCheck size={14} /> Remove
                  </button>
                </div>
              </article>
            );
          })}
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
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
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
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 12.5 }}>
                  <span className="badge badge-warn">{item.field}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{item.previousValue ?? 'None'}</span>
                  <span aria-hidden="true">→</span>
                  <strong style={{ color: 'var(--text-primary)' }}>{item.newValue ?? 'Updated'}</strong>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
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

/* 3. Deadline Calendar Page — Upgraded Apple-Style Grid Calendar */
export { CalendarPage } from './CalendarPage';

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

/* 6. Unified Settings Hub: Appearance, AI, Crawler, GitHub Sync, Business Profiles, Notifications, Privacy, Diagnostics */
export function SettingsPage({
  profiles,
  appearance,
  syncStatus,
  localUnsyncedCount,
  canInstallPwa,
  onInstallPwa,
  onSaveProfile,
  onDeleteProfile,
  onSelectActiveProfile,
  onUpdateAppearance,
  onExportBackup,
  onImportBackup,
  onClearAllPrivateData,
  onPersonalizationChange,
  onNavigate,
  onToast,
}: {
  profiles: BusinessProfile[];
  prefs?: UiPreferences;
  appearance: AppearanceSettings;
  syncStatus: SyncStatus | null;
  localUnsyncedCount: number;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onSaveProfile: (p: BusinessProfile) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
  onSelectActiveProfile: (id: string) => Promise<void>;
  onUpdateAppearance: (patch: Partial<AppearanceSettings>) => void;
  onExportBackup: () => Promise<LocalWorkspaceBackup>;
  onImportBackup: (b: LocalWorkspaceBackup) => Promise<void>;
  onClearAllPrivateData: () => Promise<void>;
  onPersonalizationChange?: () => void;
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
  const [personalizationEnabled, setPersonalizationEnabled] = useState<boolean>(
    () => loadPersonalizationConfig().enabled,
  );
  const [notifClosingDays, setNotifClosingDays] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('tender-lk-notif-days')) || 7;
    } catch {
      return 7;
    }
  });
  const [notifDigests, setNotifDigests] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tender-lk-notif-digests') !== 'false';
    } catch {
      return true;
    }
  });

  const activeThemeMeta =
    DESIGN_SYSTEMS.find((d) => d.id === appearance.designSystem) ?? DESIGN_SYSTEMS[0];
  const capability = detectPlatformCapability();
  const hasGeminiKey = getStoredGeminiApiKey().trim().length > 0;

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
    onToast('Private workspace backup downloaded (credentials excluded).');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // System Configuration &amp; Privacy</div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Manage themes, Gemini BYOK, PROMISe crawling, GitHub sync, business profiles, notifications, and local privacy.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('appearance')}>
            <Palette size={14} /> Appearance &amp; Themes
          </button>
          <button type="button" className="btn btn-ai" onClick={() => onNavigate('ai-settings')}>
            <Sparkles size={14} /> AI &amp; API Key
          </button>
        </div>
      </div>

      {/* Unified Settings Hub Navigation Cards */}
      <div className="settings-hub-grid" style={{ marginBottom: 20 }}>
        <button type="button" className="settings-hub-card" onClick={() => onNavigate('appearance')}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <Palette size={18} color="var(--brand)" />
            <span className="badge badge-brand">{activeThemeMeta.name}</span>
          </div>
          <strong style={{ fontSize: 15 }}>Appearance &amp; Themes</strong>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            6 design systems · {appearance.colorMode} · {appearance.glassIntensity} glass
          </span>
        </button>

        <button type="button" className="settings-hub-card" onClick={() => onNavigate('downloads')}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <Download size={18} color="var(--brand)" />
            <span className="badge badge-ok">Win · Mac · iOS · Android</span>
          </div>
          <strong style={{ fontSize: 15 }}>Downloads &amp; Devices</strong>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            1-click Windows installer, macOS app, iPhone Apple Shortcut &amp; Android APK
          </span>
        </button>

        <button type="button" className="settings-hub-card" onClick={() => onNavigate('ai-settings')}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <KeyRound size={18} color="var(--ai-accent)" />
            <span className={`badge ${hasGeminiKey ? 'badge-ok' : 'badge-muted'}`}>
              {hasGeminiKey ? 'BYOK Active' : 'Web Handoff'}
            </span>
          </div>
          <strong style={{ fontSize: 15 }}>AI &amp; API Key</strong>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Google AI Studio free-tier key, model selector, token budget &amp; streaming chat
          </span>
        </button>

        <button type="button" className="settings-hub-card" onClick={() => onNavigate('crawl')}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <Radio size={18} color="var(--brand)" />
            <span className="badge badge-muted">{capability.recommendedMethod}</span>
          </div>
          <strong style={{ fontSize: 15 }}>Crawler Settings</strong>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {capability.platformLabel} · Native PROMISe crawling &amp; optional scheduling
          </span>
        </button>

        <button type="button" className="settings-hub-card" onClick={() => onNavigate('sync')}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
            <CloudUpload size={18} color="var(--status-ok)" />
            <span className={`badge ${localUnsyncedCount > 0 ? 'badge-warn' : 'badge-ok'}`}>
              {localUnsyncedCount > 0 ? `${localUnsyncedCount} Unsynced` : 'Cloud Synced'}
            </span>
          </div>
          <strong style={{ fontSize: 15 }}>GitHub Synchronization</strong>
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
            3× daily Asia/Colombo GitHub Actions + reviewable PR publishing for local crawls
          </span>
        </button>
      </div>

      {/* Quick Appearance & PWA Install + Notifications */}
      <div className="two-col-grid" style={{ marginBottom: 20 }}>
        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 10px', fontSize: 15.5, fontFamily: 'var(--font-display)' }}>
            Quick Display Controls &amp; PWA Install
          </h2>
          <div className="toggle-row">
            <span style={{ fontSize: 13, fontWeight: 600 }}>Color Mode</span>
            <div className="segmented-control">
              {(['system', 'light', 'dark'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`segmented-btn ${appearance.colorMode === mode ? 'active' : ''}`}
                  onClick={() => onUpdateAppearance({ colorMode: mode })}
                >
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <div className="toggle-row">
            <span style={{ fontSize: 13, fontWeight: 600 }}>Density</span>
            <div className="segmented-control">
              {(['comfortable', 'compact'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`segmented-btn ${appearance.density === d ? 'active' : ''}`}
                  onClick={() => onUpdateAppearance({ density: d })}
                >
                  {d === 'comfortable' ? 'Comfortable' : 'Compact'}
                </button>
              ))}
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Smartphone size={15} /> Install Tender LK (PWA)
            </div>
            {canInstallPwa ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={onInstallPwa}>
                Install Tender LK on This Device
              </button>
            ) : (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: 'var(--text-secondary)' }}>
                <li><strong>iPhone / iPad:</strong> Safari Share → <em>Add to Home Screen</em>.</li>
                <li><strong>Android:</strong> Chrome menu (⋮) → <em>Install app</em>, or use the native APK.</li>
                <li><strong>Desktop:</strong> Click the install icon in Chrome / Edge address bar.</li>
              </ul>
            )}
          </div>
        </section>

        {/* Section 06: Notifications */}
        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 10px', fontSize: 15.5, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={16} /> Notifications &amp; Digest Alerts
          </h2>
          <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            In-app deadline alerts and morning/midday/evening Colombo digest highlights (zero paid push infrastructure required).
          </p>
          <div className="toggle-row">
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Show Daily Briefing Digests</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>08:00, 12:00 &amp; 18:00 LKT summaries</div>
            </div>
            <input
              type="checkbox"
              aria-label="Show Daily Briefing Digests"
              checked={notifDigests}
              onChange={(e) => {
                setNotifDigests(e.target.checked);
                try {
                  localStorage.setItem('tender-lk-notif-digests', String(e.target.checked));
                } catch {
                  // ignore
                }
                onToast('Updated digest notification preference.');
              }}
              style={{ width: 19, height: 19, accentColor: 'var(--brand)' }}
            />
          </div>
          <div className="toggle-row">
            <div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Closing-Soon Alert Window</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Highlight deadlines within N days</div>
            </div>
            <select
              className="field-select"
              aria-label="Closing soon alert window"
              value={notifClosingDays}
              onChange={(e) => {
                const days = Number(e.target.value);
                setNotifClosingDays(days);
                try {
                  localStorage.setItem('tender-lk-notif-days', String(days));
                } catch {
                  // ignore
                }
                onToast(`Closing-soon alert window set to ${days} days.`);
              }}
            >
              <option value={3}>3 days</option>
              <option value={7}>7 days</option>
              <option value={14}>14 days</option>
            </select>
          </div>
        </section>
      </div>

      {/* Section 05: Business Profiles */}
      <section className="surface surface-padded" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 16.5, fontFamily: 'var(--font-display)' }}>
          <span className="section-index">05</span> Business Profiles (Relevance Ranking)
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
            <label className="field-label" htmlFor="bp-prod">Products &amp; Services Keywords</label>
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

      {/* Local Personalization Card */}
      <section className="surface surface-padded" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            marginBottom: 8,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: 16,
              fontFamily: 'var(--font-display)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <SlidersHorizontal size={16} color="var(--brand)" /> Local Personalization
          </h2>
          <span className={`badge ${personalizationEnabled ? 'badge-ok' : 'badge-muted'}`}>
            {personalizationEnabled ? 'Enabled (On-Device)' : 'Disabled'}
          </span>
        </div>
        <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--text-secondary)' }}>
          {PERSONALIZATION_DISCLAIMER}
        </p>
        <div className="toggle-row" style={{ marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Enable Local Preference Matching</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Highlight explainable matches in Dashboard based on your saved tenders, watched districts, and active profile.
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Enable Local Preference Matching"
            checked={personalizationEnabled}
            onChange={(e) => {
              const next = savePersonalizationConfig({ enabled: e.target.checked });
              setPersonalizationEnabled(next.enabled);
              onPersonalizationChange?.();
              onToast(
                next.enabled
                  ? 'Enabled local preference matching.'
                  : 'Disabled local preference matching — all tenders shown without weighting.',
              );
            }}
            style={{ width: 19, height: 19, accentColor: 'var(--brand)' }}
          />
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            const fresh = resetPersonalization();
            setPersonalizationEnabled(fresh.enabled);
            onPersonalizationChange?.();
            onToast('Reset local personalization preference history.');
          }}
        >
          <RotateCcw size={14} /> Reset Preference History
        </button>
      </section>

      {/* Section 07: Privacy & Local Data + Section 08: About & Diagnostics */}
      <div className="two-col-grid">
        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 6px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
            <span className="section-index">07</span> Privacy &amp; Local Data
          </h2>
          <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--text-secondary)' }}>
            Export bookmarks, notes, tasks, and business profiles as local JSON. API keys and GitHub tokens are{' '}
            <strong>strictly excluded</strong> from backups.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={handleDownloadBackup}>
              <Download size={14} /> Export Backup (.json)
            </button>
            <label className="btn btn-sm" style={{ display: 'inline-flex' }}>
              <Upload size={14} /> Import Backup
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
              className="btn btn-sm btn-danger"
              onClick={async () => {
                if (window.confirm('Clear all private saved tenders, notes, profiles, and local imports on this device?')) {
                  await onClearAllPrivateData();
                  onToast('All private local data cleared.');
                }
              }}
            >
              <Trash2 size={14} /> Clear Local Data
            </button>
          </div>
        </section>

        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 10px', fontSize: 16, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Info size={16} /> <span className="section-index">08</span> About &amp; Diagnostics
          </h2>
          <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
            <BrandLogo variant="wordmark" size={28} />
            <span className="badge badge-brand">v1.6.0</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--text-secondary)' }}>
            <div><strong>Version:</strong> Tender LK v1.6.0 (Zero-Cost Architecture)</div>
            <div><strong>Active Design System:</strong> {activeThemeMeta.name} ({appearance.colorMode} · {appearance.glassIntensity} glass · {appearance.density})</div>
            <div><strong>Runtime Platform:</strong> {capability.platformLabel}</div>
            <div><strong>Service Worker:</strong> {typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? `Supported (v${CURRENT_APP_VERSION} cache)` : 'Unavailable'}</div>
            <div><strong>Cloud Dataset Freshness:</strong> {syncStatus?.lastSuccessfulAt ? formatColomboDateTime(syncStatus.lastSuccessfulAt) : 'Cached / Loading'}</div>
            <div><strong>Hosting Cost:</strong> $0 / month (GitHub Pages + GitHub Actions Free)</div>
            <div>
              <strong>Windows Code Integrity Logs:</strong>{' '}
              <code>Event Viewer → Applications and Services Logs → Microsoft → Windows → CodeIntegrity → Operational</code>{' '}
              (Event ID <code>3077</code>)
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={async () => {
                const payload = await buildSafeDiagnosticsExport({
                  platformLabel: capability.platformLabel,
                  lastSyncAt: syncStatus?.lastSuccessfulAt ?? null,
                });
                const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `tender-lk-diagnostics-v${CURRENT_APP_VERSION}.json`;
                a.click();
                URL.revokeObjectURL(url);
                onToast('Exported secret-free diagnostics JSON.');
              }}
            >
              <Download size={14} /> Export Diagnostics (.json)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
