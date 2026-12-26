import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Filter,
  GitCompare,
  LayoutGrid,
  Sparkles,
  Table as TableIcon,
  X,
} from 'lucide-react';
import type {
  BusinessProfile,
  RelevanceEvaluation,
  TenderRecord,
  UserTenderState,
} from '../types/tender';
import { ALL_PROVINCE_NAMES, DISTRICT_TO_PROVINCE, PROVINCE_TO_DISTRICTS } from '../lib/sriLankaGeography';
import { formatColomboDate, formatCountdown } from '../lib/format';
import { sourceShortLabel, statusBadgeClass, TenderCard } from '../components/TenderCard';
import { SlidingTabs } from '../components/SlidingTabs';

interface ExplorePageProps {
  tenders: TenderRecord[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  viewMode: 'cards' | 'table';
  onViewModeChange: (m: 'cards' | 'table') => void;
  initialProvince?: string;
  initialDistrict?: string;
  initialStatus?: string;
  initialNoticeType?: string;
  userStates: Record<string, UserTenderState>;
  relevanceMap: Record<string, RelevanceEvaluation | null>;
  activeProfile: BusinessProfile | null;
  compareIds: string[];
  onOpenTender: (id: string) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tenders: TenderRecord[]) => void;
  onCrawlPromise: () => void;
}

