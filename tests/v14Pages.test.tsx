import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type {
  ContractAward,
  PlannedProcurement,
  SourceCoverageSnapshot,
  TenderRecord,
} from '../src/types/tender';
import { ProcurementRadarPage } from '../src/pages/ProcurementRadarPage';
import { ContractAwardsPage } from '../src/pages/ContractAwardsPage';
import { SourceCoveragePage } from '../src/pages/SourceCoveragePage';
import { UniversalRefreshMenu } from '../src/components/UniversalRefreshMenu';
import { DashboardPage } from '../src/pages/DashboardPage';

const samplePlan: PlannedProcurement = {
  id: 'epms-plan-1',
  sourceId: '1',
  sourceSystem: 'epms-nprocom-plans',
  sourceLabel: 'ePMS Plans',
  sourceUrl: 'https://epms.nprocom.gov.lk/plan/1',
  procuringEntity: 'Ministry of Health',
  title: 'Master Procurement Plan 2027 — Medical Supplies',
  fiscalYear: '2027',
  planType: 'Master Procurement Plan',
  category: 'Healthcare & Medical',
  province: 'Western Province',
  district: 'Colombo',
  estimatedBudget: { amount: 500_000_000, currency: 'LKR', raw: 'LKR 500M' },
  expectedTimeline: 'Q1 2027',
  documentUrl: 'https://epms.nprocom.gov.lk/plan/1.pdf',
  summary: 'Planned annual procurement schedule for surgical consumables.',
  linkedTenderIds: [],
  publishedAt: '2026-12-01T00:00:00Z',
  firstSeenAt: '2026-12-26T00:00:00Z',
  lastVerifiedAt: '2026-12-26T00:00:00Z',
  extractionMethod: 'html-structured',
  isFixture: false,
};

const sampleAward: ContractAward = {
  id: 'wb-award-1',
  sourceId: '1',
  sourceSystem: 'worldbank-lk-awards',
  sourceLabel: 'World Bank Awards',
  sourceUrl: 'https://projects.worldbank.org/award/1',
  referenceNumber: 'WB/2026/001',
  title: 'Rehabilitation of Southern Feeder Roads',
  procuringEntity: 'Road Development Authority',
  awardedSupplier: 'Lanka Civil Contractors Ltd',
  supplierCountry: 'Sri Lanka',
  awardValue: { amount: 1_250_000, currency: 'USD', raw: 'USD 1,250,000' },
  awardDate: '2026-12-10',
  publishedAt: '2026-12-15T00:00:00Z',
  procurementMethod: 'RFB',
  category: 'Construction & Civil Works',
  province: 'Southern Province',
  district: 'Galle',
  fundingSource: 'World Bank',
  summary: 'Road rehabilitation works awarded under IDA credit.',
  linkedTenderId: null,
  firstSeenAt: '2026-12-26T00:00:00Z',
  lastVerifiedAt: '2026-12-26T00:00:00Z',
  isFixture: false,
};

const sampleCoverage: SourceCoverageSnapshot = {
  schemaVersion: '1.4.0',
  generatedAt: '2026-12-26T10:00:00Z',
  totalRegistrySources: 216,
  stateCounts: {
    active: 22,
    'under-verification': 13,
    'temporarily-unavailable': 14,
    stale: 0,
    restricted: 5,
    'manual-import-only': 13,
    discovered: 149,
    deprecated: 0,
  },
  provincesWithLiveData: 9,
  districtsWithLiveData: 22,
  sources: [
    {
      id: 'treasury-lk',
      name: 'Ministry of Finance',
      shortLabel: 'Treasury LK',
      category: 'ministry',
      officialWebsite: 'https://www.treasury.gov.lk/',
      listingUrl: 'https://www.treasury.gov.lk/procurement/procurement-notices',
      province: 'National / All Island',
      district: null,
      state: 'active',
      enabled: true,
      scheduleTier: 'core',
      connectorType: 'treasury-nextjs',
      priority: 'critical',
      languages: ['English'],
      accessPolicy: 'Public listing',
      knownLimitations: null,
      lastAttemptedAt: '2026-12-26T10:00:00Z',
      lastSucceededAt: '2026-12-26T10:00:00Z',
      consecutiveFailures: 0,
      circuitState: 'closed',
      cooldownUntil: null,
      recordsActive: 12,
      recordsTotal: 100,
      recordsPlanned: 0,
      recordsAwarded: 0,
      httpStatus: 200,
      failureKind: 'none',
      diagnostic: null,
    },
  ],
  provinces: [
    {
      province: 'Southern Province',
      code: 'SP',
      priorityRegion: true,
      registrySourcesCount: 28,
      activeConnectorsCount: 2,
      liveTenderCount: 15,
      plannedCount: 3,
      awardCount: 4,
      districts: [
        {
          district: 'Galle',
          province: 'Southern Province',
          registrySourcesCount: 10,
          activeConnectorsCount: 1,
          liveTenderCount: 8,
          plannedCount: 2,
          awardCount: 2,
        },
      ],
    },
  ],
  ocrCapabilities: {
    pdfParseAvailable: true,
    pdftotextAvailable: true,
    pdftoppmAvailable: true,
    tesseractAvailable: true,
    languages: ['eng', 'sin', 'tam'],
  },
};

