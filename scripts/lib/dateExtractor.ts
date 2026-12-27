import type {
  CriticalDateEntry,
  CriticalDates,
  DateConflict,
  DateEvidence,
  DateExtractionMethod,
} from '../../src/types/tender.ts';

// ============================================================================
// HTML Entity Decoding
// ============================================================================

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  bull: '•',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  euro: '€',
  pound: '£',
  yen: '¥',
  times: '×',
  divide: '÷',
  plusmn: '±',
  deg: '°',
  laquo: '«',
  raquo: '»',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  shy: '',
  zwj: '\u200D',
  zwnj: '\u200C',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
};

function decodeEntitiesOnce(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]{1,6});/g, (full, hex: string) => {
      const code = Number.parseInt(hex, 16);
      if (!Number.isFinite(code) || code < 0x09 || code > 0x10ffff) return full;
      if (code === 0xa0) return ' ';
      try {
        return String.fromCodePoint(code);
      } catch {
        return full;
      }
    })
    .replace(/&#(\d{1,7});/g, (full, dec: string) => {
      const code = Number.parseInt(dec, 10);
      if (!Number.isFinite(code) || code < 0x09 || code > 0x10ffff) return full;
      if (code === 0xa0) return ' ';
      try {
        return String.fromCodePoint(code);
      } catch {
        return full;
      }
    })
    .replace(/&([a-zA-Z][a-zA-Z0-9]{1,12});/g, (full, name: string) => {
      const mapped = NAMED_HTML_ENTITIES[name.toLowerCase()];
      return mapped !== undefined ? mapped : full;
    });
}

/**
 * Decodes named, decimal, and hex HTML entities (including double-encoded
 * WordPress/Joomla entities such as `&amp;#8211;` -> `–` and `&#038;` -> `&`).
 */
