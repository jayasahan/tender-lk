import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import type { TenderRecord, TendersDataset } from '../src/types/tender.ts';
import {
  assertOfficialProcurementUrl,
  mergeCrawledTenders,
  parsePromisePageUniversal,
  PROMISE_PUBLIC_URLS,
} from '../src/lib/crawlerCore.ts';
import { retryFetch, sleep } from './lib/utils.ts';
import { buildGroundedSummary } from './lib/summarizer.ts';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');
const TENDERS_PATH = path.join(DATA_DIR, 'tenders.json');

/**
 * Optional local Sri Lanka PROMISe crawler (Windows / macOS / Linux).
 * Uses the user's normal Sri Lankan internet connection — zero proxy/VPN/geo-bypass.
 *
 * Flags:
 *   --max-pages=8     Maximum public PROMISe pages to fetch (default 8)
 *   --dry-run         Parse without writing public/data/tenders.json
 *   --sync-pr         Commit merged public records on a new branch and open a reviewable PR via gh CLI
 */
async function main(): Promise<void> {
  const nowIso = new Date().toISOString();
  const dryRun = process.argv.includes('--dry-run');
  const syncPr = process.argv.includes('--sync-pr');
  const maxPagesArg = process.argv.find((a) => a.startsWith('--max-pages='));
  const maxPages = Math.min(20, Math.max(1, Number(maxPagesArg?.split('=')[1] || '8')));

  console.log(`[Tender LK Local Crawler] Starting PROMISe local crawl (maxPages=${maxPages}, dryRun=${dryRun})`);

  const queue: string[] = [...PROMISE_PUBLIC_URLS];
  const visited = new Set<string>();
  const discovered: TenderRecord[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  while (queue.length > 0 && visited.size < maxPages) {
    const url = queue.shift()!;
    if (visited.has(url)) continue;
    try {
      assertOfficialProcurementUrl(url, true);
    } catch {
      continue;
    }
    visited.add(url);

    if (visited.size > 1) await sleep(600);

    try {
      const res = await retryFetch(url, { timeoutMs: 15000, maxRetries: 2, minIntervalMs: 500 });
      if (!res.ok) {
        warnings.push(`${url} -> HTTP ${res.status}`);
        continue;
      }
      const html = await res.text();
      const parsed = parsePromisePageUniversal(html, url, 'windows-local', nowIso);
      if (parsed.captchaDetected) {
        errors.push(`CAPTCHA detected on ${url}. Respected (not bypassed).`);
        break;
      }
      for (const r of parsed.records) {
        r.ai = buildGroundedSummary(r, nowIso, 'Tender LK Local Crawler (Grounded)');
        discovered.push(r);
      }
      warnings.push(...parsed.warnings);
      for (const p of parsed.paginationLinks) {
        if (!visited.has(p)) queue.push(p);
      }
    } catch (err) {
      errors.push(`${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.log(
    JSON.stringify(
      {
        pagesProcessed: visited.size,
        noticesDiscovered: discovered.length,
        warnings,
        errors,
      },
      null,
      2,
    ),
  );

  if (discovered.length === 0) {
    console.warn('[Tender LK Local Crawler] No PROMISe records extracted. Existing dataset untouched.');
    return;
  }

  const existing: TendersDataset = fs.existsSync(TENDERS_PATH)
    ? (JSON.parse(fs.readFileSync(TENDERS_PATH, 'utf8')) as TendersDataset)
    : {
        schemaVersion: '1.0.0',
        generatedAt: nowIso,
        sourceNotice: 'Public Sri Lankan Government Procurement Notices',
        count: 0,
        tenders: [],
      };

  const merged = mergeCrawledTenders(existing.tenders, discovered, nowIso);
  merged.merged.sort(
    (a, b) => (Date.parse(b.publishedAt || b.firstSeenAt) || 0) - (Date.parse(a.publishedAt || a.firstSeenAt) || 0),
  );

  console.log(
    `[Tender LK Local Crawler] Merged: +${merged.newCount} new, ${merged.updatedCount} updated, ${merged.duplicateCount} unchanged (total ${merged.merged.length}).`,
  );

  if (!dryRun) {
    const out: TendersDataset = {
      ...existing,
      generatedAt: nowIso,
      count: merged.merged.length,
      tenders: merged.merged.map((t) => ({ ...t, syncState: 'synced' })),
    };
    fs.writeFileSync(TENDERS_PATH, JSON.stringify(out, null, 2) + '\n');
    console.log(`[Tender LK Local Crawler] Updated ${TENDERS_PATH}`);

    if (syncPr && (merged.newCount > 0 || merged.updatedCount > 0)) {
      const branch = `sync/promise-windows-${Date.now()}`;
      execSync(`npm run validate:data`, { stdio: 'inherit' });
      execSync(`git checkout -b ${branch}`, { stdio: 'inherit' });
      execSync(`git add public/data/tenders.json`, { stdio: 'inherit' });
      execSync(`git commit -m "chore(data): Windows local PROMISe sync (+${merged.newCount} new, ${merged.updatedCount} updated)"`, { stdio: 'inherit' });
      execSync(`git push -u origin ${branch}`, { stdio: 'inherit' });
      execSync(
        `gh pr create --base main --head ${branch} --title "Sync ${merged.newCount} new & ${merged.updatedCount} updated PROMISe tenders (Windows local)" --body "Automated public PROMISe crawl executed from local Sri Lankan network."`,
        { stdio: 'inherit' },
      );
    }
  }
}

main().catch((err) => {
  console.error('[Tender LK Local Crawler] Fatal error:', err);
  process.exit(1);
});
