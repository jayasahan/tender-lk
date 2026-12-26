import fs from 'node:fs';
import path from 'node:path';
import type { SyncStatus, TendersDataset } from '../src/types/tender.ts';

const DATA_DIR = path.join(process.cwd(), 'public', 'data');

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{35}/,
  /ghp_[0-9A-Za-z]{36}/,
  /github_pat_[0-9A-Za-z_]{40,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /sk-[0-9A-Za-z]{32,}/,
];

function assertNoSecrets(filePath: string, raw: string): void {
  for (const pat of SECRET_PATTERNS) {
    if (pat.test(raw)) {
      throw new Error(`Security guard failed: potential secret detected in ${filePath}`);
    }
  }
}

function main(): void {
  const tendersPath = path.join(DATA_DIR, 'tenders.json');
  const syncPath = path.join(DATA_DIR, 'sync-status.json');
  const digestsPath = path.join(DATA_DIR, 'digests.json');
  const amendmentsPath = path.join(DATA_DIR, 'amendments.json');

  for (const file of [tendersPath, syncPath, digestsPath, amendmentsPath]) {
    if (!fs.existsSync(file)) {
      throw new Error(`Required dataset file missing: ${file}`);
    }
    const raw = fs.readFileSync(file, 'utf8');
    assertNoSecrets(file, raw);
  }

  const dataset = JSON.parse(fs.readFileSync(tendersPath, 'utf8')) as TendersDataset;
  const syncStatus = JSON.parse(fs.readFileSync(syncPath, 'utf8')) as SyncStatus;

  if (!Array.isArray(dataset.tenders)) {
    throw new Error('tenders.json: tenders must be an array');
  }
  if (dataset.count !== dataset.tenders.length) {
    throw new Error(`tenders.json count mismatch: ${dataset.count} !== ${dataset.tenders.length}`);
  }

  const seenIds = new Set<string>();
  for (const t of dataset.tenders) {
    if (!t.id || typeof t.id !== 'string') throw new Error('Invalid tender missing id');
    if (seenIds.has(t.id)) throw new Error(`Duplicate tender id: ${t.id}`);
    seenIds.add(t.id);
    if (t.isFixture) throw new Error(`Fixture tender "${t.id}" must never appear in live public/data/tenders.json`);
    if (!t.title || !t.procuringEntity || !t.sourceUrl) {
      throw new Error(`Tender "${t.id}" missing required provenance fields`);
    }
    if (!t.sourceUrl.startsWith('https://')) {
      throw new Error(`Tender "${t.id}" has non-HTTPS sourceUrl: ${t.sourceUrl}`);
    }
  }

  if (syncStatus.timezone !== 'Asia/Colombo') {
    throw new Error(`Expected sync timezone Asia/Colombo, got ${syncStatus.timezone}`);
  }

  console.log(
    `[Validate] OK — ${dataset.count} live tender(s), ${syncStatus.sources.length} source connector(s), 0 fixtures, 0 secrets.`,
  );
}

main();
