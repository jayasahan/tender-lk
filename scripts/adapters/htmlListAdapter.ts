import crypto from 'node:crypto';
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
} from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

function shortHash(val: string): string {
  return crypto.createHash('sha1').update(val).digest('hex').slice(0, 10);
}

function cleanFilenameToTitle(href: string): string {
  try {
    const u = new URL(href);
    const base = decodeURIComponent(u.pathname.split('/').pop() || '').replace(/\.(pdf|docx?)$/i, '');
    return normalizeWhitespace(base.replace(/[_-]+/g, ' '));
  } catch {
    return '';
  }
}

export function parseHtmlListPage(
  html: string,
  entry: {
    id: string;
    name: string;
    shortLabel: string;
    province: string;
    district: string | null;
    listingUrl: string;
    connectorConfig?: Record<string, unknown>;
  },
  now: Date,
  nowIso: string,
): { tenders: TenderRecord[]; awards: ContractAward[] } {
  const $ = load(html);
  const maxItems = Number(entry.connectorConfig?.maxItems ?? 25);
  const linkSelector = typeof entry.connectorConfig?.linkSelector === 'string'
    ? entry.connectorConfig.linkSelector
    : null;
  const itemSelector = typeof entry.connectorConfig?.itemSelector === 'string'
    ? entry.connectorConfig.itemSelector
    : null;
  const keywords = Array.isArray(entry.connectorConfig?.keywords)
    ? (entry.connectorConfig!.keywords as string[])
    : [];
  const excludePatterns = Array.isArray(entry.connectorConfig?.excludePatterns)
    ? (entry.connectorConfig!.excludePatterns as string[])
    : [];

  const tenders: TenderRecord[] = [];
  const awards: ContractAward[] = [];
  const seenUrls = new Set<string>();

  const shouldExclude = (text: string, href: string): boolean => {
    const lower = `${text} ${href}`.toLowerCase();
    if (/annual[\s_-]?report|corporate[\s_-]?plan|strategic[\s_-]?plan|newsletter|student[\s_-]?discipline|by[- ]?law|sexual[\s_-]?harassment|amendment[\s_-]?act|gazette.*vacanc/i.test(lower)) {
      return true;
    }
    return excludePatterns.some((pat) => lower.includes(pat.toLowerCase()));
  };

  const kwRegex = keywords.length > 0
    ? new RegExp(`(?:${keywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'i')
    : null;

  const elements = itemSelector ? $(itemSelector) : $(linkSelector || 'a[href$=".pdf"]');

  elements.each((idx, el) => {
    if (tenders.length + awards.length >= maxItems) return;

    const anchor = $(el).is('a') ? $(el) : $(el).find('a[href]').first();
    const rawHref = anchor.attr('href');
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript')) return;

    let absUrl: string;
    try {
      absUrl = new URL(rawHref, entry.listingUrl).toString();
    } catch {
      return;
    }
    if (!absUrl.startsWith('https://') || seenUrls.has(absUrl)) return;

    const anchorText = normalizeWhitespace(anchor.text());
    const contextText = normalizeWhitespace(
      $(el).is('a') ? $(el).closest('li, tr, p, .card, .row, div').text() : $(el).text(),
    );

    const genericLabel = /^(download|click here|view|pdf|read more|advertisement|sinhala|english|tamil|notice\s*\d*|(?:\()?\s*application\s*(?:\))?|bidding document|invitation for bids?|download\s+advertisement.*|tender\s+notice|technical\s+drawing|page\s+\d+\s+original)$/i;
    let title = !genericLabel.test(anchorText) && anchorText.length >= 12
      ? anchorText
      : contextText.length >= 12 && contextText.length <= 240
        ? contextText.replace(/\b(Download|Read More|Loading Viewer)\b/gi, '').trim()
        : cleanFilenameToTitle(absUrl);

    if (title.length < 10) title = cleanFilenameToTitle(absUrl);
    if (
      title.length < 10 ||
      genericLabel.test(title.trim()) ||
      title.trim().toLowerCase() === `${entry.shortLabel.toLowerCase()} notice`
    ) {
      return;
    }
    if (shouldExclude(title, absUrl)) return;
    if (kwRegex && !kwRegex.test(`${title} ${contextText.slice(0, 260)}`)) return;

    seenUrls.add(absUrl);
    title = title.slice(0, 200);

    const isPdf = /\.pdf(\?|$)/i.test(absUrl);
    const isDocx = /\.docx?(\?|$)/i.test(absUrl);
    const sourceUrl = isPdf || isDocx ? entry.listingUrl : absUrl;
    const combined = `${title}\n${contextText.slice(0, 1200)}`;
    const facts = extractFactsFromNoticeText(combined, {
      sourceUrl,
      method: 'html-text',
      verifiedAt: nowIso,
    });
    const dateMatch = contextText.match(/\b(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/i);
    const urlYearMatch = absUrl.match(/\/(202[0-7])\/(\d{2})\//);
    const publishedAt = urlYearMatch
      ? parseDateToIso(`${urlYearMatch[1]}-${urlYearMatch[2]}-01`)
      : dateMatch && !/closing|deadline|before|until|due/i.test(contextText.slice(Math.max(0, (dateMatch.index ?? 0) - 25), dateMatch.index ?? 0))
        ? parseDateToIso(dateMatch[1])
        : null;

    const attachments: TenderAttachment[] = isPdf || isDocx
      ? [
          {
            id: `${entry.id}-att-${idx}-${shortHash(absUrl)}`,
            title: title.slice(0, 90),
            url: absUrl,
            mimeType: isPdf ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            language: detectLanguages(`${anchorText} ${title}`).join(', '),
            extractedExcerpt: null,
          },
        ]
      : [];

    const noticeType = detectNoticeType(title, contextText, null);
    const procGroup = inferProcurementGroup(null, title, contextText);
    const { category } = categorizeTender(title, combined, procGroup);
    const geo = extractProjectVsOfficeLocation({
      title,
      description: contextText,
      procuringEntity: entry.name,
      sourceProvince: entry.province,
      sourceDistrict: entry.district,
    });
    const languages = detectLanguages(`${anchorText} ${title} ${contextText}`);
    const status = computeTenderStatus(facts.closingAt, `${title} ${contextText.slice(0, 200)}`, now, publishedAt);

    if (noticeType === 'contract-award') {
      awards.push({
        id: `${entry.id}-award-${shortHash(absUrl)}`,
        sourceId: shortHash(absUrl),
        sourceSystem: entry.id,
        sourceLabel: entry.shortLabel,
        sourceUrl,
        referenceNumber: facts.referenceNumber,
        title,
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
        summary: contextText.slice(0, 400) || title,
        linkedTenderId: null,
        firstSeenAt: nowIso,
        lastVerifiedAt: nowIso,
        isFixture: false,
      });
      return;
    }

    const base: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `${entry.id}-${shortHash(absUrl)}`,
      sourceId: shortHash(absUrl),
      sourceSystem: entry.id,
      sourceLabel: entry.shortLabel,
      sourceUrl,
      referenceNumber: facts.referenceNumber,
      title,
      procuringEntity: entry.name,
      description:
        contextText.length > 20
          ? contextText.slice(0, 2200)
          : `${title} — Official procurement document published by ${entry.name}.`,
      publishedAt,
      openingAt: facts.openingAt,
      closingAt: facts.closingAt,
      closingTimeExplicit: facts.closingTimeExplicit,
      closingDateEvidence: facts.closingDateEvidence,
      dateConflicts: facts.dateConflicts.length > 0 ? facts.dateConflicts : undefined,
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
      extractionMethod: isPdf ? 'pdf-text' : 'html-structured',
      extractionConfidence: facts.closingAt ? 'high' : publishedAt ? 'medium' : 'low',
      sourceCitations: [
        {
          sourceId: entry.id,
          sourceLabel: entry.shortLabel,
          sourceUrl: absUrl,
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
      ...base,
      contentHash: computeContentHash(base),
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      lastVerifiedAt: nowIso,
      isNew: false,
      isAmended: false,
      amendments: [],
      ai: null,
    });
  });

  return { tenders, awards };
}

export const htmlListAdapter: SourceAdapterFn = async (entry, ctx) => {
  let res = await safeFetch(entry.listingUrl, {
    timeoutMs: 18000,
    maxRetries: 2,
    crawlDelayMs: entry.crawlDelaySec * 1000,
    allowedHosts: ctx.allowedHosts,
    cacheEntry: ctx.httpCache[entry.id],
  });

  if (!res.ok && !res.notModified && /304/i.test(res.errorMessage || '')) {
    res = await safeFetch(entry.listingUrl, {
      timeoutMs: 18000,
      maxRetries: 1,
      crawlDelayMs: entry.crawlDelaySec * 1000,
      allowedHosts: ctx.allowedHosts,
    });
  }

  if (res.notModified) {
    return {
      tenders: [],
      planned: [],
      awards: [],
      health: {
        sourceSystem: entry.id,
        label: entry.name,
        officialUrl: entry.listingUrl,
        status: 'ok',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: ctx.nowIso,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: null,
        notes: 'HTTP 304 Not Modified — unchanged; prior records preserved.',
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
        officialUrl: entry.listingUrl,
        status: 'unreachable',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: res.errorMessage,
        notes: `HTML list source failed (${res.failureKind}); prior records preserved.`,
      },
      httpStatus: res.status || 0,
      failureKind: res.failureKind,
      diagnostic: res.errorMessage,
    };
  }

  if (res.etag || res.lastModified) {
    ctx.httpCache[entry.id] = { etag: res.etag, lastModified: res.lastModified, checkedAt: ctx.nowIso };
  }

  const { tenders, awards } = parseHtmlListPage(res.bodyText, entry, ctx.now, ctx.nowIso);
  const total = tenders.length + awards.length;

  return {
    tenders,
    planned: [],
    awards,
    health: {
      sourceSystem: entry.id,
      label: entry.name,
      officialUrl: entry.officialWebsite,
      status: total > 0 ? 'ok' : 'degraded',
      lastAttemptedAt: ctx.nowIso,
      lastSucceededAt: total > 0 ? ctx.nowIso : null,
      fetchedCount: total,
      newCount: 0,
      updatedCount: 0,
      errorMessage: total === 0 ? '0 procurement items matched selector on page' : null,
      notes: `Parsed ${tenders.length} tender(s) & ${awards.length} award(s) from public HTML listing.`,
    },
    httpStatus: res.status,
    failureKind: total > 0 ? 'none' : 'empty-result',
    diagnostic: null,
  };
};
