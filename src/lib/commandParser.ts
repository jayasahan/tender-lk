import {
  ALL_DISTRICT_NAMES,
  DISTRICT_TO_PROVINCE,
  SRI_LANKA_PROVINCES,
} from './sriLankaGeography';

export interface ParsedCommand {
  label: string;
  description: string;
  targetRoute: string;
  route: string;
  category?: string;
  district?: string;
  province?: string;
  status?: string;
}

interface CategoryRule {
  category: string;
  queryToken: string;
  pattern: RegExp;
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'ICT & Software',
    queryToken: 'IT',
    pattern: /\b(it|ict|software|computer|computers|server|servers|network|networking|cyber|erp|website|digital|laptop|laptops)\b/i,
  },
  {
    category: 'Construction & Civil Works',
    queryToken: 'construction',
    pattern: /\b(construction|civil|road|roads|highway|bridge|building|buildings|drainage|carpeting|renovation)\b/i,
  },
  {
    category: 'Healthcare & Pharmaceuticals',
    queryToken: 'medical',
    pattern: /\b(medical|hospital|pharma|pharmaceutical|pharmaceuticals|healthcare|health|surgical|laboratory|lab|scanner|medicine)\b/i,
  },
  {
    category: 'Energy & Utilities',
    queryToken: 'solar',
    pattern: /\b(solar|electricity|power|energy|transformer|generator|water\s+supply|water\s+board|ceb)\b/i,
  },
  {
    category: 'Vehicles & Transport',
    queryToken: 'vehicle',
    pattern: /\b(vehicle|vehicles|transport|fleet|bus|lorry|truck|ambulance|cab|fuel)\b/i,
  },
  {
    category: 'Agriculture & Irrigation',
    queryToken: 'agriculture',
    pattern: /\b(agriculture|agricultural|irrigation|fertilizer|seeds|farming|fisheries)\b/i,
  },
  {
    category: 'Education & Training',
    queryToken: 'education',
    pattern: /\b(education|university|school|training|textbook|furniture)\b/i,
  },
  {
    category: 'Consulting Services',
    queryToken: 'consulting',
    pattern: /\b(consulting|consultancy|advisory|audit|engineering\s+services|feasibility)\b/i,
  },
  {
    category: 'Security & Facility Services',
    queryToken: 'security',
    pattern: /\b(security|janitorial|cleaning|catering|facility|maintenance)\b/i,
  },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function detectDistrict(query: string): string | null {
  for (const district of ALL_DISTRICT_NAMES) {
    const re = new RegExp(`\\b${escapeRegex(district)}\\b`, 'i');
    if (re.test(query)) return district;
  }
  return null;
}

function detectProvince(query: string): string | null {
  // Check longer multi-word provinces first ("North Western", "North Central")
  const sorted = [...SRI_LANKA_PROVINCES].sort(
    (a, b) => b.name.length - a.name.length,
  );
  for (const prov of sorted) {
    const withWord = new RegExp(
      `\\b${escapeRegex(prov.name)}\\s+province\\b`,
      'i',
    );
    if (withWord.test(query)) {
      return `${prov.name} Province`;
    }
    const exactOnly = new RegExp(`^\\s*${escapeRegex(prov.name)}\\s*$`, 'i');
    if (exactOnly.test(query)) {
      return `${prov.name} Province`;
    }
    const inProvince = new RegExp(
      `\\b(?:in|for|across)\\s+${escapeRegex(prov.name)}\\b`,
      'i',
    );
    if (inProvince.test(query)) {
      return `${prov.name} Province`;
    }
  }
  return null;
}

function detectCategory(query: string): CategoryRule | null {
  for (const rule of CATEGORY_RULES) {
    if (rule.pattern.test(query)) return rule;
  }
  return null;
}

function makeCommand(
  label: string,
  description: string,
  targetRoute: string,
  extra?: Partial<Pick<ParsedCommand, 'category' | 'district' | 'province' | 'status'>>,
): ParsedCommand {
  return {
    label,
    description,
    targetRoute,
    route: targetRoute,
    ...extra,
  };
}

/**
 * Deterministic, zero-latency local natural-language command parser for the
 * Spotlight Command Palette. Never calls an external AI API.
 */
