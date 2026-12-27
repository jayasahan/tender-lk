import type { SupplierQuote } from '../types/tender';

export const QUOTE_COMPARISON_DISCLAIMER =
  'Lowest comparable price does not automatically indicate best technical compliance, warranty coverage, delivery reliability, or responsiveness.';

export interface AnalyzedSupplierQuote {
  quote: SupplierQuote;
  /** (amount * (quantity ?? 1)) + (deliveryCharge ?? 0) + (additionalCosts ?? 0), or null when amount is null */
  comparableTotal: number | null;
  currencyNormalized: string;
  unitNormalized: string;
  missingFields: string[];
  isLowestComparable: boolean;
}

export interface QuoteComparisonAnalysis {
  items: AnalyzedSupplierQuote[];
  currencies: string[];
  hasMixedCurrencies: boolean;
  hasMixedUnits: boolean;
  comparableCount: number;
  lowestComparableId: string | null;
  lowestComparableTotal: number | null;
  lowestComparableCurrency: string | null;
  canRankByPrice: boolean;
  comparisonWarning: string | null;
  disclaimer: string;
}

export function computeComparableQuoteTotal(quote: SupplierQuote): number | null {
  if (quote.amount === null || !Number.isFinite(quote.amount)) {
    return null;
  }
  const qty =
    quote.quantity !== undefined && quote.quantity !== null && Number.isFinite(quote.quantity) && quote.quantity > 0
      ? quote.quantity
      : 1;
  const delivery =
    quote.deliveryCharge !== undefined && quote.deliveryCharge !== null && Number.isFinite(quote.deliveryCharge)
      ? quote.deliveryCharge
      : 0;
  const additional =
    quote.additionalCosts !== undefined && quote.additionalCosts !== null && Number.isFinite(quote.additionalCosts)
      ? quote.additionalCosts
      : 0;

  return Number((quote.amount * qty + delivery + additional).toFixed(2));
}

export function getQuoteMissingFields(quote: SupplierQuote): string[] {
  const missing: string[] = [];
  if (quote.amount === null || !Number.isFinite(quote.amount)) {
    missing.push('amount');
  }
  if (quote.deliveryCharge === undefined || quote.deliveryCharge === null) {
    missing.push('deliveryCharge');
  }
  if (quote.leadTimeDays === undefined || quote.leadTimeDays === null) {
    missing.push('leadTimeDays');
  }
  if (!quote.warranty || !quote.warranty.trim()) {
    missing.push('warranty');
  }
  if (!quote.paymentTerms || !quote.paymentTerms.trim()) {
    missing.push('paymentTerms');
  }
  if (!quote.validityDate || !quote.validityDate.trim()) {
    missing.push('validityDate');
  }
  return missing;
}

/**
 * Pure helper to analyze private supplier quotes for a tender.
 * - Computes comparableTotal when amount !== null
 * - Detects mixed currencies and refuses to falsely rank across currencies without conversion
 * - Lists missing commercial fields per quote
 * - Identifies lowestComparableId ONLY when >= 2 quotes share the same currency and unit
 */
export function analyzeSupplierQuotes(quotes: SupplierQuote[]): QuoteComparisonAnalysis {
  const prelim = quotes.map((quote) => {
    const comparableTotal = computeComparableQuoteTotal(quote);
    const currencyNormalized = (quote.currency || 'LKR').trim().toUpperCase() || 'LKR';
    const unitNormalized = (quote.unit || '').trim().toLowerCase();
    const missingFields = getQuoteMissingFields(quote);

    return {
      quote,
      comparableTotal,
      currencyNormalized,
      unitNormalized,
      missingFields,
      isLowestComparable: false,
    };
  });

  const pricedItems = prelim.filter((item) => item.comparableTotal !== null);
  const currencySource = pricedItems.length > 0 ? pricedItems : prelim;
  const currencies = Array.from(new Set(currencySource.map((item) => item.currencyNormalized)));
  const hasMixedCurrencies = currencies.length > 1;

  const units = Array.from(new Set(pricedItems.map((item) => item.unitNormalized)));
  const hasMixedUnits = pricedItems.length >= 2 && units.length > 1;

  let lowestComparableId: string | null = null;
  let lowestComparableTotal: number | null = null;
  let lowestComparableCurrency: string | null = null;
  let comparisonWarning: string | null = null;

  if (hasMixedCurrencies) {
    comparisonWarning = `Mixed currencies detected (${currencies.join(', ')}). Quotes cannot be ranked across currencies without manual exchange-rate conversion.`;
  } else if (hasMixedUnits) {
    comparisonWarning =
      'Mixed units detected across priced quotes. Standardize units before comparing totals directly.';
  }

  const canRankByPrice = !hasMixedCurrencies && !hasMixedUnits && pricedItems.length >= 2;

  if (canRankByPrice) {
    let best = pricedItems[0];
    for (let i = 1; i < pricedItems.length; i += 1) {
      const candidate = pricedItems[i];
      if ((candidate.comparableTotal as number) < (best.comparableTotal as number)) {
        best = candidate;
      }
    }
    lowestComparableId = best.quote.id;
    lowestComparableTotal = best.comparableTotal;
    lowestComparableCurrency = best.currencyNormalized;
  }

  const items: AnalyzedSupplierQuote[] = prelim.map((item) => ({
    ...item,
    isLowestComparable: lowestComparableId !== null && item.quote.id === lowestComparableId,
  }));

  return {
    items,
    currencies,
    hasMixedCurrencies,
    hasMixedUnits,
    comparableCount: pricedItems.length,
    lowestComparableId,
    lowestComparableTotal,
    lowestComparableCurrency,
    canRankByPrice,
    comparisonWarning,
    disclaimer: QUOTE_COMPARISON_DISCLAIMER,
  };
}
