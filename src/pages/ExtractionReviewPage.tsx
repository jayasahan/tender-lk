import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileSearch,
  Lock,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  ExtractionReviewFlag,
  PrivateExtractionCorrection,
  RelevanceEvaluation,
  TenderRecord,
  UserTenderState,
} from '../types/tender';
import { formatColomboDateTime } from '../lib/format';
import { sourceShortLabel, statusBadgeClass } from '../components/TenderCard';

export interface ExtractionReviewPageProps {
  tenders: TenderRecord[];
  userStates: Record<string, UserTenderState>;
  relevanceMap?: Record<string, RelevanceEvaluation | null>;
  onOpenTender: (id: string) => void;
  onSavePrivateCorrection: (
    tenderId: string,
    correction: PrivateExtractionCorrection | null,
  ) => void | Promise<void>;
}

const FLAG_META: {
  id: ExtractionReviewFlag;
  label: string;
  badgeClass: string;
}[] = [
  {
    id: 'missing-closing-date',
    label: 'Missing Closing Date',
    badgeClass: 'badge badge-danger',
  },
  {
    id: 'date-conflict',
    label: 'Date Conflict',
    badgeClass: 'badge badge-danger',
  },
  {
    id: 'unverified-closing-date',
    label: 'Unverified Closing Date',
    badgeClass: 'badge badge-warn',
  },
  {
    id: 'generic-title',
    label: 'Generic Title',
    badgeClass: 'badge badge-warn',
  },
  {
    id: 'missing-reference',
    label: 'Missing Reference',
    badgeClass: 'badge badge-muted',
  },
  {
    id: 'low-confidence-ocr',
    label: 'Low-Confidence OCR',
    badgeClass: 'badge badge-warn',
  },
  {
    id: 'uncertain-geography',
    label: 'Uncertain Geography',
    badgeClass: 'badge badge-info',
  },
  {
    id: 'potential-duplicate',
    label: 'Potential Duplicate',
    badgeClass: 'badge badge-info',
  },
];

const FLAG_MAP = new Map(FLAG_META.map((f) => [f.id, f]));

