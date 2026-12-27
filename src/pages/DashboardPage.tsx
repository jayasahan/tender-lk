import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookmarkCheck,
  Clock,
  FileSearch,
  Inbox,
  MapPin,
  Radar,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  BusinessProfile,
  ContractAward,
  DigestEntry,
  PersonalizationSignals,
  PlannedProcurement,
  RelevanceEvaluation,
  SourceCoverageSnapshot,
  SyncStatus,
  TenderRecord,
  UserTenderState,
} from '../types/tender';
import type { RecentViewEntry } from '../lib/storage';
import { formatColomboDateTime, formatRelativeTime } from '../lib/format';
import { useAnimatedNumber } from '../lib/motion';
import {
  PERSONALIZATION_DISCLAIMER,
  scoreTenderPersonalization,
} from '../lib/personalization';
import { TenderCard } from '../components/TenderCard';
import { UniversalRefreshMenu } from '../components/UniversalRefreshMenu';

interface DashboardPageProps {
  tenders: TenderRecord[];
  plannedItems: PlannedProcurement[];
  awardItems: ContractAward[];
  coverage: SourceCoverageSnapshot | null;
  syncStatus: SyncStatus | null;
  digests: DigestEntry[];
  userStates: Record<string, UserTenderState>;
  relevanceMap: Record<string, RelevanceEvaluation | null>;
  activeProfile: BusinessProfile | null;
  recentViews: RecentViewEntry[];
  compareIds: string[];
  localUnsyncedCount: number;
  refreshing: boolean;
  unreadInboxCount?: number;
  shortlistedAmendedCount?: number;
  reviewQueueCount?: number;
  personalizationSignals?: PersonalizationSignals | null;
  onRefreshData: () => void;
  onNavigate: (route: string) => void;
  onOpenTender: (id: string) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tenders: TenderRecord[]) => void;
  onToast: (msg: string) => void;
}