export function ExplorePage({
  tenders,
  searchQuery,
  onSearchChange,
  viewMode,
  onViewModeChange,
  initialProvince,
  initialDistrict,
  initialStatus,
  initialNoticeType,
  userStates,
  relevanceMap,
  activeProfile,
  compareIds,
  onOpenTender,
  onToggleSave,
  onToggleCompare,
  onShare,
  onAskGemini,
  onCrawlPromise,
}: ExplorePageProps) {
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus || 'all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [provinceFilter, setProvinceFilter] = useState<string>(initialProvince || 'all');
  const [districtFilter, setDistrictFilter] = useState<string>(initialDistrict || 'all');
  const [noticeTypeFilter, setNoticeTypeFilter] = useState<string>(initialNoticeType || 'all');
  const [fundingFilter, setFundingFilter] = useState<string>('all');
  const [onlyDocs, setOnlyDocs] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const [onlyRelevant, setOnlyRelevant] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'deadline' | 'relevance' | 'entity'>('newest');
  const [showMoreFilters, setShowMoreFilters] = useState(Boolean(initialProvince || initialDistrict || initialNoticeType));
  const [visibleLimit, setVisibleLimit] = useState(24);

  useEffect(() => {
    if (initialProvince) setProvinceFilter(initialProvince);
    if (initialDistrict) setDistrictFilter(initialDistrict);
    if (initialStatus) setStatusFilter(initialStatus);
    if (initialNoticeType) setNoticeTypeFilter(initialNoticeType);
    if (initialProvince || initialDistrict || initialNoticeType) setShowMoreFilters(true);
  }, [initialProvince, initialDistrict, initialStatus, initialNoticeType]);

  const categories = useMemo(
    () => Array.from(new Set(tenders.map((t) => t.category))).sort(),
    [tenders],
  );
  const sourceOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tenders) {
      if (!map.has(t.sourceSystem)) {
        map.set(t.sourceSystem, sourceShortLabel(t.sourceSystem, t.sourceLabel));
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [tenders]);

  const districts = useMemo(() => {
    if (provinceFilter !== 'all' && PROVINCE_TO_DISTRICTS[provinceFilter]) {
      return PROVINCE_TO_DISTRICTS[provinceFilter];
    }
    return Array.from(new Set(tenders.map((t) => t.district).filter(Boolean) as string[])).sort();
  }, [tenders, provinceFilter]);

  const noticeTypes = useMemo(
    () => Array.from(new Set(tenders.map((t) => t.noticeType).filter(Boolean) as string[])).sort(),
    [tenders],
  );

  const fundingSources = useMemo(
    () => Array.from(new Set(tenders.map((t) => t.fundingSource).filter(Boolean) as string[])).sort(),
    [tenders],
  );

  const quickStatusChips = useMemo(() => {
    let open = 0;
    let closingSoon = 0;
    let amended = 0;
    let closed = 0;
    for (const t of tenders) {
      if (t.status === 'active' || t.status === 'closing-soon') open += 1;
      if (t.status === 'closing-soon') closingSoon += 1;
      if (t.status === 'amended' || t.isAmended) amended += 1;
      if (t.status === 'closed') closed += 1;
    }
    return [
      { id: 'all', label: 'All', count: tenders.length },
      { id: 'open', label: 'Open', count: open },
      { id: 'closing-soon', label: 'Closing Soon', count: closingSoon },
      { id: 'amended', label: 'Amended', count: amended },
      { id: 'closed', label: 'Closed', count: closed },
    ] as const;
  }, [tenders]);

  const viewModeTabs = useMemo(
    () => [
      { id: 'cards' as const, label: 'Cards', icon: <LayoutGrid size={14} aria-hidden="true" /> },
      { id: 'table' as const, label: 'Table', icon: <TableIcon size={14} aria-hidden="true" /> },
    ],
    [],
  );

  const filtered = useMemo(() => {
    const tokens = searchQuery
      .toLowerCase()
      .split(/\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && !['for', 'the', 'and', 'in', 'of', 'tenders', 'sri', 'lanka'].includes(s));

    const result = tenders.filter((t) => {
      if (statusFilter === 'open') {
        if (t.status !== 'active' && t.status !== 'closing-soon') return false;
      } else if (statusFilter === 'amended') {
        if (t.status !== 'amended' && !t.isAmended) return false;
      } else if (statusFilter !== 'all' && t.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (sourceFilter !== 'all' && t.sourceSystem !== sourceFilter) return false;
      if (
        provinceFilter !== 'all' &&
        t.province !== provinceFilter &&
        !(t.districts?.some((d) => DISTRICT_TO_PROVINCE[d] === provinceFilter) ?? false)
      )
        return false;
      if (districtFilter !== 'all' && t.district !== districtFilter && !(t.districts?.includes(districtFilter) ?? false))
        return false;
      if (noticeTypeFilter !== 'all' && t.noticeType !== noticeTypeFilter) return false;
      if (fundingFilter !== 'all' && t.fundingSource !== fundingFilter) return false;
      if (onlyDocs && t.attachments.length === 0) return false;
      if (onlySaved && !userStates[t.id]?.saved) return false;
      if (onlyRelevant && activeProfile) {
        const rel = relevanceMap[t.id];
        if (!rel || rel.recommendation === 'Low Fit') return false;
      }
      if (tokens.length > 0) {
        const hay = [
          t.title,
          t.procuringEntity,
          t.referenceNumber ?? '',
          t.description,
          t.category,
          t.procurementMethod ?? '',
          t.province ?? '',
          t.district ?? '',
          t.fundingSource ?? '',
          t.sourceLabel,
          t.ai?.plainEnglishSummary ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every((tok) => hay.includes(tok))) return false;
      }
      return true;
    });

    result.sort((a, b) => {
      if (sortBy === 'deadline') {
        const ac = a.closingAt ? Date.parse(a.closingAt) : Number.MAX_SAFE_INTEGER;
        const bc = b.closingAt ? Date.parse(b.closingAt) : Number.MAX_SAFE_INTEGER;
        return ac - bc;
      }
      if (sortBy === 'relevance') {
        return (relevanceMap[b.id]?.score ?? -1) - (relevanceMap[a.id]?.score ?? -1);
      }
      if (sortBy === 'entity') {
        return a.procuringEntity.localeCompare(b.procuringEntity);
      }
      return (Date.parse(b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.publishedAt || a.firstSeenAt) || 0);
    });

    return result;
  }, [
    tenders,
    searchQuery,
    statusFilter,
    categoryFilter,
    sourceFilter,
    provinceFilter,
    districtFilter,
    noticeTypeFilter,
    fundingFilter,
    onlyDocs,
    onlySaved,
    onlyRelevant,
    sortBy,
    userStates,
    relevanceMap,
    activeProfile,
  ]);

  const clearFilters = () => {
    onSearchChange('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setSourceFilter('all');
    setProvinceFilter('all');
    setDistrictFilter('all');
    setNoticeTypeFilter('all');
    setFundingFilter('all');
    setOnlyDocs(false);
    setOnlySaved(false);
    setOnlyRelevant(false);
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    sourceFilter !== 'all' ||
    provinceFilter !== 'all' ||
    districtFilter !== 'all' ||
    noticeTypeFilter !== 'all' ||
    fundingFilter !== 'all' ||
    onlyDocs ||
    onlySaved ||
    onlyRelevant;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Explore Tenders</h1>
          <p className="page-subtitle">
            Showing <strong className="tabular-nums">{filtered.length}</strong> of{' '}
            <span className="tabular-nums">{tenders.length}</span> nationwide Sri Lankan procurement notices across{' '}
            <span className="tabular-nums">{sourceOptions.length}</span> source(s)
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={onCrawlPromise}>
            Local PROMISe Crawl
          </button>
          <SlidingTabs
            items={viewModeTabs}
            activeId={viewMode}
            onChange={onViewModeChange}
            ariaLabel="Layout switcher"
            variant="segmented"
          />

          <button
            type="button"
            className="btn btn-ai btn-sm"
            disabled={filtered.length === 0}
            onClick={() => onAskGemini(filtered.slice(0, 5))}
          >
            <Sparkles size={14} /> Ask Gemini ({Math.min(5, filtered.length)})
          </button>
        </div>
      </div>

      {/* Quick-Status Horizontal Chip Strip (smooth mobile scroll, synced with status dropdown) */}
      <div
        role="group"
        aria-label="Quick status filters"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          scrollbarWidth: 'none',
          paddingBottom: 2,
          marginBottom: 10,
        }}
      >
        {quickStatusChips.map((chip) => {
          const isActive = statusFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={isActive}
              className={`btn btn-sm ${isActive ? 'btn-primary' : ''}`}
              onClick={() => setStatusFilter(chip.id)}
              style={{
                flexShrink: 0,
                borderRadius: 'var(--radius-pill)',
                gap: 6,
                padding: '0 11px',
              }}
            >
              <span>{chip.label}</span>
              <span
                className="tabular-nums"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  opacity: isActive ? 0.92 : 0.72,
                  padding: '0 5px',
                  borderRadius: 'var(--radius-pill)',
                  background: isActive ? 'rgba(255, 255, 255, 0.2)' : 'var(--bg-subtle)',
                }}
              >
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Primary Filter Bar */}
      <div className="surface filter-bar">
        <select
          className="field-select"
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="open">Active &amp; Closing Soon</option>
          <option value="closing-soon">Closing Within 7 Days</option>
          <option value="amended">Amended</option>
          <option value="awarded">Contract Awards</option>
          <option value="closed">Closed</option>
          <option value="unknown">Deadline Unspecified</option>
        </select>

        <select
          className="field-select"
          aria-label="Filter by province"
          value={provinceFilter}
          onChange={(e) => {
            setProvinceFilter(e.target.value);
            setDistrictFilter('all');
          }}
        >
          <option value="all">All Provinces (9)</option>
          <option value="National / All Island">National / All Island</option>
          {ALL_PROVINCE_NAMES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>

        <select
          className="field-select"
          aria-label="Filter by source"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="all">All Official Sources ({sourceOptions.length})</option>
          {sourceOptions.map(([id, label]) => (
            <option key={id} value={id}>{label}</option>
          ))}
        </select>

        <select
          className="field-select"
          aria-label="Sort tenders"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
        >
          <option value="newest">Sort: Newest Published</option>
          <option value="deadline">Sort: Soonest Deadline</option>
          {activeProfile && <option value="relevance">Sort: Best Profile Fit</option>}
          <option value="entity">Sort: Institution A–Z</option>
        </select>

        <button
          type="button"
          className={`btn btn-sm ${showMoreFilters ? 'btn-primary' : ''}`}
          aria-expanded={showMoreFilters}
          onClick={() => setShowMoreFilters((s) => !s)}
        >
          <Filter size={14} /> More Filters
        </button>

        {hasActiveFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
            <X size={14} /> Reset
          </button>
        )}
      </div>

      {/* Smoothly Expanding Secondary Filters */}
      <div
        className={`smooth-expand ${showMoreFilters ? 'is-open' : ''}`}
        data-open={showMoreFilters ? 'true' : 'false'}
        aria-hidden={!showMoreFilters}
      >
        <div className="smooth-expand-inner">
          <div className="surface filter-bar" style={{ marginTop: 0 }}>
            <select
              className="field-select"
              aria-label="Filter by district"
              value={districtFilter}
              disabled={!showMoreFilters}
              onChange={(e) => setDistrictFilter(e.target.value)}
            >
              <option value="all">All Districts</option>
              {districts.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <select
              className="field-select"
              aria-label="Filter by category"
              value={categoryFilter}
              disabled={!showMoreFilters}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              className="field-select"
              aria-label="Filter by notice type"
              value={noticeTypeFilter}
              disabled={!showMoreFilters}
              onChange={(e) => setNoticeTypeFilter(e.target.value)}
            >
              <option value="all">All Notice Types</option>
              {noticeTypes.map((nt) => (
                <option key={nt} value={nt}>{nt}</option>
              ))}
            </select>

            <select
              className="field-select"
              aria-label="Filter by funding source"
              value={fundingFilter}
              disabled={!showMoreFilters}
              onChange={(e) => setFundingFilter(e.target.value)}
            >
              <option value="all">All Funding Sources</option>
              {fundingSources.map((f) => (
                <option key={f} value={f}>{f.slice(0, 48)}</option>
              ))}
            </select>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={onlyDocs}
                disabled={!showMoreFilters}
                onChange={(e) => setOnlyDocs(e.target.checked)}
              />
              Has Documents
            </label>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={onlySaved}
                disabled={!showMoreFilters}
                onChange={(e) => setOnlySaved(e.target.checked)}
              />
              Saved Only
            </label>

            {activeProfile && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={onlyRelevant}
                  disabled={!showMoreFilters}
                  onChange={(e) => setOnlyRelevant(e.target.checked)}
                />
                Pursue / Investigate Only
              </label>
            )}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="surface surface-padded" style={{ textAlign: 'center', padding: 40 }}>
          <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
            No procurement notices match your current filters.
          </p>
          <button type="button" className="btn btn-primary" onClick={clearFilters}>
            Reset All Filters
          </button>
        </div>
      ) : viewMode === 'cards' ? (
        <>
          <div className="tender-grid">
            {filtered.slice(0, visibleLimit).map((t) => (
              <TenderCard
                key={t.id}
                tender={t}
                saved={Boolean(userStates[t.id]?.saved)}
                comparing={compareIds.includes(t.id)}
                relevance={relevanceMap[t.id] ?? null}
                onOpen={onOpenTender}
                onToggleSave={onToggleSave}
                onToggleCompare={onToggleCompare}
                onShare={onShare}
                onAskGemini={(item) => onAskGemini([item])}
              />
            ))}
          </div>
          {filtered.length > visibleLimit && (
            <div style={{ textAlign: 'center', marginTop: 20 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setVisibleLimit((n) => n + 24)}
              >
                Load more ({filtered.length - visibleLimit} remaining)
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="surface table-wrap">
            <table className="data-table responsive-cards">
              <thead>
                <tr>
                  <th>Tender &amp; Institution</th>
                  <th>Status</th>
                  <th>Province / District</th>
                  <th>Category</th>
                  <th>Deadline</th>
                  <th>Published</th>
                  {activeProfile && <th>Fit</th>}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, visibleLimit).map((t) => {
                  const cd = formatCountdown(t.closingAt, t.status);
                  const rel = relevanceMap[t.id];
                  const isSaved = Boolean(userStates[t.id]?.saved);
                  return (
                    <tr key={t.id}>
                      <td style={{ maxWidth: 340 }}>
                        <button
                          type="button"
                          onClick={() => onOpenTender(t.id)}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            padding: 0,
                            textAlign: 'left',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                          }}
                        >
                          {t.title}
                        </button>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {t.procuringEntity} · {sourceShortLabel(t.sourceSystem, t.sourceLabel)}
                          {t.referenceNumber ? ` · ${t.referenceNumber}` : ''}
                        </div>
                      </td>
                      <td data-label="Status">
                        <span className={statusBadgeClass(t.status)}>{t.status}</span>
                      </td>
                      <td data-label="Location" style={{ fontSize: 12 }}>
                        {t.district || t.province || '—'}
                      </td>
                      <td data-label="Category" style={{ fontSize: 12.5 }}>
                        {t.category}
                      </td>
                      <td data-label="Deadline" className="tabular-nums" style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                        {cd.label}
                      </td>
                      <td data-label="Published" className="tabular-nums" style={{ whiteSpace: 'nowrap', fontSize: 12.5 }}>
                        {formatColomboDate(t.publishedAt)}
                      </td>
                      {activeProfile && (
                        <td data-label="Fit" className="tabular-nums">
                          {rel ? (
                            <span className="badge badge-muted">{rel.recommendation} ({rel.score})</span>
                          ) : '—'}
                        </td>
                      )}
                      <td data-label="Actions">
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className={`btn btn-icon btn-sm ${isSaved ? 'btn-primary' : ''}`}
                            onClick={() => onToggleSave(t.id)}
                            aria-label="Toggle save"
                            aria-pressed={isSaved}
                          >
                            {isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                          </button>
                          <button
                            type="button"
                            className={`btn btn-icon btn-sm ${compareIds.includes(t.id) ? 'btn-primary' : ''}`}
                            onClick={() => onToggleCompare(t.id)}
                            aria-label="Toggle compare"
                            aria-pressed={compareIds.includes(t.id)}
                          >
                            <GitCompare size={14} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ai btn-sm"
                            aria-label="Ask Gemini"
                            onClick={() => onAskGemini([t])}
                          >
                            <Sparkles size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length > visibleLimit && (
            <div style={{ textAlign: 'center', marginTop: 20 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setVisibleLimit((n) => n + 24)}
              >
                Load more ({filtered.length - visibleLimit} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
