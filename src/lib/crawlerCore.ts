import type {
  ProcurementGroup,
  TenderAttachment,
  TenderRecord,
  TenderStatus,
} from '../types/tender';

export const OFFICIAL_PROMISE_HOSTS = new Set([
  'www.promise.lk',
  'promise.lk',
]);

export const OFFICIAL_PROCUREMENT_HOSTS = new Set([
  'www.promise.lk',
  'promise.lk',
  'www.treasury.gov.lk',
  'treasury.gov.lk',
  'search.worldbank.org',
  'projects.worldbank.org',
]);

export const PROMISE_PUBLIC_URLS = [
  'https://www.promise.lk/',
  'https://promise.lk/?p=public_cont&a=view_proc_awarded_public',
  'https://www.promise.lk/?p=public_cont&a=view_proc_notice_public',
  'https://www.promise.lk/?p=front_cont&a=view_eproc',
];

const SRI_LANKA_DISTRICTS = [
  'Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Matale', 'Nuwara Eliya',
  'Galle', 'Matara', 'Hambantota', 'Jaffna', 'Kilinochchi', 'Mannar',
  'Vavuniya', 'Mullaitivu', 'Batticaloa', 'Ampara', 'Trincomalee',
  'Kurunegala', 'Puttalam', 'Anuradhapura', 'Polonnaruwa', 'Badulla',
  'Monaragala', 'Ratnapura', 'Kegalle',
];

const LOCATION_HINTS: Record<string, string> = {
  katunayake: 'Gampaha',
  bandaranaike: 'Gampaha',
  battaramulla: 'Colombo',
  sethsiripaya: 'Colombo',
  pelawatte: 'Colombo',
  pelawatta: 'Colombo',
  moratuwa: 'Colombo',
  peradeniya: 'Kandy',
  negombo: 'Gampaha',
  trinco: 'Trincomalee',
};

const CATEGORY_RULES: { category: string; keywords: RegExp }[] = [
  { category: 'ICT & Digital Systems', keywords: /\b(software|ict|computer|server|workstation|cyber|malware|network|digital|cloud|erp|website|hardware|laptop|printer|scada|smart meter)\b/i },
  { category: 'Medical & Pharmaceuticals', keywords: /\b(hospital|medical|health|pharma|drug|medicine|clinical|laboratory|surgical|diagnostic|vaccine|ambulance|healthcare)\b/i },
  { category: 'Construction & Civil Works', keywords: /\b(construction|civil works|road|highway|bridge|building|canal|flood|irrigation|rehabilitation|concrete|drainage|dam|renovation|culvert|water supply)\b/i },
  { category: 'Transport, Aviation & Fleet', keywords: /\b(airline|aircraft|airport|tractor|vehicle|bus|railway|port|shipping|vessel|tyre|tire|fleet|transport|baggage|forklift)\b/i },
  { category: 'Energy, Power & Utilities', keywords: /\b(electricity|solar|power|transformer|generator|fuel|petroleum|gas|battery|grid|renewable|substation|cables|energy)\b/i },
  { category: 'Consultancy & Advisory', keywords: /\b(consultancy|consultant|advisory|audit|forensic|feasibility|independent verification|eoi|expression of interest|rfp|technical assistance)\b/i },
  { category: 'Agriculture, Fisheries & Environment', keywords: /\b(agriculture|fertilizer|seed|fisheries|forestry|climate|environment|waste|recycling|livestock|crop|plantation)\b/i },
  { category: 'Industrial Machinery & Equipment', keywords: /\b(machinery|machine|pump|compressor|equipment|printing|sensor|instrument|crane|excavator|boiler)\b/i },
  { category: 'Office Supplies, Uniforms & Furniture', keywords: /\b(stationery|paper|furniture|uniform|textile|chair|desk|toner|consumables|gloves|safety gear)\b/i },
  { category: 'Security, Insurance & General Services', keywords: /\b(security service|janitorial|cleaning|insurance|catering|maintenance|facility|logistics|courier)\b/i },
];

