import type {
  BidEconomicsModel,
  BusinessProfile,
  CrawlRunTelemetry,
  GeminiChatMessage,
  LogisticsProfile,
  SavedSearch,
  TenderRecord,
  UserGeoOverride,
  UserTenderState,
  WatchedFilter,
  WorkflowStage,
} from '../types/tender';

const DB_NAME = 'tender-lk-private-v1';
const DB_VERSION = 3;
const STORE_USER_TENDERS = 'userTenders';
const STORE_PROFILES = 'profiles';
const STORE_RECENT = 'recentlyViewed';
const STORE_IMPORTS = 'manualImports';
const STORE_CRAWL_HISTORY = 'crawlHistory';
const STORE_CHAT_HISTORY = 'chatHistory';
export const STORE_AI_CACHE = 'aiCache';
const STORE_BID_ECONOMICS = 'bidEconomics';
const STORE_GEO_OVERRIDES = 'geoOverrides';
const STORE_SAVED_SEARCHES = 'savedSearches';
const STORE_WATCHED_FILTERS = 'watchedFilters';
const STORE_KV_META = 'kvMeta';

export interface RecentViewEntry {
  tenderId: string;
  viewedAt: string;
  snapshot: TenderRecord;
}

export interface LocalWorkspaceBackup {
  exportedAt: string;
  version: number; // 1 (legacy) or 2 (v1.5 full private workspace, zero credentials)
  note: string;
  userTenders: UserTenderState[];
  profiles: BusinessProfile[];
  manualImports: TenderRecord[];
  bidEconomics?: BidEconomicsModel[];
  logisticsProfile?: LogisticsProfile | null;
  savedSearches?: SavedSearch[];
  watchedFilters?: WatchedFilter[];
  geoOverrides?: UserGeoOverride[];
}

export type CanonicalWorkflowStage =
  | 'discovered'
  | 'reviewing'
  | 'shortlisted'
  | 'site-visit'
  | 'preparing-bid'
  | 'clarification-sent'
  | 'submitted'
  | 'won'
  | 'lost'
  | 'no-bid';

export const WORKFLOW_STAGES: { id: CanonicalWorkflowStage; label: string }[] = [
  { id: 'discovered', label: 'Discovered' },
  { id: 'reviewing', label: 'Reviewing' },
  { id: 'shortlisted', label: 'Shortlisted' },
  { id: 'site-visit', label: 'Site Visit' },
  { id: 'preparing-bid', label: 'Preparing Bid' },
  { id: 'clarification-sent', label: 'Clarification Sent' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'won', label: 'Won' },
  { id: 'lost', label: 'Lost' },
  { id: 'no-bid', label: 'No-Bid' },
];

export function normalizeWorkflowStage(stage: WorkflowStage | string | undefined): CanonicalWorkflowStage {
  switch (stage) {
    case 'watching':
    case 'discovered':
      return 'discovered';
    case 'evaluating':
    case 'reviewing':
      return 'reviewing';
    case 'pursue':
    case 'shortlisted':
      return 'shortlisted';
    case 'site-visit':
      return 'site-visit';
    case 'preparing':
    case 'preparing-bid':
      return 'preparing-bid';
    case 'clarification-sent':
      return 'clarification-sent';
    case 'submitted':
      return 'submitted';
    case 'won':
      return 'won';
    case 'lost':
      return 'lost';
    case 'no-bid':
      return 'no-bid';
    default:
      return 'discovered';
  }
}

