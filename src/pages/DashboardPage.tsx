import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  Clock,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  BusinessProfile,
  DigestEntry,
  RelevanceEvaluation,
  SyncStatus,
  TenderRecord,
  UserTenderState,
} from '../types/tender';
import type { RecentViewEntry } from '../lib/storage';
import { formatColomboDateTime, formatRelativeTime } from '../lib/format';
import { useAnimatedNumber } from '../lib/motion';
import { TenderCard } from '../components/TenderCard';

interface DashboardPageProps {
  tenders: TenderRecord[];
  syncStatus: SyncStatus | null;
  digests: DigestEntry[];
  userStates: Record<string, UserTenderState>;
  relevanceMap: Record<string, RelevanceEvaluation | null>;
  activeProfile: BusinessProfile | null;
  recentViews: RecentViewEntry[];
  compareIds: string[];
  localUnsyncedCount: number;
  refreshing: boolean;
  onRefreshData: () => void;
  onNavigate: (route: string) => void;
  onOpenTender: (id: string) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tenders: TenderRecord[]) => void;
}

export function DashboardPage({
  tenders,
  syncStatus,
  digests,
  userStates,
  relevanceMap,
  activeProfile,
  recentViews,
  compareIds,
  localUnsyncedCount,
  refreshing,
  onRefreshData,
  onNavigate,
  onOpenTender,
  onToggleSave,
  onToggleCompare,
  onShare,
  onAskGemini,
}: DashboardPageProps) {
  const activeTenders = tenders.filter((t) => t.status === 'active' || t.status === 'closing-soon');
  const closingSoon = tenders.filter((t) => t.status === 'closing-soon');
  const newTenders = tenders.filter((t) => t.isNew);
  const amendedTenders = tenders.filter((t) => t.isAmended);
  const savedTenders = tenders.filter((t) => userStates[t.id]?.saved);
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

  const animActive = useAnimatedNumber(activeTenders.length);
  const animNew = useAnimatedNumber(newTenders.length);
  const animClosing = useAnimatedNumber(closingSoon.length);
  const animRelevant = useAnimatedNumber(relevantTenders.length);
  const animSaved = useAnimatedNumber(savedTenders.length);
  const animAmended = useAnimatedNumber(amendedTenders.length);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // {todayColombo} · Asia/Colombo</div>
          <h1 className="page-title">Procurement Intelligence</h1>
          <p className="page-subtitle">
            Sri Lankan government procurement terminal · Automated cloud sync (08:00, 12:00, 18:00 LKT) + on-demand Sri Lanka PROMISe crawl
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('crawl')}
          >
            Crawl PROMISe Now
          </button>
          <button
            type="button"
            className="btn btn-ai"
            onClick={() => onAskGemini(featuredTenders.slice(0, 4))}
            disabled={featuredTenders.length === 0}
          >
            <Sparkles size={15} />
            Ask Gemini
          </button>
          <button
            type="button"
            className="btn"
            onClick={onRefreshData}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Checking…' : 'Refresh'}
          </button>
        </div>
      </div>

      {localUnsyncedCount > 0 && (
        <div className="banner banner-info">
          <span>
            <strong>{localUnsyncedCount} local-only PROMISe tender{localUnsyncedCount > 1 ? 's' : ''}</strong> visible on this device (not yet published to GitHub).
          </span>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate('crawl')}>
            Review &amp; Sync
          </button>
        </div>
      )}

      {/* Compact Sync Freshness & Briefing Strip */}
      {syncStatus && (
        <div className="briefing-strip">
          <div className="briefing-strip-meta">
            <span>
              <strong>Last Cloud Sync:</strong> {formatColomboDateTime(syncStatus.lastSuccessfulAt)} ({formatRelativeTime(syncStatus.lastSuccessfulAt)})
            </span>
            <span>·</span>
            <span>
              <strong>Next Run:</strong> {formatColomboDateTime(syncStatus.nextScheduledColombo)}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onNavigate('sync')}
          >
            Source Health ({syncStatus.sources.filter((s) => s.status === 'ok').length}/{syncStatus.sources.length} live)
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <section className="kpi-grid" aria-label="Key Procurement Metrics">
        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('explore')}>
          <span className="kpi-label">
            Active Opportunities <TrendingUp size={15} />
          </span>
          <span className="kpi-value">{animActive}</span>
          <span className="kpi-meta">{tenders.length} total indexed notices</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('explore')}>
          <span className="kpi-label">
            Newly Indexed (48h) <Sparkles size={15} />
          </span>
          <span className="kpi-value">{animNew}</span>
          <span className="kpi-meta">Fresh official publications</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('calendar')}>
          <span className="kpi-label">
            Closing Within 7d <Clock size={15} />
          </span>
          <span className="kpi-value" style={{ color: closingSoon.length > 0 ? 'var(--status-danger)' : undefined }}>
            {animClosing}
          </span>
          <span className="kpi-meta">Priority deadline alerts</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate(activeProfile ? 'explore' : 'settings')}>
          <span className="kpi-label">Relevant Fit</span>
          <span className="kpi-value" style={{ color: 'var(--brand)' }}>
            {activeProfile ? animRelevant : '—'}
          </span>
          <span className="kpi-meta">
            {activeProfile ? `Profile: ${activeProfile.name}` : 'Configure business profile'}
          </span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('saved')}>
          <span className="kpi-label">
            Shortlisted <BookmarkCheck size={15} />
          </span>
          <span className="kpi-value">{animSaved}</span>
          <span className="kpi-meta">Stored privately on device</span>
        </button>

        <button type="button" className="kpi-card clickable" onClick={() => onNavigate('digests')}>
          <span className="kpi-label">
            Amended <AlertTriangle size={15} />
          </span>
          <span className="kpi-value">{animAmended}</span>
          <span className="kpi-meta">Detected addenda & edits</span>
        </button>
      </section>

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

      {/* Featured / Relevant Opportunities */}
      <div className="section-heading">
        <h2>
          <span className="section-index">02</span>
          {relevantTenders.length > 0
            ? `Top Matches for ${activeProfile?.name}`
            : 'Latest Active Government Opportunities'}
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
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{count}</strong>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recentViews.slice(0, 6).map((rv) => (
                <button
                  key={rv.tenderId}
                  type="button"
                  onClick={() => onOpenTender(rv.tenderId)}
                  style={{
                    textAlign: 'left',
                    border: '1px solid var(--border-hairline)',
                    background: 'var(--bg-canvas)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '10px 12px',
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{rv.snapshot.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {rv.snapshot.procuringEntity} · Viewed {formatRelativeTime(rv.viewedAt)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
