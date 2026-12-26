import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import type { SourceRegistryEntry } from '../src/types/tender.ts';
import { isValidDistrictName, isValidProvinceName } from '../src/lib/sriLankaGeography.ts';
import { assertSafeHttpsUrl, safeFetch } from './lib/httpClient.ts';

function getArg(name: string): string | undefined {
  const match = process.argv.find((a) => a.startsWith(`--${name}=`));
  return match ? match.slice(name.length + 3) : undefined;
}

async function discoverCandidate() {
  const rawUrl = getArg('url');
  const province = getArg('province') || 'National / All Island';
  const district = getArg('district') || null;
  const appendToRegistry = process.argv.includes('--append');

  if (!rawUrl) {
    console.error('Usage: npm run discover:source -- --url=https://example.gov.lk/tenders [--province=Southern] [--district=Galle] [--append]');
    process.exit(1);
  }
  if (!isValidProvinceName(province)) {
    throw new Error(`Invalid province: ${province}`);
  }
  if (district && !isValidDistrictName(district)) {
    throw new Error(`Invalid district: ${district}`);
  }

  // Strictly block non-HTTPS, localhost, and private/metadata IPs
  const parsed = assertSafeHttpsUrl(rawUrl, undefined, { allowAnyPublicHttps: true });
  const origin = parsed.origin;

  // 1. Check robots.txt
  const robotsRes = await safeFetch(`${origin}/robots.txt`, {
    timeoutMs: 8000,
    maxRetries: 0,
    allowAnyPublicHttps: true,
    maxBytes: 256 * 1024,
  });
  let robotsDisallowsAll = false;
  let crawlDelay = 3;
  if (robotsRes.ok) {
    const lines = robotsRes.bodyText.split('\n').map((l) => l.trim());
    let inWildcard = false;
    for (const line of lines) {
      if (/^user-agent:\s*\*/i.test(line)) inWildcard = true;
      else if (/^user-agent:/i.test(line)) inWildcard = false;
      else if (inWildcard && /^disallow:\s*\/\s*$/i.test(line)) robotsDisallowsAll = true;
      else if (inWildcard && /^crawl-delay:\s*(\d+)/i.test(line)) {
        const m = line.match(/^crawl-delay:\s*(\d+)/i);
        if (m) crawlDelay = Math.max(2, Number(m[1]));
      }
    }
  }

  if (robotsDisallowsAll) {
    console.log(JSON.stringify({
      url: rawUrl,
      status: 'restricted',
      robotsDisallowsAll: true,
      recommendation: 'Do NOT enable automated crawling — robots.txt specifies Disallow: /',
    }, null, 2));
    return;
  }

  // 2. Inspect target page (single bounded GET)
  const pageRes = await safeFetch(rawUrl, {
    timeoutMs: 12000,
    maxRetries: 1,
    allowAnyPublicHttps: true,
    maxBytes: 3 * 1024 * 1024,
  });

  if (!pageRes.ok) {
    console.log(JSON.stringify({
      url: rawUrl,
      status: pageRes.failureKind,
      httpStatus: pageRes.status,
      error: pageRes.errorMessage,
      recommendation: 'Leave in backlog as temporarily-unavailable or restricted; do not bypass errors.',
    }, null, 2));
    return;
  }

  const $ = load(pageRes.bodyText);
  const title = $('title').text().trim();
  const tables = $('table').length;
  const rows = $('table tr').length;
  const pdfLinks = $('a[href*=".pdf"]').length;
  const has2026 = /2026|2027/.test(pageRes.bodyText);

  // 3. Probe WP REST API gently
  let wpApiAvailable = false;
  try {
    const wpRes = await safeFetch(`${origin}/wp-json/wp/v2/posts?per_page=1`, {
      timeoutMs: 6000,
      maxRetries: 0,
      allowAnyPublicHttps: true,
      maxBytes: 256 * 1024,
    });
    wpApiAvailable = wpRes.ok && wpRes.bodyText.trim().startsWith('[');
  } catch {
    wpApiAvailable = false;
  }

  const suggestedConnector = wpApiAvailable
    ? 'wp-rest-api'
    : tables >= 1 && rows >= 3
      ? 'html-table'
      : 'html-list';

  const report = {
    url: rawUrl,
    finalUrl: pageRes.finalUrl,
    httpStatus: pageRes.status,
    title,
    bytes: pageRes.buffer.byteLength,
    robotsChecked: robotsRes.ok ? 'HTTP 200 (allowed)' : `HTTP ${robotsRes.status}`,
    crawlDelaySec: crawlDelay,
    tables,
    tableRows: rows,
    pdfLinks,
    wpApiAvailable,
    contains2026Or2027: has2026,
    suggestedConnector,
    suggestedState: 'under-verification',
    enabled: false,
  };

  if (appendToRegistry) {
    const registryPath = path.join(process.cwd(), 'config', 'sources.json');
    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8')) as SourceRegistryEntry[];
    const slug = parsed.hostname.replace(/^www\./, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    if (registry.some((r) => r.id === slug || r.listingUrl === rawUrl)) {
      console.log('Candidate already exists in config/sources.json; skipping append.');
    } else {
      const entry: SourceRegistryEntry = {
        id: slug,
        name: title || parsed.hostname,
        shortLabel: slug.slice(0, 18),
        category: 'department',
        officialWebsite: origin + '/',
        listingUrl: rawUrl,
        documentUrlPatterns: [],
        province,
        district,
        geographicCoverage: district ? `${district} (${province})` : province,
        languages: ['English'],
        dataFormat: wpApiAvailable ? 'wp-json' : tables > 0 ? 'html-table' : 'html-list',
        accessPolicy: 'Pending human compliance & selector review (added via discover:source).',
        robotsCheckedAt: new Date().toISOString().slice(0, 10),
        crawlDelaySec: crawlDelay,
        connectorType: 'backlog',
        priority: 'low',
        scheduleTier: 'disabled',
        expectedFrequency: 'Unknown',
        crawlIntervalHours: 24,
        state: 'under-verification',
        enabled: false,
        failureThreshold: 3,
        provenanceNotes: `Discovered via CLI probe: tables=${tables}, pdfs=${pdfLinks}, wpApi=${wpApiAvailable}.`,
        knownLimitations: 'Requires manual verification before promotion to active.',
      };
      registry.push(entry);
      fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n');
    }
  }

  console.log(JSON.stringify(report, null, 2));
}

discoverCandidate().catch((err) => {
  console.error('[discover:source] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
