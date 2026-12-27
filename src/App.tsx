import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BookmarkCheck,
  Calendar,
  Command,
  Compass,
  Download,
  FileSearch,
  FileText,
  GitCompare,
  Home,
  Inbox,
  KeyRound,
  Map as MapIcon,
  Moon,
  MoreHorizontal,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Radio,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import type {
  AmendmentsFile,
  AwardsDataset,
  BidEconomicsModel,
  BusinessProfile,
  ContractAward,
  CrawlRunTelemetry,
  DigestEntry,
  GeminiChatMessage,
  LogisticsProfile,
  PlannedDataset,
  PlannedProcurement,
  PrivateExtractionCorrection,
  RelevanceEvaluation,
  SourceCoverageSnapshot,
  SyncStatus,
  TenderRecord,
  TendersDataset,
  UserGeoOverride,
  UserTenderState,
  WatchedFilter,
} from './types/tender';
import {
  clearAllPrivateData,
  clearChatHistory,
  defaultLogisticsProfile,
  defaultUserTenderState,
  deleteGeoOverride,
  deleteProfile,
  deleteWatchedFilter,
  exportWorkspaceBackup,
  importWorkspaceBackup,
  loadAllBidEconomics,
  loadAllGeoOverrides,
  loadAllUserTenderStates,
  loadChatHistory,
  loadCrawlHistory,
  loadLogisticsProfile,
  loadManualImports,
  loadPreferences,
  loadProfiles,
  loadRecentViews,
  loadWatchedFilters,
  recordRecentView,
  saveBidEconomics,
  saveChatMessage,
  saveCrawlRun,
  saveGeoOverride,
  saveLogisticsProfile,
  saveManualImports,
  savePreferences,
  saveProfile,
  saveUserTenderState,
  saveWatchedFilter,
  type LocalWorkspaceBackup,
  type RecentViewEntry,
  type UiPreferences,
} from './lib/storage';
import {
  applyAppearanceToDocument,
  loadAppearanceSettings,
  resetAppearanceSettings,
  resolveColorMode,
  saveAppearanceSettings,
  type AppearanceSettings,
} from './lib/themeEngine';
import { runViewTransition } from './lib/motion';
import { getDesktopBridge } from './lib/desktopBridge';
import { parsePromisePageUniversal } from './lib/crawlerCore';
import { evaluateTenderRelevance } from './lib/relevance';
import { formatRelativeTime } from './lib/format';
import { getStoredGeminiApiKey } from './lib/geminiClient';
import {
  classifyInboxBuckets,
  initializeInboxBaseline,
  updateLastVisitAt,
} from './lib/inboxEngine';
import { buildPersonalizationSignals } from './lib/personalization';
import type { GeminiChatScope } from './pages/GeminiChatPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorePage } from './pages/ExplorePage';
import { TenderDetailPage } from './pages/TenderDetailPage';
import {
  ComparePage,
  DigestsPage,
  SavedPage,
  SettingsPage,
} from './pages/WorkspacePages';
import { BrandLogo } from './components/BrandLogo';
import { SplashScreen } from './components/SplashScreen';
import { GeminiModal } from './components/GeminiModal';
import { ShareModal } from './components/ShareModal';
import { ImportPromiseModal } from './components/ImportPromiseModal';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { LiveSriLankaClock } from './components/LiveSriLankaClock';
import { CommandPalette } from './components/CommandPalette';
import { SlidingTabs } from './components/SlidingTabs';

const SIDEBAR_COLLAPSED_KEY = 'tender-lk-sidebar-collapsed';

// Lazy-loaded secondary routes (keeps initial JS bundle well under 196 kB gzip)
const GeographicMapPage = lazy(() => import('./pages/GeographicMapPage'));
const CalendarPage = lazy(() =>
  import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })),
);
const AppearanceSettingsPage = lazy(() =>
  import('./pages/AppearanceSettingsPage').then((m) => ({ default: m.AppearanceSettingsPage })),
);
const AiSettingsPage = lazy(() =>
  import('./pages/AiSettingsPage').then((m) => ({ default: m.AiSettingsPage })),
);
const DownloadsDevicesPage = lazy(() =>
  import('./pages/DownloadsDevicesPage').then((m) => ({ default: m.DownloadsDevicesPage })),
);
const SourceCoveragePage = lazy(() =>
  import('./pages/SourceCoveragePage').then((m) => ({ default: m.SourceCoveragePage })),
);
const ProcurementRadarPage = lazy(() =>
  import('./pages/ProcurementRadarPage').then((m) => ({ default: m.ProcurementRadarPage })),
);
const ContractAwardsPage = lazy(() =>
  import('./pages/ContractAwardsPage').then((m) => ({ default: m.ContractAwardsPage })),
);
const CrawlPromisePage = lazy(() =>
  import('./pages/CrawlPromisePage').then((m) => ({ default: m.CrawlPromisePage })),
);
const TenderInboxPage = lazy(() =>
  import('./pages/TenderInboxPage').then((m) => ({ default: m.TenderInboxPage })),
);
const ExtractionReviewPage = lazy(() =>
  import('./pages/ExtractionReviewPage').then((m) => ({ default: m.ExtractionReviewPage })),
);
const GeminiChatPage = lazy(() =>
  import('./pages/GeminiChatPage').then((m) => ({ default: m.GeminiChatPage })),
);

type RouteState =
  | { page: 'dashboard' }
  | { page: 'inbox' }
  | {
      page: 'explore';
      province?: string;
      district?: string;
      status?: string;
      noticeType?: string;
    }
  | { page: 'map'; district?: string }
  | { page: 'radar' }
  | { page: 'awards' }
  | { page: 'crawl'; autoImportClipboard: boolean }
  | { page: 'downloads' }
  | { page: 'gemini'; focusedTenderId: string | null; scope?: GeminiChatScope; district?: string }
  | { page: 'ai-settings' }
  | { page: 'appearance' }
  | { page: 'digests' }
  | { page: 'saved' }
  | { page: 'calendar' }
  | { page: 'compare' }
  | { page: 'coverage' }
  | { page: 'review' }
  | { page: 'settings' }
  | { page: 'tender'; id: string; publicShare: boolean };

