import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import type {
  AmendmentsFile,
  AwardsDataset,
  ContractAward,
  DateConflict,
  DateEvidence,
  DigestEntry,
  DistrictCoverageRow,
  ExtractionReviewFlag,
  PlannedDataset,
  PlannedProcurement,
  ProvinceCoverageRow,
  SearchIndexItem,
  SourceCoverageSnapshot,
  SourceHealth,
  SourceLifecycleState,
  SourceRegistryEntry,
  SourceRuntimeMetrics,
  SyncRunEntry,
  SyncStatus,
  TenderAiInsight,
  TenderAttachment,
  TenderRecord,
  TendersDataset,
} from '../src/types/tender.ts';
import {
  DISTRICT_TO_PROVINCE,
  extractRichGeography,
  SRI_LANKA_PROVINCES,
} from '../src/lib/sriLankaGeography.ts';
import {
  loadSourceRegistry,
  resolveAdapter,
  runWithConcurrency,
  shouldRunSourceForSlot,
} from './adapters/registry.ts';
import type { AdapterOutput } from './adapters/types.ts';
import {
  shouldSkipSourceDueToCircuit,
  updateCircuitOnFailure,
  updateCircuitOnSuccess,
} from './lib/circuitBreaker.ts';
import { decodeHtmlEntities, extractStructuredDates } from './lib/dateExtractor.ts';
import { deduplicateAcrossSources } from './lib/deduplicator.ts';
import {
  getCachedDocument,
  loadDocumentCache,
  saveDocumentCache,
  setCachedDocument,
} from './lib/documentCache.ts';
import {
  detectOcrCapabilities,
  fetchAndExtractDocument,
} from './lib/documentIntelligence.ts';
import { maybeEnrichWithCloudGemini } from './lib/geminiCloudSummarizer.ts';
import { buildAllowedHostSet, safeFetch, type HttpCacheEntry } from './lib/httpClient.ts';
import { classifySourceStatus, computeSourceQuality } from './lib/sourceQuality.ts';
import { buildGroundedSummary } from './lib/summarizer.ts';
import {
  computeTenderStatus,
  detectLanguages,
  detectNoticeType,
  extractFactsFromNoticeText,
  getColomboParts,
  getCurrentColomboSlot,
  getNextScheduledColomboIso,
  normalizeWhitespace,
} from './lib/utils.ts';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');
const LOCK_FILE = path.join(ROOT_DIR, '.ingest-lock');

