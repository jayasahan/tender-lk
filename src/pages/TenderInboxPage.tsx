import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Inbox,
  RotateCcw,
  Share2,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type {
  RelevanceEvaluation,
  TenderRecord,
  UserTenderState,
} from '../types/tender';
import { defaultUserTenderState } from '../lib/storage';
import {
  classifyInboxBuckets,
  createDismissUpdate,
  createMarkReadUpdate,
  createMarkUnreadUpdate,
  createRestoreUpdate,
  isTenderResurfacedByAmendment,
  isTenderUnread,
  type InboxBucketId,
} from '../lib/inboxEngine';
import {
  formatColomboDate,
  formatColomboDateTime,
  formatCountdown,
  formatRelativeTime,
} from '../lib/format';
import { sourceShortLabel, statusBadgeClass } from '../components/TenderCard';
import { SlidingTabs, type SlidingTabItem } from '../components/SlidingTabs';

export interface TenderInboxPageProps {
  tenders: TenderRecord[];
  userStates: Record<string, UserTenderState>;
  relevanceMap: Record<string, RelevanceEvaluation | null>;
  lastVisitAt: string | null;
  onUpdateUserState: (next: UserTenderState) => void | Promise<void>;
  onOpenTender: (id: string) => void;
  onToggleSave: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tenders: TenderRecord[]) => void;
  onResetLastVisit?: () => void;
}

interface UndoSnapshot {
  label: string;
  entries: { tenderId: string; previous: UserTenderState }[];
}

const BUCKET_META: {
  id: InboxBucketId;
  label: string;
  emptyTitle: string;
  emptyBody: string;
}[] = [
  {
    id: 'all-actionable',
    label: 'Actionable',
    emptyTitle: 'Inbox Zero — All caught up',
    emptyBody:
      'No unread, newly amended, or closing-soon tenders require attention right now. New notices and material amendments will appear here automatically.',
  },
  {
    id: 'new-since-visit',
    label: 'New Since Visit',
    emptyTitle: 'No new notices since your last visit',
    emptyBody:
      'When scheduled or local syncs discover newly published Sri Lankan tenders after your last visit baseline, they will appear here.',
  },
  {
    id: 'unread',
    label: 'Unread',
    emptyTitle: 'No unread tenders',
    emptyBody:
      'Every recent notice has been reviewed. Materially amended tenders will automatically resurface as unread.',
  },
  {
    id: 'updated',
    label: 'Updated',
    emptyTitle: 'No amended tenders in queue',
    emptyBody:
      'Notices with deadline extensions, corrigenda, or material field changes will be highlighted here.',
  },
  {
    id: 'relevant',
    label: 'Relevant',
    emptyTitle: 'No high/medium profile matches',
    emptyBody:
      'Configure or refine your Business Profile in Settings to surface relevant opportunities automatically.',
  },
  {
    id: 'shortlisted-amended',
    label: 'Shortlist Amended',
    emptyTitle: 'No amendments on shortlisted tenders',
    emptyBody:
      'If any of your bookmarked tenders receives an amendment or deadline extension, it will be flagged here immediately.',
  },
  {
    id: 'closing-soon',
    label: 'Closing ≤ 7d',
    emptyTitle: 'No tenders closing within 7 days',
    emptyBody:
      'Active tenders with verified deadlines within the next 7 days will appear here for final triage.',
  },
  {
    id: 'upcoming-meetings',
    label: 'Meetings & Visits',
    emptyTitle: 'No upcoming pre-bid meetings or site visits',
    emptyBody:
      'Tenders with verified future pre-bid meeting or site visit dates will appear here.',
  },
  {
    id: 'awaiting-decision',
    label: 'Awaiting Decision',
    emptyTitle: 'No shortlisted tenders awaiting decision',
    emptyBody:
      'Saved tenders still marked Undecided or Reviewing appear here until you set Pursue, Investigate, or No-Bid.',
  },
  {
    id: 'dismissed',
    label: 'Dismissed',
    emptyTitle: 'No dismissed tenders',
    emptyBody:
      'Dismissed tenders stay hidden across future syncs unless a new material amendment is published.',
  },
];

