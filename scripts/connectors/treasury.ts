import { createRequire } from 'node:module';
import type {
  TenderAttachment,
  TenderRecord,
} from '../../src/types/tender.ts';
import {
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  extractFactsFromNoticeText,
  extractSriLankaDistrict,
  inferProcurementGroup,
  normalizeWhitespace,
  parseDateToIso,
  retryFetch,
  stripHtml,
} from '../lib/utils.ts';
import type { ConnectorResult } from './promise.ts';

const require = createRequire(import.meta.url);

export const TREASURY_NOTICES_URL = 'https://www.treasury.gov.lk/procurement/procurement-notices';
export const TREASURY_FILE_BASE = 'https://www.treasury.gov.lk/api/file/';

interface TreasuryAttachmentRaw {
  id: number;
  title?: string;
  link?: string;
  linkText?: string;
}

interface TreasuryNoticeRaw {
  id: number;
  title?: string;
  subtitle?: string;
  description?: string;
  status?: boolean;
  publishedOn?: string;
  createdOn?: string;
  updatedOn?: string;
  attachments?: TreasuryAttachmentRaw[];
}

export function extractTreasuryNextData(html: string): {
  notices: TreasuryNoticeRaw[];
  totalCount: number;
} {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match || !match[1]) {
    throw new Error('Could not locate __NEXT_DATA__ payload on treasury.gov.lk');
  }
  const parsed = JSON.parse(match[1]) as {
    props?: { pageProps?: { notices?: TreasuryNoticeRaw[]; count?: number } };
  };
  const notices = parsed.props?.pageProps?.notices ?? [];
  const totalCount = parsed.props?.pageProps?.count ?? notices.length;
  return { notices, totalCount };
}

function detectAttachmentLanguage(title: string): string | null {
  if (/sinhala/i.test(title)) return 'Sinhala';
  if (/tamil/i.test(title)) return 'Tamil';
  if (/english/i.test(title)) return 'English';
  return null;
}

async function extractPdfTextSafe(url: string): Promise<string | null> {
  try {
    const res = await retryFetch(url, {
      timeoutMs: 12000,
      maxRetries: 1,
      minIntervalMs: 300,
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('pdf')) return null;
    const lenHeader = Number(res.headers.get('content-length') ?? '0');
    if (lenHeader > 5 * 1024 * 1024) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) return null;
    if (buffer.subarray(0, 4).toString('ascii') !== '%PDF') return null;

    // pdf-parse v1 default export
    const pdfParse = require('pdf-parse') as (buf: Buffer, opts?: { max?: number }) => Promise<{ text?: string }>;
    const parsed = await pdfParse(buffer, { max: 4 });
    const text = normalizeWhitespace(parsed.text ?? '');
    return text.length > 20 ? text.slice(0, 6000) : null;
  } catch {
    return null;
  }
}

