import crypto from 'node:crypto';
import type {
  ProcurementGroup,
  TenderAmendment,
  TenderRecord,
  TenderStatus,
} from '../../src/types/tender.ts';

export const ALLOWED_INGEST_HOSTS = new Set([
  'www.promise.lk',
  'promise.lk',
  'www.treasury.gov.lk',
  'treasury.gov.lk',
  'search.worldbank.org',
  'projects.worldbank.org',
]);

export const USER_AGENT =
  'TenderLK-ProcurementMonitor/1.0 (+https://github.com/jayasahan/tender-lk; Sri Lanka Public Procurement Intelligence)';

const hostLastRequestMs = new Map<string, number>();

export function assertSafeOfficialUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Blocked non-HTTPS URL: ${rawUrl}`);
  }
  if (!ALLOWED_INGEST_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Blocked non-allowlisted host: ${parsed.hostname}`);
  }
  return parsed;
}

export async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export interface RetryFetchOptions {
  timeoutMs?: number;
  maxRetries?: number;
  minIntervalMs?: number;
  headers?: Record<string, string>;
}

export async function retryFetch(
  url: string,
  options: RetryFetchOptions = {},
): Promise<Response> {
  const parsed = assertSafeOfficialUrl(url);
  const timeoutMs = options.timeoutMs ?? 15000;
  const maxRetries = options.maxRetries ?? 2;
  const minIntervalMs = options.minIntervalMs ?? 350;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const lastTs = hostLastRequestMs.get(parsed.hostname) ?? 0;
    const waitMs = Math.max(0, minIntervalMs - (Date.now() - lastTs));
    if (waitMs > 0) await sleep(waitMs);
    hostLastRequestMs.set(parsed.hostname, Date.now());

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/json,application/pdf,*/*;q=0.8',
          ...(options.headers ?? {}),
        },
        redirect: 'follow',
      });
      clearTimeout(timer);
      if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
        return response;
      }
      lastError = new Error(`HTTP ${response.status} ${response.statusText}`);
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }

    if (attempt < maxRetries) {
      const backoff = Math.min(8000, 600 * Math.pow(2, attempt) + Math.floor(Math.random() * 250));
      await sleep(backoff);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export function stripHtml(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Parses common Sri Lankan & ISO date strings into UTC ISO 8601.
 * Ambiguous dates without timezone are interpreted in Asia/Colombo (+05:30).
 */
export function parseDateToIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/(\d+)(st|nd|rd|th)\b/gi, '$1')
    .replace(/\b(SRI|SL|LKT|Sri Lanka|Local)\s*Time\b/gi, '')
    .replace(/\bhrs\.?\b/gi, '')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  // Already ISO with timezone
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i.test(cleaned)) {
    const d = new Date(cleaned);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  // YYYY-MM-DD or YYYY/MM/DD with optional HH:MM
  const ymd = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?)?$/i);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    let hour = ymd[4] ? Number(ymd[4]) : 14; // default 14:00 Colombo if date-only closing
    const minute = ymd[5] ? Number(ymd[5]) : 0;
    const ampm = ymd[6]?.toUpperCase();
    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    const isoColombo = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`;
    const d = new Date(isoColombo);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmy = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?)?$/i);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      let hour = dmy[4] ? Number(dmy[4]) : 14;
      const minute = dmy[5] ? Number(dmy[5]) : 0;
      const ampm = dmy[6]?.toUpperCase();
      if (ampm === 'PM' && hour < 12) hour += 12;
      if (ampm === 'AM' && hour === 12) hour = 0;
      const isoColombo = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`;
      const d = new Date(isoColombo);
      return Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
  }

  const MONTHS: Record<string, number> = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
  };

  const toColomboIso = (year: number, month: number, day: number, hStr?: string, mStr?: string, ampm?: string): string | null => {
    if (year < 2018 || year > 2035 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    let hour = hStr ? Number(hStr) : 14;
    const minute = mStr ? Number(mStr) : 0;
    const ap = ampm?.toUpperCase();
    if (ap === 'PM' && hour < 12) hour += 12;
    if (ap === 'AM' && hour === 12) hour = 0;
    const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  };

  const normalizedMonth = cleaned.replace(/-/g, ' ');

  // "Dec 15 2026 07:28 AM" or "December 15 2026"
  const mdyText = normalizedMonth.match(
    /^([A-Za-z]{3,9})\s+(\d{1,2})\s+(\d{4})(?:\s+(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?)?$/i,
  );
  if (mdyText) {
    const mon = MONTHS[mdyText[1].toLowerCase()];
    if (mon) {
      return toColomboIso(Number(mdyText[3]), mon, Number(mdyText[2]), mdyText[4], mdyText[5], mdyText[6]);
    }
  }

  // "16 Dec 2026" or "15 January 2027 10:30 AM"
  const dmyText = normalizedMonth.match(
    /^(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})(?:\s+(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?)?$/i,
  );
  if (dmyText) {
    const mon = MONTHS[dmyText[2].toLowerCase()];
    if (mon) {
      return toColomboIso(Number(dmyText[3]), mon, Number(dmyText[1]), dmyText[4], dmyText[5], dmyText[6]);
    }
  }

  const parsedMs = Date.parse(normalizedMonth);
  if (!Number.isNaN(parsedMs)) {
    const d = new Date(parsedMs);
    if (d.getUTCFullYear() >= 2018 && d.getUTCFullYear() <= 2035) {
      return d.toISOString();
    }
  }

  return null;
}

export function getColomboParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateStr: string;
} {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Colombo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const hour = Number(parts.hour === '24' ? '0' : parts.hour);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

export function getCurrentColomboSlot(date: Date = new Date()): {
  slot: 'morning' | 'midday' | 'evening';
  slotLabel: string;
} {
  const { hour } = getColomboParts(date);
  if (hour < 11) return { slot: 'morning', slotLabel: 'Morning Digest (08:00 LKT)' };
  if (hour < 16) return { slot: 'midday', slotLabel: 'Midday Digest (12:00 LKT)' };
  return { slot: 'evening', slotLabel: 'Evening Digest (18:00 LKT)' };
}

export function getNextScheduledColomboIso(now: Date = new Date()): string {
  const { year, month, day, hour, minute } = getColomboParts(now);
  const slots = [8, 12, 18];
  const currentMins = hour * 60 + minute;
  const nextSlot = slots.find((h) => h * 60 > currentMins);
  if (nextSlot !== undefined) {
    const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(nextSlot).padStart(2, '0')}:00:00+05:30`;
    return new Date(iso).toISOString();
  }
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const t = getColomboParts(tomorrow);
  const iso = `${String(t.year).padStart(4, '0')}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}T08:00:00+05:30`;
  return new Date(iso).toISOString();
}

const SRI_LANKA_DISTRICTS = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Monaragala',
  'Ratnapura',
  'Kegalle',
];

const LOCATION_HINTS: Record<string, string> = {
  katunayake: 'Gampaha',
  bandaranaike: 'Gampaha',
  battaramulla: 'Colombo',
  sethsiripaya: 'Colombo',
  dehiwala: 'Colombo',
  maharagama: 'Colombo',
  nugegoda: 'Colombo',
  pelawatte: 'Colombo',
  pelawatta: 'Colombo',
  moratuwa: 'Colombo',
  kotte: 'Colombo',
  peradeniya: 'Kandy',
  negombo: 'Gampaha',
  trinco: 'Trincomalee',
};

export function extractSriLankaDistrict(text: string): string | null {
  if (!text) return null;
  for (const district of SRI_LANKA_DISTRICTS) {
    const regex = new RegExp(`\\b${district.replace(/\s+/g, '\\s+')}\\b`, 'i');
    if (regex.test(text)) return district;
  }
  const lower = text.toLowerCase();
  for (const [hint, district] of Object.entries(LOCATION_HINTS)) {
    if (lower.includes(hint)) return district;
  }
  return null;
}

const CATEGORY_RULES: { category: string; keywords: RegExp; cpvPrefix: string }[] = [
  {
    category: 'ICT & Digital Systems',
    keywords: /\b(software|it |ict|computer|server|workstation|cyber|malware|network|digital|cloud|e-gp|erp|website|hardware|laptop|printer|data center|scada|smart meter)\b/i,
    cpvPrefix: '72000000',
  },
  {
    category: 'Medical & Pharmaceuticals',
    keywords: /\b(hospital|medical|health|pharma|drug|medicine|clinical|laboratory|surgical|diagnostic|vaccine|ambulance|patient|healthcare)\b/i,
    cpvPrefix: '33000000',
  },
  {
    category: 'Construction & Civil Works',
    keywords: /\b(construction|civil works|road|highway|bridge|building|canal|flood|irrigation|rehabilitation|concrete|drainage|dam|renovation|earthworks|culvert|water supply)\b/i,
    cpvPrefix: '45000000',
  },
  {
    category: 'Transport, Aviation & Fleet',
    keywords: /\b(airline|aircraft|airport|tractor|vehicle|bus|railway|locomotive|port|shipping|vessel|tyre|tire|fleet|transport|baggage|forklift)\b/i,
    cpvPrefix: '34000000',
  },
  {
    category: 'Energy, Power & Utilities',
    keywords: /\b(electricity|solar|power|transformer|generator|fuel|petroleum|gas|battery|grid|renewable|substation|cables|energy)\b/i,
    cpvPrefix: '09000000',
  },
  {
    category: 'Consultancy & Advisory',
    keywords: /\b(consultancy|consultant|advisory|audit|forensic|feasibility|independent verification|eoi|expression of interest|rfp|study|design and supervision|technical assistance)\b/i,
    cpvPrefix: '79000000',
  },
  {
    category: 'Agriculture, Fisheries & Environment',
    keywords: /\b(agriculture|fertilizer|seed|fisheries|forestry|climate|environment|waste|recycling|livestock|crop|plantation)\b/i,
    cpvPrefix: '03000000',
  },
  {
    category: 'Industrial Machinery & Equipment',
    keywords: /\b(machinery|machine|pump|compressor|equipment|printing|sensor|instrument|crane|excavator|tool|boiler)\b/i,
    cpvPrefix: '42000000',
  },
  {
    category: 'Office Supplies, Uniforms & Furniture',
    keywords: /\b(stationery|paper|furniture|uniform|textile|chair|desk|toner|consumables|gloves|safety gear)\b/i,
    cpvPrefix: '30000000',
  },
  {
    category: 'Security, Insurance & General Services',
    keywords: /\b(security service|janitorial|cleaning|insurance|catering|maintenance|facility|logistics|courier|event)\b/i,
    cpvPrefix: '79900000',
  },
];

export function categorizeTender(
  title: string,
  description: string,
  procurementGroup?: ProcurementGroup,
): { category: string; suggestedCpv: string[] } {
  const combined = `${title} ${description}`;
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.test(combined)) {
      return { category: rule.category, suggestedCpv: [] };
    }
  }
  if (procurementGroup === 'Works') {
    return { category: 'Construction & Civil Works', suggestedCpv: [] };
  }
  if (procurementGroup === 'Consulting Services') {
    return { category: 'Consultancy & Advisory', suggestedCpv: [] };
  }
  return { category: 'General Public Procurement', suggestedCpv: [] };
}

export function inferProcurementGroup(
  rawGroup: string | null | undefined,
  title: string,
  description: string,
): ProcurementGroup {
  const g = (rawGroup ?? '').toUpperCase().trim();
  if (g === 'GO' || g === 'GOODS' || g.includes('GOOD')) return 'Goods';
  if (g === 'CW' || g === 'WORKS' || g.includes('WORK')) return 'Works';
  if (g === 'CS' || g.includes('CONSULT')) return 'Consulting Services';
  if (g === 'NCS' || g.includes('NON-CONSULT')) return 'Non-Consulting Services';

  const text = `${title} ${description}`;
  if (/\b(consultancy|consultant|expression of interest|reoi|eoi|advisory|forensic audit)\b/i.test(text)) {
    return 'Consulting Services';
  }
  if (/\b(construction|civil works|rehabilitation|canal|road|bridge|building|repairs)\b/i.test(text)) {
    return 'Works';
  }
  if (/\b(supply|delivery|purchase|procurement of|equipment|tractor|workstation|vehicle|goods)\b/i.test(text)) {
    return 'Goods';
  }
  return 'Mixed / Unspecified';
}

export interface ExtractedNoticeFacts {
  referenceNumber: string | null;
  closingAt: string | null;
  openingAt: string | null;
  bidSecurity: string | null;
  documentFee: string | null;
  estimatedValueRaw: string | null;
  estimatedValueAmount: number | null;
  estimatedValueCurrency: string | null;
  fundingSource: string | null;
  email: string | null;
  phone: string | null;
  submissionRequirements: string | null;
  eligibilityCriteria: string[];
  requiredDocuments: string[];
}

export function extractFactsFromNoticeText(text: string): ExtractedNoticeFacts {
  const normalized = text.replace(/\r\n/g, '\n');

  // Reference number
  const refPatterns = [
    /(?:IFB|IFQ|RFP|ICB|NCB|Tender|Bid|Contract|Procurement)\s*(?:Reference\s*)?(?:No\.?|Number|#)\s*[:\-–]?\s*([A-Z0-9][A-Z0-9/_().\- ]{3,45})/i,
    /\(([A-Z]{2,8}\/[A-Z0-9/_-]{3,30})\)/,
  ];
  let referenceNumber: string | null = null;
  for (const pat of refPatterns) {
    const m = normalized.match(pat);
    if (m && m[1]) {
      let candidate = m[1].trim().replace(/[.,;]+$/, '');
      if (candidate.endsWith(')') && !candidate.includes('(')) {
        candidate = candidate.slice(0, -1).trim();
      }
      if (candidate.length >= 4 && candidate.length <= 50 && /\d/.test(candidate)) {
        referenceNumber = candidate;
        break;
      }
    }
  }

  // Closing date / deadline
  let closingAt: string | null = null;
  const deadlinePatterns = [
    /(?:closing\s*date(?:\s*(?:&|and)\s*time)?|deadline\s*(?:for\s*submission)?|submitted?\s*on\s*or\s*before|received?\s*on\s*or\s*before|bids?\s*must\s*be\s*delivered[^.\n]{0,60}?on\s*or\s*before|last\s*date\s*of\s*(?:bid\s*)?submission)\s*[:\-–]?\s*([^\n.;]{6,70})/i,
    /(?:before|by)\s+(\d{1,2}[:.]\d{2}\s*(?:a\.?m\.?|p\.?m\.?|hrs?)?\s*(?:on\s*)?\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+\d{4})/i,
    /(?:before|by)\s+(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+\s+\d{4}(?:\s+(?:at|before)?\s*\d{1,2}[:.]\d{2}\s*(?:a\.?m\.?|p\.?m\.?|hrs?)?)?)/i,
  ];
  for (const pat of deadlinePatterns) {
    const m = normalized.match(pat);
    if (m && m[1]) {
      const dateSegment = m[1]
        .replace(/\b(at|on)\b/gi, ' ')
        .replace(/(\d{1,2})\.(\d{2})\s*(a\.?m\.?|p\.?m\.?|hrs?)/gi, '$1:$2 $3')
        .replace(/a\.m\./gi, 'AM')
        .replace(/p\.m\./gi, 'PM');
      // Try extracting date + time inside the captured phrase
      const dateMatch = dateSegment.match(
        /(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}\s+\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?\s*,?\s*\d{4})/i,
      );
      if (dateMatch) {
        const timeMatch = dateSegment.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
        const combined = timeMatch ? `${dateMatch[1]} ${timeMatch[1]}` : dateMatch[1];
        const parsed = parseDateToIso(combined);
        if (parsed) {
          closingAt = parsed;
          break;
        }
      }
    }
  }

  // Opening date
  let openingAt: string | null = null;
  const openMatch = normalized.match(
    /(?:bid\s*opening|opened\s*(?:publicly\s*)?on)\s*[:\-–]?\s*([^\n.;]{6,70})/i,
  );
  if (openMatch && openMatch[1]) {
    const dm = openMatch[1].match(
      /(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}\s+\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?\s*,?\s*\d{4})/i,
    );
    if (dm) openingAt = parseDateToIso(dm[1]);
  }

  // Bid security
  const bidSecMatch = normalized.match(
    /(?:bid\s*security|bid\s*bond)[^.\n]{0,120}?((?:LKR|Rs\.?|USD|US\$|\$)\s?[\d,]+(?:\.\d{1,2})?(?:\s*(?:million|Mn|Bn))?)/i,
  );
  const bidSecurity = bidSecMatch ? normalizeWhitespace(bidSecMatch[1]) : null;

  // Document fee
  const docFeeMatch = normalized.match(
    /(?:non[- ]?refundable\s*(?:fee|deposit|payment)|bidding\s*document\s*fee|tender\s*fee)[^.\n]{0,100}?((?:LKR|Rs\.?|USD|US\$|\$)\s?[\d,]+(?:\.\d{1,2})?)/i,
  );
  const documentFee = docFeeMatch ? normalizeWhitespace(docFeeMatch[1]) : null;

  // Estimated / contract value
  let estimatedValueRaw: string | null = null;
  let estimatedValueAmount: number | null = null;
  let estimatedValueCurrency: string | null = null;
  const valMatch = normalized.match(
    /(?:estimated\s*(?:cost|value|contract\s*value)|signed\s*contract\s*price|contract\s*(?:value|price|amount)|awarded\s*amount)[^.\n]{0,80}?((?:LKR|Rs\.?|USD|US\$|EUR|JPY)\s?[\d,]+(?:\.\d{1,2})?(?:\s*(?:million|Mn|billion|Bn))?)/i,
  );
  if (valMatch && valMatch[1]) {
    estimatedValueRaw = normalizeWhitespace(valMatch[1]);
    const currMatch = estimatedValueRaw.match(/^(LKR|Rs\.?|USD|US\$|EUR|JPY)/i);
    const numMatch = estimatedValueRaw.match(/([\d,]+(?:\.\d{1,2})?)/);
    if (currMatch && numMatch) {
      const c = currMatch[1].toUpperCase();
      estimatedValueCurrency = c.startsWith('RS') ? 'LKR' : c === 'US$' ? 'USD' : c;
      let amt = Number(numMatch[1].replace(/,/g, ''));
      if (/billion|\bBn\b/i.test(estimatedValueRaw)) amt *= 1_000_000_000;
      else if (/million|\bMn\b/i.test(estimatedValueRaw)) amt *= 1_000_000;
      if (Number.isFinite(amt)) estimatedValueAmount = amt;
    }
  }

  // Funding source
  let fundingSource: string | null = null;
  if (/World Bank|IBRD|IDA\b/i.test(normalized)) fundingSource = 'World Bank (IBRD/IDA)';
  else if (/Asian Development Bank|\bADB\b/i.test(normalized)) fundingSource = 'Asian Development Bank (ADB)';
  else if (/Asian Infrastructure Investment Bank|\bAIIB\b/i.test(normalized)) fundingSource = 'AIIB';
  else if (/\bJICA\b|Japan International Cooperation/i.test(normalized)) fundingSource = 'JICA';
  else if (/Government of Sri Lanka|\bGOSL\b|Consolidated Fund|Treasury/i.test(normalized)) {
    fundingSource = 'Government of Sri Lanka (GOSL)';
  }

  // Contact email & phone
  const emailMatch = normalized.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
  const phoneMatch = normalized.match(/(?:\+94|0)\s?\d{2}[\s-]?\d{3}[\s-]?\d{4}/);

  // Submission instructions
  const subMatch = normalized.match(
    /(?:bids?\s*(?:must|should|may)\s*be\s*(?:submitted|delivered|deposited|sent)[^.\n]{10,220}\.?|quotations?\s*(?:must|should|may)\s*be\s*(?:submitted|delivered|sent)[^.\n]{10,220}\.?)/i,
  );
  const submissionRequirements = subMatch ? normalizeWhitespace(subMatch[0]) : null;

  // Eligibility snippets
  const eligibilityCriteria: string[] = [];
  const eligMatches = normalized.matchAll(
    /(?:eligib(?:le|ility)|qualification|minimum\s+(?:average\s+)?annual\s+turnover|CIDA\s+grade|ICTAD|experience\s+of\s+at\s+least)[^.\n]{10,180}\./gi,
  );
  for (const em of eligMatches) {
    const line = normalizeWhitespace(em[0]);
    if (line.length >= 20 && !eligibilityCriteria.includes(line)) {
      eligibilityCriteria.push(line);
      if (eligibilityCriteria.length >= 5) break;
    }
  }

  // Required documents
  const requiredDocuments: string[] = [];
  const docKeywords = [
    ['Bid Security / Bid Bond', /\bbid\s*(?:security|bond)\b/i],
    ['Business Registration Certificate', /\bbusiness\s*registration\b/i],
    ['CIDA / ICTAD Registration Certificate', /\b(?:CIDA|ICTAD)\b/i],
    ['Audited Financial Statements', /\baudited\s*financial\b/i],
    ['Technical & Financial Proposal (Two-Envelope)', /\btwo[- ]?envelope|technical\s+(?:and|&)\s+financial\s+proposal/i],
    ['Manufacturer Authorization Letter', /\bmanufacturer['’]?s?\s*authori[sz]ation\b/i],
    ['Tax / VAT Registration Certificate', /\bVAT\s*registration|tax\s*clearance\b/i],
    ['Power of Attorney / Authorization Letter', /\bpower\s*of\s*attorney|authori[sz]ation\s*letter\b/i],
  ] as const;
  for (const [label, regex] of docKeywords) {
    if (regex.test(normalized)) requiredDocuments.push(label);
  }

  return {
    referenceNumber,
    closingAt,
    openingAt,
    bidSecurity,
    documentFee,
    estimatedValueRaw,
    estimatedValueAmount,
    estimatedValueCurrency,
    fundingSource,
    email: emailMatch ? emailMatch[0] : null,
    phone: phoneMatch ? normalizeWhitespace(phoneMatch[0]) : null,
    submissionRequirements,
    eligibilityCriteria,
    requiredDocuments,
  };
}

/**
 * Extracts structured critical procurement dates (pre-bid, site visit, clarifications,
 * bid validity, document sale end, closing & opening). Never marks mandatory unless
 * explicit wording ("mandatory" / "compulsory" / "essential") appears near the clause.
 */
export function extractCriticalDates(
  text: string,
  closingAt: string | null = null,
  openingAt: string | null = null,
  publishedAt: string | null = null,
): import('../../src/types/tender.ts').CriticalDates {
  const normalized = (text || '').replace(/\r\n/g, '\n');
  const entries: import('../../src/types/tender.ts').CriticalDateEntry[] = [];

  const extractClauseDate = (
    regex: RegExp,
  ): { iso: string; rawText: string; clause: string } | null => {
    const m = normalized.match(regex);
    if (!m?.[1]) return null;
    const rawClause = normalizeWhitespace(m[1]);
    const cleaned = rawClause
      .replace(/\b(at|on|before|up\s+to)\b/gi, ' ')
      .replace(/(\d{1,2})\.(\d{2})\s*(a\.?m\.?|p\.?m\.?|hrs?)/gi, '$1:$2 $3')
      .replace(/a\.m\./gi, 'AM')
      .replace(/p\.m\./gi, 'PM');
    const dm = cleaned.match(
      /(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9}\s+\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|[A-Za-z]{3,9}\s+\d{1,2}(?:st|nd|rd|th)?\s*,?\s*\d{4})/i,
    );
    if (!dm) return null;
    const tm = cleaned.match(/(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i);
    const iso = parseDateToIso(tm ? `${dm[1]} ${tm[1]}` : dm[1]);
    if (!iso) return null;
    return { iso, rawText: rawClause.slice(0, 120), clause: m[0] };
  };

  const preBid = extractClauseDate(
    /(?:pre[- ]?bid\s+(?:meeting|conference|briefing)[^.\n]{0,30}?(?:on|at|:|held\s+on))\s*([^\n.;]{6,90})/i,
  );
  const siteVisit = extractClauseDate(
    /(?:site\s+(?:visit|inspection)[^.\n]{0,35}?(?:on|at|:|held\s+on|arranged\s+on))\s*([^\n.;]{6,90})/i,
  );
  const clarification = extractClauseDate(
    /(?:clarification[s]?\s+(?:deadline|request|must\s+be\s+received|on\s+or\s+before)|last\s+date\s+for\s+clarification[s]?)\s*[:\-–]?\s*([^\n.;]{6,85})/i,
  );
  const docSale = extractClauseDate(
    /(?:(?:bidding|tender)\s+documents?\s+(?:can\s+be\s+(?:purchased|obtained|collected)|available)[^.\n]{0,40}?(?:until|up\s+to|till|on\s+or\s+before))\s*([^\n.;]{6,80})/i,
  );

  const validityMatch = normalized.match(/(?:bid\s+validity(?:\s+period)?|valid\s+for)\s*[:\-–]?\s*(?:a\s+period\s+of\s+)?(\d{2,3})\s*(?:calendar\s+)?days/i);
  const validityDays = validityMatch ? Number(validityMatch[1]) : null;

  const isMandatory = (clause: string | null): boolean | null => {
    if (!clause) return null;
    if (/\b(mandatory|compulsory|essential\s+requirement|failure\s+to\s+attend.*reject)/i.test(clause)) return true;
    if (/\b(optional|encouraged|recommended|not\s+mandatory)\b/i.test(clause)) return false;
    return null;
  };

  let hasMandatorySiteVisit: boolean | null = null;
  if (siteVisit) {
    const windowIdx = Math.max(0, normalized.indexOf(siteVisit.clause) - 80);
    const context = normalized.slice(windowIdx, windowIdx + siteVisit.clause.length + 120);
    hasMandatorySiteVisit = isMandatory(context);
    entries.push({
      kind: 'site-visit',
      label: 'Site Visit / Inspection',
      date: siteVisit.iso,
      rawText: siteVisit.rawText,
      mandatory: hasMandatorySiteVisit,
    });
  } else if (/\b(?:mandatory|compulsory)\s+site\s+(?:visit|inspection)\b/i.test(normalized)) {
    hasMandatorySiteVisit = true;
  }

  if (preBid) {
    const windowIdx = Math.max(0, normalized.indexOf(preBid.clause) - 80);
    const context = normalized.slice(windowIdx, windowIdx + preBid.clause.length + 120);
    entries.push({
      kind: 'pre-bid-meeting',
      label: 'Pre-Bid Meeting',
      date: preBid.iso,
      rawText: preBid.rawText,
      mandatory: isMandatory(context),
    });
  }

  if (clarification) {
    entries.push({
      kind: 'clarification-deadline',
      label: 'Clarification Deadline',
      date: clarification.iso,
      rawText: clarification.rawText,
      mandatory: null,
    });
  }

  if (docSale) {
    entries.push({
      kind: 'document-sale-end',
      label: 'Document Sale / Collection End',
      date: docSale.iso,
      rawText: docSale.rawText,
      mandatory: null,
    });
  }

  if (publishedAt) {
    entries.push({
      kind: 'published',
      label: 'Published',
      date: publishedAt,
      rawText: publishedAt.slice(0, 10),
      mandatory: null,
    });
  }

  if (closingAt) {
    entries.push({
      kind: 'bid-closing',
      label: 'Bid Closing Deadline',
      date: closingAt,
      rawText: closingAt,
      mandatory: true,
    });
  }

  if (openingAt) {
    entries.push({
      kind: 'bid-opening',
      label: 'Bid Opening',
      date: openingAt,
      rawText: openingAt,
      mandatory: null,
    });
  }

  entries.sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));

  return {
    preBidMeetingAt: preBid?.iso ?? null,
    siteVisitAt: siteVisit?.iso ?? null,
    clarificationDeadlineAt: clarification?.iso ?? null,
    documentSaleEndAt: docSale?.iso ?? null,
    bidClosingAt: closingAt,
    bidOpeningAt: openingAt,
    validityDays: Number.isFinite(validityDays) ? validityDays : null,
    hasMandatorySiteVisit,
    entries,
  };
}

export function computeTenderStatus(
  closingAt: string | null,
  hintText: string,
  now: Date = new Date(),
  publishedAt: string | null = null,
): TenderStatus {
  const lower = hintText.toLowerCase();
  if (/\bcancell?ed\b|\bwithdrawn\b/.test(lower)) return 'cancelled';
  if (/\bcontract\s*award\b|\bawarded\b|\bpublication\s*of\s*contract\s*award\b|\baward\s*notice\b/.test(lower)) {
    return 'awarded';
  }
  if (closingAt) {
    const closeMs = Date.parse(closingAt);
    if (!Number.isNaN(closeMs)) {
      const diffMs = closeMs - now.getTime();
      if (diffMs < 0) return 'closed';
      if (diffMs <= 7 * 24 * 60 * 60 * 1000) return 'closing-soon';
      return 'active';
    }
  }
  // Never assume active solely because closingAt is missing!
  if (publishedAt) {
    const pubMs = Date.parse(publishedAt);
    if (!Number.isNaN(pubMs)) {
      const ageDays = (now.getTime() - pubMs) / (24 * 60 * 60 * 1000);
      if (ageDays <= 30 && /\b(ifb|rfq|rfp|eoi|invitation\s+for\s+bid|quotation|supplier\s+registr|registration\s+of\s+supplier|registration\s+of\s+contractor|open\s+tender)\b/i.test(lower)) {
        return 'active';
      }
      if (ageDays > 120) return 'closed';
    }
  }
  if (/\b(registration\s+of\s+(?:suppliers?|contractors?)|year\s+202[67]\s+.*registr|2027\s+.*registr|open\s+for\s+2027|ongoing)\b/i.test(lower)) {
    return 'active';
  }
  return 'unknown';
}

export function detectNoticeType(title: string, description: string = '', method: string | null = null): import('../../src/types/tender.ts').NoticeType {
  const combined = `${title} ${method ?? ''} ${description.slice(0, 600)}`.toLowerCase();
  if (/\bcancell?ed\b|\bwithdrawn\b/.test(combined)) return 'cancellation';
  if (/\bcontract\s*award\b|\baward\s*notice\b|\bawarded\s+to\b/.test(combined)) return 'contract-award';
  if (/\bcorrigendum\b|\baddendum\b|\bamendment\b|\bextension\s+of\s+(?:closing|deadline|bid)\b/.test(combined)) return 'amendment';
  if (/\bmaster\s+procurement\s+plan\b|\bannual\s+procurement\s+plan\b|\bgeneral\s+procurement\s+notice\b|\bgpn\b/.test(combined)) return 'planned-procurement';
  if (/\bsupplier\s+registr|\bregistration\s+of\s+(?:suppliers?|contractors?|vendors?|bidders?)\b|\benlistment\b/.test(combined)) return 'supplier-registration';
  if (/\bauction\b|\bdisposal\b|\bscrap\b|\bdisused\b|\btoddy\s+tavern\b|\bsale\s+of\s+toll\b|\bleas(?:e|ing)\s+of\s+(?:canteen|car\s*park|land|building)\b/.test(combined)) return 'auction-disposal';
  if (/\bpre[- ]?qualif/.test(combined)) return 'prequalification';
  if (/\bframework\s+agreement\b/.test(combined)) return 'framework-agreement';
  if (/\bexpression\s+of\s+interest\b|\breoi\b|\beoi\b/.test(combined)) return 'eoi';
  if (/\brequest\s+for\s+proposals?\b|\brfp\b/.test(combined)) return 'rfp';
  if (/\brequest\s+for\s+information\b|\brfi\b/.test(combined)) return 'rfi';
  if (/\brequest\s+for\s+quotations?\b|\brfq\b|\bifq\b|\bnational\s+shopping\b|\bcalling\s+(?:for\s+)?quotations?\b|\bquotation\s+for\b/.test(combined)) return 'rfq';
  if (/\binvitation\s+(?:for|to)\s+bids?\b|\bifb\b|\btender\b|\bbidding\b|\bncb\b|\bicb\b|\bsealed\s+bids?\b|\bprocurement\s+of\b/.test(combined)) return 'tender-ifb';
  return 'general-notice';
}

export function detectLanguages(text: string): ('English' | 'Sinhala' | 'Tamil')[] {
  const langs: ('English' | 'Sinhala' | 'Tamil')[] = [];
  if (/[\u0D80-\u0DFF]/.test(text)) langs.push('Sinhala');
  if (/[\u0B80-\u0BFF]/.test(text)) langs.push('Tamil');
  if (/[A-Za-z]{4,}/.test(text)) langs.push('English');
  return langs.length > 0 ? langs : ['English'];
}

export function computeContentHash(record: Omit<TenderRecord, 'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'>): string {
  const canonical = JSON.stringify({
    id: record.id,
    referenceNumber: record.referenceNumber,
    title: record.title,
    procuringEntity: record.procuringEntity,
    description: record.description,
    publishedAt: record.publishedAt,
    openingAt: record.openingAt,
    closingAt: record.closingAt,
    procurementMethod: record.procurementMethod,
    status: record.status === 'closing-soon' ? 'active' : record.status,
    bidSecurity: record.bidSecurity,
    documentFee: record.documentFee,
    estimatedValue: record.estimatedValue,
    attachments: record.attachments.map((a) => ({ id: a.id, title: a.title, url: a.url })),
  });
  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 16);
}

export function detectAmendments(
  previous: TenderRecord,
  incoming: TenderRecord,
  detectedAt: string,
): TenderAmendment[] {
  const changes: TenderAmendment[] = [];
  const trackField = (field: string, label: string, prevVal: string | null, nextVal: string | null) => {
    if (prevVal && nextVal && prevVal !== nextVal) {
      changes.push({
        detectedAt,
        field,
        previousValue: prevVal,
        newValue: nextVal,
        summary: `${label} changed from "${prevVal}" to "${nextVal}".`,
      });
    }
  };

  trackField('closingAt', 'Closing deadline', previous.closingAt, incoming.closingAt);
  trackField('openingAt', 'Bid opening date', previous.openingAt, incoming.openingAt);
  trackField('title', 'Tender title', previous.title, incoming.title);
  trackField('bidSecurity', 'Bid security', previous.bidSecurity, incoming.bidSecurity);
  trackField('documentFee', 'Document fee', previous.documentFee, incoming.documentFee);

  // Status transition (ignore active <-> closing-soon natural clock drift)
  const normStatus = (s: TenderStatus) => (s === 'closing-soon' ? 'active' : s);
  if (normStatus(previous.status) !== normStatus(incoming.status)) {
    changes.push({
      detectedAt,
      field: 'status',
      previousValue: previous.status,
      newValue: incoming.status,
      summary: `Procurement status updated from "${previous.status}" to "${incoming.status}".`,
    });
  }

  // New attachments added (e.g., corrigendum / addendum PDF)
  const prevAttUrls = new Set(previous.attachments.map((a) => a.url));
  const addedAtts = incoming.attachments.filter((a) => !prevAttUrls.has(a.url));
  if (addedAtts.length > 0 && previous.attachments.length > 0) {
    changes.push({
      detectedAt,
      field: 'attachments',
      previousValue: `${previous.attachments.length} file(s)`,
      newValue: `${incoming.attachments.length} file(s) (+${addedAtts.map((a) => a.title).join(', ')})`,
      summary: `Added ${addedAtts.length} new official attachment(s): ${addedAtts.map((a) => a.title).join(', ')}.`,
    });
  }

  return changes;
}
