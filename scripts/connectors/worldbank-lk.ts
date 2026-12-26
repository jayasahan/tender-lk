import type { TenderRecord } from '../../src/types/tender.ts';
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

export const WORLDBANK_LK_API_BASE =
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

export async function fetchWorldBankSriLankaTenders(
  nowIso: string,
  options: { rows?: number } = {},
): Promise<ConnectorResult> {
  const rows = options.rows ?? 60;
  const now = new Date(nowIso);
  const endpoints = [
    `${WORLDBANK_LK_API_BASE}&rows=${rows}`,
    `${WORLDBANK_LK_API_BASE}&notice_type=Invitation%20for%20Bids&rows=30`,
    `${WORLDBANK_LK_API_BASE}&notice_type=Request%20for%20Expression%20of%20Interest&rows=20`,
  ];

  try {
    const rawMap = new Map<string, WorldBankNoticeRaw>();
    let totalUpstream = 0;

    for (const url of endpoints) {
      const res = await retryFetch(url, {
        timeoutMs: 18000,
        maxRetries: 2,
        minIntervalMs: 400,
      });
      if (!res.ok) continue;
      const payload = (await res.json()) as {
        total?: number;
        procnotices?: WorldBankNoticeRaw[];
      };
      if (payload.total && payload.total > totalUpstream) totalUpstream = payload.total;
      const list = Array.isArray(payload.procnotices) ? payload.procnotices : [];
      for (const item of list) {
        if (item && item.id) rawMap.set(item.id, item);
      }
    }

    if (rawMap.size === 0) {
      throw new Error('No Sri Lanka notices returned from World Bank API');
    }

    const items = Array.from(rawMap.values());
    const payload = { total: totalUpstream };
    const records: TenderRecord[] = [];

    for (const item of items) {
      if (!item || !item.id) continue;
      // Strict Sri Lanka provenance check
      const ctry = String(item.project_ctry_name ?? '');
      if (ctry && !ctry.toLowerCase().includes('sri lanka')) continue;

      const cleanedNoticeText = stripHtml(item.notice_text);
      const rawTitle = normalizeWhitespace(
        item.bid_description || item.project_name || `${item.notice_type || 'Procurement Notice'} (${item.id})`,
      );
      const procuringEntity = normalizeWhitespace(
        item.contact_organization || item.project_name || 'Government of Sri Lanka (World Bank Financed Project)',
      );
      const combinedText = [rawTitle, item.project_name, cleanedNoticeText].filter(Boolean).join('\n');
      const facts = extractFactsFromNoticeText(combinedText);

      const publishedAt = parseDateToIso(item.noticedate);
      const isAward = /contract\s*award/i.test(item.notice_type || '');
      const rawDeadline = item.submission_deadline_date || (!isAward ? item.submission_date : null);
      const closingAt = parseDateToIso(rawDeadline) || (!isAward ? facts.closingAt : null);

      const procGroup = inferProcurementGroup(item.procurement_group, rawTitle, cleanedNoticeText);
      const { category } = categorizeTender(rawTitle, combinedText, procGroup);
      const status = computeTenderStatus(
        closingAt,
        `${item.notice_type || ''} ${item.notice_status || ''}`,
        now,
      );

      const district = extractSriLankaDistrict(
        `${rawTitle} ${item.contact_city || ''} ${item.contact_address || ''} ${cleanedNoticeText}`,
      );

      const detailUrl = `https://projects.worldbank.org/en/projects-operations/procurement-detail/${encodeURIComponent(item.id)}`;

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
        procurementMethod:
          normalizeWhitespace(
            [item.procurement_method_name, item.notice_type].filter(Boolean).join(' — '),
          ) || null,
        procurementGroup: procGroup,
        status,
        category,
        cpvCodes: [],
        location: item.contact_city
          ? `${normalizeWhitespace(item.contact_city)}, Sri Lanka`
          : district
            ? `${district}, Sri Lanka`
            : 'Sri Lanka',
        district,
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
        sourceSystem: 'worldbank-lk',
        label: 'World Bank Official Procurement API (Sri Lanka)',
        officialUrl: 'https://projects.worldbank.org/en/projects-operations/procurement?srce=both&qterm=Sri%20Lanka',
        status: 'ok',
        lastAttemptedAt: nowIso,
        lastSucceededAt: nowIso,
        fetchedCount: records.length,
        newCount: 0,
        updatedCount: 0,
        errorMessage: null,
        notes: `Retrieved ${records.length} official Sri Lanka procurement notices from the World Bank public JSON API (${payload.total ?? records.length} historical notices indexed upstream).`,
      },
    };
  } catch (err) {
    return {
      records: [],
      health: {
        sourceSystem: 'worldbank-lk',
        label: 'World Bank Official Procurement API (Sri Lanka)',
        officialUrl: 'https://projects.worldbank.org/en/projects-operations/procurement',
        status: 'unreachable',
        lastAttemptedAt: nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: err instanceof Error ? err.message : String(err),
        notes: 'API request failed; previously stored World Bank Sri Lanka records are preserved.',
      },
    };
  }
}