export async function fetchTreasuryTenders(
  nowIso: string,
  options: {
    maxPages?: number;
    maxPdfParses?: number;
    cachedAttachments?: Map<string, string | null>;
  } = {},
): Promise<ConnectorResult> {
  const maxPages = options.maxPages ?? 5;
  const maxPdfParses = options.maxPdfParses ?? 18;
  const cachedAttachments = options.cachedAttachments ?? new Map<string, string | null>();
  const now = new Date(nowIso);

  const rawById = new Map<number, TreasuryNoticeRaw>();
  const errors: string[] = [];
  let pagesFetched = 0;

  for (let page = 1; page <= maxPages; page++) {
    const url = page === 1 ? TREASURY_NOTICES_URL : `${TREASURY_NOTICES_URL}?page=${page}`;
    try {
      const res = await retryFetch(url, {
        timeoutMs: 15000,
        maxRetries: 2,
        minIntervalMs: 400,
      });
      if (!res.ok) {
        errors.push(`Page ${page} HTTP ${res.status}`);
        continue;
      }
      const html = await res.text();
      const { notices, totalCount } = extractTreasuryNextData(html);
      pagesFetched++;
      for (const n of notices) {
        if (n && typeof n.id === 'number') {
          rawById.set(n.id, n);
        }
      }
      if (notices.length === 0 || rawById.size >= totalCount) break;
    } catch (err) {
      errors.push(`Page ${page}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (pagesFetched === 0) {
    return {
      records: [],
      health: {
        sourceSystem: 'treasury-lk',
        label: 'Ministry of Finance Sri Lanka (treasury.gov.lk)',
        officialUrl: TREASURY_NOTICES_URL,
        status: 'unreachable',
        lastAttemptedAt: nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: errors.join('; '),
        notes: 'Failed to retrieve Ministry of Finance procurement notices; prior records preserved.',
      },
    };
  }

  const sortedRaw = Array.from(rawById.values()).sort((a, b) => b.id - a.id);
  let pdfParsesUsed = 0;
  const records: TenderRecord[] = [];

  for (const raw of sortedRaw) {
    const procuringEntity =
      normalizeWhitespace(raw.title || '') || 'Ministry of Finance, Sri Lanka';
    const subtitle =
      normalizeWhitespace(raw.subtitle || '') || 'Procurement Notice';
    const cleanedDesc = stripHtml(raw.description);
    const publishedAt = parseDateToIso(raw.publishedOn || raw.createdOn);
    const updatedAt = parseDateToIso(raw.updatedOn);

    const attachments: TenderAttachment[] = [];
    let pdfCombinedText = '';

    for (const att of raw.attachments ?? []) {
      if (!att.link) continue;
      const attUrl = att.link.startsWith('http') ? att.link : `${TREASURY_FILE_BASE}${att.link}`;
      const attTitle = normalizeWhitespace(att.title || att.linkText || 'Official Notice PDF');
      const language = detectAttachmentLanguage(attTitle);

      let extractedExcerpt: string | null = null;
      const cacheKey = attUrl;
      if (cachedAttachments.has(cacheKey)) {
        extractedExcerpt = cachedAttachments.get(cacheKey) ?? null;
      } else if (
        pdfParsesUsed < maxPdfParses &&
        language !== 'Sinhala' &&
        language !== 'Tamil' &&
        attachments.length === 0
      ) {
        pdfParsesUsed++;
        const fullText = await extractPdfTextSafe(attUrl);
        extractedExcerpt = fullText ? fullText.slice(0, 2200) : null;
        cachedAttachments.set(cacheKey, extractedExcerpt);
      }

      if (extractedExcerpt) {
        pdfCombinedText += `\n${extractedExcerpt}`;
      }

      attachments.push({
        id: `treasury-att-${att.id}`,
        title: attTitle,
        url: attUrl,
        mimeType: attTitle.toLowerCase().endsWith('.pdf') ? 'application/pdf' : null,
        language,
        extractedExcerpt,
      });
    }

    const fullText = [procuringEntity, subtitle, cleanedDesc, pdfCombinedText].filter(Boolean).join('\n');
    const facts = extractFactsFromNoticeText(fullText);

    // Derive a crisp, meaningful title from description first line or subtitle
    const firstDescLine = cleanedDesc
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length >= 12 && !/^(IFB|IFQ|RFP|Tender)\s*No/i.test(l));
    const tenderTitle = firstDescLine
      ? firstDescLine.slice(0, 180)
      : `${subtitle} — ${procuringEntity}`;

    // Infer procurement method
    let method: string | null = null;
    if (/\bICB\b|International Competitive Bidding/i.test(fullText)) method = 'International Competitive Bidding (ICB)';
    else if (/\bNCB\b|National Competitive Bidding/i.test(fullText)) method = 'National Competitive Bidding (NCB)';
    else if (/\bRFP\b|Request for Proposals/i.test(fullText)) method = 'Request for Proposals (RFP)';
    else if (/\bEOI\b|\bREOI\b|Expression of Interest/i.test(fullText)) method = 'Expression of Interest (EOI)';
    else if (/International Shopping|\bIFQ\b|Quotation/i.test(fullText)) method = 'Shopping / Request for Quotation';
    else if (/Contract Award/i.test(subtitle)) method = 'Contract Award Notice';
    else if (subtitle && subtitle.toLowerCase() !== 'procurement notice') method = subtitle;

    const procGroup = inferProcurementGroup(null, tenderTitle, fullText);
    const { category } = categorizeTender(tenderTitle, fullText, procGroup);
    const status = computeTenderStatus(
      facts.closingAt,
      `${subtitle} ${tenderTitle} ${cleanedDesc}`,
      now,
    );
    const district = extractSriLankaDistrict(fullText);

    const baseRecord: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `treasury-${raw.id}`,
      sourceId: String(raw.id),
      sourceSystem: 'treasury-lk',
      sourceLabel: 'Ministry of Finance Sri Lanka',
      sourceUrl: TREASURY_NOTICES_URL,
      referenceNumber: facts.referenceNumber,
      title: tenderTitle,
      procuringEntity,
      description:
        cleanedDesc ||
        (pdfCombinedText
          ? pdfCombinedText.slice(0, 900)
          : `${subtitle} published by ${procuringEntity} via the Ministry of Finance Sri Lanka.`),
      publishedAt: publishedAt || updatedAt,
      openingAt: facts.openingAt,
      closingAt: facts.closingAt,
      procurementMethod: method,
      procurementGroup: procGroup,
      status,
      category,
      cpvCodes: [],
      location: district ? `${district}, Sri Lanka` : 'Sri Lanka',
      district,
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
        organization: procuringEntity,
        email: facts.email,
        phone: facts.phone,
        address: null,
      },
      submissionRequirements: facts.submissionRequirements,
      requiredDocuments: facts.requiredDocuments,
      attachments,
      isFixture: false,
    };

    records.push({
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

  return {
    records,
    health: {
      sourceSystem: 'treasury-lk',
      label: 'Ministry of Finance Sri Lanka (treasury.gov.lk)',
      officialUrl: TREASURY_NOTICES_URL,
      status: errors.length > 0 ? 'degraded' : 'ok',
      lastAttemptedAt: nowIso,
      lastSucceededAt: nowIso,
      fetchedCount: records.length,
      newCount: 0,
      updatedCount: 0,
      errorMessage: errors.length > 0 ? errors.join('; ') : null,
      notes: `Fetched ${records.length} official notices across ${pagesFetched} page(s) (${pdfParsesUsed} PDF notice(s) parsed for deadlines & requirements).`,
    },
  };
}