export function parseNaturalCommand(rawQuery: string): ParsedCommand | null {
  const query = rawQuery.trim();
  if (query.length < 2) return null;

  const lower = query.toLowerCase();

  // 1. Direct workspace / feature intents
  if (
    /\b(review\s+queue|extraction\s+review|verify\s+dates|flagged\s+tenders|date\s+conflicts?)\b/i.test(
      lower,
    )
  ) {
    return makeCommand(
      'Open Extraction Review Queue',
      'Inspect notices with missing closing dates, date conflicts, or OCR flags',
      'review',
    );
  }

  if (
    /\b(new\s+tenders?|unread|tender\s+inbox|my\s+inbox|since\s+last\s+visit|triage)\b/i.test(
      lower,
    ) ||
    lower === 'inbox'
  ) {
    return makeCommand(
      'Open Personal Tender Inbox',
      'Review new, unread, and materially amended tenders since your last visit',
      'inbox',
    );
  }

  if (
    /\b(saved\s+tenders?|my\s+shortlist|shortlisted|shortlist|saved\s+workspace)\b/i.test(
      lower,
    ) ||
    lower === 'workspace'
  ) {
    return makeCommand(
      'Open Shortlist & Saved Tenders',
      'Jump to your privately saved opportunities and bid decisions',
      'saved',
    );
  }

  if (
    /\b(calculator|logistics|bid\s+economics|cost\s+calculator|distance|ports?|harbours?|airports?)\b/i.test(
      lower,
    )
  ) {
    return makeCommand(
      'Open Sri Lanka Map & Logistics Tools',
      'Explore 25 districts, ports, airports, and logistics calculators',
      'map',
    );
  }

  if (/\b(calendar|deadlines?\s+calendar|closing\s+schedule|pre[- ]?bid\s+calendar)\b/i.test(lower)) {
    return makeCommand(
      'Open Closing Deadlines Calendar',
      'View Sri Lanka tender deadlines and meetings in Asia/Colombo time',
      'calendar',
    );
  }

  // 2. Detect status, region, and category signals
  const isClosingSoon =
    /\b(closing\s+this\s+week|closing\s+soon|urgent|due\s+soon|expiring\s+soon|this\s+week)\b/i.test(
      lower,
    );
  const isAmended =
    /\b(show\s+amendments?|amendments?|amended|corrigendum|corrigenda|extensions?|extended)\b/i.test(
      lower,
    );

  const district = detectDistrict(query);
  const province = district ? null : detectProvince(query);
  const categoryRule = detectCategory(query);

  // 3. Combined or single-axis Explore queries
  if (district || province || isClosingSoon || isAmended) {
    const params = new URLSearchParams();
    const labelParts: string[] = [];
    const descParts: string[] = [];

    if (isClosingSoon) {
      params.set('status', 'closing-soon');
      labelParts.push('Closing Soon');
      descParts.push('deadlines within 7 days');
    } else if (isAmended) {
      params.set('status', 'amended');
      labelParts.push('Amended');
      descParts.push('notices with amendments or extensions');
    }

    if (categoryRule) {
      labelParts.push(categoryRule.category);
      descParts.push(`category: ${categoryRule.category}`);
    }

    if (district) {
      params.set('district', district);
      const provName = DISTRICT_TO_PROVINCE[district];
      labelParts.push(`in ${district}`);
      descParts.push(
        provName ? `${district} District (${provName} Province)` : `${district} District`,
      );
    } else if (province) {
      params.set('province', province);
      labelParts.push(`in ${province}`);
      descParts.push(province);
    }

    if (categoryRule) {
      params.set('q', categoryRule.queryToken);
    }

    const qs = params.toString();
    const targetRoute = qs ? `explore?${qs}` : 'explore';
    const label =
      labelParts.length > 0
        ? `Explore ${labelParts.join(' ')} Tenders`
        : 'Explore Matching Tenders';
    const description =
      descParts.length > 0
        ? `Filter notices by ${descParts.join(' · ')}`
        : 'Open filtered Explore view';

    return makeCommand(label, description, targetRoute, {
      category: categoryRule?.category,
      district: district ?? undefined,
      province: province ?? undefined,
      status: isClosingSoon ? 'closing-soon' : isAmended ? 'amended' : undefined,
    });
  }

  return null;
}
