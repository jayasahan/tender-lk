import { describe, expect, it } from 'vitest';
import {
  computeTenderStatus,
  detectLanguages,
  detectNoticeType,
} from '../scripts/lib/utils';
import {
  extractProjectVsOfficeLocation,
  inferProvinceAndDistrict,
} from '../src/lib/sriLankaGeography';
import { parseStructuredTableHtml } from '../scripts/adapters/htmlTableAdapter';
import { parseHtmlListPage } from '../scripts/adapters/htmlListAdapter';
import { parseGazettePart1Sec2bText } from '../scripts/adapters/gazetteAdapter';
import { isPrivateOrUnsafeIp } from '../scripts/lib/httpClient';
import {
  shouldSkipSourceDueToCircuit,
  updateCircuitOnFailure,
  updateCircuitOnSuccess,
} from '../scripts/lib/circuitBreaker';

describe('Tender LK v1.4 — Adapters, Status Accuracy, Geography, SSRF & Circuit Breaker', () => {
  const now = new Date('2026-12-26T10:00:00.000Z');
  const nowIso = now.toISOString();

  it('never marks tenders with missing closingAt as active by default', () => {
    expect(computeTenderStatus(null, 'General procurement notice PDF', now, null)).toBe('unknown');
    expect(computeTenderStatus(null, 'Recent notice without deadline', now, '2026-12-20T00:00:00Z')).toBe('unknown');
    expect(computeTenderStatus(null, 'Historical notice', now, '2025-01-01T00:00:00Z')).toBe('closed');
    expect(computeTenderStatus(null, 'Contract awarded to ABC Ltd', now, null)).toBe('awarded');
    expect(computeTenderStatus(null, 'Tender cancelled by procurement committee', now, null)).toBe('cancelled');
    expect(computeTenderStatus('2026-12-29T10:00:00.000Z', 'Open bid', now, null)).toBe('closing-soon');
    expect(computeTenderStatus('2027-02-15T10:00:00.000Z', 'Open bid', now, null)).toBe('active');
    expect(computeTenderStatus('2026-11-01T10:00:00.000Z', 'Past bid', now, null)).toBe('closed');
  });

  it('classifies notice types and multilingual scripts accurately', () => {
    expect(detectNoticeType('Registration of Suppliers 2027', '')).toBe('supplier-registration');
    expect(detectNoticeType('Contract Award Notice — Road Rehabilitation', '')).toBe('contract-award');
    expect(detectNoticeType('Public Auction of Disused Motor Vehicles', '')).toBe('auction-disposal');
    expect(detectLanguages('Supply of Medical Equipment')).toEqual(['English']);
    expect(detectLanguages('ටෙන්ඩර් දැන්වීම Supply')).toEqual(['Sinhala', 'English']);
    expect(detectLanguages('ஒப்பந்தப்புள்ளி அறிவிப்பு')).toEqual(['Tamil']);
  });

  it('infers Sri Lankan province/district and distinguishes project location from office headquarters', () => {
    const inferred = inferProvinceAndDistrict('Rehabilitation of Galle Fort drainage network');
    expect(inferred.province).toBe('Southern');
    expect(inferred.district).toBe('Galle');

    const geo = extractProjectVsOfficeLocation({
      title: 'Construction of water supply scheme in Matara',
      description: 'Sealed bids invited for project implementation in Matara district.',
      procuringEntity: 'National Water Supply and Drainage Board, Ratmalana',
      sourceProvince: 'National / All Island',
      sourceDistrict: null,
    });
    expect(geo.district).toBe('Matara');
    expect(geo.province).toBe('Southern');
  });

  it('parses structured HTML tables (PRDA-SP & Eastern PC POST table)', () => {
    const prdaHtml = `
      <table>
        <tr><th>Ref</th><th>Title</th><th>Closing</th><th>PDF</th></tr>
        <tr>
          <td>PRDA/SP/2026/14</td>
          <td>Rehabilitation of Akuressa Bridge Approach Road</td>
          <td>2027-01-20</td>
          <td><a href="https://prda.sp.gov.lk/docs/akuressa.pdf">Download</a></td>
        </tr>
      </table>
    `;
    const prdaRes = parseStructuredTableHtml(
      prdaHtml,
      {
        id: 'prda-sp-lk',
        name: 'Provincial Road Development Authority (Southern Province)',
        shortLabel: 'PRDA SP',
        province: 'Southern',
        district: 'Galle',
        listingUrl: 'https://prda.sp.gov.lk/tenders',
      },
      'prda-sp',
      10,
      now,
      nowIso,
    );
    expect(prdaRes.tenders.length).toBe(1);
    expect(prdaRes.tenders[0].province).toBe('Southern');

    const epHtml = `
      <table>
        <tr><th>No</th><th>Published</th><th>Closing</th><th>Title</th><th>Department</th><th>Link</th></tr>
        <tr>
          <td>1</td>
          <td>2026-12-20</td>
          <td>2027-01-18</td>
          <td>Supply of Lab Equipment for Trincomalee Base Hospital</td>
          <td>Department of Health Services</td>
          <td><a href="https://www.ep.gov.lk/web_Admin/docs/ep-lab.pdf">English</a></td>
        </tr>
      </table>
    `;
    const epRes = parseStructuredTableHtml(
      epHtml,
      {
        id: 'ep-gov-lk',
        name: 'Eastern Provincial Council',
        shortLabel: 'Eastern PC',
        province: 'Eastern Province',
        district: 'Trincomalee',
        listingUrl: 'https://www.ep.gov.lk/web_Admin/tender_view_1.php',
      },
      'ep-post-table',
      10,
      now,
      nowIso,
    );
    expect(epRes.tenders.length).toBe(1);
    expect(epRes.tenders[0].sourceUrl).toBe('https://www.ep.gov.lk/web_Admin/tender_view_1.php');
    expect(epRes.tenders[0].attachments.length).toBe(1);
  });

  it('filters generic labels and non-procurement documents in parseHtmlListPage', () => {
    const html = `
      <ul>
        <li><a href="https://example.gov.lk/files/app.pdf">(Application)</a></li>
        <li><a href="https://example.gov.lk/files/n1.pdf">notice 1</a></li>
        <li><a href="https://example.gov.lk/files/annual-report-2026.pdf">Annual Report 2026</a></li>
        <li><a href="https://example.gov.lk/files/pump-tender.pdf">Invitation for Bids: Supply of Submersible Water Pumps for Anuradhapura Scheme</a></li>
      </ul>
    `;
    const res = parseHtmlListPage(
      html,
      {
        id: 'test-gov-lk',
        name: 'Test Agency',
        shortLabel: 'Test Agency',
        province: 'North Central Province',
        district: 'Anuradhapura',
        listingUrl: 'https://example.gov.lk/tenders',
      },
      now,
      nowIso,
    );
    expect(res.tenders.length).toBe(1);
    expect(res.tenders[0].title).toContain('Submersible Water Pumps');
  });

  it('extracts procurement notices from Gazette Part I Sec IIB while filtering corporate/legal notices', () => {
    const sample = [
      'My No. GA/2026/01',
      'INVITATION FOR BIDS — Sealed bids are hereby invited for the supply of diesel fuel for Galle District Secretariat.',
      'Closing date: 2027-01-25 at 10:30 AM. Tender notice published in English.',
      '',
      'My No. CA/2026/09',
      'Companies Act, No. 07 of 2007 — Amalgamation of Companies notice for XYZ Holdings Private Limited.',
      '',
      'My No. AU/2026/04',
      'PUBLIC AUCTION — Disused motor vehicles in Hambantota will be sold by public auction on 2027-01-15.',
    ].join('\n');

    const notices = parseGazettePart1Sec2bText(
      sample,
      { gazetteUrl: 'https://documents.gov.lk/sample-gazette.pdf', publishedAt: '2026-12-25', issueLabel: '2026-12-25' },
      now,
      nowIso,
    );
    expect(notices.length).toBe(2);
    expect(notices.some((n) => n.noticeType === 'auction-disposal')).toBe(true);
    expect(notices.some((n) => /Amalgamation/i.test(n.title))).toBe(false);
  });

  it('blocks private, loopback, link-local, and CGNAT IP addresses (SSRF protection)', () => {
    expect(isPrivateOrUnsafeIp('localhost')).toBe(true);
    expect(isPrivateOrUnsafeIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrUnsafeIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrUnsafeIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrUnsafeIp('172.16.1.1')).toBe(true);
    expect(isPrivateOrUnsafeIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrUnsafeIp('100.64.0.1')).toBe(true);
    expect(isPrivateOrUnsafeIp('::1')).toBe(true);
    expect(isPrivateOrUnsafeIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrUnsafeIp('203.115.24.10')).toBe(false);
  });

  it('transitions circuit breaker closed -> open -> half-open -> closed with 24h promise-lk cooldown', () => {
    const start = new Date('2026-12-26T00:00:00.000Z');
    const fail1 = updateCircuitOnFailure('promise-lk', 0, 2, start);
    expect(fail1.circuitState).toBe('closed');
    expect(fail1.consecutiveFailures).toBe(1);

    const fail2 = updateCircuitOnFailure('promise-lk', fail1.consecutiveFailures, 2, start);
    expect(fail2.circuitState).toBe('open');
    expect(Date.parse(fail2.cooldownUntil!) - start.getTime()).toBe(24 * 60 * 60 * 1000);

    const skipCheck = shouldSkipSourceDueToCircuit(fail2, new Date(start.getTime() + 60 * 60 * 1000));
    expect(skipCheck.skip).toBe(true);

    const halfOpen = shouldSkipSourceDueToCircuit(fail2, new Date(start.getTime() + 25 * 60 * 60 * 1000));
    expect(halfOpen.skip).toBe(false);
    expect(halfOpen.nextCircuitState).toBe('half-open');

    const recovered = updateCircuitOnSuccess();
    expect(recovered.circuitState).toBe('closed');
    expect(recovered.consecutiveFailures).toBe(0);
    expect(recovered.cooldownUntil).toBeNull();
  });
});
