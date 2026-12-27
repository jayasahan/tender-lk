import fs from 'node:fs';
import path from 'node:path';
import type {
  AwardsDataset,
  PlannedDataset,
  SourceCoverageSnapshot,
  SourceRegistryEntry,
  SyncStatus,
  TendersDataset,
} from '../src/types/tender.ts';
import { isValidDistrictName, isValidProvinceName } from '../src/lib/sriLankaGeography.ts';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');
const SOURCES_PATH = path.join(ROOT_DIR, 'config', 'sources.json');

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{35}/,
  /ghp_[0-9A-Za-z]{36}/,
  /github_pat_[0-9A-Za-z_]{40,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /sk-[0-9A-Za-z]{32,}/,
];

const VALID_STATES = new Set([
  'discovered',
  'under-verification',
  'active',
  'temporarily-unavailable',
  'stale',
  'restricted',
  'manual-import-only',
  'deprecated',
]);

function assertNoSecrets(filePath: string, raw: string): void {
  for (const pat of SECRET_PATTERNS) {
    if (pat.test(raw)) {
      throw new Error(`Security guard failed: potential secret detected in ${filePath}`);
    }
  }
}

function validateRegistry(): number {
  if (!fs.existsSync(SOURCES_PATH)) {
    throw new Error(`Missing source registry: ${SOURCES_PATH}`);
  }
  const raw = fs.readFileSync(SOURCES_PATH, 'utf8');
  assertNoSecrets(SOURCES_PATH, raw);
  const registry = JSON.parse(raw) as SourceRegistryEntry[];
  if (!Array.isArray(registry) || registry.length < 100) {
    throw new Error(`config/sources.json expected >=100 entries, found ${Array.isArray(registry) ? registry.length : 'non-array'}`);
  }
  const seen = new Set<string>();
  for (const s of registry) {
    if (!s.id || seen.has(s.id)) throw new Error(`Duplicate or empty source id in registry: ${s.id}`);
    seen.add(s.id);
    if (!VALID_STATES.has(s.state)) throw new Error(`Invalid state "${s.state}" for source ${s.id}`);
    if (s.enabled && s.state !== 'active') {
      throw new Error(`Source ${s.id} has enabled=true but state="${s.state}" (only active sources may be enabled)`);
    }
    if (!isValidProvinceName(s.province)) {
      throw new Error(`Invalid province "${s.province}" for source ${s.id}`);
    }
    if (s.district && !isValidDistrictName(s.district)) {
      throw new Error(`Invalid district "${s.district}" for source ${s.id}`);
    }
    if (s.state === 'active' && !s.listingUrl.startsWith('https://')) {
      throw new Error(`Active source ${s.id} must use HTTPS listingUrl: ${s.listingUrl}`);
    }
  }
  return registry.length;
}

function validateTenderArray(label: string, dataset: TendersDataset): void {
  if (!Array.isArray(dataset.tenders)) throw new Error(`${label}: tenders must be an array`);
  if (dataset.count !== dataset.tenders.length) {
    throw new Error(`${label} count mismatch: ${dataset.count} !== ${dataset.tenders.length}`);
  }
  const seenIds = new Set<string>();
  for (const t of dataset.tenders) {
    if (!t.id || typeof t.id !== 'string') throw new Error(`${label}: invalid tender missing id`);
    if (seenIds.has(t.id)) throw new Error(`${label}: duplicate tender id ${t.id}`);
    seenIds.add(t.id);
    if (t.isFixture) throw new Error(`${label}: fixture tender "${t.id}" forbidden in live dataset`);
    if (!t.title || !t.procuringEntity || !t.sourceUrl) {
      throw new Error(`${label}: tender "${t.id}" missing required provenance fields`);
    }
    if (!t.sourceUrl.startsWith('https://')) {
      throw new Error(`${label}: tender "${t.id}" has non-HTTPS sourceUrl: ${t.sourceUrl}`);
    }
  }
}