const TENDERS_PATH = path.join(DATA_DIR, 'tenders.json');
const PLANNED_PATH = path.join(DATA_DIR, 'planned.json');
const AWARDS_PATH = path.join(DATA_DIR, 'awards.json');
const COVERAGE_PATH = path.join(DATA_DIR, 'sources-coverage.json');
const SEARCH_INDEX_PATH = path.join(DATA_DIR, 'search-index.json');
const HTTP_CACHE_PATH = path.join(DATA_DIR, 'source-http-cache.json');
const SYNC_STATUS_PATH = path.join(DATA_DIR, 'sync-status.json');
const DIGESTS_PATH = path.join(DATA_DIR, 'digests.json');
const AMENDMENTS_PATH = path.join(DATA_DIR, 'amendments.json');
const AI_SUMMARIES_PATH = path.join(DATA_DIR, 'ai-summaries.json');

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function acquireLock(): void {
  if (fs.existsSync(LOCK_FILE)) {
    const stat = fs.statSync(LOCK_FILE);
    const ageMs = Date.now() - stat.mtimeMs;
    if (ageMs < 15 * 60 * 1000) {
      throw new Error(`Ingestion lock active (${LOCK_FILE}, age ${Math.round(ageMs / 1000)}s). Aborting concurrent run.`);
    }
    fs.unlinkSync(LOCK_FILE);
  }
  fs.writeFileSync(LOCK_FILE, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
}

function releaseLock(): void {
  try {
    if (fs.existsSync(LOCK_FILE)) fs.unlinkSync(LOCK_FILE);
  } catch {
    // ignore cleanup failure
  }
}

function parseTriggerArg(): SyncRunEntry['trigger'] {
  const arg = process.argv.find((a) => a.startsWith('--trigger='));
  const val = arg?.split('=')[1];
  if (
    val === 'scheduled-morning' ||
    val === 'scheduled-midday' ||
    val === 'scheduled-evening' ||
    val === 'scheduled-weekly' ||
    val === 'manual'
  ) {
    return val;
  }
  return 'manual';
}

function parseSlotArg(trigger: SyncRunEntry['trigger']): 'core' | 'weekly' | 'all' {
  const arg = process.argv.find((a) => a.startsWith('--slot='));
  const val = arg?.split('=')[1];
  if (val === 'core' || val === 'weekly' || val === 'all') return val;
  return trigger === 'scheduled-weekly' ? 'weekly' : 'all';
}

function parseSourceArg(): string | undefined {
  const arg = process.argv.find((a) => a.startsWith('--source='));
  return arg?.split('=')[1];
}

function parseBudgetMs(): number {
  const arg = process.argv.find((a) => a.startsWith('--budget-ms='));
  const n = Number(arg?.split('=')[1]);
  return Number.isFinite(n) && n > 10000 ? n : 420000;
}

function loadArchivedTenders(): TenderRecord[] {
  const archived: TenderRecord[] = [];
  if (!fs.existsSync(DATA_DIR)) return archived;
  for (const name of fs.readdirSync(DATA_DIR)) {
    if (!/^archive-\w+\.json$/.test(name)) continue;
    const ds = readJsonSafe<TendersDataset>(path.join(DATA_DIR, name), {
      schemaVersion: '1.5.0',
      generatedAt: '',
      sourceNotice: '',
      count: 0,
      tenders: [],
    });
    for (const t of ds.tenders ?? []) {
      if (!t.isFixture) archived.push(t);
    }
  }
  return archived;
}

const NON_SUBMISSION_NOTICE_TYPES = new Set([
  'contract-award',
  'planned-procurement',
  'cancellation',
  'general-notice',
]);

function isSubmissionBearing(record: TenderRecord): boolean {
  const nt = record.noticeType ?? 'tender-ifb';
  if (NON_SUBMISSION_NOTICE_TYPES.has(nt)) return false;
  if (record.status === 'awarded' || record.status === 'cancelled') return false;
  return true;
}

function extractDetailPageInfo(
  html: string,
  pageUrl: string,
): { text: string; pdfLinks: { url: string; title: string }[] } {
  const $ = load(html);
  const pdfLinks: { url: string; title: string }[] = [];
  const seen = new Set<string>();

  const addPdf = (rawHref: string | undefined, label: string) => {
    if (!rawHref) return;
    let candidate = rawHref.trim();
    const embedded = candidate.match(/[?&](?:url|file)=([^&]+)/i);
    if (embedded?.[1]) {
      try {
        const decoded = decodeURIComponent(embedded[1]);
        if (/^https?:\/\//i.test(decoded)) candidate = decoded;
      } catch {
        // ignore
      }
    }
    if (!/\.pdf(\?|$|#)/i.test(candidate) && !/drive\.google\.com\/file\//i.test(candidate)) {
      return;
    }
    try {
      const abs = new URL(candidate, pageUrl).toString();
      if (!abs.startsWith('https://') || seen.has(abs)) return;
      seen.add(abs);
      pdfLinks.push({ url: abs, title: normalizeWhitespace(label).slice(0, 110) || 'Official Notice PDF' });
    } catch {
      // ignore invalid URL
    }
  };

  $('a[href]').each((_, a) => addPdf($(a).attr('href'), $(a).text()));
  $('iframe[src], embed[src], object[data]').each((_, el) =>
    addPdf($(el).attr('src') || $(el).attr('data'), $(el).attr('title') || 'Embedded PDF'),
  );
  $('[data-url], [data-pdf], [data-src]').each((_, el) =>
    addPdf($(el).attr('data-url') || $(el).attr('data-pdf') || $(el).attr('data-src'), $(el).text()),
  );

  $('script, style, noscript, nav, header, footer, aside, .sidebar, .menu, .breadcrumb').remove();
  const mainContainer = $('article, main, .entry-content, .post-content, .page-content, #content, .content').first();
  const rawText = (mainContainer.length > 0 ? mainContainer.text() : $('body').text()) || '';
  const text = decodeHtmlEntities(rawText)
    .replace(/\[\/?[a-z_]+(?:\s+[^\]]*)?\]/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { text: text.slice(0, 8000), pdfLinks: pdfLinks.slice(0, 6) };
}

function computeExtractionReviewFlags(record: TenderRecord): ExtractionReviewFlag[] {
  const flags: ExtractionReviewFlag[] = [];
  const subBearing = isSubmissionBearing(record);

  if (subBearing && !record.closingAt) {
    flags.push('missing-closing-date');
  }
  if (record.closingAt && (!record.closingDateEvidence || record.closingDateEvidence.confidence === 'low')) {
    flags.push('unverified-closing-date');
  }
  if ((record.dateConflicts?.length ?? 0) > 0) {
    flags.push('date-conflict');
  }
  if (
    record.title.trim().length < 18 ||
    /^(?:page\s+\d+|tender\s+notice|invitation\s+for\s+bids?|procurement\s+notice|notice\s*\d*|download|advertisement)$/i.test(
      record.title.trim(),
    )
  ) {
    flags.push('generic-title');
  }
  if (subBearing && !record.referenceNumber) {
    flags.push('missing-reference');
  }
  if (record.ocrUsed && record.extractionConfidence === 'low') {
    flags.push('low-confidence-ocr');
  }
  if (!record.district || record.geoConfidence === 'unknown' || record.geoConfidence === 'inferred-district') {
    flags.push('uncertain-geography');
  }
  if ((record.potentialDuplicateIds?.length ?? 0) > 0) {
    flags.push('potential-duplicate');
  }
  return flags;
}

function buildCoverageSnapshot(params: {
  registry: SourceRegistryEntry[];
  runtimeMap: Map<string, SourceRuntimeMetrics>;
  allTenders: TenderRecord[];
  allPlanned: PlannedProcurement[];
  allAwards: ContractAward[];
  nowIso: string;
}): SourceCoverageSnapshot {
  const stateCounts: Record<SourceLifecycleState, number> = {
    discovered: 0,
    'under-verification': 0,
    active: 0,
    'temporarily-unavailable': 0,
    stale: 0,
    restricted: 0,
    'manual-import-only': 0,
    deprecated: 0,
  };

  for (const entry of params.registry) {
    stateCounts[entry.state] = (stateCounts[entry.state] ?? 0) + 1;
  }

  const sourcesList: SourceRuntimeMetrics[] = params.registry.map((entry) => {
    const rt = params.runtimeMap.get(entry.id);
    const matchingTenders = params.allTenders.filter((t) => t.sourceSystem === entry.id);
    const matchingActive = matchingTenders.filter(
      (t) => t.status === 'active' || t.status === 'closing-soon',
    ).length;
    const matchingPlanned = params.allPlanned.filter((p) => p.sourceSystem === entry.id).length;
    const matchingAwards = params.allAwards.filter((a) => a.sourceSystem === entry.id).length;
    const quality = computeSourceQuality(matchingTenders, params.nowIso);
    const baseRt = {
      id: entry.id,
      name: entry.name,
      shortLabel: entry.shortLabel,
      category: entry.category,
      officialWebsite: entry.officialWebsite,
      listingUrl: entry.listingUrl,
      province: entry.province,
      district: entry.district,
      state: entry.state,
      enabled: entry.enabled,
      scheduleTier: entry.scheduleTier,
      connectorType: entry.connectorType,
      priority: entry.priority,
      languages: entry.languages,
      accessPolicy: entry.accessPolicy,
      knownLimitations: entry.knownLimitations,
      lastAttemptedAt: rt?.lastAttemptedAt ?? null,
      lastSucceededAt: rt?.lastSucceededAt ?? null,
      consecutiveFailures: rt?.consecutiveFailures ?? 0,
      circuitState: rt?.circuitState ?? 'closed',
      cooldownUntil: rt?.cooldownUntil ?? null,
      recordsActive: matchingActive,
      recordsTotal: matchingTenders.length,
      recordsPlanned: matchingPlanned,
      recordsAwarded: matchingAwards,
      httpStatus: rt?.httpStatus ?? null,
      failureKind: rt?.failureKind ?? 'none',
      diagnostic: rt?.diagnostic ?? null,
    };
    const statusClassification = classifySourceStatus(
      entry,
      baseRt,
      quality,
      Date.parse(params.nowIso) || Date.now(),
    );

    return {
      ...baseRt,
      statusClassification,
      extractedClosingRate: quality.closingDateRate,
      quality,
    };
  });

  // Build 9-province x 25-district matrix separating registry vs active vs live data
  const provinces: ProvinceCoverageRow[] = SRI_LANKA_PROVINCES.map((pm) => {
    const districts: DistrictCoverageRow[] = pm.districts.map((dist) => {
      const regDist = params.registry.filter((s) => s.district === dist);
      const actDist = regDist.filter((s) => s.state === 'active' && s.enabled);
      const liveTenderCount = params.allTenders.filter(
        (t) => t.district === dist || (t.districts?.includes(dist) ?? false),
      ).length;
      const plannedCount = params.allPlanned.filter((p) => p.district === dist).length;
      const awardCount = params.allAwards.filter((a) => a.district === dist).length;
      return {
        district: dist,
        province: pm.name,
        registrySourcesCount: regDist.length,
        activeConnectorsCount: actDist.length,
        liveTenderCount,
        plannedCount,
        awardCount,
      };
    });

    const regProv = params.registry.filter((s) => s.province === pm.name);
    const actProv = regProv.filter((s) => s.state === 'active' && s.enabled);
    const liveTenderProv = params.allTenders.filter(
      (t) =>
        t.province === pm.name ||
        (t.district && DISTRICT_TO_PROVINCE[t.district] === pm.name) ||
        (t.districts?.some((d) => DISTRICT_TO_PROVINCE[d] === pm.name) ?? false),
    ).length;
    const plannedProv = params.allPlanned.filter(
      (p) =>
        p.province === pm.name ||
        (p.district && DISTRICT_TO_PROVINCE[p.district] === pm.name),
    ).length;
    const awardProv = params.allAwards.filter(
      (a) =>
        a.province === pm.name ||
        (a.district && DISTRICT_TO_PROVINCE[a.district] === pm.name),
    ).length;

    return {
      province: pm.name,
      code: pm.code,
      priorityRegion: Boolean(pm.priorityRegion),
      registrySourcesCount: regProv.length,
      activeConnectorsCount: actProv.length,
      liveTenderCount: liveTenderProv,
      plannedCount: plannedProv,
      awardCount: awardProv,
      districts,
    };
  });

  const provincesWithLiveData = provinces.filter(
    (p) => p.liveTenderCount + p.plannedCount + p.awardCount > 0,
  ).length;
  const districtsWithLiveData = provinces
    .flatMap((p) => p.districts)
    .filter((d) => d.liveTenderCount + d.plannedCount + d.awardCount > 0).length;

  return {
    schemaVersion: '1.5.0',
    generatedAt: params.nowIso,
    totalRegistrySources: params.registry.length,
    stateCounts,
    provincesWithLiveData,
    districtsWithLiveData,
    sources: sourcesList,
    provinces,
    ocrCapabilities: detectOcrCapabilities(),
  };
}

async function main(): Promise<void> {
  const startedMs = Date.now();
  const now = new Date();
  const nowIso = now.toISOString();
  const dryRun = process.argv.includes('--dry-run');
  const skipPdf = process.argv.includes('--skip-pdf');
  const skipOcr = process.argv.includes('--skip-ocr');
  const trigger = parseTriggerArg();
  const slot = parseSlotArg(trigger);
  const onlySourceId = parseSourceArg();
  const budgetMs = parseBudgetMs();

  fs.mkdirSync(DATA_DIR, { recursive: true });
  acquireLock();

  try {
    console.log(
      `[Tender LK v1.5] Starting multi-source ingestion (trigger=${trigger}, slot=${slot}, dryRun=${dryRun}, budgetMs=${budgetMs})`,
    );

    const registry = loadSourceRegistry(ROOT_DIR);
    const allowedHosts = buildAllowedHostSet(registry);

    const previousDataset = readJsonSafe<TendersDataset>(TENDERS_PATH, {
      schemaVersion: '1.5.0',
      generatedAt: nowIso,
      sourceNotice: 'Public Sri Lankan Government Procurement Records',
      count: 0,
      tenders: [],
    });
    const previousArchived = loadArchivedTenders();
    const previousPlanned = readJsonSafe<PlannedDataset>(PLANNED_PATH, {
      schemaVersion: '1.5.0',
      generatedAt: nowIso,
      sourceNotice: 'Official Master/Annual Procurement Plans & GPNs',
      count: 0,
      items: [],
    });
    const previousAwards = readJsonSafe<AwardsDataset>(AWARDS_PATH, {
      schemaVersion: '1.5.0',
      generatedAt: nowIso,
      coverageNotice: 'Publicly disclosed contract awards only — not exhaustive.',
      count: 0,
      items: [],
    });
    const previousCoverage = readJsonSafe<SourceCoverageSnapshot | null>(COVERAGE_PATH, null);
    const httpCache = readJsonSafe<Record<string, HttpCacheEntry>>(HTTP_CACHE_PATH, {});
    const previousSync = readJsonSafe<SyncStatus | null>(SYNC_STATUS_PATH, null);
    const previousDigests = readJsonSafe<DigestEntry[]>(DIGESTS_PATH, []);
    const previousAmendments = readJsonSafe<AmendmentsFile>(AMENDMENTS_PATH, {
      updatedAt: nowIso,
      items: [],
    });
    const aiSummariesCache = readJsonSafe<Record<string, TenderAiInsight>>(AI_SUMMARIES_PATH, {});

    const existingMap = new Map<string, TenderRecord>();
    const cachedAttachments = new Map<string, string | null>();
    for (const t of [...previousDataset.tenders, ...previousArchived]) {
      if (t.isFixture) continue;
      existingMap.set(t.id, t);
      for (const att of t.attachments) {
        if (att.extractedExcerpt !== null) cachedAttachments.set(att.url, att.extractedExcerpt);
      }
    }

    const runtimeMap = new Map<string, SourceRuntimeMetrics>();
    for (const prevRt of previousCoverage?.sources ?? []) {
      runtimeMap.set(prevRt.id, prevRt);
    }

    const selectedEntries = registry.filter((entry) =>
      shouldRunSourceForSlot(entry, slot, onlySourceId),
    );
    console.log(`[Tender LK v1.5] Selected ${selectedEntries.length} active source adapter(s) out of ${registry.length} registry entries.`);

    const adapterCtx = {
      now,
      nowIso,
      skipPdf,
      enableOcr: !skipOcr,
      maxOcrDocsRemaining: { count: 4 },
      allowedHosts,
      httpCache,
      cachedAttachments,
    };

    const sourceHealthList: SourceHealth[] = [];
    const incomingTendersAll: TenderRecord[] = [];
    const plannedMap = new Map<string, PlannedProcurement>(
      previousPlanned.items.map((p) => [p.id, p]),
    );
    const awardsMap = new Map<string, ContractAward>(
      previousAwards.items.map((a) => [a.id, a]),
    );

    const results = await runWithConcurrency(selectedEntries, 4, async (entry) => {
      if (Date.now() - startedMs > budgetMs) {
        return {
          entry,
          skippedReason: `Run time budget (${budgetMs}ms) reached; deferred to next slot.`,
          output: null as AdapterOutput | null,
        };
      }

      const prevRt = runtimeMap.get(entry.id);
      const circuit = shouldSkipSourceDueToCircuit(prevRt, now);
      if (circuit.skip && !onlySourceId) {
        return {
          entry,
          skippedReason: circuit.reason || 'Circuit breaker open.',
          output: null as AdapterOutput | null,
        };
      }

      const adapter = resolveAdapter(entry.connectorType);
      if (!adapter) {
        return {
          entry,
          skippedReason: `No adapter registered for connectorType=${entry.connectorType}`,
          output: null as AdapterOutput | null,
        };
      }

      try {
        const output = await adapter(entry, adapterCtx);
        return { entry, skippedReason: null as string | null, output };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const failOutput: AdapterOutput = {
          tenders: [],
          planned: [],
          awards: [],
          health: {
            sourceSystem: entry.id,
            label: entry.name,
            officialUrl: entry.listingUrl,
            status: 'unreachable',
            lastAttemptedAt: nowIso,
            lastSucceededAt: null,
            fetchedCount: 0,
            newCount: 0,
            updatedCount: 0,
            errorMessage: msg,
            notes: 'Adapter threw an unhandled error; isolated from other sources.',
          },
          httpStatus: 0,
          failureKind: 'parse-error',
          diagnostic: msg,
        };
        return { entry, skippedReason: null, output: failOutput };
      }
    });

    for (const item of results) {
      const { entry, skippedReason, output } = item;
      const prevRt = runtimeMap.get(entry.id);

      if (skippedReason || !output) {
        sourceHealthList.push({
          sourceSystem: entry.id,
          label: entry.name,
          officialUrl: entry.listingUrl,
          status: 'skipped',
          lastAttemptedAt: nowIso,
          lastSucceededAt: prevRt?.lastSucceededAt ?? null,
          fetchedCount: 0,
          newCount: 0,
          updatedCount: 0,
          errorMessage: skippedReason,
          notes: skippedReason || 'Skipped',
        });
        continue;
      }

      const isHealthy = output.health.status === 'ok' || output.health.status === 'degraded';
      const circuitUpdate = isHealthy
        ? updateCircuitOnSuccess()
        : updateCircuitOnFailure(entry.id, prevRt?.consecutiveFailures ?? 0, entry.failureThreshold, now);

      runtimeMap.set(entry.id, {
        ...(prevRt ?? ({} as SourceRuntimeMetrics)),
        id: entry.id,
        name: entry.name,
        shortLabel: entry.shortLabel,
        category: entry.category,
        officialWebsite: entry.officialWebsite,
        listingUrl: entry.listingUrl,
        province: entry.province,
        district: entry.district,
        state: entry.state,
        enabled: entry.enabled,
        scheduleTier: entry.scheduleTier,
        connectorType: entry.connectorType,
        priority: entry.priority,
        languages: entry.languages,
        accessPolicy: entry.accessPolicy,
        knownLimitations: entry.knownLimitations,
        lastAttemptedAt: nowIso,
        lastSucceededAt:
          output.health.status === 'ok' ? nowIso : prevRt?.lastSucceededAt ?? null,
        consecutiveFailures: circuitUpdate.consecutiveFailures,
        circuitState: circuitUpdate.circuitState,
        cooldownUntil: circuitUpdate.cooldownUntil,
        recordsActive: 0,
        recordsTotal: 0,
        recordsPlanned: 0,
        recordsAwarded: 0,
        httpStatus: output.httpStatus,
        failureKind: output.failureKind,
        diagnostic: output.diagnostic ?? output.health.errorMessage,
      });

      sourceHealthList.push({
        ...output.health,
        lastSucceededAt:
          output.health.lastSucceededAt ?? prevRt?.lastSucceededAt ?? null,
      });

      incomingTendersAll.push(...output.tenders);
      for (const p of output.planned) plannedMap.set(p.id, p);
      for (const a of output.awards) awardsMap.set(a.id, a);
    }

    // Track PROMISe cloud status transparently in health list (without stalling)
    const promiseEntry = registry.find((r) => r.id === 'promise-lk');
    if (promiseEntry && !sourceHealthList.some((s) => s.sourceSystem === 'promise-lk')) {
      sourceHealthList.push({
        sourceSystem: 'promise-lk',
        label: promiseEntry.name,
        officialUrl: promiseEntry.officialWebsite,
        status: 'skipped',
        lastAttemptedAt: nowIso,
        lastSucceededAt: runtimeMap.get('promise-lk')?.lastSucceededAt ?? null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: 'Cooldown mode in overseas cloud runner (TCP timeout on 124.43.177.184).',
        notes: 'Use optional local Sri Lanka Android APK, iOS Shortcut, or Desktop app for PROMISe crawling.',
      });
    }

    // Merge incoming tenders into existing map preserving history
    const mergedMap = new Map<string, TenderRecord>(existingMap);
    let totalNew = 0;
    let totalUpdated = 0;
    let totalAmended = 0;
    let aiSummarizedCount = 0;
    const newlyDiscoveredIds: string[] = [];
    const amendedIds: string[] = [];
    const newAmendmentLogEntries: AmendmentsFile['items'] = [];
    const pendingAiEnrichmentIds: string[] = [];

    for (const incoming of incomingTendersAll) {
      const existing = mergedMap.get(incoming.id);
      if (!existing) {
        totalNew++;
        newlyDiscoveredIds.push(incoming.id);
        const cachedAi = aiSummariesCache[incoming.id];
        const ai =
          cachedAi && cachedAi.sourceContentHash === incoming.contentHash
            ? cachedAi
            : buildGroundedSummary(incoming, nowIso);
        if (!cachedAi || cachedAi.sourceContentHash !== incoming.contentHash) {
          aiSummarizedCount++;
          pendingAiEnrichmentIds.push(incoming.id);
          aiSummariesCache[incoming.id] = ai;
        }
        mergedMap.set(incoming.id, {
          ...incoming,
          noticeType: incoming.noticeType ?? detectNoticeType(incoming.title, incoming.description, incoming.procurementMethod),
          firstSeenAt: nowIso,
          lastSeenAt: nowIso,
          lastVerifiedAt: nowIso,
          isNew: true,
          isAmended: false,
          amendments: [],
          ai,
        });
      } else {
        const contentChanged = existing.contentHash !== incoming.contentHash;
        const amendmentsDetected = contentChanged
          ? (await import('./lib/utils.ts')).detectAmendments(existing, incoming, nowIso)
          : [];
        const allAmendments = [...existing.amendments, ...amendmentsDetected];
        if (contentChanged) totalUpdated++;
        if (amendmentsDetected.length > 0) {
          totalAmended++;
          amendedIds.push(incoming.id);
          for (const am of amendmentsDetected) {
            newAmendmentLogEntries.push({
              ...am,
              tenderId: incoming.id,
              tenderTitle: incoming.title,
              procuringEntity: incoming.procuringEntity,
              referenceNumber: incoming.referenceNumber,
            });
          }
        }
        const mergedClosingAt = incoming.closingAt ?? existing.closingAt;
        const mergedPublishedAt = incoming.publishedAt ?? existing.publishedAt;
        const mergedStatus = computeTenderStatus(
          mergedClosingAt,
          `${incoming.status} ${incoming.procurementMethod ?? ''} ${incoming.title}`,
          now,
          mergedPublishedAt,
        );
        const cachedAi = aiSummariesCache[incoming.id] ?? existing.ai;
        const needsAiRefresh = !cachedAi || cachedAi.sourceContentHash !== incoming.contentHash;
        const ai = needsAiRefresh ? buildGroundedSummary(incoming, nowIso) : cachedAi;
        if (needsAiRefresh) {
          aiSummarizedCount++;
          pendingAiEnrichmentIds.push(incoming.id);
          aiSummariesCache[incoming.id] = ai;
        }
        const firstSeenMs = Date.parse(existing.firstSeenAt);
        const isRecent = !Number.isNaN(firstSeenMs) && now.getTime() - firstSeenMs <= 48 * 60 * 60 * 1000;

        mergedMap.set(incoming.id, {
          ...existing,
          ...incoming,
          closingAt: mergedClosingAt,
          publishedAt: mergedPublishedAt,
          status: mergedStatus,
          noticeType: incoming.noticeType ?? existing.noticeType ?? detectNoticeType(incoming.title, incoming.description, incoming.procurementMethod),
          firstSeenAt: existing.firstSeenAt,
          lastSeenAt: nowIso,
          lastVerifiedAt: nowIso,
          isNew: isRecent,
          isAmended: allAmendments.length > 0,
          amendments: allAmendments.slice(-25),
          ai,
        });
      }
    }

    // Refresh time-sensitive statuses, rich geography, detail-page/PDF closing dates, and critical dates
    const registryById = new Map(registry.map((r) => [r.id, r]));
    const docCache = loadDocumentCache(ROOT_DIR);
    let docCacheDirty = false;
    let freshDetailFetches = 0;
    let freshPdfFetches = 0;
    const maxFreshDetailPages = 25;
    const maxFreshPdfs = skipPdf ? 0 : 25;

    // Prioritize submission-bearing records missing closingAt (newest first) for bounded enrichment budgets
    const orderedRecords = Array.from(mergedMap.values()).sort((a, b) => {
      const aNeed = isSubmissionBearing(a) && !a.closingAt ? 0 : 1;
      const bNeed = isSubmissionBearing(b) && !b.closingAt ? 0 : 1;
      if (aNeed !== bNeed) return aNeed - bNeed;
      const aTime = Date.parse(a.publishedAt || a.firstSeenAt) || 0;
      const bTime = Date.parse(b.publishedAt || b.firstSeenAt) || 0;
      return bTime - aTime;
    });

    const refreshedAll = await runWithConcurrency(orderedRecords, 4, async (record): Promise<TenderRecord> => {
      const regEntry = registryById.get(record.sourceSystem);
      const cleanedTitle = decodeHtmlEntities(record.title).replace(/\s+/g, ' ').trim();
      const cleanedDescription = decodeHtmlEntities(record.description)
        .replace(/\[\/?[a-z_]+(?:\s+[^\]]*)?\]/gi, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim();

      let enrichedRecord: TenderRecord = {
        ...record,
        title: cleanedTitle,
        description: cleanedDescription,
        noticeType:
          record.noticeType ??
          detectNoticeType(cleanedTitle, cleanedDescription, record.procurementMethod),
      };

      const subBearing = isSubmissionBearing(enrichedRecord);

      // Re-run multilingual dateExtractor on existing title+description if closingAt is still missing
      if (!enrichedRecord.closingAt) {
        const inlineDates = extractStructuredDates({
          text: `${enrichedRecord.title}\n${enrichedRecord.description}`,
          sourceUrl: enrichedRecord.sourceUrl,
          method: 'html-text',
          verifiedAt: nowIso,
          existingOpeningAt: enrichedRecord.openingAt,
          existingPublishedAt: enrichedRecord.publishedAt,
        });
        if (inlineDates.closingAt) {
          enrichedRecord = {
            ...enrichedRecord,
            closingAt: inlineDates.closingAt,
            closingTimeExplicit: inlineDates.closingTimeExplicit,
            closingDateEvidence: inlineDates.closingDateEvidence,
            openingAt: enrichedRecord.openingAt || inlineDates.openingAt,
            dateConflicts:
              inlineDates.dateConflicts.length > 0
                ? inlineDates.dateConflicts
                : enrichedRecord.dateConflicts,
          };
        }
      }

      // Stage A: Bounded detail-page HTML enrichment for submission-bearing records missing closingAt
      const isDistinctDetailPage =
        Boolean(enrichedRecord.sourceUrl) &&
        enrichedRecord.sourceUrl.startsWith('https://') &&
        !/\.(?:pdf|docx?|xlsx?|zip)(\?|$)/i.test(enrichedRecord.sourceUrl) &&
        enrichedRecord.sourceUrl !== regEntry?.listingUrl &&
        enrichedRecord.sourceUrl !== regEntry?.officialWebsite;

      if (
        subBearing &&
        !enrichedRecord.closingAt &&
        isDistinctDetailPage &&
        Date.now() - startedMs < budgetMs - 45000
      ) {
        const detailCacheKey = `detail:${enrichedRecord.sourceUrl}`;
        let cachedDetail = getCachedDocument(docCache, detailCacheKey, nowIso);
        if (!cachedDetail && freshDetailFetches < maxFreshDetailPages) {
          freshDetailFetches++;
          try {
            const detailRes = await safeFetch(enrichedRecord.sourceUrl, {
              timeoutMs: 12000,
              maxRetries: 1,
              crawlDelayMs: 650,
              maxBytes: 1500 * 1024,
              allowedHosts,
            });
            if (detailRes.ok && detailRes.bodyText.length >= 120) {
              const parsedDetail = extractDetailPageInfo(detailRes.bodyText, enrichedRecord.sourceUrl);
              const serializedLinks =
                parsedDetail.pdfLinks.length > 0
                  ? `PDF_LINKS:${JSON.stringify(parsedDetail.pdfLinks)}\n`
                  : '';
              setCachedDocument(docCache, detailCacheKey, {
                url: enrichedRecord.sourceUrl,
                sha256: '',
                text: `${serializedLinks}${parsedDetail.text}`.slice(0, 8000),
                method: 'html-structured',
                languages: detectLanguages(parsedDetail.text),
                confidence: parsedDetail.text.length >= 180 ? 'high' : 'medium',
                ocrUsed: false,
                pageCount: 1,
                extractedAt: nowIso,
              });
              docCacheDirty = true;
              cachedDetail = docCache.entries[detailCacheKey];
            } else {
              setCachedDocument(docCache, detailCacheKey, {
                url: enrichedRecord.sourceUrl,
                sha256: '',
                text: '',
                method: 'html-structured',
                languages: ['English'],
                confidence: 'low',
                ocrUsed: false,
                pageCount: 0,
                extractedAt: nowIso,
                failed: true,
                errorMessage: detailRes.errorMessage || `HTTP ${detailRes.status}`,
              });
              docCacheDirty = true;
            }
          } catch (err) {
            setCachedDocument(docCache, detailCacheKey, {
              url: enrichedRecord.sourceUrl,
              sha256: '',
              text: '',
              method: 'html-structured',
              languages: ['English'],
              confidence: 'low',
              ocrUsed: false,
              pageCount: 0,
              extractedAt: nowIso,
              failed: true,
              errorMessage: err instanceof Error ? err.message : String(err),
            });
            docCacheDirty = true;
          }
        }

        if (cachedDetail && !cachedDetail.failed && cachedDetail.text.length >= 60) {
          let detailText = cachedDetail.text;
          let discoveredPdfs: { url: string; title: string }[] = [];
          if (detailText.startsWith('PDF_LINKS:')) {
            const nl = detailText.indexOf('\n');
            if (nl > 10) {
              try {
                discoveredPdfs = JSON.parse(detailText.slice(10, nl)) as { url: string; title: string }[];
              } catch {
                discoveredPdfs = [];
              }
              detailText = detailText.slice(nl + 1);
            }
          }

          // Attach any newly discovered PDFs from the detail page
          if (discoveredPdfs.length > 0) {
            const existingAttUrls = new Set(enrichedRecord.attachments.map((a) => a.url));
            const newAtts: TenderAttachment[] = [];
            for (const p of discoveredPdfs) {
              if (existingAttUrls.has(p.url)) continue;
              existingAttUrls.add(p.url);
              newAtts.push({
                id: `${enrichedRecord.id}-detail-pdf-${newAtts.length}`,
                title: p.title,
                url: p.url,
                mimeType: /\.pdf(\?|$|#)/i.test(p.url) ? 'application/pdf' : null,
                language: detectLanguages(p.title).join(', '),
                extractedExcerpt: null,
              });
            }
            if (newAtts.length > 0) {
              enrichedRecord = {
                ...enrichedRecord,
                attachments: [...enrichedRecord.attachments, ...newAtts],
              };
            }
          }

          const detailFacts = extractFactsFromNoticeText(`${enrichedRecord.title}\n${detailText}`, {
            sourceUrl: enrichedRecord.sourceUrl,
            method: 'detail-page',
            verifiedAt: nowIso,
          });
          enrichedRecord = {
            ...enrichedRecord,
            closingAt: enrichedRecord.closingAt || detailFacts.closingAt,
            closingTimeExplicit: enrichedRecord.closingAt
              ? enrichedRecord.closingTimeExplicit
              : detailFacts.closingTimeExplicit,
            closingDateEvidence:
              enrichedRecord.closingDateEvidence || detailFacts.closingDateEvidence,
            dateConflicts:
              detailFacts.dateConflicts.length > 0
                ? detailFacts.dateConflicts
                : enrichedRecord.dateConflicts,
            openingAt: enrichedRecord.openingAt || detailFacts.openingAt,
            referenceNumber: enrichedRecord.referenceNumber || detailFacts.referenceNumber,
            bidSecurity: enrichedRecord.bidSecurity || detailFacts.bidSecurity,
            documentFee: enrichedRecord.documentFee || detailFacts.documentFee,
            fundingSource: enrichedRecord.fundingSource || detailFacts.fundingSource,
            submissionRequirements:
              enrichedRecord.submissionRequirements || detailFacts.submissionRequirements,
            eligibilityCriteria:
              enrichedRecord.eligibilityCriteria.length > 0
                ? enrichedRecord.eligibilityCriteria
                : detailFacts.eligibilityCriteria,
            requiredDocuments:
              enrichedRecord.requiredDocuments.length > 0
                ? enrichedRecord.requiredDocuments
                : detailFacts.requiredDocuments,
            description:
              enrichedRecord.description.length < 240 && detailText.length > enrichedRecord.description.length
                ? detailText.slice(0, 2200)
                : enrichedRecord.description,
          };
        }
      }

      // Stage B: Bounded PDF fact & closing-date enrichment (cached by URL)
      if (!enrichedRecord.closingAt && enrichedRecord.attachments.length > 0 && Date.now() - startedMs < budgetMs - 30000) {
        const pdfAtt = enrichedRecord.attachments.find(
          (a) => a.url.startsWith('https://') && (/\.pdf(\?|$|#)/i.test(a.url) || a.mimeType === 'application/pdf'),
        );
        if (pdfAtt) {
          let cached = getCachedDocument(docCache, pdfAtt.url, nowIso);
          if (!cached && freshPdfFetches < maxFreshPdfs) {
            freshPdfFetches++;
            try {
              const extracted = await fetchAndExtractDocument(pdfAtt.url, {
                allowedHosts,
                maxBytes: 4 * 1024 * 1024,
                maxPages: 4,
                enableOcr: !skipOcr && adapterCtx.maxOcrDocsRemaining.count > 0,
                crawlDelayMs: 700,
              });
              if (extracted && extracted.text.length >= 60) {
                if (extracted.ocrUsed && adapterCtx.maxOcrDocsRemaining.count > 0) {
                  adapterCtx.maxOcrDocsRemaining.count--;
                }
                setCachedDocument(docCache, pdfAtt.url, {
                  url: pdfAtt.url,
                  sha256: extracted.sha256,
                  text: extracted.text,
                  method: extracted.method,
                  languages: extracted.languages,
                  confidence: extracted.confidence,
                  ocrUsed: extracted.ocrUsed,
                  pageCount: extracted.pageCount,
                  extractedAt: nowIso,
                });
                docCacheDirty = true;
                cached = docCache.entries[pdfAtt.url];
              } else {
                setCachedDocument(docCache, pdfAtt.url, {
                  url: pdfAtt.url,
                  sha256: extracted?.sha256 ?? '',
                  text: '',
                  method: extracted?.method ?? 'pdf-text',
                  languages: extracted?.languages ?? ['English'],
                  confidence: 'low',
                  ocrUsed: false,
                  pageCount: 0,
                  extractedAt: nowIso,
                  failed: true,
                  errorMessage: 'Empty or non-PDF response',
                });
                docCacheDirty = true;
              }
            } catch (err) {
              setCachedDocument(docCache, pdfAtt.url, {
                url: pdfAtt.url,
                sha256: '',
                text: '',
                method: 'pdf-text',
                languages: ['English'],
                confidence: 'low',
                ocrUsed: false,
                pageCount: 0,
                extractedAt: nowIso,
                failed: true,
                errorMessage: err instanceof Error ? err.message : String(err),
              });
              docCacheDirty = true;
            }
          }

          if (cached && !cached.failed && cached.text.length >= 60) {
            const pdfMethod = cached.ocrUsed ? 'pdf-ocr' : 'pdf-text';
            const pdfFacts = extractFactsFromNoticeText(`${enrichedRecord.title}\n${cached.text}`, {
              sourceUrl: pdfAtt.url,
              method: pdfMethod,
              documentId: pdfAtt.id,
              verifiedAt: cached.extractedAt || nowIso,
            });
            enrichedRecord = {
              ...enrichedRecord,
              closingAt: enrichedRecord.closingAt || pdfFacts.closingAt,
              closingTimeExplicit: enrichedRecord.closingAt
                ? enrichedRecord.closingTimeExplicit
                : pdfFacts.closingTimeExplicit,
              closingDateEvidence:
                enrichedRecord.closingDateEvidence || pdfFacts.closingDateEvidence,
              dateConflicts:
                pdfFacts.dateConflicts.length > 0
                  ? pdfFacts.dateConflicts
                  : enrichedRecord.dateConflicts,
              openingAt: enrichedRecord.openingAt || pdfFacts.openingAt,
              referenceNumber: enrichedRecord.referenceNumber || pdfFacts.referenceNumber,
              bidSecurity: enrichedRecord.bidSecurity || pdfFacts.bidSecurity,
              documentFee: enrichedRecord.documentFee || pdfFacts.documentFee,
              fundingSource: enrichedRecord.fundingSource || pdfFacts.fundingSource,
              submissionRequirements: enrichedRecord.submissionRequirements || pdfFacts.submissionRequirements,
              eligibilityCriteria:
                enrichedRecord.eligibilityCriteria.length > 0
                  ? enrichedRecord.eligibilityCriteria
                  : pdfFacts.eligibilityCriteria,
              requiredDocuments:
                enrichedRecord.requiredDocuments.length > 0
                  ? enrichedRecord.requiredDocuments
                  : pdfFacts.requiredDocuments,
              description:
                enrichedRecord.description.length < 220
                  ? `${enrichedRecord.description}\n\n[Extracted from official PDF]: ${cached.text.slice(0, 1400)}`
                  : enrichedRecord.description,
              ocrUsed: enrichedRecord.ocrUsed || cached.ocrUsed,
              attachments: enrichedRecord.attachments.map((a) =>
                a.url === pdfAtt.url
                  ? { ...a, extractedExcerpt: cached!.text.slice(0, 500), ocrUsed: cached!.ocrUsed, extractionMethod: cached!.method }
                  : a,
              ),
            };
          }
        }
      }

      // Stage C: Backfill honest closingDateEvidence & closingTimeExplicit for records that already had closingAt
      if (enrichedRecord.closingAt && !enrichedRecord.closingDateEvidence) {
        const hasExplicit =
          /T\d{2}:\d{2}/.test(enrichedRecord.closingAt) &&
          !/T00:00:00(?:\.000)?Z$/.test(enrichedRecord.closingAt);
        const inferredMethod =
          enrichedRecord.extractionMethod === 'api-json'
            ? 'api-field'
            : enrichedRecord.extractionMethod === 'pdf-text'
              ? 'pdf-text'
              : enrichedRecord.extractionMethod === 'ocr-tesseract'
                ? 'pdf-ocr'
                : 'html-table';
        const fallbackEvidence: DateEvidence = {
          rawText: enrichedRecord.closingAt,
          sourceUrl: enrichedRecord.sourceUrl,
          documentId: null,
          pageNumber: null,
          method: inferredMethod,
          confidence: inferredMethod === 'api-field' || inferredMethod === 'html-table' ? 'high' : 'medium',
          hasExplicitTime: hasExplicit,
          verifiedAt: nowIso,
        };
        enrichedRecord = {
          ...enrichedRecord,
          closingDateEvidence: fallbackEvidence,
          closingTimeExplicit: enrichedRecord.closingTimeExplicit ?? hasExplicit,
        };
      } else if (enrichedRecord.closingAt && enrichedRecord.closingTimeExplicit === undefined) {
        enrichedRecord = {
          ...enrichedRecord,
          closingTimeExplicit: Boolean(enrichedRecord.closingDateEvidence?.hasExplicitTime),
        };
      } else if (!enrichedRecord.closingAt) {
        enrichedRecord = {
          ...enrichedRecord,
          closingTimeExplicit: false,
          closingDateEvidence: null,
        };
      }

      const geo = extractRichGeography({
        title: enrichedRecord.title,
        description: enrichedRecord.description,
        procuringEntity: enrichedRecord.procuringEntity,
        sourceProvince: regEntry?.province ?? enrichedRecord.province ?? null,
        sourceDistrict: regEntry?.district ?? null,
      });

      const structuredAll = extractStructuredDates({
        text: `${enrichedRecord.title}\n${enrichedRecord.description}`,
        sourceUrl: enrichedRecord.sourceUrl,
        method: enrichedRecord.closingDateEvidence?.method ?? 'html-text',
        verifiedAt: nowIso,
        existingClosingAt: enrichedRecord.closingAt,
        existingOpeningAt: enrichedRecord.openingAt,
        existingPublishedAt: enrichedRecord.publishedAt,
      });
      const criticalDates = structuredAll.criticalDates;
      const mergedDateConflicts: DateConflict[] =
        enrichedRecord.dateConflicts && enrichedRecord.dateConflicts.length > 0
          ? enrichedRecord.dateConflicts
          : structuredAll.dateConflicts;

      const refreshedStatus =
        enrichedRecord.status === 'awarded' || enrichedRecord.status === 'cancelled'
          ? enrichedRecord.status
          : computeTenderStatus(
              enrichedRecord.closingAt,
              `${enrichedRecord.procurementMethod ?? ''} ${enrichedRecord.title} ${enrichedRecord.description.slice(0, 180)}`,
              now,
              enrichedRecord.publishedAt,
            );
      const firstSeenMs = Date.parse(enrichedRecord.firstSeenAt);
      const isNew = !Number.isNaN(firstSeenMs) && now.getTime() - firstSeenMs <= 48 * 60 * 60 * 1000;

      return {
        ...enrichedRecord,
        status: refreshedStatus,
        isNew,
        province: geo.province,
        district: geo.district,
        districts: geo.districts,
        locationScope: geo.locationScope,
        geoConfidence: geo.geoConfidence,
        geoEvidence: geo.geoEvidence,
        projectLocation: geo.projectLocation,
        deliveryLocation: geo.deliveryLocation,
        submissionLocation: geo.submissionLocation,
        siteVisitLocation: geo.siteVisitLocation,
        officeLocation: geo.officeLocation,
        location: geo.projectLocation || (geo.district ? `${geo.district}, Sri Lanka` : geo.province === 'National / All Island' ? 'All Island, Sri Lanka' : 'Sri Lanka'),
        criticalDates,
        hasMandatorySiteVisit: criticalDates.hasMandatorySiteVisit,
        dateConflicts: mergedDateConflicts.length > 0 ? mergedDateConflicts : undefined,
        noticeType: enrichedRecord.noticeType ?? detectNoticeType(enrichedRecord.title, enrichedRecord.description, enrichedRecord.procurementMethod),
        ai: enrichedRecord.ai ?? buildGroundedSummary(enrichedRecord, nowIso),
      };
    });

    if (docCacheDirty && !dryRun) {
      saveDocumentCache(docCache, ROOT_DIR);
    }

    // Cross-source & multilingual deduplication
    const dedupResult = deduplicateAcrossSources(refreshedAll, nowIso);
    const allTenders = dedupResult.deduplicated.map((t) => ({
      ...t,
      extractionReviewFlags: computeExtractionReviewFlags(t),
    }));

    // Optional delta-only Cloud Gemini enrichment
    if (!dryRun && pendingAiEnrichmentIds.length > 0 && process.env.GEMINI_API_KEY) {
      const cloudAi = await maybeEnrichWithCloudGemini(
        allTenders,
        pendingAiEnrichmentIds,
        aiSummariesCache,
        nowIso,
      );
      if (cloudAi.enrichedCount > 0) {
        aiSummarizedCount += cloudAi.enrichedCount;
        console.log(`[Tender LK v1.5] Cloud Gemini enriched ${cloudAi.enrichedCount} new/changed tender(s).`);
      }
    }

    allTenders.sort((a, b) => {
      const aTime = Date.parse(a.publishedAt || a.firstSeenAt) || 0;
      const bTime = Date.parse(b.publishedAt || b.firstSeenAt) || 0;
      return bTime - aTime;
    });

    // Partition active/recent (<=120 days or open/closing-soon/unknown) vs archived closed older notices
    const archiveCutoffMs = now.getTime() - 120 * 24 * 60 * 60 * 1000;
    const primaryTenders: TenderRecord[] = [];
    const archiveBuckets = new Map<string, TenderRecord[]>();

    for (const t of allTenders) {
      const isHistoricalClosed =
        t.status === 'closed' &&
        (Date.parse(t.closingAt || t.publishedAt || t.firstSeenAt) || 0) < archiveCutoffMs;
      if (isHistoricalClosed) {
        const yearMatch = (t.closingAt || t.publishedAt || '').slice(0, 4);
        const bucketKey = /^202\d$/.test(yearMatch) ? yearMatch : 'legacy';
        const list = archiveBuckets.get(bucketKey) ?? [];
        list.push(t);
        archiveBuckets.set(bucketKey, list);
      } else {
        primaryTenders.push(t);
      }
    }

    const allPlanned = Array.from(plannedMap.values()).sort((a, b) =>
      (b.fiscalYear || '').localeCompare(a.fiscalYear || '') ||
      (Date.parse(b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.publishedAt || a.firstSeenAt) || 0),
    );
    const allAwards = Array.from(awardsMap.values()).sort(
      (a, b) => (Date.parse(b.awardDate || b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.awardDate || a.publishedAt || a.firstSeenAt) || 0),
    );

    const coverageSnapshot = buildCoverageSnapshot({
      registry,
      runtimeMap,
      allTenders,
      allPlanned,
      allAwards,
      nowIso,
    });

    // Aggregate metrics
    const categories: Record<string, number> = {};
    let activeCount = 0;
    let closingSoonCount = 0;
    let newRecentCount = 0;
    let amendedCount = 0;
    let awardedCount = 0;
    let closedCount = 0;
    let supplierRegCount = 0;

    for (const t of primaryTenders) {
      categories[t.category] = (categories[t.category] ?? 0) + 1;
      if (t.status === 'active' || t.status === 'closing-soon') activeCount++;
      if (t.status === 'closing-soon') closingSoonCount++;
      if (t.isNew) newRecentCount++;
      if (t.isAmended) amendedCount++;
      if (t.status === 'awarded') awardedCount++;
      if (t.status === 'closed') closedCount++;
      if (t.noticeType === 'supplier-registration') supplierRegCount++;
    }

    const searchIndex: SearchIndexItem[] = allTenders.map((t) => ({
      id: t.id,
      t: t.title.slice(0, 140),
      e: t.procuringEntity.slice(0, 90),
      c: t.category,
      p: t.province ?? null,
      d: t.district ?? null,
      s: t.status,
      nt: t.noticeType ?? 'tender-ifb',
      src: t.sourceSystem,
      ref: t.referenceNumber,
      cl: t.closingAt,
      pub: t.publishedAt,
      docs: t.attachments.length,
    }));

    const okSources = sourceHealthList.filter((s) => s.status === 'ok' || s.status === 'degraded');
    const runStatus: SyncRunEntry['status'] =
      okSources.length === selectedEntries.length && selectedEntries.length > 0
        ? 'success'
        : okSources.length > 0
          ? 'partial'
          : 'failed';

    const durationMs = Date.now() - startedMs;
    const activeConnectorCount = registry.filter((r) => r.state === 'active' && r.enabled).length;

    const runEntry: SyncRunEntry = {
      runId: `sync-${now.getTime()}`,
      startedAt: nowIso,
      completedAt: new Date().toISOString(),
      trigger,
      status: runStatus,
      totalTenders: primaryTenders.length,
      newTenders: totalNew,
      updatedTenders: totalUpdated,
      amendedTenders: totalAmended,
      aiSummarizedCount,
      durationMs,
      sourceSummaries: sourceHealthList.map((s) => ({
        sourceSystem: s.sourceSystem,
        status: s.status,
        fetchedCount: s.fetchedCount,
        errorMessage: s.errorMessage,
      })),
    };

    // Compute v1.6 verified closing-date completeness & review-queue metrics
    const submissionBearingPrimary = primaryTenders.filter(isSubmissionBearing);
    const submissionBearingWithClosingAt = submissionBearingPrimary.filter((t) => Boolean(t.closingAt)).length;
    const submissionClosingRate =
      submissionBearingPrimary.length > 0
        ? Number((submissionBearingWithClosingAt / submissionBearingPrimary.length).toFixed(4))
        : 0;
    const dateConflictsCount = primaryTenders.filter((t) => (t.dateConflicts?.length ?? 0) > 0).length;
    const reviewQueueCount = primaryTenders.filter((t) =>
      (t.extractionReviewFlags ?? []).some(
        (f) =>
          f === 'missing-closing-date' ||
          f === 'date-conflict' ||
          f === 'low-confidence-ocr' ||
          f === 'generic-title' ||
          f === 'unverified-closing-date',
      ),
    ).length;

    const nextSyncStatus: SyncStatus = {
      schemaVersion: '1.6.0',
      timezone: 'Asia/Colombo',
      lastAttemptedAt: nowIso,
      lastSuccessfulAt:
        runStatus !== 'failed' ? nowIso : previousSync?.lastSuccessfulAt ?? null,
      nextScheduledColombo: getNextScheduledColomboIso(now),
      scheduleSlotsColombo: ['08:00', '12:00', '18:00'],
      totals: {
        all: primaryTenders.length,
        active: activeCount,
        closingSoon: closingSoonCount,
        newRecent: newRecentCount,
        amended: amendedCount,
        awarded: awardedCount,
        closed: closedCount,
        planned: allPlanned.length,
        awards: allAwards.length,
        supplierRegistrations: supplierRegCount,
        archived: allTenders.length - primaryTenders.length,
      },
      registrySourceCount: registry.length,
      activeConnectorCount,
      provincesWithLiveData: coverageSnapshot.provincesWithLiveData,
      districtsWithLiveData: coverageSnapshot.districtsWithLiveData,
      deadlineMetrics: {
        submissionBearingTotal: submissionBearingPrimary.length,
        submissionBearingWithClosingAt,
        submissionClosingRate,
        dateConflictsCount,
        reviewQueueCount,
      },
      categories,
      sources: sourceHealthList,
      recentRuns: [runEntry, ...(previousSync?.recentRuns ?? [])].slice(0, 30),
    };

    const { dateStr } = getColomboParts(now);
    const { slot: digestSlot, slotLabel } = getCurrentColomboSlot(now);
    const digestId = `${dateStr}-${digestSlot}`;
    const digestEntry: DigestEntry = {
      id: digestId,
      slot: digestSlot,
      slotLabel,
      dateColombo: dateStr,
      generatedAt: nowIso,
      summary: `Aggregated ${primaryTenders.length} recent/active notices across ${coverageSnapshot.provincesWithLiveData}/9 provinces & ${activeConnectorCount} active connectors (${activeCount} open, ${closingSoonCount} closing ≤7d, ${allPlanned.length} Radar plans, ${allAwards.length} contract awards, ${totalNew} newly discovered).`,
      newTenderIds: (newlyDiscoveredIds.length > 0 ? newlyDiscoveredIds : primaryTenders.filter((t) => t.isNew).map((t) => t.id)).slice(0, 20),
      closingSoonIds: primaryTenders.filter((t) => t.status === 'closing-soon').slice(0, 15).map((t) => t.id),
      amendedTenderIds: (amendedIds.length > 0 ? amendedIds : primaryTenders.filter((t) => t.isAmended).map((t) => t.id)).slice(0, 20),
      stats: {
        totalActive: activeCount,
        newCount: totalNew || newRecentCount,
        closingSoonCount,
        amendedCount,
      },
    };

    const nextDigests = [digestEntry, ...previousDigests.filter((d) => d.id !== digestId)].slice(0, 21);
    const nextAmendments: AmendmentsFile = {
      updatedAt: nowIso,
      items: [...newAmendmentLogEntries, ...previousAmendments.items].slice(0, 200),
    };

    const nextDataset: TendersDataset = {
      schemaVersion: '1.6.0',
      generatedAt: nowIso,
      sourceNotice:
        'Aggregated nationwide from verified public Sri Lankan government, provincial, university, SOE, and multilateral procurement sources. Official source notices remain authoritative.',
      count: primaryTenders.length,
      tenders: primaryTenders,
    };

    const nextPlanned: PlannedDataset = {
      schemaVersion: '1.5.0',
      generatedAt: nowIso,
      sourceNotice:
        'Official upcoming/planned procurements (ePMS Master Procurement Plans & World Bank GPNs). Kept strictly separate from live tender invitations.',
      count: allPlanned.length,
      items: allPlanned,
    };

    const nextAwards: AwardsDataset = {
      schemaVersion: '1.5.0',
      generatedAt: nowIso,
      coverageNotice:
        'Publicly disclosed contract awards from active verified sources only. This is NOT an exhaustive registry of all Sri Lankan public contracts.',
      count: allAwards.length,
      items: allAwards,
    };

    if (!dryRun) {
      if (runStatus === 'failed' && previousDataset.tenders.length > 0) {
        fs.writeFileSync(SYNC_STATUS_PATH, JSON.stringify(nextSyncStatus, null, 2) + '\n');
        fs.writeFileSync(COVERAGE_PATH, JSON.stringify(coverageSnapshot, null, 2) + '\n');
        console.warn('[Tender LK v1.5] All active sources failed; preserved previous datasets untouched.');
      } else {
        fs.writeFileSync(TENDERS_PATH, JSON.stringify(nextDataset, null, 2) + '\n');
        for (const [bucket, items] of archiveBuckets.entries()) {
          const archDs: TendersDataset = {
            schemaVersion: '1.5.0',
            generatedAt: nowIso,
            sourceNotice: `Archived historical Sri Lankan procurement notices (${bucket}).`,
            count: items.length,
            tenders: items,
          };
          fs.writeFileSync(path.join(DATA_DIR, `archive-${bucket}.json`), JSON.stringify(archDs, null, 2) + '\n');
        }
        fs.writeFileSync(PLANNED_PATH, JSON.stringify(nextPlanned, null, 2) + '\n');
        fs.writeFileSync(AWARDS_PATH, JSON.stringify(nextAwards, null, 2) + '\n');
        fs.writeFileSync(COVERAGE_PATH, JSON.stringify(coverageSnapshot, null, 2) + '\n');
        fs.writeFileSync(SEARCH_INDEX_PATH, JSON.stringify(searchIndex) + '\n');
        fs.writeFileSync(HTTP_CACHE_PATH, JSON.stringify(httpCache, null, 2) + '\n');
        fs.writeFileSync(SYNC_STATUS_PATH, JSON.stringify(nextSyncStatus, null, 2) + '\n');
        fs.writeFileSync(DIGESTS_PATH, JSON.stringify(nextDigests, null, 2) + '\n');
        fs.writeFileSync(AMENDMENTS_PATH, JSON.stringify(nextAmendments, null, 2) + '\n');
        fs.writeFileSync(AI_SUMMARIES_PATH, JSON.stringify(aiSummariesCache, null, 2) + '\n');
      }
    }

    console.log(
      JSON.stringify(
        {
          status: runStatus,
          durationMs,
          registrySources: registry.length,
          activeConnectors: activeConnectorCount,
          primaryTenders: primaryTenders.length,
          archivedTenders: allTenders.length - primaryTenders.length,
          plannedItems: allPlanned.length,
          awardItems: allAwards.length,
          provincesWithLiveData: coverageSnapshot.provincesWithLiveData,
          districtsWithLiveData: coverageSnapshot.districtsWithLiveData,
          dedup: dedupResult.stats,
          sourceResults: sourceHealthList.map((s) => ({
            id: s.sourceSystem,
            status: s.status,
            fetched: s.fetchedCount,
            err: s.errorMessage,
          })),
        },
        null,
        2,
      ),
    );
  } finally {
    releaseLock();
  }
}

main().catch((err) => {
  console.error('[Tender LK v1.4] Fatal ingestion error:', err);
  process.exit(1);
});
