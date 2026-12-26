import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  buildMonthCalendarWeeks,
  formatColomboClockReadout,
  getColomboParts,
  toColomboDateKey,
} from '../src/lib/colomboTime';
import { LiveSriLankaClock } from '../src/components/LiveSriLankaClock';
import { CalendarPage } from '../src/pages/CalendarPage';
import type { TenderRecord } from '../src/types/tender';

function makeTender(overrides: Partial<TenderRecord>): TenderRecord {
  return {
    id: 'lk-test-1',
    sourceId: 'IFB-001',
    sourceSystem: 'treasury-lk',
    sourceLabel: 'Ministry of Finance Treasury',
    sourceUrl: 'https://www.treasury.gov.lk/tenders',
    referenceNumber: 'IFB/2026/001',
    title: 'Supply of Diagnostic Equipment for Colombo General Hospital',
    procuringEntity: 'Ministry of Health',
    description: 'Official notice',
    publishedAt: '2026-12-20T04:00:00Z',
    openingAt: null,
    closingAt: '2026-12-28T08:30:00Z', // 14:00 LKT on 2026-12-28
    procurementMethod: 'NCB',
    procurementGroup: 'Goods',
    status: 'active',
    category: 'Healthcare',
    cpvCodes: [],
    location: 'Colombo',
    district: 'Colombo',
    fundingSource: 'GOSL',
    estimatedValue: { amount: null, currency: 'LKR', raw: null },
    bidSecurity: null,
    documentFee: null,
    eligibilityCriteria: [],
    contactInfo: { name: null, organization: null, email: null, phone: null, address: null },
    submissionRequirements: null,
    requiredDocuments: [],
    attachments: [],
    amendments: [],
    firstSeenAt: '2026-12-20T04:00:00Z',
    lastSeenAt: '2026-12-26T04:00:00Z',
    lastVerifiedAt: '2026-12-26T04:00:00Z',
    contentHash: 'abc123',
    isNew: false,
    isAmended: false,
    isFixture: true,
    ai: null,
    ...overrides,
  };
}

describe('Sri Lanka Live Time & Expandable Grid Calendar', () => {
  it('converts UTC timestamps accurately to Asia/Colombo (UTC+05:30) date keys across midnight', () => {
    // 2026-12-26T20:00:00Z is 2026-12-27 01:30 AM in Asia/Colombo!
    expect(toColomboDateKey('2026-12-26T20:00:00Z')).toBe('2026-12-27');
    const parts = getColomboParts(new Date('2026-12-26T20:00:00Z'));
    expect(parts.year).toBe(2026);
    expect(parts.month).toBe(12);
    expect(parts.day).toBe(27);
    expect(parts.hour).toBe(1);
    expect(parts.minute).toBe(30);

    const readout = formatColomboClockReadout(new Date('2026-12-26T10:00:00Z'));
    expect(readout.dateKey).toBe('2026-12-26');
    expect(readout.timeWithSeconds).toMatch(/03:30:00\s*PM/i);
  });

  it('builds a Sunday-start 7-column month grid and marks Colombo today accurately', () => {
    const weeks = buildMonthCalendarWeeks(2026, 12, '2026-12-26');
    expect(weeks.length).toBeGreaterThanOrEqual(5);
    for (const w of weeks) {
      expect(w).toHaveLength(7);
    }
    const todayCell = weeks.flat().find((c) => c.dateKey === '2026-12-26');
    expect(todayCell?.isToday).toBe(true);
    expect(todayCell?.inCurrentMonth).toBe(true);
  });

  it('renders LiveSriLankaClock and triggers calendar navigation on click', () => {
    const onOpen = vi.fn();
    render(<LiveSriLankaClock onOpenCalendar={onOpen} />);
    const btn = screen.getByRole('button', { name: /Sri Lanka live date and time/i });
    expect(btn).toBeTruthy();
    expect(btn.textContent).toContain('LK');
    fireEvent.click(btn);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('renders CalendarPage month grid and expands clicked day cell to show tenders', () => {
    const onOpenTender = vi.fn();
    // Place deadline 30 minutes from now (or tomorrow if near Colombo midnight) so it's always upcoming
    const futureDate = new Date(Date.now() + 30 * 60 * 1000);
    const futureColombo = getColomboParts(futureDate);
    const todayColombo = getColomboParts(new Date());
    const closingIso = futureDate.toISOString();

    const sample = makeTender({
      id: 'lk-cal-1',
      title: 'Procurement of Solar Microgrid Inverters',
      closingAt: closingIso,
    });

    render(<CalendarPage tenders={[sample]} onOpenTender={onOpenTender} />);

    // Grid is present with 7 weekday headers
    expect(screen.getByRole('grid')).toBeTruthy();
    expect(screen.getAllByRole('columnheader')).toHaveLength(7);

    // Click Today button (or next day cell if 30 min crossed Colombo midnight)
    if (futureColombo.dateKey === todayColombo.dateKey) {
      fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    } else {
      const cells = screen.getAllByRole('gridcell');
      const targetCell = cells.find((c) => c.textContent?.includes('Procurement of Solar Microgrid Inverters'));
      expect(targetCell).toBeTruthy();
      fireEvent.click(targetCell!);
    }

    // Expanded day drawer shows the tender and Open button
    const openBtn = screen.getByRole('button', { name: /^Open$/i });
    expect(openBtn).toBeTruthy();
    fireEvent.click(openBtn);
    expect(onOpenTender).toHaveBeenCalledWith('lk-cal-1');

    // Switching to Week & List views works cleanly
    fireEvent.click(screen.getByRole('tab', { name: 'Week' }));
    expect(screen.getByText('Procurement of Solar Microgrid Inverters')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'List' }));
    expect(screen.getByText('Procurement of Solar Microgrid Inverters')).toBeTruthy();
  });
});
