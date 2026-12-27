import type { ShareBriefFormat, TenderRecord, UserTenderState } from '../types/tender';
import { formatColomboDate, formatColomboDateTime, formatCurrency } from './format';
import { computeComparableQuoteTotal } from './quoteComparison';

export interface GenerateTenderBriefParams {
  format: ShareBriefFormat;
  tender: TenderRecord;
  comparisonTenders?: TenderRecord[];
  userState?: UserTenderState | null;
  /** Strictly for local copy/print only — NEVER included in public share URLs. */
  includePrivateNotes?: boolean;
  /** Strictly for local copy/print only — NEVER included in public share URLs. */
  includeTasks?: boolean;
  /** Strictly for local copy/print only — NEVER included in public share URLs. */
  includeQuotes?: boolean;
  /** Public share URL if tender is synced; automatically omitted when tender.syncState === 'local-only'. */
  publicShareUrl?: string | null;
}

export interface GeneratedTenderBrief {
  plainText: string;
  htmlDocument: string;
  includedFields: string[];
  excludedPrivateFields: string[];
}

const FOLDED_T_SVG = `<svg width="32" height="32" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect width="64" height="64" rx="14" fill="#102A56"/>
  <path d="M14 16H50L44 26H14V16Z" fill="#87B9FF"/>
  <path d="M14 16H36L32 26H14V16Z" fill="#F7F9FC"/>
  <path d="M26 26H38V50L26 44V26Z" fill="#3478F6"/>
  <path d="M26 26L38 26L32 34L26 26Z" fill="#102A56" fill-opacity="0.35"/>
</svg>`;

function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function getLocationLabel(tender: TenderRecord): string {
  if (tender.districts && tender.districts.length > 1) {
    return `${tender.districts.join(', ')}${tender.province ? ` (${tender.province})` : ''}`;
  }
  if (tender.location) return tender.location;
  if (tender.district && tender.province) return `${tender.district}, ${tender.province}`;
  if (tender.district) return tender.district;
  if (tender.province) return tender.province;
  return 'Not specified in notice';
}

function getFinancialLabel(tender: TenderRecord): string {
  const parts: string[] = [];
  const est = formatCurrency(
    tender.estimatedValue?.amount ?? null,
    tender.estimatedValue?.currency ?? null,
    tender.estimatedValue?.raw ?? null,
  );
  if (est !== 'Not disclosed') parts.push(`Est. Value: ${est}`);
  if (tender.bidSecurity) parts.push(`Bid Security: ${tender.bidSecurity}`);
  if (tender.documentFee) parts.push(`Document Fee: ${tender.documentFee}`);
  if (tender.fundingSource) parts.push(`Funding: ${tender.fundingSource}`);
  return parts.length > 0 ? parts.join(' | ') : 'Not disclosed in source summary';
}

function getCriticalDatesLines(tender: TenderRecord): string[] {
  const lines: string[] = [];
  if (tender.publishedAt) lines.push(`Published: ${formatColomboDate(tender.publishedAt)}`);
  if (tender.criticalDates?.preBidMeetingAt) {
    lines.push(`Pre-Bid Meeting: ${formatColomboDateTime(tender.criticalDates.preBidMeetingAt)}`);
  }
  if (tender.criticalDates?.siteVisitAt) {
    const mandatoryTag = tender.hasMandatorySiteVisit ? ' (Mandatory)' : '';
    lines.push(`Site Visit: ${formatColomboDateTime(tender.criticalDates.siteVisitAt)}${mandatoryTag}`);
  }
  if (tender.criticalDates?.clarificationDeadlineAt) {
    lines.push(`Clarification Deadline: ${formatColomboDateTime(tender.criticalDates.clarificationDeadlineAt)}`);
  }
  lines.push(`Closing Deadline: ${formatColomboDateTime(tender.closingAt)}`);
  if (tender.openingAt) lines.push(`Bid Opening: ${formatColomboDateTime(tender.openingAt)}`);
  return lines;
}