function parseHashRoute(): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');

  if (!pathPart || pathPart === 'dashboard') return { page: 'dashboard' };
  if (pathPart === 'inbox') return { page: 'inbox' };
  if (pathPart === 'explore' || pathPart === 'tenders') {
    return {
      page: 'explore',
      province: params.get('province') || undefined,
      district: params.get('district') || undefined,
      status: params.get('status') || undefined,
      noticeType: params.get('type') || undefined,
    };
  }
  if (pathPart === 'map' || pathPart === 'geo') {
    return {
      page: 'map',
      district: params.get('district') || undefined,
    };
  }
  if (pathPart === 'radar' || pathPart === 'plans') return { page: 'radar' };
  if (pathPart === 'awards') return { page: 'awards' };
  if (pathPart === 'crawl') {
    return { page: 'crawl', autoImportClipboard: params.get('import') === 'clipboard' };
  }
  if (pathPart === 'downloads' || pathPart === 'devices') return { page: 'downloads' };
  if (pathPart === 'gemini') {
    const sc = params.get('scope') as GeminiChatScope | null;
    return {
      page: 'gemini',
      focusedTenderId: params.get('tender'),
      scope: sc || undefined,
      district: params.get('district') || undefined,
    };
  }
  if (pathPart === 'ai-settings') return { page: 'ai-settings' };
  if (pathPart === 'appearance' || pathPart === 'themes') return { page: 'appearance' };
  if (pathPart === 'digests') return { page: 'digests' };
  if (pathPart === 'saved' || pathPart === 'shortlist') return { page: 'saved' };
  if (pathPart === 'calendar') return { page: 'calendar' };
  if (pathPart === 'compare') return { page: 'compare' };
  if (pathPart === 'coverage' || pathPart === 'sync') return { page: 'coverage' };
  if (pathPart === 'review' || pathPart === 'extraction-review') return { page: 'review' };
  if (pathPart === 'settings') return { page: 'settings' };
  if (pathPart.startsWith('tender/')) {
    return { page: 'tender', id: decodeURIComponent(pathPart.slice('tender/'.length)), publicShare: false };
  }
  if (pathPart.startsWith('share/')) {
    return { page: 'tender', id: decodeURIComponent(pathPart.slice('share/'.length)), publicShare: true };
  }
  return { page: 'dashboard' };
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [route, setRoute] = useState<RouteState>(parseHashRoute);
  const [publicTenders, setPublicTenders] = useState<TenderRecord[]>([]);
  const [plannedItems, setPlannedItems] = useState<PlannedProcurement[]>([]);
  const [awardItems, setAwardItems] = useState<ContractAward[]>([]);
  const [coverage, setCoverage] = useState<SourceCoverageSnapshot | null>(null);
  const [manualImports, setManualImports] = useState<TenderRecord[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [digests, setDigests] = useState<DigestEntry[]>([]);
  const [amendments, setAmendments] = useState<AmendmentsFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);

  const [userStates, setUserStates] = useState<Record<string, UserTenderState>>({});
  const [profiles, setProfiles] = useState<BusinessProfile[]>([]);
  const [recentViews, setRecentViews] = useState<RecentViewEntry[]>([]);
  const [crawlHistory, setCrawlHistory] = useState<CrawlRunTelemetry[]>([]);
  const [chatHistory, setChatHistory] = useState<GeminiChatMessage[]>([]);
  const [bidEconomicsMap, setBidEconomicsMap] = useState<Record<string, BidEconomicsModel>>({});
  const [geoOverridesMap, setGeoOverridesMap] = useState<Record<string, UserGeoOverride>>({});
  const [watchedFilters, setWatchedFilters] = useState<WatchedFilter[]>([]);
  const [logisticsProfile, setLogisticsProfile] = useState<LogisticsProfile>(defaultLogisticsProfile);
  const [prefs, setPrefs] = useState<UiPreferences>(loadPreferences);
  const [appearance, setAppearance] = useState<AppearanceSettings>(loadAppearanceSettings);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [, setKeyRevision] = useState(0);
  const [personalizationRev, setPersonalizationRev] = useState(0);
  const [lastVisitAt, setLastVisitAt] = useState<string | null>(
    () => initializeInboxBaseline().lastVisitAt,
  );
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mobileMorePopoverRef = useRef<HTMLDivElement | null>(null);
  const mobileMoreBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const previousListPageRef = useRef<'dashboard' | 'explore' | 'inbox'>('explore');
  const currentPageRef = useRef<RouteState['page']>(route.page);
  currentPageRef.current = route.page;

  const [searchQuery, setSearchQuery] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [geminiTarget, setGeminiTarget] = useState<TenderRecord[] | null>(null);
  const [geminiSeedPrompt, setGeminiSeedPrompt] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<TenderRecord | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [swUpdateWaiting, setSwUpdateWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed));
    } catch {
      // Ignore storage restrictions
    }
  }, [sidebarCollapsed]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3400);
  }, []);

  const restoreOrResetScroll = useCallback((prevPage: RouteState['page'], nextPage: RouteState['page']) => {
    if (
      prevPage === 'tender' &&
      (nextPage === 'explore' || nextPage === 'dashboard' || nextPage === 'inbox') &&
      typeof scrollPositionsRef.current[nextPage] === 'number'
    ) {
      const savedY = scrollPositionsRef.current[nextPage];
      delete scrollPositionsRef.current[nextPage];
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: 'auto' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const navigate = useCallback(
    (target: string) => {
      setMobileMoreOpen(false);
      const clean = target.replace(/^#\/?/, '');
      const nextHash = `#/${clean}`;
      if (window.location.hash === nextHash) {
        return;
      }
      const prevPage = currentPageRef.current;
      const enteringTender = clean.startsWith('tender/') || clean.startsWith('share/');
      if (
        enteringTender &&
        (prevPage === 'explore' || prevPage === 'dashboard' || prevPage === 'inbox')
      ) {
        scrollPositionsRef.current[prevPage] = window.scrollY;
        previousListPageRef.current = prevPage;
      }
      runViewTransition(() => {
        window.location.hash = nextHash;
        const nextRoute = parseHashRoute();
        currentPageRef.current = nextRoute.page;
        setRoute(nextRoute);
        restoreOrResetScroll(prevPage, nextRoute.page);
      }, appearance.reducedMotion);
    },
    [appearance.reducedMotion, restoreOrResetScroll],
  );

  const handleUpdateAppearance = useCallback((patch: Partial<AppearanceSettings>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      saveAppearanceSettings(next);
      applyAppearanceToDocument(next);
      return next;
    });
  }, []);

  const handleResetAppearance = useCallback(() => {
    const fresh = resetAppearanceSettings();
    setAppearance(fresh);
    showToast('Reset appearance to default Apple Liquid Glass Light.');
  }, [showToast]);

  useEffect(() => {
    applyAppearanceToDocument(appearance);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyAppearanceToDocument(appearance);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [appearance]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMobileMoreOpen(false);
        setCommandPaletteOpen((open) => !open);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isEditing && !commandPaletteOpen) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen]);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    const onDocPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        mobileMorePopoverRef.current?.contains(target) ||
        mobileMoreBtnRef.current?.contains(target)
      ) {
        return;
      }
      setMobileMoreOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileMoreOpen(false);
        mobileMoreBtnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDocPointerDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocPointerDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [mobileMoreOpen]);

  useEffect(() => {
    const onHash = () => {
      const prevPage = currentPageRef.current;
      const nextRoute = parseHashRoute();
      currentPageRef.current = nextRoute.page;
      setRoute(nextRoute);
      restoreOrResetScroll(prevPage, nextRoute.page);
    };
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onSwUpdate = (e: Event) => {
      const detail = (e as CustomEvent<ServiceWorker>).detail;
      if (detail) setSwUpdateWaiting(detail);
    };

    window.addEventListener('hashchange', onHash);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstall);
    window.addEventListener('tender-lk-sw-update', onSwUpdate);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstall);
      window.removeEventListener('tender-lk-sw-update', onSwUpdate);
    };
  }, [restoreOrResetScroll]);

  const fetchDatasets = useCallback(async (bustCache: boolean = false) => {
    const base = import.meta.env.BASE_URL || '/tender-lk/';
    const q = bustCache ? `?t=${Date.now()}` : '';
    try {
      const [tRes, sRes, dRes, aRes, cRes, pRes, awRes] = await Promise.all([
        fetch(`${base}data/tenders.json${q}`),
        fetch(`${base}data/sync-status.json${q}`),
        fetch(`${base}data/digests.json${q}`),
        fetch(`${base}data/amendments.json${q}`),
        fetch(`${base}data/sources-coverage.json${q}`).catch(() => null),
        fetch(`${base}data/planned.json${q}`).catch(() => null),
        fetch(`${base}data/awards.json${q}`).catch(() => null),
      ]);
      if (tRes.ok) {
        const ds = (await tRes.json()) as TendersDataset;
        setPublicTenders((ds.tenders ?? []).map((t) => ({ ...t, syncState: 'synced' as const })));
      }
      if (sRes.ok) setSyncStatus((await sRes.json()) as SyncStatus);
      if (dRes.ok) setDigests((await dRes.json()) as DigestEntry[]);
      if (aRes.ok) setAmendments((await aRes.json()) as AmendmentsFile);
      if (cRes && cRes.ok) setCoverage((await cRes.json()) as SourceCoverageSnapshot);
      if (pRes && pRes.ok) {
        const pd = (await pRes.json()) as PlannedDataset;
        setPlannedItems(pd.items ?? []);
      }
      if (awRes && awRes.ok) {
        const ad = (await awRes.json()) as AwardsDataset;
        setAwardItems(ad.items ?? []);
      }
    } catch {
      // Offline fallback uses IndexedDB recentlyViewed + manualImports
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchDatasets(false);
    void Promise.all([
      loadAllUserTenderStates(),
      loadProfiles(),
      loadRecentViews(),
      loadManualImports(),
      loadCrawlHistory(),
      loadChatHistory(),
      loadAllBidEconomics(),
      loadAllGeoOverrides(),
      loadWatchedFilters(),
      loadLogisticsProfile(),
    ]).then(([states, profs, recents, imports, crawls, chats, econs, geos, watches, logProf]) => {
      setUserStates(states);
      setProfiles(profs);
      setRecentViews(recents);
      setManualImports(imports);
      setCrawlHistory(crawls);
      setChatHistory(chats);
      setBidEconomicsMap(econs);
      setGeoOverridesMap(geos);
      setWatchedFilters(watches);
      setLogisticsProfile(logProf);
    });
  }, [fetchDatasets]);

  const allTenders = useMemo(() => {
    const map = new Map<string, TenderRecord>();
    for (const t of publicTenders) map.set(t.id, t);
    for (const imp of manualImports) {
      map.set(imp.id, { ...imp, syncState: imp.syncState ?? 'local-only' });
    }
    if (map.size === 0) {
      for (const rv of recentViews) map.set(rv.snapshot.id, rv.snapshot);
    }
    return Array.from(map.values())
      .map((t) => {
        const ov = geoOverridesMap[t.id];
        const pc = userStates[t.id]?.privateCorrection ?? null;
        if (!ov && !pc) return t;
        let merged = t;
        if (ov) {
          merged = {
            ...merged,
            province: ov.province ?? merged.province,
            district: ov.district ?? merged.district,
            districts: ov.districts.length > 0 ? ov.districts : merged.districts,
            deliveryLocation: ov.deliveryLocation ?? merged.deliveryLocation,
          };
        }
        if (pc) {
          merged = {
            ...merged,
            closingAt: pc.closingAt ?? merged.closingAt,
            title: pc.title?.trim() ? pc.title.trim() : merged.title,
            referenceNumber: pc.referenceNumber?.trim()
              ? pc.referenceNumber.trim()
              : merged.referenceNumber,
            district: pc.district?.trim() ? pc.district.trim() : merged.district,
          };
        }
        return merged;
      })
      .sort(
        (a, b) => (Date.parse(b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.publishedAt || a.firstSeenAt) || 0),
      );
  }, [publicTenders, manualImports, recentViews, geoOverridesMap, userStates]);

  const handleSaveBidEconomics = useCallback(async (model: BidEconomicsModel) => {
    setBidEconomicsMap((prev) => ({ ...prev, [model.tenderId]: model }));
    await saveBidEconomics(model);
  }, []);

  const handleSaveGeoOverride = useCallback(
    async (override: UserGeoOverride) => {
      setGeoOverridesMap((prev) => ({ ...prev, [override.tenderId]: override }));
      await saveGeoOverride(override);
      showToast(`Saved private location override (${override.district}).`);
    },
    [showToast],
  );

  const handleDeleteGeoOverride = useCallback(
    async (tenderId: string) => {
      setGeoOverridesMap((prev) => {
        const next = { ...prev };
        delete next[tenderId];
        return next;
      });
      await deleteGeoOverride(tenderId);
      showToast('Removed private location override.');
    },
    [showToast],
  );

  const handleSaveLogisticsProfile = useCallback(async (profile: LogisticsProfile) => {
    setLogisticsProfile(profile);
    await saveLogisticsProfile(profile);
  }, []);

  const handleToggleWatchDistrict = useCallback(
    async (district: string) => {
      const existing = watchedFilters.find((w) => w.kind === 'district' && w.value === district);
      if (existing) {
        setWatchedFilters((prev) => prev.filter((w) => w.id !== existing.id));
        await deleteWatchedFilter(existing.id);
        showToast(`Stopped watching ${district} district.`);
      } else {
        const entry: WatchedFilter = {
          id: `watch-dist-${district.toLowerCase().replace(/\s+/g, '-')}`,
          kind: 'district',
          value: district,
          createdAt: new Date().toISOString(),
        };
        setWatchedFilters((prev) => [...prev, entry]);
        await saveWatchedFilter(entry);
        showToast(`Watching ${district} district locally.`);
      }
    },
    [watchedFilters, showToast],
  );

  const localUnsyncedCount = useMemo(
    () => manualImports.filter((t) => t.syncState !== 'synced').length,
    [manualImports],
  );

  const activeProfile = useMemo(
    () => profiles.find((p) => p.isActive) ?? profiles[0] ?? null,
    [profiles],
  );

  const relevanceMap = useMemo(() => {
    const map: Record<string, RelevanceEvaluation | null> = {};
    for (const t of allTenders) {
      map[t.id] = evaluateTenderRelevance(t, activeProfile);
    }
    return map;
  }, [allTenders, activeProfile]);

  const inboxSummary = useMemo(
    () => classifyInboxBuckets(allTenders, userStates, relevanceMap, lastVisitAt),
    [allTenders, userStates, relevanceMap, lastVisitAt],
  );

  const reviewQueueCount = useMemo(
    () =>
      allTenders.filter(
        (t) =>
          Array.isArray(t.extractionReviewFlags) &&
          t.extractionReviewFlags.length > 0 &&
          !userStates[t.id]?.privateCorrection?.verifiedByUser,
      ).length,
    [allTenders, userStates],
  );

  const personalizationSignals = useMemo(
    () => {
      void personalizationRev;
      return buildPersonalizationSignals(allTenders, userStates, watchedFilters, activeProfile);
    },
    [allTenders, userStates, watchedFilters, activeProfile, personalizationRev],
  );

  const comparisonTenders = useMemo(
    () =>
      compareIds
        .map((id) => allTenders.find((t) => t.id === id))
        .filter((t): t is TenderRecord => Boolean(t)),
    [compareIds, allTenders],
  );

  const handleOpenTender = useCallback(
    (id: string) => {
      const found = allTenders.find((t) => t.id === id);
      if (found) {
        void recordRecentView(found).then(() => loadRecentViews().then(setRecentViews));
      }
      navigate(`tender/${encodeURIComponent(id)}`);
    },
    [allTenders, navigate],
  );

  const handleUpdateUserState = useCallback(async (next: UserTenderState) => {
    setUserStates((prev) => ({ ...prev, [next.tenderId]: next }));
    await saveUserTenderState(next);
  }, []);

  const handleSavePrivateCorrection = useCallback(
    async (tenderId: string, correction: PrivateExtractionCorrection | null) => {
      const curr = userStates[tenderId] ?? defaultUserTenderState(tenderId);
      const next: UserTenderState = {
        ...curr,
        privateCorrection: correction,
        updatedAt: new Date().toISOString(),
      };
      await handleUpdateUserState(next);
      showToast(
        correction
          ? 'Saved private extraction correction locally.'
          : 'Cleared private extraction correction.',
      );
    },
    [userStates, handleUpdateUserState, showToast],
  );

  const handleResetLastVisit = useCallback(() => {
    const nextIso = updateLastVisitAt();
    setLastVisitAt(nextIso);
    showToast('Updated Inbox last-visit baseline to right now.');
  }, [showToast]);

  const handleToggleSave = useCallback(
    (id: string) => {
      const curr = userStates[id] ?? defaultUserTenderState(id);
      const next: UserTenderState = {
        ...curr,
        saved: !curr.saved,
        savedAt: !curr.saved ? new Date().toISOString() : null,
      };
      void handleUpdateUserState(next);
      showToast(next.saved ? 'Saved to local shortlist.' : 'Removed from shortlist.');
    },
    [userStates, handleUpdateUserState, showToast],
  );

  const handleToggleCompare = useCallback(
    (id: string) => {
      setCompareIds((prev) => {
        if (prev.includes(id)) return prev.filter((x) => x !== id);
        if (prev.length >= 4) {
          showToast('You can compare up to 4 tenders at once.');
          return prev;
        }
        showToast('Added to comparison matrix.');
        return [...prev, id];
      });
    },
    [showToast],
  );

  const handleAskGeminiAction = useCallback(
    (targets: TenderRecord[]) => {
      if (getStoredGeminiApiKey().trim().length > 0 && targets.length === 1) {
        navigate(`gemini?tender=${encodeURIComponent(targets[0].id)}`);
      } else {
        setGeminiTarget(targets);
      }
    },
    [navigate],
  );

  const handleRefreshData = useCallback(() => {
    setRefreshing(true);
    void fetchDatasets(true).then(() => showToast('Checked GitHub Pages for latest synced tenders.'));
  }, [fetchDatasets, showToast]);

  const handleSaveLocalRecords = useCallback(async (records: TenderRecord[]) => {
    await saveManualImports(records);
    setManualImports(await loadManualImports());
  }, []);

  const handleSaveCrawlRun = useCallback(async (run: CrawlRunTelemetry) => {
    await saveCrawlRun(run);
    setCrawlHistory(await loadCrawlHistory());
  }, []);

  const handleAddChatMessage = useCallback(async (msg: GeminiChatMessage) => {
    await saveChatMessage(msg);
    setChatHistory(await loadChatHistory());
  }, []);

  const handleClearChat = useCallback(async () => {
    await clearChatHistory();
    setChatHistory([]);
    showToast('Local Gemini chat history cleared.');
  }, [showToast]);

  const handleSaveProfile = useCallback(
    async (profile: BusinessProfile) => {
      const updated = profiles
        .filter((p) => p.id !== profile.id)
        .map((p) => ({ ...p, isActive: false }));
      for (const old of updated) await saveProfile(old);
      await saveProfile({ ...profile, isActive: true });
      setProfiles(await loadProfiles());
    },
    [profiles],
  );

  const handleSelectActiveProfile = useCallback(
    async (id: string) => {
      for (const p of profiles) {
        await saveProfile({ ...p, isActive: p.id === id });
      }
      setProfiles(await loadProfiles());
      showToast('Switched active business profile.');
    },
    [profiles, showToast],
  );

  const handleDeleteProfile = useCallback(async (id: string) => {
    await deleteProfile(id);
    setProfiles(await loadProfiles());
  }, []);

  const handleUpdatePrefs = useCallback((next: UiPreferences) => {
    setPrefs(next);
    savePreferences(next);
  }, []);

  const handleImportBackup = useCallback(async (backup: LocalWorkspaceBackup) => {
    await importWorkspaceBackup(backup);
    const [states, profs, imports] = await Promise.all([
      loadAllUserTenderStates(),
      loadProfiles(),
      loadManualImports(),
    ]);
    setUserStates(states);
    setProfiles(profs);
    setManualImports(imports);
  }, []);

  const handleClearPrivate = useCallback(async () => {
    await clearAllPrivateData();
    setUserStates({});
    setProfiles([]);
    setRecentViews([]);
    setManualImports([]);
    setCrawlHistory([]);
    setChatHistory([]);
    setPrefs(loadPreferences());
    setKeyRevision((r) => r + 1);
  }, []);

  const savedCount = useMemo(
    () => Object.values(userStates).filter((s) => s.saved).length,
    [userStates],
  );

  const currentTender =
    route.page === 'tender'
      ? allTenders.find((t) => t.id === route.id) ??
        recentViews.find((rv) => rv.tenderId === route.id)?.snapshot ??
        null
      : null;

  const relatedTenders = useMemo(() => {
    if (!currentTender) return [];
    return allTenders
      .filter(
        (t) =>
          t.id !== currentTender.id &&
          (t.category === currentTender.category || t.procuringEntity === currentTender.procuringEntity),
      )
      .slice(0, 4);
  }, [allTenders, currentTender]);

  // Desktop App integration: listen for tenderlk:// deep links and auto-import headless scheduled crawls
  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;
    const unsub = bridge.onDeepLink((targetRoute) => {
      navigate(targetRoute);
    });
    void bridge.consumeScheduledCaptures().then(async (captures) => {
      if (!captures || captures.length === 0) return;
      const imported: TenderRecord[] = [];
      for (const cap of captures) {
        const parsed = parsePromisePageUniversal(cap.html, cap.url, 'windows-local', cap.capturedAt);
        imported.push(...parsed.records);
      }
      if (imported.length > 0) {
        await handleSaveLocalRecords(imported);
        showToast(`Imported ${imported.length} tender(s) from scheduled desktop crawl.`);
      }
    });
    return unsub;
  }, [navigate, handleSaveLocalRecords, showToast]);

  const openTendersCount = useMemo(() => {
    const active = allTenders.filter(
      (t) => t.status === 'active' || t.status === 'closing-soon' || t.status === 'amended',
    ).length;
    return active || allTenders.length;
  }, [allTenders]);

  const isSyncHealthy = useMemo(() => {
    if (offline || !syncStatus?.lastSuccessfulAt) return false;
    const ts = Date.parse(syncStatus.lastSuccessfulAt);
    if (Number.isNaN(ts)) return false;
    return Date.now() - ts < 36 * 60 * 60 * 1000;
  }, [offline, syncStatus?.lastSuccessfulAt]);

  const navGroups = useMemo(
    () => [
      {
        label: 'Discover',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: Home, badge: null },
          { id: 'inbox', label: 'Tender Inbox', icon: Inbox, badge: inboxSummary.counts.unread || null },
          { id: 'explore', label: 'Explore', icon: Compass, badge: openTendersCount || null },
          { id: 'map', label: 'Sri Lanka Map', icon: MapIcon, badge: '25' },
          { id: 'radar', label: 'Procurement Radar', icon: Radar, badge: plannedItems.length || null },
          { id: 'awards', label: 'Contract Awards', icon: Award, badge: awardItems.length || null },
        ],
      },
      {
        label: 'Workspace',
        items: [
          { id: 'saved', label: 'Shortlist', icon: BookmarkCheck, badge: savedCount || null },
          { id: 'compare', label: 'Compare', icon: GitCompare, badge: compareIds.length > 0 ? compareIds.length : null },
          { id: 'calendar', label: 'Calendar', icon: Calendar, badge: null },
          { id: 'digests', label: 'Digests', icon: FileText, badge: digests.length || null },
        ],
      },
      {
        label: 'Intelligence',
        items: [
          { id: 'gemini', label: 'Gemini AI', icon: Sparkles, badge: null },
          { id: 'crawl', label: 'Crawl PROMISe', icon: Radio, badge: localUnsyncedCount || null },
          { id: 'coverage', label: 'Source Coverage', icon: Activity, badge: coverage?.stateCounts?.active || null },
          { id: 'review', label: 'Extraction Review', icon: FileSearch, badge: reviewQueueCount || null },
        ],
      },
      {
        label: 'System',
        items: [
          { id: 'downloads', label: 'Downloads', icon: Download, badge: null },
          { id: 'appearance', label: 'Appearance', icon: Palette, badge: null },
          { id: 'ai-settings', label: 'AI Settings', icon: KeyRound, badge: null },
          { id: 'settings', label: 'Settings', icon: Settings, badge: null },
        ],
      },
    ],
    [
      inboxSummary.counts.unread,
      openTendersCount,
      plannedItems.length,
      awardItems.length,
      savedCount,
      compareIds.length,
      digests.length,
      localUnsyncedCount,
      coverage?.stateCounts?.active,
      reviewQueueCount,
    ],
  );

  const mobileMoreItems = useMemo(
    () => [
      { id: 'inbox', label: 'Tender Inbox', icon: Inbox, badge: inboxSummary.counts.unread || null },
      { id: 'review', label: 'Extraction Review', icon: FileSearch, badge: reviewQueueCount || null },
      { id: 'radar', label: 'Procurement Radar', icon: Radar, badge: plannedItems.length || null },
      { id: 'awards', label: 'Contract Awards', icon: Award, badge: awardItems.length || null },
      { id: 'crawl', label: 'Crawl PROMISe', icon: Radio, badge: localUnsyncedCount || null },
      { id: 'saved', label: 'Shortlist', icon: BookmarkCheck, badge: savedCount || null },
      { id: 'calendar', label: 'Calendar', icon: Calendar, badge: null },
      { id: 'compare', label: 'Compare', icon: GitCompare, badge: compareIds.length > 0 ? compareIds.length : null },
      { id: 'digests', label: 'Digests', icon: FileText, badge: digests.length || null },
      { id: 'coverage', label: 'Source Coverage', icon: Activity, badge: coverage?.stateCounts?.active || null },
      { id: 'downloads', label: 'Downloads & Devices', icon: Download, badge: null },
      { id: 'appearance', label: 'Appearance & Themes', icon: Palette, badge: null },
      { id: 'ai-settings', label: 'AI Settings', icon: KeyRound, badge: null },
      { id: 'settings', label: 'Settings', icon: Settings, badge: null },
    ],
    [
      inboxSummary.counts.unread,
      reviewQueueCount,
      plannedItems.length,
      awardItems.length,
      localUnsyncedCount,
      savedCount,
      compareIds.length,
      digests.length,
      coverage?.stateCounts?.active,
    ],
  );

  const isPublicShare = route.page === 'tender' && route.publicShare;
  const resolvedColorMode = resolveColorMode(appearance.colorMode);

  const handleToggleColorMode = useCallback(() => {
    handleUpdateAppearance({
      colorMode: resolvedColorMode === 'dark' ? 'light' : 'dark',
    });
  }, [handleUpdateAppearance, resolvedColorMode]);

  const activeSubNav = useMemo(() => {
    if (route.page === 'tender') return null;

    if (
      route.page === 'dashboard' ||
      route.page === 'inbox' ||
      route.page === 'explore' ||
      route.page === 'map' ||
      route.page === 'radar' ||
      route.page === 'awards'
    ) {
      return {
        sectionLabel: 'Discovery',
        items: [
          { id: 'dashboard', label: 'Overview', testId: 'subnav-dashboard' },
          { id: 'inbox', label: 'Inbox', badge: inboxSummary.counts.unread || undefined, testId: 'subnav-inbox' },
          { id: 'explore', label: 'Explore', badge: openTendersCount || undefined, testId: 'subnav-explore' },
          { id: 'map', label: 'Map', testId: 'subnav-map' },
          { id: 'radar', label: 'Radar', testId: 'subnav-radar' },
          { id: 'awards', label: 'Awards', testId: 'subnav-awards' },
        ],
      };
    }

    if (
      route.page === 'saved' ||
      route.page === 'calendar' ||
      route.page === 'compare' ||
      route.page === 'digests'
    ) {
      return {
        sectionLabel: 'Workspace',
        items: [
          { id: 'saved', label: 'Shortlist', badge: savedCount || undefined, testId: 'subnav-saved' },
          { id: 'calendar', label: 'Calendar', testId: 'subnav-calendar' },
          { id: 'compare', label: 'Compare', badge: compareIds.length || undefined, testId: 'subnav-compare' },
          { id: 'digests', label: 'Digests', testId: 'subnav-digests' },
        ],
      };
    }

    if (
      route.page === 'gemini' ||
      route.page === 'crawl' ||
      route.page === 'coverage' ||
      route.page === 'review'
    ) {
      return {
        sectionLabel: 'Intelligence',
        items: [
          { id: 'gemini', label: 'Gemini AI', testId: 'subnav-gemini' },
          { id: 'crawl', label: 'Crawl', testId: 'subnav-crawl' },
          { id: 'coverage', label: 'Sources', testId: 'subnav-coverage' },
          { id: 'review', label: 'Review', badge: reviewQueueCount || undefined, testId: 'subnav-review' },
        ],
      };
    }

    if (
      route.page === 'settings' ||
      route.page === 'appearance' ||
      route.page === 'ai-settings' ||
      route.page === 'downloads'
    ) {
      return {
        sectionLabel: 'System',
        items: [
          { id: 'settings', label: 'General', testId: 'subnav-settings' },
          { id: 'appearance', label: 'Appearance', testId: 'subnav-appearance' },
          { id: 'ai-settings', label: 'AI & Key', testId: 'subnav-ai-settings' },
          { id: 'downloads', label: 'Downloads', testId: 'subnav-downloads' },
        ],
      };
    }

    return null;
  }, [
    route.page,
    inboxSummary.counts.unread,
    openTendersCount,
    savedCount,
    compareIds.length,
    reviewQueueCount,
  ]);

  const isMobileMoreRouteActive = mobileMoreItems.some((item) => item.id === route.page);

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <SplashScreen
        enabled={appearance.animatedSplash ?? true}
        reducedMotion={appearance.reducedMotion}
        ready={!loading}
      />

      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      {!isPublicShare && (
        <aside className="desktop-sidebar" aria-label="Primary navigation">
          <div className="brand-header">
            <BrandLogo variant="mark" size={32} decorative />
            <div className="brand-text-wrap">
              <div className="brand-title">Tender LK</div>
              <div className="brand-subtitle">v1.6.0 · Sri Lanka</div>
            </div>
          </div>

          <nav className="nav-section">
            {navGroups.map((group) => (
              <div key={group.label} className="nav-group" role="group" aria-label={group.label}>
                <div className="nav-group-label">{group.label}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = route.page === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`nav-item ${active ? 'active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      title={sidebarCollapsed ? item.label : undefined}
                      onClick={() => navigate(item.id)}
                    >
                      <Icon size={16} />
                      <span className="nav-item-label">{item.label}</span>
                      {item.badge !== null && <span className="nav-badge nav-count">{item.badge}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="sidebar-footer">
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              title="Crawl PROMISe Now"
              onClick={() => navigate('crawl')}
            >
              <Radio size={15} /> <span className="sidebar-cta-label">Crawl PROMISe Now</span>
            </button>

            <div className="sync-mini-card">
              <div className="sync-mini-row">
                <span className="sync-mini-status">
                  {isSyncHealthy && <span className="live-dot" aria-hidden="true" />}
                  <span>Cloud Sync</span>
                </span>
                <strong>{formatRelativeTime(syncStatus?.lastSuccessfulAt)}</strong>
              </div>
              <div className="sync-mini-row" style={{ marginTop: 4 }}>
                <span>Cost</span>
                <span style={{ color: 'var(--brand-text)', fontWeight: 700 }}>$0 / mo</span>
              </div>
            </div>
          </div>
        </aside>
      )}

      <div className="main-stage" style={isPublicShare ? { marginLeft: 0 } : undefined}>
        <header className="topbar">
          <div className="topbar-left">
            {!isPublicShare && (
              <button
                type="button"
                className="btn btn-ghost btn-icon desktop-only"
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => setSidebarCollapsed((c) => !c)}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              </button>
            )}
            {!isPublicShare && (
              <button
                type="button"
                className="mobile-brand-btn"
                aria-label="Go to Tender LK Dashboard"
                onClick={() => navigate('dashboard')}
              >
                <BrandLogo variant="mark" size={28} decorative />
                <span className="mobile-brand-title">Tender LK</span>
              </button>
            )}
          </div>

          <div className="topbar-search-wrap">
            <div className="topbar-search">
              <Search size={15} className="search-icon" />
              <input
                ref={searchInputRef}
                type="search"
                aria-label="Search Sri Lankan tenders"
                placeholder="Search tenders, ministries, IFB refs, districts..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (route.page !== 'explore' && e.target.value.trim().length > 0) {
                    navigate('explore');
                  }
                }}
              />
              <span className="search-kbd" aria-hidden="true">/</span>
            </div>

            <button
              type="button"
              className="cmd-trigger-btn"
              aria-label="Open quick command palette"
              title="Quick Command Palette (⌘K / Ctrl+K)"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <Command size={13} aria-hidden="true" />
              <span>K</span>
            </button>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost btn-icon desktop-only"
              aria-label="Downloads and devices"
              title="Downloads & Devices"
              onClick={() => navigate('downloads')}
            >
              <Download size={17} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Appearance and themes"
              title="Appearance & Themes"
              onClick={() => navigate('appearance')}
            >
              <Palette size={17} />
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Toggle light or dark mode"
              title="Toggle light/dark mode"
              onClick={handleToggleColorMode}
            >
              {resolvedColorMode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Check for updated dataset"
              title="Check for latest sync"
              onClick={handleRefreshData}
            >
              <RefreshCw size={17} className={refreshing ? 'spin' : ''} />
            </button>
            <LiveSriLankaClock onOpenCalendar={() => navigate('calendar')} />
          </div>
        </header>

        {!isPublicShare && activeSubNav && (
          <div className="topbar-subnav" aria-label={`${activeSubNav.sectionLabel} sub-navigation`}>
            <div className="topbar-subnav-scroller">
              <SlidingTabs
                items={activeSubNav.items}
                activeId={route.page}
                onChange={(id: string) => navigate(id)}
                ariaLabel={`${activeSubNav.sectionLabel} views`}
                variant="track"
                className="topbar-subnav-tabs"
              />
            </div>
          </div>
        )}

        <main id="main-content" className="content-container">
          {offline && (
            <div className="banner banner-warn">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <WifiOff size={16} />
                <span>
                  <strong>Offline Mode:</strong> Viewing cached tenders &amp; private local notes from this device.
                </span>
              </div>
            </div>
          )}

          {swUpdateWaiting && (
            <div className="banner banner-info">
              <span>A newer version of Tender LK is ready.</span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  let reloaded = false;
                  const doReload = () => {
                    if (reloaded) return;
                    reloaded = true;
                    window.location.reload();
                  };
                  navigator.serviceWorker?.addEventListener('controllerchange', doReload, { once: true });
                  swUpdateWaiting.postMessage({ type: 'SKIP_WAITING' });
                  setSwUpdateWaiting(null);
                  window.setTimeout(doReload, 700);
                }}
              >
                Update Now
              </button>
            </div>
          )}

          {loading ? (
            <LoadingSkeleton />
          ) : (
            <div key={route.page === 'tender' ? `tender-${route.id}` : route.page} className="page-transition-stage">
              <Suspense fallback={<LoadingSkeleton />}>
                {route.page === 'dashboard' ? (
                  <DashboardPage
                    tenders={allTenders}
                    plannedItems={plannedItems}
                    awardItems={awardItems}
                    coverage={coverage}
                    syncStatus={syncStatus}
                    digests={digests}
                    userStates={userStates}
                    relevanceMap={relevanceMap}
                    activeProfile={activeProfile}
                    recentViews={recentViews}
                    compareIds={compareIds}
                    localUnsyncedCount={localUnsyncedCount}
                    refreshing={refreshing}
                    unreadInboxCount={inboxSummary.counts.unread}
                    shortlistedAmendedCount={inboxSummary.counts['shortlisted-amended']}
                    reviewQueueCount={reviewQueueCount}
                    personalizationSignals={personalizationSignals}
                    onRefreshData={handleRefreshData}
                    onNavigate={navigate}
                    onOpenTender={handleOpenTender}
                    onToggleSave={handleToggleSave}
                    onToggleCompare={handleToggleCompare}
                    onShare={setShareTarget}
                    onAskGemini={handleAskGeminiAction}
                    onToast={showToast}
                  />
                ) : route.page === 'inbox' ? (
                  <TenderInboxPage
                    tenders={allTenders}
                    userStates={userStates}
                    relevanceMap={relevanceMap}
                    lastVisitAt={lastVisitAt}
                    onUpdateUserState={handleUpdateUserState}
                    onOpenTender={handleOpenTender}
                    onToggleSave={handleToggleSave}
                    onShare={setShareTarget}
                    onAskGemini={handleAskGeminiAction}
                    onResetLastVisit={handleResetLastVisit}
                  />
                ) : route.page === 'explore' ? (
                  <ExplorePage
                    tenders={allTenders}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    viewMode={prefs.viewMode}
                    onViewModeChange={(m) => handleUpdatePrefs({ ...prefs, viewMode: m })}
                    initialProvince={route.province}
                    initialDistrict={route.district}
                    initialStatus={route.status}
                    initialNoticeType={route.noticeType}
                    userStates={userStates}
                    relevanceMap={relevanceMap}
                    activeProfile={activeProfile}
                    compareIds={compareIds}
                    onOpenTender={handleOpenTender}
                    onToggleSave={handleToggleSave}
                    onToggleCompare={handleToggleCompare}
                    onShare={setShareTarget}
                    onAskGemini={handleAskGeminiAction}
                    onCrawlPromise={() => navigate('crawl')}
                  />
                ) : route.page === 'map' ? (
                  <GeographicMapPage
                    tenders={allTenders}
                    plannedItems={plannedItems}
                    awardItems={awardItems}
                    coverage={coverage}
                    relevanceMap={relevanceMap}
                    watchedFilters={watchedFilters}
                    logisticsProfile={logisticsProfile}
                    initialDistrict={route.district}
                    onSaveLogisticsProfile={handleSaveLogisticsProfile}
                    onToggleWatchDistrict={handleToggleWatchDistrict}
                    onExploreDistrict={(prov, dist) => {
                      const qs = new URLSearchParams();
                      if (prov) qs.set('province', prov);
                      if (dist) qs.set('district', dist);
                      navigate(`explore?${qs.toString()}`);
                    }}
                    onAskGeminiDistrict={(dist, distTenders) => {
                      setGeminiSeedPrompt(
                        `Analyze procurement opportunities in ${dist} District (${distTenders.length} indexed notices): summarize top categories, active deadlines, and key logistics considerations.`,
                      );
                      navigate(`gemini?district=${encodeURIComponent(dist)}`);
                    }}
                    onToast={showToast}
                  />
                ) : route.page === 'radar' ? (
                  <ProcurementRadarPage
                    items={plannedItems}
                    loading={loading}
                    onAskGeminiPlan={(plan) => {
                      setGeminiSeedPrompt(
                        `Analyze planned procurement "${plan.title}" (${plan.procuringEntity}, FY ${plan.fiscalYear ?? 'N/A'}, ID: ${plan.id}) and suggest early preparation steps before the formal tender notice is issued.`,
                      );
                      navigate('gemini?scope=plans');
                    }}
                    onToast={showToast}
                  />
                ) : route.page === 'awards' ? (
                  <ContractAwardsPage
                    items={awardItems}
                    loading={loading}
                    onAskGeminiAward={(award) => {
                      setGeminiSeedPrompt(
                        `Analyze contract award "${award.title}" (${award.procuringEntity}, supplier: ${award.awardedSupplier ?? 'not disclosed'}, ID: ${award.id}) and summarize any procurement insights while noting missing fields.`,
                      );
                      navigate('gemini?scope=awards');
                    }}
                  />
                ) : route.page === 'crawl' ? (
                  <CrawlPromisePage
                    existingTenders={allTenders}
                    localCrawledTenders={manualImports}
                    crawlHistory={crawlHistory}
                    autoImportClipboard={route.autoImportClipboard}
                    onSaveLocalRecords={handleSaveLocalRecords}
                    onSaveCrawlRun={handleSaveCrawlRun}
                    onOpenDashboard={() => navigate('dashboard')}
                    onOpenGeminiChat={() => navigate('gemini')}
                    onOpenAiSettings={() => navigate('ai-settings')}
                    onOpenDownloads={() => navigate('downloads')}
                    onOpenImportModal={() => setShowImportModal(true)}
                    onToast={showToast}
                  />
                ) : route.page === 'downloads' ? (
                  <DownloadsDevicesPage
                    canInstallPwa={Boolean(installPrompt)}
                    onInstallPwa={async () => {
                      if (!installPrompt) return;
                      await installPrompt.prompt();
                      setInstallPrompt(null);
                    }}
                    onNavigate={navigate}
                    onToast={showToast}
                  />
                ) : route.page === 'gemini' ? (
                  <GeminiChatPage
                    tenders={allTenders}
                    plannedItems={plannedItems}
                    awardItems={awardItems}
                    userStates={userStates}
                    activeProfile={activeProfile}
                    logisticsProfile={logisticsProfile}
                    chatHistory={chatHistory}
                    initialScope={route.scope}
                    initialDistrict={route.district}
                    initialPrompt={geminiSeedPrompt}
                    focusedTenderId={route.focusedTenderId}
                    onAddChatMessage={handleAddChatMessage}
                    onClearChat={handleClearChat}
                    onOpenTender={handleOpenTender}
                    onToggleSave={handleToggleSave}
                    onNavigate={navigate}
                    onOpenAiSettings={() => navigate('ai-settings')}
                    onOpenWebHandoff={setGeminiTarget}
                  />
                ) : route.page === 'ai-settings' ? (
                  <AiSettingsPage
                    onOpenChat={() => navigate('gemini')}
                    onToast={showToast}
                    onKeyChanged={() => setKeyRevision((r) => r + 1)}
                  />
                ) : route.page === 'appearance' ? (
                  <AppearanceSettingsPage
                    appearance={appearance}
                    onUpdateAppearance={handleUpdateAppearance}
                    onResetAppearance={handleResetAppearance}
                    onNavigate={navigate}
                  />
                ) : route.page === 'digests' ? (
                  <DigestsPage
                    digests={digests}
                    amendments={amendments}
                    tenders={allTenders}
                    onOpenTender={handleOpenTender}
                  />
                ) : route.page === 'saved' ? (
                  <SavedPage
                    tenders={allTenders}
                    userStates={userStates}
                    relevanceMap={relevanceMap}
                    compareIds={compareIds}
                    onOpenTender={handleOpenTender}
                    onToggleSave={handleToggleSave}
                    onToggleCompare={handleToggleCompare}
                    onShare={setShareTarget}
                    onAskGemini={handleAskGeminiAction}
                    onUpdateUserState={handleUpdateUserState}
                  />
                ) : route.page === 'calendar' ? (
                  <CalendarPage
                    tenders={allTenders}
                    userStates={userStates}
                    onOpenTender={handleOpenTender}
                  />
                ) : route.page === 'compare' ? (
                  <ComparePage
                    tenders={allTenders}
                    compareIds={compareIds}
                    relevanceMap={relevanceMap}
                    onRemoveCompare={handleToggleCompare}
                    onClearCompare={() => setCompareIds([])}
                    onOpenTender={handleOpenTender}
                    onAskGemini={handleAskGeminiAction}
                  />
                ) : route.page === 'coverage' ? (
                  <SourceCoveragePage
                    syncStatus={syncStatus}
                    coverage={coverage}
                    localImportCount={manualImports.length}
                    localUnsyncedCount={localUnsyncedCount}
                    crawlHistory={crawlHistory}
                    refreshing={refreshing}
                    onRefreshData={handleRefreshData}
                    onOpenImportModal={() => setShowImportModal(true)}
                    onCrawlPromise={() => navigate('crawl')}
                    onExploreProvince={(prov, dist) => {
                      const qs = new URLSearchParams();
                      if (prov) qs.set('province', prov);
                      if (dist) qs.set('district', dist);
                      navigate(`explore?${qs.toString()}`);
                    }}
                    onToast={showToast}
                  />
                ) : route.page === 'review' ? (
                  <ExtractionReviewPage
                    tenders={allTenders}
                    userStates={userStates}
                    relevanceMap={relevanceMap}
                    onOpenTender={handleOpenTender}
                    onSavePrivateCorrection={handleSavePrivateCorrection}
                  />
                ) : route.page === 'settings' ? (
                  <SettingsPage
                    profiles={profiles}
                    prefs={prefs}
                    appearance={appearance}
                    syncStatus={syncStatus}
                    localUnsyncedCount={localUnsyncedCount}
                    canInstallPwa={Boolean(installPrompt)}
                    onInstallPwa={async () => {
                      if (!installPrompt) return;
                      await installPrompt.prompt();
                      setInstallPrompt(null);
                    }}
                    onSaveProfile={handleSaveProfile}
                    onDeleteProfile={handleDeleteProfile}
                    onSelectActiveProfile={handleSelectActiveProfile}
                    onUpdateAppearance={handleUpdateAppearance}
                    onExportBackup={exportWorkspaceBackup}
                    onImportBackup={handleImportBackup}
                    onClearAllPrivateData={handleClearPrivate}
                    onPersonalizationChange={() => setPersonalizationRev((r) => r + 1)}
                    onNavigate={navigate}
                    onToast={showToast}
                  />
                ) : currentTender ? (
                  <TenderDetailPage
                    tender={currentTender}
                    relatedTenders={relatedTenders}
                    plannedItems={plannedItems}
                    awardItems={awardItems}
                    userState={userStates[currentTender.id] ?? defaultUserTenderState(currentTender.id)}
                    relevance={relevanceMap[currentTender.id] ?? null}
                    comparing={compareIds.includes(currentTender.id)}
                    publicShareMode={route.publicShare}
                    activeProfile={activeProfile}
                    bidEconomics={bidEconomicsMap[currentTender.id] ?? null}
                    logisticsProfile={logisticsProfile}
                    geoOverride={geoOverridesMap[currentTender.id] ?? null}
                    onBack={() => navigate(previousListPageRef.current)}
                    onOpenTender={handleOpenTender}
                    onUpdateUserState={handleUpdateUserState}
                    onSaveBidEconomics={handleSaveBidEconomics}
                    onSaveGeoOverride={handleSaveGeoOverride}
                    onDeleteGeoOverride={handleDeleteGeoOverride}
                    onOpenMapDistrict={(dist) => navigate(`map?district=${encodeURIComponent(dist)}`)}
                    onToggleCompare={handleToggleCompare}
                    onShare={setShareTarget}
                    onAskGemini={(item) => handleAskGeminiAction([item])}
                    onAskGeminiPrompt={(item, promptText) => {
                      setGeminiSeedPrompt(promptText);
                      navigate(`gemini?tender=${encodeURIComponent(item.id)}`);
                    }}
                  />
                ) : (
                  <div className="surface surface-padded" style={{ textAlign: 'center', padding: 40 }}>
                    <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
                      Tender record not found in the current dataset.
                    </p>
                    <button type="button" className="btn btn-primary" onClick={() => navigate('explore')}>
                      Browse All Tenders
                    </button>
                  </div>
                )}
              </Suspense>
            </div>
          )}
        </main>
      </div>

      {/* Floating Mobile 4+More Capsule Dock: Home, Explore, Map, Gemini, More */}
      {!isPublicShare && (
        <>
          {mobileMoreOpen && (
            <div
              ref={mobileMorePopoverRef}
              className="mobile-more-popover surface-elevated popover-in"
              role="menu"
              aria-label="More navigation views"
            >
              <div className="mobile-more-heading">More Views</div>
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                const active = route.page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    className={`mobile-more-item interactive-row ${active ? 'active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => navigate(item.id)}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.badge !== null && <span className="nav-badge nav-count">{item.badge}</span>}
                  </button>
                );
              })}
            </div>
          )}

          <nav className="mobile-tabbar" aria-label="Mobile navigation">
            <button
              type="button"
              className={`mobile-tab ${route.page === 'dashboard' ? 'active' : ''}`}
              aria-current={route.page === 'dashboard' ? 'page' : undefined}
              onClick={() => navigate('dashboard')}
            >
              <Home size={20} />
              <span>Home</span>
            </button>
            <button
              type="button"
              className={`mobile-tab ${route.page === 'explore' ? 'active' : ''}`}
              aria-current={route.page === 'explore' ? 'page' : undefined}
              onClick={() => navigate('explore')}
            >
              <Compass size={20} />
              <span>Explore</span>
            </button>
            <button
              type="button"
              className={`mobile-tab ${route.page === 'map' ? 'active' : ''}`}
              aria-current={route.page === 'map' ? 'page' : undefined}
              onClick={() => navigate('map')}
            >
              <MapIcon size={20} />
              <span>Map</span>
            </button>
            <button
              type="button"
              className={`mobile-tab ${route.page === 'gemini' ? 'active' : ''}`}
              aria-current={route.page === 'gemini' ? 'page' : undefined}
              onClick={() => navigate('gemini')}
            >
              <Sparkles size={20} />
              <span>Gemini</span>
            </button>
            <button
              ref={mobileMoreBtnRef}
              type="button"
              className={`mobile-tab ${mobileMoreOpen || isMobileMoreRouteActive ? 'active' : ''}`}
              aria-expanded={mobileMoreOpen}
              aria-haspopup="menu"
              onClick={() => setMobileMoreOpen((o) => !o)}
            >
              <MoreHorizontal size={20} />
              <span>More</span>
            </button>
          </nav>
        </>
      )}

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        tenders={allTenders}
        currentRoute={route.page}
        resolvedColorMode={resolvedColorMode}
        onNavigate={navigate}
        onOpenTender={handleOpenTender}
        onToggleColorMode={handleToggleColorMode}
      />

      {geminiTarget && (
        <GeminiModal
          tenders={geminiTarget}
          profile={activeProfile}
          onClose={() => setGeminiTarget(null)}
          onToast={showToast}
        />
      )}

      {shareTarget && (
        <ShareModal
          tender={shareTarget}
          userState={userStates[shareTarget.id] ?? null}
          comparisonTenders={comparisonTenders}
          onClose={() => setShareTarget(null)}
          onToast={showToast}
        />
      )}

      {showImportModal && (
        <ImportPromiseModal
          onImport={handleSaveLocalRecords}
          onClose={() => setShowImportModal(false)}
          onToast={showToast}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