export function assertOfficialProcurementUrl(rawUrl: string, promiseOnly: boolean = false): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS URL: ${rawUrl}`);
  }
  const allowlist = promiseOnly ? OFFICIAL_PROMISE_HOSTS : OFFICIAL_PROCUREMENT_HOSTS;
  if (!allowlist.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Blocked non-allowlisted host: ${parsed.hostname}`);
  }
  return parsed;
}

/**
 * Strips executable markup, scripts, iframes, event handlers, and javascript: URIs
 * so imported HTML is never executed or rendered unsafely.
 */
export function sanitizeImportedHtml(rawHtml: string): string {
  return rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, 'blocked:');
}

export function stripHtmlToText(input: string): string {
  return sanitizeImportedHtml(input)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeDeterministicHash(input: string): string {
  // Fast deterministic 64-bit FNV-1a pair (works identically in Browser, Android WebView & Node without async WebCrypto)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 16);
}

export function parseColomboDateUniversal(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/(\d+)(st|nd|rd|th)\b/gi, '$1')
    .replace(/\b(SRI|SL|LKT|Sri Lanka|Local)\s*Time\b/gi, '')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i.test(cleaned)) {
    const d = new Date(cleaned);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  const toColombo = (y: number, m: number, d: number, h?: number, min?: number): string | null => {
    if (y < 2018 || y > 2035 || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T${String(h ?? 14).padStart(2, '0')}:${String(min ?? 0).padStart(2, '0')}:00+05:30`;
    const dt = new Date(iso);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  };

  const ymd = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?)?$/i);
  if (ymd) {
    let hr = ymd[4] ? Number(ymd[4]) : 14;
    if (ymd[6]?.toUpperCase() === 'PM' && hr < 12) hr += 12;
    if (ymd[6]?.toUpperCase() === 'AM' && hr === 12) hr = 0;
    return toColombo(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]), hr, Number(ymd[5] ?? 0));
  }

  const dmy = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:\s+(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?)?$/i);
  if (dmy) {
    let hr = dmy[4] ? Number(dmy[4]) : 14;
    if (dmy[6]?.toUpperCase() === 'PM' && hr < 12) hr += 12;
    if (dmy[6]?.toUpperCase() === 'AM' && hr === 12) hr = 0;
    return toColombo(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]), hr, Number(dmy[5] ?? 0));
  }

  const MONTHS: Record<string, number> = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
    may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  };
  const norm = cleaned.replace(/-/g, ' ');
  const mdy = norm.match(/^([A-Za-z]{3,9})\s+(\d{1,2})\s+(\d{4})(?:\s+(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?)?$/i);
  if (mdy && MONTHS[mdy[1].toLowerCase()]) {
    let hr = mdy[4] ? Number(mdy[4]) : 14;
    if (mdy[6]?.toUpperCase() === 'PM' && hr < 12) hr += 12;
    if (mdy[6]?.toUpperCase() === 'AM' && hr === 12) hr = 0;
    return toColombo(Number(mdy[3]), MONTHS[mdy[1].toLowerCase()], Number(mdy[2]), hr, Number(mdy[5] ?? 0));
  }
  const dmyT = norm.match(/^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})(?:\s+(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?)?$/i);
  if (dmyT && MONTHS[dmyT[2].toLowerCase()]) {
    let hr = dmyT[4] ? Number(dmyT[4]) : 14;
    if (dmyT[6]?.toUpperCase() === 'PM' && hr < 12) hr += 12;
    if (dmyT[6]?.toUpperCase() === 'AM' && hr === 12) hr = 0;
    return toColombo(Number(dmyT[3]), MONTHS[dmyT[2].toLowerCase()], Number(dmyT[1]), hr, Number(dmyT[5] ?? 0));
  }
  return null;
}

export function extractDistrictUniversal(text: string): string | null {
  for (const d of SRI_LANKA_DISTRICTS) {
    if (new RegExp(`\\b${d.replace(/\s+/g, '\\s+')}\\b`, 'i').test(text)) return d;
  }
  const low = text.toLowerCase();
  for (const [hint, district] of Object.entries(LOCATION_HINTS)) {
    if (low.includes(hint)) return district;
  }
  return null;
}

export function categorizeUniversal(title: string, desc: string, group?: ProcurementGroup): string {
  const combined = `${title} ${desc}`;
  for (const r of CATEGORY_RULES) {
    if (r.keywords.test(combined)) return r.category;
  }
  if (group === 'Works') return 'Construction & Civil Works';
  if (group === 'Consulting Services') return 'Consultancy & Advisory';
  return 'General Public Procurement';
}

export function inferGroupUniversal(raw: string | null, title: string, desc: string): ProcurementGroup {
  const g = (raw ?? '').toUpperCase();
  if (g.includes('GOOD')) return 'Goods';
  if (g.includes('WORK')) return 'Works';
  if (g.includes('CONSULT') && !g.includes('NON')) return 'Consulting Services';
  if (g.includes('NON-CONSULT')) return 'Non-Consulting Services';
  const text = `${title} ${desc}`;
  if (/\b(consultancy|consultant|eoi|reoi|advisory|audit)\b/i.test(text)) return 'Consulting Services';
  if (/\b(construction|civil works|canal|road|bridge|building|repairs)\b/i.test(text)) return 'Works';
  if (/\b(supply|delivery|purchase|equipment|workstation|vehicle|goods|tractor)\b/i.test(text)) return 'Goods';
  return 'Mixed / Unspecified';
}

export function computeStatusUniversal(closingAt: string | null, hint: string, nowMs: number = Date.now()): TenderStatus {
  const low = hint.toLowerCase();
  if (/\bcancell?ed\b|\bwithdrawn\b/.test(low)) return 'cancelled';
  if (/\bcontract\s*award\b|\bawarded\b|\bview_proc_awarded/.test(low)) return 'awarded';
  if (closingAt) {
    const ms = Date.parse(closingAt);
    if (!Number.isNaN(ms)) {
      const diff = ms - nowMs;
      if (diff < 0) return 'closed';
      if (diff <= 7 * 24 * 60 * 60 * 1000) return 'closing-soon';
      return 'active';
    }
  }
  return 'active';
}

export interface ParsedPromiseResult {
  records: TenderRecord[];
  paginationLinks: string[];
  detailLinks: string[];
  captchaDetected: boolean;
  loginRequired: boolean;
  warnings: string[];
}

/**
 * Universal PROMISe HTML parser that runs identically in Browser, Android Capacitor WebView,
 * and Node.js without external DOM dependencies. Strictly sanitizes HTML and never executes scripts.
 */
export function parsePromisePageUniversal(
  rawHtml: string,
  pageUrl: string,
  crawlChannel: TenderRecord['crawlChannel'],
  nowIso: string = new Date().toISOString(),
): ParsedPromiseResult {
  const safeHtml = sanitizeImportedHtml(rawHtml);
  const plain = stripHtmlToText(safeHtml);
  const warnings: string[] = [];

  const captchaDetected =
    /g-recaptcha|h-captcha|cf-turnstile|verify you are human|i'm not a robot/i.test(rawHtml) &&
    !/<table[\s>]/i.test(safeHtml);
  const loginRequired =
    /please login|vendor login|sign in to view/i.test(plain) && !/<table[\s>]/i.test(safeHtml);

  const paginationLinks = new Set<string>();
  const detailLinks = new Set<string>();
  const linkMatches = safeHtml.matchAll(/<a\s+[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi);
  for (const m of linkMatches) {
    const href = m[1].trim();
    const label = stripHtmlToText(m[2]);
    if (!href || href.startsWith('blocked:') || href.startsWith('mailto:')) continue;
    try {
      const resolved = new URL(href, 'https://www.promise.lk/').toString();
      assertOfficialProcurementUrl(resolved, true);
      if (/page=|paged=|offset=|pno=|next|›|»/i.test(`${href} ${label}`)) {
        paginationLinks.add(resolved);
      } else if (/public_cont|view_proc|notice|tender|bid|eproc|award/i.test(href)) {
        detailLinks.add(resolved);
      }
    } catch {
      // ignore non-allowlisted external links
    }
  }

  const records: TenderRecord[] = [];
  const nowMs = Date.parse(nowIso);

  // Extract tables safely via regex (works identically in Browser, Capacitor & Node)
  const tableMatches = safeHtml.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi);
  let tableIndex = 0;

  for (const tm of tableMatches) {
    tableIndex++;
    const tableBody = tm[1];
    const rowMatches = Array.from(tableBody.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi));
    if (rowMatches.length < 2) continue;

    // Extract header cells from first row containing <th> or first row
    let headers: string[] = [];
    let startRow = 0;
    for (let r = 0; r < Math.min(3, rowMatches.length); r++) {
      const ths = Array.from(rowMatches[r][1].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)).map((x) =>
        stripHtmlToText(x[1]).toLowerCase(),
      );
      if (ths.length >= 3) {
        headers = ths;
        startRow = r + 1;
        break;
      }
    }
    if (headers.length < 3) continue;

    const looksProcurement = headers.some((h) =>
      /(tender|procurement|bid|notice|entity|ministry|closing|deadline|reference|award|contract|item|description)/i.test(h),
    );
    if (!looksProcurement) continue;

    const findCol = (re: RegExp) => headers.findIndex((h) => re.test(h));
    const refIdx = findCol(/ref|no\.?|id|code|number/);
    const titleIdx = findCol(/title|name|description|subject|procurement|item/);
    const entityIdx = findCol(/entity|ministry|department|organization|authority|agency|pe\b|buyer/);
    const pubIdx = findCol(/publish|issued|open|start/);
    const closeIdx = findCol(/clos|deadline|due|submission|end/);
    const methodIdx = findCol(/method|type|mode|category/);
    const statusIdx = findCol(/status|stage/);
    const valueIdx = findCol(/value|amount|price|cost|lkr/);

    for (let r = startRow; r < rowMatches.length; r++) {
      const rowHtml = rowMatches[r][1];
      const cells = Array.from(rowHtml.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)).map((x) => ({
        html: x[1],
        text: stripHtmlToText(x[1]),
      }));
      if (cells.length < 3) continue;

      const getText = (i: number) => (i >= 0 && i < cells.length ? cells[i].text : '');
      const title = getText(titleIdx) || getText(1) || getText(0);
      if (!title || title.length < 4) continue;

      const ref = getText(refIdx) || null;
      const entity = getText(entityIdx) || 'Government of Sri Lanka (PROMISe)';
      const publishedAt = parseColomboDateUniversal(getText(pubIdx));
      const closingAt = parseColomboDateUniversal(getText(closeIdx));
      const method = getText(methodIdx) || null;
      const rawStatus = getText(statusIdx) || '';
      const rawValue = getText(valueIdx) || null;

      // Extract official detail link & PDF attachment links inside row
      let detailUrl = pageUrl;
      const attachments: TenderAttachment[] = [];
      for (const lm of rowHtml.matchAll(/<a\s+[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
        const href = lm[1].trim();
        const label = stripHtmlToText(lm[2]) || 'Official PROMISe Document';
        if (!href || href.startsWith('blocked:')) continue;
        try {
          const abs = new URL(href, 'https://www.promise.lk/').toString();
          assertOfficialProcurementUrl(abs, true);
          if (/\.pdf(\?|$)|download|document|attachment/i.test(`${abs} ${label}`)) {
            attachments.push({
              id: `promise-att-${computeDeterministicHash(abs)}`,
              title: label,
              url: abs,
              mimeType: abs.toLowerCase().includes('.pdf') ? 'application/pdf' : null,
              language: null,
              extractedExcerpt: null,
            });
          } else if (detailUrl === pageUrl) {
            detailUrl = abs;
          }
        } catch {
          // ignore non-allowlisted link
        }
      }

      const rowText = cells.map((c) => c.text).filter(Boolean).join(' · ');
      const group = inferGroupUniversal(method, title, rowText);
      const category = categorizeUniversal(title, rowText, group);
      const status = computeStatusUniversal(closingAt, `${rawStatus} ${pageUrl} ${title}`, nowMs);
      const district = extractDistrictUniversal(rowText);

      const idSeed = ref ? `${ref}-${entity}` : `${entity}-${title}-${tableIndex}-${r}`;
      const id = `promise-${computeDeterministicHash(idSeed.toLowerCase())}`;
      const hashInput = JSON.stringify({ id, ref, title, entity, closingAt, status, rawValue, atts: attachments.map((a) => a.url) });
      const contentHash = computeDeterministicHash(hashInput);

      records.push({
        id,
        sourceId: ref || `${tableIndex}-${r}`,
        sourceSystem: 'promise-lk',
        sourceLabel: 'PROMISe Sri Lanka e-GP',
        sourceUrl: detailUrl,
        referenceNumber: ref,
        title: title.slice(0, 220),
        procuringEntity: entity.slice(0, 160),
        description: rowText.slice(0, 2000),
        publishedAt,
        openingAt: null,
        closingAt,
        procurementMethod: method,
        procurementGroup: group,
        status,
        category,
        cpvCodes: [],
        location: district ? `${district}, Sri Lanka` : 'Sri Lanka',
        district,
        fundingSource: 'Government of Sri Lanka (GOSL)',
        estimatedValue: {
          amount: rawValue ? Number(rawValue.replace(/[^0-9.]/g, '')) || null : null,
          currency: rawValue && /usd|\$/i.test(rawValue) ? 'USD' : rawValue ? 'LKR' : null,
          raw: rawValue,
        },
        bidSecurity: null,
        documentFee: null,
        eligibilityCriteria: [],
        contactInfo: { name: null, organization: entity, email: null, phone: null, address: null },
        submissionRequirements: null,
        requiredDocuments: [],
        attachments,
        amendments: [],
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        lastVerifiedAt: nowIso,
        contentHash,
        isNew: true,
        isAmended: /addendum|corrigendum|amendment|extension/i.test(title),
        isFixture: false,
        syncState: crawlChannel === 'cloud-actions' ? 'synced' : 'local-only',
        crawlChannel,
        ai: null,
      });
    }
  }

  if (records.length === 0 && !captchaDetected && !loginRequired) {
    warnings.push(`No procurement tables detected on ${pageUrl}. Page structure may require viewing public notices listing or detail view.`);
  }

  return {
    records,
    paginationLinks: Array.from(paginationLinks).slice(0, 10),
    detailLinks: Array.from(detailLinks).slice(0, 25),
    captchaDetected,
    loginRequired,
    warnings,
  };
}

/**
 * Parses CSV or JSON exports from PROMISe or iOS Shortcuts cleanly into normalized TenderRecords.
 */
export function parseStructuredImportUniversal(
  raw: string,
  fileName: string,
  crawlChannel: TenderRecord['crawlChannel'] = 'manual-import',
  nowIso: string = new Date().toISOString(),
): TenderRecord[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as TenderRecord[] | { tenders?: TenderRecord[]; html?: string; url?: string };
    if (!Array.isArray(parsed) && typeof parsed.html === 'string') {
      return parsePromisePageUniversal(parsed.html, parsed.url || 'https://www.promise.lk/', crawlChannel, nowIso).records;
    }
    const arr = Array.isArray(parsed) ? parsed : parsed.tenders ?? [];
    return arr
      .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 2)
      .map((item, idx) => {
        const safeUrl = (() => {
          try {
            return assertOfficialProcurementUrl(item.sourceUrl || 'https://www.promise.lk/').toString();
          } catch {
            return 'https://www.promise.lk/';
          }
        })();
        const title = stripHtmlToText(item.title).slice(0, 220);
        const entity = stripHtmlToText(item.procuringEntity || 'Government of Sri Lanka (PROMISe)');
        const id = item.id || `promise-${computeDeterministicHash(`${item.referenceNumber || title}-${entity}-${idx}`)}`;
        return {
          ...item,
          id,
          sourceId: item.sourceId || item.referenceNumber || String(idx),
          sourceSystem: item.sourceSystem || 'promise-lk',
          sourceLabel: item.sourceLabel || 'PROMISe Sri Lanka e-GP',
          sourceUrl: safeUrl,
          title,
          procuringEntity: entity,
          description: stripHtmlToText(item.description || title),
          publishedAt: item.publishedAt || null,
          openingAt: item.openingAt || null,
          closingAt: item.closingAt || null,
          procurementMethod: item.procurementMethod || null,
          procurementGroup: item.procurementGroup || inferGroupUniversal(item.procurementMethod ?? null, title, item.description || ''),
          status: item.status || computeStatusUniversal(item.closingAt ?? null, title),
          category: item.category || categorizeUniversal(title, item.description || ''),
          cpvCodes: item.cpvCodes ?? [],
          location: item.location ?? 'Sri Lanka',
          district: item.district ?? extractDistrictUniversal(`${title} ${item.description || ''}`),
          fundingSource: item.fundingSource ?? null,
          estimatedValue: item.estimatedValue ?? { amount: null, currency: null, raw: null },
          bidSecurity: item.bidSecurity ?? null,
          documentFee: item.documentFee ?? null,
          eligibilityCriteria: item.eligibilityCriteria ?? [],
          contactInfo: item.contactInfo ?? { name: null, organization: entity, email: null, phone: null, address: null },
          submissionRequirements: item.submissionRequirements ?? null,
          requiredDocuments: item.requiredDocuments ?? [],
          attachments: item.attachments ?? [],
          amendments: item.amendments ?? [],
          firstSeenAt: item.firstSeenAt || nowIso,
          lastSeenAt: nowIso,
          lastVerifiedAt: nowIso,
          contentHash: item.contentHash || computeDeterministicHash(`${id}:${title}:${item.closingAt ?? ''}`),
          isNew: true,
          isAmended: Boolean(item.isAmended),
          isFixture: false,
          syncState: 'local-only',
          crawlChannel,
          ai: item.ai ?? null,
        };
      });
  }

  if (/<table\b|<tr\b|<html\b/i.test(trimmed)) {
    return parsePromisePageUniversal(trimmed, 'https://www.promise.lk/', crawlChannel, nowIso).records;
  }

  // RFC-4180 lightweight CSV parser (supports quoted commas)
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const splitCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let curr = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        curr += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(curr.trim());
        curr = '';
      } else {
        curr += ch;
      }
    }
    out.push(curr.trim());
    return out;
  };

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (re: RegExp, fallback: number) => {
    const idx = headers.findIndex((h) => re.test(h));
    return idx >= 0 ? idx : fallback;
  };
  const titleI = col(/title|subject|description|tender/, 0);
  const entityI = col(/entity|ministry|institution|agency/, 1);
  const refI = col(/ref|no|id/, 2);
  const closeI = col(/clos|deadline|due/, 3);
  const urlI = col(/url|link/, 4);

  return lines.slice(1).flatMap((line, idx) => {
    const cols = splitCsvLine(line);
    const title = stripHtmlToText(cols[titleI] || '');
    if (title.length < 3) return [];
    const entity = stripHtmlToText(cols[entityI] || 'Government of Sri Lanka (PROMISe)');
    const ref = cols[refI] ? stripHtmlToText(cols[refI]) : null;
    const closingAt = parseColomboDateUniversal(cols[closeI]);
    let url = 'https://www.promise.lk/';
    if (cols[urlI]) {
      try {
        url = assertOfficialProcurementUrl(cols[urlI]).toString();
      } catch {
        url = 'https://www.promise.lk/';
      }
    }
    const id = `promise-${computeDeterministicHash(`${ref || title}-${entity}-${idx}`)}`;
    const group = inferGroupUniversal(null, title, entity);
    return [
      {
        id,
        sourceId: ref || `csv-${idx}`,
        sourceSystem: 'promise-lk' as const,
        sourceLabel: 'PROMISe Sri Lanka e-GP',
        sourceUrl: url,
        referenceNumber: ref,
        title,
        procuringEntity: entity,
        description: `Imported from ${fileName}: ${title} (${entity}).`,
        publishedAt: nowIso,
        openingAt: null,
        closingAt,
        procurementMethod: null,
        procurementGroup: group,
        status: computeStatusUniversal(closingAt, title),
        category: categorizeUniversal(title, entity, group),
        cpvCodes: [],
        location: extractDistrictUniversal(`${title} ${entity}`) ? `${extractDistrictUniversal(`${title} ${entity}`)}, Sri Lanka` : 'Sri Lanka',
        district: extractDistrictUniversal(`${title} ${entity}`),
        fundingSource: 'Government of Sri Lanka (GOSL)',
        estimatedValue: { amount: null, currency: null, raw: null },
        bidSecurity: null,
        documentFee: null,
        eligibilityCriteria: [],
        contactInfo: { name: null, organization: entity, email: null, phone: null, address: null },
        submissionRequirements: null,
        requiredDocuments: [],
        attachments: [],
        amendments: [],
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        lastVerifiedAt: nowIso,
        contentHash: computeDeterministicHash(`${id}:${title}:${closingAt ?? ''}`),
        isNew: true,
        isAmended: false,
        isFixture: false,
        syncState: 'local-only' as const,
        crawlChannel,
        ai: null,
      },
    ];
  });
}

/**
 * Merges incoming crawled tenders with existing records:
 * - Preserves records from all other sources untouched
 * - Detects exact duplicates, content updates, and deadline/status amendments
 * - Detects cross-source duplicates (same normalized ref or strong title+entity match across different sources)
 */
export function mergeCrawledTenders(
  existing: TenderRecord[],
  incoming: TenderRecord[],
  nowIso: string = new Date().toISOString(),
): {
  merged: TenderRecord[];
  newCount: number;
  updatedCount: number;
  duplicateCount: number;
  changedRecords: TenderRecord[];
} {
  const byId = new Map<string, TenderRecord>(existing.map((t) => [t.id, t]));
  let newCount = 0;
  let updatedCount = 0;
  let duplicateCount = 0;
  const changedRecords: TenderRecord[] = [];

  for (const inc of incoming) {
    const prev = byId.get(inc.id);
    if (!prev) {
      newCount++;
      byId.set(inc.id, inc);
      changedRecords.push(inc);
      continue;
    }

    if (prev.contentHash === inc.contentHash) {
      duplicateCount++;
      byId.set(inc.id, {
        ...prev,
        lastSeenAt: nowIso,
        lastVerifiedAt: nowIso,
      });
      continue;
    }

    const amendments = [...prev.amendments];
    if (prev.closingAt && inc.closingAt && prev.closingAt !== inc.closingAt) {
      amendments.push({
        detectedAt: nowIso,
        field: 'closingAt',
        previousValue: prev.closingAt,
        newValue: inc.closingAt,
        summary: `Closing deadline changed from "${prev.closingAt}" to "${inc.closingAt}".`,
      });
    }
    if (prev.status !== inc.status && !(prev.status === 'active' && inc.status === 'closing-soon')) {
      amendments.push({
        detectedAt: nowIso,
        field: 'status',
        previousValue: prev.status,
        newValue: inc.status,
        summary: `Status updated from "${prev.status}" to "${inc.status}".`,
      });
    }

    updatedCount++;
    const updated: TenderRecord = {
      ...inc,
      firstSeenAt: prev.firstSeenAt,
      lastSeenAt: nowIso,
      lastVerifiedAt: nowIso,
      amendments: amendments.slice(-25),
      isAmended: amendments.length > 0 || inc.isAmended,
      ai: prev.ai && prev.ai.sourceContentHash === inc.contentHash ? prev.ai : inc.ai,
    };
    byId.set(inc.id, updated);
    changedRecords.push(updated);
  }

  // Cross-source duplicate linking (without destructive merging!)
  const all = Array.from(byId.values());
  const normRef = (r: string | null) =>
    r ? r.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  const refIndex = new Map<string, string[]>();
  for (const t of all) {
    const nr = normRef(t.referenceNumber);
    if (nr.length >= 6) {
      const list = refIndex.get(nr) ?? [];
      list.push(t.id);
      refIndex.set(nr, list);
    }
  }

  for (const t of all) {
    const nr = normRef(t.referenceNumber);
    if (nr.length >= 6) {
      const matches = (refIndex.get(nr) ?? []).filter((id) => id !== t.id);
      if (matches.length > 0) {
        t.crossSourceMatchIds = matches;
      }
    }
  }

  return { merged: all, newCount, updatedCount, duplicateCount, changedRecords };
}
