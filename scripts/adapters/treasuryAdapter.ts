import { fetchTreasuryTenders } from '../connectors/treasury.ts';
import { extractProjectVsOfficeLocation } from '../../src/lib/sriLankaGeography.ts';
import { decodeHtmlEntities, extractStructuredDates } from '../lib/dateExtractor.ts';
import { computeTenderStatus, detectLanguages, detectNoticeType } from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

export const treasuryAdapter: SourceAdapterFn = async (entry, ctx) => {
  const maxPages = Number(entry.connectorConfig?.maxPages ?? 5);
  const maxPdfParses = ctx.skipPdf ? 0 : Number(entry.connectorConfig?.maxPdfParses ?? 24);
  const res = await fetchTreasuryTenders(ctx.nowIso, {
    maxPages,
    maxPdfParses,
    cachedAttachments: ctx.cachedAttachments,
  });

  const enriched = res.records.map((r) => {
    const cleanTitle = decodeHtmlEntities(r.title).replace(/\s+/g, ' ').trim();
    const cleanDesc = decodeHtmlEntities(r.description).trim();
    const attachmentExcerpts = r.attachments
      .map((a) => a.extractedExcerpt ?? '')
      .filter(Boolean)
      .join('\n');
    const combinedText = `${cleanTitle}\n${cleanDesc}\n${attachmentExcerpts}`;
    const hasPdfText = r.attachments.some((a) => Boolean(a.extractedExcerpt));
    const structured = extractStructuredDates({
      text: combinedText,
      sourceUrl: hasPdfText ? (r.attachments.find((a) => a.extractedExcerpt)?.url ?? r.sourceUrl) : r.sourceUrl,
      method: hasPdfText ? 'pdf-text' : 'html-text',
      documentId: hasPdfText ? (r.attachments.find((a) => a.extractedExcerpt)?.id ?? null) : null,
      verifiedAt: ctx.nowIso,
      existingClosingAt: r.closingAt,
      existingOpeningAt: r.openingAt,
      existingPublishedAt: r.publishedAt,
    });
    const closingAt = structured.closingAt ?? r.closingAt;
    const openingAt = structured.openingAt ?? r.openingAt;
    const geo = extractProjectVsOfficeLocation({
      title: cleanTitle,
      description: cleanDesc,
      procuringEntity: r.procuringEntity,
      sourceProvince: entry.province,
      sourceDistrict: entry.district,
    });
    const noticeType = detectNoticeType(cleanTitle, cleanDesc, r.procurementMethod);
    const languages = detectLanguages(`${cleanTitle} ${cleanDesc}`);
    const status = computeTenderStatus(closingAt, `${r.procurementMethod ?? ''} ${cleanTitle} ${cleanDesc.slice(0, 200)}`, ctx.now, r.publishedAt);
    return {
      ...r,
      title: cleanTitle,
      description: cleanDesc,
      closingAt,
      openingAt,
      closingTimeExplicit: structured.closingTimeExplicit,
      closingDateEvidence: structured.closingDateEvidence,
      dateConflicts: structured.dateConflicts.length > 0 ? structured.dateConflicts : undefined,
      status,
      noticeType,
      province: geo.province,
      district: r.district ?? geo.district,
      projectLocation: geo.projectLocation,
      officeLocation: geo.officeLocation,
      languages,
      extractionMethod: hasPdfText
        ? ('pdf-text' as const)
        : ('html-structured' as const),
      extractionConfidence: closingAt && r.referenceNumber ? ('high' as const) : ('medium' as const),
      sourceCitations: [
        {
          sourceId: entry.id,
          sourceLabel: entry.shortLabel,
          sourceUrl: r.sourceUrl,
          language: languages.join(', '),
          seenAt: ctx.nowIso,
        },
      ],
    };
  });

  return {
    tenders: enriched,
    planned: [],
    awards: [],
    health: res.health,
    httpStatus: res.health.status === 'unreachable' ? 0 : 200,
    failureKind: res.health.status === 'unreachable' ? 'tcp-timeout' : 'none',
    diagnostic: res.health.errorMessage,
  };
};