export function TenderInboxPage({
  tenders,
  userStates,
  relevanceMap,
  lastVisitAt,
  onUpdateUserState,
  onOpenTender,
  onToggleSave,
  onShare,
  onAskGemini,
  onResetLastVisit,
}: TenderInboxPageProps) {
  const [activeBucket, setActiveBucket] = useState<InboxBucketId>('all-actionable');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);

  const tenderMap = useMemo(() => {
    const map = new Map<string, TenderRecord>();
    for (const t of tenders) map.set(t.id, t);
    return map;
  }, [tenders]);

  const classification = useMemo(
    () => classifyInboxBuckets(tenders, userStates, relevanceMap, lastVisitAt),
    [tenders, userStates, relevanceMap, lastVisitAt],
  );

  const resurfacedSet = useMemo(
    () => new Set(classification.resurfacedIds),
    [classification.resurfacedIds],
  );

  const visibleTenders = useMemo(() => {
    const ids = classification.ids[activeBucket] ?? [];
    const list: TenderRecord[] = [];
    for (const id of ids) {
      const t = tenderMap.get(id);
      if (t) list.push(t);
    }
    return list.sort((a, b) => {
      // Prioritize resurfaced amendments, then closing soonest / newest
      const aResurfaced = resurfacedSet.has(a.id) ? 1 : 0;
      const bResurfaced = resurfacedSet.has(b.id) ? 1 : 0;
      if (aResurfaced !== bResurfaced) return bResurfaced - aResurfaced;

      const aTime = Date.parse(a.publishedAt || a.firstSeenAt) || 0;
      const bTime = Date.parse(b.publishedAt || b.firstSeenAt) || 0;
      return bTime - aTime;
    });
  }, [classification, activeBucket, tenderMap, resurfacedSet]);

  const tabItems: SlidingTabItem<InboxBucketId>[] = useMemo(
    () =>
      BUCKET_META.map((b) => ({
        id: b.id,
        label: b.label,
        badge: classification.counts[b.id],
      })),
    [classification.counts],
  );

  const activeMeta =
    BUCKET_META.find((b) => b.id === activeBucket) ?? BUCKET_META[0];

  const selectedVisibleIds = useMemo(
    () => selectedIds.filter((id) => visibleTenders.some((t) => t.id === id)),
    [selectedIds, visibleTenders],
  );

  const allVisibleSelected =
    visibleTenders.length > 0 &&
    selectedVisibleIds.length === visibleTenders.length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleTenders.map((t) => t.id));
    }
  };

  const applyUpdatesWithUndo = (
    label: string,
    targetTenders: TenderRecord[],
    transform: (tender: TenderRecord, prev: UserTenderState) => UserTenderState,
  ) => {
    if (targetTenders.length === 0) return;
    const previousEntries: { tenderId: string; previous: UserTenderState }[] = [];

    for (const tender of targetTenders) {
      const prev = userStates[tender.id] ?? defaultUserTenderState(tender.id);
      previousEntries.push({ tenderId: tender.id, previous: prev });
      const next = transform(tender, prev);
      void onUpdateUserState(next);
    }

    setUndoSnapshot({ label, entries: previousEntries });
    setSelectedIds((prev) =>
      prev.filter((id) => !targetTenders.some((t) => t.id === id)),
    );
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    for (const entry of undoSnapshot.entries) {
      void onUpdateUserState(entry.previous);
    }
    setUndoSnapshot(null);
  };

  const handleBulkAction = (
    action: 'mark-read' | 'save' | 'dismiss' | 'restore',
  ) => {
    const targets = selectedVisibleIds
      .map((id) => tenderMap.get(id))
      .filter((t): t is TenderRecord => Boolean(t));
    if (targets.length === 0) return;

    const countLabel = `${targets.length} tender${targets.length === 1 ? '' : 's'}`;
    if (action === 'mark-read') {
      applyUpdatesWithUndo(`Marked ${countLabel} as read`, targets, (t, prev) =>
        createMarkReadUpdate(t, prev),
      );
    } else if (action === 'dismiss') {
      applyUpdatesWithUndo(`Dismissed ${countLabel}`, targets, (t, prev) =>
        createDismissUpdate(t, prev),
      );
    } else if (action === 'restore') {
      applyUpdatesWithUndo(`Restored ${countLabel}`, targets, (_t, prev) =>
        createRestoreUpdate(prev),
      );
    } else if (action === 'save') {
      const now = new Date().toISOString();
      applyUpdatesWithUndo(`Saved ${countLabel} to shortlist`, targets, (_t, prev) => ({
        ...prev,
        saved: true,
        savedAt: prev.savedAt ?? now,
        updatedAt: now,
      }));
    }
  };

  const handleBucketChange = (nextBucket: InboxBucketId) => {
    setActiveBucket(nextBucket);
    setSelectedIds([]);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Inbox size={22} /> Personal Tender Inbox
          </h1>
          <p className="page-subtitle">
            Actionable triage for new, unread, and materially amended notices ·{' '}
            <span className="tabular-nums">
              {classification.counts['all-actionable']} actionable
            </span>
            {lastVisitAt ? ` · Baseline: ${formatRelativeTime(lastVisitAt)}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {visibleTenders.length > 0 && activeBucket !== 'dismissed' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                applyUpdatesWithUndo(
                  `Marked ${visibleTenders.length} visible tender${visibleTenders.length === 1 ? '' : 's'} as read`,
                  visibleTenders,
                  (t, prev) => createMarkReadUpdate(t, prev),
                )
              }
            >
              <CheckCheck size={14} /> Mark Visible Read
            </button>
          )}
          {onResetLastVisit && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onResetLastVisit}
              title="Set your last-visit baseline to right now"
            >
              <Clock size={14} /> Reset Visit Baseline
            </button>
          )}
          {visibleTenders.length > 0 && (
            <button
              type="button"
              className="btn btn-ai btn-sm"
              onClick={() => onAskGemini(visibleTenders.slice(0, 5))}
            >
              <Sparkles size={14} /> Brief Top {Math.min(5, visibleTenders.length)} in Gemini
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Bucket Filter Strip */}
      <div
        className="surface"
        style={{
          padding: 8,
          marginBottom: 14,
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        <SlidingTabs
          ariaLabel="Inbox buckets"
          activeId={activeBucket}
          onChange={handleBucketChange}
          items={tabItems}
          variant="compact"
        />
      </div>

      {/* Undo Banner */}
      {undoSnapshot && (
        <div
          className="surface surface-padded"
          role="status"
          aria-live="polite"
          style={{
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            borderColor: 'var(--brand)',
          }}
        >
          <span style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
            {undoSnapshot.label}.
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleUndo}
            >
              <Undo2 size={14} /> Undo
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setUndoSnapshot(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Bulk Action Bar */}
      {visibleTenders.length > 0 && (
        <div
          className="surface"
          style={{
            padding: '10px 14px',
            marginBottom: 14,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.85rem',
              cursor: 'pointer',
              color: 'var(--text-secondary)',
            }}
          >
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAll}
              aria-label="Select all visible tenders"
            />
            <span className="tabular-nums">
              {selectedVisibleIds.length > 0
                ? `${selectedVisibleIds.length} selected`
                : `Select all (${visibleTenders.length})`}
            </span>
          </label>

          {selectedVisibleIds.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {activeBucket !== 'dismissed' && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleBulkAction('mark-read')}
                >
                  <Check size={14} /> Mark Read
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleBulkAction('save')}
              >
                <BookmarkCheck size={14} /> Save
              </button>
              {activeBucket === 'dismissed' ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleBulkAction('restore')}
                >
                  <RotateCcw size={14} /> Restore
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleBulkAction('dismiss')}
                >
                  <Archive size={14} /> Dismiss
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Empty State or Inbox List */}
      {visibleTenders.length === 0 ? (
        <div
          className="surface surface-padded"
          style={{ textAlign: 'center', padding: '42px 24px' }}
        >
          <Inbox
            size={32}
            style={{ color: 'var(--text-tertiary)', marginBottom: 10 }}
          />
          <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>
            {activeMeta.emptyTitle}
          </h2>
          <p
            style={{
              margin: '0 auto',
              maxWidth: 480,
              color: 'var(--text-secondary)',
              fontSize: '0.88rem',
            }}
          >
            {activeMeta.emptyBody}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {visibleTenders.map((tender) => {
            const state = userStates[tender.id];
            const unread = isTenderUnread(tender, state, lastVisitAt);
            const resurfaced = isTenderResurfacedByAmendment(tender, state);
            const isDismissed = activeBucket === 'dismissed';
            const isSelected = selectedVisibleIds.includes(tender.id);
            const relevance = relevanceMap[tender.id];
            const countdown = formatCountdown(tender.closingAt, tender.status);
            const latestAmendment =
              tender.amendments && tender.amendments.length > 0
                ? tender.amendments[tender.amendments.length - 1]
                : null;

            return (
              <article
                key={tender.id}
                className="surface surface-padded"
                aria-label={tender.title}
                style={{
                  borderLeft: resurfaced
                    ? '3px solid var(--status-warn, #d97706)'
                    : unread
                      ? '3px solid var(--brand)'
                      : undefined,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(tender.id)}
                    aria-label={`Select ${tender.title}`}
                    style={{ marginTop: 4, flexShrink: 0 }}
                  />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* Badges row */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 6,
                      }}
                    >
                      {unread && !isDismissed && (
                        <span className="badge badge-brand">Unread</span>
                      )}
                      {resurfaced && (
                        <span
                          className="badge badge-warn"
                          title="Re-entered inbox due to a material amendment after you previously read or dismissed it"
                        >
                          <AlertTriangle size={11} style={{ marginRight: 4 }} />
                          Material Amendment Resurfaced
                        </span>
                      )}
                      <span className={statusBadgeClass(tender.status)}>
                        {tender.status === 'closing-soon'
                          ? 'Closing Soon'
                          : tender.status.charAt(0).toUpperCase() +
                            tender.status.slice(1)}
                      </span>
                      <span className="badge badge-muted">
                        {sourceShortLabel(tender.sourceSystem, tender.sourceLabel)}
                      </span>
                      {tender.district && (
                        <span className="badge badge-muted">{tender.district}</span>
                      )}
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
                          fontSize: '0.78rem',
                          color:
                            countdown.urgency === 'urgent'
                              ? 'var(--status-danger, #dc2626)'
                              : 'var(--text-secondary)',
                          fontWeight: countdown.urgency === 'urgent' ? 600 : 500,
                        }}
                      >
                        {countdown.label}
                      </span>
                    </div>

                    {/* Title & Entity */}
                    <button
                      type="button"
                      onClick={() => onOpenTender(tender.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        textAlign: 'left',
                        cursor: 'pointer',
                        color: 'var(--text-primary)',
                        fontSize: '0.98rem',
                        fontWeight: unread ? 700 : 600,
                        lineHeight: 1.35,
                        marginBottom: 4,
                      }}
                    >
                      {tender.title}
                    </button>

                    <div
                      style={{
                        fontSize: '0.83rem',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '4px 12px',
                        marginBottom: 8,
                      }}
                    >
                      <span>{tender.procuringEntity}</span>
                      {tender.referenceNumber && (
                        <span className="tabular-nums">
                          Ref: {tender.referenceNumber}
                        </span>
                      )}
                      {tender.closingAt && (
                        <span className="tabular-nums">
                          Closes: {formatColomboDate(tender.closingAt)}
                        </span>
                      )}
                      {tender.criticalDates?.preBidMeetingAt && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <CalendarClock size={12} /> Pre-bid:{' '}
                          {formatColomboDateTime(tender.criticalDates.preBidMeetingAt)}
                        </span>
                      )}
                      {tender.criticalDates?.siteVisitAt && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <CalendarClock size={12} /> Site visit:{' '}
                          {formatColomboDateTime(tender.criticalDates.siteVisitAt)}
                        </span>
                      )}
                    </div>

                    {/* Material amendment summary */}
                    {latestAmendment && (resurfaced || activeBucket === 'updated' || activeBucket === 'shortlisted-amended') && (
                      <div
                        style={{
                          fontSize: '0.8rem',
                          padding: '6px 10px',
                          borderRadius: 'var(--radius-sm, 6px)',
                          background: 'var(--bg-subtle, rgba(217, 119, 6, 0.08))',
                          color: 'var(--text-primary)',
                          marginBottom: 10,
                        }}
                      >
                        <strong>Amendment ({latestAmendment.field}):</strong>{' '}
                        {latestAmendment.summary}
                        {latestAmendment.previousValue || latestAmendment.newValue ? (
                          <span style={{ color: 'var(--text-secondary)', marginLeft: 6 }}>
                            ({latestAmendment.previousValue ?? '—'} →{' '}
                            {latestAmendment.newValue ?? '—'})
                          </span>
                        ) : null}
                      </div>
                    )}

                    {/* Per-item Action Row */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => onOpenTender(tender.id)}
                      >
                        Open Details
                      </button>

                      {!isDismissed && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            applyUpdatesWithUndo(
                              unread
                                ? `Marked "${tender.title}" as read`
                                : `Marked "${tender.title}" as unread`,
                              [tender],
                              (t, prev) =>
                                unread
                                  ? createMarkReadUpdate(t, prev)
                                  : createMarkUnreadUpdate(prev),
                            )
                          }
                        >
                          {unread ? <Eye size={13} /> : <EyeOff size={13} />}
                          {unread ? 'Mark Read' : 'Mark Unread'}
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => onToggleSave(tender.id)}
                      >
                        {state?.saved ? (
                          <BookmarkCheck size={13} />
                        ) : (
                          <Bookmark size={13} />
                        )}
                        {state?.saved ? 'Saved' : 'Save'}
                      </button>

                      {isDismissed ? (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() =>
                            applyUpdatesWithUndo(
                              `Restored "${tender.title}"`,
                              [tender],
                              (_t, prev) => createRestoreUpdate(prev),
                            )
                          }
                        >
                          <RotateCcw size={13} /> Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            applyUpdatesWithUndo(
                              `Dismissed "${tender.title}"`,
                              [tender],
                              (t, prev) => createDismissUpdate(t, prev),
                            )
                          }
                        >
                          <Archive size={13} /> Dismiss
                        </button>
                      )}

                      <a
                        href={tender.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-ghost btn-sm"
                      >
                        <ExternalLink size={13} /> Source
                      </a>

                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onShare(tender)}
                      >
                        <Share2 size={13} /> Share
                      </button>

                      <button
                        type="button"
                        className="btn btn-ai btn-sm"
                        onClick={() => onAskGemini([tender])}
                      >
                        <Sparkles size={13} /> Ask Gemini
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
