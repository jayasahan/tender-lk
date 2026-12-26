import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BidEconomicsPanel } from '../src/components/BidEconomicsPanel';
import { AiSettingsPage } from '../src/pages/AiSettingsPage';
import { DashboardPage } from '../src/pages/DashboardPage';

describe('Tender LK v1.5 — UI Component Smoke Tests', () => {
  it('renders BidEconomicsPanel with separated refundable securities and tax disclosure', () => {
    render(
      <BidEconomicsPanel
        tenderId="test-1"
        model={null}
        onSaveModel={vi.fn()}
      />,
    );
    expect(screen.getByText(/Private Bid Profitability/i)).toBeInTheDocument();
    expect(screen.getByText(/Tracked Separately From Expenses/i)).toBeInTheDocument();
    expect(screen.getByText(/User-Entered Only/i)).toBeInTheDocument();
  });

  it('renders AiSettingsPage with March 23, 2026 notice and 4 default-off checkboxes', () => {
    render(
      <AiSettingsPage
        onOpenChat={vi.fn()}
        onToast={vi.fn()}
        onKeyChanged={vi.fn()}
      />,
    );
    expect(screen.getAllByText(/March 23, 2026/i)[0]).toBeInTheDocument();
    const checkboxes = screen.getAllByRole('checkbox');
    // Persist key opt-in + 4 private data consent flags — all must default unchecked!
    for (const cb of checkboxes) {
      expect(cb).not.toBeChecked();
    }
  });

  it('renders DashboardPage Daily Briefing and Sri Lanka Map CTA', () => {
    render(
      <DashboardPage
        tenders={[]}
        plannedItems={[]}
        awardItems={[]}
        coverage={null}
        syncStatus={{
          schemaVersion: '1.5.0',
          timezone: 'Asia/Colombo',
          lastAttemptedAt: '2026-12-26T08:00:00Z',
          lastSuccessfulAt: '2026-12-26T08:00:00Z',
          nextScheduledColombo: '2026-12-26T12:30:00Z',
          scheduleSlotsColombo: ['08:00', '12:00', '18:00'],
          totals: { all: 0, active: 0, closingSoon: 0, newRecent: 0, amended: 0, awarded: 0, closed: 0 },
          categories: {},
          sources: [],
          recentRuns: [],
        }}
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
    expect(screen.getByLabelText(/Daily Procurement Briefing/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sri Lanka Map/i })).toBeInTheDocument();
  });
});
