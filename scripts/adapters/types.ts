import type {
  ContractAward,
  PlannedProcurement,
  SourceHealth,
  SourceRegistryEntry,
  TenderRecord,
} from '../../src/types/tender.ts';
import type { HttpCacheEntry, HttpFailureKind } from '../lib/httpClient.ts';

export interface AdapterContext {
  now: Date;
  nowIso: string;
  skipPdf: boolean;
  enableOcr: boolean;
  maxOcrDocsRemaining: { count: number };
  allowedHosts: Set<string>;
  httpCache: Record<string, HttpCacheEntry>;
  cachedAttachments: Map<string, string | null>;
}

export interface AdapterOutput {
  tenders: TenderRecord[];
  planned: PlannedProcurement[];
  awards: ContractAward[];
  health: SourceHealth;
  httpStatus: number | null;
  failureKind: HttpFailureKind;
  diagnostic: string | null;
  notModified?: boolean;
}

export type SourceAdapterFn = (
  entry: SourceRegistryEntry,
  ctx: AdapterContext,
) => Promise<AdapterOutput>;

export function makeBaseRecordHashFields<T extends object>(obj: T): T {
  return obj;
}
