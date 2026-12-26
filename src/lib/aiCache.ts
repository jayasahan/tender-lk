import { openPrivateDb, STORE_AI_CACHE } from './storage';

export const AI_PROMPT_VERSION = 'v1.5-brief-1';
const DEFAULT_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface AiCacheRecord<T = unknown> {
  key: string;
  tenderId: string;
  model: string;
  promptVersion: string;
  payload: T;
  createdAt: string;
  expiresAt: string;
}

const inFlight = new Map<string, Promise<unknown>>();
const memoryFallback = new Map<string, AiCacheRecord>();

/** Lightweight deterministic FNV-1a hex hash safe in browser & Node without WebCrypto delay */
export function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function buildAiCacheKey(params: {
  tenderId: string;
  contentHash: string;
  amendmentsCount: number;
  lastAmendmentAt: string | null;
  profileConsentHash: string;
  model: string;
  promptVersion?: string;
}): string {
  const pv = params.promptVersion ?? AI_PROMPT_VERSION;
  const amendHash = simpleHash(`${params.amendmentsCount}|${params.lastAmendmentAt ?? ''}`);
  return `${pv}:${params.model}:${params.tenderId}:${params.contentHash}:${amendHash}:${params.profileConsentHash}`;
}

export async function getAiCacheEntry<T>(key: string): Promise<T | null> {
  const now = Date.now();
  try {
    const db = await openPrivateDb();
    const row = await new Promise<AiCacheRecord<T> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_AI_CACHE, 'readonly');
      const req = tx.objectStore(STORE_AI_CACHE).get(key);
      req.onsuccess = () => resolve((req.result as AiCacheRecord<T>) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (row) {
      if (Date.parse(row.expiresAt) > now) return row.payload;
      await deleteAiCacheKey(key);
      return null;
    }
  } catch {
    const mem = memoryFallback.get(key) as AiCacheRecord<T> | undefined;
    if (mem && Date.parse(mem.expiresAt) > now) return mem.payload;
  }
  return null;
}

export async function setAiCacheEntry<T>(
  key: string,
  meta: { tenderId: string; model: string; promptVersion?: string },
  payload: T,
  ttlMs: number = DEFAULT_TTL_MS,
): Promise<void> {
  const now = new Date();
  const record: AiCacheRecord<T> = {
    key,
    tenderId: meta.tenderId,
    model: meta.model,
    promptVersion: meta.promptVersion ?? AI_PROMPT_VERSION,
    payload,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
  };
  memoryFallback.set(key, record);
  try {
    const db = await openPrivateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AI_CACHE, 'readwrite');
      tx.objectStore(STORE_AI_CACHE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback to memory cache if IDB unavailable
  }
}

export async function deleteAiCacheKey(key: string): Promise<void> {
  memoryFallback.delete(key);
  try {
    const db = await openPrivateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AI_CACHE, 'readwrite');
      tx.objectStore(STORE_AI_CACHE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function countAiCacheEntries(): Promise<number> {
  try {
    const db = await openPrivateDb();
    return await new Promise<number>((resolve, reject) => {
      const tx = db.transaction(STORE_AI_CACHE, 'readonly');
      const req = tx.objectStore(STORE_AI_CACHE).count();
      req.onsuccess = () => resolve(req.result ?? 0);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return memoryFallback.size;
  }
}

export async function clearAiCache(): Promise<void> {
  memoryFallback.clear();
  try {
    const db = await openPrivateDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_AI_CACHE, 'readwrite');
      tx.objectStore(STORE_AI_CACHE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

/**
 * Deduplicates simultaneous identical AI calls (prevents burning free-tier quota on double-clicks).
 */
export async function withInFlightDedup<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = fn().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}
