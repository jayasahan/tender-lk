import { describe, expect, it } from 'vitest';
import {
  assertSafeOfficialUrl,
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  detectAmendments,
  extractFactsFromNoticeText,
  extractSriLankaDistrict,
  getNextScheduledColomboIso,
  parseDateToIso,
} from '../scripts/lib/utils.ts';
import { parsePromiseHtml } from '../scripts/connectors/promise.ts';
import { extractTreasuryNextData } from '../scripts/connectors/treasury.ts';
import type { TenderRecord } from '../src/types/tender.ts';

describe('Ingestion Utilities & Security Guards', () => {
  it('enforces SSRF allowlist and HTTPS-only URLs', () => {
    expect(() => assertSafeOfficialUrl('https://www.promise.lk/')).not.toThrow();
    expect(() => assertSafeOfficialUrl('https://www.treasury.gov.lk/procurement/procurement-notices')).not.toThrow();
    expect(() => assertSafeOfficialUrl('https://search.worldbank.org/api/v2/procnotices')).not.toThrow();
    expect(() => assertSafeOfficialUrl('http://www.promise.lk/')).toThrow(/non-HTTPS/i);
    expect(() => assertSafeOfficialUrl('https://169.254.169.254/latest/meta-data')).toThrow(/non-allowlisted/i);
    expect(() => assertSafeOfficialUrl('https://evil.example.com/tender')).toThrow(/non-allowlisted/i);
  });

  it('parses Sri Lanka Asia/Colombo dates accurately across formats', () => {
    const iso1 = parseDateToIso('Dec 15 2026, 07:28 AM');
    expect(iso1).toBe('2026-12-15T01:58:00.000Z'); // 07:28 +05:30 = 01:58Z

    const iso2 = parseDateToIso('16-Dec-2026');
    expect(iso2).toBe('2026-12-16T08:30:00.000Z'); // default 14:00 +05:30 = 08:30Z

    const iso3 = parseDateToIso('2027-01-20 10:30 AM');
    expect(iso3).toBe('2027-01-20T05:00:00.000Z');

    expect(parseDateToIso('not a date')).toBeNull();
  });

  it('computes next scheduled Asia/Colombo sync slot (08:00, 12:00, 18:00 LKT)', () => {
    // 09:00 LKT = 03:30 UTC -> next slot is 12:00 LKT = 06:30 UTC
    const morning = new Date('2026-12-26T03:30:00Z');
    expect(getNextScheduledColomboIso(morning)).toBe('2026-12-26T06:30:00.000Z');

    // 19:00 LKT = 13:30 UTC -> next slot is tomorrow 08:00 LKT = 02:30 UTC
    const night = new Date('2026-12-26T13:30:00Z');
    expect(getNextScheduledColomboIso(night)).toBe('2026-12-27T02:30:00.000Z');
  });

  it('extracts verified facts from official notice text without fabricating missing fields', () => {
    const sample = `
      Invitation for Bids (IFB No: MOF/ICB/2026/45)
      Supply of Solar Inverters for Colombo and Kandy Hospitals.
      Non-refundable fee of LKR 25,000.00. Bid Security of LKR 1,500,000.00 is required.
      Bids must be submitted on or before 25 January 2027 at 10:30 AM.
      Funded by Asian Development Bank (ADB).
      Contact: procurement@health.gov.lk or +94 11 269 4033.
    `;
    const facts = extractFactsFromNoticeText(sample);
    expect(facts.referenceNumber).toBe('MOF/ICB/2026/45');
    expect(facts.documentFee).toContain('25,000');
    expect(facts.bidSecurity).toContain('1,500,000');
    expect(facts.fundingSource).toContain('ADB');
    expect(facts.email).toBe('procurement@health.gov.lk');
    expect(facts.closingAt).toBe('2027-01-25T05:00:00.000Z');
    expect(extractSriLankaDistrict(sample)).toBe('Colombo');
    expect(categorizeTender('Supply of Solar Inverters', sample).category).toBe('Medical & Pharmaceuticals');
  });

  it('parses labeled PROMISe HTML fixture tables cleanly', () => {
    const fixtureHtml = `
      <html><body>
        <table>
          <thead>
            <tr>
              <th>Reference No</th>
              <th>Tender Title</th>
              <th>Procuring Entity</th>
              <th>Published Date</th>
              <th>Closing Date</th>
              <th>Method</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>PROM/2026/ICT/09</td>
              <td><a href="/?p=public_cont&a=view&id=99">Supply of Network Switches</a></td>
              <td>Department of Public Finance</td>
              <td>2026-12-20</td>
              <td>2027-01-15 14:00</td>
              <td>Shopping</td>
              <td>Open</td>
            </tr>
          </tbody>
        </table>
      </body></html>
    `;
    const parsed = parsePromiseHtml(fixtureHtml, 'https://www.promise.lk/', '2026-12-26T08:00:00Z');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].referenceNumber).toBe('PROM/2026/ICT/09');
    expect(parsed[0].procuringEntity).toBe('Department of Public Finance');
    expect(parsed[0].sourceUrl).toBe('https://www.promise.lk/?p=public_cont&a=view&id=99');
    expect(parsed[0].category).toBe('ICT & Digital Systems');
    expect(parsed[0].status).toBe('active');
    expect(parsed[0].estimatedValue.amount).toBeNull(); // never invented
  });

  it('extracts Treasury __NEXT_DATA__ fixture notices', () => {
    const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: {
        pageProps: {
          count: 1,
          notices: [{ id: 501, title: 'Sri Lanka CERT', subtitle: 'IFQ', description: '<p>Malware Lab</p>' }],
        },
      },
    })}</script></html>`;
    const { notices, totalCount } = extractTreasuryNextData(html);
    expect(totalCount).toBe(1);
    expect(notices[0].id).toBe(501);
  });

  it('detects deadline extensions and addendum attachments accurately', () => {
    const base: TenderRecord = {
      id: 'treasury-999',
      sourceId: '999',
      sourceSystem: 'treasury-lk',
      sourceLabel: 'Ministry of Finance Sri Lanka',
      sourceUrl: 'https://www.treasury.gov.lk/procurement/procurement-notices',
      referenceNumber: 'MOF/2026/99',
      title: 'Procurement of Servers',
      procuringEntity: 'Ministry of Finance',
      description: 'Supply of rack servers',
      publishedAt: '2026-12-20T04:00:00.000Z',
      openingAt: null,
      closingAt: '2027-01-10T08:30:00.000Z',
      procurementMethod: 'NCB',
      procurementGroup: 'Goods',
      status: 'active',
      category: 'ICT & Digital Systems',
      cpvCodes: [],
      location: 'Colombo, Sri Lanka',
      district: 'Colombo',
      fundingSource: 'GOSL',
      estimatedValue: { amount: null, currency: null, raw: null },
      bidSecurity: null,
      documentFee: null,
      eligibilityCriteria: [],
      contactInfo: { name: null, organization: 'Ministry of Finance', email: null, phone: null, address: null },
      submissionRequirements: null,
      requiredDocuments: [],
      attachments: [
        { id: 'a1', title: 'IFB.pdf', url: 'https://www.treasury.gov.lk/api/file/1', mimeType: 'application/pdf', language: 'English', extractedExcerpt: null },
      ],
      amendments: [],
      firstSeenAt: '2026-12-20T04:00:00.000Z',
      lastSeenAt: '2026-12-20T04:00:00.000Z',
      lastVerifiedAt: '2026-12-20T04:00:00.000Z',
      contentHash: 'abc',
      isNew: false,
      isAmended: false,
      isFixture: true,
      ai: null,
    };

    const updated: TenderRecord = {
      ...base,
      closingAt: '2027-01-20T08:30:00.000Z',
      attachments: [
        ...base.attachments,
        { id: 'a2', title: 'Addendum_1.pdf', url: 'https://www.treasury.gov.lk/api/file/2', mimeType: 'application/pdf', language: 'English', extractedExcerpt: null },
      ],
    };

    const diffs = detectAmendments(base, updated, '2026-12-26T08:00:00.000Z');
    expect(diffs).toHaveLength(2);
    expect(diffs.map((d) => d.field)).toContain('closingAt');
    expect(diffs.map((d) => d.field)).toContain('attachments');
    expect(computeContentHash(base)).not.toBe(computeContentHash(updated));
    expect(computeTenderStatus('2026-12-29T08:30:00.000Z', 'Open', new Date('2026-12-26T08:00:00Z'))).toBe('closing-soon');
  });
});
