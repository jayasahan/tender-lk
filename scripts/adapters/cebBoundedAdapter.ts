import crypto from 'node:crypto';
import { load } from 'cheerio';
import type { TenderAttachment, TenderRecord } from '../../src/types/tender.ts';
import { extractRichGeography } from '../../src/lib/sriLankaGeography.ts';
import { assertSafeHttpsUrl, classifyFetchError, USER_AGENT_V14 } from '../lib/httpClient.ts';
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

/**
 * Fetches only the initial <= maxBytes prefix of CEB's tender-notice HTML page
 * to avoid buffering the huge inline base64 images (~32 MB) in the page tail.
 */
async function fetchStreamPrefix(
  url: string,
  maxBytes: number,
  timeoutMs: number,
): Promise<{ status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT_V14,
        Accept: 'text/html,*/*;q=0.8',
      },
      redirect: 'follow',
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      return { status: res.status, text: '' };
    }
    if (!res.body) {
      const text = (await res.text()).slice(0, maxBytes);
      return { status: res.status, text };
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (total < maxBytes) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        const remaining = maxBytes - total;
        const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
        chunks.push(slice);
        total += slice.byteLength;
        if (total >= maxBytes) {
          await reader.cancel().catch(() => undefined);
          break;
        }
      }
    } finally {
      reader.releaseLock();
    }
    return { status: res.status, text: Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8') };
  } finally {
    clearTimeout(timer);
  }
}

export function parseCebPrefixHtml(
  htmlPrefix: string,
  entry: { id: string; name: string; shortLabel: string; province: string; district: string | null; listingUrl: string },
  now: Date,
  nowIso: string,
  maxItems: number = 25,
): TenderRecord[] {
  const $ = load(htmlPrefix);
  const tenders: TenderRecord[] = [];
  const seen = new Set<string>();

  $('a[href*="tender_pdf"], a[href$=".pdf"], a[href$=".PDF"]').each((idx, a) => {
    if (tenders.length >= maxItems) return;
    const rawHref = $(a).attr('href') || '';
    if (!rawHref || rawHref.startsWith('data:')) return;
    let absUrl: string;
    try {
      absUrl = new URL(rawHref, entry.listingUrl).toString();
    } catch {
      return;
    }
    if (!absUrl.startsWith('https://') || seen.has(absUrl)) return;
    // Skip duplicate language/non-tender links
    if (!/tender|bid|rfq|rfp|procure/i.test(absUrl)) return;

    const row = $(a).closest('tr, li, .card, .tender-item, div');
    const rowText = normalizeWhitespace(row.text()).slice(0, 1000);
    const anchorText = normalizeWhitespace($(a).text());
    let title = rowText;
    if (title.length > 210) {
      title = anchorText.length >= 16 && !/^(download|view|pdf|english|sinhala|tamil|click here)$/i.test(anchorText)
        ? anchorText
        : rowText.slice(0, 200);
    }
    title = title.replace(/\b(Download|View PDF|Click here|English|Sinhala|Tamil)\b/gi, '').trim();
    if (title.length < 12) return;

    seen.add(absUrl);
    const facts = extractFactsFromNoticeText(`${title}\n${rowText}`);
    // Derive timestamp hint from CEB PDF filenames like 260305110336English.pdf (YYMMDD...)
    let publishedAt: string | null = null;
    const fnMatch = absUrl.match(/\/(2[4-7])(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{6}/);
    if (fnMatch) {
      publishedAt = parseDateToIso(`20${fnMatch[1]}-${fnMatch[2]}-${fnMatch[3]}`);
    }

    const criticalDates = extractCriticalDates(`${title}\n${rowText}`, facts.closingAt, facts.openingAt);
    const geo = extractRichGeography({
      title,
      description: rowText,
      procuringEntity: entry.name,
      sourceProvince: entry.province,
      sourceDistrict: entry.district,
    });
    const noticeType = detectNoticeType(title, rowText, null);
    const procGroup = inferProcurementGroup(null, title, rowText);
    const { category } = categorizeTender(title, `${title} ${rowText}`, procGroup);
    const languages = detectLanguages(`${title} ${rowText}`);
    const status = computeTenderStatus(facts.closingAt, `${title} ${rowText.slice(0, 180)}`, now, publishedAt);

    const attachment: TenderAttachment = {
      id: `${entry.id}-att-${idx}-${shortHash(absUrl)}`,
      title: anchorText && anchorText.length >= 4 ? anchorText.slice(0, 90) : 'CEB Tender Notice PDF',
      url: absUrl,
      mimeType: 'application/pdf',
      language: /sinhala/i.test(absUrl) ? 'Sinhala' : /tamil/i.test(absUrl) ? 'Tamil' : 'English',
      extractedExcerpt: null,
    };

    const base: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `${entry.id}-${shortHash(absUrl)}`,
      sourceId: shortHash(absUrl),
      sourceSystem: entry.id,
      sourceLabel: entry.shortLabel,
      sourceUrl: entry.listingUrl,
      referenceNumber: facts.referenceNumber,
      title: title.slice(0, 200),
      procuringEntity: entry.name,
      description: rowText || title,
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
      attachments: [attachment],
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

  return tenders;
}

export const cebBoundedAdapter: SourceAdapterFn = async (entry, ctx) => {
  try {
    assertSafeHttpsUrl(entry.listingUrl, ctx.allowedHosts);
    const maxBytes = Number(entry.connectorConfig?.maxPrefixBytes ?? 280_000);
    const maxItems = Number(entry.connectorConfig?.maxItems ?? 25);
    const { status, text } = await fetchStreamPrefix(entry.listingUrl, maxBytes, 20000);
    if (status < 200 || status >= 300 || !text) {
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
          errorMessage: `HTTP ${status} from CEB bounded stream`,
          notes: 'Bounded stream respects Crawl-delay: 30 and caps payload to avoid 32 MB inline base64 tail.',
        },
        httpStatus: status || null,
        failureKind: status >= 400 ? 'http-4xx' : 'tcp-timeout',
        diagnostic: `HTTP ${status}`,
      };
    }

    const tenders = parseCebPrefixHtml(text, entry, ctx.now, ctx.nowIso, maxItems);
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
        notes: `Bounded stream read ${text.length} bytes (respecting Crawl-delay: ${entry.crawlDelaySec}s) and extracted ${tenders.length} tender PDF notice(s).`,
      },
      httpStatus: status,
      failureKind: tenders.length > 0 ? 'none' : 'empty-result',
      diagnostic: `Prefix ${text.length}B -> ${tenders.length} tenders`,
    };
  } catch (err) {
    const cls = classifyFetchError(err);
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
        errorMessage: cls.message,
        notes: 'CEB bounded stream error.',
      },
      httpStatus: 0,
      failureKind: cls.kind,
      diagnostic: cls.message,
    };
  }
};
