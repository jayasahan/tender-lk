import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Package,
  Plus,
  ShieldAlert,
  Star,
  Trash2,
} from 'lucide-react';
import type { SupplierQuote } from '../types/tender';
import { formatCurrency } from '../lib/format';
import { analyzeSupplierQuotes } from '../lib/quoteComparison';

export interface SupplierQuoteMatrixProps {
  quotes: SupplierQuote[];
  defaultCurrency?: string;
  onChange: (nextQuotes: SupplierQuote[]) => void;
  onApplyToEconomics?: (quote: SupplierQuote, total: number) => void;
}

const MISSING_FIELD_LABELS: Record<string, string> = {
  amount: 'Unit price',
  deliveryCharge: 'Delivery',
  leadTimeDays: 'Lead time',
  warranty: 'Warranty',
  paymentTerms: 'Payment terms',
  validityDate: 'Validity date',
};

const EMPTY_FORM = (currency: string) => ({
  supplierName: '',
  itemOrScope: '',
  amount: '',
  currency,
  quantity: '1',
  unit: 'unit',
  deliveryCharge: '',
  additionalCosts: '',
  leadTimeDays: '',
  warranty: '',
  paymentTerms: '',
  validityDate: '',
  notes: '',
  selected: false,
});

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function SupplierQuoteMatrix({
  quotes,
  defaultCurrency = 'LKR',
  onChange,
  onApplyToEconomics,
}: SupplierQuoteMatrixProps) {
  const [form, setForm] = useState(() => EMPTY_FORM(defaultCurrency));
  const [showAddForm, setShowAddForm] = useState(quotes.length === 0);

  const analysis = useMemo(() => analyzeSupplierQuotes(quotes), [quotes]);

  const handleAddQuote = (e: React.FormEvent) => {
    e.preventDefault();
    const supplierName = form.supplierName.trim();
    if (!supplierName) return;

    const nextQuote: SupplierQuote = {
      id: `sq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      supplierName,
      itemOrScope: form.itemOrScope.trim() || 'General supply / scope',
      amount: parseOptionalNumber(form.amount),
      currency: (form.currency.trim() || defaultCurrency).toUpperCase(),
      quantity: parseOptionalNumber(form.quantity),
      unit: form.unit.trim() || 'unit',
      deliveryCharge: parseOptionalNumber(form.deliveryCharge),
      additionalCosts: parseOptionalNumber(form.additionalCosts),
      leadTimeDays: parseOptionalNumber(form.leadTimeDays),
      warranty: form.warranty.trim() || undefined,
      paymentTerms: form.paymentTerms.trim() || undefined,
      validityDate: form.validityDate.trim() || null,
      notes: form.notes.trim(),
      selected: form.selected,
    };

    onChange([...quotes, nextQuote]);
    setForm(EMPTY_FORM(defaultCurrency));
    setShowAddForm(false);
  };

  const handleToggleSelected = (id: string) => {
    onChange(
      quotes.map((q) => (q.id === id ? { ...q, selected: !q.selected } : q)),
    );
  };

  const handleDelete = (id: string) => {
    onChange(quotes.filter((q) => q.id !== id));
  };

  return (
    <section className="surface surface-padded" style={{ marginTop: 18 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: 17,
              fontFamily: 'var(--font-display)',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <Package size={17} color="var(--brand)" /> Private Supplier Quotation Matrix
          </h2>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
            Stored strictly on this device. Compare landed supplier totals before finalizing your bid economics.
          </div>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => setShowAddForm((prev) => !prev)}
        >
          <Plus size={14} /> {showAddForm ? 'Hide Quote Form' : 'Add Supplier Quote'}
        </button>
      </div>

      {analysis.comparisonWarning && (
        <div className="banner banner-warn" role="alert" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5 }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{analysis.comparisonWarning}</span>
          </div>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddQuote}
          style={{
            background: 'var(--bg-canvas)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 14,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 10,
              marginBottom: 10,
            }}
          >
            <div>
              <label className="field-label" htmlFor="sq-supplier">
                Supplier Name *
              </label>
              <input
                id="sq-supplier"
                className="field-input"
                required
                placeholder="e.g., Lanka Industrial Supplies"
                value={form.supplierName}
                onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-scope">
                Item / Scope
              </label>
              <input
                id="sq-scope"
                className="field-input"
                placeholder="e.g., 4x Baggage Tractors"
                value={form.itemOrScope}
                onChange={(e) => setForm({ ...form, itemOrScope: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-amount">
                Unit Amount
              </label>
              <input
                id="sq-amount"
                type="number"
                min="0"
                step="any"
                className="field-input"
                placeholder="0.00"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-currency">
                Currency
              </label>
              <select
                id="sq-currency"
                className="field-select"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                <option value="LKR">LKR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="JPY">JPY</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="sq-qty">
                Quantity
              </label>
              <input
                id="sq-qty"
                type="number"
                min="0"
                step="any"
                className="field-input"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-unit">
                Unit
              </label>
              <input
                id="sq-unit"
                className="field-input"
                placeholder="unit / lot / kg"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-delivery">
                Delivery Charge
              </label>
              <input
                id="sq-delivery"
                type="number"
                min="0"
                step="any"
                className="field-input"
                placeholder="Optional"
                value={form.deliveryCharge}
                onChange={(e) => setForm({ ...form, deliveryCharge: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-additional">
                Additional Costs
              </label>
              <input
                id="sq-additional"
                type="number"
                min="0"
                step="any"
                className="field-input"
                placeholder="Duties / install"
                value={form.additionalCosts}
                onChange={(e) => setForm({ ...form, additionalCosts: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-lead">
                Lead Time (Days)
              </label>
              <input
                id="sq-lead"
                type="number"
                min="0"
                className="field-input"
                placeholder="e.g., 21"
                value={form.leadTimeDays}
                onChange={(e) => setForm({ ...form, leadTimeDays: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-warranty">
                Warranty
              </label>
              <input
                id="sq-warranty"
                className="field-input"
                placeholder="e.g., 24 months"
                value={form.warranty}
                onChange={(e) => setForm({ ...form, warranty: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-payment">
                Payment Terms
              </label>
              <input
                id="sq-payment"
                className="field-input"
                placeholder="e.g., 30 days credit"
                value={form.paymentTerms}
                onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sq-validity">
                Validity Date
              </label>
              <input
                id="sq-validity"
                type="date"
                className="field-input"
                value={form.validityDate}
                onChange={(e) => setForm({ ...form, validityDate: e.target.value })}
              />
            </div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <label className="field-label" htmlFor="sq-notes">
              Commercial / Technical Notes
            </label>
            <input
              id="sq-notes"
              className="field-input"
              placeholder="Brand, spec deviations, stock confirmation..."
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.selected}
                onChange={(e) => setForm({ ...form, selected: e.target.checked })}
              />
              Mark as shortlisted quote
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-sm btn-primary">
                Save Quote Locally
              </button>
            </div>
          </div>
        </form>
      )}

      {analysis.items.length === 0 ? (
        <div
          style={{
            padding: '18px 14px',
            borderRadius: 10,
            border: '1px dashed var(--border)',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: 13,
          }}
        >
          No supplier quotes recorded yet. Add quotes from vendors to compare landed costs, lead times, and missing commercial terms.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '8px 6px' }}>Supplier &amp; Scope</th>
                <th style={{ padding: '8px 6px' }}>Unit &times; Qty</th>
                <th style={{ padding: '8px 6px' }}>Extras</th>
                <th style={{ padding: '8px 6px' }}>Comparable Total</th>
                <th style={{ padding: '8px 6px' }}>Terms &amp; Gaps</th>
                <th style={{ padding: '8px 6px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {analysis.items.map(({ quote, comparableTotal, currencyNormalized, missingFields, isLowestComparable }) => (
                <tr
                  key={quote.id}
                  style={{
                    borderBottom: '1px solid var(--border)',
                    background: quote.selected ? 'color-mix(in srgb, var(--brand) 6%, transparent)' : 'transparent',
                  }}
                >
                  <td style={{ padding: '10px 6px', verticalAlign: 'top' }}>
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span>{quote.supplierName}</span>
                      {quote.selected && (
                        <span className="badge badge-ok" style={{ fontSize: 10.5 }}>
                          <CheckCircle2 size={11} /> Shortlisted
                        </span>
                      )}
                      {isLowestComparable && (
                        <span className="badge badge-brand" style={{ fontSize: 10.5 }}>
                          Lowest Comparable
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {quote.itemOrScope}
                    </div>
                    {quote.notes && (
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                        {quote.notes}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '10px 6px', verticalAlign: 'top', whiteSpace: 'nowrap' }}>
                    {quote.amount !== null ? (
                      <>
                        <div>{formatCurrency(quote.amount, currencyNormalized)}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          &times; {quote.quantity ?? 1} {quote.unit || 'unit'}
                        </div>
                      </>
                    ) : (
                      <span style={{ color: 'var(--text-secondary)' }}>Pending price</span>
                    )}
                  </td>
                  <td style={{ padding: '10px 6px', verticalAlign: 'top', fontSize: 11.5 }}>
                    <div>
                      Delivery:{' '}
                      {quote.deliveryCharge !== undefined && quote.deliveryCharge !== null
                        ? formatCurrency(quote.deliveryCharge, currencyNormalized)
                        : '—'}
                    </div>
                    <div>
                      Other:{' '}
                      {quote.additionalCosts !== undefined && quote.additionalCosts !== null
                        ? formatCurrency(quote.additionalCosts, currencyNormalized)
                        : '—'}
                    </div>
                  </td>
                  <td style={{ padding: '10px 6px', verticalAlign: 'top', fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {comparableTotal !== null ? (
                      formatCurrency(comparableTotal, currencyNormalized)
                    ) : (
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: '10px 6px', verticalAlign: 'top', maxWidth: 220 }}>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {quote.leadTimeDays !== null && <span>Lead: {quote.leadTimeDays}d &middot; </span>}
                      {quote.warranty && <span>Warranty: {quote.warranty} &middot; </span>}
                      {quote.paymentTerms && <span>Pay: {quote.paymentTerms} &middot; </span>}
                      {quote.validityDate && <span>Valid: {quote.validityDate}</span>}
                    </div>
                    {missingFields.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                        {missingFields.map((field) => (
                          <span
                            key={field}
                            className="badge"
                            style={{
                              fontSize: 10,
                              background: 'var(--bg-canvas)',
                              border: '1px solid var(--border)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            Missing: {MISSING_FIELD_LABELS[field] ?? field}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '10px 6px', verticalAlign: 'top', textAlign: 'right' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                      {onApplyToEconomics && comparableTotal !== null && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onApplyToEconomics(quote, comparableTotal)}
                        >
                          <Calculator size={13} /> Use in Profitability Calculator
                        </button>
                      )}
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => handleToggleSelected(quote.id)}
                          aria-label={quote.selected ? 'Remove from shortlist' : 'Shortlist quote'}
                        >
                          <Star size={13} fill={quote.selected ? 'currentColor' : 'none'} />
                          {quote.selected ? 'Shortlisted' : 'Shortlist'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => handleDelete(quote.id)}
                          aria-label={`Delete quote from ${quote.supplierName}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div
        style={{
          marginTop: 12,
          padding: '8px 10px',
          borderRadius: 8,
          background: 'var(--bg-canvas)',
          fontSize: 11.5,
          color: 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: 7,
        }}
      >
        <ShieldAlert size={14} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>{analysis.disclaimer}</span>
      </div>
    </section>
  );
}