function main(): void {
  const registryCount = validateRegistry();

  const tendersPath = path.join(DATA_DIR, 'tenders.json');
  const syncPath = path.join(DATA_DIR, 'sync-status.json');
  const digestsPath = path.join(DATA_DIR, 'digests.json');
  const amendmentsPath = path.join(DATA_DIR, 'amendments.json');
  const plannedPath = path.join(DATA_DIR, 'planned.json');
  const awardsPath = path.join(DATA_DIR, 'awards.json');
  const coveragePath = path.join(DATA_DIR, 'sources-coverage.json');
  const searchIndexPath = path.join(DATA_DIR, 'search-index.json');

  for (const file of [
    tendersPath,
    syncPath,
    digestsPath,
    amendmentsPath,
    plannedPath,
    awardsPath,
    coveragePath,
    searchIndexPath,
  ]) {
    if (!fs.existsSync(file)) throw new Error(`Required dataset file missing: ${file}`);
    assertNoSecrets(file, fs.readFileSync(file, 'utf8'));
  }

  const dataset = JSON.parse(fs.readFileSync(tendersPath, 'utf8')) as TendersDataset;
  validateTenderArray('tenders.json', dataset);

  // Validate any archive-*.json files
  let archiveCount = 0;
  for (const name of fs.readdirSync(DATA_DIR)) {
    if (!/^archive-\w+\.json$/.test(name)) continue;
    const fp = path.join(DATA_DIR, name);
    assertNoSecrets(fp, fs.readFileSync(fp, 'utf8'));
    const arch = JSON.parse(fs.readFileSync(fp, 'utf8')) as TendersDataset;
    validateTenderArray(name, arch);
    archiveCount += arch.count;
  }

  const planned = JSON.parse(fs.readFileSync(plannedPath, 'utf8')) as PlannedDataset;
  if (!Array.isArray(planned.items) || planned.count !== planned.items.length) {
    throw new Error('planned.json invalid count or array');
  }
  for (const p of planned.items) {
    if (p.isFixture) throw new Error(`Fixture planned item forbidden: ${p.id}`);
    if (!p.sourceUrl.startsWith('https://')) throw new Error(`Non-HTTPS planned sourceUrl: ${p.sourceUrl}`);
  }

  const awards = JSON.parse(fs.readFileSync(awardsPath, 'utf8')) as AwardsDataset;
  if (!Array.isArray(awards.items) || awards.count !== awards.items.length) {
    throw new Error('awards.json invalid count or array');
  }
  for (const a of awards.items) {
    if (a.isFixture) throw new Error(`Fixture award item forbidden: ${a.id}`);
    if (!a.sourceUrl.startsWith('https://')) throw new Error(`Non-HTTPS award sourceUrl: ${a.sourceUrl}`);
  }

  const coverage = JSON.parse(fs.readFileSync(coveragePath, 'utf8')) as SourceCoverageSnapshot;
  if (coverage.provinces.length !== 9) {
    throw new Error(`Expected 9 provinces in sources-coverage.json, got ${coverage.provinces.length}`);
  }
  const distCount = coverage.provinces.reduce((sum, p) => sum + p.districts.length, 0);
  if (distCount !== 25) {
    throw new Error(`Expected 25 districts in sources-coverage.json, got ${distCount}`);
  }

  const syncStatus = JSON.parse(fs.readFileSync(syncPath, 'utf8')) as SyncStatus;
  if (syncStatus.timezone !== 'Asia/Colombo') {
    throw new Error(`Expected sync timezone Asia/Colombo, got ${syncStatus.timezone}`);
  }

  // Validate v1.5 Sri Lanka Map dataset
  const mapPath = path.join(DATA_DIR, 'sri-lanka-map.json');
  let mapDistricts = 0;
  if (fs.existsSync(mapPath)) {
    const mapRaw = fs.readFileSync(mapPath, 'utf8');
    assertNoSecrets(mapPath, mapRaw);
    const mapData = JSON.parse(mapRaw) as import('../src/types/tender.ts').SriLankaMapDataset;
    if (mapData.districts.length !== 25) {
      throw new Error(`sri-lanka-map.json expected 25 districts, got ${mapData.districts.length}`);
    }
    if (!mapData.license || !mapData.attribution) {
      throw new Error('sri-lanka-map.json missing required license/attribution');
    }
    for (const d of mapData.districts) {
      if (!isValidDistrictName(d.district) || !d.path.startsWith('M')) {
        throw new Error(`Invalid map feature: ${d.district}`);
      }
    }
    mapDistricts = mapData.districts.length;
  }

  // Validate v1.5 Logistics Infrastructure dataset
  const infraPath = path.join(DATA_DIR, 'sri-lanka-infrastructure.json');
  let infraCount = 0;
  if (fs.existsSync(infraPath)) {
    const infraRaw = fs.readFileSync(infraPath, 'utf8');
    assertNoSecrets(infraPath, infraRaw);
    const infraData = JSON.parse(infraRaw) as import('../src/types/tender.ts').InfrastructureDataset;
    const seenInfra = new Set<string>();
    for (const f of infraData.facilities) {
      if (!f.id || seenInfra.has(f.id)) throw new Error(`Duplicate/empty infra id: ${f.id}`);
      seenInfra.add(f.id);
      if (f.lat < 5.5 || f.lat > 10.2 || f.lng < 79.2 || f.lng > 82.3) {
        throw new Error(`Infrastructure coordinate out of Sri Lanka bounds: ${f.id} (${f.lat}, ${f.lng})`);
      }
      if (f.category === 'fishery-harbour' && f.cargoCapable) {
        throw new Error(`Fishery harbour ${f.id} must not be marked cargoCapable=true`);
      }
      if (!isValidDistrictName(f.district)) {
        throw new Error(`Invalid district on facility ${f.id}: ${f.district}`);
      }
    }
    infraCount = infraData.facilities.length;
  }

  // Compute v1.6 quality stats
  const nonSubmissionTypes = new Set([
    'contract-award',
    'planned-procurement',
    'cancellation',
    'general-notice',
  ]);
  const submissionBearing = dataset.tenders.filter(
    (t) =>
      !nonSubmissionTypes.has(t.noticeType ?? 'tender-ifb') &&
      t.status !== 'awarded' &&
      t.status !== 'cancelled',
  );
  const subWithClosing = submissionBearing.filter((t) => Boolean(t.closingAt)).length;
  const subClosingPct =
    submissionBearing.length > 0
      ? Math.round((subWithClosing / submissionBearing.length) * 100)
      : 0;
  const rawHtmlEntityTitles = dataset.tenders.filter((t) =>
    /&(?:#\d+|#x[0-9a-f]+|amp|ndash|mdash|nbsp|quot);/i.test(t.title),
  ).length;
  if (rawHtmlEntityTitles > 0) {
    throw new Error(`Found ${rawHtmlEntityTitles} tender title(s) with undecoded HTML entities`);
  }

  const missingClosing = dataset.tenders.filter((t) => !t.closingAt).length;
  const colomboCount = dataset.tenders.filter((t) => t.district === 'Colombo').length;
  const activeCount = dataset.tenders.filter((t) => t.status === 'active' || t.status === 'closing-soon').length;
  const closingRatePct = dataset.count > 0 ? Math.round(((dataset.count - missingClosing) / dataset.count) * 100) : 0;
  const colomboPct = dataset.count > 0 ? Math.round((colomboCount / dataset.count) * 100) : 0;
  const reviewQueueCount = syncStatus.deadlineMetrics?.reviewQueueCount ?? 0;

  console.log(
    `[Validate v1.6] OK — ${registryCount} registry sources, ${dataset.count} live tenders (${activeCount} open), ${archiveCount} archived, ${planned.count} planned, ${awards.count} awards, subClosingAt=${subWithClosing}/${submissionBearing.length} (${subClosingPct}%), overallClosingAt=${closingRatePct}%, reviewQueue=${reviewQueueCount}, Colombo=${colomboPct}%, map=${mapDistricts} districts, infra=${infraCount} facilities, 0 raw-HTML titles, 0 fixtures, 0 secrets.`,
  );
}

main();
