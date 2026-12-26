import { useMemo, useState } from 'react';
import {
  Award,
  ExternalLink,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import type { ContractAward } from '../types/tender';
import { ALL_PROVINCE_NAMES } from '../lib/sriLankaGeography';
import { formatColomboDate, formatCurrency } from '../lib/format';

interface ContractAwardsPageProps {
  items: ContractAward[];
  loading: boolean;
  onAskGeminiAward: (award: ContractAward) => void;
}

export function ContractAwardsPage({
  items,
  loading,
  onAskGeminiAward,
}: ContractAwardsPageProps) {
  const [query, setQuery] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [visibleLimit, setVisibleLimit] = useState(30);

  const categories = useMemo(
    () => Array.from(new Set(items.map((i) => i.category))).sort(),
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (provinceFilter !== 'all' && item.province !== provinceFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.procuringEntity} ${item.awardedSupplier ?? ''} ${item.referenceNumber ?? ''} ${item.category} ${item.district ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, query, provinceFilter, categoryFilter]);

  const topEntities = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of items) {
      const key = i.procuringEntity;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [items]);

  const usdDisclosedTotal = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const i of items) {
      if (i.awardValue.currency === 'USD' && typeof i.awardValue.amount === 'number') {
        sum += i.awardValue.amount;
        count++;
      }
    }
    return { sum, count };
  }, [items]);

  const maxEntityCount = topEntities[0]?.[1] ?? 1;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // Historical Market Intelligence</div>
          <h1 className="page-title">Contract Awards</h1>
          <p className="page-subtitle">
            Publicly disclosed Sri Lankan procurement awards — track winning suppliers, active agencies, recurring requirements, and disclosed contract values.
          </p>
        </div>
        <span className="badge badge-brand">
          <Award size={12} style={{ marginRight: 4 }} />
          {items.length} Disclosed Awards
        </span>
      </div>

      <div className="banner banner-warn" style={{ marginBottom: 16 }}>
        <span style={{ fontSize: 12.5 }}>
          <strong>Incomplete Coverage Disclosure:</strong> This dataset reflects publicly disclosed contract awards from active verified sources only (primarily World Bank Sri Lanka &amp; institutional award notices). It is NOT an exhaustive registry of all Government of Sri Lanka contracts. Disclosed values are shown strictly where officially published.
        </span>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 18 }}>
        <div className="kpi-card">
          <span className="kpi-label">Disclosed Awards</span>
          <span className="kpi-value">{items.length}</span>
          <span className="kpi-meta">Verified public records</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Awarding Agencies</span>
          <span className="kpi-value">{new Set(items.map((i) => i.procuringEntity)).size}</span>
          <span className="kpi-meta">Distinct procuring entities</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Disclosed USD Sum</span>
          <span className="kpi-value" style={{ fontSize: 22 }}>
            {usdDisclosedTotal.count > 0
              ? `$${(usdDisclosedTotal.sum / 1_000_000).toFixed(1)}M`
              : '—'}
          </span>
          <span className="kpi-meta">Across {usdDisclosedTotal.count} USD-priced notice(s)</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Categories Covered</span>
          <span className="kpi-value">{categories.length}</span>
          <span className="kpi-meta">Recurring demand sectors</span>
        </div>
      </div>

      {topEntities.length > 0 && (
        <section className="surface surface-padded" style={{ marginBottom: 18 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 15, fontFamily: 'var(--font-display)' }}>
            Most Frequent Awarding Institutions (Disclosed Subset)
          </h2>
          <div className="category-bars">
            {topEntities.map(([name, count]) => (
              <div key={name} className="category-bar-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5 }}>
                  <span
                    title={name}
                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, flex: 1 }}
                  >
                    {name}
                  </span>
                  <strong style={{ flexShrink: 0 }}>{count}</strong>
                </div>
                <div className="category-bar-track">
                  <div className="category-bar-fill" style={{ width: `${Math.max(8, Math.round((count / maxEntityCount) * 100))}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="surface filter-bar" style={{ marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input
            className="field-input"
            style={{ width: '100%', paddingLeft: 32 }}
            placeholder="Search contract, supplier, ministry, reference..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="field-select" aria-label="Filter awards by province" value={provinceFilter} onChange={(e) => setProvinceFilter(e.target.value)}>
          <option value="all">All Provinces</option>
          <option value="National / All Island">National / All Island</option>
          {ALL_PROVINCE_NAMES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
        <select className="field-select" aria-label="Filter awards by category" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 36 }}>
          Loading contract award intelligence…
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 36, color: 'var(--text-secondary)' }}>
          No disclosed contract awards match your filters.
        </div>
      ) : (
        <>
          <div className="surface table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Contract &amp; Institution</th>
                  <th>Winning Supplier</th>
                  <th>Disclosed Value</th>
                  <th>Category</th>
                  <th>Award Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, visibleLimit).map((a) => (
                  <tr key={a.id}>
                    <td style={{ maxWidth: 340 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{a.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {a.procuringEntity}
                        {a.referenceNumber ? ` · ${a.referenceNumber}` : ''}
                      </div>
                      {(a.district || a.province) && (
                        <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 3 }}>
                          <MapPin size={11} /> {a.district ? `${a.district}, ${a.province ?? ''}` : a.province}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: 12.5 }}>
                      {a.awardedSupplier || <span style={{ color: 'var(--text-tertiary)' }}>See official notice</span>}
                      {a.supplierCountry && <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{a.supplierCountry}</div>}
                    </td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 600 }}>
                      {a.awardValue.raw
                        ? formatCurrency(a.awardValue.amount, a.awardValue.currency, a.awardValue.raw)
                        : <span style={{ color: 'var(--text-tertiary)', fontWeight: 400 }}>Not disclosed</span>}
                    </td>
                    <td style={{ fontSize: 12.5 }}>{a.category}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>{formatColomboDate(a.awardDate || a.publishedAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-ai btn-sm" onClick={() => onAskGeminiAward(a)}>
                          <Sparkles size={13} />
                        </button>
                        <a className="btn btn-sm" href={a.sourceUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink size={13} />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > visibleLimit && (
            <div style={{ textAlign: 'center', marginTop: 18 }}>
              <button type="button" className="btn" onClick={() => setVisibleLimit((n) => n + 30)}>
                Load more ({filtered.length - visibleLimit} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