export function decodeHtmlEntities(text: string | null | undefined): string {
  if (!text) return '';
  const first = decodeEntitiesOnce(text);
  // Second pass handles double-encoded entities like &amp;#8211; or &amp;nbsp;
  if (/&(?:#\d+|#x[0-9a-f]+|[a-z]+);/i.test(first)) {
    return decodeEntitiesOnce(first);
  }
  return first;
}

// ============================================================================
// Multilingual Month & Role Tables (English, Sinhala, Tamil)
// ============================================================================

export const ENGLISH_MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export const SINHALA_MONTHS: Record<string, number> = {
  'ජනවාරි': 1,
  'පෙබරවාරි': 2,
  'මාර්තු': 3,
  'අප්‍රේල්': 4,
  'අප්‍රෙල්': 4,
  'මැයි': 5,
  'ජූනි': 6,
  'ජුනි': 6,
  'ජූලි': 7,
  'ජුලි': 7,
  'අගෝස්තු': 8,
  'අගොස්තු': 8,
  'සැප්තැම්බර්': 9,
  'ඔක්තෝබර්': 10,
  'ඔක්තොබර්': 10,
  'නොවැම්බර්': 11,
  'දෙසැම්බර්': 12,
};

export const TAMIL_MONTHS: Record<string, number> = {
  'ஜனவரி': 1,
  'பிப்ரவரி': 2,
  'பெப்ரவரி': 2,
  'மார்ச்': 3,
  'ஏப்ரல்': 4,
  'ஏப்பிரல்': 4,
  'மே': 5,
  'ஜூன்': 6,
  'யூன்': 6,
  'ஜூலை': 7,
  'யூலை': 7,
  'ஆகஸ்ட்': 8,
  'ஆகஸ்து': 8,
  'ஓகஸ்ட்': 8,
  'செப்டம்பர்': 9,
  'செப்டெம்பர்': 9,
  'அக்டோபர்': 10,
  'ஒக்டோபர்': 10,
  'நவம்பர்': 11,
  'நவெம்பர்': 11,
  'டிசம்பர்': 12,
  'டிசெம்பர்': 12,
};

const SINHALA_MONTH_ALTERNATION = Object.keys(SINHALA_MONTHS).join('|');
const TAMIL_MONTH_ALTERNATION = Object.keys(TAMIL_MONTHS).join('|');
const ENGLISH_MONTH_ALTERNATION = Object.keys(ENGLISH_MONTHS).join('|');

export type DateRole =
  | 'closing'
  | 'opening'
  | 'pre-bid'
  | 'site-visit'
  | 'clarification'
  | 'document-sale'
  | 'published'
  | 'award'
  | 'validity'
  | 'unknown';

export interface ParsedDateValue {
  /** UTC ISO datetime when hasExplicitTime=true, or YYYY-MM-DD when date-only */
  iso: string;
  /** Canonical Colombo calendar date YYYY-MM-DD */
  dateOnly: string;
  hasExplicitTime: boolean;
  language: 'English' | 'Sinhala' | 'Tamil';
}

export interface ExtractedDateCandidate {
  role: DateRole;
  value: ParsedDateValue;
  rawText: string;
  snippet: string;
  confidence: 'high' | 'medium' | 'low';
  isExtension: boolean;
  pageNumber: number | null;
  index: number;
}

export interface StructuredDateExtractionResult {
  closingAt: string | null;
  closingTimeExplicit: boolean;
  closingDateEvidence: DateEvidence | null;
  openingAt: string | null;
  dateConflicts: DateConflict[];
  criticalDates: CriticalDates;
  candidates: ExtractedDateCandidate[];
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2019 || year > 2035) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function formatParsedDate(
  year: number,
  month: number,
  day: number,
  time: { hour: number; minute: number } | null,
  language: 'English' | 'Sinhala' | 'Tamil',
): ParsedDateValue | null {
  if (!isValidCalendarDate(year, month, day)) return null;
  const dateOnly = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (!time) {
    return {
      iso: dateOnly,
      dateOnly,
      hasExplicitTime: false,
      language,
    };
  }
  if (time.hour < 0 || time.hour > 23 || time.minute < 0 || time.minute > 59) {
    return {
      iso: dateOnly,
      dateOnly,
      hasExplicitTime: false,
      language,
    };
  }
  const isoColombo = `${dateOnly}T${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}:00+05:30`;
  const d = new Date(isoColombo);
  if (Number.isNaN(d.getTime())) {
    return { iso: dateOnly, dateOnly, hasExplicitTime: false, language };
  }
  return {
    iso: d.toISOString(),
    dateOnly,
    hasExplicitTime: true,
    language,
  };
}

/**
 * Extracts an explicit clock time from a short phrase around a date.
 * Never fabricates a time if none is explicitly stated.
 */
export function extractExplicitTime(phrase: string): { hour: number; minute: number } | null {
  if (!phrase) return null;

  // Sinhala: පෙ.ව. 10.30 / ප.ව. 2.00
  const sinMatch = phrase.match(/(පෙ\.?\s*ව\.?|ප\.?\s*ව\.?)\s*(\d{1,2})[:.](\d{2})/);
  if (sinMatch) {
    let hour = Number(sinMatch[2]);
    const minute = Number(sinMatch[3]);
    const isPm = sinMatch[1].startsWith('ප.');
    if (isPm && hour < 12) hour += 12;
    if (!isPm && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) return { hour, minute };
  }

  // Tamil: மு.ப. 10.00 / பி.ப. 2.00
  const tamMatch = phrase.match(/(மு\.?\s*ப\.?|பி\.?\s*ப\.?)\s*(\d{1,2})[:.](\d{2})/);
  if (tamMatch) {
    let hour = Number(tamMatch[2]);
    const minute = Number(tamMatch[3]);
    const isPm = tamMatch[1].startsWith('பி');
    if (isPm && hour < 12) hour += 12;
    if (!isPm && hour === 12) hour = 0;
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) return { hour, minute };
  }

  // English 12h with AM/PM: "10.00 a.m.", "2:30 PM", "02.00 p.m."
  const ampmMatch = phrase.match(/\b(\d{1,2})[:.](\d{2})\s*(a\.?\s*m\.?|p\.?\s*m\.?)(?![a-z])/i);
  if (ampmMatch) {
    let hour = Number(ampmMatch[1]);
    const minute = Number(ampmMatch[2]);
    const isPm = ampmMatch[3].toLowerCase().startsWith('p');
    if (hour >= 1 && hour <= 12 && minute >= 0 && minute <= 59) {
      if (isPm && hour < 12) hour += 12;
      if (!isPm && hour === 12) hour = 0;
      return { hour, minute };
    }
  }

  // 24h with hrs / hours: "14:00 hrs", "14.00 hours", "1500 hrs"
  const hrsColonMatch = phrase.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*(?:hrs?\.?|hours?)\b/i);
  if (hrsColonMatch) {
    return { hour: Number(hrsColonMatch[1]), minute: Number(hrsColonMatch[2]) };
  }

  const hrsCompactMatch = phrase.match(/\b([01]\d|2[0-3])([0-5]\d)\s*(?:hrs?\.?|hours?)\b/i);
  if (hrsCompactMatch) {
    return { hour: Number(hrsCompactMatch[1]), minute: Number(hrsCompactMatch[2]) };
  }

  // Explicit "at 14:00" or "at 10:30" (colon required to avoid matching dates like 14.01)
  const at24Match = phrase.match(/\b(?:at|before|by|time\s*[:\-–]?)\s*([01]?\d|2[0-3]):([0-5]\d)\b/i);
  if (at24Match) {
    return { hour: Number(at24Match[1]), minute: Number(at24Match[2]) };
  }

  return null;
}

