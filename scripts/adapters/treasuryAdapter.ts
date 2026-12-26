import { fetchTreasuryTenders } from '../connectors/treasury.ts';
import { extractProjectVsOfficeLocation } from '../../src/lib/sriLankaGeography.ts';
import { detectLanguages, detectNoticeType } from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

export const treasuryAdapter: SourceAdapterFn = async (entry, ctx) => {
  const maxPages = Number(entry.connectorConfig?.maxPages ?? 5);
  const maxPdfParses = ctx.skipPdf ? 0 : Number(entry.connectorConfig?.maxPdfParses ?? 14);
  const res = await fetchTreasuryTenders(ctx.nowIso, {
    maxPages,
    maxPdfParses,
    cachedAttachments: ctx.cachedAttachments,
  });

  const enriched = res.records.map((r) => {
    const geo = extractProjectVsOfficeLocation({
      title: r.title,
      description: r.description,
      procuringEntity: r.procuringEntity,
      sourceProvince: entry.province,
      sourceDistrict: entry.district,
    });
    const noticeType = detectNoticeType(r.title, r.description, r.procurementMethod);
    const languages = detectLanguages(`${r.title} ${r.description}`);
    return {
      ...r,
      noticeType,
      province: geo.province,
      district: r.district ?? geo.district,
      projectLocation: geo.projectLocation,
      officeLocation: geo.officeLocation,
      languages,
      extractionMethod: r.attachments.some((a) => a.extractedExcerpt)
        ? ('pdf-text' as const)
        : ('html-structured' as const),
      extractionConfidence: r.closingAt && r.referenceNumber ? ('high' as const) : ('medium' as const),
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
