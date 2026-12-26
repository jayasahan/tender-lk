import { load } from 'cheerio';
import type { PlannedProcurement } from '../../src/types/tender.ts';
import { inferProvinceAndDistrict } from '../../src/lib/sriLankaGeography.ts';
import { safeFetch } from '../lib/httpClient.ts';
import { categorizeTender, normalizeWhitespace } from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

export function parseEpmsPlansHtml(
  html: string,
  baseUrl: string,
  sourceId: string,
  sourceLabel: string,
  nowIso: string,
): PlannedProcurement[] {
  const $ = load(html);
  const seen = new Set<string>();
  const items: PlannedProcurement[] = [];

  $('a[href*="procurement-plan/view"]').each((_, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    const docUrl = new URL(href, baseUrl).toString();
    const idMatch = docUrl.match(/\/view\/(\d+)/);
    const planKey = idMatch?.[1] ?? docUrl;
    if (seen.has(planKey)) return;
    seen.add(planKey);

    const container = $(el).closest('tr, .card, li, .row, div').parent();
    const rawText = normalizeWhitespace(container.text().replace(/View PDF/gi, ''));
    const fallbackText = normalizeWhitespace($(el).parent().text().replace(/View PDF/gi, ''));
    const titleCandidate = (rawText.length >= 12 && rawText.length <= 220 ? rawText : fallbackText) || `Procurement Plan #${planKey}`;

    const yearMatch = titleCandidate.match(/\b(202[4-9])\b/);
    const fiscalYear = yearMatch?.[1] ?? null;
    const entity = normalizeWhitespace(
      titleCandidate.replace(/\s*[-–—]\s*202\d\s*(?:Master|Annual)?\s*Procurement\s*Plan.*$/i, ''),
    ) || 'Sri Lanka Government Entity';

    const geo = inferProvinceAndDistrict(entity, 'National / All Island', null);
    const { category } = categorizeTender(titleCandidate, entity);

    items.push({
      id: `epms-plan-${planKey}`,
      sourceId: planKey,
      sourceSystem: sourceId,
      sourceLabel,
      sourceUrl: docUrl,
      procuringEntity: entity.slice(0, 140),
      title: titleCandidate.slice(0, 200),
      fiscalYear,
      planType: /annual/i.test(titleCandidate) ? 'Annual Procurement Plan' : 'Master Procurement Plan',
      category,
      province: geo.province,
      district: geo.district,
      estimatedBudget: { amount: null, currency: null, raw: null },
      expectedTimeline: fiscalYear ? `FY ${fiscalYear}` : null,
      documentUrl: docUrl,
      summary: `Official ${fiscalYear ?? ''} Master Procurement Plan published on Sri Lanka National Procurement Commission ePMS by ${entity}.`.trim(),
      linkedTenderIds: [],
      publishedAt: null,
      firstSeenAt: nowIso,
      lastVerifiedAt: nowIso,
      extractionMethod: 'html-structured',
      isFixture: false,
    });
  });

  return items;
}

export const epmsPlansAdapter: SourceAdapterFn = async (entry, ctx) => {
  const maxPages = Number(entry.connectorConfig?.maxPages ?? 4);
  const itemsById = new Map<string, PlannedProcurement>();
  let pagesFetched = 0;
  let lastStatus: number | null = null;
  let lastError: string | null = null;

  for (let page = 1; page <= maxPages; page++) {
    const url = page === 1 ? entry.listingUrl : `${entry.listingUrl}?page=${page}`;
    const res = await safeFetch(url, {
      timeoutMs: 18000,
      maxRetries: 2,
      crawlDelayMs: entry.crawlDelaySec * 1000,
      allowedHosts: ctx.allowedHosts,
    });
    lastStatus = res.status || lastStatus;
    if (!res.ok) {
      lastError = res.errorMessage;
      continue;
    }
    pagesFetched++;
    const parsed = parseEpmsPlansHtml(res.bodyText, url, entry.id, entry.shortLabel, ctx.nowIso);
    for (const p of parsed) itemsById.set(p.id, p);
    if (parsed.length === 0) break;
  }

  const planned = Array.from(itemsById.values());
  const ok = pagesFetched > 0 && planned.length > 0;

  return {
    tenders: [],
    planned,
    awards: [],
    health: {
      sourceSystem: entry.id,
      label: entry.name,
      officialUrl: entry.listingUrl,
      status: ok ? 'ok' : pagesFetched > 0 ? 'degraded' : 'unreachable',
      lastAttemptedAt: ctx.nowIso,
      lastSucceededAt: ok ? ctx.nowIso : null,
      fetchedCount: planned.length,
      newCount: 0,
      updatedCount: 0,
      errorMessage: lastError,
      notes: `Collected ${planned.length} official Master Procurement Plan(s) across ${pagesFetched} page(s) for Procurement Radar.`,
    },
    httpStatus: lastStatus,
    failureKind: ok ? 'none' : pagesFetched > 0 ? 'empty-result' : 'tcp-timeout',
    diagnostic: lastError,
  };
};
