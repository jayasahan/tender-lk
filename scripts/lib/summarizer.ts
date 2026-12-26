import type { TenderAiInsight, TenderRecord } from '../../src/types/tender.ts';

function formatReadableDateColombo(iso: string | null): string {
  if (!iso) return 'not specified in published notice';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Colombo',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso)) + ' LKT';
  } catch {
    return iso;
  }
}

/**
 * Generates a strictly source-grounded intelligence summary from verified fields
 * and extracted official attachment text. Never fabricates figures, eligibility
 * thresholds, or win probabilities.
 */
export function buildGroundedSummary(
  tender: TenderRecord,
  nowIso: string,
  generatedBy: string = 'Tender LK Grounded Analyzer (Deterministic)',
): TenderAiInsight {
  const refTag = tender.referenceNumber ? `Ref: ${tender.referenceNumber}` : `ID: ${tender.sourceId}`;
  const methodPhrase = tender.procurementMethod ? ` via ${tender.procurementMethod}` : '';
  const deadlinePhrase = tender.closingAt
    ? `Submissions close on ${formatReadableDateColombo(tender.closingAt)}.`
    : 'Exact closing deadline is not specified in the summary notice — verify inside official attachments.';

  const plainEnglishSummary =
    tender.status === 'awarded'
      ? `${tender.procuringEntity} published a contract award notice for "${tender.title}" (${refTag})${methodPhrase}.${tender.estimatedValue.raw ? ` Disclosed contract amount: ${tender.estimatedValue.raw}.` : ''}`
      : `${tender.procuringEntity} invites bids for "${tender.title}" (${refTag})${methodPhrase}. ${deadlinePhrase}`;

  const execParts: string[] = [
    `Procuring Entity: ${tender.procuringEntity} (${tender.category}, ${tender.procurementGroup}).`,
    tender.status === 'awarded'
      ? `Status: Contract Awarded.${tender.estimatedValue.raw ? ` Published contract figure: ${tender.estimatedValue.raw}.` : ' Contract value not stated in summary text.'}`
      : `Status: ${tender.status.replace('-', ' ').toUpperCase()}. ${deadlinePhrase}`,
  ];
  if (tender.fundingSource) execParts.push(`Funding Source: ${tender.fundingSource}.`);
  if (tender.district) execParts.push(`Identified Location/District: ${tender.district}, Sri Lanka.`);
  if (tender.attachments.length > 0) {
    execParts.push(
      `Official Documents Available: ${tender.attachments.map((a) => a.title).join(', ')}.`,
    );
  }

  const keyCommercialRequirements: string[] = [];
  if (tender.procurementMethod) keyCommercialRequirements.push(`Procurement Method: ${tender.procurementMethod}`);
  if (tender.estimatedValue.raw) {
    keyCommercialRequirements.push(`Published Value / Price: ${tender.estimatedValue.raw}`);
  } else {
    keyCommercialRequirements.push('Estimated Contract Value: Not disclosed in published notice');
  }
  if (tender.bidSecurity) {
    keyCommercialRequirements.push(`Bid Security Required: ${tender.bidSecurity}`);
  } else if (tender.status !== 'awarded') {
    keyCommercialRequirements.push('Bid Security: Verify exact amount/validity in official bidding document');
  }
  if (tender.documentFee) {
    keyCommercialRequirements.push(`Document Fee: ${tender.documentFee}`);
  }
  if (tender.submissionRequirements) {
    keyCommercialRequirements.push(`Submission: ${tender.submissionRequirements}`);
  }

  const potentialRisks: string[] = [];
  if (!tender.closingAt && tender.status !== 'awarded') {
    potentialRisks.push('Closing date/time was not explicitly parsed from the notice summary — inspect the official PDF/portal before committing preparation effort.');
  }
  if (tender.status === 'closing-soon') {
    potentialRisks.push('Short lead time: submission deadline falls within 7 days — confirm bid security issuance and physical/online delivery feasibility immediately.');
  }
  if (tender.eligibilityCriteria.length === 0 && tender.status !== 'awarded') {
    potentialRisks.push('Detailed qualification criteria (turnover, CIDA/ICTAD grade, past experience) are not listed in the summary text and must be verified in the full bidding document.');
  }
  if (tender.attachments.length === 0 && tender.status !== 'awarded') {
    potentialRisks.push('No direct PDF attachment was indexed — download full specifications directly from the official notice link.');
  }
  if (tender.isAmended) {
    potentialRisks.push(`Notice has ${tender.amendments.length} recorded update(s)/amendment(s) — ensure latest addendum is incorporated.`);
  }
  if (potentialRisks.length === 0) {
    potentialRisks.push('Standard public procurement compliance risk: verify bid validity period, addenda, and exact sealing/submission format in the authoritative notice.');
  }

  const documentChecklist: string[] =
    tender.requiredDocuments.length > 0
      ? [...tender.requiredDocuments]
      : tender.status === 'awarded'
        ? ['Review Contract Award Notice for market benchmarking & winning bid details']
        : [
            'Download and inspect complete official Bidding Document / RFP',
            'Valid Sri Lanka Business Registration & Tax/VAT Certificates',
            'Verify Bid Security / Bid Bond requirements and validity window',
            'Confirm eligibility proof (past similar contracts, audited accounts, certifications)',
            'Authorized signatory letter / Power of Attorney & sealed submission compliance',
          ];

  const clarificationQuestions: string[] = [];
  if (!tender.closingAt && tender.status !== 'awarded') {
    clarificationQuestions.push('What is the exact closing date, local time (LKT), and physical/e-GP submission channel?');
  }
  if (!tender.bidSecurity && tender.status !== 'awarded') {
    clarificationQuestions.push('Is a Bid Security required, and what bank guarantee format and validity duration apply?');
  }
  if (tender.eligibilityCriteria.length === 0 && tender.status !== 'awarded') {
    clarificationQuestions.push('What minimum annual turnover, CIDA/ICTAD grading, or prior similar contract references are mandatory?');
  }
  if (!tender.contactInfo.email && !tender.contactInfo.phone) {
    clarificationQuestions.push('Who is the designated procurement contact officer for pre-bid queries and clarifications?');
  }
  if (clarificationQuestions.length === 0) {
    clarificationQuestions.push('Have any pre-bid meeting minutes or corrigenda been issued since the publication date?');
  }

  const citations: string[] = [`${tender.sourceLabel} — ${refTag} (${tender.sourceUrl})`];
  for (const att of tender.attachments.slice(0, 3)) {
    citations.push(`Official Attachment: ${att.title} (${att.url})`);
  }

  return {
    plainEnglishSummary,
    executiveSummary: execParts.join(' '),
    keyCommercialRequirements,
    potentialRisks,
    documentChecklist,
    clarificationQuestions,
    citations,
    generatedAt: nowIso,
    generatedBy,
    sourceContentHash: tender.contentHash,
  };
}
