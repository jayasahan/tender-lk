import type {
  ContractAward,
  PlannedProcurement,
  TenderRecord,
  TimelineEvent,
} from '../types/tender';
import { formatCurrency } from './format';

const KIND_ORDER: Record<TimelineEvent['kind'], number> = {
  plan: 1,
  published: 2,
  document: 3,
  discovered: 4,
  clarification: 5,
  'pre-bid': 6,
  'site-visit': 7,
  amendment: 8,
  extension: 9,
  closing: 10,
  cancellation: 11,
  award: 12,
};

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'into',
  'under',
  'supply',
  'delivery',
  'procurement',
  'tender',
  'tenders',
  'invitation',
  'bids',
  'ministry',
  'department',
  'authority',
  'board',
  'national',
  'sri',
  'lanka',
  'services',
  'works',
  'goods',
  'project',
  'office',
  'division',
  'district',
  'province',
  'year',
  '2025',
  '2026',
  '2027',
]);

function normalizeText(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSignificantTokens(value: string): Set<string> {
  const words = normalizeText(value).split(' ');
  const tokens = new Set<string>();
  for (const w of words) {
    if (w.length >= 4 && !STOPWORDS.has(w)) {
      tokens.add(w);
    }
  }
  return tokens;
}

function parseTimestampMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

function findMatchingPlans(
  tender: TenderRecord,
  plannedItems: PlannedProcurement[] | undefined,
): PlannedProcurement[] {
  if (!plannedItems || plannedItems.length === 0) return [];

  const matched: PlannedProcurement[] = [];
  const seen = new Set<string>();
  const tenderEntity = normalizeText(tender.procuringEntity);
  const tenderTokens = extractSignificantTokens(tender.title);

  for (const plan of plannedItems) {
    if (seen.has(plan.id)) continue;

    const directLink =
      (tender.linkedPlanId && plan.id === tender.linkedPlanId) ||
      (Array.isArray(plan.linkedTenderIds) && plan.linkedTenderIds.includes(tender.id));

    if (directLink) {
      seen.add(plan.id);
      matched.push(plan);
      continue;
    }

    // Institution + keyword overlap heuristic (strict to avoid false positives)
    const planEntity = normalizeText(plan.procuringEntity);
    const entityMatch =
      tenderEntity.length >= 6 &&
      planEntity.length >= 6 &&
      (tenderEntity === planEntity ||
        tenderEntity.includes(planEntity) ||
        planEntity.includes(tenderEntity));

    if (entityMatch && tenderTokens.size >= 2) {
      const planTokens = extractSignificantTokens(plan.title);
      let overlap = 0;
      for (const tok of tenderTokens) {
        if (planTokens.has(tok)) overlap += 1;
      }
      if (overlap >= 2) {
        seen.add(plan.id);
        matched.push(plan);
      }
    }
  }

  return matched.slice(0, 3);
}

function findMatchingAwards(
  tender: TenderRecord,
  awardItems: ContractAward[] | undefined,
): ContractAward[] {
  if (!awardItems || awardItems.length === 0) return [];

  const matched: ContractAward[] = [];
  const seen = new Set<string>();
  const tenderRef = normalizeText(tender.referenceNumber);

  for (const award of awardItems) {
    if (seen.has(award.id)) continue;

    const directLink =
      (tender.linkedAwardId && award.id === tender.linkedAwardId) ||
      award.linkedTenderId === tender.id;

    const refMatch =
      tenderRef.length >= 4 &&
      normalizeText(award.referenceNumber) === tenderRef;

    if (directLink || refMatch) {
      seen.add(award.id);
      matched.push(award);
    }
  }

  return matched.slice(0, 3);
}

/**
 * Pure function that builds a chronological procurement timeline strictly from
 * verified data present on the tender and optional linked plans/awards.
 * Never invents missing dates; undated verified events are placed cleanly at the end.
 */
export function buildTenderTimeline(
  tender: TenderRecord,
  plannedItems?: PlannedProcurement[],
  awardItems?: ContractAward[],
): TimelineEvent[] {
  const events: TimelineEvent[] = [];

  // 1. Related planned procurement (official)
  const matchingPlans = findMatchingPlans(tender, plannedItems);
  for (const plan of matchingPlans) {
    const detailParts = [
      plan.planType,
      plan.fiscalYear ? `FY ${plan.fiscalYear}` : null,
      plan.expectedTimeline ? `Expected: ${plan.expectedTimeline}` : null,
      plan.procuringEntity,
    ].filter(Boolean);

    events.push({
      id: `plan-${plan.id}`,
      timestamp: plan.publishedAt ?? null,
      kind: 'plan',
      origin: 'official',
      title: `Related Procurement Plan: ${plan.title}`,
      detail: detailParts.join(' · '),
      sourceLabel: plan.sourceLabel,
      sourceUrl: plan.documentUrl ?? plan.sourceUrl,
    });
  }

  // 2. Original publication (official)
  if (tender.publishedAt) {
    events.push({
      id: `published-${tender.id}`,
      timestamp: tender.publishedAt,
      kind: 'published',
      origin: 'official',
      title: 'Original Notice Published',
      detail: [
        tender.procuringEntity,
        tender.referenceNumber ? `Ref: ${tender.referenceNumber}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      sourceLabel: tender.sourceLabel,
      sourceUrl: tender.sourceUrl,
    });
  }

  // 3. First discovery (observation)
  if (tender.firstSeenAt) {
    events.push({
      id: `discovered-${tender.id}`,
      timestamp: tender.firstSeenAt,
      kind: 'discovered',
      origin: 'observation',
      title: 'First Discovered by Tender LK',
      detail: `Observed on ${tender.sourceLabel}${tender.extractionMethod ? ` via ${tender.extractionMethod}` : ''}`,
      sourceLabel: tender.sourceLabel,
      sourceUrl: tender.sourceUrl,
    });
  }

  // 4. Document publication (official, only when attachments exist)
  if (tender.attachments && tender.attachments.length > 0) {
    const docTitles = tender.attachments
      .slice(0, 3)
      .map((a) => a.title)
      .filter(Boolean);
    const remaining = tender.attachments.length - docTitles.length;
    const detail =
      docTitles.length > 0
        ? `${docTitles.join(', ')}${remaining > 0 ? ` (+${remaining} more)` : ''}`
        : `${tender.attachments.length} attachment(s) available`;

    events.push({
      id: `documents-${tender.id}`,
      timestamp: tender.publishedAt ?? null,
      kind: 'document',
      origin: 'official',
      title: `${tender.attachments.length} Bidding Document${tender.attachments.length === 1 ? '' : 's'} Published`,
      detail,
      sourceLabel: tender.sourceLabel,
      sourceUrl: tender.attachments[0]?.url ?? tender.sourceUrl,
    });
  }

  // 5. Critical dates (official)
  const cd = tender.criticalDates;
  if (cd) {
    if (cd.clarificationDeadlineAt) {
      const entry = cd.entries?.find((e) => e.kind === 'clarification-deadline');
      events.push({
        id: `clarification-${tender.id}`,
        timestamp: cd.clarificationDeadlineAt,
        kind: 'clarification',
        origin: 'official',
        title: entry?.label || 'Clarification Request Deadline',
        detail: entry?.rawText || undefined,
        sourceLabel: tender.sourceLabel,
        sourceUrl: tender.sourceUrl,
      });
    }

    if (cd.preBidMeetingAt) {
      const entry = cd.entries?.find((e) => e.kind === 'pre-bid-meeting');
      const detailParts = [
        entry?.mandatory === true ? 'Mandatory' : null,
        entry?.location || null,
        entry?.rawText || null,
      ].filter(Boolean);

      events.push({
        id: `pre-bid-${tender.id}`,
        timestamp: cd.preBidMeetingAt,
        kind: 'pre-bid',
        origin: 'official',
        title: entry?.label || 'Pre-Bid Meeting',
        detail: detailParts.length > 0 ? detailParts.join(' · ') : undefined,
        sourceLabel: tender.sourceLabel,
        sourceUrl: tender.sourceUrl,
      });
    }

    if (cd.siteVisitAt) {
      const entry = cd.entries?.find((e) => e.kind === 'site-visit');
      const isMandatory =
        entry?.mandatory === true ||
        cd.hasMandatorySiteVisit === true ||
        tender.hasMandatorySiteVisit === true;
      const detailParts = [
        isMandatory ? 'Mandatory' : null,
        entry?.location || tender.siteVisitLocation || null,
        entry?.rawText || null,
      ].filter(Boolean);

      events.push({
        id: `site-visit-${tender.id}`,
        timestamp: cd.siteVisitAt,
        kind: 'site-visit',
        origin: 'official',
        title: isMandatory ? 'Mandatory Site Visit' : entry?.label || 'Site Visit',
        detail: detailParts.length > 0 ? detailParts.join(' · ') : undefined,
        sourceLabel: tender.sourceLabel,
        sourceUrl: tender.sourceUrl,
      });
    }
  }

  // 6. Amendments & deadline extensions (official)
  let hasCancellationEvent = false;
  if (tender.amendments && tender.amendments.length > 0) {
    tender.amendments.forEach((amendment, index) => {
      const isCancellation =
        amendment.field === 'status' &&
        amendment.newValue?.toLowerCase() === 'cancelled';
      const isExtension = amendment.field === 'closingAt';

      if (isCancellation) hasCancellationEvent = true;

      const kind: TimelineEvent['kind'] = isCancellation
        ? 'cancellation'
        : isExtension
          ? 'extension'
          : 'amendment';

      const title = isCancellation
        ? 'Notice Cancelled'
        : isExtension
          ? 'Submission Deadline Revised / Extended'
          : `Notice Amendment (${amendment.field})`;

      events.push({
        id: `amendment-${tender.id}-${index}`,
        timestamp: amendment.detectedAt || null,
        kind,
        origin: 'official',
        title,
        detail: amendment.summary,
        previousValue: amendment.previousValue,
        newValue: amendment.newValue,
        sourceLabel: tender.sourceLabel,
        sourceUrl: tender.sourceUrl,
      });
    });
  }

  // 7. Submission deadline (official)
  if (tender.closingAt) {
    const detailParts = [
      tender.closingDateEvidence?.rawText
        ? `Evidence: "${tender.closingDateEvidence.rawText}"`
        : null,
      tender.submissionLocation
        ? `Submission: ${tender.submissionLocation}`
        : null,
    ].filter(Boolean);

    events.push({
      id: `closing-${tender.id}`,
      timestamp: tender.closingAt,
      kind: 'closing',
      origin: 'official',
      title: 'Bid Submission Deadline',
      detail: detailParts.length > 0 ? detailParts.join(' · ') : undefined,
      sourceLabel: tender.sourceLabel,
      sourceUrl: tender.closingDateEvidence?.sourceUrl ?? tender.sourceUrl,
    });
  }

  // 8. Explicit cancellation status without an amendment entry
  if (tender.status === 'cancelled' && !hasCancellationEvent) {
    events.push({
      id: `cancelled-${tender.id}`,
      timestamp: null,
      kind: 'cancellation',
      origin: 'official',
      title: 'Notice Marked Cancelled',
      detail: 'Reported as cancelled by the official procuring source.',
      sourceLabel: tender.sourceLabel,
      sourceUrl: tender.sourceUrl,
    });
  }

  // 9. Contract award (official)
  const matchingAwards = findMatchingAwards(tender, awardItems);
  if (matchingAwards.length > 0) {
    for (const award of matchingAwards) {
      const valueText =
        award.awardValue.amount !== null || award.awardValue.raw
          ? formatCurrency(
              award.awardValue.amount,
              award.awardValue.currency,
              award.awardValue.raw,
            )
          : null;
      const detailParts = [
        award.awardedSupplier ? `Supplier: ${award.awardedSupplier}` : null,
        award.supplierCountry ? `(${award.supplierCountry})` : null,
        valueText ? `Value: ${valueText}` : null,
        award.procurementMethod ? `Method: ${award.procurementMethod}` : null,
      ].filter(Boolean);

      events.push({
        id: `award-${award.id}`,
        timestamp: award.awardDate ?? award.publishedAt ?? null,
        kind: 'award',
        origin: 'official',
        title: award.awardedSupplier
          ? `Contract Awarded — ${award.awardedSupplier}`
          : 'Contract Awarded',
        detail: detailParts.length > 0 ? detailParts.join(' · ') : award.summary,
        sourceLabel: award.sourceLabel,
        sourceUrl: award.sourceUrl,
      });
    }
  } else if (tender.status === 'awarded') {
    events.push({
      id: `award-status-${tender.id}`,
      timestamp: null,
      kind: 'award',
      origin: 'official',
      title: 'Contract Awarded',
      detail: 'Tender status is marked as awarded by the official source.',
      sourceLabel: tender.sourceLabel,
      sourceUrl: tender.sourceUrl,
    });
  }

  // Sort chronologically: dated events ascending first, undated events cleanly at the end
  return events.sort((a, b) => {
    const aMs = parseTimestampMs(a.timestamp);
    const bMs = parseTimestampMs(b.timestamp);

    if (aMs !== null && bMs !== null) {
      if (aMs !== bMs) return aMs - bMs;
      return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
    }
    if (aMs !== null && bMs === null) return -1;
    if (aMs === null && bMs !== null) return 1;
    return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
  });
}
