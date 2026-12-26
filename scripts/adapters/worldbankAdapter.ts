import type {
  ContractAward,
  PlannedProcurement,
  TenderRecord,
} from '../../src/types/tender.ts';
import { extractProjectVsOfficeLocation } from '../../src/lib/sriLankaGeography.ts';
import { safeFetch } from '../lib/httpClient.ts';
import {
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  detectNoticeType,
  extractFactsFromNoticeText,
  inferProcurementGroup,
  normalizeWhitespace,
  parseDateToIso,
  stripHtml,
} from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

const WB_BASE =
  'https://search.worldbank.org/api/v2/procnotices?format=json&project_ctry_name=Sri%20Lanka&srt=noticedate&order=desc';

interface WorldBankNoticeRaw {
  id: string;
  notice_type?: string;
  noticedate?: string;
  notice_status?: string;
  project_id?: string;
  project_name?: string;
  project_ctry_name?: string;
  bid_reference_no?: string;
  bid_description?: string;
  procurement_group?: string;
  procurement_method_code?: string;
  procurement_method_name?: string;
  submission_date?: string;
  submission_deadline_date?: string;
  notice_text?: string;
  contact_organization?: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone_no?: string;
  contact_address?: string;
  contact_city?: string;
}

function parseAwardDetailsFromText(cleanedText: string): {
  supplier: string | null;
  supplierCountry: string | null;
  amount: number | null;
  currency: string | null;
  rawValue: string | null;
  awardDate: string | null;
} {
  const supplierMatch = cleanedText.match(
    /(?:Awarded\s+Firm|Successful\s+Bidder|Consultant|Contractor|Supplier|Name\s+of\s+Successful)\s*[:\-–]\s*([^\n;]{3,120})/i,
  );
  const countryMatch = cleanedText.match(/Country\s*[:\-–]\s*([A-Za-z\s]{3,40})/i);
  const valueMatch = cleanedText.match(
    /(?:Contract\s+Price|Signed\s+Contract\s+Price|Contract\s+Amount|Awarded\s+Amount|Total\s+Contract\s+Amount)\s*[:\-–]?\s*((?:USD|US\$|LKR|Rs\.?|EUR|JPY|GBP)\s?[\d,]+(?:\.\d{1,2})?)/i,
  );
  const dateMatch = cleanedText.match(
    /(?:Contract\s+Signature\s+Date|Award\s+Date|Date\s+of\s+Award)\s*[:\-–]?\s*([A-Za-z0-9,\s\-/]{6,25})/i,
  );

  let amount: number | null = null;
  let currency: string | null = null;
  let rawValue: string | null = null;
  if (valueMatch?.[1]) {
    rawValue = normalizeWhitespace(valueMatch[1]);
    const cMatch = rawValue.match(/^(USD|US\$|LKR|Rs\.?|EUR|JPY|GBP)/i);
    const nMatch = rawValue.match(/([\d,]+(?:\.\d{1,2})?)/);
    if (cMatch && nMatch) {
      const c = cMatch[1].toUpperCase();
      currency = c.startsWith('RS') ? 'LKR' : c === 'US$' ? 'USD' : c;
      const n = Number(nMatch[1].replace(/,/g, ''));
      if (Number.isFinite(n)) amount = n;
    }
  }

  return {
    supplier: supplierMatch?.[1] ? normalizeWhitespace(supplierMatch[1]).slice(0, 120) : null,
    supplierCountry: countryMatch?.[1] ? normalizeWhitespace(countryMatch[1]).slice(0, 40) : null,
    amount,
    currency,
    rawValue,
    awardDate: dateMatch?.[1] ? parseDateToIso(dateMatch[1].trim()) : null,
  };
}

