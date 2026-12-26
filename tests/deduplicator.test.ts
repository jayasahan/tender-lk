import { describe, expect, it } from 'vitest';
import type { TenderRecord } from '../src/types/tender';
import { deduplicateAcrossSources } from '../scripts/lib/deduplicator';

function makeTender(overrides: Partial<TenderRecord>): TenderRecord {
  const now = '2026-12-26T10:00:00.000Z';
  return {
    id: 'test-1',
    sourceId: '1',
    sourceSystem: 'treasury-lk',
    sourceLabel: 'Ministry of Finance',
    sourceUrl: 'https://www.treasury.gov.lk/notice/100',
    referenceNumber: null,
    title: 'Construction of New Pediatric Ward at Teaching Hospital Karapitiya',
    procuringEntity: 'Ministry of Health',
    description: 'Procurement notice for civil works.',
    publishedAt: '2026-12-20T00:00:00.000Z',
    openingAt: null,
    closingAt: '2027-01-20T10:00:00.000Z',
    procurementMethod: 'NCB',
    procurementGroup: 'Works',
    status: 'active',
    category: 'Construction & Civil Works',
    cpvCodes: [],
    location: 'Galle, Sri Lanka',
    district: 'Galle',
    province: 'Southern Province',
    fundingSource: null,
    estimatedValue: { amount: null, currency: 'LKR', raw: null },
    bidSecurity: null,
    documentFee: null,
    eligibilityCriteria: [],
    contactInfo: { name: null, organization: 'Ministry of Health', email: null, phone: null, address: null },
    submissionRequirements: null,
    requiredDocuments: [],
    attachments: [],
    amendments: [],
    firstSeenAt: now,
    lastSeenAt: now,
    lastVerifiedAt: now,
    contentHash: 'abc',
    isNew: false,
    isAmended: false,
    isFixture: false,
    ai: null,
    ...overrides,
  };
}

describe('Tender LK v1.4 — Cross-Source Deduplication Engine', () => {
  it('merges exact matching reference numbers across sources and preserves both citations', () => {
    const a = makeTender({
      id: 'treasury-1',
      sourceSystem: 'treasury-lk',
      referenceNumber: 'MOH/NCB/2026/45',
      sourceUrl: 'https://www.treasury.gov.lk/notice/45',
      bidSecurity: 'LKR 500,000',
    });
    const b = makeTender({
      id: 'health-1',
      sourceSystem: 'health-gov-lk',
      sourceLabel: 'Ministry of Health',
      referenceNumber: 'moh/ncb/2026/45',
      sourceUrl: 'https://www.health.gov.lk/tenders/45',
      documentFee: 'LKR 5,000',
      attachments: [{ id: 'att-1', title: 'Bid Doc', url: 'https://www.health.gov.lk/doc.pdf', mimeType: 'application/pdf', language: 'English', extractedExcerpt: null }],
    });

    const { deduplicated, stats } = deduplicateAcrossSources([a, b]);
    expect(deduplicated.length).toBe(1);
    expect(stats.exactMergedCount).toBe(1);
    expect(deduplicated[0].sourceCitations?.length).toBe(2);
    expect(deduplicated[0].documentFee).toBe('LKR 5,000');
    expect(deduplicated[0].attachments.length).toBe(1);
  });

  it('fuzzy-merges high-confidence duplicates and records fieldConflicts on deadline disagreement', () => {
    const a = makeTender({
      id: 'treasury-2',
      sourceSystem: 'treasury-lk',
      sourceUrl: 'https://www.treasury.gov.lk/notice/202',
      title: 'Supply and Delivery of Cardiac Monitoring Units to Karapitiya Hospital',
      closingAt: '2027-01-20T10:00:00.000Z',
    });
    const b = makeTender({
      id: 'health-2',
      sourceSystem: 'health-gov-lk',
      sourceUrl: 'https://www.health.gov.lk/notice/202',
      title: 'Supply Delivery Cardiac Monitoring Units Karapitiya Teaching Hospital',
      closingAt: '2027-01-22T10:00:00.000Z',
    });

    const { deduplicated, stats } = deduplicateAcrossSources([a, b]);
    expect(deduplicated.length).toBe(1);
    expect(stats.fuzzyMergedCount).toBe(1);
    expect(stats.conflictsDetected).toBe(1);
    expect(deduplicated[0].fieldConflicts?.[0].field).toBe('closingAt');
  });

  it('flags uncertain borderline duplicates (0.52-0.71) without destructively merging them', () => {
    const a = makeTender({
      id: 'treasury-3',
      sourceSystem: 'treasury-lk',
      sourceUrl: 'https://www.treasury.gov.lk/notice/303',
      title: 'Solar Rooftop Photovoltaic Power System Hospital Installation Matara',
      procuringEntity: 'Southern Provincial Council',
      closingAt: '2027-02-01T10:00:00.000Z',
    });
    const b = makeTender({
      id: 'sp-3',
      sourceSystem: 'prda-sp-lk',
      sourceUrl: 'https://prda.sp.gov.lk/notice/304',
      title: 'Solar Rooftop Photovoltaic Power System Hospital Maintenance Galle',
      procuringEntity: 'Southern Provincial Council',
      closingAt: '2027-03-01T10:00:00.000Z',
    });

    const { deduplicated, stats } = deduplicateAcrossSources([a, b]);
    expect(deduplicated.length).toBe(2);
    expect(stats.uncertainFlagsCount).toBe(1);
    expect(deduplicated[0].potentialDuplicateIds).toContain(deduplicated[1].id);
  });
});
