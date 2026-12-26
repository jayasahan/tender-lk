import type { ContractAward, PlannedProcurement, TenderRecord } from '../types/tender';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'were',
  'have', 'has', 'had', 'not', 'but', 'all', 'any', 'can', 'will', 'what',
  'which', 'when', 'where', 'how', 'who', 'show', 'find', 'list', 'give',
  'tell', 'about', 'into', 'over', 'after', 'under', 'sri', 'lanka', 'lk',
  'tenders', 'tender', 'procurement', 'bids', 'bid', 'notices', 'notice',
  'please', 'help', 'me', 'my', 'our', 'in', 'on', 'of', 'to', 'at', 'by', 'is',
]);

/** Sri Lankan procurement domain alias expansion for zero-cost local retrieval */
const ALIAS_MAP: Record<string, string[]> = {
  solar: ['pv', 'photovoltaic', 'renewable', 'inverter', 'panel', 'battery'],
  electricity: ['ceb', 'leco', 'power', 'transformer', 'substation', 'cable', 'grid'],
  power: ['electricity', 'generator', 'transformer', 'ceb', 'energy'],
  medical: ['hospital', 'health', 'pharma', 'surgical', 'drug', 'clinical', 'laboratory'],
  hospital: ['medical', 'health', 'clinic', 'teaching', 'base hospital', 'spc'],
  road: ['highway', 'rda', 'prda', 'bridge', 'culvert', 'asphalt', 'interlocking', 'paving'],
  water: ['nwsdb', 'waterboard', 'pipeline', 'pump', 'drainage', 'canal', 'irrigation'],
  irrigation: ['canal', 'dam', 'tank', 'reservoir', 'mahaweli', 'water'],
  it: ['ict', 'software', 'computer', 'laptop', 'server', 'network', 'cctv', 'cyber', 'erp'],
  software: ['ict', 'it', 'erp', 'system', 'license', 'cloud', 'website'],
  cctv: ['surveillance', 'camera', 'security', 'ict'],
  vehicle: ['fleet', 'bus', 'tractor', 'truck', 'tyre', 'tire', 'fuel'],
  fuel: ['petroleum', 'cpstl', 'cpc', 'diesel', 'petrol', 'lubricant'],
  university: ['campus', 'peradeniya', 'moratuwa', 'colombo', 'kelaniya', 'jaffna', 'eastern', 'rajarata'],
  south: ['southern', 'galle', 'matara', 'hambantota', 'karapitiya'],
  north: ['northern', 'jaffna', 'kilinochchi', 'mannar', 'mullaitivu', 'vavuniya'],
  east: ['eastern', 'trincomalee', 'batticaloa', 'ampara', 'kalmunai'],
  uva: ['badulla', 'monaragala', 'bandarawela', 'wellawaya'],
  sabaragamuwa: ['ratnapura', 'kegalle', 'balangoda', 'embilipitiya'],
  fertilizer: ['urea', 'paddy', 'agriculture', 'seed'],
  security: ['guard', 'surveillance', 'cctv', 'cleaning', 'janitorial'],
};

