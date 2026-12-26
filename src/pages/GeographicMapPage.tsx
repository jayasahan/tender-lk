import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calculator,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Minus,
  Navigation,
  Plane,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';
import type {
  ContractAward,
  InfrastructureDataset,
  InfrastructureFacility,
  LogisticsProfile,
  LogisticsScenario,
  PlannedProcurement,
  RelevanceEvaluation,
  SourceCoverageSnapshot,
  SriLankaMapDataset,
  TenderRecord,
  UserGeoPoint,
  WatchedFilter,
} from '../types/tender';
import {
  ALL_DISTRICT_NAMES,
  DISTRICT_AGGREGATE_CENTERS,
  DISTRICT_TO_PROVINCE,
  haversineKm,
} from '../lib/sriLankaGeography';
import {
  findNearestFacilities,
  loadInfrastructureDataset,
  projectWgsToMapSvg,
} from '../lib/logisticsInfrastructure';
import {
  buildGoogleMapsDirectionsUrl,
  calculateLogisticsScenario,
  estimateDistrictStraightLineKm,
} from '../lib/logisticsCalculator';
import { formatColomboDateTime, formatCurrency } from '../lib/format';

type MapMetricLayer =
  | 'active'
  | 'new'
  | 'closing-soon'
  | 'planned'
  | 'awards'
  | 'relevant'
  | 'coverage';

const METRIC_LABELS: Record<MapMetricLayer, string> = {
  active: 'Active Tenders',
  new: 'New (48h)',
  'closing-soon': 'Closing ≤7d',
  planned: 'Planned (Radar)',
  awards: 'Contract Awards',
  relevant: 'Relevant Fit',
  coverage: 'Source Coverage',
};

interface GeographicMapPageProps {
  tenders: TenderRecord[];
  plannedItems: PlannedProcurement[];
  awardItems: ContractAward[];
  coverage: SourceCoverageSnapshot | null;
  relevanceMap: Record<string, RelevanceEvaluation | null>;
  watchedFilters: WatchedFilter[];
  logisticsProfile: LogisticsProfile;
  initialDistrict?: string;
  onSaveLogisticsProfile: (profile: LogisticsProfile) => void;
  onToggleWatchDistrict: (district: string) => void;
  onExploreDistrict: (province: string, district: string) => void;
  onAskGeminiDistrict: (district: string, districtTenders: TenderRecord[]) => void;
  onToast: (msg: string) => void;
}

interface DistrictAggregate {
  district: string;
  province: string;
  activeCount: number;
  totalLiveCount: number;
  multiDistrictCount: number;
  newCount: number;
  closingSoonCount: number;
  plannedCount: number;
  awardCount: number;
  relevantCount: number;
  registrySourcesCount: number;
  activeConnectorsCount: number;
  topCategories: [string, number][];
  topEntities: [string, number][];
  disclosedValueByCurrency: Record<string, number>;
  tenders: TenderRecord[];
}

function currencyMapSum(
  records: { estimatedValue?: { amount: number | null; currency: string | null }; awardValue?: { amount: number | null; currency: string | null } }[],
): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const r of records) {
    const val = r.awardValue ?? r.estimatedValue;
    if (val && typeof val.amount === 'number' && val.amount > 0 && val.currency) {
      sums[val.currency] = (sums[val.currency] ?? 0) + val.amount;
    }
  }
  return sums;
}

function createEmptyScenario(originDistrict: string, destinationDistrict: string, defaultRate: number | null, defaultCap: number | null, defaultReturn: boolean): LogisticsScenario {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: `Route: ${originDistrict} → ${destinationDistrict}`,
    originLabel: originDistrict,
    destinationLabel: destinationDistrict,
    oneWayRoadKm: null,
    returnTrip: defaultReturn,
    ratePerKm: defaultRate,
    vehicleCapacityTons: defaultCap,
    cargoWeightTons: null,
    loadingCost: null,
    unloadingCost: null,
    tolls: null,
    handlingFees: null,
    currency: 'LKR',
  };
}

