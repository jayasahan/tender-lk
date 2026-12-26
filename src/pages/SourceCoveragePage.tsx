import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
  ShieldAlert,
  Terminal,
  Upload,
} from 'lucide-react';
import type {
  CrawlRunTelemetry,
  SourceCoverageSnapshot,
  SourceLifecycleState,
  SyncStatus,
} from '../types/tender';
import { ALL_PROVINCE_NAMES } from '../lib/sriLankaGeography';
import { formatColomboDateTime, formatRelativeTime } from '../lib/format';
import { UniversalRefreshMenu } from '../components/UniversalRefreshMenu';

interface SourceCoveragePageProps {
  syncStatus: SyncStatus | null;
  coverage: SourceCoverageSnapshot | null;
  localImportCount: number;
  localUnsyncedCount: number;
  crawlHistory: CrawlRunTelemetry[];
  refreshing: boolean;
  onRefreshData: () => void;
  onOpenImportModal: () => void;
  onCrawlPromise: () => void;
  onExploreProvince: (province: string, district?: string) => void;
  onToast: (msg: string) => void;
}

const STATE_BADGE: Record<SourceLifecycleState, string> = {
  active: 'badge-ok',
  'under-verification': 'badge-warn',
  'temporarily-unavailable': 'badge-danger',
  stale: 'badge-warn',
  restricted: 'badge-danger',
  'manual-import-only': 'badge-brand',
  discovered: 'badge-muted',
  deprecated: 'badge-muted',
};

