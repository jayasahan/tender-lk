import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SlidingTabs } from '../src/components/SlidingTabs';
import { CommandPalette } from '../src/components/CommandPalette';
import { ExplorePage } from '../src/pages/ExplorePage';
import { DashboardPage } from '../src/pages/DashboardPage';
import type { SyncStatus, TenderRecord } from '../src/types/tender';

const sampleTenders: TenderRecord[] = [
  {
    id: 'rda-001',
    sourceId: 'rda-001',
    sourceSystem: 'rda-gov-lk',
    sourceLabel: 'Road Development Authority',
    sourceUrl: 'https://rda.gov.lk/tenders/1',
    noticeType: 'tender-ifb',
    referenceNumber: 'RDA/2026/01',
    title: 'Rehabilitation of Galle – Deniyaya Highway',
    procuringEntity: 'Road Development Authority',
    description: 'Road carpeting and drainage works in Galle District.',
    category: 'Construction & Civil Works',
    cpvCodes: [],
    procurementMethod: 'NCB',
    status: 'active',
    province: 'Southern Province',
    district: 'Galle',
    districts: ['Galle'],
    locationScope: 'district',
    geoConfidence: 'verified-district',
    location: 'Galle, Southern Province',
    fundingSource: 'GOSL',
    estimatedValue: { amount: 45000000, currency: 'LKR', raw: 'LKR 45,000,000' },
    bidSecurity: null,
    documentFee: null,
    eligibilityCriteria: [],
    contactInfo: { organization: null, name: null, email: null, phone: null, address: null },
    submissionRequirements: null,
    requiredDocuments: [],
    publishedAt: '2026-12-20T04:00:00Z',
    closingAt: '2027-01-25T09:00:00Z',
    openingAt: null,
    attachments: [],
    amendments: [],
    isNew: true,
    isAmended: false,
    firstSeenAt: '2026-12-20T04:00:00Z',
    lastSeenAt: '2026-12-26T04:00:00Z',
    lastVerifiedAt: '2026-12-26T04:00:00Z',
    contentHash: 'hash-1',
    procurementGroup: 'Works',
    isFixture: false,
    ai: null,
  },
  {
    id: 'wb-002',
    sourceId: 'wb-002',
    sourceSystem: 'worldbank-lk',
    sourceLabel: 'World Bank',
    sourceUrl: 'https://projects.worldbank.org/en/2',
    noticeType: 'tender-ifb',
    referenceNumber: 'WB/2026/02',
    title: 'Supply of Medical Imaging Equipment — Amended Closing Date',
    procuringEntity: 'Ministry of Health',
    description: 'Procurement of CT scanners for Kandy National Hospital.',
    category: 'Healthcare & Pharmaceuticals',
    cpvCodes: [],
    procurementMethod: 'ICB',
    status: 'amended',
    province: 'Central Province',
    district: 'Kandy',
    districts: ['Kandy'],
    locationScope: 'district',
    geoConfidence: 'verified-district',
    location: 'Kandy, Central Province',
    fundingSource: 'World Bank',
    estimatedValue: { amount: null, currency: null, raw: null },
    bidSecurity: null,
    documentFee: null,
    eligibilityCriteria: [],
    contactInfo: { organization: null, name: null, email: null, phone: null, address: null },
    submissionRequirements: null,
    requiredDocuments: [],
    publishedAt: '2026-12-18T04:00:00Z',
    closingAt: '2026-12-29T09:00:00Z',
    openingAt: null,
    attachments: [],
    amendments: [
      {
        detectedAt: '2026-12-24T04:00:00Z',
        field: 'closingAt',
        previousValue: '2026-12-27T09:00:00Z',
        newValue: '2026-12-29T09:00:00Z',
        summary: 'Closing date extended by 2 days',
      },
    ],
    isNew: false,
    isAmended: true,
    firstSeenAt: '2026-12-18T04:00:00Z',
    lastSeenAt: '2026-12-26T04:00:00Z',
    lastVerifiedAt: '2026-12-26T04:00:00Z',
    contentHash: 'hash-2',
    procurementGroup: 'Goods',
    isFixture: false,
    ai: null,
  },
];

const healthySync: SyncStatus = {
  schemaVersion: '1.5.0',
  timezone: 'Asia/Colombo',
  lastAttemptedAt: '2026-12-26T12:00:00Z',
  lastSuccessfulAt: '2026-12-26T12:00:00Z',
  nextScheduledColombo: '18:00 LKT',
  scheduleSlotsColombo: ['08:00', '12:00', '18:00'],
  totals: {
    all: 2,
    active: 1,
    closingSoon: 0,
    newRecent: 1,
    amended: 1,
    awarded: 0,
    closed: 0,
  },
  categories: {
    'Construction & Civil Works': 1,
    'Healthcare & Pharmaceuticals': 1,
  },
  sources: [],
  recentRuns: [
    {
      runId: 'run-1',
      startedAt: '2026-12-26T11:58:00Z',
      completedAt: '2026-12-26T12:00:00Z',
      trigger: 'scheduled-midday',
      status: 'success',
      totalTenders: 2,
      newTenders: 1,
      updatedTenders: 1,
      amendedTenders: 1,
      aiSummarizedCount: 0,
      durationMs: 12000,
      sourceSummaries: [],
    },
  ],
};