export const worldbankNoticesAdapter: SourceAdapterFn = async (entry, ctx) => {
  const rows = Number(entry.connectorConfig?.rows ?? 80);
  const urls = [
    `${WB_BASE}&rows=${rows}`,
    `${WB_BASE}&notice_type=Invitation%20for%20Bids&rows=30`,
    `${WB_BASE}&notice_type=Request%20for%20Expression%20of%20Interest&rows=20`,
    `${WB_BASE}&notice_type=General%20Procurement%20Notice&rows=20`,
  ];

  const rawMap = new Map<string, WorldBankNoticeRaw>();
  let lastStatus: number | null = null;
  let lastError: string | null = null;
  let lastKind: 'none' | 'dns' | 'tcp-timeout' | 'tls-error' | 'http-4xx' | 'http-5xx' | 'rate-limited' = 'none';

  for (const url of urls) {
    const res = await safeFetch(url, {
      timeoutMs: 18000,
      maxRetries: 2,
      crawlDelayMs: entry.crawlDelaySec * 1000,
      allowedHosts: ctx.allowedHosts,
    });
    lastStatus = res.status || lastStatus;
    if (!res.ok) {
      lastError = res.errorMessage;
      lastKind = res.failureKind === 'none' ? 'http-5xx' : (res.failureKind as typeof lastKind);
      continue;
    }
    try {
      const payload = JSON.parse(res.bodyText) as { procnotices?: WorldBankNoticeRaw[] };
      for (const item of payload.procnotices ?? []) {
        if (item?.id) rawMap.set(item.id, item);
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  if (rawMap.size === 0) {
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
        errorMessage: lastError || 'No Sri Lanka notices returned from World Bank API',
        notes: 'API unreachable or returned empty payload; prior records preserved.',
      },
      httpStatus: lastStatus,
      failureKind: lastKind === 'none' ? 'empty-result' : lastKind,
      diagnostic: lastError,
    };
  }

  const tenders: TenderRecord[] = [];
  const planned: PlannedProcurement[] = [];

  for (const item of rawMap.values()) {
    const ctry = String(item.project_ctry_name ?? '');
    if (ctry && !ctry.toLowerCase().includes('sri lanka')) continue;

    const cleanedNoticeText = stripHtml(item.notice_text);
    const rawTitle = normalizeWhitespace(
      item.bid_description || item.project_name || `${item.notice_type || 'Procurement Notice'} (${item.id})`,
    );
    const procuringEntity = normalizeWhitespace(
      item.contact_organization || item.project_name || 'Government of Sri Lanka (World Bank Project)',
    );
    const combinedText = [rawTitle, item.project_name, cleanedNoticeText].filter(Boolean).join('\n');
    const facts = extractFactsFromNoticeText(combinedText);
    const publishedAt = parseDateToIso(item.noticedate);
    const detailUrl = `https://projects.worldbank.org/en/projects-operations/procurement-detail/${encodeURIComponent(item.id)}`;
    const procGroup = inferProcurementGroup(item.procurement_group, rawTitle, cleanedNoticeText);
    const { category } = categorizeTender(rawTitle, combinedText, procGroup);
    const geo = extractProjectVsOfficeLocation({
      title: rawTitle,
      description: `${item.contact_city || ''} ${item.contact_address || ''} ${cleanedNoticeText}`,
      procuringEntity,
      sourceProvince: 'National / All Island',
      sourceDistrict: null,
    });

    if (/general\s*procurement\s*notice/i.test(item.notice_type || '')) {
      planned.push({
        id: `wb-gpn-${item.id}`,
        sourceId: item.id,
        sourceSystem: entry.id,
        sourceLabel: 'World Bank GPN (Sri Lanka)',
        sourceUrl: detailUrl,
        procuringEntity,
        title: rawTitle.slice(0, 200),
        fiscalYear: publishedAt ? publishedAt.slice(0, 4) : null,
        planType: 'General Procurement Notice',
        category,
        province: geo.province,
        district: geo.district,
        estimatedBudget: {
          amount: facts.estimatedValueAmount,
          currency: facts.estimatedValueCurrency,
          raw: facts.estimatedValueRaw,
        },
        expectedTimeline: publishedAt ? `GPN issued ${publishedAt.slice(0, 10)}` : null,
        documentUrl: detailUrl,
        summary: cleanedNoticeText.slice(0, 500) || `General Procurement Notice for ${item.project_name || rawTitle}.`,
        linkedTenderIds: [],
        publishedAt,
        firstSeenAt: ctx.nowIso,
        lastVerifiedAt: ctx.nowIso,
        extractionMethod: 'api-json',
        isFixture: false,
      });
      continue;
    }

    const isAward = /contract\s*award/i.test(item.notice_type || '');
    const rawDeadline = item.submission_deadline_date || (!isAward ? item.submission_date : null);
    const closingAt = parseDateToIso(rawDeadline) || (!isAward ? facts.closingAt : null);
    const method =
      normalizeWhitespace([item.procurement_method_name, item.notice_type].filter(Boolean).join(' — ')) || null;
    const status = computeTenderStatus(
      closingAt,
      `${item.notice_type || ''} ${item.notice_status || ''}`,
      ctx.now,
      publishedAt,
    );

    const baseRecord: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `wb-${item.id}`,
      sourceId: item.id,
      sourceSystem: 'worldbank-lk',
      sourceLabel: 'World Bank — Sri Lanka Government Procurement',
      sourceUrl: detailUrl,
      referenceNumber: item.bid_reference_no ? normalizeWhitespace(item.bid_reference_no) : facts.referenceNumber,
      title: rawTitle.slice(0, 200),
      procuringEntity,
      description:
        cleanedNoticeText.slice(0, 3500) ||
        `${item.notice_type || 'Procurement notice'} under ${item.project_name || 'World Bank Sri Lanka project'}.`,
      publishedAt,
      openingAt: facts.openingAt,
      closingAt,
      procurementMethod: method,
      procurementGroup: procGroup,
      status,
      category,
      cpvCodes: [],
      location: item.contact_city
        ? `${normalizeWhitespace(item.contact_city)}, Sri Lanka`
        : geo.projectLocation || 'Sri Lanka',
      district: geo.district,
      province: geo.province,
      projectLocation: geo.projectLocation,
      officeLocation: geo.officeLocation,
      noticeType: detectNoticeType(rawTitle, cleanedNoticeText, method),
      languages: ['English'],
      extractionMethod: 'api-json',
      extractionConfidence: closingAt || isAward ? 'high' : 'medium',
      sourceCitations: [
        {
          sourceId: entry.id,
          sourceLabel: entry.shortLabel,
          sourceUrl: detailUrl,
          language: 'English',
          seenAt: ctx.nowIso,
        },
      ],
      fundingSource: item.project_id
        ? `World Bank (${item.project_id} — ${item.project_name || 'Sri Lanka'})`
        : 'World Bank (IBRD/IDA)',
      estimatedValue: {
        amount: facts.estimatedValueAmount,
        currency: facts.estimatedValueCurrency,
        raw: facts.estimatedValueRaw,
      },
      bidSecurity: facts.bidSecurity,
      documentFee: facts.documentFee,
      eligibilityCriteria: facts.eligibilityCriteria,
      contactInfo: {
        name: item.contact_name ? normalizeWhitespace(item.contact_name) : null,
        organization: procuringEntity,
        email: item.contact_email ? normalizeWhitespace(item.contact_email) : facts.email,
        phone: item.contact_phone_no ? normalizeWhitespace(item.contact_phone_no) : facts.phone,
        address: item.contact_address ? normalizeWhitespace(item.contact_address) : null,
      },
      submissionRequirements: facts.submissionRequirements,
      requiredDocuments: facts.requiredDocuments,
      attachments: [],
      isFixture: false,
    };

    tenders.push({
      ...baseRecord,
      contentHash: computeContentHash(baseRecord),
      firstSeenAt: ctx.nowIso,
      lastSeenAt: ctx.nowIso,
      lastVerifiedAt: ctx.nowIso,
      isNew: false,
      isAmended: false,
      amendments: [],
      ai: null,
    });
  }

  return {
    tenders,
    planned,
    awards: [],
    health: {
      sourceSystem: entry.id,
      label: entry.name,
      officialUrl: entry.officialWebsite,
      status: 'ok',
      lastAttemptedAt: ctx.nowIso,
      lastSucceededAt: ctx.nowIso,
      fetchedCount: tenders.length + planned.length,
      newCount: 0,
      updatedCount: 0,
      errorMessage: null,
      notes: `Retrieved ${tenders.length} official Sri Lanka procurement notices & ${planned.length} General Procurement Notices (Radar).`,
    },
    httpStatus: lastStatus ?? 200,
    failureKind: 'none',
    diagnostic: null,
  };
};

