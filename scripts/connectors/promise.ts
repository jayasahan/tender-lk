import * as cheerio from 'cheerio';
import type { SourceHealth, TenderRecord } from '../../src/types/tender.ts';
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
} from '../lib/utils.ts';

export const PROMISE_PRODUCTION_URL = 'https://www.promise.lk/';
export const PROMISE_PUBLIC_ENDPOINTS = [
  'https://www.promise.lk/',
  'https://promise.lk/?p=public_cont&a=view_proc_awarded_public',
];

export interface ConnectorResult {
  records: TenderRecord[];
  health: SourceHealth;
}

/**
 * Parses public HTML tables from PROMISe (promise.lk) when reachable directly
 * or imported via authorized HTML export. Never fabricates missing fields.
 */
export function parsePromiseHtml(
  html: string,
  pageUrl: string,
  nowIso: string,
): TenderRecord[] {
  const $ = cheerio.load(html);
  const records: TenderRecord[] = [];
  const now = new Date(nowIso);

  $('table').each((_tableIdx, table) => {
    const headers: string[] = [];
    $(table)
      .find('thead th, tr:first-child th')
      .each((_i, th) => {
        headers.push(normalizeWhitespace($(th).text()).toLowerCase());
      });

    if (headers.length < 3) return;
    const looksLikeProcurementTable = headers.some((h) =>
      /(tender|procurement|bid|notice|entity|closing|deadline|reference|award)/i.test(h),
    );
    if (!looksLikeProcurementTable) return;

    const findCol = (pattern: RegExp): number => headers.findIndex((h) => pattern.test(h));
    const refIdx = findCol(/ref|no\.?|id|code/);
    const titleIdx = findCol(/title|name|description|subject|procurement/);
    const entityIdx = findCol(/entity|ministry|department|organization|authority|agency/);
    const pubIdx = findCol(/publish|issued|date/);
    const closeIdx = findCol(/clos|deadline|due|submission/);
    const methodIdx = findCol(/method|type|mode/);
    const statusIdx = findCol(/status|stage/);

    $(table)
      .find('tbody tr, tr')
      .each((rowIdx, tr) => {
        const cells = $(tr).find('td');
        if (cells.length < 3) return;
        const cellText = (idx: number): string =>
          idx >= 0 && idx < cells.length ? normalizeWhitespace($(cells[idx]).text()) : '';

        const title = cellText(titleIdx) || cellText(1) || cellText(0);
        if (!title || title.length < 4) return;
        const ref = cellText(refIdx) || null;
        const entity = cellText(entityIdx) || 'Government of Sri Lanka (PROMISe)';
        const publishedAt = parseDateToIso(cellText(pubIdx));
        const closingAt = parseDateToIso(cellText(closeIdx));
        const method = cellText(methodIdx) || null;
        const rawStatus = cellText(statusIdx) || '';

        const anchor = $(tr).find('a[href]').first().attr('href');
        let detailUrl = pageUrl;
        if (anchor && !anchor.startsWith('javascript:')) {
          try {
            detailUrl = new URL(anchor, PROMISE_PRODUCTION_URL).toString();
          } catch {
            detailUrl = pageUrl;
          }
        }

        const rowFullText = normalizeWhitespace($(tr).text());
        const facts = extractFactsFromNoticeText(rowFullText);
        const procGroup = inferProcurementGroup(method, title, rowFullText);
        const { category } = categorizeTender(title, rowFullText, procGroup);
        const status = computeTenderStatus(closingAt, `${rawStatus} ${pageUrl}`, now);

        const slugBase = (ref || `${entity}-${title}-${rowIdx}`)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 48);
        const id = `promise-${slugBase}`;

        const baseRecord: Omit<
          TenderRecord,
          'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
        > = {
          id,
          sourceId: ref || `${rowIdx}`,
          sourceSystem: 'promise-lk',
          sourceLabel: 'PROMISe Sri Lanka e-GP',
          sourceUrl: detailUrl,
          referenceNumber: ref || facts.referenceNumber,
          title,
          procuringEntity: entity,
          description: rowFullText,
          publishedAt,
          openingAt: facts.openingAt,
          closingAt: closingAt || facts.closingAt,
          procurementMethod: method,
          procurementGroup: procGroup,
          status,
          category,
          cpvCodes: [],
          location: extractSriLankaDistrict(rowFullText),
          district: extractSriLankaDistrict(rowFullText),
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
            organization: entity,
            email: facts.email,
            phone: facts.phone,
            address: null,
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
          isNew: true,
          isAmended: false,
          amendments: [],
          ai: null,
        });
      });
  });

  return records;
}

export async function fetchPromiseTenders(nowIso: string): Promise<ConnectorResult> {
  const allRecords: TenderRecord[] = [];
  const errors: string[] = [];
  let succeededPages = 0;

  for (const endpoint of PROMISE_PUBLIC_ENDPOINTS) {
    try {
      const response = await retryFetch(endpoint, {
        timeoutMs: 8000,
        maxRetries: 1,
        minIntervalMs: 500,
      });
      if (!response.ok) {
        errors.push(`${endpoint} returned HTTP ${response.status}`);
        continue;
      }
      const html = await response.text();
      if (/captcha|verify you are human|cloudflare/i.test(html) && html.length < 15000) {
        errors.push(`${endpoint} presented an anti-bot/CAPTCHA gate (respected; not bypassed)`);
        continue;
      }
      succeededPages++;
      const parsed = parsePromiseHtml(html, endpoint, nowIso);
      allRecords.push(...parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`${endpoint}: ${message}`);
    }
  }

  if (succeededPages === 0) {
    return {
      records: [],
      health: {
        sourceSystem: 'promise-lk',
        label: 'PROMISe Sri Lanka e-GP (promise.lk)',
        officialUrl: PROMISE_PRODUCTION_URL,
        status: 'unreachable',
        lastAttemptedAt: nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: `Unreachable from remote cloud runner (${errors[0] || 'TCP timeout'}). Likely Sri Lanka geo-restriction or portal downtime.`,
        notes:
          'Primary e-GP connector is configured and ready. Previously stored PROMISe records are preserved. Manual/local HTML or JSON import is supported in the PWA.',
      },
    };
  }

  return {
    records: allRecords,
    health: {
      sourceSystem: 'promise-lk',
      label: 'PROMISe Sri Lanka e-GP (promise.lk)',
      officialUrl: PROMISE_PRODUCTION_URL,
      status: errors.length > 0 ? 'degraded' : 'ok',
      lastAttemptedAt: nowIso,
      lastSucceededAt: nowIso,
      fetchedCount: allRecords.length,
      newCount: 0,
      updatedCount: 0,
      errorMessage: errors.length > 0 ? errors.join('; ') : null,
      notes: `Successfully queried ${succeededPages}/${PROMISE_PUBLIC_ENDPOINTS.length} public PROMISe endpoints.`,
    },
  };
}
