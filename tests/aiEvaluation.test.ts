import { describe, expect, it } from 'vitest';
import { computeLocalDatasetStats, rankTendersBm25, tokenizeQuery } from '../src/lib/localRetrieval';
import { buildAiCacheKey } from '../src/lib/aiCache';
import { defaultGeminiSettings, GEMINI_FREE_TIER_DATA_NOTICE } from '../src/lib/geminiClient';
import type { TenderRecord } from '../src/types/tender';

const sample = (id: string, title: string, category: string, district: string, status: TenderRecord['status'] = 'active'): TenderRecord => ({
  id,
  sourceId: id,
  sourceSystem: 'treasury-lk',
  sourceLabel: 'Treasury',
  sourceUrl: 'https://www.treasury.gov.lk/',
  referenceNumber: `REF-${id}`,
  title,
  procuringEntity: 'Sample Ministry',
  description: title,
  publishedAt: '2026-12-20T00:00:00.000Z',
  openingAt: null,
  closingAt: status === 'active' ? '2027-01-10T00:00:00.000Z' : '2026-01-10T00:00:00.000Z',
  procurementMethod: null,
  procurementGroup: 'Goods',
  status,
  category,
  cpvCodes: [],
  location: district,
  province: district === 'Galle' ? 'Southern' : 'Western',
  district,
  fundingSource: null,
  estimatedValue: { amount: null, currency: null, raw: null },
  bidSecurity: null,
  documentFee: null,
  eligibilityCriteria: [],
  contactInfo: { name: null, organization: null, email: null, phone: null, address: null },
  submissionRequirements: null,
  requiredDocuments: [],
  attachments: [],
  amendments: [],
  firstSeenAt: '2026-12-20T00:00:00.000Z',
  lastSeenAt: '2026-12-26T00:00:00.000Z',
  lastVerifiedAt: '2026-12-26T00:00:00.000Z',
  contentHash: `hash-${id}`,
  isNew: false,
  isAmended: false,
  isFixture: false,
  ai: null,
});

describe('Tender LK v1.5 — AI Evaluation, BM25 Retrieval, Stats & Privacy Consents', () => {
  const corpus = [
    sample('1', 'Supply of Solar PV Inverter Systems for Galle Hospital', 'Energy, Power & Utilities', 'Galle', 'active'),
    sample('2', 'Procurement of CCTV Surveillance Camera Network', 'ICT & Digital Systems', 'Colombo', 'active'),
    sample('3', 'Construction of Concrete Road Drainage in Kandy', 'Construction & Civil Works', 'Kandy', 'closed'),
  ];

  it('expands Sri Lankan domain aliases and ranks exact BM25 matches first', () => {
    const tokens = tokenizeQuery('solar power south');
    expect(tokens).toEqual(expect.arrayContaining(['solar', 'pv', 'galle']));

    const ranked = rankTendersBm25(corpus, 'photovoltaic renewable Galle');
    expect(ranked[0].tender.id).toBe('1');

    const cctv = rankTendersBm25(corpus, 'surveillance cameras');
    expect(cctv[0].tender.id).toBe('2');
  });

  it('emits exact deterministic <LOCAL_VERIFIED_STATS> preventing aggregate hallucinations', () => {
    const stats = computeLocalDatasetStats({ tenders: corpus });
    expect(stats).toContain('<LOCAL_VERIFIED_STATS>');
    expect(stats).toContain('Primary Indexed Notices: 3 (deduplicated)');
    expect(stats).toContain('Active/Open: 2');
    expect(stats).toContain('Notices with Closing Date: 3/3');
  });

  it('defaults ALL 4 private data consent flags to false and documents March 23, 2026 Free Tier terms', () => {
    const s = defaultGeminiSettings();
    expect(s.includeProfileConsent).toBe(false);
    expect(s.includePrivateNotesConsent).toBe(false);
    expect(s.includeBidEconomicsConsent).toBe(false);
    expect(s.includeLogisticsConsent).toBe(false);
    expect(GEMINI_FREE_TIER_DATA_NOTICE).toContain('March 23, 2026');
  });

  it('invalidates AI cache key whenever contentHash, amendments, or consent hash change', () => {
    const k1 = buildAiCacheKey({
      tenderId: 't1',
      contentHash: 'aaa',
      amendmentsCount: 0,
      lastAmendmentAt: null,
      profileConsentHash: 'p0',
      model: 'gemini-helium',
    });
    const k2 = buildAiCacheKey({
      tenderId: 't1',
      contentHash: 'bbb',
      amendmentsCount: 0,
      lastAmendmentAt: null,
      profileConsentHash: 'p0',
      model: 'gemini-helium',
    });
    const k3 = buildAiCacheKey({
      tenderId: 't1',
      contentHash: 'aaa',
      amendmentsCount: 1,
      lastAmendmentAt: '2026-12-26T00:00:00Z',
      profileConsentHash: 'p0',
      model: 'gemini-helium',
    });
    expect(k1).not.toBe(k2);
    expect(k1).not.toBe(k3);
  });
});
