import fs from 'node:fs';
import path from 'node:path';
import type { ExtractionMethod } from '../../src/types/tender.ts';

export interface DocumentCacheEntry {
  url: string;
  sha256: string;
  text: string; // Truncated extracted excerpt (<= 10000 chars)
  method: ExtractionMethod;
  languages: ('English' | 'Sinhala' | 'Tamil')[];
  confidence: 'high' | 'medium' | 'low';
  ocrUsed: boolean;
  pageCount: number;
  extractedAt: string;
  lastUsedAt: string;
  failed?: boolean;
  errorMessage?: string;
}

export interface DocumentExtractCacheFile {
  schemaVersion: string;
  updatedAt: string;
  entries: Record<string, DocumentCacheEntry>;
}

const MAX_CACHE_ENTRIES = 260;

export function getDocumentCachePath(rootDir: string = process.cwd()): string {
  return path.join(rootDir, 'public', 'data', 'document-extract-cache.json');
}

export function loadDocumentCache(rootDir: string = process.cwd()): DocumentExtractCacheFile {
  const filePath = getDocumentCachePath(rootDir);
  try {
    if (!fs.existsSync(filePath)) {
      return { schemaVersion: '1.5.0', updatedAt: new Date().toISOString(), entries: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as DocumentExtractCacheFile;
    if (!parsed || typeof parsed.entries !== 'object') {
      return { schemaVersion: '1.5.0', updatedAt: new Date().toISOString(), entries: {} };
    }
    return parsed;
  } catch {
    return { schemaVersion: '1.5.0', updatedAt: new Date().toISOString(), entries: {} };
  }
}

export function getCachedDocument(
  cache: DocumentExtractCacheFile,
  key: string,
  nowIso: string = new Date().toISOString(),
): DocumentCacheEntry | null {
  const entry = cache.entries[key];
  if (!entry) return null;
  // Retry transient failures after 3 days
  if (entry.failed) {
    const ageMs = Date.parse(nowIso) - Date.parse(entry.extractedAt);
    if (Number.isNaN(ageMs) || ageMs > 3 * 24 * 60 * 60 * 1000) return null;
  }
  entry.lastUsedAt = nowIso;
  return entry;
}

export function setCachedDocument(
  cache: DocumentExtractCacheFile,
  key: string,
  entry: Omit<DocumentCacheEntry, 'lastUsedAt'>,
): void {
  cache.entries[key] = {
    ...entry,
    text: entry.text.slice(0, 8000),
    lastUsedAt: entry.extractedAt,
  };
  cache.updatedAt = entry.extractedAt;
}

export function saveDocumentCache(
  cache: DocumentExtractCacheFile,
  rootDir: string = process.cwd(),
): void {
  // Prune least-recently-used entries if exceeding ceiling to keep repo lean
  const pairs = Object.entries(cache.entries);
  if (pairs.length > MAX_CACHE_ENTRIES) {
    pairs.sort((a, b) => (Date.parse(b[1].lastUsedAt || b[1].extractedAt) || 0) - (Date.parse(a[1].lastUsedAt || a[1].extractedAt) || 0));
    cache.entries = Object.fromEntries(pairs.slice(0, MAX_CACHE_ENTRIES));
  }
  const filePath = getDocumentCachePath(rootDir);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(cache, null, 2) + '\n');
}
