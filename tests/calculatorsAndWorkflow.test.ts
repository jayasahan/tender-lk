import { describe, expect, it } from 'vitest';
import {
  buildGoogleMapsDirectionsUrl,
  calculateLogisticsScenario,
  estimateDistrictStraightLineKm,
} from '../src/lib/logisticsCalculator';
import { calculateBidEconomics, createDefaultBidScenario } from '../src/lib/bidEconomics';
import { buildTenderIcs } from '../src/lib/icsExport';
import { normalizeWorkflowStage } from '../src/lib/storage';
import type { TenderRecord } from '../src/types/tender';

describe('Tender LK v1.5 — Logistics, Bid Economics, ICS & 10-Stage Workflow', () => {
  it('computes multi-trip logistics expense accurately and flags missing inputs', () => {
    const calc = calculateLogisticsScenario({
      id: 'sc1',
      name: 'Colombo to Galle',
      originLabel: 'Colombo',
      destinationLabel: 'Galle',
      oneWayRoadKm: 120,
      returnTrip: true,
      ratePerKm: 250,
      vehicleCapacityTons: 10,
      cargoWeightTons: 22,
      loadingCost: 15000,
      unloadingCost: 10000,
      tolls: 2000,
      handlingFees: 3000,
      currency: 'LKR',
    });
    expect(calc.requiredTrips).toBe(3);
    expect(calc.billableDistanceKm).toBe(720);
    expect(calc.transportSubtotal).toBe(180000);
    expect(calc.ancillarySubtotal).toBe(30000);
    expect(calc.totalEstimatedCost).toBe(210000);
    expect(calc.missingInputs).toHaveLength(0);

    const missing = calculateLogisticsScenario({
      ...{
        id: 'sc2',
        name: 'Incomplete',
        originLabel: 'Colombo',
        destinationLabel: 'Kandy',
        oneWayRoadKm: null,
        returnTrip: false,
        ratePerKm: null,
        vehicleCapacityTons: null,
        cargoWeightTons: null,
        loadingCost: null,
        unloadingCost: null,
        tolls: null,
        handlingFees: null,
        currency: 'LKR',
      },
    });
    expect(missing.totalEstimatedCost).toBeNull();
    expect(missing.missingInputs).toHaveLength(2);
    expect(estimateDistrictStraightLineKm('Colombo', 'Galle')).toBeGreaterThan(90);

    const url = buildGoogleMapsDirectionsUrl({ origin: 'Colombo', destination: 'Galle' });
    expect(url).toContain('google.com/maps/dir/');
    expect(url).toContain('api=1');
    expect(url).toContain('origin=Colombo');
  });

  it('separates refundable securities from expenses and never auto-assumes Sri Lankan tax rates', () => {
    const sc = createDefaultBidScenario('Test Bid', 'LKR');
    expect(sc.taxPct).toBeNull();
    sc.proposedBidAmount = 1_500_000;
    sc.costItems = [{ id: '1', label: 'Supply', amount: 1_000_000, category: 'supply' }];
    sc.contingencyPct = 10; // 100,000
    sc.bidSecurityAmount = 50_000;
    sc.performanceSecurityAmount = 150_000;
    sc.retentionAmount = 75_000;

    const res = calculateBidEconomics(sc);
    expect(res.directCostSubtotal).toBe(1_000_000);
    expect(res.contingencyAmount).toBe(100_000);
    expect(res.taxAmount).toBe(0);
    expect(res.totalExpenses).toBe(1_100_000);
    expect(res.totalRefundableSecurities).toBe(275_000);
    expect(res.grossMargin).toBe(400_000);
    expect(res.peakCashOutlayEstimate).toBe(1_375_000);
    expect(res.notes.some((n) => /never assumes/i.test(n))).toBe(true);
  });

  it('exports valid RFC 5545 .ics calendars for tender critical dates', () => {
    const tender: TenderRecord = {
      id: 'rda-2371',
      sourceId: '2371',
      sourceSystem: 'rda-gov-lk',
      sourceLabel: 'RDA',
      sourceUrl: 'https://rda.gov.lk/',
      referenceNumber: 'RDA/GAM/CE/TEN/2026/83',
      title: 'Chief Engineer Gampaha Supply of Labour',
      procuringEntity: 'Road Development Authority',
      description: 'Test',
      publishedAt: '2026-12-22T08:30:00.000Z',
      openingAt: null,
      closingAt: '2027-01-06T08:30:00.000Z',
      procurementMethod: null,
      procurementGroup: 'Non-Consulting Services',
      status: 'active',
      category: 'Construction & Civil Works',
      cpvCodes: [],
      location: 'Gampaha, Western',
      district: 'Gampaha',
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
      firstSeenAt: '2026-12-26T00:00:00.000Z',
      lastSeenAt: '2026-12-26T00:00:00.000Z',
      lastVerifiedAt: '2026-12-26T00:00:00.000Z',
      contentHash: 'abc',
      isNew: true,
      isAmended: false,
      isFixture: false,
      ai: null,
      criticalDates: {
        preBidMeetingAt: null,
        siteVisitAt: '2026-12-30T04:30:00.000Z',
        clarificationDeadlineAt: null,
        documentSaleEndAt: null,
        bidClosingAt: '2027-01-06T08:30:00.000Z',
        bidOpeningAt: null,
        validityDays: 91,
        hasMandatorySiteVisit: true,
        entries: [
          { kind: 'site-visit', label: 'Site Visit', date: '2026-12-30T04:30:00.000Z', rawText: '30 Dec 2026', mandatory: true },
          { kind: 'bid-closing', label: 'Bid Closing Deadline', date: '2027-01-06T08:30:00.000Z', rawText: '06 Jan 2027', mandatory: true },
        ],
      },
    };
    const ics = buildTenderIcs(tender);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('VERSION:2.0');
    expect(ics).toContain('[MANDATORY]');
    expect(ics).toContain('DTSTART:20261230T043000Z');
    expect(ics).toContain('DTSTART:20270106T083000Z');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('migrates legacy 6-stage workflow values cleanly onto the 10 canonical stages', () => {
    expect(normalizeWorkflowStage('watching')).toBe('discovered');
    expect(normalizeWorkflowStage('evaluating')).toBe('reviewing');
    expect(normalizeWorkflowStage('pursue')).toBe('shortlisted');
    expect(normalizeWorkflowStage('preparing')).toBe('preparing-bid');
    expect(normalizeWorkflowStage('won')).toBe('won');
    expect(normalizeWorkflowStage('lost')).toBe('lost');
    expect(normalizeWorkflowStage(undefined)).toBe('discovered');
  });
});