export function tokenizeQuery(raw: string): string[] {
  const words = raw
    .toLowerCase()
    .replace(/[^a-z0-9\u0D80-\u0DFF\u0B80-\u0BFF\s/-]+/g, ' ')
    .split(/[\s/-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  const expanded = new Set<string>(words);
  for (const w of words) {
    const aliases = ALIAS_MAP[w];
    if (aliases) aliases.forEach((a) => expanded.add(a));
  }
  return Array.from(expanded);
}

function tenderToSearchText(t: TenderRecord): string {
  return [
    t.title,
    t.title, // Double weight on title
    t.referenceNumber || '',
    t.procuringEntity,
    t.category,
    t.province || '',
    t.district || '',
    ...(t.districts || []),
    t.projectLocation || '',
    t.deliveryLocation || '',
    t.procurementMethod || '',
    t.fundingSource || '',
    t.description.slice(0, 800),
    t.ai?.plainEnglishSummary || '',
    t.attachments.map((a) => a.title).join(' '),
  ]
    .join(' ')
    .toLowerCase();
}

export interface RetrievalMatch {
  tender: TenderRecord;
  score: number;
  matchedTerms: string[];
}

/**
 * Deterministic BM25-inspired local retrieval over Tender LK records.
 * Costs $0, runs offline in <5ms, preserves exact citations.
 */
export function rankTendersBm25(
  tenders: TenderRecord[],
  query: string,
  options: { limit?: number; preferActive?: boolean; districtFilter?: string | null } = {},
): RetrievalMatch[] {
  const limit = options.limit ?? 12;
  const queryTerms = tokenizeQuery(query);
  if (tenders.length === 0) return [];

  // Fallback when query contains no content tokens: prioritize closing-soon / active / newest
  if (queryTerms.length === 0) {
    return tenders
      .slice()
      .sort((a, b) => {
        const rank = (s: TenderRecord['status']) =>
          s === 'closing-soon' ? 0 : s === 'active' ? 1 : s === 'amended' ? 2 : s === 'unknown' ? 3 : 4;
        return rank(a.status) - rank(b.status) || (Date.parse(b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.publishedAt || a.firstSeenAt) || 0);
      })
      .slice(0, limit)
      .map((tender) => ({ tender, score: 1, matchedTerms: [] }));
  }

  const docs = tenders
    .filter((t) => {
      if (!options.districtFilter) return true;
      return t.district === options.districtFilter || (t.districts?.includes(options.districtFilter) ?? false);
    })
    .map((tender) => {
      const text = tenderToSearchText(tender);
      const tokens = text.split(/[^a-z0-9\u0D80-\u0DFF\u0B80-\u0BFF]+/).filter(Boolean);
      const tf = new Map<string, number>();
      for (const tok of tokens) tf.set(tok, (tf.get(tok) ?? 0) + 1);
      return { tender, text, len: Math.max(1, tokens.length), tf };
    });

  if (docs.length === 0) return [];
  const avgLen = docs.reduce((s, d) => s + d.len, 0) / docs.length;
  const N = docs.length;
  const k1 = 1.4;
  const b = 0.72;

  const df = new Map<string, number>();
  for (const term of queryTerms) {
    let count = 0;
    for (const d of docs) {
      if (d.tf.has(term) || d.text.includes(term)) count++;
    }
    df.set(term, count);
  }

  const scored: RetrievalMatch[] = [];
  for (const d of docs) {
    let score = 0;
    const matchedTerms: string[] = [];
    for (const term of queryTerms) {
      const termDf = df.get(term) ?? 0;
      if (termDf === 0) continue;
      const freq = d.tf.get(term) ?? (d.text.includes(term) ? 1 : 0);
      if (freq <= 0) continue;
      const idf = Math.log(1 + (N - termDf + 0.5) / (termDf + 0.5));
      const num = freq * (k1 + 1);
      const den = freq + k1 * (1 - b + (b * d.len) / avgLen);
      score += idf * (num / den);
      if (matchedTerms.length < 6) matchedTerms.push(term);
    }

    if (score > 0) {
      // Slight tie-breaker boost for active/closing-soon/recent tenders
      if (options.preferActive !== false) {
        if (d.tender.status === 'closing-soon') score *= 1.25;
        else if (d.tender.status === 'active') score *= 1.18;
        else if (d.tender.status === 'closed') score *= 0.85;
      }
      scored.push({ tender: d.tender, score: Math.round(score * 100) / 100, matchedTerms });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

/**
 * Deterministic pre-computed dataset aggregates injected as <LOCAL_VERIFIED_STATS>
 * so Gemini NEVER hallucinates totals, counts, or regional distributions.
 */
export function computeLocalDatasetStats(params: {
  tenders: TenderRecord[];
  planned?: PlannedProcurement[];
  awards?: ContractAward[];
}): string {
  const { tenders, planned = [], awards = [] } = params;
  const statusCounts: Record<string, number> = {};
  const provinceCounts: Record<string, number> = {};
  const districtCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  let withClosing = 0;
  let amendedCount = 0;

  for (const t of tenders) {
    statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
    const p = t.province || 'Unknown';
    provinceCounts[p] = (provinceCounts[p] ?? 0) + 1;
    if (t.districts && t.districts.length > 0) {
      for (const d of t.districts) districtCounts[d] = (districtCounts[d] ?? 0) + 1;
    } else if (t.district) {
      districtCounts[t.district] = (districtCounts[t.district] ?? 0) + 1;
    }
    categoryCounts[t.category] = (categoryCounts[t.category] ?? 0) + 1;
    if (t.closingAt) withClosing++;
    if (t.isAmended) amendedCount++;
  }

  const topDistricts = Object.entries(districtCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');
  const topCategories = Object.entries(categoryCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => `${k}:${v}`)
    .join(', ');

  return [
    '<LOCAL_VERIFIED_STATS>',
    `Primary Indexed Notices: ${tenders.length} (deduplicated)`,
    `Active/Open: ${(statusCounts.active ?? 0) + (statusCounts['closing-soon'] ?? 0)} (closing<=7d: ${statusCounts['closing-soon'] ?? 0}, unknown-deadline: ${statusCounts.unknown ?? 0}, closed: ${statusCounts.closed ?? 0})`,
    `Notices with Closing Date: ${withClosing}/${tenders.length}`,
    `Amended Notices: ${amendedCount}`,
    `Planned Procurements (Radar): ${planned.length}`,
    `Publicly Disclosed Awards: ${awards.length}`,
    `By Province: ${Object.entries(provinceCounts).map(([k, v]) => `${k}:${v}`).join(', ')}`,
    `Top Districts (incl. multi-district refs): ${topDistricts || 'None'}`,
    `Top Categories: ${topCategories || 'None'}`,
    'NOTE: Counts above are exact local JS computations. Cite them verbatim; never invent missing counts or values.',
    '</LOCAL_VERIFIED_STATS>',
  ].join('\n');
}
