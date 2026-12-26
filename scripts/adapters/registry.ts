import fs from 'node:fs';
import path from 'node:path';
import type { SourceRegistryEntry } from '../../src/types/tender.ts';
import type { SourceAdapterFn } from './types.ts';
import { treasuryAdapter } from './treasuryAdapter.ts';
import { worldbankAwardsAdapter, worldbankNoticesAdapter } from './worldbankAdapter.ts';
import { epmsPlansAdapter } from './epmsPlansAdapter.ts';
import { wpRestAdapter } from './wpRestAdapter.ts';
import { htmlTableAdapter } from './htmlTableAdapter.ts';
import { htmlListAdapter } from './htmlListAdapter.ts';
import { gazetteAdapter } from './gazetteAdapter.ts';
import { promiseCooldownAdapter } from './promiseCooldownAdapter.ts';
import { doaDriveOcrAdapter } from './doaDriveOcrAdapter.ts';
import { cebBoundedAdapter } from './cebBoundedAdapter.ts';
import { embassyTableAdapter } from './embassyTableAdapter.ts';
import { rdaJsonAdapter } from './rdaJsonAdapter.ts';

const ADAPTERS: Record<string, SourceAdapterFn> = {
  'treasury-nextjs': treasuryAdapter,
  'worldbank-notices': worldbankNoticesAdapter,
  'worldbank-awards': worldbankAwardsAdapter,
  'epms-plans': epmsPlansAdapter,
  'wp-rest-api': wpRestAdapter,
  'html-table': htmlTableAdapter,
  'ep-post-table': htmlTableAdapter,
  'html-list': htmlListAdapter,
  'gazette-pdf': gazetteAdapter,
  'doa-drive-ocr': doaDriveOcrAdapter,
  'ceb-bounded': cebBoundedAdapter,
  'embassy-table': embassyTableAdapter,
  'rda-json': rdaJsonAdapter,
  'promise-cooldown': promiseCooldownAdapter,
};

export function loadSourceRegistry(rootDir: string = process.cwd()): SourceRegistryEntry[] {
  const filePath = path.join(rootDir, 'config', 'sources.json');
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as SourceRegistryEntry[];
}

export function resolveAdapter(connectorType: SourceRegistryEntry['connectorType']): SourceAdapterFn | null {
  return ADAPTERS[connectorType] ?? null;
}

export function shouldRunSourceForSlot(
  entry: SourceRegistryEntry,
  slot: 'core' | 'weekly' | 'all',
  onlySourceId?: string,
): boolean {
  if (onlySourceId) return entry.id === onlySourceId;
  if (!entry.enabled || entry.state !== 'active') return false;
  if (slot === 'all') return true;
  if (slot === 'weekly') return true;
  // core slots (morning/midday/evening) run core + regional
  return entry.scheduleTier === 'core' || entry.scheduleTier === 'regional';
}

export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(workers);
  return results;
}
