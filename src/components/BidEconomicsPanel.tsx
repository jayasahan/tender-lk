import { useState } from 'react';
import { Calculator, Copy, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import type { BidEconomicsCostItem, BidEconomicsModel, BidEconomicsScenario } from '../types/tender';
import {
  calculateBidEconomics,
  createDefaultBidEconomicsModel,
  createDefaultBidScenario,
} from '../lib/bidEconomics';
import { formatCurrency } from '../lib/format';

interface BidEconomicsPanelProps {
  tenderId: string;
  defaultCurrency?: string;
  model: BidEconomicsModel | null;
  onSaveModel: (model: BidEconomicsModel) => void;
}

export function BidEconomicsPanel({
  tenderId,
  defaultCurrency = 'LKR',
  model,
  onSaveModel,
}: BidEconomicsPanelProps) {
  const [newCostLabel, setNewCostLabel] = useState('');
  const currentModel = model ?? createDefaultBidEconomicsModel(tenderId, defaultCurrency);
  const activeScenario =
    currentModel.scenarios.find((s) => s.id === currentModel.activeScenarioId) ??
    currentModel.scenarios[0];

  const calc = calculateBidEconomics(activeScenario);

  const updateModel = (patch: Partial<BidEconomicsModel>) => {
    onSaveModel({
      ...currentModel,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateScenario = (patch: Partial<BidEconomicsScenario>) => {
    const nextScenarios = currentModel.scenarios.map((sc) =>
      sc.id === activeScenario.id ? { ...sc, ...patch } : sc,
    );
    updateModel({ scenarios: nextScenarios });
  };

  const updateCostItem = (id: string, patch: Partial<BidEconomicsCostItem>) => {
    updateScenario({
      costItems: activeScenario.costItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    });
  };

  const handleAddCostItem = () => {
    const label = newCostLabel.trim();
    if (!label) return;
    updateScenario({
      costItems: [
        ...activeScenario.costItems,
        {
          id: `c-${Date.now()}`,
          label,
          amount: null,
          category: 'other',
        },
      ],
    });
    setNewCostLabel('');
  };

  const handleAddScenario = () => {
    if (currentModel.scenarios.length >= 3) return;
    const next = createDefaultBidScenario(
      `Scenario ${currentModel.scenarios.length + 1}`,
      activeScenario.currency,
    );
    updateModel({
      scenarios: [...currentModel.scenarios, next],
      activeScenarioId: next.id,
    });
  };

  const handleCloneScenario = () => {
    if (currentModel.scenarios.length >= 3) return;
    const clone: BidEconomicsScenario = {
      ...activeScenario,
      id: `sc-${Date.now()}`,
      name: `${activeScenario.name} (Copy)`,
      costItems: activeScenario.costItems.map((c) => ({ ...c })),
    };
    updateModel({
      scenarios: [...currentModel.scenarios, clone],
      activeScenarioId: clone.id,
    });
  };

  const handleDeleteScenario = (id: string) => {
    if (currentModel.scenarios.length <= 1) return;
    const next = currentModel.scenarios.filter((s) => s.id !== id);
    updateModel({
      scenarios: next,
      activeScenarioId: next[0].id,
    });
  };

  const toNum = (raw: string): number | null => {
    if (raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  return (
    <section className="surface surface-padded" style={{ marginTop: 18 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Calculator size={17} color="var(--brand)" /> Private Bid Profitability &amp; Cashflow
          </h2>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
            Stored strictly on this device (IndexedDB). Excluded from GitHub &amp; excluded from Gemini unless you explicitly opt in.
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {currentModel.scenarios.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`btn btn-sm ${sc.id === activeScenario.id ? 'btn-primary' : ''}`}
              onClick={() => updateModel({ activeScenarioId: sc.id })}
            >
              {sc.name}
            </button>
          ))}
          {currentModel.scenarios.length < 3 && (
            <>
              <button type="button" className="btn btn-sm" onClick={handleCloneScenario} title="Clone current scenario">
                <Copy size={13} /> Clone
              </button>
              <button type="button" className="btn btn-sm" onClick={handleAddScenario}>
                <Plus size={13} /> Scenario
              </button>
            </>
          )}
          {currentModel.scenarios.length > 1 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="Delete active scenario"
              onClick={() => handleDeleteScenario(activeScenario.id)}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
        <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Total Expenses</div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{formatCurrency(calc.totalExpenses, activeScenario.currency)}</div>
        </div>
        <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Break-Even Bid</div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{formatCurrency(calc.breakEvenBid, activeScenario.currency)}</div>
        </div>
        <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Est. Gross Margin</div>
          <div
            style={{
              fontSize: 17,
              fontWeight: 700,
              color:
                calc.grossMargin === null
                  ? undefined
                  : calc.grossMargin >= 0
                    ? 'var(--status-ok)'
                    : 'var(--status-danger)',
            }}
          >
            {calc.grossMargin !== null
              ? `${formatCurrency(calc.grossMargin, activeScenario.currency)} (${calc.grossMarginPct}%)`
              : '—'}
          </div>
        </div>
        <div style={{ padding: 10, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Peak Cash Outlay</div>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{formatCurrency(calc.peakCashOutlayEstimate, activeScenario.currency)}</div>
          <div style={{ fontSize: 10.5, color: 'var(--text-tertiary)' }}>Incl. refundable securities</div>
        </div>
      </div>

      {/* Top Inputs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10, marginBottom: 14 }}>
        <div>
          <label className="field-label" htmlFor="be-name">Scenario Name</label>
          <input
            id="be-name"
            type="text"
            className="field-input"
            style={{ width: '100%' }}
            value={activeScenario.name}
            onChange={(e) => updateScenario({ name: e.target.value })}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="be-curr">Currency</label>
          <select
            id="be-curr"
            className="field-select"
            style={{ width: '100%' }}
            value={activeScenario.currency}
            onChange={(e) => updateScenario({ currency: e.target.value })}
          >
            <option value="LKR">LKR</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="be-bid">Proposed Bid Price ({activeScenario.currency})</label>
          <input
            id="be-bid"
            type="number"
            min={0}
            className="field-input"
            style={{ width: '100%' }}
            placeholder="Enter bid amount"
            value={activeScenario.proposedBidAmount ?? ''}
            onChange={(e) => updateScenario({ proposedBidAmount: toNum(e.target.value) })}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="be-cont">Contingency (%)</label>
          <input
            id="be-cont"
            type="number"
            min={0}
            max={100}
            step={0.5}
            className="field-input"
            style={{ width: '100%' }}
            placeholder="0"
            value={activeScenario.contingencyPct ?? ''}
            onChange={(e) => updateScenario({ contingencyPct: toNum(e.target.value) })}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="be-tax">Tax / VAT % (User-Entered Only)</label>
          <input
            id="be-tax"
            type="number"
            min={0}
            max={100}
            step={0.5}
            className="field-input"
            style={{ width: '100%' }}
            placeholder="Blank = 0%"
            value={activeScenario.taxPct ?? ''}
            onChange={(e) => updateScenario({ taxPct: toNum(e.target.value) })}
          />
        </div>
      </div>

      {/* Cost Line Items */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
          Direct Cost Line Items (Expenses) — Subtotal: {formatCurrency(calc.directCostSubtotal, activeScenario.currency)}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {activeScenario.costItems.map((item) => (
            <div key={item.id} style={{ display: 'grid', gridTemplateColumns: '1fr 160px auto', gap: 8, alignItems: 'center' }}>
              <input
                type="text"
                className="field-input"
                aria-label={`Cost label ${item.label}`}
                value={item.label}
                onChange={(e) => updateCostItem(item.id, { label: e.target.value })}
              />
              <input
                type="number"
                min={0}
                className="field-input"
                placeholder="0"
                aria-label={`Cost amount for ${item.label}`}
                value={item.amount ?? ''}
                onChange={(e) => updateCostItem(item.id, { amount: toNum(e.target.value) })}
              />
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                aria-label={`Remove ${item.label}`}
                onClick={() => updateScenario({ costItems: activeScenario.costItems.filter((c) => c.id !== item.id) })}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <input
            type="text"
            className="field-input"
            style={{ flex: 1 }}
            placeholder="Add custom cost line item (e.g. Customs clearance, Insurance)"
            value={newCostLabel}
            onChange={(e) => setNewCostLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddCostItem();
            }}
          />
          <button type="button" className="btn btn-sm" onClick={handleAddCostItem}>
            <Plus size={13} /> Add Item
          </button>
        </div>
      </div>

      {/* Visually Separate Refundable Securities & Working Capital */}
      <div
        style={{
          padding: 12,
          borderRadius: 'var(--radius-sm)',
          background: 'var(--brand-soft)',
          border: '1px solid var(--border-hairline)',
          marginBottom: 10,
        }}
      >
        <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
          <ShieldAlert size={14} color="var(--brand)" /> Refundable Securities &amp; Cashflow (Tracked Separately From Expenses)
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
          Total tied-up refundable funds: <strong>{formatCurrency(calc.totalRefundableSecurities, activeScenario.currency)}</strong> (NOT added into P&amp;L expenses so margins are never distorted).
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          <div>
            <label className="field-label" htmlFor="be-bsec">Bid Security</label>
            <input id="be-bsec" type="number" min={0} className="field-input" style={{ width: '100%' }} value={activeScenario.bidSecurityAmount ?? ''} onChange={(e) => updateScenario({ bidSecurityAmount: toNum(e.target.value) })} />
          </div>
          <div>
            <label className="field-label" htmlFor="be-psec">Performance Security</label>
            <input id="be-psec" type="number" min={0} className="field-input" style={{ width: '100%' }} value={activeScenario.performanceSecurityAmount ?? ''} onChange={(e) => updateScenario({ performanceSecurityAmount: toNum(e.target.value) })} />
          </div>
          <div>
            <label className="field-label" htmlFor="be-ret">Retention Amount</label>
            <input id="be-ret" type="number" min={0} className="field-input" style={{ width: '100%' }} value={activeScenario.retentionAmount ?? ''} onChange={(e) => updateScenario({ retentionAmount: toNum(e.target.value) })} />
          </div>
          <div>
            <label className="field-label" htmlFor="be-sdays">Security Tie-Up Days</label>
            <input id="be-sdays" type="number" min={0} className="field-input" style={{ width: '100%' }} value={activeScenario.securityCashflowDays ?? ''} onChange={(e) => updateScenario({ securityCashflowDays: toNum(e.target.value) })} />
          </div>
          <div>
            <label className="field-label" htmlFor="be-pdays">Payment Cycle Days</label>
            <input id="be-pdays" type="number" min={0} className="field-input" style={{ width: '100%' }} value={activeScenario.paymentDelayDays ?? ''} onChange={(e) => updateScenario({ paymentDelayDays: toNum(e.target.value) })} />
          </div>
        </div>
      </div>

      {calc.notes.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, color: 'var(--text-secondary)' }}>
          {calc.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