export function DashboardPage({
  tenders,
  plannedItems,
  awardItems,
  coverage,
  syncStatus,
  digests,
  userStates,
  relevanceMap,
  activeProfile,
  recentViews,
  compareIds,
  localUnsyncedCount,
  refreshing,
  unreadInboxCount = 0,
  shortlistedAmendedCount,
  reviewQueueCount,
  personalizationSignals = null,
  onRefreshData,
  onNavigate,
  onOpenTender,
  onToggleSave,
  onToggleCompare,
  onShare,
  onAskGemini,
  onToast,
}: DashboardPageProps) {
  const activeTenders = tenders.filter((t) => t.status === 'active' || t.status === 'closing-soon');
  const closingSoon = tenders.filter((t) => t.status === 'closing-soon');
  const newTenders = tenders.filter((t) => t.isNew);
  const amendedTenders = tenders.filter((t) => t.isAmended);
  const supplierRegs = tenders.filter((t) => t.noticeType === 'supplier-registration');
  const savedTenders = tenders.filter((t) => userStates[t.id]?.saved);
  const computedShortlistedAmended =
    shortlistedAmendedCount ??
    savedTenders.filter(
      (t) => t.isAmended || t.status === 'amended' || (t.amendments?.length ?? 0) > 0,
    ).length;
  const computedReviewQueueCount =
    reviewQueueCount ??
    tenders.filter(
      (t) =>
        Array.isArray(t.extractionReviewFlags) &&
        t.extractionReviewFlags.length > 0 &&
        !userStates[t.id]?.privateCorrection?.verifiedByUser,
    ).length;

  const personalizedMatches = useMemo(() => {
    if (!personalizationSignals?.enabled) return [];
    const openCandidates = tenders.filter(
      (t) => t.status === 'active' || t.status === 'closing-soon' || t.status === 'amended',
    );
    return openCandidates
      .map((tender) => ({
        tender,
        result: scoreTenderPersonalization(tender, personalizationSignals),
      }))
      .filter((entry) => entry.result.score > 30)
      .sort((a, b) => b.result.score - a.result.score)
      .slice(0, 3);
  }, [tenders, personalizationSignals]);

  const relevantTenders = activeProfile
    ? activeTenders
        .filter((t) => {
          const rel = relevanceMap[t.id];
          return rel && (rel.recommendation === 'Pursue' || rel.recommendation === 'Investigate');
        })
        .sort((a, b) => (relevanceMap[b.id]?.score ?? 0) - (relevanceMap[a.id]?.score ?? 0))
    : [];

  const latestDigest = digests[0] ?? null;
  const topCategories = Object.entries(syncStatus?.categories ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7);
  const maxCatCount = topCategories[0]?.[1] ?? 1;

  const featuredTenders =
    relevantTenders.length > 0 ? relevantTenders.slice(0, 6) : activeTenders.slice(0, 6);

  const todayColombo = new Intl.DateTimeFormat('en-LK', {
    timeZone: 'Asia/Colombo',
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date());

  const activeConnectorCount = coverage?.stateCounts.active ?? syncStatus?.activeConnectorCount ?? 0;
  const registryCount = coverage?.totalRegistrySources ?? syncStatus?.registrySourceCount ?? 0;
  const provincesLive = coverage?.provincesWithLiveData ?? syncStatus?.provincesWithLiveData ?? 0;
  const syncHealthy = Boolean(
    syncStatus?.lastSuccessfulAt && syncStatus.recentRuns[0]?.status !== 'failed',
  );

  const animActive = useAnimatedNumber(activeTenders.length);
  const animNew = useAnimatedNumber(newTenders.length);
  const animClosing = useAnimatedNumber(closingSoon.length);
  const animPlanned = useAnimatedNumber(plannedItems.length || syncStatus?.totals.planned || 0);
  const animAwards = useAnimatedNumber(awardItems.length || syncStatus?.totals.awards || 0);
  const animSupplier = useAnimatedNumber(supplierRegs.length || syncStatus?.totals.supplierRegistrations || 0);
  const animSaved = useAnimatedNumber(savedTenders.length);
  const animAmended = useAnimatedNumber(amendedTenders.length);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // {todayColombo} · Asia/Colombo</div>
          <h1 className="page-title">Nationwide Procurement Intelligence</h1>
          <p className="page-subtitle">
            Cloud-first Sri Lankan procurement aggregator · <strong className="tabular-nums">{activeConnectorCount}</strong> verified active connectors across <strong className="tabular-nums">{provincesLive}/9 provinces</strong> (<span className="tabular-nums">{registryCount}</span> total registry sources)
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <UniversalRefreshMenu
            refreshing={refreshing}
            onRefreshDashboard={onRefreshData}
            onOpenLocalCrawl={() => onNavigate('crawl')}
            onToast={onToast}
          />
          <button
            type="button"
            className="btn btn-ai"
            onClick={() => onAskGemini(featuredTenders.slice(0, 4))}
            disabled={featuredTenders.length === 0}
          >
            <Sparkles size={15} />
            Ask Gemini
          </button>
        </div>
      </div>

      {localUnsyncedCount > 0 && (
        <div className="banner banner-info">
          <span>
            <strong className="tabular-nums">{localUnsyncedCount} local-only tender{localUnsyncedCount > 1 ? 's' : ''}</strong> visible on this device (not yet published to GitHub).
          </span>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('crawl')}>
            Review &amp; Sync
          </button>
        </div>
      )}

      {/* Compact Sync Freshness & Coverage Strip (no stranded separator dot on wrap) */}
      {syncStatus && (
        <div className="briefing-strip">
          <div className="briefing-strip-meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              {syncHealthy && (
                <span className="live-dot" aria-hidden="true" title="Cloud sync healthy" />
              )}
              <span>
                <strong>Last Cloud Sync:</strong>{' '}
                <span className="tabular-nums">{formatColomboDateTime(syncStatus.lastSuccessfulAt)}</span>{' '}
                ({formatRelativeTime(syncStatus.lastSuccessfulAt)})
              </span>
            </span>
            <span>
              <strong>Next Run:</strong>{' '}
              <span className="tabular-nums">{formatColomboDateTime(syncStatus.nextScheduledColombo)}</span>
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('map')}>
              <MapPin size={13} /> Sri Lanka Map
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate('coverage')}
            >
              Source Coverage ({activeConnectorCount} active · {registryCount} cataloged)
            </button>
          </div>
        </div>
      )}

      {/* v1.6 Compact Local Daily Briefing (0 AI calls, $0) */}
      <section
        className="surface surface-padded"
        aria-label="Daily Procurement Briefing"
        style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
      >
        <div style={{ fontSize: 13, lineHeight: 1.55 }}>
          <strong style={{ fontFamily: 'var(--font-display)' }}>Daily Briefing (Local):</strong>{' '}
          <span><strong className="tabular-nums">{unreadInboxCount}</strong> unread in Inbox</span>
          {' · '}
          <span><strong className="tabular-nums">{newTenders.length}</strong> new in 48h</span>
          {' · '}
          <span><strong className="tabular-nums">{closingSoon.length}</strong> closing ≤7d</span>
          {' · '}
          <span><strong className="tabular-nums">{amendedTenders.length}</strong> amended</span>
          {computedShortlistedAmended > 0 && (
            <>
              {' · '}
              <span style={{ color: 'var(--status-warn)', fontWeight: 600 }}>
                <strong className="tabular-nums">{computedShortlistedAmended}</strong> shortlisted amended
              </span>
            </>
          )}
          {' · '}
          <span><strong className="tabular-nums">{computedReviewQueueCount}</strong> in review queue</span>
          {activeProfile && (
            <>
              {' · '}
              <span><strong className="tabular-nums">{relevantTenders.length}</strong> fit <em>{activeProfile.name}</em></span>
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('inbox')}>
            <Inbox size={13} /> Open Inbox{unreadInboxCount > 0 ? ` (${unreadInboxCount})` : ''}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onNavigate('review')}>
            <FileSearch size={13} /> Review Queue{computedReviewQueueCount > 0 ? ` (${computedReviewQueueCount})` : ''}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onNavigate('explore?status=open')}>
            Open Tenders ({activeTenders.length})
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onNavigate('calendar')}>
            Deadlines Calendar
          </button>
        </div>
      </section>

      {/* Nationwide KPI Strip — balanced 4×2 desktop / 2×4 mobile grid */}
      <section className="kpi-grid-4" aria-label="Key Procurement Metrics">
        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('explore?status=open')}>
          <span className="kpi-label">Active Opportunities <TrendingUp size={15} /></span>
          <span className="kpi-value">{animActive}</span>
          <span className="kpi-meta tabular-nums">{tenders.length} recent notices indexed</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('explore')}>
          <span className="kpi-label">Newly Indexed (48h) <Sparkles size={15} /></span>
          <span className="kpi-value">{animNew}</span>
          <span className="kpi-meta">Fresh official publications</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('calendar')}>
          <span className="kpi-label">Closing Within 7d <Clock size={15} /></span>
          <span className="kpi-value" style={{ color: closingSoon.length > 0 ? 'var(--status-danger)' : undefined }}>
            {animClosing}
          </span>
          <span className="kpi-meta">Priority deadline alerts</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('radar')}>
          <span className="kpi-label">Procurement Radar <Radar size={15} /></span>
          <span className="kpi-value" style={{ color: 'var(--brand)' }}>{animPlanned}</span>
          <span className="kpi-meta">Upcoming master plans &amp; GPNs</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('awards')}>
          <span className="kpi-label">Contract Awards <Award size={15} /></span>
          <span className="kpi-value">{animAwards}</span>
          <span className="kpi-meta">Disclosed public awards</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('explore?type=supplier-registration')}>
          <span className="kpi-label">Supplier Regs</span>
          <span className="kpi-value">{animSupplier}</span>
          <span className="kpi-meta">2026–2027 enlistments</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('saved')}>
          <span className="kpi-label">Shortlisted <BookmarkCheck size={15} /></span>
          <span className="kpi-value">{animSaved}</span>
          <span className="kpi-meta">Private on this device</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('digests')}>
          <span className="kpi-label">Amended <AlertTriangle size={15} /></span>
          <span className="kpi-value">{animAmended}</span>
          <span className="kpi-meta">Detected addenda &amp; edits</span>
        </button>
      </section>

      {/* Geographic Explorer (All 9 Provinces) */}
      {coverage && (
        <section className="surface surface-padded" style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={16} color="var(--brand)" /> Sri Lanka Regional Coverage (9 Provinces · 25 Districts)
              </h2>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                Click any province to filter live tenders. Separates active verified records from cataloged backlog sources.
              </div>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('coverage')}>
              Full Matrix <ArrowRight size={13} />
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8 }}>
            {coverage.provinces.map((p) => (
              <button
                key={p.province}
                type="button"
                className="region-tile"
                data-priority={p.priorityRegion ? 'true' : undefined}
                style={p.priorityRegion ? { borderColor: 'var(--brand)' } : undefined}
                onClick={() => onNavigate(`explore?province=${encodeURIComponent(p.province)}`)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, width: '100%' }}>
                  <strong style={{ fontSize: 13 }}>{p.province}</strong>
                  <span className={`badge ${p.liveTenderCount > 0 ? 'badge-ok' : 'badge-muted'}`} style={{ fontSize: 10.5 }}>
                    {p.liveTenderCount} live
                  </span>
                </div>
                <div className="tabular-nums" style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {p.activeConnectorsCount} act · {p.registrySourcesCount} reg · {p.plannedCount} plans
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Latest Digest Card */}
      {latestDigest && (
        <section className="surface surface-padded" style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <span className="badge badge-brand">{latestDigest.slotLabel}</span>
              <h2 style={{ margin: '6px 0 4px', fontSize: 17, fontFamily: 'var(--font-display)' }}>
                {latestDigest.dateColombo} — Automated Procurement Briefing
              </h2>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                {latestDigest.summary}
              </p>
            </div>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('digests')}>
              All Digests <ArrowRight size={14} />
            </button>
          </div>
        </section>
      )}

      {/* v1.6 Recommended For You (Local Personalization — transparent, never hides notices) */}
      {personalizedMatches.length > 0 && (
        <section
          className="surface surface-padded"
          aria-label="Recommended For You"
          style={{ marginTop: 18 }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 10,
            }}
          >
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 16,
                  fontFamily: 'var(--font-display)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <SlidersHorizontal size={15} color="var(--brand)" /> Recommended For You
                <span className="badge badge-muted" style={{ fontSize: 10.5 }}>
                  Local Personalization
                </span>
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                {PERSONALIZATION_DISCLAIMER}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate('explore')}
            >
              View All Unfiltered <ArrowRight size={13} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 10,
            }}
          >
            {personalizedMatches.map(({ tender, result }) => (
              <button
                key={tender.id}
                type="button"
                className="interactive-row"
                onClick={() => onOpenTender(tender.id)}
                style={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 6,
                  padding: '12px 14px',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-sm)',
                  textAlign: 'left',
                  background: 'var(--bg-canvas)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    width: '100%',
                  }}
                >
                  <span className="badge badge-brand tabular-nums" style={{ fontSize: 10.5 }}>
                    Preference Match {result.score}/100
                  </span>
                  {tender.district && (
                    <span className="badge badge-muted" style={{ fontSize: 10.5 }}>
                      {tender.district}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.35 }}>
                  {tender.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  {tender.procuringEntity}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 2 }}>
                  {result.reasons.slice(0, 2).map((reason) => (
                    <span
                      key={reason}
                      className="badge badge-info"
                      style={{ fontSize: 10.5, fontWeight: 500 }}
                    >
                      {reason}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Featured / Relevant Opportunities */}
      <div className="section-heading">
        <h2>
          <span className="section-index">02</span>
          {relevantTenders.length > 0
            ? `Top Matches for ${activeProfile?.name}`
            : 'Latest Active Nationwide Opportunities'}
        </h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('explore')}>
          View all {tenders.length} <ArrowRight size={14} />
        </button>
      </div>

      <div className="tender-grid">
        {featuredTenders.map((t) => (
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

      {/* Category Distribution + Recently Viewed */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 16,
          marginTop: 26,
        }}
      >
        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 14px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
            Procurement Categories
          </h2>
          <div className="category-bars">
            {topCategories.map(([cat, count]) => (
              <div key={cat} className="category-bar-row">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>{cat}</span>
                  <strong className="tabular-nums">{count}</strong>
                </div>
                <div className="category-bar-track">
                  <div
                    className="category-bar-fill"
                    style={{ width: `${Math.max(6, Math.round((count / maxCatCount) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 14px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
            Recently Viewed (Offline Cached)
          </h2>
          {recentViews.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Tenders you open are saved automatically in local IndexedDB so you can review them even when offline.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {recentViews.slice(0, 6).map((rv) => (
                <button
                  key={rv.tenderId}
                  type="button"
                  className="interactive-row"
                  onClick={() => onOpenTender(rv.tenderId)}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{rv.snapshot.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {rv.snapshot.procuringEntity} · Viewed {formatRelativeTime(rv.viewedAt)}
                    </div>
                  </div>
                  <ArrowRight size={14} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--text-tertiary)' }} />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