function wrapHtmlDocument(title: string, subtitle: string, bodyHtml: string, footerNote: string): string {
  const generatedLabel = formatColomboDateTime(new Date().toISOString());
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — Tender LK</title>
  <style>
    :root {
      --navy: #102A56;
      --sapphire: #3478F6;
      --highlight: #87B9FF;
      --pearl: #F7F9FC;
      --ink: #0F172A;
      --muted: #475569;
      --border: #CBD5E1;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      color: var(--ink);
      background: #FFFFFF;
      line-height: 1.5;
      font-size: 13px;
    }
    .sheet { max-width: 820px; margin: 0 auto; }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 2px solid var(--navy);
      margin-bottom: 18px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand-name { font-size: 18px; font-weight: 800; color: var(--navy); letter-spacing: -0.02em; }
    .brand-sub { font-size: 11px; color: var(--muted); }
    .meta-stamp { text-align: right; font-size: 11px; color: var(--muted); }
    h1 { font-size: 18px; color: var(--navy); margin: 0 0 6px; line-height: 1.3; }
    h2 {
      font-size: 12.5px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--navy);
      border-bottom: 1px solid var(--border);
      padding-bottom: 4px;
      margin: 18px 0 8px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px 18px;
      background: var(--pearl);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px 14px;
      margin: 12px 0;
    }
    .kv-label { font-size: 10.5px; font-weight: 700; text-transform: uppercase; color: var(--muted); }
    .kv-val { font-size: 12.5px; font-weight: 600; color: var(--ink); margin-top: 2px; }
    ul { margin: 6px 0; padding-left: 18px; }
    li { margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12px; }
    th, td { border: 1px solid var(--border); padding: 7px 9px; text-align: left; vertical-align: top; }
    th { background: var(--pearl); color: var(--navy); font-weight: 700; }
    .private-box {
      border: 1px dashed var(--sapphire);
      background: #EFF6FF;
      border-radius: 8px;
      padding: 10px 12px;
      margin-top: 14px;
    }
    .footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
      font-size: 11px;
      color: var(--muted);
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    a { color: var(--sapphire); word-break: break-all; }
    @media print {
      body { padding: 12px; font-size: 11.5px; }
      .sheet { max-width: 100%; }
      a { color: var(--navy); text-decoration: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="header">
      <div class="brand">
        ${FOLDED_T_SVG}
        <div>
          <div class="brand-name">Tender LK</div>
          <div class="brand-sub">${escapeHtml(subtitle)}</div>
        </div>
      </div>
      <div class="meta-stamp">
        <div>Generated: ${escapeHtml(generatedLabel)}</div>
        <div>Sri Lanka Public Procurement Intelligence</div>
      </div>
    </header>
    ${bodyHtml}
    <footer class="footer">
      <span>${escapeHtml(footerNote)}</span>
      <span>Verify all terms against the official procuring entity notice.</span>
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Pure brief generator supporting 5 structured formats with strict privacy-by-default.
 * Private notes, tasks, and supplier quotes are excluded unless explicitly opted in.
 * Profit margins, warehouse locations, AI chats, business profiles, and API keys are NEVER included.
 */
export function generateTenderBrief(params: GenerateTenderBriefParams): GeneratedTenderBrief {
  const {
    format,
    tender,
    comparisonTenders = [],
    userState = null,
    includePrivateNotes = false,
    includeTasks = false,
    includeQuotes = false,
    publicShareUrl = null,
  } = params;

  const isLocalOnly = tender.syncState === 'local-only';
  const effectivePublicUrl = isLocalOnly ? null : safeHref(publicShareUrl);
  const officialUrl = safeHref(tender.sourceUrl) ?? tender.sourceUrl;
  const ref = tender.referenceNumber ?? tender.sourceId;
  const deadline = formatColomboDateTime(tender.closingAt);
  const location = getLocationLabel(tender);
  const financial = getFinancialLabel(tender);
  const criticalDates = getCriticalDatesLines(tender);

  const includedFields: string[] = [
    'Title & Reference Number',
    'Procuring Entity',
    'Closing Deadline (Asia/Colombo)',
    'Location & District',
    'Official Source URL',
  ];

  if (effectivePublicUrl) {
    includedFields.push('Tender LK Public Brief Link');
  }

  const excludedPrivateFields: string[] = [
    'Profit Margins & Bid Economics',
    'Warehouse & Logistics Locations',
    'AI Chat History',
    'Business Profiles',
    'API Keys & Credentials',
  ];

  const hasNotes = Boolean(userState?.notes && userState.notes.trim());
  const hasTasks = Boolean(userState?.tasks && userState.tasks.length > 0);
  const hasQuotes = Boolean(userState?.supplierQuotes && userState.supplierQuotes.length > 0);

  const shouldIncludeNotes = includePrivateNotes && hasNotes;
  const shouldIncludeTasks = includeTasks && hasTasks;
  const shouldIncludeQuotes = includeQuotes && hasQuotes;

  if (shouldIncludeNotes) {
    includedFields.push('Private Notes (explicit opt-in)');
  } else {
    excludedPrivateFields.push('Private Notes');
  }

  if (shouldIncludeTasks) {
    includedFields.push('Assigned Follow-Up Tasks (explicit opt-in)');
  } else {
    excludedPrivateFields.push('Internal Follow-Up Tasks');
  }

  if (shouldIncludeQuotes) {
    includedFields.push('Private Supplier Quotes (explicit opt-in)');
  } else {
    excludedPrivateFields.push('Supplier Quotes');
  }

  const privatePlainLines: string[] = [];
  let privateHtmlBlock = '';

  if (shouldIncludeNotes && userState) {
    privatePlainLines.push(`\n[Private Notes — Internal Only]\n${userState.notes.trim()}`);
    privateHtmlBlock += `<div class="private-box"><strong>Private Notes (Internal Only)</strong><p style="margin:6px 0 0;white-space:pre-wrap;">${escapeHtml(userState.notes.trim())}</p></div>`;
  }

  if (shouldIncludeTasks && userState) {
    const taskLines = userState.tasks.map(
      (t) =>
        `- [${t.done ? 'x' : ' '}] ${t.title}${t.assignee ? ` (Owner: ${t.assignee})` : ''}${t.dueDate ? ` — Due: ${formatColomboDate(t.dueDate)}` : ''}`,
    );
    privatePlainLines.push(`\n[Assigned Follow-Up Tasks — Internal Only]\n${taskLines.join('\n')}`);
    privateHtmlBlock += `<div class="private-box"><strong>Assigned Follow-Up Tasks (Internal Only)</strong><ul>${userState.tasks
      .map(
        (t) =>
          `<li>${t.done ? '&#9745;' : '&#9744;'} ${escapeHtml(t.title)}${t.assignee ? ` <em>(${escapeHtml(t.assignee)})</em>` : ''}${t.dueDate ? ` — Due ${escapeHtml(formatColomboDate(t.dueDate))}` : ''}</li>`,
      )
      .join('')}</ul></div>`;
  }

  if (shouldIncludeQuotes && userState?.supplierQuotes) {
    const quoteLines = userState.supplierQuotes.map((q) => {
      const total = computeComparableQuoteTotal(q);
      const totalLabel = total !== null ? formatCurrency(total, q.currency) : 'Unpriced';
      return `- ${q.supplierName} (${q.itemOrScope || 'Scope'}): ${totalLabel}${q.leadTimeDays ? `, Lead: ${q.leadTimeDays}d` : ''}${q.selected ? ' [Shortlisted]' : ''}`;
    });
    privatePlainLines.push(`\n[Private Supplier Quotes — Internal Only]\n${quoteLines.join('\n')}`);
    privateHtmlBlock += `<div class="private-box"><strong>Private Supplier Quotes (Internal Only)</strong><table><thead><tr><th>Supplier</th><th>Scope</th><th>Comparable Total</th><th>Lead Time</th></tr></thead><tbody>${userState.supplierQuotes
      .map((q) => {
        const total = computeComparableQuoteTotal(q);
        const totalLabel = total !== null ? formatCurrency(total, q.currency) : 'Unpriced';
        return `<tr><td>${escapeHtml(q.supplierName)}${q.selected ? ' (Shortlisted)' : ''}</td><td>${escapeHtml(q.itemOrScope || '—')}</td><td>${escapeHtml(totalLabel)}</td><td>${q.leadTimeDays !== null ? `${q.leadTimeDays} days` : '—'}</td></tr>`;
      })
      .join('')}</tbody></table></div>`;
  }

  const footerNote =
    shouldIncludeNotes || shouldIncludeTasks || shouldIncludeQuotes
      ? 'Contains opted-in internal workspace items — for private/local distribution only.'
      : 'Public procurement data only — private workspace data excluded.';

  if (format === 'quick') {
    const lines = [
      'TENDER LK — Public Procurement Notice',
      `Title: ${tender.title}`,
      `Institution: ${tender.procuringEntity}`,
      `Reference: ${ref}`,
      `Deadline: ${deadline}`,
      `Location: ${location}`,
      `Category: ${tender.category}`,
      tender.ai?.plainEnglishSummary ? `\nSummary: ${tender.ai.plainEnglishSummary}` : '',
      `\nOfficial Source: ${officialUrl}`,
      effectivePublicUrl ? `Tender LK Public Brief: ${effectivePublicUrl}` : '',
      ...privatePlainLines,
    ].filter(Boolean);

    const htmlBody = `
      <h1>${escapeHtml(tender.title)}</h1>
      <div class="grid">
        <div><div class="kv-label">Procuring Entity</div><div class="kv-val">${escapeHtml(tender.procuringEntity)}</div></div>
        <div><div class="kv-label">Reference</div><div class="kv-val">${escapeHtml(ref)}</div></div>
        <div><div class="kv-label">Closing Deadline</div><div class="kv-val">${escapeHtml(deadline)}</div></div>
        <div><div class="kv-label">Location</div><div class="kv-val">${escapeHtml(location)}</div></div>
      </div>
      ${tender.ai?.plainEnglishSummary ? `<h2>Summary</h2><p>${escapeHtml(tender.ai.plainEnglishSummary)}</p>` : ''}
      <h2>Official Links</h2>
      <ul>
        <li>Official Source: <a href="${escapeHtml(officialUrl)}">${escapeHtml(officialUrl)}</a></li>
        ${effectivePublicUrl ? `<li>Tender LK Public Brief: <a href="${escapeHtml(effectivePublicUrl)}">${escapeHtml(effectivePublicUrl)}</a></li>` : ''}
      </ul>
      ${privateHtmlBlock}
    `;

    return {
      plainText: lines.join('\n'),
      htmlDocument: wrapHtmlDocument(tender.title, 'Quick Share Brief', htmlBody, footerNote),
      includedFields,
      excludedPrivateFields,
    };
  }

  if (format === 'executive') {
    includedFields.push('Critical Dates', 'Financial Terms', 'Key Requirements');
    const summaryText = tender.ai?.executiveSummary || tender.ai?.plainEnglishSummary || tender.description;
    const reqs =
      tender.eligibilityCriteria.length > 0
        ? tender.eligibilityCriteria
        : tender.ai?.keyCommercialRequirements ?? [];

    const lines = [
      'TENDER LK — EXECUTIVE BRIEF',
      '========================================',
      `Title: ${tender.title}`,
      `Reference: ${ref}`,
      `Procuring Entity: ${tender.procuringEntity}`,
      `Category / Group: ${tender.category} (${tender.procurementGroup})`,
      `Location: ${location}`,
      `Financial Terms: ${financial}`,
      '',
      'CRITICAL DATES (Asia/Colombo):',
      ...criticalDates.map((d) => `- ${d}`),
      '',
      'EXECUTIVE SUMMARY:',
      summaryText || 'No summary provided in notice.',
      ...(reqs.length > 0 ? ['', 'KEY REQUIREMENTS:', ...reqs.map((r) => `- ${r}`)] : []),
      '',
      'OFFICIAL LINKS:',
      `- Source Notice: ${officialUrl}`,
      ...(effectivePublicUrl ? [`- Tender LK Public Brief: ${effectivePublicUrl}`] : []),
      `Generated: ${formatColomboDateTime(new Date().toISOString())}`,
      ...privatePlainLines,
    ];

    const htmlBody = `
      <h1>${escapeHtml(tender.title)}</h1>
      <div class="grid">
        <div><div class="kv-label">Procuring Entity</div><div class="kv-val">${escapeHtml(tender.procuringEntity)}</div></div>
        <div><div class="kv-label">Reference Number</div><div class="kv-val">${escapeHtml(ref)}</div></div>
        <div><div class="kv-label">Category &amp; Group</div><div class="kv-val">${escapeHtml(tender.category)} (${escapeHtml(tender.procurementGroup)})</div></div>
        <div><div class="kv-label">Location</div><div class="kv-val">${escapeHtml(location)}</div></div>
        <div><div class="kv-label">Closing Deadline</div><div class="kv-val">${escapeHtml(deadline)}</div></div>
        <div><div class="kv-label">Financial Terms</div><div class="kv-val">${escapeHtml(financial)}</div></div>
      </div>
      <h2>Executive Summary</h2>
      <p>${escapeHtml(summaryText || 'No summary provided in notice.')}</p>
      <h2>Critical Dates (Asia/Colombo)</h2>
      <ul>${criticalDates.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
      ${reqs.length > 0 ? `<h2>Key Requirements</h2><ul>${reqs.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>` : ''}
      <h2>Official Links</h2>
      <ul>
        <li>Official Source: <a href="${escapeHtml(officialUrl)}">${escapeHtml(officialUrl)}</a></li>
        ${effectivePublicUrl ? `<li>Tender LK Public Brief: <a href="${escapeHtml(effectivePublicUrl)}">${escapeHtml(effectivePublicUrl)}</a></li>` : ''}
      </ul>
      ${privateHtmlBlock}
    `;

    return {
      plainText: lines.join('\n'),
      htmlDocument: wrapHtmlDocument(tender.title, 'Executive Procurement Brief', htmlBody, footerNote),
      includedFields,
      excludedPrivateFields,
    };
  }

  if (format === 'assistant') {
    includedFields.push('Required Documents', 'Verification Questions', 'Follow-Up Deadlines');
    const docs = tender.requiredDocuments.length > 0 ? tender.requiredDocuments : ['Verify required submission documents in official bidding document.'];
    const questions =
      tender.ai?.clarificationQuestions && tender.ai.clarificationQuestions.length > 0
        ? tender.ai.clarificationQuestions
        : [
            'Confirm exact bid submission address and sealed envelope labeling.',
            'Verify whether site visit or pre-bid meeting attendance is mandatory.',
            'Confirm bid security validity period and acceptable issuing bank format.',
          ];

    const lines = [
      'TENDER LK — ASSISTANT DELEGATION BRIEF',
      '========================================',
      `Tender: ${tender.title}`,
      `Institution: ${tender.procuringEntity}`,
      `Reference: ${ref}`,
      `Follow-Up / Closing Deadline: ${deadline}`,
      `Location: ${location}`,
      '',
      'SUMMARY:',
      tender.ai?.plainEnglishSummary || tender.description || 'Review attached official notice.',
      '',
      'REQUIRED DOCUMENTS (SOURCE-LISTED):',
      ...docs.map((d) => `- ${d}`),
      '',
      'VERIFICATION QUESTIONS:',
      ...questions.map((q) => `- ${q}`),
      '',
      'OFFICIAL LINKS:',
      `- Official Notice: ${officialUrl}`,
      ...(effectivePublicUrl ? [`- Tender LK Public Brief: ${effectivePublicUrl}`] : []),
      ...privatePlainLines,
    ];

    const htmlBody = `
      <h1>${escapeHtml(tender.title)}</h1>
      <div class="grid">
        <div><div class="kv-label">Procuring Entity</div><div class="kv-val">${escapeHtml(tender.procuringEntity)}</div></div>
        <div><div class="kv-label">Reference</div><div class="kv-val">${escapeHtml(ref)}</div></div>
        <div><div class="kv-label">Closing / Follow-Up Deadline</div><div class="kv-val">${escapeHtml(deadline)}</div></div>
        <div><div class="kv-label">Location</div><div class="kv-val">${escapeHtml(location)}</div></div>
      </div>
      <h2>Briefing Summary</h2>
      <p>${escapeHtml(tender.ai?.plainEnglishSummary || tender.description || 'Review attached official notice.')}</p>
      <h2>Required Documents</h2>
      <ul>${docs.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
      <h2>Verification Questions</h2>
      <ul>${questions.map((q) => `<li>${escapeHtml(q)}</li>`).join('')}</ul>
      <h2>Official Links</h2>
      <ul>
        <li>Official Source: <a href="${escapeHtml(officialUrl)}">${escapeHtml(officialUrl)}</a></li>
        ${effectivePublicUrl ? `<li>Tender LK Public Brief: <a href="${escapeHtml(effectivePublicUrl)}">${escapeHtml(effectivePublicUrl)}</a></li>` : ''}
      </ul>
      ${privateHtmlBlock}
    `;

    return {
      plainText: lines.join('\n'),
      htmlDocument: wrapHtmlDocument(tender.title, 'Assistant Delegation Brief', htmlBody, footerNote),
      includedFields,
      excludedPrivateFields,
    };
  }

  if (format === 'technical') {
    includedFields.push('Technical Scope', 'Eligibility Criteria', 'Submission Requirements', 'Attachments');
    const attachments = tender.attachments ?? [];
    const lines = [
      'TENDER LK — TECHNICAL & COMPLIANCE BRIEF',
      '========================================',
      `Title: ${tender.title}`,
      `Reference: ${ref}`,
      `Procuring Entity: ${tender.procuringEntity}`,
      `Procurement Method: ${tender.procurementMethod ?? 'Not specified'}`,
      `Procurement Group: ${tender.procurementGroup}`,
      `Delivery / Site Location: ${tender.deliveryLocation || tender.projectLocation || location}`,
      `Closing Deadline: ${deadline}`,
      '',
      'TECHNICAL DESCRIPTION & SCOPE:',
      tender.description || 'Refer to official bidding documents.',
      '',
      'SUBMISSION REQUIREMENTS:',
      tender.submissionRequirements || 'Not specified in extracted summary — check official document.',
      ...(tender.eligibilityCriteria.length > 0
        ? ['', 'VERIFIED ELIGIBILITY CRITERIA:', ...tender.eligibilityCriteria.map((e) => `- ${e}`)]
        : []),
      ...(tender.requiredDocuments.length > 0
        ? ['', 'SOURCE-LISTED REQUIRED DOCUMENTS:', ...tender.requiredDocuments.map((d) => `- ${d}`)]
        : []),
      ...(attachments.length > 0
        ? ['', 'OFFICIAL ATTACHMENTS:', ...attachments.map((a) => `- ${a.title}: ${a.url}`)]
        : []),
      '',
      `Official Source: ${officialUrl}`,
      ...(effectivePublicUrl ? [`Tender LK Public Brief: ${effectivePublicUrl}`] : []),
      ...privatePlainLines,
    ];

    const htmlBody = `
      <h1>${escapeHtml(tender.title)}</h1>
      <div class="grid">
        <div><div class="kv-label">Reference</div><div class="kv-val">${escapeHtml(ref)}</div></div>
        <div><div class="kv-label">Procuring Entity</div><div class="kv-val">${escapeHtml(tender.procuringEntity)}</div></div>
        <div><div class="kv-label">Method &amp; Group</div><div class="kv-val">${escapeHtml(tender.procurementMethod ?? 'Not specified')} / ${escapeHtml(tender.procurementGroup)}</div></div>
        <div><div class="kv-label">Delivery / Site Location</div><div class="kv-val">${escapeHtml(tender.deliveryLocation || tender.projectLocation || location)}</div></div>
        <div><div class="kv-label">Closing Deadline</div><div class="kv-val">${escapeHtml(deadline)}</div></div>
        <div><div class="kv-label">Bid Security</div><div class="kv-val">${escapeHtml(tender.bidSecurity ?? 'Not specified')}</div></div>
      </div>
      <h2>Technical Scope &amp; Description</h2>
      <p>${escapeHtml(tender.description || 'Refer to official bidding documents.')}</p>
      <h2>Submission Requirements</h2>
      <p>${escapeHtml(tender.submissionRequirements || 'Not specified in extracted summary — check official document.')}</p>
      ${tender.eligibilityCriteria.length > 0 ? `<h2>Verified Eligibility Criteria</h2><ul>${tender.eligibilityCriteria.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>` : ''}
      ${tender.requiredDocuments.length > 0 ? `<h2>Source-Listed Required Documents</h2><ul>${tender.requiredDocuments.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>` : ''}
      ${attachments.length > 0 ? `<h2>Official Attachments</h2><ul>${attachments.map((a) => {
        const href = safeHref(a.url);
        return `<li>${href ? `<a href="${escapeHtml(href)}">${escapeHtml(a.title)}</a>` : escapeHtml(a.title)}</li>`;
      }).join('')}</ul>` : ''}
      <h2>Official Links</h2>
      <ul>
        <li>Official Source: <a href="${escapeHtml(officialUrl)}">${escapeHtml(officialUrl)}</a></li>
        ${effectivePublicUrl ? `<li>Tender LK Public Brief: <a href="${escapeHtml(effectivePublicUrl)}">${escapeHtml(effectivePublicUrl)}</a></li>` : ''}
      </ul>
      ${privateHtmlBlock}
    `;

    return {
      plainText: lines.join('\n'),
      htmlDocument: wrapHtmlDocument(tender.title, 'Technical Specification Brief', htmlBody, footerNote),
      includedFields,
      excludedPrivateFields,
    };
  }

  // format === 'comparison'
  const uniqueTenders: TenderRecord[] = [tender];
  for (const item of comparisonTenders) {
    if (!uniqueTenders.some((existing) => existing.id === item.id)) {
      uniqueTenders.push(item);
    }
  }
  includedFields.push(`Multi-Tender Comparison (${uniqueTenders.length} tenders)`);

  const plainRows = uniqueTenders.map(
    (t, idx) =>
      `${idx + 1}. ${t.title}\n   Entity: ${t.procuringEntity}\n   Ref: ${t.referenceNumber ?? t.sourceId} | Deadline: ${formatColomboDateTime(t.closingAt)}\n   Location: ${getLocationLabel(t)} | Category: ${t.category}\n   Financials: ${getFinancialLabel(t)}\n   Official URL: ${t.sourceUrl}`,
  );

  const lines = [
    `TENDER LK — MULTI-TENDER COMPARISON BRIEF (${uniqueTenders.length} TENDERS)`,
    '========================================',
    ...plainRows,
    ...privatePlainLines,
  ];

  const htmlRows = uniqueTenders
    .map((t) => {
      const href = safeHref(t.sourceUrl);
      return `<tr>
        <td><strong>${escapeHtml(t.title)}</strong><br/><span style="color:#475569;font-size:11px;">Ref: ${escapeHtml(t.referenceNumber ?? t.sourceId)}</span></td>
        <td>${escapeHtml(t.procuringEntity)}</td>
        <td>${escapeHtml(formatColomboDateTime(t.closingAt))}</td>
        <td>${escapeHtml(getLocationLabel(t))}</td>
        <td>${escapeHtml(getFinancialLabel(t))}</td>
        <td>${href ? `<a href="${escapeHtml(href)}">Notice</a>` : '—'}</td>
      </tr>`;
    })
    .join('');

  const htmlBody = `
    <h1>Multi-Tender Comparison Brief (${uniqueTenders.length} Tenders)</h1>
    <table>
      <thead>
        <tr>
          <th>Tender &amp; Reference</th>
          <th>Procuring Entity</th>
          <th>Closing Deadline</th>
          <th>Location</th>
          <th>Financial Terms</th>
          <th>Source</th>
        </tr>
      </thead>
      <tbody>${htmlRows}</tbody>
    </table>
    ${privateHtmlBlock}
  `;

  return {
    plainText: lines.join('\n'),
    htmlDocument: wrapHtmlDocument(
      `Comparison Brief (${uniqueTenders.length} Tenders)`,
      'Multi-Tender Comparison Brief',
      htmlBody,
      footerNote,
    ),
    includedFields,
    excludedPrivateFields,
  };
}
