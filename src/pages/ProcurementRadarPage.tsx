import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  ExternalLink,
  FileText,
  MapPin,
  Radar,
  Search,
  Sparkles,
} from 'lucide-react';
import type { PlannedProcurement } from '../types/tender';
import { ALL_PROVINCE_NAMES } from '../lib/sriLankaGeography';
import { formatCurrency } from '../lib/format';

interface ProcurementRadarPageProps {
  items: PlannedProcurement[];
  loading: boolean;
  onAskGeminiPlan: (plan: PlannedProcurement) => void;
  onToast: (msg: string) => void;
}

const WATCH_KEY = 'tender-lk-watched-plans';

function loadWatchedPlans(): string[] {
  try {
    const raw = localStorage.getItem(WATCH_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function ProcurementRadarPage({
  items,
  loading,
  onAskGeminiPlan,
  onToast,
}: ProcurementRadarPageProps) {
  const [query, setQuery] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [onlyWatched, setOnlyWatched] = useState(false);
  const [watchedIds, setWatchedIds] = useState<string[]>(loadWatchedPlans);
  const [visibleLimit, setVisibleLimit] = useState(30);

  const toggleWatch = (id: string) => {
    setWatchedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(WATCH_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      onToast(next.includes(id) ? 'Added procurement plan to local watchlist.' : 'Removed plan from watchlist.');
      return next;
    });
  };

  const years = useMemo(
    () => Array.from(new Set(items.map((i) => i.fiscalYear).filter(Boolean) as string[])).sort().reverse(),
    [items],
  );
  const planTypes = useMemo(() => Array.from(new Set(items.map((i) => i.planType))).sort(), [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (provinceFilter !== 'all' && item.province !== provinceFilter) return false;
      if (yearFilter !== 'all' && item.fiscalYear !== yearFilter) return false;
      if (typeFilter !== 'all' && item.planType !== typeFilter) return false;
      if (onlyWatched && !watchedIds.includes(item.id)) return false;
      if (q) {
        const hay = `${item.title} ${item.procuringEntity} ${item.category} ${item.district ?? ''} ${item.province ?? ''} ${item.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, query, provinceFilter, yearFilter, typeFilter, onlyWatched, watchedIds]);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // Upcoming Opportunity Intelligence</div>
          <h1 className="page-title">Procurement Radar</h1>
          <p className="page-subtitle">
            Official Master Procurement Plans (ePMS) and General Procurement Notices (World Bank) — kept strictly separate from live bidding invitations.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="badge badge-brand">
            <Radar size={12} style={{ marginRight: 4 }} />
            {items.length} Planned Items
          </span>
          <span className="badge badge-muted">{watchedIds.length} Watched Locally</span>
        </div>
      </div>

      <div className="banner banner-info" style={{ marginBottom: 16 }}>
        <span style={{ fontSize: 13 }}>
          <strong>Not Yet Open for Bidding:</strong> Procurement plans represent upcoming government budgets and future tenders. Use them to prepare specifications, CIDA/vendor registrations, and partnerships early.
        </span>
      </div>

      <div className="surface filter-bar" style={{ marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input
            className="field-input"
            style={{ width: '100%', paddingLeft: 32 }}
            placeholder="Search ministry, hospital, project, district..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <select className="field-select" aria-label="Filter plans by province" value={provinceFilter} onChange={(e) => setProvinceFilter(e.target.value)}>
          <option value="all">All Provinces</option>
          <option value="National / All Island">National / All Island</option>
          {ALL_PROVINCE_NAMES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <select className="field-select" aria-label="Filter plans by fiscal year" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
          <option value="all">All Years</option>
          {years.map((y) => (
            <option key={y} value={y}>FY {y}</option>
          ))}
        </select>

        <select className="field-select" aria-label="Filter plans by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="all">All Plan Types</option>
          {planTypes.map((pt) => (
            <option key={pt} value={pt}>{pt}</option>
          ))}
        </select>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={onlyWatched} onChange={(e) => setOnlyWatched(e.target.checked)} />
          Watched Only
        </label>
      </div>

      {loading ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 36 }}>
          Loading official procurement plans…
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 36, color: 'var(--text-secondary)' }}>
          No planned procurements match your filters.
        </div>
      ) : (
        <>
          <div className="tender-grid">
            {filtered.slice(0, visibleLimit).map((item) => {
              const watched = watchedIds.includes(item.id);
              return (
                <article key={item.id} className="tender-card" aria-label={item.title}>
                  <div className="tender-card-top">
                    <div className="tender-meta-row">
                      <span className="badge badge-warn">Planned · Not Open</span>
                      <span className="badge badge-muted">{item.planType}</span>
                      {item.fiscalYear && <span className="badge badge-brand">FY {item.fiscalYear}</span>}
                    </div>
                  </div>
                  <div>
                    <h3 className="tender-title" style={{ cursor: 'default' }}>{item.title}</h3>
                    <div className="tender-entity" style={{ marginTop: 4 }}>
                      {item.procuringEntity}
                    </div>
                  </div>
                  <p className="tender-summary">{item.summary}</p>
                  <div className="tender-facts-strip">
                    <span className="tender-fact">
                      <CalendarClock size={13} /> {item.expectedTimeline || 'See plan PDF'}
                    </span>
                    <span className="tender-fact">{item.category}</span>
                    {(item.district || item.province) && (
                      <span className="tender-fact">
                        <MapPin size={13} /> {item.district ? `${item.district}, ${item.province ?? ''}` : item.province}
                      </span>
                    )}
                    {item.estimatedBudget.raw && (
                      <span className="tender-fact">
                        {formatCurrency(item.estimatedBudget.amount, item.estimatedBudget.currency, item.estimatedBudget.raw)}
                      </span>
                    )}
                  </div>
                  <div className="tender-actions">
                    <div className="tender-actions-left">
                      <button
                        type="button"
                        className={`btn btn-icon ${watched ? 'btn-primary' : ''}`}
                        aria-label={watched ? 'Remove plan from watchlist' : 'Watch procurement plan'}
                        onClick={() => toggleWatch(item.id)}
                      >
                        {watched ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                      </button>
                    </div>
                    <div className="tender-actions-right">
                      <button
                        type="button"
                        className="btn btn-ai btn-sm"
                        onClick={() => onAskGeminiPlan(item)}
                      >
                        <Sparkles size={13} /> Prep Guide
                      </button>
                      <a
                        className="btn btn-sm"
                        href={item.documentUrl || item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <FileText size={13} /> Plan PDF <ExternalLink size={11} />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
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
