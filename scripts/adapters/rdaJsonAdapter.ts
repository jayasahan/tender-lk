import type { TenderAttachment, TenderRecord } from '../../src/types/tender.ts';
import { extractRichGeography } from '../../src/lib/sriLankaGeography.ts';
import { safeFetch } from '../lib/httpClient.ts';
import {
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  detectNoticeType,
  extractCriticalDates,
  inferProcurementGroup,
  normalizeWhitespace,
  parseDateToIso,
} from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

interface RdaBidRow {
  id?: string | number;
  procurement_name?: string;
  procurement_no?: string;
  pt_id?: string | null;
  closing_date?: string | null;
  name?: string | null;
  publishing_from_date?: string | null;
  publishing_to_date?: string | null;
  extend_submision_date?: string | null;
  extended_date?: string | null;
  en_doc_status?: number | string;
  sin_doc_status?: number | string;
  tam_doc_status?: number | string;
  en_doc_path?: string | null;
  sin_doc_path?: string | null;
  tam_doc_path?: string | null;
}

export const rdaJsonAdapter: SourceAdapterFn = async (entry, ctx) => {
  const apiUrl =
    typeof entry.connectorConfig?.apiUrl === 'string'
      ? entry.connectorConfig.apiUrl
      : 'https://rda.gov.lk/index.php?option=com_inquiries&task=biddetail.getbiddetails';

  const res = await safeFetch(apiUrl, {
    timeoutMs: 18000,
    maxRetries: 2,
    crawlDelayMs: Math.max(1000, entry.crawlDelaySec * 1000),
    allowedHosts: ctx.allowedHosts,
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json,text/javascript,*/*;q=0.8',
    },
  });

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

  let rows: RdaBidRow[];
  try {
    const parsed = JSON.parse(res.bodyText);
    rows = Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return {
      tenders: [],
      planned: [],
      awards: [],
      health: {
        sourceSystem: entry.id,
        label: entry.name,
        officialUrl: entry.listingUrl,
        status: 'degraded',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: err instanceof Error ? err.message : 'Invalid JSON from RDA endpoint',
        notes: 'Expected JSON array from official RDA biddetail endpoint.',
      },
      httpStatus: res.status,
      failureKind: 'parse-error',
      diagnostic: 'JSON parse error',
    };
  }

  const maxItems = Number(entry.connectorConfig?.maxItems ?? 60);
  const tenders: TenderRecord[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    if (tenders.length >= maxItems) break;
    const rawId = String(row.id ?? '').trim();
    const title = normalizeWhitespace(row.procurement_name || '');
    if (!rawId || title.length < 8 || seen.has(rawId)) continue;
    seen.add(rawId);

    const refNo = normalizeWhitespace(row.procurement_no || '') || null;
    const pubRaw = row.publishing_from_date && row.publishing_from_date !== '0000-00-00' ? row.publishing_from_date : null;
    const extRaw =
      row.extended_date && row.extended_date !== '0000-00-00'
        ? row.extended_date
        : row.extend_submision_date && row.extend_submision_date !== '0000-00-00'
          ? row.extend_submision_date
          : null;
    const closeRaw =
      extRaw || (row.closing_date && row.closing_date !== '0000-00-00' ? row.closing_date : null);

    const publishedAt = parseDateToIso(pubRaw);
    const closingAt = parseDateToIso(closeRaw);
    const languages: ('English' | 'Sinhala' | 'Tamil')[] = [];
    if (Number(row.en_doc_status) === 1) languages.push('English');
    if (Number(row.sin_doc_status) === 1) languages.push('Sinhala');
    if (Number(row.tam_doc_status) === 1) languages.push('Tamil');
    if (languages.length === 0) languages.push('English');

    const desc = [
      title,
      refNo ? `Procurement No: ${refNo}.` : null,
      row.name ? `Category/Unit: ${row.name}.` : null,
      extRaw ? `Extended Closing Date: ${extRaw} (original closing: ${row.closing_date || 'unknown'}).` : null,
      `Languages published: ${languages.join(', ')}.`,
      'Official notice and bidding documents available on the Road Development Authority procurement portal.',
    ]
      .filter(Boolean)
      .join(' ');

    const geo = extractRichGeography({
      title,
      description: desc,
      procuringEntity: entry.name,
      sourceProvince: 'National / All Island',
      sourceDistrict: null,
    });
    const criticalDates = extractCriticalDates(desc, closingAt, null, publishedAt);
    const noticeType = detectNoticeType(title, desc, row.name ?? null);
    const procGroup = inferProcurementGroup(null, title, desc);
    const { category } = categorizeTender(title, desc, procGroup);
    const status = computeTenderStatus(closingAt, `${title} ${desc.slice(0, 180)}`, ctx.now, publishedAt);

    const attachments: TenderAttachment[] = [];
    for (const [flag, docPath, label, lang] of [
      [row.en_doc_status, row.en_doc_path, 'RDA Notice (English)', 'English'],
      [row.sin_doc_status, row.sin_doc_path, 'RDA Notice (Sinhala)', 'Sinhala'],
      [row.tam_doc_status, row.tam_doc_path, 'RDA Notice (Tamil)', 'Tamil'],
    ] as const) {
      if (Number(flag) === 1 && docPath && typeof docPath === 'string') {
        try {
          const abs = new URL(docPath, 'https://rda.gov.lk/').toString();
          if (abs.startsWith('https://')) {
            attachments.push({
              id: `${entry.id}-att-${rawId}-${lang.toLowerCase()}`,
              title: label,
              url: abs,
              mimeType: /\.pdf/i.test(abs) ? 'application/pdf' : null,
              language: lang,
              extractedExcerpt: null,
            });
          }
        } catch {
          // ignore invalid URL
        }
      }
    }

    const base: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `${entry.id}-${rawId}`,
      sourceId: rawId,
      sourceSystem: entry.id,
      sourceLabel: entry.shortLabel,
      sourceUrl: entry.listingUrl,
      referenceNumber: refNo,
      title: title.slice(0, 210),
      procuringEntity: entry.name,
      description: desc.slice(0, 2400),
      publishedAt,
      openingAt: null,
      closingAt,
      procurementMethod: row.name || (noticeType === 'supplier-registration' ? 'Supplier Registration' : null),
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
      extractionMethod: 'api-json',
      extractionConfidence: closingAt && refNo ? 'high' : 'medium',
      sourceCitations: [
        {
          sourceId: entry.id,
          sourceLabel: entry.shortLabel,
          sourceUrl: entry.listingUrl,
          language: languages.join(', '),
          seenAt: ctx.nowIso,
        },
      ],
      fundingSource: /ICDP|World Bank/i.test(title) ? 'World Bank (ICDP)' : /ADB/i.test(title) ? 'Asian Development Bank (ADB)' : null,
      estimatedValue: { amount: null, currency: null, raw: null },
      bidSecurity: null,
      documentFee: null,
      eligibilityCriteria: [],
      contactInfo: { name: null, organization: entry.name, email: null, phone: null, address: null },
      submissionRequirements: null,
      requiredDocuments: [],
      attachments,
      isFixture: false,
    };

    tenders.push({
      ...base,
      contentHash: computeContentHash(base),
      firstSeenAt: ctx.nowIso,
      lastSeenAt: ctx.nowIso,
      lastVerifiedAt: ctx.nowIso,
      isNew: false,
      isAmended: Boolean(extRaw),
      amendments: [],
      ai: null,
    });
  }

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
      notes: `Official RDA public JSON API returned ${rows.length} record(s); normalized ${tenders.length}.`,
    },
    httpStatus: res.status,
    failureKind: tenders.length > 0 ? 'none' : 'empty-result',
    diagnostic: `${rows.length} RDA JSON bids`,
  };
};