interface DraftCorrectionForm {
  closingAt: string;
  referenceNumber: string;
  title: string;
  note: string;
  verifiedByUser: boolean;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function priorityScore(
  tender: TenderRecord,
  relevance: RelevanceEvaluation | null | undefined,
): number {
  let score = 0;
  if (tender.status === 'closing-soon') score += 50;
  else if (tender.status === 'amended') score += 45;
  else if (tender.status === 'active') score += 40;
  else if (tender.status === 'unknown') score += 20;

  if (tender.extractionReviewFlags?.includes('date-conflict')) score += 25;
  if (tender.extractionReviewFlags?.includes('missing-closing-date')) score += 20;
  if (relevance?.recommendation === 'Pursue') score += 20;
  else if (relevance?.recommendation === 'Investigate') score += 10;

  return score;
}

export function ExtractionReviewPage({
  tenders,
  userStates,
  relevanceMap = {},
  onOpenTender,
  onSavePrivateCorrection,
}: ExtractionReviewPageProps) {
  const [selectedFlag, setSelectedFlag] = useState<ExtractionReviewFlag | 'all'>('all');
  const [verificationFilter, setVerificationFilter] = useState<'all' | 'unverified' | 'verified'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, DraftCorrectionForm>>({});

  const flaggedTenders = useMemo(() => {
    return tenders
      .filter((t) => Array.isArray(t.extractionReviewFlags) && t.extractionReviewFlags.length > 0)
      .sort(
        (a, b) =>
          priorityScore(b, relevanceMap[b.id]) - priorityScore(a, relevanceMap[a.id]),
      );
  }, [tenders, relevanceMap]);

  const flagCounts = useMemo(() => {
    const counts: Record<string, number> = { all: flaggedTenders.length };
    for (const flag of FLAG_META) counts[flag.id] = 0;
    for (const tender of flaggedTenders) {
      for (const f of tender.extractionReviewFlags ?? []) {
        counts[f] = (counts[f] ?? 0) + 1;
      }
    }
    return counts;
  }, [flaggedTenders]);

  const visibleTenders = useMemo(() => {
    return flaggedTenders.filter((t) => {
      if (selectedFlag !== 'all' && !t.extractionReviewFlags?.includes(selectedFlag)) {
        return false;
      }
      const verified = Boolean(userStates[t.id]?.privateCorrection?.verifiedByUser);
      if (verificationFilter === 'unverified' && verified) return false;
      if (verificationFilter === 'verified' && !verified) return false;
      return true;
    });
  }, [flaggedTenders, selectedFlag, verificationFilter, userStates]);

  const openEditor = (tender: TenderRecord) => {
    if (expandedId === tender.id) {
      setExpandedId(null);
      return;
    }
    const existing = userStates[tender.id]?.privateCorrection;
    setDrafts((prev) => ({
      ...prev,
      [tender.id]: {
        closingAt: toDatetimeLocalValue(existing?.closingAt ?? tender.closingAt),
        referenceNumber: existing?.referenceNumber ?? tender.referenceNumber ?? '',
        title: existing?.title ?? tender.title,
        note: existing?.note ?? '',
        verifiedByUser: existing?.verifiedByUser ?? true,
      },
    }));
    setExpandedId(tender.id);
  };

  const updateDraft = (
    tenderId: string,
    patch: Partial<DraftCorrectionForm>,
  ) => {
    setDrafts((prev) => {
      const current = prev[tenderId] ?? {
        closingAt: '',
        referenceNumber: '',
        title: '',
        note: '',
        verifiedByUser: true,
      };
      return { ...prev, [tenderId]: { ...current, ...patch } };
    });
  };

  const handleSave = (tender: TenderRecord) => {
    const draft = drafts[tender.id];
    if (!draft) return;

    const closingIso = draft.closingAt
      ? new Date(draft.closingAt).toISOString()
      : null;

    const correction: PrivateExtractionCorrection = {
      closingAt: closingIso,
      referenceNumber: draft.referenceNumber.trim() || null,
      title: draft.title.trim() || null,
      district: userStates[tender.id]?.privateCorrection?.district ?? tender.district,
      verifiedByUser: draft.verifiedByUser,
      note: draft.note.trim(),
      updatedAt: new Date().toISOString(),
    };

    void onSavePrivateCorrection(tender.id, correction);
    setExpandedId(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1
            className="page-title"
            style={{ display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <FileSearch size={22} /> Extraction Review Queue
          </h1>
          <p className="page-subtitle">
            Inspect notices with missing deadlines, conflicting dates, or low-confidence OCR and save private local corrections ·{' '}
            <span className="tabular-nums">{flaggedTenders.length} flagged</span>
          </p>
        </div>

        <div
          className="badge badge-muted"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          title="Private corrections are stored only in your browser IndexedDB and never written to the public GitHub repository."
        >
          <Lock size={12} /> Local Private Corrections Only
        </div>
      </div>

      {/* Flag Filter Strip */}
      <div
        className="surface surface-padded"
        style={{
          marginBottom: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          role="group"
          aria-label="Filter by extraction review flag"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
        >
          <button
            type="button"
            className={`btn btn-sm ${selectedFlag === 'all' ? 'btn-primary' : 'btn-ghost'}`}
            aria-pressed={selectedFlag === 'all'}
            onClick={() => setSelectedFlag('all')}
          >
            All Flags <span className="tabular-nums">({flagCounts.all})</span>
          </button>
          {FLAG_META.map((flag) => (
            <button
              key={flag.id}
              type="button"
              className={`btn btn-sm ${selectedFlag === flag.id ? 'btn-primary' : 'btn-ghost'}`}
              aria-pressed={selectedFlag === flag.id}
              onClick={() => setSelectedFlag(flag.id)}
            >
              {flag.label}{' '}
              <span className="tabular-nums">({flagCounts[flag.id] ?? 0})</span>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Verification:
          </span>
          {(['all', 'unverified', 'verified'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`btn btn-sm ${verificationFilter === mode ? 'btn-primary' : 'btn-ghost'}`}
              aria-pressed={verificationFilter === mode}
              onClick={() => setVerificationFilter(mode)}
            >
              {mode === 'all'
                ? 'All'
                : mode === 'unverified'
                  ? 'Needs Review'
                  : 'Verified Privately'}
            </button>
          ))}
        </div>
      </div>

      {/* Review List */}
      {visibleTenders.length === 0 ? (
        <div
          className="surface surface-padded"
          style={{ textAlign: 'center', padding: '42px 24px' }}
        >
          <ClipboardCheck
            size={32}
            style={{ color: 'var(--status-ok, #16a34a)', marginBottom: 10 }}
          />
          <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>
            No flagged notices match this filter
          </h2>
          <p
            style={{
              margin: '0 auto',
              maxWidth: 480,
              fontSize: '0.88rem',
              color: 'var(--text-secondary)',
            }}
          >
            All matching procurement records either passed extraction checks cleanly or have already been verified privately.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {visibleTenders.map((tender) => {
            const correction = userStates[tender.id]?.privateCorrection ?? null;
            const isEditing = expandedId === tender.id;
            const draft = drafts[tender.id];
            const evidence = tender.closingDateEvidence;
            const conflicts = tender.dateConflicts ?? [];

            return (
              <article
                key={tender.id}
                className="surface surface-padded"
                aria-label={`Review ${tender.title}`}
              >
                {/* Top badges */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 8,
                  }}
                >
                  <span className={statusBadgeClass(tender.status)}>
                    {tender.status === 'closing-soon'
                      ? 'Closing Soon'
                      : tender.status.charAt(0).toUpperCase() + tender.status.slice(1)}
                  </span>
                  <span className="badge badge-muted">
                    {sourceShortLabel(tender.sourceSystem, tender.sourceLabel)}
                  </span>
                  {(tender.extractionReviewFlags ?? []).map((flag) => {
                    const meta = FLAG_MAP.get(flag);
                    return (
                      <span
                        key={flag}
                        className={meta?.badgeClass ?? 'badge badge-warn'}
                      >
                        {meta?.label ?? flag}
                      </span>
                    );
                  })}
                  {correction?.verifiedByUser && (
                    <span
                      className="badge badge-ok"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <CheckCircle2 size={11} /> Privately Verified
                    </span>
                  )}
                </div>

                {/* Title & Meta */}
                <div style={{ marginBottom: 10 }}>
                  <h2 style={{ margin: '0 0 4px', fontSize: '1rem', lineHeight: 1.35 }}>
                    {correction?.title || tender.title}
                  </h2>
                  <div
                    style={{
                      fontSize: '0.83rem',
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '4px 12px',
                    }}
                  >
                    <span>{tender.procuringEntity}</span>
                    <span className="tabular-nums">
                      Ref: {correction?.referenceNumber ?? tender.referenceNumber ?? 'Missing'}
                    </span>
                    <span className="tabular-nums">
                      Closing:{' '}
                      {correction?.closingAt
                        ? `${formatColomboDateTime(correction.closingAt)} (Private override)`
                        : tender.closingAt
                          ? formatColomboDateTime(tender.closingAt)
                          : 'Missing'}
                    </span>
                  </div>
                </div>

                {/* Extracted Closing Date Evidence */}
                {evidence && (
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm, 6px)',
                      background: 'var(--bg-subtle, rgba(148, 163, 184, 0.08))',
                      marginBottom: 10,
                      fontSize: '0.82rem',
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 600,
                        marginBottom: 4,
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <span>Closing Date Evidence</span>
                      <span className="badge badge-muted">{evidence.method}</span>
                      <span
                        className={
                          evidence.confidence === 'high'
                            ? 'badge badge-ok'
                            : evidence.confidence === 'medium'
                              ? 'badge badge-warn'
                              : 'badge badge-danger'
                        }
                      >
                        Confidence: {evidence.confidence}
                      </span>
                      {evidence.pageNumber != null && (
                        <span className="badge badge-muted tabular-nums">
                          Page {evidence.pageNumber}
                        </span>
                      )}
                    </div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      Raw text: &ldquo;{evidence.rawText}&rdquo;
                    </div>
                  </div>
                )}

                {/* Date Conflicts */}
                {conflicts.length > 0 && (
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm, 6px)',
                      background: 'rgba(220, 38, 38, 0.08)',
                      border: '1px solid rgba(220, 38, 38, 0.25)',
                      marginBottom: 10,
                      fontSize: '0.82rem',
                    }}
                  >
                    {conflicts.map((conflict, idx) => (
                      <div key={`${conflict.field}-${idx}`} style={{ marginBottom: idx < conflicts.length - 1 ? 8 : 0 }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <AlertTriangle size={13} /> Date Conflict on <code>{conflict.field}</code>
                        </div>
                        <p style={{ margin: '2px 0 4px', color: 'var(--text-secondary)' }}>
                          {conflict.note}
                        </p>
                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                          {conflict.candidates.map((cand, cIdx) => (
                            <li key={cIdx}>
                              <strong>{formatColomboDateTime(cand.value)}</strong> — &ldquo;{cand.rawText}&rdquo;{' '}
                              <span style={{ color: 'var(--text-secondary)' }}>({cand.source})</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                {/* Existing Private Correction Summary */}
                {correction && !isEditing && (
                  <div
                    style={{
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm, 6px)',
                      background: 'rgba(22, 163, 74, 0.08)',
                      marginBottom: 10,
                      fontSize: '0.82rem',
                    }}
                  >
                    <strong>Private Note:</strong>{' '}
                    {correction.note || 'Verified locally without extra notes.'}{' '}
                    <span style={{ color: 'var(--text-secondary)' }}>
                      (Updated {formatColomboDateTime(correction.updatedAt)})
                    </span>
                  </div>
                )}

                {/* Action Row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => openEditor(tender)}
                  >
                    {isEditing
                      ? 'Close Editor'
                      : correction
                        ? 'Edit Private Correction'
                        : 'Add Private Correction'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenTender(tender.id)}
                  >
                    Open Details
                  </button>
                  <a
                    href={tender.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost btn-sm"
                  >
                    <ExternalLink size={13} /> Original Source
                  </a>
                  {correction && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => void onSavePrivateCorrection(tender.id, null)}
                    >
                      <Trash2 size={13} /> Clear Correction
                    </button>
                  )}
                </div>

                {/* Inline Private Correction Form */}
                {isEditing && draft && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSave(tender);
                    }}
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: '1px solid var(--border-subtle)',
                      display: 'grid',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                        gap: 10,
                      }}
                    >
                      <label className="field">
                        <span>Corrected Closing Date &amp; Time</span>
                        <input
                          type="datetime-local"
                          className="input"
                          value={draft.closingAt}
                          onChange={(e) =>
                            updateDraft(tender.id, { closingAt: e.target.value })
                          }
                        />
                      </label>

                      <label className="field">
                        <span>Corrected Reference Number</span>
                        <input
                          type="text"
                          className="input"
                          placeholder="e.g. RDA/2026/NCB/04"
                          value={draft.referenceNumber}
                          onChange={(e) =>
                            updateDraft(tender.id, { referenceNumber: e.target.value })
                          }
                        />
                      </label>
                    </div>

                    <label className="field">
                      <span>Corrected Title</span>
                      <input
                        type="text"
                        className="input"
                        value={draft.title}
                        onChange={(e) =>
                          updateDraft(tender.id, { title: e.target.value })
                        }
                      />
                    </label>

                    <label className="field">
                      <span>Verification Note (stored privately on this device)</span>
                      <textarea
                        className="textarea"
                        rows={2}
                        placeholder="e.g. Verified closing date from page 2 of official PDF notice."
                        value={draft.note}
                        onChange={(e) =>
                          updateDraft(tender.id, { note: e.target.value })
                        }
                      />
                    </label>

                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={draft.verifiedByUser}
                        onChange={(e) =>
                          updateDraft(tender.id, {
                            verifiedByUser: e.target.checked,
                          })
                        }
                      />
                      <span>Mark this record as privately verified</span>
                    </label>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button type="submit" className="btn btn-primary btn-sm">
                        <Save size={14} /> Save Private Correction
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setExpandedId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