describe('Tender LK Fluid UI/UX (Vessa-inspired)', () => {
  it('SlidingTabs supports click and ArrowRight/ArrowLeft/Home/End keyboard navigation', () => {
    const onChange = vi.fn();
    render(
      <SlidingTabs
        ariaLabel="Section tabs"
        activeId="overview"
        onChange={onChange}
        items={[
          { id: 'overview', label: 'Overview' },
          { id: 'explore', label: 'Explore', badge: 43 },
          { id: 'map', label: 'Map' },
        ]}
      />,
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(3);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('explore');

    fireEvent.keyDown(tabs[0], { key: 'End' });
    expect(onChange).toHaveBeenCalledWith('map');

    fireEvent.click(tabs[2]);
    expect(onChange).toHaveBeenCalledWith('map');
  });

  it('CommandPalette filters views, tenders, and districts and handles Enter/Escape', () => {
    const onClose = vi.fn();
    const onNavigate = vi.fn();
    const onOpenTender = vi.fn();
    const onToggleColorMode = vi.fn();
    render(
      <CommandPalette
        open={true}
        onClose={onClose}
        tenders={sampleTenders}
        currentRoute="dashboard"
        resolvedColorMode="light"
        onNavigate={onNavigate}
        onOpenTender={onOpenTender}
        onToggleColorMode={onToggleColorMode}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: /Quick command palette/i });
    expect(dialog).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Jump to a view, tender, Sri Lankan district/i);
    fireEvent.change(input, { target: { value: 'Deniyaya' } });
    expect(screen.getByText(/Rehabilitation of Galle/i)).toBeInTheDocument();

    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(onOpenTender).toHaveBeenCalledWith('rda-001');
    expect(onClose).toHaveBeenCalled();

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('ExplorePage syncs quick-status chips, toggles smooth-expand filters, and switches layout via SlidingTabs', () => {
    const onViewModeChange = vi.fn();
    render(
      <ExplorePage
        tenders={sampleTenders}
        userStates={{}}
        relevanceMap={{}}
        activeProfile={null}
        compareIds={[]}
        searchQuery=""
        onSearchChange={vi.fn()}
        viewMode="cards"
        onViewModeChange={onViewModeChange}
        onOpenTender={vi.fn()}
        onToggleSave={vi.fn()}
        onToggleCompare={vi.fn()}
        onShare={vi.fn()}
        onAskGemini={vi.fn()}
        onCrawlPromise={vi.fn()}
      />,
    );

    // Quick status chips filter to Amended (1 match)
    const quickGroup = screen.getByRole('group', { name: /Quick status filters/i });
    const amendedChip = within(quickGroup).getByRole('button', { name: /Amended/i });
    fireEvent.click(amendedChip);
    expect(amendedChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Supply of Medical Imaging Equipment/i)).toBeInTheDocument();
    expect(screen.queryByText(/Rehabilitation of Galle/i)).not.toBeInTheDocument();

    // More Filters smoothly expands
    const moreBtn = screen.getByRole('button', { name: /More Filters/i });
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(moreBtn);
    expect(moreBtn).toHaveAttribute('aria-expanded', 'true');

    // View mode SlidingTabs
    fireEvent.click(screen.getByRole('tab', { name: /Table/i }));
    expect(onViewModeChange).toHaveBeenCalledWith('table');
  });

  it('DashboardPage uses balanced 4-column KPI grid and renders healthy live-dot indicator', () => {
    const { container } = render(
      <DashboardPage
        tenders={sampleTenders}
        plannedItems={[]}
        awardItems={[]}
        coverage={null}
        syncStatus={healthySync}
        digests={[]}
        userStates={{}}
        relevanceMap={{}}
        activeProfile={null}
        recentViews={[]}
        compareIds={[]}
        localUnsyncedCount={0}
        refreshing={false}
        onRefreshData={vi.fn()}
        onNavigate={vi.fn()}
        onOpenTender={vi.fn()}
        onToggleSave={vi.fn()}
        onToggleCompare={vi.fn()}
        onShare={vi.fn()}
        onAskGemini={vi.fn()}
        onToast={vi.fn()}
      />,
    );

    expect(container.querySelector('.kpi-grid-4')).not.toBeNull();
    expect(container.querySelectorAll('.kpi-grid-4 .kpi-card')).toHaveLength(8);
    expect(container.querySelector('.live-dot')).not.toBeNull();
  });

  it('defines required Vessa fluid CSS tokens, animations, and canonical UI_UX_GUIDELINES doc', () => {
    const root = resolve(process.cwd());
    const tokens = readFileSync(resolve(root, 'src/styles/tokens.css'), 'utf8');
    const motion = readFileSync(resolve(root, 'src/styles/motion.css'), 'utf8');
    const guidelines = readFileSync(resolve(root, 'docs/UI_UX_GUIDELINES.md'), 'utf8');

    expect(tokens).toContain('--ease-fluid');
    expect(tokens).toContain('--status-info');
    expect(tokens).toContain('--shadow-pop');
    expect(motion).toContain('@keyframes lk-spin');
    expect(motion).toContain('@keyframes lk-breathe');
    expect(motion).toContain('.popover-in');
    expect(guidelines).toContain('Apple Liquid Glass');
    expect(guidelines).toContain('--ease-fluid');
  });
});
