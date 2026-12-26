import type { FieldConflict, SourceCitation, TenderRecord } from '../../src/types/tender.ts';

function normalizeUrlKey(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = '';
    const cleanPath = u.pathname.replace(/\/+$/, '').toLowerCase();
    return `${u.hostname.toLowerCase()}${cleanPath}${u.search}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

function normalizeRefKey(raw: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 5 || !/\d/.test(cleaned)) return null;
  return cleaned;
}

function tokenize(text: string): Set<string> {
  const stopwords = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'under', 'over', 'year',
    'invitation', 'bids', 'bid', 'tender', 'notice', 'procurement', 'supply', 'delivery',
    'sri', 'lanka', 'government', 'ministry', 'department', 'province', 'provincial',
    'calling', 'sealed', 'proposals', 'quotations', 'registration', 'services', 'works', 'goods',
  ]);
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !stopwords.has(t));
  return new Set(tokens);
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const tok of a) {
    if (b.has(tok)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function sourceAuthorityRank(sourceSystem: string): number {
  if (sourceSystem === 'treasury-lk') return 90;
  if (sourceSystem === 'worldbank-lk') return 85;
  if (sourceSystem === 'promise-lk') return 95;
  if (sourceSystem === 'gazette-lk') return 75;
  if (sourceSystem === 'manual-import') return 40;
  return 80; // direct procuring-entity portal
}

function areDatesClose(a: string | null, b: string | null, maxDays = 3): boolean {
  if (!a || !b) return false;
  const am = Date.parse(a);
  const bm = Date.parse(b);
  if (Number.isNaN(am) || Number.isNaN(bm)) return false;
  return Math.abs(am - bm) <= maxDays * 24 * 60 * 60 * 1000;
}

function recordFieldConflicts(primary: TenderRecord, secondary: TenderRecord, nowIso: string): FieldConflict[] {
  const existing = [...(primary.fieldConflicts ?? [])];
  const check = (field: string, pVal: string | null, sVal: string | null) => {
    if (!pVal || !sVal || pVal === sVal) return;
    if (field === 'closingAt' && areDatesClose(pVal, sVal, 0.1)) return;
    const already = existing.find((c) => c.field === field);
    if (already) {
      if (!already.values.some((v) => v.sourceId === secondary.sourceSystem)) {
        already.values.push({ sourceId: secondary.sourceSystem, value: sVal });
      }
      return;
    }
    existing.push({
      field,
      values: [
        { sourceId: primary.sourceSystem, value: pVal },
        { sourceId: secondary.sourceSystem, value: sVal },
      ],
      detectedAt: nowIso,
    });
  };
  check('closingAt', primary.closingAt, secondary.closingAt);
  check('bidSecurity', primary.bidSecurity, secondary.bidSecurity);
  check('documentFee', primary.documentFee, secondary.documentFee);
  return existing;
}

function ensureCitation(record: TenderRecord, seenAt: string): SourceCitation[] {
  const list = [...(record.sourceCitations ?? [])];
  if (!list.some((c) => c.sourceId === record.sourceSystem && c.sourceUrl === record.sourceUrl)) {
    list.push({
      sourceId: record.sourceSystem,
      sourceLabel: record.sourceLabel,
      sourceUrl: record.sourceUrl,
      language: record.languages?.join(', ') ?? null,
      seenAt,
    });
  }
  return list;
}

export interface DeduplicationStats {
  inputCount: number;
  outputCount: number;
  exactMergedCount: number;
  fuzzyMergedCount: number;
  conflictsDetected: number;
  uncertainFlagsCount: number;
}

/**
 * Cross-source and cross-language deduplication engine.
 * - Pass 1: exact normalized URL or referenceNumber + entity/closing match.
 * - Pass 2: high-confidence fuzzy match (title Jaccard >= 0.72, entity overlap >= 0.50, closing within 3d).
 * - Uncertain matches (0.52-0.71) are flagged in potentialDuplicateIds for human review rather than merged.
 */
export function deduplicateAcrossSources(
  records: TenderRecord[],
  nowIso: string = new Date().toISOString(),
): { deduplicated: TenderRecord[]; stats: DeduplicationStats } {
  const sorted = [...records].sort((a, b) => {
    const rankDiff = sourceAuthorityRank(b.sourceSystem) - sourceAuthorityRank(a.sourceSystem);
    if (rankDiff !== 0) return rankDiff;
    return (Date.parse(b.lastVerifiedAt) || 0) - (Date.parse(a.lastVerifiedAt) || 0);
  });

  const kept: TenderRecord[] = [];
  const byUrl = new Map<string, number>();
  const byRef = new Map<string, number[]>();
  const titleTokensCache: Set<string>[] = [];
  const entityTokensCache: Set<string>[] = [];

  let exactMergedCount = 0;
  let fuzzyMergedCount = 0;
  let conflictsDetected = 0;

  const mergeInto = (idx: number, dup: TenderRecord, isFuzzy: boolean) => {
    const primary = kept[idx];
    const citations = ensureCitation(primary, primary.lastVerifiedAt || nowIso);
    for (const c of ensureCitation(dup, dup.lastVerifiedAt || nowIso)) {
      if (!citations.some((x) => x.sourceId === c.sourceId && x.sourceUrl === c.sourceUrl)) {
        citations.push(c);
      }
    }
    const conflicts = recordFieldConflicts(primary, dup, nowIso);
    if (conflicts.length > (primary.fieldConflicts?.length ?? 0)) conflictsDetected++;

    const matchIds = new Set(primary.crossSourceMatchIds ?? []);
    if (dup.id !== primary.id) matchIds.add(dup.id);

    const existingAttUrls = new Set(primary.attachments.map((a) => a.url));
    const mergedAttachments = [
      ...primary.attachments,
      ...dup.attachments.filter((a) => !existingAttUrls.has(a.url)),
    ];

    const langs = new Set<'English' | 'Sinhala' | 'Tamil'>([
      ...(primary.languages ?? ['English']),
      ...(dup.languages ?? ['English']),
    ]);

    kept[idx] = {
      ...primary,
      closingAt: primary.closingAt ?? dup.closingAt,
      openingAt: primary.openingAt ?? dup.openingAt,
      referenceNumber: primary.referenceNumber ?? dup.referenceNumber,
      bidSecurity: primary.bidSecurity ?? dup.bidSecurity,
      documentFee: primary.documentFee ?? dup.documentFee,
      fundingSource: primary.fundingSource ?? dup.fundingSource,
      province: primary.province ?? dup.province,
      district: primary.district ?? dup.district,
      projectLocation: primary.projectLocation ?? dup.projectLocation,
      officeLocation: primary.officeLocation ?? dup.officeLocation,
      attachments: mergedAttachments,
      languages: Array.from(langs),
      sourceCitations: citations,
      fieldConflicts: conflicts.length > 0 ? conflicts : undefined,
      crossSourceMatchIds: Array.from(matchIds),
    };
    if (isFuzzy) fuzzyMergedCount++;
    else exactMergedCount++;
  };

  for (const incoming of sorted) {
    const rec: TenderRecord = {
      ...incoming,
      sourceCitations: ensureCitation(incoming, incoming.lastVerifiedAt || nowIso),
    };
    const urlKey = normalizeUrlKey(rec.sourceUrl);
    const refKey = normalizeRefKey(rec.referenceNumber);
    const tToks = tokenize(rec.title);
    const eToks = tokenize(rec.procuringEntity);

    // Check exact ID match first (never lose distinct records with same index page URL!)
    const isMultiNoticeIndexPage =
      /\/(?:tenders|procurement|tender-notices|tender-display|ourtender|biddetail|other-downloads|procument-notice)/i.test(
        urlKey,
      );

    let matchedIdx: number | null = null;
    let isFuzzy = false;

    if (!isMultiNoticeIndexPage && byUrl.has(urlKey)) {
      const candidateIdx = byUrl.get(urlKey)!;
      if (kept[candidateIdx].sourceSystem !== rec.sourceSystem) {
        matchedIdx = candidateIdx;
      }
    }

    if (matchedIdx === null && refKey && byRef.has(refKey)) {
      for (const candidateIdx of byRef.get(refKey)!) {
        const cand = kept[candidateIdx];
        if (cand.id === rec.id) continue;
        if (cand.sourceSystem === rec.sourceSystem) continue;
        const entitySim = jaccardSimilarity(entityTokensCache[candidateIdx], eToks);
        const titleSim = jaccardSimilarity(titleTokensCache[candidateIdx], tToks);
        if (entitySim >= 0.4 || titleSim >= 0.45) {
          matchedIdx = candidateIdx;
          break;
        }
      }
    }

    if (matchedIdx === null) {
      for (let i = 0; i < kept.length; i++) {
        const cand = kept[i];
        if (cand.sourceSystem === rec.sourceSystem) continue;
        const titleSim = jaccardSimilarity(titleTokensCache[i], tToks);
        if (titleSim < 0.72) continue;
        const entitySim = jaccardSimilarity(entityTokensCache[i], eToks);
        const datesCompatible =
          areDatesClose(cand.closingAt, rec.closingAt, 3) ||
          areDatesClose(cand.publishedAt, rec.publishedAt, 10);
        if (entitySim >= 0.5 && datesCompatible) {
          matchedIdx = i;
          isFuzzy = true;
          break;
        }
      }
    }

    if (matchedIdx !== null) {
      mergeInto(matchedIdx, rec, isFuzzy);
      continue;
    }

    const idx = kept.length;
    kept.push(rec);
    titleTokensCache.push(tToks);
    entityTokensCache.push(eToks);
    if (!isMultiNoticeIndexPage && !byUrl.has(urlKey)) byUrl.set(urlKey, idx);
    if (refKey) {
      const list = byRef.get(refKey) ?? [];
      list.push(idx);
      byRef.set(refKey, list);
    }
  }

  // Flag uncertain borderline duplicates (0.52 - 0.71) for human review without auto-merging
  let uncertainFlagsCount = 0;
  for (let i = 0; i < kept.length; i++) {
    for (let j = i + 1; j < kept.length; j++) {
      if (kept[i].sourceSystem === kept[j].sourceSystem) continue;
      if (kept[i].crossSourceMatchIds?.includes(kept[j].id)) continue;
      const sim = jaccardSimilarity(titleTokensCache[i], titleTokensCache[j]);
      if (sim >= 0.52 && sim < 0.72) {
        const eSim = jaccardSimilarity(entityTokensCache[i], entityTokensCache[j]);
        if (eSim >= 0.35) {
          kept[i].potentialDuplicateIds = Array.from(
            new Set([...(kept[i].potentialDuplicateIds ?? []), kept[j].id]),
          );
          kept[j].potentialDuplicateIds = Array.from(
            new Set([...(kept[j].potentialDuplicateIds ?? []), kept[i].id]),
          );
          uncertainFlagsCount++;
        }
      }
    }
  }

  return {
    deduplicated: kept,
    stats: {
      inputCount: records.length,
      outputCount: kept.length,
      exactMergedCount,
      fuzzyMergedCount,
      conflictsDetected,
      uncertainFlagsCount,
    },
  };
}
