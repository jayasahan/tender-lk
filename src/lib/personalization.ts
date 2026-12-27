import type {
  BusinessProfile,
  PersonalizationSignals,
  TenderRecord,
  UserTenderState,
  WatchedFilter,
} from '../types/tender';

export const PERSONALIZATION_STORAGE_KEY = 'tender-lk-personalization-v1';

export const PERSONALIZATION_DISCLAIMER =
  'Local relevance score reflects your saved tenders, watched filters, and active profile only. It is not a win probability, and unfamiliar opportunities are never hidden.';

export interface PersonalizationConfig {
  enabled: boolean;
  updatedAt: string;
}

export interface PersonalizationScore {
  /** 0..100 transparent local relevance index (NOT a win probability). */
  score: number;
  /** Human-readable reasons explaining how the score was computed. */
  reasons: string[];
  /** Explicit transparency disclaimer. */
  disclaimer: string;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

export function loadPersonalizationConfig(): PersonalizationConfig {
  const storage = getStorage();
  if (!storage) {
    return { enabled: true, updatedAt: new Date().toISOString() };
  }
  try {
    const raw = storage.getItem(PERSONALIZATION_STORAGE_KEY);
    if (!raw) {
      return { enabled: true, updatedAt: new Date().toISOString() };
    }
    const parsed = JSON.parse(raw) as Partial<PersonalizationConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      updatedAt:
        typeof parsed.updatedAt === 'string' && parsed.updatedAt
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return { enabled: true, updatedAt: new Date().toISOString() };
  }
}

export function savePersonalizationConfig(
  config: Partial<PersonalizationConfig> & { enabled: boolean },
): PersonalizationConfig {
  const next: PersonalizationConfig = {
    enabled: Boolean(config.enabled),
    updatedAt: new Date().toISOString(),
  };
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(PERSONALIZATION_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or privacy mode errors
    }
  }
  return next;
}

export function resetPersonalization(): PersonalizationConfig {
  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(PERSONALIZATION_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }
  return {
    enabled: true,
    updatedAt: new Date().toISOString(),
  };
}

function addWeight(map: Record<string, number>, key: string | null | undefined, delta: number): void {
  const cleaned = key?.trim();
  if (!cleaned || delta <= 0) return;
  const existingKey = Object.keys(map).find((k) => k.toLowerCase() === cleaned.toLowerCase());
  const targetKey = existingKey ?? cleaned;
  map[targetKey] = Number(((map[targetKey] ?? 0) + delta).toFixed(2));
}

function findWeight(map: Record<string, number>, candidate: string | null | undefined): { key: string; weight: number } | null {
  const cleaned = candidate?.trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  for (const [k, weight] of Object.entries(map)) {
    const kLower = k.toLowerCase();
    if (kLower === lower || (kLower.length >= 4 && (lower.includes(kLower) || kLower.includes(lower)))) {
      return { key: k, weight };
    }
  }
  return null;
}

/**
 * Derives transparent, purely local personalization weights from:
 * - saved / pursued / shortlisted tenders
 * - explicitly watched districts, provinces, categories, and institutions
 * - active business profile industries, districts, and excluded categories
 * - dismissed or no-bid tender categories
 */
