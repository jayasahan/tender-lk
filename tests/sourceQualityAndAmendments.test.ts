import { describe, expect, it } from 'vitest';
import { computeSourceQuality, classifySourceStatus } from '../scripts/lib/sourceQuality';
import { extractCriticalDates } from '../scripts/lib/utils';
import { extractGoogleDriveFileIds } from '../scripts/adapters/doaDriveOcrAdapter';
import { parseCebPrefixHtml } from '../scripts/adapters/cebBoundedAdapter';
import { parseEmbassyTenderHtml } from '../scripts/adapters/embassyTableAdapter';
import type { SourceRegistryEntry, TenderRecord } from '../src/types/tender';

const baseTender: TenderRecord = {
  id: 't1',
  sourceId: '1',
  sourceSystem: 'rda-gov-lk',
  sourceLabel: 'RDA',
  sourceUrl: 'https://rda.gov.lk/',
  referenceNumber: 'REF-123',
  title: 'Test Notice',
  procuringEntity: 'RDA',
  description: 'desc',
  publishedAt: '2026-12-20T00:00:00.000Z',
  openingAt: null,
  closingAt: '2027-01-10T00:00:00.000Z',
  procurementMethod: null,
  procurementGroup: 'Works',
  status: 'active',
  category: 'Construction & Civil Works',
  cpvCodes: [],
  location: 'Galle',
  district: 'Galle',
  geoConfidence: 'verified-district',
  fundingSource: null,
  estimatedValue: { amount: null, currency: null, raw: null },
  bidSecurity: null,
  documentFee: null,
  eligibilityCriteria: [],
  contactInfo: { name: null, organization: null, email: null, phone: null, address: null },
  submissionRequirements: null,
  requiredDocuments: [],
  attachments: [{ id: 'a1', title: 'PDF', url: 'https://rda.gov.lk/a.pdf', mimeType: 'application/pdf', language: 'English', extractedExcerpt: null }],
  amendments: [],
  firstSeenAt: '2026-12-20T00:00:00.000Z',
  lastSeenAt: '2026-12-26T00:00:00.000Z',
  lastVerifiedAt: '2026-12-26T00:00:00.000Z',
  contentHash: 'h1',
  isNew: false,
  isAmended: false,
  isFixture: false,
  ai: null,
};

describe('Tender LK v1.5 — Source Quality, Critical Dates & New Adapters', () => {
  it('scores complete sources high and classifies empty-200 vs restricted accurately', () => {
    const q = computeSourceQuality([baseTender]);
    expect(q.closingDateRate).toBe(1);
    expect(q.overallScore).toBeGreaterThanOrEqual(85);

    const entry = {
      id: 'boi-lk',
      state: 'active',
      connectorType: 'html-list',
    } as SourceRegistryEntry;
    expect(
      classifySourceStatus(entry, {
        circuitState: 'closed',
        failureKind: 'empty-result',
        httpStatus: 200,
        recordsTotal: 0,
        recordsPlanned: 0,
        recordsAwarded: 0,
        lastSucceededAt: null,
        consecutiveFailures: 0,
      }, computeSourceQuality([])),
    ).toBe('legitimate-empty');
  });

  it('extracts critical dates and leaves mandatory=null unless explicitly worded', () => {
    const dates = extractCriticalDates(
      'A pre-bid meeting will be held on 04 Jan 2027 at 10:00 AM. A mandatory site visit will be held on 05 Jan 2027 at 9:30 AM. Bids remain valid for a period of 91 days.',
      '2027-01-15T08:30:00.000Z',
    );
    expect(dates.preBidMeetingAt).toBeTruthy();
    expect(dates.siteVisitAt).toBeTruthy();
    expect(dates.hasMandatorySiteVisit).toBe(true);
    expect(dates.validityDays).toBe(91);

    const nonMandatory = extractCriticalDates(
      'A site visit will be arranged on 05 Jan 2027 at 9:30 AM.',
      '2027-01-15T08:30:00.000Z',
    );
    expect(nonMandatory.hasMandatorySiteVisit).toBeNull();
  });

  it('extracts DOA Google Drive IDs, CEB prefix PDF links, and Embassy Tokyo/Doha notices', () => {
    const driveIds = extractGoogleDriveFileIds(
      '<a href="https://drive.google.com/file/d/1eTVHlKlbftP2-vfMnZ5sgzGtgGs_gdhG/view">Adobe License Bid</a>',
    );
    expect(driveIds).toHaveLength(1);
    expect(driveIds[0].id).toBe('1eTVHlKlbftP2-vfMnZ5sgzGtgGs_gdhG');

    const ceb = parseCebPrefixHtml(
      '<div>Supply of 33kV Switchgear Panel <a href="tender_pdf/260305110336English.pdf">English PDF</a></div>',
      { id: 'ceb-lk', name: 'CEB', shortLabel: 'CEB', province: 'National / All Island', district: null, listingUrl: 'https://www.ceb.lk/tender-notice/en' },
      new Date('2026-12-26T00:00:00Z'),
      '2026-12-26T00:00:00Z',
    );
    expect(ceb).toHaveLength(1);
    expect(ceb[0].attachments[0].url).toContain('tender_pdf/260305110336English.pdf');

    const tokyo = parseEmbassyTenderHtml(
      '<table><tr><td>Tender ID</td><td>Description</td><td>Authority</td><td>Notice</td><td>Dead Line</td></tr><tr><td>CPSTL/KPR/59/2026</td><td>Procurement of Aviation Fuel Pump</td><td>CPSTL</td><td><a href="https://www.slembassyjapan.com/uploads/tenders/a.pdf">Download</a></td><td>19.01.2027</td></tr></table>',
      { id: 'emb-tokyo-lk', name: 'SL Embassy Tokyo', shortLabel: 'Tokyo', province: 'National / All Island', district: null, listingUrl: 'https://www.emb-tokyo.gov.lk/en/tender-notice' },
      new Date('2026-12-26T00:00:00Z'),
      '2026-12-26T00:00:00Z',
    );
    expect(tokyo).toHaveLength(1);
    expect(tokyo[0].referenceNumber).toBe('CPSTL/KPR/59/2026');
    expect(tokyo[0].closingAt).toContain('2027-01-19');

    const doha = parseEmbassyTenderHtml(
      '<a href="/posts/6b2b71b899c5bd05eb2c4121">Procurement12/23/2026Issuance of Clarification & Addendum - Ceylon Petroleum CorporationRead More</a>',
      { id: 'emb-doha-lk', name: 'SL Embassy Doha', shortLabel: 'Doha', province: 'National / All Island', district: null, listingUrl: 'https://www.emb-doha.gov.lk/en/tender-notices' },
      new Date('2026-12-26T00:00:00Z'),
      '2026-12-26T00:00:00Z',
    );
    expect(doha).toHaveLength(1);
    expect(doha[0].publishedAt).toContain('2026-12-23');
    expect(doha[0].title).toContain('Ceylon Petroleum Corporation');
  });
});
