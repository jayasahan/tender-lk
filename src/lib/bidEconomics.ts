import type { BidEconomicsModel, BidEconomicsScenario } from '../types/tender';

export interface BidEconomicsCalculation {
  directCostSubtotal: number;
  contingencyAmount: number;
  taxAmount: number;
  totalExpenses: number;
  /** Refundable securities tracked strictly SEPARATELY from expenses */
  totalRefundableSecurities: number;
  grossMargin: number | null;
  grossMarginPct: number | null;
  peakCashOutlayEstimate: number;
  breakEvenBid: number;
  missingInputs: string[];
  notes: string[];
}

export function createDefaultBidScenario(
  name: string = 'Base Bid',
  currency: string = 'LKR',
  id: string = `sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
): BidEconomicsScenario {
  return {
    id,
    name,
    proposedBidAmount: null,
    currency,
    costItems: [
      { id: 'c-supply', label: 'Materials / Equipment Supply', amount: null, category: 'supply' },
      { id: 'c-labour', label: 'Labour / Installation', amount: null, category: 'labour' },
      { id: 'c-transport', label: 'Transport & Delivery', amount: null, category: 'transport' },
      { id: 'c-doc', label: 'Document Fee (non-refundable)', amount: null, category: 'document-fee' },
      { id: 'c-overhead', label: 'Site & Admin Overhead', amount: null, category: 'overhead' },
    ],
    contingencyPct: null,
    taxPct: null, // Never auto-assumed; strictly user-entered
    bidSecurityAmount: null,
    performanceSecurityAmount: null,
    retentionAmount: null,
    securityCashflowDays: null,
    paymentDelayDays: null,
  };
}

export function createDefaultBidEconomicsModel(
  tenderId: string,
  currency: string = 'LKR',
): BidEconomicsModel {
  const base = createDefaultBidScenario('Base Bid', currency, 'sc-base');
  return {
    tenderId,
    activeScenarioId: base.id,
    scenarios: [base],
    updatedAt: new Date().toISOString(),
  };
}

export function calculateBidEconomics(scenario: BidEconomicsScenario): BidEconomicsCalculation {
  const missingInputs: string[] = [];
  const notes: string[] = [];

  const directCostSubtotal = scenario.costItems.reduce(
    (sum, item) => sum + (item.amount !== null && Number.isFinite(item.amount) && item.amount > 0 ? item.amount : 0),
    0,
  );

  const contingencyPct =
    scenario.contingencyPct !== null && Number.isFinite(scenario.contingencyPct) && scenario.contingencyPct >= 0
      ? scenario.contingencyPct
      : 0;
  const contingencyAmount = Math.round((directCostSubtotal * contingencyPct) / 100);

  const taxPct =
    scenario.taxPct !== null && Number.isFinite(scenario.taxPct) && scenario.taxPct >= 0
      ? scenario.taxPct
      : 0;
  const taxableBase = directCostSubtotal + contingencyAmount;
  const taxAmount = Math.round((taxableBase * taxPct) / 100);

  const totalExpenses = Math.round(directCostSubtotal + contingencyAmount + taxAmount);

  // Refundable securities tracked separately — NOT added into P&L expense subtotal
  const bidSec = Math.max(0, scenario.bidSecurityAmount ?? 0);
  const perfSec = Math.max(0, scenario.performanceSecurityAmount ?? 0);
  const retention = Math.max(0, scenario.retentionAmount ?? 0);
  const totalRefundableSecurities = Math.round(bidSec + perfSec + retention);

  const hasBid =
    scenario.proposedBidAmount !== null &&
    Number.isFinite(scenario.proposedBidAmount) &&
    scenario.proposedBidAmount > 0;
  if (!hasBid) {
    missingInputs.push('Proposed bid price');
  }
  if (directCostSubtotal <= 0) {
    missingInputs.push('At least one direct cost line item');
  }
  if (scenario.taxPct === null) {
    notes.push('Tax / VAT rate left blank (0% applied). Tender LK never assumes Sri Lankan tax/VAT rates automatically — enter applicable rate if registered.');
  }
  if (totalRefundableSecurities > 0) {
    notes.push(
      `Refundable securities (${scenario.currency} ${totalRefundableSecurities.toLocaleString()}) are tracked separately from expenses to avoid double-counting P&L costs.`,
    );
  }
  if (scenario.paymentDelayDays && scenario.paymentDelayDays > 0) {
    notes.push(`Plan working capital for ~${scenario.paymentDelayDays} day(s) payment cycle.`);
  }
  if (scenario.securityCashflowDays && scenario.securityCashflowDays > 0) {
    notes.push(`Security funds/bank guarantee tied up for ~${scenario.securityCashflowDays} day(s).`);
  }

  const grossMargin = hasBid ? Math.round((scenario.proposedBidAmount as number) - totalExpenses) : null;
  const grossMarginPct =
    grossMargin !== null && hasBid && (scenario.proposedBidAmount as number) > 0
      ? Math.round((grossMargin / (scenario.proposedBidAmount as number)) * 1000) / 10
      : null;

  const peakCashOutlayEstimate = Math.round(directCostSubtotal + contingencyAmount + taxAmount + totalRefundableSecurities);

  return {
    directCostSubtotal: Math.round(directCostSubtotal),
    contingencyAmount,
    taxAmount,
    totalExpenses,
    totalRefundableSecurities,
    grossMargin,
    grossMarginPct,
    peakCashOutlayEstimate,
    breakEvenBid: totalExpenses,
    missingInputs,
    notes,
  };
}
