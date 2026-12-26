import crypto from 'node:crypto';
import type { TenderRecord } from '../../src/types/tender.ts';
import { extractProjectVsOfficeLocation } from '../../src/lib/sriLankaGeography.ts';
import { extractDocumentTextFromBuffer } from '../lib/documentIntelligence.ts';
import {
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  detectLanguages,
  detectNoticeType,
  extractFactsFromNoticeText,
  inferProcurementGroup,
  normalizeWhitespace,
} from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

function shortHash(s: string): string {
  return crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
}

const NON_PROCUREMENT_LEGAL_REGEX =
  /\b(amalgamation\s+of\s+companies|companies\s+act,\s*no\.?\s*0?7|lost\s+(?:deed|certificate|policy)|winding\s+up|change\s+of\s+name|marriage\s+registrar|vacancies\s+in\s+public|open\s+competitive\s+examination|unclaimed\s*&\s*confiscated\s+in\s+the\s+cases)\b/i;

const PROCUREMENT_GAZETTE_REGEX =
  /\b(tenders?\s+(?:are\s+hereby\s+invited|notice)|invitation\s+for\s+bids?|sealed\s+bids?|public\s+auction|disused\s+motor\s+vehicles|sale\s+of\s+toddy\s+tavern\s+rents|registration\s+of\s+suppliers?|calling\s+(?:for\s+)?quotations?|procurement\s+of|ටෙන්ඩර්|මිල\s*ගණන්|ලංසු|விற்பனை|ஒப்பந்தப்புள்ளி|ஏல)\b/i;

/**
 * Splits Sri Lanka Government Gazette Part I Section (IIB) extracted text into
 * individual procurement/auction notices while filtering out unrelated corporate/legal ads.
 */
export function parseGazettePart1Sec2bText(
  rawText: string,
  meta: { gazetteUrl: string; publishedAt: string | null; issueLabel?: string },
  now: Date,
  nowIso: string,
): TenderRecord[] {
  if (!rawText || rawText.length < 40) return [];

  const blocks = rawText
    .split(/(?=(?:^|\n)\s*(?:My\s*No\.|TENDER\s+NOTICE|INVITATION\s+(?:FOR|TO)\s+BIDS?|SALE\s+OF\s+TOLL|PUBLIC\s+AUCTION|NOTICE\s+OF\s+AUCTION|REGISTRATION\s+OF\s+SUPPLIERS?))/i)
    .map((b) => normalizeWhitespace(b))
    .filter((b) => b.length >= 60);

  const records: TenderRecord[] = [];
  const seenKeys = new Set<string>();

  for (const block of blocks) {
    if (NON_PROCUREMENT_LEGAL_REGEX.test(block) && !/\b(tender|bid|auction.*vehicle)\b/i.test(block)) {
      continue;
    }
    if (!PROCUREMENT_GAZETTE_REGEX.test(block)) continue;

    const dedupKey = shortHash(block.slice(0, 180).toLowerCase());
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const facts = extractFactsFromNoticeText(block);
    const title = block.slice(0, 160).replace(/\s+\S*$/, '').trim() || 'Government Gazette Notice';
    const noticeType = detectNoticeType(title, block, null);
    const procGroup = inferProcurementGroup(null, title, block);
    const { category } = categorizeTender(title, block, procGroup);
    const geo = extractProjectVsOfficeLocation({
      title,
      description: block,
      procuringEntity: 'Sri Lanka Government Gazette (Part I Sec IIB)',
      sourceProvince: 'National / All Island',
      sourceDistrict: null,
    });
    const languages = detectLanguages(block);
    const status = computeTenderStatus(facts.closingAt, `${title} ${block.slice(0, 200)}`, now, meta.publishedAt);

    const base: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `gazette-${dedupKey}`,
      sourceId: dedupKey,
      sourceSystem: 'gazette-lk',
      sourceLabel: `Gov Gazette${meta.issueLabel ? ` (${meta.issueLabel})` : ''}`,
      sourceUrl: meta.gazetteUrl,
      referenceNumber: facts.referenceNumber,
      title,
      procuringEntity: geo.district
        ? `Public Institution — ${geo.district} (Gazette Part I Sec IIB)`
        : 'Department of Government Printing (Gazette Part I Sec IIB)',
      description: block.slice(0, 2400),
      publishedAt: meta.publishedAt,
      openingAt: facts.openingAt,
      closingAt: facts.closingAt,
      procurementMethod: noticeType === 'auction-disposal' ? 'Public Auction' : null,
      procurementGroup: procGroup,
      status,
      category,
      cpvCodes: [],
      location: geo.projectLocation || 'Sri Lanka',
      district: geo.district,
      province: geo.province,
      projectLocation: geo.projectLocation,
      officeLocation: geo.officeLocation,
      noticeType,
      languages,
      extractionMethod: 'pdf-text',
      extractionConfidence: facts.closingAt ? 'medium' : 'low',
      sourceCitations: [
        {
          sourceId: 'gazette-lk',
          sourceLabel: 'Sri Lanka Government Gazette',
          sourceUrl: meta.gazetteUrl,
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
        organization: 'Department of Government Printing',
        email: facts.email,
        phone: facts.phone,
        address: null,
      },
      submissionRequirements: facts.submissionRequirements,
      requiredDocuments: facts.requiredDocuments,
      attachments: [
        {
          id: `gazette-pdf-${dedupKey}`,
          title: `Government Gazette Part I Sec IIB${meta.issueLabel ? ` ${meta.issueLabel}` : ''}`,
          url: meta.gazetteUrl,
          mimeType: 'application/pdf',
          language: languages.join(', '),
          extractedExcerpt: block.slice(0, 600),
        },
      ],
      isFixture: false,
    };

    records.push({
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
  }

  return records;
}

export async function parseGazettePdfBuffer(
  buffer: Buffer,
  gazetteUrl: string,
  publishedAt: string | null,
  enableOcr: boolean,
  now: Date,
  nowIso: string,
): Promise<{ records: TenderRecord[]; ocrUsed: boolean }> {
  const extracted = await extractDocumentTextFromBuffer(buffer, {
    maxPages: 12,
    enableOcr,
    maxOcrPages: 4,
  });
  const records = parseGazettePart1Sec2bText(
    extracted.text,
    { gazetteUrl, publishedAt },
    now,
    nowIso,
  ).map((r) => ({
    ...r,
    extractionMethod: extracted.method,
    ocrUsed: extracted.ocrUsed,
  }));
  return { records, ocrUsed: extracted.ocrUsed };
}

export const gazetteAdapter: SourceAdapterFn = async (entry, ctx) => {
  return {
    tenders: [],
    planned: [],
    awards: [],
    health: {
      sourceSystem: entry.id,
      label: entry.name,
      officialUrl: entry.officialWebsite,
      status: 'skipped',
      lastAttemptedAt: ctx.nowIso,
      lastSucceededAt: null,
      fetchedCount: 0,
      newCount: 0,
      updatedCount: 0,
      errorMessage: 'documents.gov.lk public listing index currently serves Next.js /auth shell without unauthenticated directory API.',
      notes: 'Multilingual Part I Sec IIB PDF parser is built & tested; use Manual Import for Gazette PDFs until public index URL is exposed.',
    },
    httpStatus: null,
    failureKind: 'empty-result',
    diagnostic: 'Manual PDF import ready; public index endpoint not unauthenticated.',
  };
};