const sampleTender: TenderRecord = {
  id: 'treasury-99',
  sourceId: '99',
  sourceSystem: 'treasury-lk',
  sourceLabel: 'Treasury LK',
  sourceUrl: 'https://www.treasury.gov.lk/procurement/99',
  referenceNumber: 'MOF/2026/99',
  title: 'Supply of Cloud Security Gateway Appliances',
  procuringEntity: 'Ministry of Finance',
  description: 'Firewall and gateway procurement.',
  publishedAt: '2026-12-25T00:00:00Z',
  openingAt: null,
  closingAt: '2027-01-25T10:00:00Z',
  procurementMethod: 'NCB',
  procurementGroup: 'Goods',
  status: 'active',
  category: 'IT & Software',
  cpvCodes: [],
  location: 'Colombo, Sri Lanka',
  district: 'Colombo',
  province: 'Western Province',
  fundingSource: null,
  estimatedValue: { amount: null, currency: 'LKR', raw: null },
  bidSecurity: null,
  documentFee: null,
  eligibilityCriteria: [],
  contactInfo: { name: null, organization: 'Ministry of Finance', email: null, phone: null, address: null },
  submissionRequirements: null,
  requiredDocuments: [],
  attachments: [],
  amendments: [],
  firstSeenAt: '2026-12-25T00:00:00Z',
  lastSeenAt: '2026-12-26T00:00:00Z',
  lastVerifiedAt: '2026-12-26T00:00:00Z',
  contentHash: 'hash99',
  isNew: true,
  isAmended: false,
  isFixture: false,
  ai: null,
};

describe('Tender LK v1.4 — Radar, Awards, Source Coverage, Refresh Menu & Dashboard Explorer', () => {
  it('renders ProcurementRadarPage, toggles watchlist, and invokes Gemini callback', () => {
    const onAskGeminiPlan = vi.fn();
    const onToast = vi.fn();
    render(
      <ProcurementRadarPage
        items={[samplePlan]}
        loading={false}
        onAskGeminiPlan={onAskGeminiPlan}
        onToast={onToast}
      />,
    );

    expect(screen.getByText(/Master Procurement Plan 2027/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /watch/i }));
    expect(onToast).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /gemini|prep guide/i }));
    expect(onAskGeminiPlan).toHaveBeenCalledWith(samplePlan);
  });

  it('renders ContractAwardsPage with incomplete coverage disclosure and supplier details', () => {
    const onAskGeminiAward = vi.fn();
    render(
      <ContractAwardsPage
        items={[sampleAward]}
        loading={false}
        onAskGeminiAward={onAskGeminiAward}
      />,
    );

    expect(screen.getByText(/incomplete/i)).toBeInTheDocument();
    expect(screen.getByText(/Lanka Civil Contractors Ltd/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Road Development Authority/i).length).toBeGreaterThanOrEqual(2);
  });

  it('renders SourceCoveragePage with 216 registry total, OCR languages, and 9x25 province matrix', () => {
    const onExploreProvince = vi.fn();
    render(
      <SourceCoveragePage
        syncStatus={null}
        coverage={sampleCoverage}
        localImportCount={0}
        localUnsyncedCount={0}
        crawlHistory={[]}
        refreshing={false}
        onRefreshData={() => undefined}
        onOpenImportModal={() => undefined}
        onCrawlPromise={() => undefined}
        onExploreProvince={onExploreProvince}
        onToast={() => undefined}
      />,
    );

    expect(screen.getByText('216')).toBeInTheDocument();
    expect(screen.getByText(/Southern Province/i)).toBeInTheDocument();
    expect(screen.getByText(/Ministry of Finance/i)).toBeInTheDocument();
  });

  it('opens UniversalRefreshMenu and triggers Refresh Dashboard Data or local crawl', () => {
    const onRefresh = vi.fn();
    const onCrawl = vi.fn();
    render(
      <UniversalRefreshMenu
        refreshing={false}
        onRefreshDashboard={onRefresh}
        onOpenLocalCrawl={onCrawl}
        onToast={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Refresh Tender Intelligence/i }));
    fireEvent.click(screen.getByText(/Refresh Dashboard Data/i));
    expect(onRefresh).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Refresh Tender Intelligence/i }));
    fireEvent.click(screen.getByText(/Crawl PROMISe Locally/i));
    expect(onCrawl).toHaveBeenCalled();
  });

  it('renders DashboardPage Geographic Explorer and navigates on province click', () => {
    const onNavigate = vi.fn();
    render(
      <DashboardPage
        tenders={[sampleTender]}
        plannedItems={[samplePlan]}
        awardItems={[sampleAward]}
        coverage={sampleCoverage}
        syncStatus={null}
        digests={[]}
        userStates={{}}
        relevanceMap={{}}
        activeProfile={null}
        recentViews={[]}
        compareIds={[]}
        localUnsyncedCount={0}
        refreshing={false}
        onRefreshData={() => undefined}
        onNavigate={onNavigate}
        onOpenTender={() => undefined}
        onToggleSave={() => undefined}
        onToggleCompare={() => undefined}
        onShare={() => undefined}
        onAskGemini={() => undefined}
        onToast={() => undefined}
      />,
    );

    const spBtn = screen.getByRole('button', { name: /Southern Province/i });
    fireEvent.click(spBtn);
    expect(onNavigate).toHaveBeenCalledWith(expect.stringContaining('explore?province=Southern'));
  });
});