export function buildPersonalizationSignals(
  tenders: TenderRecord[],
  userStates: Record<string, UserTenderState> | UserTenderState[],
  watchedFilters: WatchedFilter[] = [],
  activeProfile: BusinessProfile | null = null,
  enabledOverride?: boolean,
): PersonalizationSignals {
  const config = loadPersonalizationConfig();
  const enabled = typeof enabledOverride === 'boolean' ? enabledOverride : config.enabled;

  const preferredCategories: Record<string, number> = {};
  const preferredInstitutions: Record<string, number> = {};
  const preferredDistricts: Record<string, number> = {};
  const dismissedCategories: Record<string, number> = {};

  const tenderMap = new Map<string, TenderRecord>();
  for (const tender of tenders) {
    tenderMap.set(tender.id, tender);
  }

  const statesList = Array.isArray(userStates) ? userStates : Object.values(userStates);

  for (const state of statesList) {
    const tender = tenderMap.get(state.tenderId);
    if (!tender) continue;

    const isPositive =
      state.saved ||
      state.decision === 'pursue' ||
      state.decision === 'investigate' ||
      state.stage === 'shortlisted' ||
      state.stage === 'preparing-bid' ||
      state.stage === 'preparing' ||
      state.stage === 'submitted' ||
      state.stage === 'won';

    const isDismissed = state.dismissed === true || state.decision === 'no-bid' || state.stage === 'no-bid';

    if (isPositive && !isDismissed) {
      const catWeight = state.decision === 'pursue' || state.stage === 'submitted' ? 3 : 2;
      addWeight(preferredCategories, tender.category, catWeight);
      addWeight(preferredInstitutions, tender.procuringEntity, 2);
      if (tender.district) {
        addWeight(preferredDistricts, tender.district, 1.5);
      }
      if (tender.districts && tender.districts.length > 0) {
        for (const dist of tender.districts) {
          if (dist && dist.toLowerCase() !== tender.district?.toLowerCase()) {
            addWeight(preferredDistricts, dist, 1);
          }
        }
      }
    } else if (isDismissed) {
      addWeight(dismissedCategories, tender.category, 1);
    }
  }

  for (const filter of watchedFilters) {
    if (!filter?.value?.trim()) continue;
    if (filter.kind === 'category') {
      addWeight(preferredCategories, filter.value, 4);
    } else if (filter.kind === 'institution') {
      addWeight(preferredInstitutions, filter.value, 4);
    } else if (filter.kind === 'district' || filter.kind === 'province') {
      addWeight(preferredDistricts, filter.value, 4);
    }
  }

  if (activeProfile) {
    for (const industry of activeProfile.industries ?? []) {
      addWeight(preferredCategories, industry, 3);
    }
    for (const district of activeProfile.districts ?? []) {
      addWeight(preferredDistricts, district, 3);
    }
    for (const excluded of activeProfile.excludedCategories ?? []) {
      addWeight(dismissedCategories, excluded, 2);
    }
  }

  return {
    enabled,
    preferredCategories,
    preferredInstitutions,
    preferredDistricts,
    dismissedCategories,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Computes a transparent 0..100 relevance score with human-readable reasons.
 * Never frames the score as a win probability and never hides unfamiliar opportunities.
 */
export function scoreTenderPersonalization(
  tender: TenderRecord,
  signals: PersonalizationSignals,
): PersonalizationScore {
  if (!signals.enabled) {
    return {
      score: 0,
      reasons: ['Local personalization is disabled — tenders are shown without preference weighting.'],
      disclaimer: PERSONALIZATION_DISCLAIMER,
    };
  }

  // Neutral baseline ensures unfamiliar opportunities remain visible and discoverable
  let rawScore = 30;
  const reasons: string[] = [];

  const categoryMatch = findWeight(signals.preferredCategories, tender.category);
  if (categoryMatch) {
    const boost = Math.min(30, Math.round(12 + categoryMatch.weight * 4));
    rawScore += boost;
    reasons.push(`Matches your saved category: ${tender.category}`);
  }

  const institutionMatch = findWeight(signals.preferredInstitutions, tender.procuringEntity);
  if (institutionMatch) {
    const boost = Math.min(25, Math.round(12 + institutionMatch.weight * 4));
    rawScore += boost;
    reasons.push(`Institution you follow: ${tender.procuringEntity}`);
  }

  const districtCandidates = [
    tender.district,
    ...(tender.districts ?? []),
    tender.province ?? null,
  ].filter((v): v is string => Boolean(v && v.trim()));

  let matchedDistrictLabel: string | null = null;
  let matchedDistrictWeight = 0;
  for (const candidate of districtCandidates) {
    const match = findWeight(signals.preferredDistricts, candidate);
    if (match && match.weight > matchedDistrictWeight) {
      matchedDistrictWeight = match.weight;
      matchedDistrictLabel = candidate;
    }
  }

  if (matchedDistrictLabel && matchedDistrictWeight > 0) {
    const boost = Math.min(20, Math.round(10 + matchedDistrictWeight * 3));
    rawScore += boost;
    reasons.push(`In your watched district: ${matchedDistrictLabel}`);
  }

  const dismissedMatch = findWeight(signals.dismissedCategories, tender.category);
  if (dismissedMatch && !categoryMatch) {
    const penalty = Math.min(15, Math.round(6 + dismissedMatch.weight * 3));
    rawScore -= penalty;
    reasons.push(`Lowered from dismissed category: ${tender.category} (still shown so nothing is hidden)`);
  }

  const clampedScore = Math.max(10, Math.min(100, Math.round(rawScore)));

  if (reasons.length === 0) {
    reasons.push('Unfamiliar area — shown at neutral relevance so new opportunities are never hidden.');
  }

  return {
    score: clampedScore,
    reasons,
    disclaimer: PERSONALIZATION_DISCLAIMER,
  };
}
