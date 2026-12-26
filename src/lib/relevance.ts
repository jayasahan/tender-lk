import type {
  BusinessProfile,
  RelevanceDimension,
  RelevanceEvaluation,
  RelevanceRecommendation,
  TenderRecord,
} from '../types/tender';

/**
 * Deterministic, explainable relevance decision-support evaluator.
 * Produces a transparent fit index (0–100) and actionable recommendation
 * (Pursue / Investigate / Low Fit) — explicitly NOT a statistical probability of winning.
 */
export function evaluateTenderRelevance(
  tender: TenderRecord,
  profile: BusinessProfile | null,
  nowMs: number = Date.now(),
): RelevanceEvaluation | null {
  if (!profile) return null;

  const haystack = [
    tender.title,
    tender.description,
    tender.category,
    tender.procuringEntity,
    tender.procurementMethod ?? '',
    tender.procurementGroup,
    tender.district ?? '',
    tender.location ?? '',
    tender.eligibilityCriteria.join(' '),
  ]
    .join(' ')
    .toLowerCase();

  const dimensions: RelevanceDimension[] = [];
  const matchedSignals: string[] = [];
  const missingInfo: string[] = [];
  let score = 0;

  // 1. Excluded categories check
  const excludedMatch = profile.excludedCategories.find(
    (ex) => ex.trim() && (tender.category.toLowerCase().includes(ex.toLowerCase()) || haystack.includes(ex.toLowerCase())),
  );
  if (excludedMatch) {
    dimensions.push({
      label: 'Exclusion Filter',
      status: 'mismatch',
      detail: `Matches excluded category/keyword "${excludedMatch}".`,
    });
    return {
      score: 5,
      recommendation: 'Low Fit',
      profileName: profile.name,
      matchedSignals: [],
      missingInfo: [],
      dimensions,
    };
  }

  // 2. Industry Fit (max 30)
  const matchedIndustries = profile.industries.filter(
    (ind) =>
      ind.trim() &&
      (tender.category.toLowerCase().includes(ind.toLowerCase()) ||
        ind.toLowerCase().includes(tender.category.toLowerCase()) ||
        haystack.includes(ind.toLowerCase())),
  );
  if (matchedIndustries.length > 0) {
    score += 30;
    matchedSignals.push(`Industry match: ${matchedIndustries.join(', ')}`);
    dimensions.push({
      label: 'Industry Fit',
      status: 'match',
      detail: `Aligns with ${matchedIndustries.join(', ')}.`,
    });
  } else {
    dimensions.push({
      label: 'Industry Fit',
      status: 'mismatch',
      detail: `Tender category "${tender.category}" is outside configured industries.`,
    });
  }

  // 3. Products & Services Fit (max 25)
  const matchedKeywords = profile.productsAndServices.filter(
    (kw) => kw.trim().length >= 2 && haystack.includes(kw.trim().toLowerCase()),
  );
  if (matchedKeywords.length >= 2) {
    score += 25;
    matchedSignals.push(`Capabilities: ${matchedKeywords.slice(0, 4).join(', ')}`);
    dimensions.push({
      label: 'Products & Services',
      status: 'match',
      detail: `Matched ${matchedKeywords.length} profile keywords (${matchedKeywords.slice(0, 3).join(', ')}).`,
    });
  } else if (matchedKeywords.length === 1) {
    score += 15;
    matchedSignals.push(`Capability: ${matchedKeywords[0]}`);
    dimensions.push({
      label: 'Products & Services',
      status: 'partial',
      detail: `Matched keyword "${matchedKeywords[0]}". Verify full scope in specifications.`,
    });
  } else {
    dimensions.push({
      label: 'Products & Services',
      status: 'mismatch',
      detail: 'No direct match against listed products/services keywords.',
    });
  }

  // 4. Geographic Feasibility (max 15)
  const coversAll =
    profile.districts.length === 0 ||
    profile.districts.some((d) => /all|island|national/i.test(d));
  if (coversAll) {
    score += 15;
    dimensions.push({
      label: 'Geographic Feasibility',
      status: 'match',
      detail: 'Profile covers island-wide / Sri Lanka operations.',
    });
  } else if (!tender.district) {
    score += 8;
    missingInfo.push('Exact delivery district is not published in the summary.');
    dimensions.push({
      label: 'Geographic Feasibility',
      status: 'unknown',
      detail: 'District not stated in notice summary — verify delivery location in bidding document.',
    });
  } else if (profile.districts.some((d) => d.toLowerCase() === tender.district?.toLowerCase())) {
    score += 15;
    matchedSignals.push(`District: ${tender.district}`);
    dimensions.push({
      label: 'Geographic Feasibility',
      status: 'match',
      detail: `Tender district (${tender.district}) is within your coverage area.`,
    });
  } else {
    dimensions.push({
      label: 'Geographic Feasibility',
      status: 'mismatch',
      detail: `Tender location (${tender.district}) is outside your listed districts.`,
    });
  }

  // 5. Financial Requirements (max 10)
  if (tender.estimatedValue.amount !== null && tender.estimatedValue.currency === 'LKR') {
    const val = tender.estimatedValue.amount;
    const withinMax = !profile.maxContractValueLkr || val <= profile.maxContractValueLkr;
    const withinMin = !profile.minContractValueLkr || val >= profile.minContractValueLkr;
    if (withinMax && withinMin) {
      score += 10;
      matchedSignals.push(`Within contract size range (${tender.estimatedValue.raw})`);
      dimensions.push({
        label: 'Financial Fit',
        status: 'match',
        detail: `Published value (${tender.estimatedValue.raw}) fits your target contract range.`,
      });
    } else {
      dimensions.push({
        label: 'Financial Fit',
        status: 'mismatch',
        detail: `Published value (${tender.estimatedValue.raw}) falls outside your configured LKR range.`,
      });
    }
  } else {
    score += 5;
    missingInfo.push('Estimated contract value not disclosed in LKR.');
    dimensions.push({
      label: 'Financial Fit',
      status: 'unknown',
      detail: 'Estimated value is not published in LKR; review BOQ/RFP for scale.',
    });
  }

  // 6. Deadline Feasibility (max 10)
  if (tender.status === 'closed' || tender.status === 'awarded' || tender.status === 'cancelled') {
    dimensions.push({
      label: 'Deadline Feasibility',
      status: 'mismatch',
      detail: `Notice is ${tender.status} (for reference / market intelligence only).`,
    });
  } else if (!tender.closingAt) {
    score += 5;
    missingInfo.push('Closing deadline not extracted — confirm in official PDF/portal.');
    dimensions.push({
      label: 'Deadline Feasibility',
      status: 'unknown',
      detail: 'Closing date must be confirmed inside the official notice document.',
    });
  } else {
    const daysLeft = (Date.parse(tender.closingAt) - nowMs) / (1000 * 60 * 60 * 24);
    if (daysLeft >= 7) {
      score += 10;
      matchedSignals.push(`${Math.floor(daysLeft)} days to prepare`);
      dimensions.push({
        label: 'Deadline Feasibility',
        status: 'match',
        detail: `${Math.floor(daysLeft)} days remaining — adequate window for bid preparation.`,
      });
    } else if (daysLeft > 0) {
      score += 5;
      dimensions.push({
        label: 'Deadline Feasibility',
        status: 'partial',
        detail: `Only ${Math.max(1, Math.ceil(daysLeft))} day(s) remaining — tight turnaround.`,
      });
    } else {
      dimensions.push({
        label: 'Deadline Feasibility',
        status: 'mismatch',
        detail: 'Closing date has passed.',
      });
    }
  }

  // 7. Eligibility & Certifications (max 10)
  const matchedCerts = profile.certifications.filter(
    (c) => c.trim() && haystack.includes(c.trim().toLowerCase()),
  );
  if (matchedCerts.length > 0) {
    score += 10;
    matchedSignals.push(`Certifications: ${matchedCerts.join(', ')}`);
    dimensions.push({
      label: 'Eligibility & Certifications',
      status: 'match',
      detail: `Notice references ${matchedCerts.join(', ')} matching your profile.`,
    });
  } else if (tender.eligibilityCriteria.length > 0) {
    score += 5;
    missingInfo.push('Review published eligibility criteria manually against your credentials.');
    dimensions.push({
      label: 'Eligibility & Certifications',
      status: 'partial',
      detail: `${tender.eligibilityCriteria.length} eligibility clause(s) extracted — verify compliance manually.`,
    });
  } else {
    score += 4;
    missingInfo.push('Eligibility criteria not published in summary notice.');
    dimensions.push({
      label: 'Eligibility & Certifications',
      status: 'unknown',
      detail: 'Detailed qualification requirements must be checked in official bidding documents.',
    });
  }

  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  let recommendation: RelevanceRecommendation = 'Low Fit';
  if (tender.status === 'closed' || tender.status === 'awarded' || tender.status === 'cancelled') {
    recommendation = clampedScore >= 60 ? 'Investigate' : 'Low Fit';
  } else if (clampedScore >= 68 && (matchedIndustries.length > 0 || matchedKeywords.length > 0)) {
    recommendation = 'Pursue';
  } else if (clampedScore >= 42) {
    recommendation = 'Investigate';
  }

  return {
    score: clampedScore,
    recommendation,
    profileName: profile.name,
    matchedSignals,
    missingInfo,
    dimensions,
  };
}