/**
 * Parses a single date string (English, Sinhala, Tamil, ISO, or DD/MM/YYYY)
 * preserving whether an explicit time was stated.
 */
export function parseSingleDateWithTime(raw: string | null | undefined): ParsedDateValue | null {
  if (!raw) return null;
  const decoded = decodeHtmlEntities(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!decoded) return null;

  // Already ISO datetime with explicit timezone
  const isoTz = decoded.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})$/i,
  );
  if (isoTz) {
    const d = new Date(decoded);
    if (!Number.isNaN(d.getTime())) {
      const year = Number(isoTz[1]);
      const month = Number(isoTz[2]);
      const day = Number(isoTz[3]);
      if (!isValidCalendarDate(year, month, day)) return null;
      // Treat exact UTC midnight 00:00:00Z only as explicit if original was not a date-only field
      const colomboDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Colombo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d);
      return {
        iso: d.toISOString(),
        dateOnly: colomboDate,
        hasExplicitTime: true,
        language: 'English',
      };
    }
  }

  const time = extractExplicitTime(decoded);

  // Date-only ISO or YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD
  const ymd = decoded.match(/\b(20[1-3]\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (ymd) {
    return formatParsedDate(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]), time, 'English');
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (Sri Lankan standard)
  const dmy = decoded.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20[1-3]\d)\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    return formatParsedDate(year, month, day, time, 'English');
  }

  // Sinhala: "2026 සැප්තැම්බර් (මස) 17" or "17 සැප්තැම්බර් 2026"
  const sinYmd = decoded.match(
    new RegExp(`(20[1-3]\\d)\\s*(?:වසරේ\\s*)?(${SINHALA_MONTH_ALTERNATION})\\s*(?:මස\\s*)?(\\d{1,2})`),
  );
  if (sinYmd) {
    const mon = SINHALA_MONTHS[sinYmd[2]];
    if (mon) return formatParsedDate(Number(sinYmd[1]), mon, Number(sinYmd[3]), time, 'Sinhala');
  }
  const sinDmy = decoded.match(
    new RegExp(`(\\d{1,2})\\s*(?:වන\\s*)?(${SINHALA_MONTH_ALTERNATION})\\s*(20[1-3]\\d)`),
  );
  if (sinDmy) {
    const mon = SINHALA_MONTHS[sinDmy[2]];
    if (mon) return formatParsedDate(Number(sinDmy[3]), mon, Number(sinDmy[1]), time, 'Sinhala');
  }

  // Tamil: "2027 ஜனவரி 15" or "15 ஜனவரி 2027"
  const tamYmd = decoded.match(
    new RegExp(`(20[1-3]\\d)\\s*(${TAMIL_MONTH_ALTERNATION})\\s*(\\d{1,2})`),
  );
  if (tamYmd) {
    const mon = TAMIL_MONTHS[tamYmd[2]];
    if (mon) return formatParsedDate(Number(tamYmd[1]), mon, Number(tamYmd[3]), time, 'Tamil');
  }
  const tamDmy = decoded.match(
    new RegExp(`(\\d{1,2})\\s*(${TAMIL_MONTH_ALTERNATION})\\s*(20[1-3]\\d)`),
  );
  if (tamDmy) {
    const mon = TAMIL_MONTHS[tamDmy[2]];
    if (mon) return formatParsedDate(Number(tamDmy[3]), mon, Number(tamDmy[1]), time, 'Tamil');
  }

  // English: "24th January 2027", "24 Jan 2027", "24-Jan-2027"
  const enDmy = decoded.match(
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s\\-./]+(${ENGLISH_MONTH_ALTERNATION})\\.?[\\s\\-.,/]+(20[1-3]\\d)\\b`, 'i'),
  );
  if (enDmy) {
    const mon = ENGLISH_MONTHS[enDmy[2].toLowerCase()];
    if (mon) return formatParsedDate(Number(enDmy[3]), mon, Number(enDmy[1]), time, 'English');
  }

  // English: "January 24, 2027", "Jan 24th 2027"
  const enMdy = decoded.match(
    new RegExp(`\\b(${ENGLISH_MONTH_ALTERNATION})\\.?[\\s\\-/]+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,\\s*|\\s+)(20[1-3]\\d)\\b`, 'i'),
  );
  if (enMdy) {
    const mon = ENGLISH_MONTHS[enMdy[1].toLowerCase()];
    if (mon) return formatParsedDate(Number(enMdy[3]), mon, Number(enMdy[2]), time, 'English');
  }

  // English: "2027 January 15"
  const enYmd = decoded.match(
    new RegExp(`\\b(20[1-3]\\d)[\\s\\-/]+(${ENGLISH_MONTH_ALTERNATION})\\.?[\\s\\-/]+(\\d{1,2})(?:st|nd|rd|th)?\\b`, 'i'),
  );
  if (enYmd) {
    const mon = ENGLISH_MONTHS[enYmd[2].toLowerCase()];
    if (mon) return formatParsedDate(Number(enYmd[1]), mon, Number(enYmd[3]), time, 'English');
  }

  return null;
}

// ============================================================================
// Contextual Role Classification & Multi-Candidate Date Extraction
// ============================================================================

const ROLE_PATTERNS: { role: DateRole; regex: RegExp; confidence: 'high' | 'medium'; isExtension?: boolean }[] = [
  // Validity / Bid Security — MUST come before closing so "valid until" is never mistaken for closing
  {
    role: 'validity',
    regex: /\b(?:valid\s+(?:until|up\s+to|till|through)|validity\s*(?:period|date|until)|bid\s+security[^.\n]{0,45}?(?:valid|until|up\s+to)|performance\s+security[^.\n]{0,40}?(?:valid|until))\b/i,
    confidence: 'high',
  },
  // Extensions / Revised closing dates (highest priority closing)
  {
    role: 'closing',
    regex: /\b(?:revised\s+closing\s*(?:date|time)?|new\s+closing\s*(?:date|time)?|closing\s*(?:date|time)?[^.\n]{0,35}?(?:has\s+been\s+)?extended\s*(?:till|until|up\s+to|to)|deadline[^.\n]{0,35}?extended\s*(?:till|until|up\s+to|to)|extended\s+(?:closing\s+date|submission\s+deadline|till|until|up\s+to))\b|දක්වා\s*දීර්ඝ|நீடிக்கப்பட்டுள்ளது/i,
    confidence: 'high',
    isExtension: true,
  },
  // Explicit Closing Date / Submission Deadline (EN / SI / TA)
  {
    role: 'closing',
    regex: /\b(?:closing\s*date(?:\s*(?:&|and)\s*time)?|date\s+of\s+closing|bid\s+closing(?:\s+date)?|bids?\s+close|tender\s+closing(?:\s+date)?|tenders?\s+close|submission\s+deadline|deadline\s*(?:for\s+(?:bid\s+|tender\s+|proposal\s+|quotation\s+)?submission)?|last\s+date\s+(?:of|for)\s+(?:bid\s+|tender\s+)?(?:submission|receipt)|closing\s+time|due\s+date|closes?\s+on|closing\s+on)\b|අවසන්\s*දිනය|අවසාන\s*දිනය|වැසෙන\s*දිනය|වසන\s*දිනය|භාර\s*ගන්නා\s*අවසන්|ටෙන්ඩර්\s*භාර\s*ගැනීම|ලංසු\s*භාර\s*ගන්නා|ඉறுதித்\s*திகதி|இறுதித்?\s*திகதி|முடிவுத்?\s*திகதி|சமர்ப்பிப்பதற்கான\s*இறுதி|மூடப்படும்\s*திகதி/i,
    confidence: 'high',
  },
  // Submission phrasing: "on or before", "not later than", "delivered ... before"
  {
    role: 'closing',
    regex: /\b(?:(?:submitted?|received?|delivered?|deposited?|sent|forwarded|reach(?:ed)?)\s+(?:on\s+or\s+before|not\s+later\s+than|no\s+later\s+than|before|by)|on\s+or\s+before|not\s+later\s+than|no\s+later\s+than)\b|දිනට\s*පෙර|දින\s*හෝ\s*ඊට\s*පෙර|முன்னதாக/i,
    confidence: 'medium',
  },
  // Pre-bid meeting
  {
    role: 'pre-bid',
    regex: /\b(?:pre[- ]?bid\s+(?:meeting|conference|briefing))\b/i,
    confidence: 'high',
  },
  // Site visit
  {
    role: 'site-visit',
    regex: /\b(?:site\s+(?:visit|inspection)|field\s+visit)\b/i,
    confidence: 'high',
  },
  // Clarification deadline
  {
    role: 'clarification',
    regex: /\b(?:clarification[s]?\s+(?:deadline|request|must\s+be\s+received)|last\s+date\s+for\s+clarification[s]?)\b/i,
    confidence: 'high',
  },
  // Document sale / collection
  {
    role: 'document-sale',
    regex: /\b(?:(?:bidding|tender)\s+documents?\s+(?:can\s+be\s+|may\s+be\s+|will\s+be\s+)?(?:purchased|obtained|collected|issued|available)|issuing\s+of\s+(?:bidding|tender)\s+documents?|document\s+sale)\b/i,
    confidence: 'high',
  },
  // Bid opening
  {
    role: 'opening',
    regex: /\b(?:bid\s+opening|tender\s+opening|opening\s+of\s+(?:bids?|tenders?)|opened\s+(?:publicly\s+)?(?:at|on)|opening\s+date)\b|ලංසු\s*විවෘත|විවෘත\s*කිරීමේ\s*දිනය|திறக்கப்படும்\s*திகதி/i,
    confidence: 'high',
  },
  // Award date
  {
    role: 'award',
    regex: /\b(?:date\s+of\s+award|awarded\s+on|contract\s+award\s+date|signed\s+on)\b/i,
    confidence: 'high',
  },
  // Published / posted date
  {
    role: 'published',
    regex: /\b(?:published\s+on|date\s+of\s+publication|posted\s+on|issued\s+on|advertisement\s+date|dated)\b/i,
    confidence: 'high',
  },
];

// Combined global date token matcher (EN / SI / TA / numeric)
const GLOBAL_DATE_REGEX = new RegExp(
  [
    // ISO or YYYY/MM/DD or YYYY.MM.DD
    `\\b20[1-3]\\d[-/.]\\d{1,2}[-/.]\\d{1,2}\\b`,
    // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    `\\b\\d{1,2}[-/.]\\d{1,2}[-/.]20[1-3]\\d\\b`,
    // English DMY: 24th January 2027, 24-Jan-2027
    `\\b\\d{1,2}(?:st|nd|rd|th)?[\\s\\-./]+(?:${ENGLISH_MONTH_ALTERNATION})\\.?[\\s\\-.,/]+20[1-3]\\d\\b`,
    // English MDY: January 24, 2027
    `\\b(?:${ENGLISH_MONTH_ALTERNATION})\\.?[\\s\\-/]+\\d{1,2}(?:st|nd|rd|th)?(?:\\s*,\\s*|\\s+)20[1-3]\\d\\b`,
    // English YMD: 2027 January 15
    `\\b20[1-3]\\d[\\s\\-/]+(?:${ENGLISH_MONTH_ALTERNATION})\\.?[\\s\\-/]+\\d{1,2}(?:st|nd|rd|th)?\\b`,
    // Sinhala YMD & DMY
    `20[1-3]\\d\\s*(?:වසරේ\\s*)?(?:${SINHALA_MONTH_ALTERNATION})\\s*(?:මස\\s*)?\\d{1,2}`,
    `\\d{1,2}\\s*(?:වන\\s*)?(?:${SINHALA_MONTH_ALTERNATION})\\s*20[1-3]\\d`,
    // Tamil YMD & DMY
    `20[1-3]\\d\\s*(?:${TAMIL_MONTH_ALTERNATION})\\s*\\d{1,2}`,
    `\\d{1,2}\\s*(?:${TAMIL_MONTH_ALTERNATION})\\s*20[1-3]\\d`,
  ].join('|'),
  'gi',
);

function estimatePageNumber(text: string, matchIndex: number): number | null {
  const prefix = text.slice(0, matchIndex);
  const ffCount = (prefix.match(/\f/g) ?? []).length;
  if (ffCount > 0) return ffCount + 1;
  const pageMatches = Array.from(prefix.matchAll(/\bPage\s+(\d{1,2})\b/gi));
  if (pageMatches.length > 0) {
    const last = Number(pageMatches[pageMatches.length - 1][1]);
    if (Number.isFinite(last) && last >= 1 && last <= 99) return last;
  }
  return null;
}

function classifyDateContext(
  beforeText: string,
  afterText: string,
): { role: DateRole; confidence: 'high' | 'medium' | 'low'; isExtension: boolean } {
  // Prefer the clause immediately preceding the date (up to ~130 chars, after last sentence break)
  const clauseBefore = beforeText.split(/(?:[;\n]|(?:\.\s+))/).pop() ?? beforeText;
  const tightBefore = clauseBefore.slice(-110);
  const tightAfter = afterText.slice(0, 60);

  // Check if "document sale ... from DATE1 to DATE2" -> document-sale, not closing
  if (
    /\b(?:purchased|obtained|collected|issued|available)\b/i.test(tightBefore) &&
    !/\b(?:closing|deadline|submitted?|received?|delivered?)\b/i.test(tightBefore)
  ) {
    return { role: 'document-sale', confidence: 'high', isExtension: false };
  }

  for (const rule of ROLE_PATTERNS) {
    if (rule.regex.test(tightBefore)) {
      return {
        role: rule.role,
        confidence: rule.confidence,
        isExtension: Boolean(rule.isExtension),
      };
    }
  }

  // Secondary check: sometimes the keyword appears right AFTER the date
  // e.g. "15 January 2027 (Closing Date)" or "2026 සැප්තැම්බර් 17 දිනට පෙර"
  for (const rule of ROLE_PATTERNS) {
    if (rule.role === 'closing' || rule.role === 'opening' || rule.role === 'validity') {
      if (rule.regex.test(tightAfter)) {
        return {
          role: rule.role,
          confidence: rule.role === 'closing' ? 'medium' : rule.confidence,
          isExtension: Boolean(rule.isExtension),
        };
      }
    }
  }

  return { role: 'unknown', confidence: 'low', isExtension: false };
}

function normalizeSnippet(raw: string): string {
  return decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
}

export function extractStructuredDates(params: {
  text: string;
  sourceUrl: string;
  method?: DateExtractionMethod;
  documentId?: string | null;
  pageNumber?: number | null;
  verifiedAt?: string;
  existingClosingAt?: string | null;
  existingOpeningAt?: string | null;
  existingPublishedAt?: string | null;
}): StructuredDateExtractionResult {
  const verifiedAt = params.verifiedAt ?? new Date().toISOString();
  const baseMethod: DateExtractionMethod = params.method ?? 'html-text';
  const cleaned = decodeHtmlEntities(params.text || '').replace(/\r\n/g, '\n');

  const candidates: ExtractedDateCandidate[] = [];
  const seenKeys = new Set<string>();

  for (const match of cleaned.matchAll(GLOBAL_DATE_REGEX)) {
    const rawDateToken = match[0];
    const idx = match.index ?? 0;

    // Grab surrounding window for explicit time and role classification
    const beforeStart = Math.max(0, idx - 160);
    const afterEnd = Math.min(cleaned.length, idx + rawDateToken.length + 80);
    const beforeText = cleaned.slice(beforeStart, idx);
    const afterText = cleaned.slice(idx + rawDateToken.length, afterEnd);

    // Build tight date+time phrase (check 35 chars before and 45 chars after for time like "at 14.00 hrs on 15 Jan 2027" or "15 Jan 2027 at 2.00 p.m.")
    const timeWindow = `${beforeText.slice(-35)} ${rawDateToken} ${afterText.slice(0, 45)}`;
    const tokenOnly = parseSingleDateWithTime(rawDateToken);
    if (!tokenOnly) continue;
    const explicitTime = extractExplicitTime(timeWindow);
    const finalParsed: ParsedDateValue = explicitTime
      ? (formatParsedDate(
          Number(tokenOnly.dateOnly.slice(0, 4)),
          Number(tokenOnly.dateOnly.slice(5, 7)),
          Number(tokenOnly.dateOnly.slice(8, 10)),
          explicitTime,
          tokenOnly.language,
        ) ?? tokenOnly)
      : tokenOnly;

    const { role, confidence, isExtension } = classifyDateContext(beforeText, afterText);
    const snippet = normalizeSnippet(
      cleaned.slice(Math.max(0, idx - 55), Math.min(cleaned.length, idx + rawDateToken.length + 55)),
    ).slice(0, 160);
    const pageNum = params.pageNumber ?? estimatePageNumber(cleaned, idx);

    const dedupKey = `${role}|${finalParsed.dateOnly}|${finalParsed.hasExplicitTime ? finalParsed.iso : 'date'}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    candidates.push({
      role,
      value: finalParsed,
      rawText: normalizeSnippet(rawDateToken),
      snippet,
      confidence,
      isExtension,
      pageNumber: pageNum,
      index: idx,
    });
  }

  // Pick best closing date candidate
  const closingCandidates = candidates.filter((c) => c.role === 'closing');
  let bestClosing: ExtractedDateCandidate | null = null;
  const dateConflicts: DateConflict[] = [];

  if (closingCandidates.length > 0) {
    // Priority: 1) extension/revised closing (latest date), 2) high confidence + explicit time, 3) high confidence, 4) medium confidence
    const sorted = [...closingCandidates].sort((a, b) => {
      if (a.isExtension !== b.isExtension) return a.isExtension ? -1 : 1;
      const confRank = (c: 'high' | 'medium' | 'low') => (c === 'high' ? 3 : c === 'medium' ? 2 : 1);
      if (confRank(a.confidence) !== confRank(b.confidence)) {
        return confRank(b.confidence) - confRank(a.confidence);
      }
      if (a.value.hasExplicitTime !== b.value.hasExplicitTime) {
        return a.value.hasExplicitTime ? -1 : 1;
      }
      // Prefer later date if both equally confident (common when original + extended appear)
      return b.value.dateOnly.localeCompare(a.value.dateOnly);
    });
    bestClosing = sorted[0];

    // Check for conflicting distinct calendar days among closing candidates
    const uniqueDays = new Map<string, ExtractedDateCandidate>();
    for (const c of closingCandidates) {
      if (!uniqueDays.has(c.value.dateOnly)) uniqueDays.set(c.value.dateOnly, c);
    }
    if (uniqueDays.size > 1) {
      const hasExt = closingCandidates.some((c) => c.isExtension);
      dateConflicts.push({
        field: 'closingAt',
        candidates: Array.from(uniqueDays.values()).map((c) => ({
          value: c.value.iso,
          rawText: c.snippet,
          source: params.sourceUrl,
        })),
        note: hasExt
          ? 'Multiple closing dates detected (possible deadline extension); selected latest revised closing date.'
          : 'Conflicting closing date candidates detected in notice text; verify authoritative PDF/source.',
      });
    }
  }

  // Resolve extraction method (tag Sinhala/Tamil parse when non-English month/script used)
  const resolveMethod = (cand: ExtractedDateCandidate): DateExtractionMethod => {
    if (baseMethod === 'pdf-text' || baseMethod === 'pdf-ocr' || baseMethod === 'detail-page' || baseMethod === 'html-table' || baseMethod === 'api-field') {
      return baseMethod;
    }
    if (cand.value.language === 'Sinhala') return 'sinhala-parse';
    if (cand.value.language === 'Tamil') return 'tamil-parse';
    return baseMethod;
  };

  let closingAt: string | null = params.existingClosingAt ?? null;
  let closingTimeExplicit = Boolean(
    closingAt && /T\d{2}:\d{2}/.test(closingAt),
  );
  let closingDateEvidence: DateEvidence | null = null;

  if (bestClosing) {
    closingAt = bestClosing.value.iso;
    closingTimeExplicit = bestClosing.value.hasExplicitTime;
    closingDateEvidence = {
      rawText: bestClosing.snippet,
      sourceUrl: params.sourceUrl,
      documentId: params.documentId ?? null,
      pageNumber: bestClosing.pageNumber,
      method: resolveMethod(bestClosing),
      confidence: bestClosing.confidence,
      hasExplicitTime: bestClosing.value.hasExplicitTime,
      verifiedAt,
    };
  }

  const pickFirstRole = (role: DateRole): ExtractedDateCandidate | null =>
    candidates.find((c) => c.role === role) ?? null;

  const openingCand = pickFirstRole('opening');
  const preBidCand = pickFirstRole('pre-bid');
  const siteVisitCand = pickFirstRole('site-visit');
  const clarificationCand = pickFirstRole('clarification');
  const docSaleCand = pickFirstRole('document-sale');

  const openingAt = params.existingOpeningAt ?? openingCand?.value.iso ?? null;

  // Validity days
  const validityMatch = cleaned.match(
    /(?:bid\s+validity(?:\s+period)?|valid\s+for)\s*[:\-–]?\s*(?:a\s+period\s+of\s+)?(\d{2,3})\s*(?:calendar\s+)?days/i,
  );
  const validityDays = validityMatch ? Number(validityMatch[1]) : null;

  const isMandatoryNear = (idx: number): boolean | null => {
    const win = cleaned.slice(Math.max(0, idx - 100), Math.min(cleaned.length, idx + 140));
    if (/\b(mandatory|compulsory|essential\s+requirement|failure\s+to\s+attend.*reject)/i.test(win)) {
      return true;
    }
    if (/\b(optional|encouraged|recommended|not\s+mandatory)\b/i.test(win)) return false;
    return null;
  };

  let hasMandatorySiteVisit: boolean | null = null;
  const entries: CriticalDateEntry[] = [];

  if (siteVisitCand) {
    hasMandatorySiteVisit = isMandatoryNear(siteVisitCand.index);
    entries.push({
      kind: 'site-visit',
      label: 'Site Visit / Inspection',
      date: siteVisitCand.value.iso,
      rawText: siteVisitCand.snippet,
      mandatory: hasMandatorySiteVisit,
    });
  } else if (/\b(?:mandatory|compulsory)\s+site\s+(?:visit|inspection)\b/i.test(cleaned)) {
    hasMandatorySiteVisit = true;
  }

  if (preBidCand) {
    entries.push({
      kind: 'pre-bid-meeting',
      label: 'Pre-Bid Meeting',
      date: preBidCand.value.iso,
      rawText: preBidCand.snippet,
      mandatory: isMandatoryNear(preBidCand.index),
    });
  }

  if (clarificationCand) {
    entries.push({
      kind: 'clarification-deadline',
      label: 'Clarification Deadline',
      date: clarificationCand.value.iso,
      rawText: clarificationCand.snippet,
      mandatory: null,
    });
  }

  if (docSaleCand) {
    entries.push({
      kind: 'document-sale-end',
      label: 'Document Sale / Collection End',
      date: docSaleCand.value.iso,
      rawText: docSaleCand.snippet,
      mandatory: null,
    });
  }

  if (params.existingPublishedAt) {
    entries.push({
      kind: 'published',
      label: 'Published',
      date: params.existingPublishedAt,
      rawText: params.existingPublishedAt.slice(0, 10),
      mandatory: null,
    });
  }

  if (closingAt) {
    entries.push({
      kind: 'bid-closing',
      label: 'Bid Closing Deadline',
      date: closingAt,
      rawText: bestClosing?.snippet ?? closingAt,
      mandatory: true,
    });
  }

  if (openingAt) {
    entries.push({
      kind: 'bid-opening',
      label: 'Bid Opening',
      date: openingAt,
      rawText: openingCand?.snippet ?? openingAt,
      mandatory: null,
    });
  }

  entries.sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));

  const criticalDates: CriticalDates = {
    preBidMeetingAt: preBidCand?.value.iso ?? null,
    siteVisitAt: siteVisitCand?.value.iso ?? null,
    clarificationDeadlineAt: clarificationCand?.value.iso ?? null,
    documentSaleEndAt: docSaleCand?.value.iso ?? null,
    bidClosingAt: closingAt,
    bidOpeningAt: openingAt,
    validityDays: Number.isFinite(validityDays) ? validityDays : null,
    hasMandatorySiteVisit,
    entries,
  };

  return {
    closingAt,
    closingTimeExplicit,
    closingDateEvidence,
    openingAt,
    dateConflicts,
    criticalDates,
    candidates,
  };
}
