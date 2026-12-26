import fs from 'node:fs';
import path from 'node:path';
import type {
  AmendmentsFile,
  DigestEntry,
  SourceHealth,
  SyncRunEntry,
  SyncStatus,
  TenderAiInsight,
  TenderRecord,
  TendersDataset,
} from '../src/types/tender.ts';
import { fetchPromiseTenders } from './connectors/promise.ts';
import { fetchTreasuryTenders } from './connectors/treasury.ts';
import { fetchWorldBankSriLankaTenders } from './connectors/worldbank-lk.ts';
import { buildGroundedSummary } from './lib/summarizer.ts';
import { maybeEnrichWithCloudGemini } from './lib/geminiCloudSummarizer.ts';
import {
  computeTenderStatus,
  detectAmendments,
  getColomboParts,
  getCurrentColomboSlot,
  getNextScheduledColomboIso,
} from './lib/utils.ts';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');
const LOCK_FILE = path.join(ROOT_DIR, '.ingest-lock');

const TENDERS_PATH = path.join(DATA_DIR, 'tenders.json');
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
  if (val === 'scheduled-morning' || val === 'scheduled-midday' || val === 'scheduled-evening' || val === 'manual') {
    return val;
  }
  return 'manual';
}

async function main(): Promise<void> {
  const startedMs = Date.now();
  const now = new Date();
  const nowIso = now.toISOString();
  const dryRun = process.argv.includes('--dry-run');
  const skipPdf = process.argv.includes('--skip-pdf');
  const trigger = parseTriggerArg();

  fs.mkdirSync(DATA_DIR, { recursive: true });
  acquireLock();

  try {
    console.log(`[Tender LK] Starting procurement ingestion (${trigger}, dryRun=${dryRun}) at ${nowIso}`);

    const previousDataset = readJsonSafe<TendersDataset>(TENDERS_PATH, {
      schemaVersion: '1.0.0',
      generatedAt: nowIso,
      sourceNotice: 'Public Sri Lankan Government Procurement Records',
      count: 0,
      tenders: [],
    });
    const previousSync = readJsonSafe<SyncStatus | null>(SYNC_STATUS_PATH, null);
    const previousDigests = readJsonSafe<DigestEntry[]>(DIGESTS_PATH, []);
    const previousAmendments = readJsonSafe<AmendmentsFile>(AMENDMENTS_PATH, {
      updatedAt: nowIso,
      items: [],
    });
    const aiSummariesCache = readJsonSafe<Record<string, TenderAiInsight>>(AI_SUMMARIES_PATH, {});

    const existingMap = new Map<string, TenderRecord>();
    const cachedAttachmentExcerpts = new Map<string, string | null>();
    for (const t of previousDataset.tenders) {
      if (t.isFixture) continue;
      existingMap.set(t.id, t);
      for (const att of t.attachments) {
        if (att.extractedExcerpt !== null) {
          cachedAttachmentExcerpts.set(att.url, att.extractedExcerpt);
        }
      }
    }

    // Run official connectors independently so partial failures never corrupt existing records
    const [promiseResult, treasuryResult, wbResult] = await Promise.all([
      fetchPromiseTenders(nowIso),
      fetchTreasuryTenders(nowIso, {
        maxPages: 5,
        maxPdfParses: skipPdf ? 0 : 18,
        cachedAttachments: cachedAttachmentExcerpts,
      }),
      fetchWorldBankSriLankaTenders(nowIso, { rows: 80 }),
    ]);

    const connectorResults = [promiseResult, treasuryResult, wbResult];
    const sourceHealthList: SourceHealth[] = [];
    const mergedMap = new Map<string, TenderRecord>(existingMap);

    let totalNew = 0;
    let totalUpdated = 0;
    let totalAmended = 0;
    let aiSummarizedCount = 0;
    const newlyDiscoveredIds: string[] = [];
    const amendedIds: string[] = [];
    const newAmendmentLogEntries: AmendmentsFile['items'] = [];
    const pendingAiEnrichmentIds: string[] = [];

    for (const res of connectorResults) {
      const prevSourceHealth = previousSync?.sources.find(
        (s) => s.sourceSystem === res.health.sourceSystem,
      );
      let sourceNew = 0;
      let sourceUpdated = 0;

      for (const incoming of res.records) {
        const existing = mergedMap.get(incoming.id);
        if (!existing) {
          // Brand new tender discovered
          sourceNew++;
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
            firstSeenAt: nowIso,
            lastSeenAt: nowIso,
            lastVerifiedAt: nowIso,
            isNew: true,
            isAmended: false,
            amendments: [],
            ai,
          });
        } else {
          // Existing tender: preserve firstSeenAt, detect amendments, avoid marking cancelled on missing fields
          const amendmentsDetected = detectAmendments(existing, incoming, nowIso);
          const allAmendments = [...existing.amendments, ...amendmentsDetected];
          const contentChanged = existing.contentHash !== incoming.contentHash;

          if (contentChanged) {
            sourceUpdated++;
            totalUpdated++;
          }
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

          // Preserve richer existing PDF excerpts / closing dates if incoming omitted them transiently
          const mergedClosingAt = incoming.closingAt ?? existing.closingAt;
          const mergedStatus = computeTenderStatus(
            mergedClosingAt,
            `${incoming.status} ${incoming.procurementMethod ?? ''} ${incoming.title}`,
            now,
          );

          const cachedAi = aiSummariesCache[incoming.id] ?? existing.ai;
          const needsAiRefresh = !cachedAi || cachedAi.sourceContentHash !== incoming.contentHash;
          const ai = needsAiRefresh
            ? buildGroundedSummary(incoming, nowIso)
            : cachedAi;
          if (needsAiRefresh) {
            aiSummarizedCount++;
            pendingAiEnrichmentIds.push(incoming.id);
            aiSummariesCache[incoming.id] = ai;
          }

          const firstSeenMs = Date.parse(existing.firstSeenAt);
          const isRecent = !Number.isNaN(firstSeenMs) && now.getTime() - firstSeenMs <= 48 * 60 * 60 * 1000;

          mergedMap.set(incoming.id, {
            ...incoming,
            closingAt: mergedClosingAt,
            status: mergedStatus,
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

      sourceHealthList.push({
        ...res.health,
        lastSucceededAt: res.health.lastSucceededAt ?? prevSourceHealth?.lastSucceededAt ?? null,
        newCount: sourceNew,
        updatedCount: sourceUpdated,
      });
    }

    // Refresh time-sensitive statuses (active -> closing-soon -> closed) on untouched preserved records
    const allTenders: TenderRecord[] = [];
    for (const record of mergedMap.values()) {
      const refreshedStatus =
        record.status === 'awarded' || record.status === 'cancelled'
          ? record.status
          : computeTenderStatus(record.closingAt, `${record.procurementMethod ?? ''} ${record.title}`, now);
      const firstSeenMs = Date.parse(record.firstSeenAt);
      const isNew = !Number.isNaN(firstSeenMs) && now.getTime() - firstSeenMs <= 48 * 60 * 60 * 1000;
      const ai = record.ai ?? buildGroundedSummary(record, nowIso);
      allTenders.push({
        ...record,
        status: refreshedStatus,
        isNew,
        ai,
      });
    }

    // Optional GitHub Actions GEMINI_API_KEY enrichment (delta-only; safely no-ops if secret absent)
    if (!dryRun && pendingAiEnrichmentIds.length > 0 && process.env.GEMINI_API_KEY) {
      const cloudAi = await maybeEnrichWithCloudGemini(
        allTenders,
        pendingAiEnrichmentIds,
        aiSummariesCache,
        nowIso,
      );
      if (cloudAi.enrichedCount > 0) {
        aiSummarizedCount += cloudAi.enrichedCount;
        console.log(`[Tender LK] Cloud Gemini summarized ${cloudAi.enrichedCount} new/changed tender(s).`);
      }
      if (cloudAi.stoppedReason) {
        console.warn(`[Tender LK] Cloud Gemini stopped gracefully: ${cloudAi.stoppedReason}`);
      }
    }

    // Sort newest published first, then closing soonest
    allTenders.sort((a, b) => {
      const aTime = Date.parse(a.publishedAt || a.firstSeenAt) || 0;
      const bTime = Date.parse(b.publishedAt || b.firstSeenAt) || 0;
      return bTime - aTime;
    });

    // Compute aggregate statistics
    const categories: Record<string, number> = {};
    let activeCount = 0;
    let closingSoonCount = 0;
    let newRecentCount = 0;
    let amendedCount = 0;
    let awardedCount = 0;
    let closedCount = 0;

    for (const t of allTenders) {
      categories[t.category] = (categories[t.category] ?? 0) + 1;
      if (t.status === 'active' || t.status === 'closing-soon') activeCount++;
      if (t.status === 'closing-soon') closingSoonCount++;
      if (t.isNew) newRecentCount++;
      if (t.isAmended) amendedCount++;
      if (t.status === 'awarded') awardedCount++;
      if (t.status === 'closed') closedCount++;
    }

    const okSources = sourceHealthList.filter((s) => s.status === 'ok' || s.status === 'degraded');
    const runStatus: SyncRunEntry['status'] =
      okSources.length === sourceHealthList.length
        ? 'success'
        : okSources.length > 0
          ? 'partial'
          : 'failed';

    const durationMs = Date.now() - startedMs;
    const runEntry: SyncRunEntry = {
      runId: `sync-${now.getTime()}`,
      startedAt: nowIso,
      completedAt: new Date().toISOString(),
      trigger,
      status: runStatus,
      totalTenders: allTenders.length,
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

    const nextSyncStatus: SyncStatus = {
      schemaVersion: '1.0.0',
      timezone: 'Asia/Colombo',
      lastAttemptedAt: nowIso,
      lastSuccessfulAt:
        runStatus !== 'failed' ? nowIso : previousSync?.lastSuccessfulAt ?? null,
      nextScheduledColombo: getNextScheduledColomboIso(now),
      scheduleSlotsColombo: ['08:00', '12:00', '18:00'],
      totals: {
        all: allTenders.length,
        active: activeCount,
        closingSoon: closingSoonCount,
        newRecent: newRecentCount,
        amended: amendedCount,
        awarded: awardedCount,
        closed: closedCount,
      },
      categories,
      sources: sourceHealthList,
      recentRuns: [runEntry, ...(previousSync?.recentRuns ?? [])].slice(0, 30),
    };

    // Update Morning / Midday / Evening digest in Asia/Colombo
    const { dateStr } = getColomboParts(now);
    const { slot, slotLabel } = getCurrentColomboSlot(now);
    const digestId = `${dateStr}-${slot}`;
    const closingSoonIds = allTenders
      .filter((t) => t.status === 'closing-soon')
      .slice(0, 15)
      .map((t) => t.id);

    const digestEntry: DigestEntry = {
      id: digestId,
      slot,
      slotLabel,
      dateColombo: dateStr,
      generatedAt: nowIso,
      summary: `Indexed ${allTenders.length} official Sri Lankan procurement records (${activeCount} active, ${closingSoonCount} closing within 7 days, ${totalNew} newly discovered in this run, ${totalAmended} amended).`,
      newTenderIds: (newlyDiscoveredIds.length > 0
        ? newlyDiscoveredIds
        : allTenders.filter((t) => t.isNew).map((t) => t.id)
      ).slice(0, 20),
      closingSoonIds,
      amendedTenderIds: (amendedIds.length > 0
        ? amendedIds
        : allTenders.filter((t) => t.isAmended).map((t) => t.id)
      ).slice(0, 20),
      stats: {
        totalActive: activeCount,
        newCount: totalNew || newRecentCount,
        closingSoonCount,
        amendedCount,
      },
    };

    const nextDigests = [
      digestEntry,
      ...previousDigests.filter((d) => d.id !== digestId),
    ].slice(0, 21);

    const nextAmendments: AmendmentsFile = {
      updatedAt: nowIso,
      items: [...newAmendmentLogEntries, ...previousAmendments.items].slice(0, 200),
    };

    const nextDataset: TendersDataset = {
      schemaVersion: '1.0.0',
      generatedAt: nowIso,
      sourceNotice:
        'Public Sri Lankan Government Procurement Notices aggregated from official public portals (PROMISe, Ministry of Finance Treasury, World Bank Sri Lanka API). Official source notices remain authoritative.',
      count: allTenders.length,
      tenders: allTenders,
    };

    if (!dryRun) {
      // Preserve last successful dataset if ALL sources failed and previous dataset had records
      if (runStatus === 'failed' && previousDataset.tenders.length > 0) {
        fs.writeFileSync(SYNC_STATUS_PATH, JSON.stringify(nextSyncStatus, null, 2) + '\n');
        console.warn('[Tender LK] All sources failed; preserved previous tenders.json untouched.');
      } else {
        fs.writeFileSync(TENDERS_PATH, JSON.stringify(nextDataset, null, 2) + '\n');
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
          totalTenders: allTenders.length,
          activeCount,
          closingSoonCount,
          awardedCount,
          closedCount,
          newTenders: totalNew,
          updatedTenders: totalUpdated,
          amendedTenders: totalAmended,
          pendingAiEnrichmentIds: pendingAiEnrichmentIds.slice(0, 15),
          durationMs,
          sources: sourceHealthList.map((s) => ({
            source: s.sourceSystem,
            status: s.status,
            fetched: s.fetchedCount,
            new: s.newCount,
            error: s.errorMessage,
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
  console.error('[Tender LK] Fatal ingestion error:', err);
  process.exit(1);
});