export function openPrivateDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_USER_TENDERS)) {
        db.createObjectStore(STORE_USER_TENDERS, { keyPath: 'tenderId' });
      }
      if (!db.objectStoreNames.contains(STORE_PROFILES)) {
        db.createObjectStore(STORE_PROFILES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_RECENT)) {
        db.createObjectStore(STORE_RECENT, { keyPath: 'tenderId' });
      }
      if (!db.objectStoreNames.contains(STORE_IMPORTS)) {
        db.createObjectStore(STORE_IMPORTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CRAWL_HISTORY)) {
        db.createObjectStore(STORE_CRAWL_HISTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CHAT_HISTORY)) {
        db.createObjectStore(STORE_CHAT_HISTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_AI_CACHE)) {
        db.createObjectStore(STORE_AI_CACHE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_BID_ECONOMICS)) {
        db.createObjectStore(STORE_BID_ECONOMICS, { keyPath: 'tenderId' });
      }
      if (!db.objectStoreNames.contains(STORE_GEO_OVERRIDES)) {
        db.createObjectStore(STORE_GEO_OVERRIDES, { keyPath: 'tenderId' });
      }
      if (!db.objectStoreNames.contains(STORE_SAVED_SEARCHES)) {
        db.createObjectStore(STORE_SAVED_SEARCHES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_WATCHED_FILTERS)) {
        db.createObjectStore(STORE_WATCHED_FILTERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_KV_META)) {
        db.createObjectStore(STORE_KV_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openPrivateDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function getOne<T>(storeName: string, key: string): Promise<T | null> {
  try {
    const db = await openPrivateDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function putOne<T>(storeName: string, value: T): Promise<void> {
  try {
    const db = await openPrivateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback gracefully if IndexedDB is blocked in private browsing
  }
}

async function deleteOne(storeName: string, key: string): Promise<void> {
  try {
    const db = await openPrivateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export const defaultUserTenderState = (tenderId: string): UserTenderState => ({
  tenderId,
  saved: false,
  savedAt: null,
  stage: 'discovered',
  decision: 'undecided',
  decisionReason: '',
  assignee: '',
  notes: '',
  checklistCompleted: {},
  tasks: [],
  supplierQuotes: [],
  reminderSettings: [
    { leadHours: 24, enabled: false },
    { leadHours: 72, enabled: false },
    { leadHours: 168, enabled: false },
  ],
  updatedAt: new Date().toISOString(),
});

export async function loadAllUserTenderStates(): Promise<Record<string, UserTenderState>> {
  const list = await getAll<UserTenderState>(STORE_USER_TENDERS);
  return Object.fromEntries(
    list.map((item) => [
      item.tenderId,
      { ...item, stage: normalizeWorkflowStage(item.stage) },
    ]),
  );
}

export async function saveUserTenderState(state: UserTenderState): Promise<void> {
  await putOne(STORE_USER_TENDERS, {
    ...state,
    stage: normalizeWorkflowStage(state.stage),
    updatedAt: new Date().toISOString(),
  });
}

export async function loadProfiles(): Promise<BusinessProfile[]> {
  return await getAll<BusinessProfile>(STORE_PROFILES);
}

export async function saveProfile(profile: BusinessProfile): Promise<void> {
  await putOne(STORE_PROFILES, { ...profile, updatedAt: new Date().toISOString() });
}

export async function deleteProfile(id: string): Promise<void> {
  await deleteOne(STORE_PROFILES, id);
}

export async function loadRecentViews(): Promise<RecentViewEntry[]> {
  const entries = await getAll<RecentViewEntry>(STORE_RECENT);
  return entries.sort((a, b) => Date.parse(b.viewedAt) - Date.parse(a.viewedAt)).slice(0, 20);
}

export async function recordRecentView(tender: TenderRecord): Promise<void> {
  await putOne<RecentViewEntry>(STORE_RECENT, {
    tenderId: tender.id,
    viewedAt: new Date().toISOString(),
    snapshot: tender,
  });
}

export async function loadManualImports(): Promise<TenderRecord[]> {
  return await getAll<TenderRecord>(STORE_IMPORTS);
}

export async function saveManualImports(records: TenderRecord[]): Promise<void> {
  for (const r of records) {
    await putOne(STORE_IMPORTS, r);
  }
}

export async function clearManualImports(): Promise<void> {
  try {
    const db = await openPrivateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_IMPORTS, 'readwrite');
      tx.objectStore(STORE_IMPORTS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

// v1.5 Private Store Helpers
export async function loadAllBidEconomics(): Promise<Record<string, BidEconomicsModel>> {
  const list = await getAll<BidEconomicsModel>(STORE_BID_ECONOMICS);
  return Object.fromEntries(list.map((m) => [m.tenderId, m]));
}

export async function loadBidEconomics(tenderId: string): Promise<BidEconomicsModel | null> {
  return await getOne<BidEconomicsModel>(STORE_BID_ECONOMICS, tenderId);
}

export async function saveBidEconomics(model: BidEconomicsModel): Promise<void> {
  await putOne(STORE_BID_ECONOMICS, { ...model, updatedAt: new Date().toISOString() });
}

export async function loadAllGeoOverrides(): Promise<Record<string, UserGeoOverride>> {
  const list = await getAll<UserGeoOverride>(STORE_GEO_OVERRIDES);
  return Object.fromEntries(list.map((g) => [g.tenderId, g]));
}

export async function saveGeoOverride(override: UserGeoOverride): Promise<void> {
  await putOne(STORE_GEO_OVERRIDES, { ...override, updatedAt: new Date().toISOString() });
}

export async function deleteGeoOverride(tenderId: string): Promise<void> {
  await deleteOne(STORE_GEO_OVERRIDES, tenderId);
}

export async function loadSavedSearches(): Promise<SavedSearch[]> {
  const list = await getAll<SavedSearch>(STORE_SAVED_SEARCHES);
  return list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function saveSavedSearch(entry: SavedSearch): Promise<void> {
  await putOne(STORE_SAVED_SEARCHES, entry);
}

export async function deleteSavedSearch(id: string): Promise<void> {
  await deleteOne(STORE_SAVED_SEARCHES, id);
}

export async function loadWatchedFilters(): Promise<WatchedFilter[]> {
  return await getAll<WatchedFilter>(STORE_WATCHED_FILTERS);
}

export async function saveWatchedFilter(entry: WatchedFilter): Promise<void> {
  await putOne(STORE_WATCHED_FILTERS, entry);
}

export async function deleteWatchedFilter(id: string): Promise<void> {
  await deleteOne(STORE_WATCHED_FILTERS, id);
}

export function defaultLogisticsProfile(): LogisticsProfile {
  return {
    locations: [],
    preferredPortIds: ['port-colombo'],
    defaultRatePerKmLkr: null,
    defaultVehicleCapacityTons: null,
    defaultReturnTrip: true,
    deliveryNotes: '',
    updatedAt: new Date().toISOString(),
  };
}

export async function loadLogisticsProfile(): Promise<LogisticsProfile> {
  const row = await getOne<{ key: string; value: LogisticsProfile }>(STORE_KV_META, 'logisticsProfile');
  return row?.value ? { ...defaultLogisticsProfile(), ...row.value } : defaultLogisticsProfile();
}

export async function saveLogisticsProfile(profile: LogisticsProfile): Promise<void> {
  await putOne(STORE_KV_META, {
    key: 'logisticsProfile',
    value: { ...profile, updatedAt: new Date().toISOString() },
  });
}

function sanitizeBackupPayload<T>(obj: T): T {
  // Defensive credential scrub — ensures API keys/PATs can never leak into workspace backups
  const json = JSON.stringify(obj);
  if (/AIza[0-9A-Za-z\-_]{25,}|ghp_[0-9A-Za-z]{25,}|github_pat_[0-9A-Za-z_]{30,}/.test(json)) {
    throw new Error('Backup blocked: potential credential string detected inside private notes or data. Remove secrets before exporting.');
  }
  return JSON.parse(json) as T;
}

export async function exportWorkspaceBackup(): Promise<LocalWorkspaceBackup> {
  const [userTenders, profiles, manualImports, bidEconomics, logisticsProfile, savedSearches, watchedFilters, geoOverrides] =
    await Promise.all([
      getAll<UserTenderState>(STORE_USER_TENDERS),
      getAll<BusinessProfile>(STORE_PROFILES),
      getAll<TenderRecord>(STORE_IMPORTS),
      getAll<BidEconomicsModel>(STORE_BID_ECONOMICS),
      loadLogisticsProfile(),
      getAll<SavedSearch>(STORE_SAVED_SEARCHES),
      getAll<WatchedFilter>(STORE_WATCHED_FILTERS),
      getAll<UserGeoOverride>(STORE_GEO_OVERRIDES),
    ]);
  return sanitizeBackupPayload({
    exportedAt: new Date().toISOString(),
    version: 2,
    note: 'Private Tender LK v2 local backup (excludes Gemini API keys & GitHub tokens). Store securely — never commit to a public GitHub repository.',
    userTenders,
    profiles,
    manualImports,
    bidEconomics,
    logisticsProfile,
    savedSearches,
    watchedFilters,
    geoOverrides,
  });
}

export async function importWorkspaceBackup(backup: LocalWorkspaceBackup): Promise<void> {
  if (!backup || (backup.version !== 1 && backup.version !== 2)) {
    throw new Error('Invalid Tender LK workspace backup file (expected version 1 or 2).');
  }
  for (const ut of backup.userTenders ?? []) {
    if (ut.tenderId) await putOne(STORE_USER_TENDERS, { ...ut, stage: normalizeWorkflowStage(ut.stage) });
  }
  for (const p of backup.profiles ?? []) {
    if (p.id) await putOne(STORE_PROFILES, p);
  }
  for (const imp of backup.manualImports ?? []) {
    if (imp.id) await putOne(STORE_IMPORTS, imp);
  }
  if (backup.version === 2) {
    for (const be of backup.bidEconomics ?? []) {
      if (be.tenderId) await putOne(STORE_BID_ECONOMICS, be);
    }
    if (backup.logisticsProfile) {
      await saveLogisticsProfile(backup.logisticsProfile);
    }
    for (const ss of backup.savedSearches ?? []) {
      if (ss.id) await putOne(STORE_SAVED_SEARCHES, ss);
    }
    for (const wf of backup.watchedFilters ?? []) {
      if (wf.id) await putOne(STORE_WATCHED_FILTERS, wf);
    }
    for (const go of backup.geoOverrides ?? []) {
      if (go.tenderId) await putOne(STORE_GEO_OVERRIDES, go);
    }
  }
}

export async function loadCrawlHistory(): Promise<CrawlRunTelemetry[]> {
  const list = await getAll<CrawlRunTelemetry>(STORE_CRAWL_HISTORY);
  return list.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).slice(0, 30);
}

export async function saveCrawlRun(run: CrawlRunTelemetry): Promise<void> {
  await putOne(STORE_CRAWL_HISTORY, run);
}

export async function loadChatHistory(): Promise<GeminiChatMessage[]> {
  const list = await getAll<GeminiChatMessage>(STORE_CHAT_HISTORY);
  return list.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)).slice(-60);
}

export async function saveChatMessage(msg: GeminiChatMessage): Promise<void> {
  await putOne(STORE_CHAT_HISTORY, msg);
}

export async function clearChatHistory(): Promise<void> {
  try {
    const db = await openPrivateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CHAT_HISTORY, 'readwrite');
      tx.objectStore(STORE_CHAT_HISTORY).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function clearAllPrivateData(): Promise<void> {
  try {
    const db = await openPrivateDb();
    for (const store of [
      STORE_USER_TENDERS,
      STORE_PROFILES,
      STORE_RECENT,
      STORE_IMPORTS,
      STORE_CRAWL_HISTORY,
      STORE_CHAT_HISTORY,
      STORE_AI_CACHE,
      STORE_BID_ECONOMICS,
      STORE_GEO_OVERRIDES,
      STORE_SAVED_SEARCHES,
      STORE_WATCHED_FILTERS,
      STORE_KV_META,
    ]) {
      if (!db.objectStoreNames.contains(store)) continue;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, 'readwrite');
        tx.objectStore(store).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem('tender-lk-prefs');
    localStorage.removeItem('tender-lk-gemini-key-persist');
    localStorage.removeItem('tender-lk-gemini-config');
    localStorage.removeItem('tender-lk-last-visit-at');
    sessionStorage.removeItem('tender-lk-gemini-key-session');
    sessionStorage.removeItem('tender-lk-gh-token-session');
  } catch {
    // ignore
  }
}

export interface UiPreferences {
  theme: 'system' | 'light' | 'dark';
  viewMode: 'cards' | 'table';
  defaultSort: 'newest' | 'deadline' | 'relevance';
  lastSeenSyncAt: string | null;
}

const PREFS_KEY = 'tender-lk-prefs';

export function loadPreferences(): UiPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { theme: 'system', viewMode: 'cards', defaultSort: 'newest', lastSeenSyncAt: null };
    return {
      theme: 'system',
      viewMode: 'cards',
      defaultSort: 'newest',
      lastSeenSyncAt: null,
      ...JSON.parse(raw),
    };
  } catch {
    return { theme: 'system', viewMode: 'cards', defaultSort: 'newest', lastSeenSyncAt: null };
  }
}

export function savePreferences(prefs: UiPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
