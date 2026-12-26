import crypto from 'node:crypto';
import { load } from 'cheerio';
import type { TenderAttachment, TenderRecord } from '../../src/types/tender.ts';
import { extractRichGeography } from '../../src/lib/sriLankaGeography.ts';
import { safeFetch } from '../lib/httpClient.ts';
import {
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  detectLanguages,
  detectNoticeType,
  extractCriticalDates,
  extractFactsFromNoticeText,
  inferProcurementGroup,
  normalizeWhitespace,
  parseDateToIso,
} from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

function shortHash(val: string): string {
  return crypto.createHash('sha1').update(val).digest('hex').slice(0, 10);
}

export function parseEmbassyTenderHtml(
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
): TenderRecord[] {
  const $ = load(html);
  const maxItems = Number(entry.connectorConfig?.maxItems ?? 40);
  const tenders: TenderRecord[] = [];
  const seen = new Set<string>();

  const pushRecord = (opts: {
    key: string;
    referenceNumber: string | null;
    title: string;
    authority: string;
    closingRaw: string;
    pubRaw: string;
    attachments: TenderAttachment[];
    sourceUrl: string;
  }) => {
    if (tenders.length >= maxItems) return;
    const cleanTitle = normalizeWhitespace(opts.title).slice(0, 210);
    if (cleanTitle.length < 10) return;
    const id = `${entry.id}-${shortHash(opts.key)}`;
    if (seen.has(id)) return;
    seen.add(id);

    const authority = normalizeWhitespace(opts.authority) || entry.name;
    const desc = `${cleanTitle} — Procuring Authority: ${authority}${opts.referenceNumber ? ` (Ref: ${opts.referenceNumber})` : ''}. Republished via ${entry.name}.`;
    const facts = extractFactsFromNoticeText(`${cleanTitle}\n${desc}\n${opts.closingRaw}`);
    const closingAt = parseDateToIso(opts.closingRaw) || facts.closingAt;
    const publishedAt = parseDateToIso(opts.pubRaw) || null;
    const criticalDates = extractCriticalDates(`${cleanTitle}\n${desc}`, closingAt, facts.openingAt);
    const geo = extractRichGeography({
      title: cleanTitle,
      description: desc,
      procuringEntity: authority,
      sourceProvince: 'National / All Island',
      sourceDistrict: null,
    });
    const noticeType = detectNoticeType(cleanTitle, desc, null);
    const procGroup = inferProcurementGroup(null, cleanTitle, desc);
    const { category } = categorizeTender(cleanTitle, desc, procGroup);
    const languages = detectLanguages(`${cleanTitle} ${desc}`);
    const status = computeTenderStatus(closingAt, `${cleanTitle} ${desc.slice(0, 180)}`, now, publishedAt);

    const base: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id,
      sourceId: shortHash(opts.key),
      sourceSystem: entry.id,
      sourceLabel: entry.shortLabel,
      sourceUrl: opts.sourceUrl,
      referenceNumber: opts.referenceNumber || facts.referenceNumber,
      title: cleanTitle,
      procuringEntity: authority,
      description: desc,
      publishedAt,
      openingAt: facts.openingAt,
      closingAt,
      procurementMethod: /ICB|international/i.test(cleanTitle)
        ? 'International Competitive Bidding'
        : noticeType === 'supplier-registration'
          ? 'Supplier Registration'
          : null,
      procurementGroup: procGroup,
      status,
      category,
      cpvCodes: [],
      location: geo.projectLocation || (geo.district ? `${geo.district}, Sri Lanka` : 'Sri Lanka'),
      district: geo.district,
      districts: geo.districts,
      locationScope: geo.locationScope,
      geoConfidence: geo.geoConfidence,
      geoEvidence: geo.geoEvidence,
      province: geo.province,
      projectLocation: geo.projectLocation,
      deliveryLocation: geo.deliveryLocation,
      submissionLocation: geo.submissionLocation,
      siteVisitLocation: geo.siteVisitLocation,
      officeLocation: geo.officeLocation,
      criticalDates,
      hasMandatorySiteVisit: criticalDates.hasMandatorySiteVisit,
      noticeType,
      languages,
      extractionMethod: 'html-structured',
      extractionConfidence: closingAt && (opts.referenceNumber || facts.referenceNumber) ? 'high' : closingAt ? 'medium' : 'low',
      sourceCitations: [
        {
          sourceId: entry.id,
          sourceLabel: entry.shortLabel,
          sourceUrl: opts.sourceUrl,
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
        organization: authority,
        email: facts.email,
        phone: facts.phone,
        address: null,
      },
      submissionRequirements: facts.submissionRequirements,
      requiredDocuments: facts.requiredDocuments,
      attachments: opts.attachments,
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
  };

  // Mode 1: Structured 5-col table (e.g. Embassy of Sri Lanka Tokyo: Tender ID | Description | Authority | Tender Notice | Dead Line)
  $('table tr').each((rowIdx, tr) => {
    const tds = $(tr).find('td');
    if (tds.length < 4) return;
    const c0 = normalizeWhitespace($(tds[0]).text());
    const c1 = normalizeWhitespace($(tds[1]).text());
    const c2 = normalizeWhitespace($(tds[2]).text());
    const c4 = tds.length >= 5 ? normalizeWhitespace($(tds[4]).text()) : normalizeWhitespace($(tds[3]).text());

    // Skip header rows
    if (/^(tender\s*id|no\.?|s\/n|ref)/i.test(c0) && /description|title/i.test(c1)) return;
    if (c1.length < 10) return;

    const attachments: TenderAttachment[] = [];
    $(tr)
      .find('a[href]')
      .each((ai, a) => {
        const raw = $(a).attr('href') || '';
        if (!raw || raw.startsWith('#') || raw.startsWith('javascript')) return;
        try {
          const abs = new URL(raw, entry.listingUrl).toString();
          if (abs.startsWith('https://')) {
            attachments.push({
              id: `${entry.id}-att-${rowIdx}-${ai}`,
              title: normalizeWhitespace($(a).text()) || 'Official Tender Notice',
              url: abs,
              mimeType: /\.pdf/i.test(abs) ? 'application/pdf' : null,
              language: 'English',
              extractedExcerpt: null,
            });
          }
        } catch {
          // ignore malformed href
        }
      });

    const ref = c0.length >= 3 && c0.length <= 60 && /[A-Z0-9]/i.test(c0) ? c0 : null;
    pushRecord({
      key: `${ref || c1.slice(0, 45)}-${c2.slice(0, 25)}-${c4}`,
      referenceNumber: ref,
      title: c1,
      authority: c2 || entry.name,
      closingRaw: c4,
      pubRaw: '',
      attachments,
      sourceUrl: entry.listingUrl,
    });
  });

  // Mode 2: Article / list / mission post cards (e.g. Doha / Canberra) if table yielded nothing
  if (tenders.length === 0) {
    $('a[href*="/posts/"], article, .entry, .post, .tender-item, main li, .content a[href]').each((idx, el) => {
      if (tenders.length >= maxItems) return;
      const anchor = $(el).is('a') ? $(el) : $(el).find('a[href]').first();
      const rawHref = anchor.attr('href') || '';
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript')) return;
      let absUrl: string;
      try {
        absUrl = new URL(rawHref, entry.listingUrl).toString();
      } catch {
        return;
      }
      if (!absUrl.startsWith('https://')) return;
      const text = normalizeWhitespace($(el).text());
      const linkText = normalizeWhitespace(anchor.text());
      const rawTitle = (linkText.length >= 16 ? linkText : text.slice(0, 200))
        .replace(/^Procurement\s*/i, '')
        .replace(/\s*Read\s+More\s*$/i, '')
        .trim();
      const mdyPrefix = rawTitle.match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s*(.*)$/);
      const title = mdyPrefix ? mdyPrefix[2].trim() : rawTitle;
      const isPostCard = rawHref.includes('/posts/');
      if (!isPostCard && !/tender|bid|rfp|rfq|eoi|procurement|expression\s+of\s+interest|icb|ncb/i.test(title)) return;
      if (/^(tender\s+notices?|procurements?|read\s+more)$/i.test(title.trim()) || title.length < 10) return;

      let pubIso = '';
      if (mdyPrefix) {
        const [mm, dd, yyyy] = mdyPrefix[1].split('/');
        pubIso = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
      } else {
        const dateMatch = text.match(/(\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/i);
        pubIso = dateMatch ? dateMatch[1] : '';
      }
      const isPdf = /\.pdf(\?|$)/i.test(absUrl);
      pushRecord({
        key: absUrl,
        referenceNumber: null,
        title,
        authority: entry.name,
        closingRaw: /closing|deadline/i.test(text) && !mdyPrefix ? pubIso : '',
        pubRaw: pubIso,
        attachments: isPdf
          ? [{ id: `${entry.id}-att-${idx}`, title: title.slice(0, 80), url: absUrl, mimeType: 'application/pdf', language: 'English', extractedExcerpt: null }]
          : [],
        sourceUrl: isPdf ? entry.listingUrl : absUrl,
      });
    });
  }

  return tenders;
}

export const embassyTableAdapter: SourceAdapterFn = async (entry, ctx) => {
  const res = await safeFetch(entry.listingUrl, {
    timeoutMs: 18000,
    maxRetries: 2,
    crawlDelayMs: Math.max(1000, entry.crawlDelaySec * 1000),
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
      diagnostic: 'HTTP 304',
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
        notes: `HTTP ${res.status} (${res.failureKind})`,
      },
      httpStatus: res.status || null,
      failureKind: res.failureKind,
      diagnostic: res.errorMessage,
    };
  }

  if (res.etag || res.lastModified) {
    ctx.httpCache[entry.id] = { etag: res.etag, lastModified: res.lastModified, checkedAt: ctx.nowIso };
  }

  const tenders = parseEmbassyTenderHtml(res.bodyText, entry, ctx.now, ctx.nowIso);
  return {
    tenders,
    planned: [],
    awards: [],
    health: {
      sourceSystem: entry.id,
      label: entry.name,
      officialUrl: entry.listingUrl,
      status: tenders.length > 0 ? 'ok' : 'degraded',
      lastAttemptedAt: ctx.nowIso,
      lastSucceededAt: tenders.length > 0 ? ctx.nowIso : null,
      fetchedCount: tenders.length,
      newCount: 0,
      updatedCount: 0,
      errorMessage: null,
      notes: `Diplomatic mission procurement mirror parsed ${tenders.length} official tender notice(s).`,
    },
    httpStatus: res.status,
    failureKind: tenders.length > 0 ? 'none' : 'empty-result',
    diagnostic: `${tenders.length} diplomatic mirror notices`,
  };
};