export function GeographicMapPage({
  tenders,
  plannedItems,
  awardItems,
  coverage,
  relevanceMap,
  watchedFilters,
  logisticsProfile,
  initialDistrict,
  onSaveLogisticsProfile,
  onToggleWatchDistrict,
  onExploreDistrict,
  onAskGeminiDistrict,
  onToast,
}: GeographicMapPageProps) {
  const [mapData, setMapData] = useState<SriLankaMapDataset | null>(null);
  const [infraData, setInfraData] = useState<InfrastructureDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [metricLayer, setMetricLayer] = useState<MapMetricLayer>('active');
  const [showPorts, setShowPorts] = useState(false);
  const [showFishery, setShowFishery] = useState(false);
  const [showAirports, setShowAirports] = useState(false);
  const [showMyLocations, setShowMyLocations] = useState(false);
  const [accessibleTable, setAccessibleTable] = useState(false);

  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    initialDistrict && ALL_DISTRICT_NAMES.includes(initialDistrict) ? initialDistrict : 'Galle',
  );
  const [compareDistrict, setCompareDistrict] = useState<string | null>(null);
  const [showLogistics, setShowLogistics] = useState(false);

  // Pan & zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Private location editor state
  const [newLocLabel, setNewLocLabel] = useState('');
  const [newLocKind, setNewLocKind] = useState<UserGeoPoint['kind']>('warehouse');
  const [newLocDistrict, setNewLocDistrict] = useState('Colombo');

  // Logistics calculator scenarios (up to 3)
  const [scenarios, setScenarios] = useState<LogisticsScenario[]>(() => [
    createEmptyScenario(
      logisticsProfile.locations[0]?.district || 'Colombo',
      initialDistrict && ALL_DISTRICT_NAMES.includes(initialDistrict) ? initialDistrict : 'Galle',
      logisticsProfile.defaultRatePerKmLkr,
      logisticsProfile.defaultVehicleCapacityTons,
      logisticsProfile.defaultReturnTrip,
    ),
  ]);
  const [activeScenarioIdx, setActiveScenarioIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const base = import.meta.env.BASE_URL || '/';
    Promise.all([
      fetch(`${base}data/sri-lanka-map.json`).then((r) => {
        if (!r.ok) throw new Error(`Map geometry HTTP ${r.status}`);
        return r.json() as Promise<SriLankaMapDataset>;
      }),
      loadInfrastructureDataset(),
    ])
      .then(([m, infra]) => {
        if (cancelled) return;
        setMapData(m);
        setInfraData(infra);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (initialDistrict && ALL_DISTRICT_NAMES.includes(initialDistrict)) {
      setSelectedDistrict(initialDistrict);
    }
  }, [initialDistrict]);

  // Compute deduplicated district metrics
  const { districtStats, maxMetricValue, nationwideUnassignedCount } = useMemo(() => {
    const covByDist = new Map<string, { reg: number; act: number }>();
    for (const p of coverage?.provinces ?? []) {
      for (const d of p.districts) {
        covByDist.set(d.district, { reg: d.registrySourcesCount, act: d.activeConnectorsCount });
      }
    }

    const stats: Record<string, DistrictAggregate> = {};
    for (const d of ALL_DISTRICT_NAMES) {
      const cov = covByDist.get(d);
      stats[d] = {
        district: d,
        province: DISTRICT_TO_PROVINCE[d],
        activeCount: 0,
        totalLiveCount: 0,
        multiDistrictCount: 0,
        newCount: 0,
        closingSoonCount: 0,
        plannedCount: 0,
        awardCount: 0,
        relevantCount: 0,
        registrySourcesCount: cov?.reg ?? 0,
        activeConnectorsCount: cov?.act ?? 0,
        topCategories: [],
        topEntities: [],
        disclosedValueByCurrency: {},
        tenders: [],
      };
    }

    let unassigned = 0;
    const catMaps: Record<string, Record<string, number>> = {};
    const entMaps: Record<string, Record<string, number>> = {};

    for (const t of tenders) {
      const dists =
        t.districts && t.districts.length > 0
          ? Array.from(new Set(t.districts.filter((x) => stats[x])))
          : t.district && stats[t.district]
            ? [t.district]
            : [];
      if (dists.length === 0) {
        unassigned++;
        continue;
      }
      const isOpen = t.status === 'active' || t.status === 'closing-soon';
      const rel = relevanceMap[t.id];
      const isRelevant = Boolean(rel && (rel.recommendation === 'Pursue' || rel.recommendation === 'Investigate'));
      const isMulti = dists.length > 1;
      for (const d of dists) {
        const s = stats[d];
        s.totalLiveCount++;
        if (isOpen) s.activeCount++;
        if (isMulti) s.multiDistrictCount++;
        if (t.isNew) s.newCount++;
        if (t.status === 'closing-soon') s.closingSoonCount++;
        if (isRelevant) s.relevantCount++;
        s.tenders.push(t);
        catMaps[d] = catMaps[d] ?? {};
        catMaps[d][t.category] = (catMaps[d][t.category] ?? 0) + 1;
        entMaps[d] = entMaps[d] ?? {};
        entMaps[d][t.procuringEntity] = (entMaps[d][t.procuringEntity] ?? 0) + 1;
      }
    }

    for (const p of plannedItems) {
      if (p.district && stats[p.district]) stats[p.district].plannedCount++;
    }
    const awardBuckets: Record<string, ContractAward[]> = {};
    for (const a of awardItems) {
      if (a.district && stats[a.district]) {
        stats[a.district].awardCount++;
        awardBuckets[a.district] = awardBuckets[a.district] ?? [];
        awardBuckets[a.district].push(a);
      }
    }

    let maxVal = 1;
    for (const d of ALL_DISTRICT_NAMES) {
      const s = stats[d];
      s.topCategories = Object.entries(catMaps[d] ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
      s.topEntities = Object.entries(entMaps[d] ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 4);
      s.disclosedValueByCurrency = currencyMapSum([...s.tenders, ...(awardBuckets[d] ?? [])]);
      const v =
        metricLayer === 'active'
          ? s.totalLiveCount
          : metricLayer === 'new'
            ? s.newCount
            : metricLayer === 'closing-soon'
              ? s.closingSoonCount
              : metricLayer === 'planned'
                ? s.plannedCount
                : metricLayer === 'awards'
                  ? s.awardCount
                  : metricLayer === 'relevant'
                    ? s.relevantCount
                    : s.activeConnectorsCount;
      if (v > maxVal) maxVal = v;
    }

    return { districtStats: stats, maxMetricValue: maxVal, nationwideUnassignedCount: unassigned };
  }, [tenders, plannedItems, awardItems, coverage, relevanceMap, metricLayer]);

  const getMetricValue = useCallback(
    (d: string): number => {
      const s = districtStats[d];
      if (!s) return 0;
      switch (metricLayer) {
        case 'active': return s.totalLiveCount;
        case 'new': return s.newCount;
        case 'closing-soon': return s.closingSoonCount;
        case 'planned': return s.plannedCount;
        case 'awards': return s.awardCount;
        case 'relevant': return s.relevantCount;
        case 'coverage': return s.activeConnectorsCount;
      }
    },
    [districtStats, metricLayer],
  );

  const fillOpacityForValue = (val: number): number => {
    if (val <= 0) return 0.08;
    const ratio = Math.min(1, Math.sqrt(val / Math.max(1, maxMetricValue)));
    return Math.round((0.18 + ratio * 0.72) * 100) / 100;
  };

  const selectedStats = districtStats[selectedDistrict];
  const compareStats = compareDistrict ? districtStats[compareDistrict] : null;
  const isDistrictWatched = watchedFilters.some(
    (w) => w.kind === 'district' && w.value === selectedDistrict,
  );

  const nearbyFacilities = useMemo(() => {
    if (!infraData) return { cargoPorts: [], fishery: [], airports: [] };
    const center = DISTRICT_AGGREGATE_CENTERS[selectedDistrict];
    if (!center) return { cargoPorts: [], fishery: [], airports: [] };
    return {
      cargoPorts: findNearestFacilities(infraData.facilities, center.lat, center.lng, {
        category: 'commercial-port',
        limit: 3,
      }),
      fishery: findNearestFacilities(infraData.facilities, center.lat, center.lng, {
        category: 'fishery-harbour',
        limit: 2,
      }),
      airports: findNearestFacilities(infraData.facilities, center.lat, center.lng, {
        category: 'airport',
        limit: 3,
      }),
    };
  }, [infraData, selectedDistrict]);

  const visibleMarkers = useMemo(() => {
    if (!infraData || !mapData) return [];
    const list: { facility: InfrastructureFacility; x: number; y: number }[] = [];
    for (const f of infraData.facilities) {
      if (f.category === 'commercial-port' && !showPorts) continue;
      if (f.category === 'fishery-harbour' && !showFishery) continue;
      if (f.category === 'airport' && !showAirports) continue;
      const pt = projectWgsToMapSvg(f.lat, f.lng, mapData.viewBox, mapData.bbox);
      list.push({ facility: f, x: pt.x, y: pt.y });
    }
    return list;
  }, [infraData, mapData, showPorts, showFishery, showAirports]);

  const userLocationMarkers = useMemo(() => {
    if (!showMyLocations || !mapData) return [];
    return logisticsProfile.locations
      .map((loc) => {
        const coords =
          loc.lat !== null && loc.lng !== null
            ? { lat: loc.lat, lng: loc.lng }
            : DISTRICT_AGGREGATE_CENTERS[loc.district];
        if (!coords) return null;
        const pt = projectWgsToMapSvg(coords.lat, coords.lng, mapData.viewBox, mapData.bbox);
        return { loc, x: pt.x, y: pt.y };
      })
      .filter((x): x is { loc: UserGeoPoint; x: number; y: number } => Boolean(x));
  }, [showMyLocations, logisticsProfile.locations, mapData]);

  const handleShareRegion = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#/map?district=${encodeURIComponent(selectedDistrict)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Tender LK — ${selectedDistrict} District`, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        onToast(`Copied regional map link for ${selectedDistrict}.`);
      }
    } catch {
      onToast(`Regional view link: #/map?district=${encodeURIComponent(selectedDistrict)}`);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (zoom <= 1) return;
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  };
  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const activeScenario = scenarios[activeScenarioIdx] ?? scenarios[0];
  const scenarioCalc = calculateLogisticsScenario(activeScenario);
  const straightLineEst = estimateDistrictStraightLineKm(
    activeScenario.originLabel,
    activeScenario.destinationLabel,
  );

  const updateActiveScenario = (patch: Partial<LogisticsScenario>) => {
    setScenarios((prev) =>
      prev.map((sc, idx) => (idx === activeScenarioIdx ? { ...sc, ...patch } : sc)),
    );
  };

  const handleAddUserLocation = () => {
    if (!newLocLabel.trim()) return;
    const center = DISTRICT_AGGREGATE_CENTERS[newLocDistrict];
    const nextPoint: UserGeoPoint = {
      id: `loc-${Date.now()}`,
      label: newLocLabel.trim(),
      kind: newLocKind,
      district: newLocDistrict,
      lat: center?.lat ?? null,
      lng: center?.lng ?? null,
    };
    onSaveLogisticsProfile({
      ...logisticsProfile,
      locations: [...logisticsProfile.locations, nextPoint],
      updatedAt: new Date().toISOString(),
    });
    setNewLocLabel('');
    onToast(`Saved private location "${nextPoint.label}" on this device.`);
  };

  const handleRemoveUserLocation = (id: string) => {
    onSaveLogisticsProfile({
      ...logisticsProfile,
      locations: logisticsProfile.locations.filter((l) => l.id !== id),
      updatedAt: new Date().toISOString(),
    });
  };

  const renderDistrictSummaryCard = (s: DistrictAggregate, isCompare = false) => {
    const valEntries = Object.entries(s.disclosedValueByCurrency);
    return (
      <div className="surface surface-padded" style={isCompare ? { borderColor: 'var(--status-info)' } : undefined}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-tertiary)', fontWeight: 600 }}>
              {isCompare ? 'Comparing District' : `${s.province} Province`}
            </div>
            <h2 style={{ margin: '2px 0 0', fontSize: 20, fontFamily: 'var(--font-display)' }}>
              {s.district} District
            </h2>
          </div>
          {isCompare ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCompareDistrict(null)}>
              Close
            </button>
          ) : (
            <button
              type="button"
              className={`btn btn-sm ${isDistrictWatched ? 'btn-primary' : ''}`}
              onClick={() => onToggleWatchDistrict(s.district)}
            >
              {isDistrictWatched ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
              {isDistrictWatched ? 'Watching' : 'Watch'}
            </button>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBottom: 12 }}>
          <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Live / Open</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{s.totalLiveCount} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--status-ok)' }}>({s.activeCount} open)</span></div>
          </div>
          <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>New / ≤7d</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{s.newCount} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--status-danger)' }}>/ {s.closingSoonCount}</span></div>
          </div>
          <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Plans / Awards</div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{s.plannedCount} <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-secondary)' }}>/ {s.awardCount}</span></div>
          </div>
        </div>

        {s.multiDistrictCount > 0 && (
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
            Includes <strong>{s.multiDistrictCount}</strong> multi-district tender(s). National totals deduplicate by tender ID.
          </div>
        )}

        {s.totalLiveCount === 0 && (
          <div className="banner banner-info" style={{ fontSize: 12, marginBottom: 10, padding: '8px 10px' }}>
            No live notices currently mapped to {s.district}. Zero collected records does not imply zero local procurement activity — regional sources may be offline or manual-only.
          </div>
        )}

        {valEntries.length > 0 && (
          <div style={{ fontSize: 12, marginBottom: 10 }}>
            <strong>Disclosed Values (separate by currency):</strong>{' '}
            {valEntries.map(([curr, amt]) => formatCurrency(amt, curr)).join(' · ')}
          </div>
        )}

        {s.topCategories.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Top Categories</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {s.topCategories.map(([cat, cnt]) => (
                <span key={cat} className="badge badge-muted">{cat} ({cnt})</span>
              ))}
            </div>
          </div>
        )}

        {s.topEntities.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Procuring Institutions</div>
            <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: 'var(--text-secondary)' }}>
              {s.topEntities.map(([ent, cnt]) => (
                <li key={ent}>{ent} ({cnt})</li>
              ))}
            </ul>
          </div>
        )}

        <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginBottom: 12 }}>
          Source coverage: <strong>{s.registrySourcesCount}</strong> cataloged · <strong>{s.activeConnectorsCount}</strong> active local connector(s)
          {coverage?.generatedAt ? ` · Updated ${formatColomboDateTime(coverage.generatedAt)}` : ''}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onExploreDistrict(s.province, s.district)}>
            View Tenders <ArrowRight size={13} />
          </button>
          {!isCompare && (
            <>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  const other = ALL_DISTRICT_NAMES.find((d) => d !== s.district && d === 'Colombo') || 'Kandy';
                  setCompareDistrict(compareDistrict ? null : other);
                }}
              >
                {compareDistrict ? 'Hide Compare' : 'Compare District'}
              </button>
              <button type="button" className="btn btn-sm btn-ai" onClick={() => onAskGeminiDistrict(s.district, s.tenders)}>
                <Sparkles size={13} /> Ask Gemini
              </button>
              <button type="button" className="btn btn-sm" onClick={handleShareRegion}>
                <Share2 size={13} /> Share
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // Offline-Capable Vector Map &amp; Logistics</div>
          <h1 className="page-title">Sri Lanka Geographic Intelligence</h1>
          <p className="page-subtitle">
            All 9 provinces &amp; 25 districts rendered via local simplified vector geometry (zero paid tiles/APIs) · <strong>{nationwideUnassignedCount}</strong> nationwide/unspecified notice(s) excluded from district counts to prevent false Colombo skew.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${accessibleTable ? 'btn-primary' : ''}`}
            onClick={() => setAccessibleTable((v) => !v)}
          >
            <Table2 size={14} /> {accessibleTable ? 'Map View' : 'District Table'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${showLogistics ? 'btn-primary' : ''}`}
            onClick={() => setShowLogistics((v) => !v)}
          >
            <Calculator size={14} /> Logistics Calculator
          </button>
        </div>
      </div>

      {/* Compact Layer Selector */}
      <section className="surface surface-padded" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5, marginRight: 4 }}>
              <Layers size={14} color="var(--brand)" /> Choropleth:
            </span>
            {(Object.keys(METRIC_LABELS) as MapMetricLayer[]).map((m) => (
              <button
                key={m}
                type="button"
                className={`btn btn-sm ${metricLayer === m ? 'btn-primary' : ''}`}
                onClick={() => setMetricLayer(m)}
              >
                {METRIC_LABELS[m]}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontSize: 12 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input type="checkbox" checked={showPorts} onChange={(e) => setShowPorts(e.target.checked)} />
              <Anchor size={13} /> Commercial Ports
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input type="checkbox" checked={showFishery} onChange={(e) => setShowFishery(e.target.checked)} />
              Fishery Harbours
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input type="checkbox" checked={showAirports} onChange={(e) => setShowAirports(e.target.checked)} />
              <Plane size={13} /> Airports
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input type="checkbox" checked={showMyLocations} onChange={(e) => setShowMyLocations(e.target.checked)} />
              <Building2 size={13} /> My Locations
            </label>
          </div>
        </div>
      </section>

      {loadError && (
        <div className="banner banner-warn">
          Could not load local map assets: {loadError}. Switch to <strong>District Table</strong> for full district metrics.
        </div>
      )}

      {/* Main Split Grid: Map/Table + District Intelligence */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, alignItems: 'start' }}>
        <section className="surface surface-padded" style={{ position: 'relative', overflow: 'hidden' }}>
          {accessibleTable || !mapData ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>District</th>
                    <th>Province</th>
                    <th>Live</th>
                    <th>Open</th>
                    <th>≤7d</th>
                    <th>Plans</th>
                    <th>Awards</th>
                    <th>Active Src</th>
                  </tr>
                </thead>
                <tbody>
                  {ALL_DISTRICT_NAMES.map((d) => {
                    const s = districtStats[d];
                    return (
                      <tr
                        key={d}
                        onClick={() => setSelectedDistrict(d)}
                        style={{
                          cursor: 'pointer',
                          background: d === selectedDistrict ? 'var(--brand-soft)' : undefined,
                        }}
                      >
                        <td><strong>{d}</strong></td>
                        <td>{s.province}</td>
                        <td>{s.totalLiveCount}</td>
                        <td>{s.activeCount}</td>
                        <td>{s.closingSoonCount}</td>
                        <td>{s.plannedCount}</td>
                        <td>{s.awardCount}</td>
                        <td>{s.activeConnectorsCount}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Layer: <strong>{METRIC_LABELS[metricLayer]}</strong> (max {maxMetricValue}) · Tap or Tab+Enter a district
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn btn-icon btn-sm" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3.5, Math.round((z + 0.35) * 100) / 100))}>
                    <Plus size={14} />
                  </button>
                  <button type="button" className="btn btn-icon btn-sm" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.35) * 100) / 100))}>
                    <Minus size={14} />
                  </button>
                  <button type="button" className="btn btn-icon btn-sm" aria-label="Reset zoom" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-hairline)',
                  background: 'var(--bg-canvas)',
                  touchAction: zoom > 1 ? 'none' : 'pan-y',
                  overflow: 'hidden',
                }}
              >
                <svg
                  viewBox={`0 0 ${mapData.viewBox.width} ${mapData.viewBox.height}`}
                  role="img"
                  aria-label="Interactive choropleth map of Sri Lanka's 25 districts"
                  style={{ width: '100%', height: 'auto', maxHeight: 590, display: 'block', cursor: zoom > 1 ? 'grab' : 'default' }}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                >
                  <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
                    {mapData.districts.map((feat) => {
                      const val = getMetricValue(feat.district);
                      const isSelected = feat.district === selectedDistrict;
                      const isCompared = feat.district === compareDistrict;
                      return (
                        <path
                          key={feat.district}
                          d={feat.path}
                          tabIndex={0}
                          role="button"
                          aria-label={`${feat.district} district (${feat.province}): ${val} ${METRIC_LABELS[metricLayer]}`}
                          fill="var(--brand)"
                          fillOpacity={fillOpacityForValue(val)}
                          stroke={isSelected ? 'var(--text-primary)' : isCompared ? 'var(--status-info)' : 'var(--bg-surface)'}
                          strokeWidth={isSelected ? 2.4 : isCompared ? 2 : 1}
                          style={{ cursor: 'pointer', transition: 'fill-opacity 180ms ease, stroke 150ms ease' }}
                          onClick={() => setSelectedDistrict(feat.district)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDistrict(feat.district);
                            }
                          }}
                        >
                          <title>{`${feat.district} (${feat.province}) — ${val} ${METRIC_LABELS[metricLayer]}`}</title>
                        </path>
                      );
                    })}

                    {/* District count labels for readable major polygons */}
                    {mapData.districts
                      .filter((f) => f.area >= 1200 || zoom >= 1.5 || f.district === selectedDistrict)
                      .map((feat) => (
                        <text
                          key={`lbl-${feat.district}`}
                          x={feat.labelX}
                          y={feat.labelY}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fontSize={zoom >= 1.5 ? 9 : 8.5}
                          fontWeight={feat.district === selectedDistrict ? 700 : 600}
                          fill="var(--text-primary)"
                          style={{ pointerEvents: 'none', userSelect: 'none' }}
                        >
                          {getMetricValue(feat.district)}
                        </text>
                      ))}

                    {/* Verified Infrastructure Markers (opt-in only) */}
                    {visibleMarkers.map(({ facility, x, y }) => {
                      const color =
                        facility.category === 'commercial-port'
                          ? '#0a7f5a'
                          : facility.category === 'airport'
                            ? '#1d4ed8'
                            : '#b45309';
                      return (
                        <g key={facility.id} transform={`translate(${x} ${y})`}>
                          {facility.category === 'commercial-port' ? (
                            <rect x={-5} y={-5} width={10} height={10} rx={2} fill={color} stroke="#fff" strokeWidth={1.5} />
                          ) : facility.category === 'airport' ? (
                            <polygon points="0,-6 6,5 -6,5" fill={color} stroke="#fff" strokeWidth={1.2} />
                          ) : (
                            <circle r={4} fill={color} stroke="#fff" strokeWidth={1.2} />
                          )}
                          <title>
                            {`${facility.name} · ${facility.cargoCapable ? 'Cargo Capable' : 'Non-Cargo / Limited'} (${facility.coordinateSource})`}
                          </title>
                        </g>
                      );
                    })}

                    {/* User Private Locations */}
                    {userLocationMarkers.map(({ loc, x, y }) => (
                      <g key={loc.id} transform={`translate(${x} ${y})`}>
                        <circle r={6} fill="#dc2626" stroke="#fff" strokeWidth={2} />
                        <title>{`Private location: ${loc.label} (${loc.district})`}</title>
                      </g>
                    ))}
                  </g>
                </svg>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, fontSize: 11, color: 'var(--text-tertiary)', flexWrap: 'wrap', gap: 8 }}>
                <span>Low (0) → High ({maxMetricValue}) {METRIC_LABELS[metricLayer]}</span>
                <span>District polygons represent district aggregates, not exact delivery sites.</span>
              </div>
            </>
          )}
        </section>

        {/* Right Column: District Intelligence + Nearby Verified Infrastructure */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {selectedStats && renderDistrictSummaryCard(selectedStats)}

          {compareStats && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <label className="field-label" htmlFor="compare-district-select" style={{ margin: 0 }}>Compare with:</label>
                <select
                  id="compare-district-select"
                  className="field-select"
                  value={compareDistrict || ''}
                  onChange={(e) => setCompareDistrict(e.target.value || null)}
                >
                  {ALL_DISTRICT_NAMES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              {renderDistrictSummaryCard(compareStats, true)}
            </div>
          )}

          {/* Nearby Verified Infrastructure */}
          {infraData && (
            <section className="surface surface-padded">
              <h3 style={{ margin: '0 0 8px', fontSize: 15, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Compass size={15} color="var(--brand)" /> Nearby Verified Infrastructure ({selectedDistrict} center)
              </h3>
              <p style={{ margin: '0 0 10px', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                Distances are <strong>approximate straight-line (Haversine)</strong> from the district town center — NOT road travel distance. Always verify customs/cargo acceptance with operators.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
                <div>
                  <strong>Commercial Ports (SLPA):</strong>
                  {nearbyFacilities.cargoPorts.map(({ facility, straightLineKm }) => (
                    <div key={facility.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 6 }}>
                      <span>
                        {facility.name}{' '}
                        <span className={`badge ${facility.cargoCapable ? 'badge-ok' : 'badge-warn'}`}>
                          {facility.cargoCapable ? 'Cargo Capable' : 'Limited / Non-Cargo'}
                        </span>
                      </span>
                      <span style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>~{straightLineKm} km</span>
                    </div>
                  ))}
                </div>
                <div>
                  <strong>Airports (AASL / CAASL):</strong>
                  {nearbyFacilities.airports.map(({ facility, straightLineKm }) => (
                    <div key={facility.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 6 }}>
                      <span>
                        {facility.name}{' '}
                        <span className={`badge ${facility.cargoCapable ? 'badge-ok' : 'badge-muted'}`}>
                          {facility.cargoCapable ? 'Cargo Capable' : 'Domestic / No Freight Hub'}
                        </span>
                      </span>
                      <span style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>~{straightLineKm} km</span>
                    </div>
                  ))}
                </div>
                <div>
                  <strong>Fishery Harbours (CFHC — non-commercial cargo):</strong>
                  {nearbyFacilities.fishery.map(({ facility, straightLineKm }) => (
                    <div key={facility.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, gap: 6 }}>
                      <span>{facility.name}</span>
                      <span style={{ whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>~{straightLineKm} km</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Private Logistics & Distance Calculator Drawer */}
      {showLogistics && (
        <section className="surface surface-padded" style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 17, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 7 }}>
                <Calculator size={17} color="var(--brand)" /> Private Logistics &amp; Distance Calculator
              </h2>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                Stored privately in IndexedDB on this device. Zero paid routing APIs. Confirm road distances via Google Maps Directions.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {scenarios.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`btn btn-sm ${idx === activeScenarioIdx ? 'btn-primary' : ''}`}
                  onClick={() => setActiveScenarioIdx(idx)}
                >
                  Scenario {idx + 1}
                </button>
              ))}
              {scenarios.length < 3 && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const next = createEmptyScenario(
                      activeScenario.originLabel,
                      selectedDistrict,
                      logisticsProfile.defaultRatePerKmLkr,
                      logisticsProfile.defaultVehicleCapacityTons,
                      logisticsProfile.defaultReturnTrip,
                    );
                    setScenarios((prev) => [...prev, next]);
                    setActiveScenarioIdx(scenarios.length);
                  }}
                >
                  + Scenario
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 14 }}>
            <div>
              <label className="field-label" htmlFor="log-origin">Origin District</label>
              <select
                id="log-origin"
                className="field-select"
                style={{ width: '100%' }}
                value={activeScenario.originLabel}
                onChange={(e) => updateActiveScenario({ originLabel: e.target.value })}
              >
                {ALL_DISTRICT_NAMES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="log-dest">Destination District</label>
              <select
                id="log-dest"
                className="field-select"
                style={{ width: '100%' }}
                value={activeScenario.destinationLabel}
                onChange={(e) => updateActiveScenario({ destinationLabel: e.target.value })}
              >
                {ALL_DISTRICT_NAMES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="log-road-km">Confirmed One-Way Road Distance (km)</label>
              <input
                id="log-road-km"
                type="number"
                min={0}
                step={0.5}
                placeholder={straightLineEst !== null ? `~${straightLineEst} km straight-line` : 'Enter km'}
                className="field-input"
                style={{ width: '100%' }}
                value={activeScenario.oneWayRoadKm ?? ''}
                onChange={(e) => updateActiveScenario({ oneWayRoadKm: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="log-rate">Transport Rate ({activeScenario.currency} / km)</label>
              <input
                id="log-rate"
                type="number"
                min={0}
                className="field-input"
                style={{ width: '100%' }}
                value={activeScenario.ratePerKm ?? ''}
                onChange={(e) => updateActiveScenario({ ratePerKm: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="log-cargo">Cargo Weight (tons)</label>
              <input
                id="log-cargo"
                type="number"
                min={0}
                step={0.5}
                className="field-input"
                style={{ width: '100%' }}
                value={activeScenario.cargoWeightTons ?? ''}
                onChange={(e) => updateActiveScenario({ cargoWeightTons: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="log-cap">Vehicle Capacity (tons)</label>
              <input
                id="log-cap"
                type="number"
                min={0.5}
                step={0.5}
                className="field-input"
                style={{ width: '100%' }}
                value={activeScenario.vehicleCapacityTons ?? ''}
                onChange={(e) => updateActiveScenario({ vehicleCapacityTons: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="log-loading">Loading + Unloading ({activeScenario.currency})</label>
              <input
                id="log-loading"
                type="number"
                min={0}
                className="field-input"
                style={{ width: '100%' }}
                value={activeScenario.loadingCost ?? ''}
                onChange={(e) => updateActiveScenario({ loadingCost: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="log-tolls">Tolls &amp; Handling ({activeScenario.currency})</label>
              <input
                id="log-tolls"
                type="number"
                min={0}
                className="field-input"
                style={{ width: '100%' }}
                value={activeScenario.tolls ?? ''}
                onChange={(e) => updateActiveScenario({ tolls: e.target.value === '' ? null : Number(e.target.value) })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={activeScenario.returnTrip}
                onChange={(e) => updateActiveScenario({ returnTrip: e.target.checked })}
              />
              Include empty return trip (2× distance)
            </label>
            <a
              className="btn btn-sm"
              href={buildGoogleMapsDirectionsUrl({
                origin: activeScenario.originLabel,
                destination: activeScenario.destinationLabel,
              })}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={13} /> Open Google Maps Directions <ExternalLink size={12} />
            </a>
            {straightLineEst !== null && (
              <span className="badge badge-muted">
                Approx. straight-line: ~{straightLineEst} km (NOT road distance)
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, padding: 12, borderRadius: 'var(--radius-sm)', background: 'var(--bg-canvas)', border: '1px solid var(--border-hairline)', marginBottom: 14 }}>
            <div><div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Required Trips</div><div style={{ fontSize: 18, fontWeight: 700 }}>{scenarioCalc.requiredTrips}</div></div>
            <div><div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Billable Distance</div><div style={{ fontSize: 18, fontWeight: 700 }}>{scenarioCalc.billableDistanceKm !== null ? `${scenarioCalc.billableDistanceKm} km` : '—'}</div></div>
            <div><div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Transport Subtotal</div><div style={{ fontSize: 18, fontWeight: 700 }}>{scenarioCalc.transportSubtotal !== null ? formatCurrency(scenarioCalc.transportSubtotal, activeScenario.currency) : '—'}</div></div>
            <div><div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Total Est. Cost</div><div style={{ fontSize: 18, fontWeight: 700, color: 'var(--brand)' }}>{scenarioCalc.totalEstimatedCost !== null ? formatCurrency(scenarioCalc.totalEstimatedCost, activeScenario.currency) : '—'}</div></div>
          </div>

          {scenarioCalc.missingInputs.length > 0 && (
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
              Missing inputs: {scenarioCalc.missingInputs.join(', ')}.
            </div>
          )}

          {/* Private Warehouses / Head Office */}
          <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 12 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={14} color="var(--brand)" /> My Private Locations (never sent to GitHub)
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <input
                type="text"
                className="field-input"
                placeholder="Label (e.g. Galle Warehouse)"
                value={newLocLabel}
                onChange={(e) => setNewLocLabel(e.target.value)}
              />
              <select className="field-select" value={newLocKind} onChange={(e) => setNewLocKind(e.target.value as UserGeoPoint['kind'])}>
                <option value="head-office">Head Office</option>
                <option value="warehouse">Warehouse</option>
                <option value="supplier">Supplier</option>
                <option value="distribution">Distribution Point</option>
              </select>
              <select className="field-select" value={newLocDistrict} onChange={(e) => setNewLocDistrict(e.target.value)}>
                {ALL_DISTRICT_NAMES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <button type="button" className="btn btn-sm btn-primary" onClick={handleAddUserLocation}>
                Save Location
              </button>
            </div>
            {logisticsProfile.locations.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {logisticsProfile.locations.map((loc) => (
                  <span key={loc.id} className="badge badge-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {loc.label} ({loc.district})
                    <button
                      type="button"
                      aria-label={`Remove ${loc.label}`}
                      onClick={() => handleRemoveUserLocation(loc.id)}
                      style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', color: 'inherit', display: 'inline-flex' }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Required Open-Data Attribution */}
      <footer style={{ marginTop: 18, fontSize: 11.5, color: 'var(--text-tertiary)', lineHeight: 1.5 }}>
        <div>{mapData?.attribution || 'Administrative boundaries © OpenStreetMap contributors via geoBoundaries (ODbL 1.0).'}</div>
        {infraData && <div>{infraData.attribution}</div>}
      </footer>
    </div>
  );
}

// Re-export haversineKm check reference (used in logistics panel distance checks if needed)
export { haversineKm };

export default GeographicMapPage;
