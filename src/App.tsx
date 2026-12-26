import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookmarkCheck,
  Calendar,
  Compass,
  FileText,
  GitCompare,
  Home,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import type {
  AmendmentsFile,
  BusinessProfile,
  DigestEntry,
  RelevanceEvaluation,
  SyncStatus,
  TenderRecord,
  TendersDataset,
  UserTenderState,
} from './types/tender';
import {
  clearAllPrivateData,
  defaultUserTenderState,
  deleteProfile,
  exportWorkspaceBackup,
  importWorkspaceBackup,
  loadAllUserTenderStates,
  loadManualImports,
  loadPreferences,
  loadProfiles,
  loadRecentViews,
  recordRecentView,
  saveManualImports,
  savePreferences,
  saveProfile,
  saveUserTenderState,
  type LocalWorkspaceBackup,
  type RecentViewEntry,
  type UiPreferences,
} from './lib/storage';
import { evaluateTenderRelevance } from './lib/relevance';
import { formatRelativeTime } from './lib/format';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorePage } from './pages/ExplorePage';
import { TenderDetailPage } from './pages/TenderDetailPage';
import {
  CalendarPage,
  ComparePage,
  DigestsPage,
  SavedPage,
  SettingsPage,
  SyncHealthPage,
} from './pages/WorkspacePages';
import { GeminiModal } from './components/GeminiModal';
import { ShareModal } from './components/ShareModal';
import { ImportPromiseModal } from './components/ImportPromiseModal';

type RouteState =
  | { page: 'dashboard' }
  | { page: 'explore' }
  | { page: 'digests' }
  | { page: 'saved' }
  | { page: 'calendar' }
  | { page: 'compare' }
  | { page: 'sync' }
  | { page: 'settings' }
  | { page: 'tender'; id: string; publicShare: boolean };

