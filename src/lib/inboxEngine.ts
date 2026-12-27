import type {
  RelevanceEvaluation,
  TenderRecord,
  UserTenderState,
} from '../types/tender';

export const LAST_VISIT_STORAGE_KEY = 'tender-lk-last-visit-at';

export type InboxBucketId =
  | 'all-actionable'
  | 'new-since-visit'
  | 'unread'
  | 'updated'
  | 'relevant'
  | 'shortlisted-amended'
  | 'closing-soon'
  | 'upcoming-meetings'
  | 'awaiting-decision'
  | 'dismissed';

export interface InboxBaselineResult {
  lastVisitAt: string;
  isFirstLaunch: boolean;
}

export interface InboxBucketClassification {
  counts: Record<InboxBucketId, number>;
  ids: Record<InboxBucketId, string[]>;
  resurfacedIds: string[];
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function parseIsoMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function safeStorageGet(key: string): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

/**
 * Reads the persisted `tender-lk-last-visit-at` baseline.
 * On a brand-new install (when no valid timestamp exists), records `now`
 * immediately so the user is NOT flooded with hundreds of false
 * "new since last visit" alerts.
 */
export function initializeInboxBaseline(nowIso?: string): InboxBaselineResult {
  const existing = safeStorageGet(LAST_VISIT_STORAGE_KEY);
  if (existing && parseIsoMs(existing) !== null) {
    return { lastVisitAt: existing, isFirstLaunch: false };
  }
  const baseline = nowIso ?? new Date().toISOString();
  safeStorageSet(LAST_VISIT_STORAGE_KEY, baseline);
  return { lastVisitAt: baseline, isFirstLaunch: true };
}

export function getLastVisitAt(): string | null {
  const existing = safeStorageGet(LAST_VISIT_STORAGE_KEY);
  return existing && parseIsoMs(existing) !== null ? existing : null;
}

export function updateLastVisitAt(nowIso?: string): string {
  const next = nowIso ?? new Date().toISOString();
  safeStorageSet(LAST_VISIT_STORAGE_KEY, next);
  return next;
}

/**
 * Returns true ONLY when a tender has a material amendment that occurred
 * after the user dismissed it. Unchanged tenders across syncs never resurface.
 */
export function hasMaterialAmendmentSinceDismiss(
  tender: TenderRecord,
  userState?: UserTenderState | null,
): boolean {
  if (!userState?.dismissed) return false;
  const amendmentCount = tender.amendments?.length ?? 0;
  if (amendmentCount === 0) return false;

  // If the exact content hash at dismissal hasn't changed, never resurface.
  if (
    userState.dismissedContentHash &&
    tender.contentHash &&
    userState.dismissedContentHash === tender.contentHash
  ) {
    return false;
  }

  const acknowledged = userState.acknowledgedAmendmentCount ?? 0;
  if (amendmentCount > acknowledged) {
    return true;
  }

  const dismissedMs = parseIsoMs(userState.dismissedAt);
  if (dismissedMs !== null) {
    return tender.amendments.some((a) => {
      const detectedMs = parseIsoMs(a.detectedAt);
      return detectedMs !== null && detectedMs > dismissedMs;
    });
  }

  return false;
}

/**
 * Returns true when a previously read tender has a new material amendment
 * (new amendment count or changed contentHash on an amended notice).
 */
export function hasMaterialAmendmentSinceRead(
  tender: TenderRecord,
  userState?: UserTenderState | null,
): boolean {
  if (!userState?.readAt) return false;
  const amendmentCount = tender.amendments?.length ?? 0;
  const acknowledged = userState.acknowledgedAmendmentCount ?? 0;

  if (amendmentCount > acknowledged) {
    return true;
  }

  if (
    (tender.isAmended || amendmentCount > 0) &&
    userState.readContentHash &&
    tender.contentHash &&
    userState.readContentHash !== tender.contentHash
  ) {
    return true;
  }

  return false;
}

/**
 * Returns true when a tender has re-entered the inbox due to a material
 * amendment after being previously read or dismissed.
 */
export function isTenderResurfacedByAmendment(
  tender: TenderRecord,
  userState?: UserTenderState | null,
): boolean {
  return (
    hasMaterialAmendmentSinceDismiss(tender, userState) ||
    hasMaterialAmendmentSinceRead(tender, userState)
  );
}

/**
 * Pure helper determining whether a tender should be considered unread in the
 * Personal Tender Inbox.
 *
 * Rules:
 * 1. If dismissed, stays read/hidden UNLESS a new material amendment arrived
 *    after `dismissedContentHash`.
 * 2. If already read (`readAt` present), stays read UNLESS a new material
 *    amendment arrived (`amendments.length > acknowledgedAmendmentCount` or
 *    `readContentHash !== tender.contentHash` when amended).
 * 3. If never read, it is unread when newer than `lastVisitAt` (via
 *    `firstSeenAt` or a new amendment's `detectedAt`).
 */
export function isTenderUnread(
  tender: TenderRecord,
  userState: UserTenderState | undefined | null,
  lastVisitAt: string | null,
): boolean {
  // 1. Dismissed check
  if (userState?.dismissed) {
    return hasMaterialAmendmentSinceDismiss(tender, userState);
  }

  // 2. Previously read check
  if (userState?.readAt) {
    return hasMaterialAmendmentSinceRead(tender, userState);
  }

  // 3. Unread + never explicitly read before
  const lastVisitMs = parseIsoMs(lastVisitAt);
  const firstSeenMs = parseIsoMs(tender.firstSeenAt);

  if (lastVisitMs !== null) {
    if (firstSeenMs !== null && firstSeenMs > lastVisitMs) {
      return true;
    }
    if (tender.amendments && tender.amendments.length > 0) {
      const hasAmendmentAfterVisit = tender.amendments.some((a) => {
        const detectedMs = parseIsoMs(a.detectedAt);
        return detectedMs !== null && detectedMs > lastVisitMs;
      });
      if (hasAmendmentAfterVisit) return true;
    }
    return false;
  }

  // If no lastVisitAt baseline was provided at all, fall back to tender.isNew or unacknowledged amendments
  const amendmentCount = tender.amendments?.length ?? 0;
  const acknowledged = userState?.acknowledgedAmendmentCount ?? 0;
  return Boolean(tender.isNew || amendmentCount > acknowledged);
}

function isTenderClosedOrTerminal(tender: TenderRecord): boolean {
  return (
    tender.status === 'closed' ||
    tender.status === 'cancelled' ||
    tender.status === 'awarded'
  );
}

function isTenderAmended(tender: TenderRecord): boolean {
  return Boolean(
    tender.isAmended ||
      tender.status === 'amended' ||
      (tender.amendments && tender.amendments.length > 0),
  );
}

function isClosingWithinSevenDays(tender: TenderRecord, nowMs: number): boolean {
  if (isTenderClosedOrTerminal(tender)) return false;
  if (tender.status === 'closing-soon') return true;
  const closeMs = parseIsoMs(tender.closingAt);
  if (closeMs === null) return false;
  const diff = closeMs - nowMs;
  return diff > 0 && diff <= SEVEN_DAYS_MS;
}

function hasUpcomingMeeting(tender: TenderRecord, nowMs: number): boolean {
  if (isTenderClosedOrTerminal(tender)) return false;
  const cd = tender.criticalDates;
  if (!cd) return false;
  const preBidMs = parseIsoMs(cd.preBidMeetingAt);
  if (preBidMs !== null && preBidMs >= nowMs) return true;
  const siteVisitMs = parseIsoMs(cd.siteVisitAt);
  if (siteVisitMs !== null && siteVisitMs >= nowMs) return true;
  return false;
}

function isRelevantFit(
  tender: TenderRecord,
  relevance: RelevanceEvaluation | null | undefined,
): boolean {
  if (isTenderClosedOrTerminal(tender)) return false;
  if (!relevance) return false;
  return (
    relevance.recommendation === 'Pursue' ||
    relevance.recommendation === 'Investigate' ||
    relevance.score >= 50
  );
}

/**
 * Pure classifier that groups tenders into all Personal Tender Inbox buckets
 * with deterministic counts and ID lists.
 */
export function classifyInboxBuckets(
  tenders: TenderRecord[],
  userStates: Record<string, UserTenderState>,
  relevanceMap: Record<string, RelevanceEvaluation | null | undefined>,
  lastVisitAt: string | null,
  nowMs: number = Date.now(),
): InboxBucketClassification {
  const ids: Record<InboxBucketId, string[]> = {
    'all-actionable': [],
    'new-since-visit': [],
    unread: [],
    updated: [],
    relevant: [],
    'shortlisted-amended': [],
    'closing-soon': [],
    'upcoming-meetings': [],
    'awaiting-decision': [],
    dismissed: [],
  };
  const resurfacedIds: string[] = [];
  const lastVisitMs = parseIsoMs(lastVisitAt);

  for (const tender of tenders) {
    const state = userStates[tender.id];
    const resurfacedFromDismiss = hasMaterialAmendmentSinceDismiss(tender, state);
    const activelyDismissed = Boolean(state?.dismissed && !resurfacedFromDismiss);

    if (activelyDismissed) {
      ids.dismissed.push(tender.id);
      continue;
    }

    if (isTenderResurfacedByAmendment(tender, state)) {
      resurfacedIds.push(tender.id);
    }

    const firstSeenMs = parseIsoMs(tender.firstSeenAt);
    const isNewSinceVisit =
      lastVisitMs !== null && firstSeenMs !== null && firstSeenMs > lastVisitMs;
    const unread = isTenderUnread(tender, state, lastVisitAt);
    const amended = isTenderAmended(tender);
    const closingSoon = isClosingWithinSevenDays(tender, nowMs);
    const shortlistedAmended = Boolean(state?.saved && amended);
    const relevant = isRelevantFit(tender, relevanceMap[tender.id]);
    const upcomingMeeting = hasUpcomingMeeting(tender, nowMs);
    const awaitingDecision = Boolean(
      state?.saved &&
        (state.decision === 'undecided' || state.stage === 'reviewing'),
    );

    if (isNewSinceVisit) ids['new-since-visit'].push(tender.id);
    if (unread) ids.unread.push(tender.id);
    if (amended) ids.updated.push(tender.id);
    if (relevant) ids.relevant.push(tender.id);
    if (shortlistedAmended) ids['shortlisted-amended'].push(tender.id);
    if (closingSoon) ids['closing-soon'].push(tender.id);
    if (upcomingMeeting) ids['upcoming-meetings'].push(tender.id);
    if (awaitingDecision) ids['awaiting-decision'].push(tender.id);

    if (unread || amended || closingSoon || shortlistedAmended) {
      ids['all-actionable'].push(tender.id);
    }
  }

  const counts = {
    'all-actionable': ids['all-actionable'].length,
    'new-since-visit': ids['new-since-visit'].length,
    unread: ids.unread.length,
    updated: ids.updated.length,
    relevant: ids.relevant.length,
    'shortlisted-amended': ids['shortlisted-amended'].length,
    'closing-soon': ids['closing-soon'].length,
    'upcoming-meetings': ids['upcoming-meetings'].length,
    'awaiting-decision': ids['awaiting-decision'].length,
    dismissed: ids.dismissed.length,
  };

  return { counts, ids, resurfacedIds };
}

/**
 * Pure state-transition helpers for Inbox actions (mark read/unread, dismiss/restore).
 */
export function createMarkReadUpdate(
  tender: TenderRecord,
  existing: UserTenderState,
  nowIso: string = new Date().toISOString(),
): UserTenderState {
  return {
    ...existing,
    readAt: nowIso,
    readContentHash: tender.contentHash,
    acknowledgedAmendmentCount: tender.amendments?.length ?? 0,
    dismissed: false,
    updatedAt: nowIso,
  };
}

export function createMarkUnreadUpdate(
  existing: UserTenderState,
  nowIso: string = new Date().toISOString(),
): UserTenderState {
  return {
    ...existing,
    readAt: null,
    readContentHash: null,
    dismissed: false,
    updatedAt: nowIso,
  };
}

export function createDismissUpdate(
  tender: TenderRecord,
  existing: UserTenderState,
  nowIso: string = new Date().toISOString(),
): UserTenderState {
  return {
    ...existing,
    dismissed: true,
    dismissedAt: nowIso,
    dismissedContentHash: tender.contentHash,
    acknowledgedAmendmentCount: tender.amendments?.length ?? 0,
    updatedAt: nowIso,
  };
}

export function createRestoreUpdate(
  existing: UserTenderState,
  nowIso: string = new Date().toISOString(),
): UserTenderState {
  return {
    ...existing,
    dismissed: false,
    dismissedAt: null,
    dismissedContentHash: null,
    updatedAt: nowIso,
  };
}