export function SourceCoveragePage({
  syncStatus,
  coverage,
  localImportCount,
  localUnsyncedCount,
  crawlHistory,
  refreshing,
  onRefreshData,
  onOpenImportModal,
  onCrawlPromise,
  onExploreProvince,
  onToast,
}: SourceCoveragePageProps) {
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [provinceFilter, setProvinceFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [expandedProvince, setExpandedProvince] = useState<string | null>('Southern');
  const [dirLimit, setDirLimit] = useState(40);

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (coverage?.sources ?? []).filter((s) => {
      if (stateFilter !== 'all' && s.state !== stateFilter) return false;
      if (provinceFilter !== 'all' && s.province !== provinceFilter) return false;
      if (q) {
        const hay = `${s.name} ${s.id} ${s.category} ${s.province} ${s.district ?? ''} ${s.accessPolicy}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [coverage, stateFilter, provinceFilter, query]);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // Nationwide Source Registry &amp; Health</div>
          <h1 className="page-title">Source Coverage &amp; Health</h1>
          <p className="page-subtitle">
            Transparent separation between discovered registry candidates, verified active connectors, restricted/paywalled sources, and actual live procurement records across all 9 provinces and 25 districts.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <UniversalRefreshMenu
            refreshing={refreshing}
            onRefreshDashboard={onRefreshData}
            onOpenLocalCrawl={onCrawlPromise}
            onToast={onToast}
          />
          <button type="button" className="btn" onClick={onOpenImportModal}>
            <Upload size={15} /> Manual Import
          </button>
        </div>
      </div>

      {/* Registry Summary KPIs */}
      {coverage && (
        <div className="kpi-grid" style={{ marginBottom: 18 }}>
          <div className="kpi-card">
            <span className="kpi-label">Registry Sources</span>
            <span className="kpi-value">{coverage.totalRegistrySources}</span>
            <span className="kpi-meta">Cataloged across 9 provinces</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Active Verified</span>
            <span className="kpi-value" style={{ color: 'var(--status-ok)' }}>{coverage.stateCounts.active}</span>
            <span className="kpi-meta">Live cloud connectors</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Provinces w/ Live Data</span>
            <span className="kpi-value" style={{ color: 'var(--brand)' }}>{coverage.provincesWithLiveData}/9</span>
            <span className="kpi-meta">{coverage.districtsWithLiveData}/25 districts active</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Restricted / Manual</span>
            <span className="kpi-value">{coverage.stateCounts.restricted + coverage.stateCounts['manual-import-only']}</span>
            <span className="kpi-meta">{coverage.stateCounts.restricted} restricted · {coverage.stateCounts['manual-import-only']} manual</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Unavailable / Cooldown</span>
            <span className="kpi-value" style={{ color: 'var(--status-warn)' }}>{coverage.stateCounts['temporarily-unavailable']}</span>
            <span className="kpi-meta">Includes PROMISe cloud</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Discovery Backlog</span>
            <span className="kpi-value">{coverage.stateCounts.discovered + coverage.stateCounts['under-verification']}</span>
            <span className="kpi-meta">{coverage.stateCounts['under-verification']} under verification</span>
          </div>
        </div>
      )}

      {/* Sync Freshness Strip */}
      {syncStatus && (
        <section className="surface surface-padded" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
            <div>
              <strong>Last Cloud Sync:</strong> {formatColomboDateTime(syncStatus.lastSuccessfulAt)} ({formatRelativeTime(syncStatus.lastSuccessfulAt)})
              <span style={{ margin: '0 8px', color: 'var(--text-tertiary)' }}>|</span>
              <strong>Next Scheduled:</strong> {formatColomboDateTime(syncStatus.nextScheduledColombo)} (08:00 · 12:00 · 18:00 LKT + Sun weekly)
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="badge badge-muted">Local Device Records: {localImportCount} ({localUnsyncedCount} unsynced)</span>
              <span className="badge badge-muted">Local Crawls: {crawlHistory.length}</span>
              {coverage?.ocrCapabilities && (
                <span className={`badge ${coverage.ocrCapabilities.tesseractAvailable ? 'badge-ok' : 'badge-muted'}`}>
                  OCR: {coverage.ocrCapabilities.tesseractAvailable ? `Tesseract (${coverage.ocrCapabilities.languages.join('+')})` : 'PDF Text Only'}
                </span>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 9-Province × 25-District Coverage Matrix */}
      {coverage && (
        <>
          <div className="section-heading">
            <h2><span className="section-index">02</span>9-Province &amp; 25-District Coverage Matrix</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, marginBottom: 22, alignItems: 'start' }}>
            {coverage.provinces.map((prov) => {
              const isOpen = expandedProvince === prov.province;
              return (
                <section
                  key={prov.province}
                  className="surface surface-padded"
                  style={prov.priorityRegion ? { borderColor: 'var(--brand)' } : undefined}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <MapPin size={14} color="var(--brand)" />
                        <strong style={{ fontSize: 15 }}>{prov.province} Province</strong>
                        {prov.priorityRegion && <span className="badge badge-brand">Priority</span>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                        Registry: <strong>{prov.registrySourcesCount}</strong> · Active Connectors: <strong>{prov.activeConnectorsCount}</strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onExploreProvince(prov.province)}
                    >
                      Explore
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    <span className={`badge ${prov.liveTenderCount > 0 ? 'badge-ok' : 'badge-muted'}`}>
                      Live: {prov.liveTenderCount}
                    </span>
                    <span className="badge badge-muted">Planned: {prov.plannedCount}</span>
                    <span className="badge badge-muted">Awards: {prov.awardCount}</span>
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ marginTop: 10, paddingLeft: 0 }}
                    onClick={() => setExpandedProvince(isOpen ? null : prov.province)}
                  >
                    {isOpen ? 'Hide' : 'Show'} {prov.districts.length} districts
                  </button>

                  {isOpen && (
                    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {prov.districts.map((d) => (
                        <div
                          key={d.district}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 12,
                            padding: '6px 8px',
                            borderRadius: 'var(--radius-sm)',
                            background: 'var(--bg-canvas)',
                            border: '1px solid var(--border-hairline)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onExploreProvince(prov.province, d.district)}
                            style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 600, color: 'var(--text-primary)' }}
                          >
                            {d.district}
                          </button>
                          <span style={{ color: 'var(--text-secondary)' }}>
                            {d.registrySourcesCount} reg · {d.activeConnectorsCount} act · <strong>{d.liveTenderCount}</strong> live
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}

      {/* Filterable Source Directory */}
      <div className="section-heading">
        <h2><span className="section-index">03</span>Source Registry Directory ({filteredSources.length})</h2>
      </div>
      <div className="surface filter-bar" style={{ marginBottom: 12 }}>
        <div style={{ position: 'relative', flex: '1 1 220px' }}>
          <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
          <input
            className="field-input"
            style={{ width: '100%', paddingLeft: 32 }}
            placeholder="Search institution, source ID, policy..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select className="field-select" aria-label="Filter sources by lifecycle state" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
          <option value="all">All States</option>
          <option value="active">Active Verified</option>
          <option value="temporarily-unavailable">Temporarily Unavailable / Cooldown</option>
          <option value="restricted">Restricted (robots.txt / WAF / Paywall)</option>
          <option value="manual-import-only">Manual Import Only</option>
          <option value="under-verification">Under Verification</option>
          <option value="discovered">Discovered Backlog</option>
        </select>
        <select className="field-select" aria-label="Filter sources by province" value={provinceFilter} onChange={(e) => setProvinceFilter(e.target.value)}>
          <option value="all">All Provinces</option>
          <option value="National / All Island">National / All Island</option>
          {ALL_PROVINCE_NAMES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      <div className="surface table-wrap" style={{ marginBottom: 22 }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Source &amp; Category</th>
              <th>State</th>
              <th>Geography</th>
              <th>Records</th>
              <th>Health / Diagnostic</th>
              <th>URL</th>
            </tr>
          </thead>
          <tbody>
            {filteredSources.slice(0, dirLimit).map((s) => (
              <tr key={s.id}>
                <td style={{ maxWidth: 290 }}>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{s.name}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                    <code>{s.id}</code> · {s.category} · {s.connectorType}
                  </div>
                </td>
                <td>
                  <span className={`badge ${STATE_BADGE[s.state]}`}>{s.state}</span>
                  {s.circuitState === 'open' && (
                    <div style={{ fontSize: 11, color: 'var(--status-danger)', marginTop: 2 }}>Circuit Open</div>
                  )}
                  {s.quality && (
                    <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }} title={s.statusClassification ?? ''}>
                      Score: {s.quality.overallScore}/100 · {Math.round(s.quality.closingDateRate * 100)}% dates
                    </div>
                  )}
                </td>
                <td style={{ fontSize: 12 }}>
                  {s.district ? `${s.district}, ${s.province}` : s.province}
                </td>
                <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                  {s.recordsTotal > 0 ? `${s.recordsTotal} (${s.recordsActive} open)` : ''}
                  {s.recordsPlanned > 0 ? ` ${s.recordsPlanned} plans` : ''}
                  {s.recordsAwarded > 0 ? ` ${s.recordsAwarded} awards` : ''}
                  {s.recordsTotal + s.recordsPlanned + s.recordsAwarded === 0 && <span style={{ color: 'var(--text-tertiary)' }}>—</span>}
                </td>
                <td style={{ maxWidth: 280, fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  {s.diagnostic || s.knownLimitations || s.accessPolicy}
                </td>
                <td>
                  <a href={s.listingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    <ExternalLink size={12} />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filteredSources.length > dirLimit && (
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <button type="button" className="btn" onClick={() => setDirLimit((n) => n + 40)}>
            Show more sources ({filteredSources.length - dirLimit} remaining)
          </button>
        </div>
      )}

      {/* Source Discovery Workflow Card */}
      <section className="surface surface-padded" style={{ marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Terminal size={17} color="var(--brand)" />
          <h2 style={{ margin: 0, fontSize: 15.5, fontFamily: 'var(--font-display)' }}>
            Compliant Source Discovery Workflow (Admin CLI)
          </h2>
        </div>
        <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-secondary)' }}>
          Safely inspect new official Sri Lankan procurement portals (enforces HTTPS, SSRF private-IP blocking, <code>robots.txt</code> compliance, and adds candidates as <code>under-verification</code> — never auto-enabled):
        </p>
        <pre style={{ margin: 0, padding: '10px 12px', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-sm)', fontSize: 12, overflowX: 'auto' }}>
          npm run discover:source -- --url=https://example.gov.lk/tenders --province=Southern --district=Galle --append
        </pre>
      </section>

      {/* Recent Cloud Sync Runs */}
      {syncStatus && (
        <>
          <div className="section-heading">
            <h2><span className="section-index">04</span>Recent Cloud Synchronization Runs</h2>
          </div>
          <div className="surface table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Run Time (LKT)</th>
                  <th>Trigger</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>New</th>
                  <th>Amended</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {syncStatus.recentRuns.map((run) => (
                  <tr key={run.runId}>
                    <td>{formatColomboDateTime(run.startedAt)}</td>
                    <td>{run.trigger}</td>
                    <td>
                      <span className={`badge ${run.status === 'success' ? 'badge-ok' : run.status === 'partial' ? 'badge-warn' : 'badge-danger'}`}>
                        {run.status === 'success' ? <CheckCircle2 size={11} style={{ marginRight: 3 }} /> : <ShieldAlert size={11} style={{ marginRight: 3 }} />}
                        {run.status}
                      </span>
                    </td>
                    <td>{run.totalTenders}</td>
                    <td>{run.newTenders}</td>
                    <td>{run.amendedTenders}</td>
                    <td>{(run.durationMs / 1000).toFixed(1)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
