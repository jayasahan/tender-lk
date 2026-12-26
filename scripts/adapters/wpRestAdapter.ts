import { load } from 'cheerio';
import type { ContractAward, TenderAttachment, TenderRecord } from '../../src/types/tender.ts';
import { extractProjectVsOfficeLocation } from '../../src/lib/sriLankaGeography.ts';
import { safeFetch } from '../lib/httpClient.ts';
import {
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  detectLanguages,
  detectNoticeType,
  extractFactsFromNoticeText,
  inferProcurementGroup,
  normalizeWhitespace,
  parseDateToIso,
  stripHtml,
} from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

interface WpPostRaw {
  id: number;
  date?: string;
  date_gmt?: string;
  modified?: string;
  link?: string;
  title?: { rendered?: string };
  content?: { rendered?: string };
  excerpt?: { rendered?: string };
}

export function parseWpRestPosts(
  posts: WpPostRaw[],
  entry: { id: string; name: string; shortLabel: string; province: string; district: string | null; listingUrl: string },
  keywords: string[],
  now: Date,
  nowIso: string,
): { tenders: TenderRecord[]; awards: ContractAward[] } {
  const tenders: TenderRecord[] = [];
  const awards: ContractAward[] = [];
  const kwRegex = keywords.length > 0
    ? new RegExp(`\\b(?:${keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'i')
    : null;

  for (const post of posts) {
    if (!post?.id) continue;
    const title = normalizeWhitespace(stripHtml(post.title?.rendered || ''));
    const rawContentHtml = post.content?.rendered || post.excerpt?.rendered || '';
    const cleanedDesc = stripHtml(rawContentHtml);
    if (!title || title.length < 6) continue;

    // Strict procurement keyword filter so campus news/events never pollute tender feed
    if (kwRegex && !kwRegex.test(`${title} ${cleanedDesc.slice(0, 300)}`)) {
      continue;
    }

    const $ = load(rawContentHtml);
    const attachments: TenderAttachment[] = [];
    const seenAtt = new Set<string>();
    $('a[href]').each((idx, a) => {
      const href = $(a).attr('href');
      if (!href || (!/\.pdf(\?|$)/i.test(href) && !/drive\.google\.com/i.test(href))) return;
      try {
        const absUrl = new URL(href, post.link || entry.listingUrl).toString();
        if (!absUrl.startsWith('https://') || seenAtt.has(absUrl)) return;
        seenAtt.add(absUrl);
        const label = normalizeWhitespace($(a).text()) || `Official Attachment ${idx + 1}`;
        attachments.push({
          id: `${entry.id}-att-${post.id}-${idx}`,
          title: label.slice(0, 120),
          url: absUrl,
          mimeType: /\.pdf/i.test(absUrl) ? 'application/pdf' : null,
          language: detectLanguages(label).join(', '),
          extractedExcerpt: null,
        });
      } catch {
        // ignore invalid href
      }
    });

    const combined = `${title}\n${cleanedDesc}`;
    const facts = extractFactsFromNoticeText(combined);
    const publishedAt = parseDateToIso(post.date_gmt || post.date || post.modified);
    const sourceUrl = (post.link && post.link.startsWith('https://') ? post.link : entry.listingUrl);
    const noticeType = detectNoticeType(title, cleanedDesc, null);
    const procGroup = inferProcurementGroup(null, title, cleanedDesc);
    const { category } = categorizeTender(title, combined, procGroup);
    const geo = extractProjectVsOfficeLocation({
      title,
      description: cleanedDesc,
      procuringEntity: entry.name,
      sourceProvince: entry.province,
      sourceDistrict: entry.district,
    });
    const languages = detectLanguages(`${title} ${cleanedDesc}`);
    const status = computeTenderStatus(facts.closingAt, `${title} ${cleanedDesc.slice(0, 200)}`, now, publishedAt);

    if (noticeType === 'contract-award') {
      awards.push({
        id: `${entry.id}-award-${post.id}`,
        sourceId: String(post.id),
        sourceSystem: entry.id,
        sourceLabel: entry.shortLabel,
        sourceUrl,
        referenceNumber: facts.referenceNumber,
        title: title.slice(0, 200),
        procuringEntity: entry.name,
        awardedSupplier: null,
        supplierCountry: null,
        awardValue: {
          amount: facts.estimatedValueAmount,
          currency: facts.estimatedValueCurrency,
          raw: facts.estimatedValueRaw,
        },
        awardDate: publishedAt,
        publishedAt,
        procurementMethod: null,
        category,
        province: geo.province,
        district: geo.district,
        fundingSource: facts.fundingSource,
        summary: cleanedDesc.slice(0, 420) || title,
        linkedTenderId: null,
        firstSeenAt: nowIso,
        lastVerifiedAt: nowIso,
        isFixture: false,
      });
      continue;
    }

    const baseRecord: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `${entry.id}-${post.id}`,
      sourceId: String(post.id),
      sourceSystem: entry.id,
      sourceLabel: entry.shortLabel,
      sourceUrl,
      referenceNumber: facts.referenceNumber,
      title: title.slice(0, 200),
      procuringEntity: entry.name,
      description: cleanedDesc.slice(0, 3200) || `${title} — published by ${entry.name}.`,
      publishedAt,
      openingAt: facts.openingAt,
      closingAt: facts.closingAt,
      procurementMethod: noticeType === 'supplier-registration' ? 'Supplier Registration' : null,
      procurementGroup: procGroup,
      status,
      category,
      cpvCodes: [],
      location: geo.projectLocation || (geo.district ? `${geo.district}, Sri Lanka` : 'Sri Lanka'),
      district: geo.district,
      province: geo.province,
      projectLocation: geo.projectLocation,
      officeLocation: geo.officeLocation,
      noticeType,
      languages,
      extractionMethod: 'wp-rest-api',
      extractionConfidence: facts.closingAt ? 'high' : 'medium',
      sourceCitations: [
        {
          sourceId: entry.id,
          sourceLabel: entry.shortLabel,
          sourceUrl,
          language: languages.join(', '),
          seenAt: nowIso,
        },
      ],
      fundingSource: facts.fundingSource,
      estimatedValue: {
        amount: facts.estimatedValueAmount,
        currency: facts.estimatedValueCurrency,
        raw: facts.estimatedValueRaw,
      },
      bidSecurity: facts.bidSecurity,
      documentFee: facts.documentFee,
      eligibilityCriteria: facts.eligibilityCriteria,
      contactInfo: {
        name: null,
        organization: entry.name,
        email: facts.email,
        phone: facts.phone,
        address: null,
      },
      submissionRequirements: facts.submissionRequirements,
      requiredDocuments: facts.requiredDocuments,
      attachments,
      isFixture: false,
    };

    tenders.push({
      ...baseRecord,
      contentHash: computeContentHash(baseRecord),
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      lastVerifiedAt: nowIso,
      isNew: false,
      isAmended: false,
      amendments: [],
      ai: null,
    });
  }

  return { tenders, awards };
}

export const wpRestAdapter: SourceAdapterFn = async (entry, ctx) => {
  const res = await safeFetch(entry.listingUrl, {
    timeoutMs: 15000,
    maxRetries: 1,
    crawlDelayMs: entry.crawlDelaySec * 1000,
    allowedHosts: ctx.allowedHosts,
    cacheEntry: ctx.httpCache[entry.id],
  });

  if (res.notModified) {
    return {
      tenders: [],
      planned: [],
      awards: [],
      health: {
        sourceSystem: entry.id,
        label: entry.name,
        officialUrl: entry.officialWebsite,
        status: 'ok',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: ctx.nowIso,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: null,
        notes: 'HTTP 304 Not Modified — unchanged since last sync; prior records preserved.',
      },
      httpStatus: 304,
      failureKind: 'none',
      diagnostic: 'Not Modified (304)',
      notModified: true,
    };
  }

  if (!res.ok) {
    return {
      tenders: [],
      planned: [],
      awards: [],
      health: {
        sourceSystem: entry.id,
        label: entry.name,
        officialUrl: entry.officialWebsite,
        status: 'unreachable',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: res.errorMessage,
        notes: `WP REST API failed (${res.failureKind}); prior records preserved.`,
      },
      httpStatus: res.status || 0,
      failureKind: res.failureKind,
      diagnostic: res.errorMessage,
    };
  }

  if (res.etag || res.lastModified) {
    ctx.httpCache[entry.id] = { etag: res.etag, lastModified: res.lastModified, checkedAt: ctx.nowIso };
  }

  try {
    const posts = JSON.parse(res.bodyText) as WpPostRaw[];
    if (!Array.isArray(posts)) throw new Error('Expected JSON array from WP REST API');
    const keywords = Array.isArray(entry.connectorConfig?.keywords)
      ? (entry.connectorConfig!.keywords as string[])
      : ['tender', 'bid', 'procurement', 'quotation'];
    const { tenders, awards } = parseWpRestPosts(posts, entry, keywords, ctx.now, ctx.nowIso);

    return {
      tenders,
      planned: [],
      awards,
      health: {
        sourceSystem: entry.id,
        label: entry.name,
        officialUrl: entry.officialWebsite,
        status: tenders.length + awards.length > 0 ? 'ok' : 'degraded',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: tenders.length + awards.length > 0 ? ctx.nowIso : null,
        fetchedCount: tenders.length + awards.length,
        newCount: 0,
        updatedCount: 0,
        errorMessage: tenders.length + awards.length === 0 ? '0 procurement-matching posts in latest WP feed' : null,
        notes: `Parsed ${tenders.length} tender(s) & ${awards.length} award(s) from ${posts.length} WP REST API posts.`,
      },
      httpStatus: res.status,
      failureKind: tenders.length + awards.length > 0 ? 'none' : 'empty-result',
      diagnostic: null,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      tenders: [],
      planned: [],
      awards: [],
      health: {
        sourceSystem: entry.id,
        label: entry.name,
        officialUrl: entry.officialWebsite,
        status: 'degraded',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: msg,
        notes: 'WP REST API JSON parse error.',
      },
      httpStatus: res.status,
      failureKind: 'parse-error',
      diagnostic: msg,
    };
  }
};