export const worldbankAwardsAdapter: SourceAdapterFn = async (entry, ctx) => {
  const rows = Number(entry.connectorConfig?.rows ?? 100);
  const url = `${WB_BASE}&notice_type=Contract%20Award&rows=${rows}`;
  const res = await safeFetch(url, {
    timeoutMs: 18000,
    maxRetries: 2,
    crawlDelayMs: entry.crawlDelaySec * 1000,
    allowedHosts: ctx.allowedHosts,
  });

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
        notes: 'Contract awards API request failed; prior awards preserved.',
      },
      httpStatus: res.status || 0,
      failureKind: res.failureKind,
      diagnostic: res.errorMessage,
    };
  }

  const payload = JSON.parse(res.bodyText) as { total?: number; procnotices?: WorldBankNoticeRaw[] };
  const awards: ContractAward[] = [];

  for (const item of payload.procnotices ?? []) {
    if (!item?.id) continue;
    const ctry = String(item.project_ctry_name ?? '');
    if (ctry && !ctry.toLowerCase().includes('sri lanka')) continue;

    const cleanedText = stripHtml(item.notice_text);
    const title = normalizeWhitespace(item.bid_description || item.project_name || `Contract Award ${item.id}`);
    const procuringEntity = normalizeWhitespace(
      item.contact_organization || item.project_name || 'Government of Sri Lanka (World Bank Financed)',
    );
    const details = parseAwardDetailsFromText(cleanedText);
    const procGroup = inferProcurementGroup(item.procurement_group, title, cleanedText);
    const { category } = categorizeTender(title, `${title} ${cleanedText}`, procGroup);
    const geo = extractProjectVsOfficeLocation({
      title,
      description: cleanedText,
      procuringEntity,
      sourceProvince: 'National / All Island',
      sourceDistrict: null,
    });
    const publishedAt = parseDateToIso(item.noticedate);
    const detailUrl = `https://projects.worldbank.org/en/projects-operations/procurement-detail/${encodeURIComponent(item.id)}`;

    awards.push({
      id: `wb-award-${item.id}`,
      sourceId: item.id,
      sourceSystem: entry.id,
      sourceLabel: 'World Bank Sri Lanka Contract Awards',
      sourceUrl: detailUrl,
      referenceNumber: item.bid_reference_no ? normalizeWhitespace(item.bid_reference_no) : null,
      title: title.slice(0, 220),
      procuringEntity,
      awardedSupplier: details.supplier,
      supplierCountry: details.supplierCountry,
      awardValue: {
        amount: details.amount,
        currency: details.currency,
        raw: details.rawValue,
      },
      awardDate: details.awardDate ?? publishedAt,
      publishedAt,
      procurementMethod: item.procurement_method_name ? normalizeWhitespace(item.procurement_method_name) : null,
      category,
      province: geo.province,
      district: geo.district,
      fundingSource: item.project_id
        ? `World Bank (${item.project_id} — ${item.project_name || 'Sri Lanka'})`
        : 'World Bank (IBRD/IDA)',
      summary: cleanedText.slice(0, 420) || `Published contract award under ${item.project_name || 'Sri Lanka project'}.`,
      linkedTenderId: null,
      firstSeenAt: ctx.nowIso,
      lastVerifiedAt: ctx.nowIso,
      isFixture: false,
    });
  }

  return {
    tenders: [],
    planned: [],
    awards,
    health: {
      sourceSystem: entry.id,
      label: entry.name,
      officialUrl: entry.officialWebsite,
      status: awards.length > 0 ? 'ok' : 'degraded',
      lastAttemptedAt: ctx.nowIso,
      lastSucceededAt: awards.length > 0 ? ctx.nowIso : null,
      fetchedCount: awards.length,
      newCount: 0,
      updatedCount: 0,
      errorMessage: null,
      notes: `Fetched ${awards.length} latest official World Bank Sri Lanka contract awards (${payload.total ?? awards.length} total historical upstream).`,
    },
    httpStatus: res.status,
    failureKind: 'none',
    diagnostic: null,
  };
};
