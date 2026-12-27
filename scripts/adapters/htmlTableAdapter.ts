import crypto from 'node:crypto';
import { load } from 'cheerio';
import type { ContractAward, DateEvidence, TenderAttachment, TenderRecord } from '../../src/types/tender.ts';
import { extractProjectVsOfficeLocation } from '../../src/lib/sriLankaGeography.ts';
import { parseSingleDateWithTime } from '../lib/dateExtractor.ts';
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

function buildRecordFromRow(params: {
  entry: { id: string; name: string; shortLabel: string; province: string; district: string | null; listingUrl: string };
  key: string;
  title: string;
  description: string;
  referenceNumber: string | null;
  publishedAt: string | null;
  closingAt: string | null;
  closingRawText?: string | null;
  closingTimeExplicit?: boolean;
  sourceUrl: string;
  attachments: TenderAttachment[];
  now: Date;
  nowIso: string;
}): { tender?: TenderRecord; award?: ContractAward } {
  const { entry, title, description, now, nowIso } = params;
  const cleanTitle = normalizeWhitespace(title).slice(0, 210);
  const cleanDesc = normalizeWhitespace(description).slice(0, 2400) || cleanTitle;
  const combined = `${cleanTitle}\n${cleanDesc}`;
  const facts = extractFactsFromNoticeText(combined, {
    sourceUrl: params.sourceUrl,
    method: 'html-text',
    verifiedAt: nowIso,
  });
  const ref = params.referenceNumber || facts.referenceNumber;
  const hasTableClosing = Boolean(params.closingAt);
  const closingAt = params.closingAt || facts.closingAt;
  const closingTimeExplicit = hasTableClosing
    ? Boolean(params.closingTimeExplicit)
    : facts.closingTimeExplicit;
  const closingDateEvidence: DateEvidence | null = hasTableClosing
    ? {
        rawText: (params.closingRawText || params.closingAt || '').slice(0, 160),
        sourceUrl: params.sourceUrl,
        documentId: null,
        pageNumber: null,
        method: 'html-table',
        confidence: 'high',
        hasExplicitTime: Boolean(params.closingTimeExplicit),
        verifiedAt: nowIso,
      }
    : facts.closingDateEvidence;
  const publishedAt = params.publishedAt;
  const noticeType = detectNoticeType(cleanTitle, cleanDesc, null);
  const procGroup = inferProcurementGroup(null, cleanTitle, cleanDesc);
  const { category } = categorizeTender(cleanTitle, combined, procGroup);
  const geo = extractProjectVsOfficeLocation({
    title: cleanTitle,
    description: cleanDesc,
    procuringEntity: entry.name,
    sourceProvince: entry.province,
    sourceDistrict: entry.district,
  });
  const languages = detectLanguages(`${cleanTitle} ${cleanDesc}`);
  const status = computeTenderStatus(closingAt, `${cleanTitle} ${cleanDesc.slice(0, 180)}`, now, publishedAt);

  if (noticeType === 'contract-award') {
    return {
      award: {
        id: `${entry.id}-award-${shortHash(params.key)}`,
        sourceId: shortHash(params.key),
        sourceSystem: entry.id,
        sourceLabel: entry.shortLabel,
        sourceUrl: params.sourceUrl,
        referenceNumber: ref,
        title: cleanTitle,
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
        summary: cleanDesc.slice(0, 420),
        linkedTenderId: null,
        firstSeenAt: nowIso,
        lastVerifiedAt: nowIso,
        isFixture: false,
      },
    };
  }

  const base: Omit<
    TenderRecord,
    'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
  > = {
    id: `${entry.id}-${shortHash(params.key)}`,
    sourceId: shortHash(params.key),
    sourceSystem: entry.id,
    sourceLabel: entry.shortLabel,
    sourceUrl: params.sourceUrl,
    referenceNumber: ref,
    title: cleanTitle,
    procuringEntity: entry.name,
    description: cleanDesc,
    publishedAt,
    openingAt: facts.openingAt,
    closingAt,
    closingTimeExplicit,
    closingDateEvidence,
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
    extractionMethod: 'html-structured',
    extractionConfidence: closingAt && ref ? 'high' : closingAt || publishedAt ? 'medium' : 'low',
    sourceCitations: [
      {
        sourceId: entry.id,
        sourceLabel: entry.shortLabel,
        sourceUrl: params.sourceUrl,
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
    attachments: params.attachments,
    isFixture: false,
  };

  return {
    tender: {
      ...base,
      contentHash: computeContentHash(base),
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
      lastVerifiedAt: nowIso,
      isNew: false,
      isAmended: false,
      amendments: [],
      ai: null,
    },
  };
}

export function parseStructuredTableHtml(
  html: string,
  entry: {
    id: string;
    name: string;
    shortLabel: string;
    province: string;
    district: string | null;
    listingUrl: string;
    officialWebsite?: string;
  },
  mode: string,
  maxItems: number,
  now: Date,
  nowIso: string,
): { tenders: TenderRecord[]; awards: ContractAward[] } {
  const $ = load(html);
  const tenders: TenderRecord[] = [];
  const awards: ContractAward[] = [];
  const seen = new Set<string>();

  const push = (item: { tender?: TenderRecord; award?: ContractAward }) => {
    if (item.tender && !seen.has(item.tender.id)) {
      seen.add(item.tender.id);
      tenders.push(item.tender);
    }
    if (item.award && !seen.has(item.award.id)) {
      seen.add(item.award.id);
      awards.push(item.award);
    }
  };

  if (mode === 'prda-sp') {
    $('table tr').each((i, tr) => {
      if (tenders.length >= maxItems || i === 0) return;
      const tds = $(tr).find('td');
      if (tds.length < 4) return;
      const refNo = normalizeWhitespace($(tds[0]).text()) || null;
      const rawTitle = normalizeWhitespace($(tds[1]).text());
      const desc = normalizeWhitespace($(tds[2]).text());
      const closingRaw = normalizeWhitespace($(tds[3]).text());
      const href = $(tr).find('a[href]').attr('href') || '';
      const absHref = href.startsWith('http') ? href : href ? new URL(href, entry.listingUrl).toString() : '';
      const attachments: TenderAttachment[] = absHref.startsWith('https://')
        ? [{ id: `${entry.id}-att-${i}`, title: 'Official Document', url: absHref, mimeType: null, language: 'English', extractedExcerpt: null }]
        : [];
      const title = refNo && rawTitle === 'Tender Notice' && desc ? `${refNo}: ${desc.slice(0, 120)}` : `${rawTitle} — ${desc.slice(0, 90)}`;
      if (title.length < 8) return;
      const parsedClose = parseSingleDateWithTime(closingRaw);
      push(
        buildRecordFromRow({
          entry,
          key: `${refNo}-${closingRaw}-${desc.slice(0, 40)}`,
          title,
          description: desc || title,
          referenceNumber: refNo,
          publishedAt: null,
          closingAt: parsedClose?.iso ?? null,
          closingRawText: closingRaw || null,
          closingTimeExplicit: parsedClose?.hasExplicitTime ?? false,
          sourceUrl: entry.listingUrl,
          attachments,
          now,
          nowIso,
        }),
      );
    });
    return { tenders, awards };
  }

  if (mode === 'ep-post-table') {
    $('table tr').each((i, tr) => {
      if (tenders.length + awards.length >= maxItems) return;
      const tds = $(tr).find('td');
      if (tds.length < 5) return;
      const pubRaw = normalizeWhitespace($(tds[1]).text());
      const closeRaw = normalizeWhitespace($(tds[2]).text());
      const title = normalizeWhitespace($(tds[3]).text());
      const dept = normalizeWhitespace($(tds[4]).text());
      if (!title || title.length < 8) return;
      const atts: TenderAttachment[] = [];
      $(tr).find('a[href]').each((ai, a) => {
        const href = $(a).attr('href') || '';
        if (href.startsWith('https://')) {
          atts.push({
            id: `${entry.id}-att-${i}-${ai}`,
            title: normalizeWhitespace($(a).text()) || 'Official Notice',
            url: href,
            mimeType: null,
            language: normalizeWhitespace($(a).text()) || null,
            extractedExcerpt: null,
          });
        }
      });
      const parsedClose = parseSingleDateWithTime(closeRaw);
      push(
        buildRecordFromRow({
          entry: { ...entry, name: dept ? `${dept} (${entry.shortLabel})` : entry.name },
          key: `${pubRaw}-${closeRaw}-${title.slice(0, 50)}`,
          title,
          description: `${title} — Published by ${dept || entry.name} (Eastern Provincial Council).`,
          referenceNumber: null,
          publishedAt: parseDateToIso(pubRaw),
          closingAt: parsedClose?.iso ?? null,
          closingRawText: closeRaw || null,
          closingTimeExplicit: parsedClose?.hasExplicitTime ?? false,
          sourceUrl: entry.officialWebsite || entry.listingUrl,
          attachments: atts,
          now,
          nowIso,
        }),
      );
    });
    return { tenders, awards };
  }

  if (mode === 'health-nw') {
    $('table tr').each((i, tr) => {
      if (tenders.length + awards.length >= maxItems) return;
      const tds = $(tr).find('td');
      if (tds.length !== 3) return;
      const idxText = normalizeWhitespace($(tds[0]).text());
      if (!/^\d+\.?$/.test(idxText)) return;
      const title = normalizeWhitespace($(tds[1]).text());
      if (!title || title.length < 8) return;
      const atts: TenderAttachment[] = [];
      $(tds[2]).find('a[href]').each((ai, a) => {
        const raw = $(a).attr('href') || '';
        if (!raw || raw.startsWith('javascript')) return;
        try {
          const abs = new URL(raw, entry.listingUrl).toString();
          if (abs.startsWith('https://')) {
            atts.push({
              id: `${entry.id}-att-${idxText}-${ai}`,
              title: normalizeWhitespace($(a).text()) || 'Notice PDF',
              url: abs,
              mimeType: /\.pdf/i.test(abs) ? 'application/pdf' : null,
              language: normalizeWhitespace($(a).text()) || null,
              extractedExcerpt: null,
            });
          }
        } catch {
          // ignore
        }
      });
      const yearMatch = title.match(/\b(202[0-7])\b/);
      const pubApprox = yearMatch ? `${yearMatch[1]}-01-01T08:30:00.000Z` : null;
      push(
        buildRecordFromRow({
          entry,
          key: `${idxText}-${title.slice(0, 60)}`,
          title,
          description: `${title} — Published by PDHS North Western Province.`,
          referenceNumber: null,
          publishedAt: pubApprox,
          closingAt: null,
          sourceUrl: entry.listingUrl,
          attachments: atts,
          now,
          nowIso,
        }),
      );
    });
    return { tenders, awards };
  }

  if (mode === 'health-nc') {
    $('table tr').each((i, tr) => {
      if (tenders.length + awards.length >= maxItems || i === 0) return;
      const tds = $(tr).find('td');
      if (tds.length < 3) return;
      const dateRaw = normalizeWhitespace($(tds[0]).text());
      const refRaw = normalizeWhitespace($(tds[1]).text()) || null;
      const title = normalizeWhitespace($(tds[2]).text());
      if (!title || title.length < 8) return;
      const href = $(tr).find('a[href]').attr('href') || '';
      const atts: TenderAttachment[] = [];
      if (href && href !== '#') {
        try {
          const abs = new URL(href, entry.listingUrl).toString();
          if (abs.startsWith('https://')) {
            atts.push({ id: `${entry.id}-att-${i}`, title: 'Official PDF', url: abs, mimeType: 'application/pdf', language: null, extractedExcerpt: null });
          }
        } catch {
          // ignore
        }
      }
      push(
        buildRecordFromRow({
          entry,
          key: `${refRaw ?? ''}-${dateRaw}-${title.slice(0, 50)}`,
          title,
          description: `${title} (Ref: ${refRaw ?? 'N/A'}) — PDHS North Central Province.`,
          referenceNumber: refRaw,
          publishedAt: parseDateToIso(dateRaw),
          closingAt: null,
          sourceUrl: entry.listingUrl,
          attachments: atts,
          now,
          nowIso,
        }),
      );
    });
    return { tenders, awards };
  }

  if (mode === 'waterboard') {
    const candidates: { text: string; url: string; year: number }[] = [];
    $('a[href*=".pdf"], a[href*="drive.google.com"]').each((_, a) => {
      const href = $(a).attr('href') || '';
      const containerText = normalizeWhitespace($(a).closest('tr, p, li, div').text());
      const yearMatch = containerText.match(/\b(202[4-7])\b/);
      if (!yearMatch) return;
      try {
        const abs = new URL(href, entry.listingUrl).toString();
        if (!abs.startsWith('https://')) return;
        candidates.push({ text: containerText, url: abs, year: Number(yearMatch[1]) });
      } catch {
        // ignore
      }
    });
    candidates.sort((a, b) => b.year - a.year);
    for (const c of candidates) {
      if (tenders.length >= maxItems) break;
      const title = c.text.replace(/Click here.*$/i, '').replace(/Download.*$/i, '').trim().slice(0, 190);
      if (title.length < 12) continue;
      push(
        buildRecordFromRow({
          entry,
          key: c.url,
          title,
          description: c.text,
          referenceNumber: null,
          publishedAt: `${c.year}-01-01T08:30:00.000Z`,
          closingAt: null,
          sourceUrl: entry.listingUrl,
          attachments: [{ id: `${entry.id}-${shortHash(c.url)}`, title: 'Official Notice PDF', url: c.url, mimeType: 'application/pdf', language: null, extractedExcerpt: null }],
          now,
          nowIso,
        }),
      );
    }
    return { tenders, awards };
  }

  // Default generic HTML table (e.g., Ministry of Health health.gov.lk)
  $('table tr').each((i, tr) => {
    if (tenders.length + awards.length >= maxItems) return;
    const text = normalizeWhitespace($(tr).find('td').first().text() || $(tr).text());
    if (!text || text.length < 14) return;
    const href = $(tr).find('a[href*=".pdf"], a[href]').first().attr('href') || '';
    const requirePdf = true;
    if (requirePdf && !/\.pdf(\?|$)/i.test(href)) return;

    let absHref = '';
    try {
      absHref = new URL(href, entry.listingUrl).toString();
    } catch {
      return;
    }
    if (!absHref.startsWith('https://')) return;

    // Extract leading date like "14-12-2026 " and check sibling cells for closing dates
    const dm = text.match(/^(\d{1,2}[-/.]\d{1,2}[-/.]\d{4})\s+(.*)$/);
    const publishedAt = dm ? parseDateToIso(dm[1]) : null;
    const title = dm ? dm[2] : text;
    let closingAt: string | null = null;
    let closingRawText: string | null = null;
    let closingTimeExplicit = false;
    const tds = $(tr).find('td');
    if (tds.length >= 2) {
      tds.each((ti, td) => {
        if (ti === 0 || closingAt) return;
        const cellText = normalizeWhitespace($(td).text());
        if (cellText.length >= 6 && cellText.length <= 55) {
          const parsed = parseSingleDateWithTime(cellText);
          if (parsed) {
            closingAt = parsed.iso;
            closingRawText = cellText;
            closingTimeExplicit = parsed.hasExplicitTime;
          }
        }
      });
    }

    push(
      buildRecordFromRow({
        entry,
        key: absHref,
        title,
        description: `${title} — Official procurement notice published by ${entry.name}.`,
        referenceNumber: null,
        publishedAt,
        closingAt,
        closingRawText,
        closingTimeExplicit,
        sourceUrl: entry.listingUrl,
        attachments: [
          {
            id: `${entry.id}-att-${shortHash(absHref)}`,
            title: 'Official Tender Notice PDF',
            url: absHref,
            mimeType: 'application/pdf',
            language: detectLanguages(title).join(', '),
            extractedExcerpt: null,
          },
        ],
        now,
        nowIso,
      }),
    );
  });

  return { tenders, awards };
}

export const htmlTableAdapter: SourceAdapterFn = async (entry, ctx) => {
  const isPost = entry.connectorType === 'ep-post-table';
  const mode = isPost ? 'ep-post-table' : String(entry.connectorConfig?.mode ?? 'default');
  const maxItems = Number(entry.connectorConfig?.maxItems ?? 30);

  const res = await safeFetch(entry.listingUrl, {
    method: isPost ? 'POST' : 'GET',
    timeoutMs: 18000,
    maxRetries: 2,
    crawlDelayMs: entry.crawlDelaySec * 1000,
    allowedHosts: ctx.allowedHosts,
    cacheEntry: isPost ? undefined : ctx.httpCache[entry.id],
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
        notes: `HTML table source failed (${res.failureKind}); prior records preserved.`,
      },
      httpStatus: res.status || 0,
      failureKind: res.failureKind,
      diagnostic: res.errorMessage,
    };
  }

  if (!isPost && (res.etag || res.lastModified)) {
    ctx.httpCache[entry.id] = { etag: res.etag, lastModified: res.lastModified, checkedAt: ctx.nowIso };
  }

  const { tenders, awards } = parseStructuredTableHtml(res.bodyText, entry, mode, maxItems, ctx.now, ctx.nowIso);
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
      errorMessage: total === 0 ? 'No matching procurement rows found in HTML table' : null,
      notes: `Parsed ${tenders.length} tender(s) & ${awards.length} award(s) from HTML table.`,
    },
    httpStatus: res.status,
    failureKind: total > 0 ? 'none' : 'empty-result',
    diagnostic: null,
  };
};
