import type {
  BusinessProfile,
  CrawlRunTelemetry,
  GeminiChatMessage,
  TenderRecord,
  UserTenderState,
} from '../types/tender';

const DB_NAME = 'tender-lk-private-v1';
const DB_VERSION = 2;
const STORE_USER_TENDERS = 'userTenders';
const STORE_PROFILES = 'profiles';
const STORE_RECENT = 'recentlyViewed';
const STORE_IMPORTS = 'manualImports';
const STORE_CRAWL_HISTORY = 'crawlHistory';
const STORE_CHAT_HISTORY = 'chatHistory';

export interface RecentViewEntry {
  tenderId: string;
  viewedAt: string;
  snapshot: TenderRecord;
}

export interface LocalWorkspaceBackup {
  exportedAt: string;
  version: number;
  note: string;
  userTenders: UserTenderState[];
  profiles: BusinessProfile[];
  manualImports: TenderRecord[];
}

function openDb(): Promise<IDBDatabase> {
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
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDb();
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

async function putOne<T>(storeName: string, value: T): Promise<void> {
  try {
    const db = await openDb();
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
    const db = await openDb();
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
  stage: 'watching',
  decision: 'undecided',
  decisionReason: '',
  assignee: '',
  notes: '',
  checklistCompleted: {},
  tasks: [],
  updatedAt: new Date().toISOString(),
});

export async function loadAllUserTenderStates(): Promise<Record<string, UserTenderState>> {
  const list = await getAll<UserTenderState>(STORE_USER_TENDERS);
  return Object.fromEntries(list.map((item) => [item.tenderId, item]));
}

export async function saveUserTenderState(state: UserTenderState): Promise<void> {
  await putOne(STORE_USER_TENDERS, { ...state, updatedAt: new Date().toISOString() });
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
    const db = await openDb();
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

export async function exportWorkspaceBackup(): Promise<LocalWorkspaceBackup> {
  const [userTenders, profiles, manualImports] = await Promise.all([
    getAll<UserTenderState>(STORE_USER_TENDERS),
    getAll<BusinessProfile>(STORE_PROFILES),
    getAll<TenderRecord>(STORE_IMPORTS),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    note: 'Private Tender LK local backup. Store securely — never commit to a public GitHub repository.',
    userTenders,
    profiles,
    manualImports,
  };
}

export async function importWorkspaceBackup(backup: LocalWorkspaceBackup): Promise<void> {
  if (!backup || backup.version !== 1) {
    throw new Error('Invalid Tender LK workspace backup file.');
  }
  for (const ut of backup.userTenders ?? []) {
    if (ut.tenderId) await putOne(STORE_USER_TENDERS, ut);
  }
  for (const p of backup.profiles ?? []) {
    if (p.id) await putOne(STORE_PROFILES, p);
  }
  for (const imp of backup.manualImports ?? []) {
    if (imp.id) await putOne(STORE_IMPORTS, imp);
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
    const db = await openDb();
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
    const db = await openDb();
    for (const store of [
      STORE_USER_TENDERS,
      STORE_PROFILES,
      STORE_RECENT,
      STORE_IMPORTS,
      STORE_CRAWL_HISTORY,
      STORE_CHAT_HISTORY,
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