function parseHashRoute(): RouteState {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash || hash === 'dashboard') return { page: 'dashboard' };
  if (hash === 'explore' || hash === 'tenders') return { page: 'explore' };
  if (hash === 'digests') return { page: 'digests' };
  if (hash === 'saved' || hash === 'shortlist') return { page: 'saved' };
  if (hash === 'calendar') return { page: 'calendar' };
  if (hash === 'compare') return { page: 'compare' };
  if (hash === 'sync') return { page: 'sync' };
  if (hash === 'settings') return { page: 'settings' };
  if (hash.startsWith('tender/')) {
    return { page: 'tender', id: decodeURIComponent(hash.slice('tender/'.length)), publicShare: false };
  }
  if (hash.startsWith('share/')) {
    return { page: 'tender', id: decodeURIComponent(hash.slice('share/'.length)), publicShare: true };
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
  const [prefs, setPrefs] = useState<UiPreferences>(loadPreferences);

  const [searchQuery, setSearchQuery] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [geminiTarget, setGeminiTarget] = useState<TenderRecord[] | null>(null);
  const [shareTarget, setShareTarget] = useState<TenderRecord | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [swUpdateWaiting, setSwUpdateWaiting] = useState<ServiceWorker | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const navigate = useCallback((target: string) => {
    window.location.hash = `#/${target}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Theme application
  useEffect(() => {
    const applyTheme = () => {
      const resolved =
        prefs.theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light'
          : prefs.theme;
      document.documentElement.setAttribute('data-theme', resolved);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [prefs.theme]);

  // Hash routing + Online/Offline listeners + PWA Install prompt + SW updates
  useEffect(() => {
    const onHash = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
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
  }, []);

  // Fetch public JSON datasets from GitHub Pages (/data/*.json)
  const fetchDatasets = useCallback(
    async (bustCache: boolean = false) => {
      const base = import.meta.env.BASE_URL || '/tender-lk/';
      const q = bustCache ? `?t=${Date.now()}` : '';
      try {
        const [tRes, sRes, dRes, aRes] = await Promise.all([
          fetch(`${base}data/tenders.json${q}`),
          fetch(`${base}data/sync-status.json${q}`),
          fetch(`${base}data/digests.json${q}`),
          fetch(`${base}data/amendments.json${q}`),
        ]);
        if (tRes.ok) {
          const ds = (await tRes.json()) as TendersDataset;
          setPublicTenders(ds.tenders ?? []);
        }
        if (sRes.ok) setSyncStatus((await sRes.json()) as SyncStatus);
        if (dRes.ok) setDigests((await dRes.json()) as DigestEntry[]);
        if (aRes.ok) setAmendments((await aRes.json()) as AmendmentsFile);
      } catch {
        // Offline fallback: previously viewed tenders stay available via IndexedDB
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  // Load local IndexedDB private state & public datasets on mount
  useEffect(() => {
    void fetchDatasets(false);
    void Promise.all([
      loadAllUserTenderStates(),
      loadProfiles(),
      loadRecentViews(),
      loadManualImports(),
    ]).then(([states, profs, recents, imports]) => {
      setUserStates(states);
      setProfiles(profs);
      setRecentViews(recents);
      setManualImports(imports);
    });
  }, [fetchDatasets]);

  const allTenders = useMemo(() => {
    const map = new Map<string, TenderRecord>();
    for (const t of publicTenders) map.set(t.id, t);
    for (const imp of manualImports) map.set(imp.id, imp);
    // Include offline cached recently viewed tenders if main list is empty while offline
    if (map.size === 0) {
      for (const rv of recentViews) map.set(rv.snapshot.id, rv.snapshot);
    }
    return Array.from(map.values()).sort(
      (a, b) => (Date.parse(b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.publishedAt || a.firstSeenAt) || 0),
    );
  }, [publicTenders, manualImports, recentViews]);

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

  const handleRefreshData = useCallback(() => {
    setRefreshing(true);
    void fetchDatasets(true).then(() => showToast('Checked GitHub Pages for latest synced tenders.'));
  }, [fetchDatasets, showToast]);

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
    setPrefs(loadPreferences());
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

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home, badge: null },
    { id: 'explore', label: 'All Tenders', icon: Compass, badge: allTenders.length || null },
    { id: 'digests', label: 'Digests & Changes', icon: FileText, badge: digests.length || null },
    { id: 'saved', label: 'Shortlist', icon: BookmarkCheck, badge: savedCount || null },
    { id: 'calendar', label: 'Calendar', icon: Calendar, badge: null },
    { id: 'compare', label: 'Compare', icon: GitCompare, badge: compareIds.length || null },
    { id: 'sync', label: 'Sync & Sources', icon: Activity, badge: null },
    { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  ];

  const isPublicShare = route.page === 'tender' && route.publicShare;

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      {!isPublicShare && (
        <aside className="desktop-sidebar" aria-label="Primary navigation">
          <div className="brand-header">
            <div className="brand-mark">T</div>
            <div>
              <div className="brand-title">Tender LK</div>
              <div className="brand-subtitle">Sri Lanka Procurement</div>
            </div>
          </div>

          <nav className="nav-section">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = route.page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${active ? 'active' : ''}`}
                  onClick={() => navigate(item.id)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {item.badge !== null && <span className="nav-badge">{item.badge}</span>}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <button
              type="button"
              className="btn btn-ai"
              style={{ width: '100%' }}
              disabled={allTenders.length === 0}
              onClick={() =>
                setGeminiTarget(
                  currentTender
                    ? [currentTender]
                    : allTenders.filter((t) => t.status === 'active' || t.status === 'closing-soon').slice(0, 4),
                )
              }
            >
              <Sparkles size={15} /> Ask Gemini AI Pro
            </button>

            <div className="sync-mini-card">
              <div className="sync-mini-row">
                <span>Dataset Sync</span>
                <strong>{formatRelativeTime(syncStatus?.lastSuccessfulAt)}</strong>
              </div>
              <div className="sync-mini-row" style={{ marginTop: 4 }}>
                <span>Cost</span>
                <span style={{ color: 'var(--brand)', fontWeight: 600 }}>$0 / mo</span>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Main Content Stage */}
      <div className="main-stage" style={isPublicShare ? { marginLeft: 0 } : undefined}>
        <header className="topbar">
          <div className="topbar-search">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              aria-label="Search Sri Lankan tenders"
              placeholder="Search tenders, ministries, IFB refs, districts, or categories..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (route.page !== 'explore' && e.target.value.trim().length > 0) {
                  navigate('explore');
                }
              }}
            />
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Toggle light or dark mode"
              title="Toggle theme"
              onClick={() =>
                handleUpdatePrefs({
                  ...prefs,
                  theme: prefs.theme === 'dark' ? 'light' : 'dark',
                })
              }
            >
              {prefs.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Check for updated dataset"
              title="Check for latest sync"
              onClick={handleRefreshData}
            >
              <RefreshCw size={17} />
            </button>
          </div>
        </header>

        <main className="content-container">
          {offline && (
            <div className="banner banner-warn">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <WifiOff size={16} />
                <span>
                  <strong>Offline Mode:</strong> Viewing cached tenders & private local notes from this device.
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
                  swUpdateWaiting.postMessage({ type: 'SKIP_WAITING' });
                  window.location.reload();
                }}
              >
                Update Now
              </button>
            </div>
          )}

          {loading ? (
            <div className="surface surface-padded" style={{ textAlign: 'center', padding: 48 }}>
              Loading Sri Lankan government procurement intelligence…
            </div>
          ) : route.page === 'dashboard' ? (
            <DashboardPage
              tenders={allTenders}
              syncStatus={syncStatus}
              digests={digests}
              userStates={userStates}
              relevanceMap={relevanceMap}
              activeProfile={activeProfile}
              recentViews={recentViews}
              compareIds={compareIds}
              refreshing={refreshing}
              onRefreshData={handleRefreshData}
              onNavigate={navigate}
              onOpenTender={handleOpenTender}
              onToggleSave={handleToggleSave}
              onToggleCompare={handleToggleCompare}
              onShare={setShareTarget}
              onAskGemini={setGeminiTarget}
            />
          ) : route.page === 'explore' ? (
            <ExplorePage
              tenders={allTenders}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              viewMode={prefs.viewMode}
              onViewModeChange={(m) => handleUpdatePrefs({ ...prefs, viewMode: m })}
              userStates={userStates}
              relevanceMap={relevanceMap}
              activeProfile={activeProfile}
              compareIds={compareIds}
              onOpenTender={handleOpenTender}
              onToggleSave={handleToggleSave}
              onToggleCompare={handleToggleCompare}
              onShare={setShareTarget}
              onAskGemini={setGeminiTarget}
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
              onAskGemini={setGeminiTarget}
            />
          ) : route.page === 'calendar' ? (
            <CalendarPage tenders={allTenders} onOpenTender={handleOpenTender} />
          ) : route.page === 'compare' ? (
            <ComparePage
              tenders={allTenders}
              compareIds={compareIds}
              relevanceMap={relevanceMap}
              onRemoveCompare={handleToggleCompare}
              onClearCompare={() => setCompareIds([])}
              onOpenTender={handleOpenTender}
              onAskGemini={setGeminiTarget}
            />
          ) : route.page === 'sync' ? (
            <SyncHealthPage
              syncStatus={syncStatus}
              localImportCount={manualImports.length}
              refreshing={refreshing}
              onRefreshData={handleRefreshData}
              onOpenImportModal={() => setShowImportModal(true)}
            />
          ) : route.page === 'settings' ? (
            <SettingsPage
              profiles={profiles}
              prefs={prefs}
              canInstallPwa={Boolean(installPrompt)}
              onInstallPwa={async () => {
                if (!installPrompt) return;
                await installPrompt.prompt();
                setInstallPrompt(null);
              }}
              onSaveProfile={handleSaveProfile}
              onDeleteProfile={handleDeleteProfile}
              onSelectActiveProfile={handleSelectActiveProfile}
              onUpdatePrefs={handleUpdatePrefs}
              onExportBackup={exportWorkspaceBackup}
              onImportBackup={handleImportBackup}
              onClearAllPrivateData={handleClearPrivate}
              onToast={showToast}
            />
          ) : currentTender ? (
            <TenderDetailPage
              tender={currentTender}
              relatedTenders={relatedTenders}
              userState={userStates[currentTender.id] ?? defaultUserTenderState(currentTender.id)}
              relevance={relevanceMap[currentTender.id] ?? null}
              comparing={compareIds.includes(currentTender.id)}
              publicShareMode={route.publicShare}
              onBack={() => navigate('explore')}
              onOpenTender={handleOpenTender}
              onUpdateUserState={handleUpdateUserState}
              onToggleCompare={handleToggleCompare}
              onShare={setShareTarget}
              onAskGemini={(item) => setGeminiTarget([item])}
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
        </main>
      </div>

      {/* Mobile iOS-style Bottom Tab Bar: Home, Explore, Gemini, Saved, Settings */}
      {!isPublicShare && (
        <nav className="mobile-tabbar" aria-label="Mobile navigation">
          <button
            type="button"
            className={`mobile-tab ${route.page === 'dashboard' ? 'active' : ''}`}
            onClick={() => navigate('dashboard')}
          >
            <Home size={20} />
            <span>Home</span>
          </button>
          <button
            type="button"
            className={`mobile-tab ${route.page === 'explore' ? 'active' : ''}`}
            onClick={() => navigate('explore')}
          >
            <Compass size={20} />
            <span>Explore</span>
          </button>
          <button
            type="button"
            className="mobile-tab"
            onClick={() =>
              setGeminiTarget(
                currentTender
                  ? [currentTender]
                  : allTenders.filter((t) => t.status === 'active' || t.status === 'closing-soon').slice(0, 4),
              )
            }
          >
            <Sparkles size={20} color="var(--ai-accent)" />
            <span style={{ color: 'var(--ai-accent)' }}>Gemini</span>
          </button>
          <button
            type="button"
            className={`mobile-tab ${route.page === 'saved' ? 'active' : ''}`}
            onClick={() => navigate('saved')}
          >
            <BookmarkCheck size={20} />
            <span>Saved</span>
          </button>
          <button
            type="button"
            className={`mobile-tab ${route.page === 'settings' ? 'active' : ''}`}
            onClick={() => navigate('settings')}
          >
            <Settings size={20} />
            <span>Settings</span>
          </button>
        </nav>
      )}

      {/* Modals */}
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
          onClose={() => setShareTarget(null)}
          onToast={showToast}
        />
      )}

      {showImportModal && (
        <ImportPromiseModal
          onImport={async (records) => {
            await saveManualImports(records);
            setManualImports(await loadManualImports());
          }}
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
