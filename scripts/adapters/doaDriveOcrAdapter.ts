import crypto from 'node:crypto';
import { load } from 'cheerio';
import type { TenderAttachment, TenderRecord } from '../../src/types/tender.ts';
import { extractRichGeography } from '../../src/lib/sriLankaGeography.ts';
import {
  getCachedDocument,
  loadDocumentCache,
  saveDocumentCache,
  setCachedDocument,
} from '../lib/documentCache.ts';
import { extractDocumentTextFromBuffer } from '../lib/documentIntelligence.ts';
import { safeFetch } from '../lib/httpClient.ts';
import {
  categorizeTender,
  computeContentHash,
  computeTenderStatus,
  detectLanguages,
  detectNoticeType,
  extractCriticalDates,
  extractFactsFromNoticeText,
  inferProcurementGroup,
  normalizeWhitespace,
} from '../lib/utils.ts';
import type { SourceAdapterFn } from './types.ts';

function shortHash(val: string): string {
  return crypto.createHash('sha1').update(val).digest('hex').slice(0, 10);
}

const DRIVE_ID_RE = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?[^"']*id=)([A-Za-z0-9_-]{20,60})/gi;

export function extractGoogleDriveFileIds(html: string): { id: string; label: string }[] {
  const $ = load(html);
  const results: { id: string; label: string }[] = [];
  const seen = new Set<string>();

  $('a[href*="drive.google.com"]').each((_i, el) => {
    const href = $(el).attr('href') || '';
    const match = href.match(/(?:\/file\/d\/|[?&]id=)([A-Za-z0-9_-]{20,60})/);
    if (!match?.[1] || seen.has(match[1])) return;
    seen.add(match[1]);
    const ctx = normalizeWhitespace(
      $(el).text() || $(el).closest('tr, li, p, div').text(),
    ).slice(0, 140);
    results.push({ id: match[1], label: ctx });
  });

  // Fallback regex scan for embedded Drive links
  for (const m of html.matchAll(DRIVE_ID_RE)) {
    const id = m[1];
    if (id && !seen.has(id)) {
      seen.add(id);
      results.push({ id, label: '' });
    }
  }
  return results;
}

export const doaDriveOcrAdapter: SourceAdapterFn = async (entry, ctx) => {
  const res = await safeFetch(entry.listingUrl, {
    timeoutMs: 18000,
    maxRetries: 2,
    crawlDelayMs: Math.max(1500, entry.crawlDelaySec * 1000),
    allowedHosts: ctx.allowedHosts,
    cacheEntry: ctx.httpCache[entry.id],
  });

  if (!res.ok) {
    return {
      tenders: [],
      planned: [],
      awards: [],
      health: {
        sourceSystem: entry.id,
        label: entry.name,
        officialUrl: entry.listingUrl,
        status: 'unreachable',
        lastAttemptedAt: ctx.nowIso,
        lastSucceededAt: null,
        fetchedCount: 0,
        newCount: 0,
        updatedCount: 0,
        errorMessage: res.errorMessage,
        notes: `HTTP ${res.status} (${res.failureKind})`,
      },
      httpStatus: res.status || null,
      failureKind: res.failureKind,
      diagnostic: res.errorMessage,
    };
  }

  const maxDocs = Number(entry.connectorConfig?.maxItems ?? 12);
  const maxNewOcrPerRun = Number(entry.connectorConfig?.maxNewOcrPerRun ?? 4);
  const links = extractGoogleDriveFileIds(res.bodyText).slice(0, maxDocs);
  const docCache = loadDocumentCache();
  let newOcrRuns = 0;
  let cacheDirty = false;
  const tenders: TenderRecord[] = [];

  for (const item of links) {
    const driveKey = `gdrive:${item.id}`;
    const downloadUrl = `https://drive.google.com/uc?export=download&id=${item.id}`;
    const viewUrl = `https://drive.google.com/file/d/${item.id}/view`;

    let cached = getCachedDocument(docCache, driveKey, ctx.nowIso);
    if (!cached && ctx.enableOcr && newOcrRuns < maxNewOcrPerRun && ctx.maxOcrDocsRemaining.count > 0) {
      newOcrRuns++;
      ctx.maxOcrDocsRemaining.count--;
      try {
        const docRes = await safeFetch(downloadUrl, {
          timeoutMs: 20000,
          maxRetries: 1,
          crawlDelayMs: 1200,
          maxBytes: 4 * 1024 * 1024,
          allowAnyPublicHttps: true,
        });
        // Strict host guard: only follow verified Google Drive / googleusercontent download hosts
        const finalHost = (() => {
          try {
            return new URL(docRes.finalUrl || downloadUrl).hostname.toLowerCase();
          } catch {
            return '';
          }
        })();
        const isSafeGoogleHost =
          finalHost === 'drive.google.com' ||
          finalHost.endsWith('.googleusercontent.com') ||
          finalHost === 'drive.usercontent.google.com';

        if (docRes.ok && isSafeGoogleHost && docRes.buffer.length > 0) {
          const extracted = await extractDocumentTextFromBuffer(docRes.buffer, {
            maxPages: 2,
            maxOcrPages: 2,
            enableOcr: true,
          });
          setCachedDocument(docCache, driveKey, {
            url: viewUrl,
            sha256: extracted.sha256,
            text: extracted.text,
            method: extracted.method,
            languages: extracted.languages,
            confidence: extracted.confidence,
            ocrUsed: extracted.ocrUsed,
            pageCount: extracted.pageCount,
            extractedAt: ctx.nowIso,
          });
          cacheDirty = true;
          cached = docCache.entries[driveKey];
        } else {
          setCachedDocument(docCache, driveKey, {
            url: viewUrl,
            sha256: '',
            text: '',
            method: 'ocr-tesseract',
            languages: ['English'],
            confidence: 'low',
            ocrUsed: false,
            pageCount: 0,
            extractedAt: ctx.nowIso,
            failed: true,
            errorMessage: `Download failed (${docRes.status}, host=${finalHost})`,
          });
          cacheDirty = true;
        }
      } catch (err) {
        setCachedDocument(docCache, driveKey, {
          url: viewUrl,
          sha256: '',
          text: '',
          method: 'ocr-tesseract',
          languages: ['English'],
          confidence: 'low',
          ocrUsed: false,
          pageCount: 0,
          extractedAt: ctx.nowIso,
          failed: true,
          errorMessage: err instanceof Error ? err.message : String(err),
        });
        cacheDirty = true;
      }
    }

    const ocrText = cached?.text?.trim() || '';
    // Do not fabricate title from empty OCR; require either meaningful OCR text or non-generic label
    const fallbackLabel = item.label && item.label.length >= 15 && !/^(download|view|notice|english|sinhala|tamil|pdf)$/i.test(item.label)
      ? item.label
      : '';
    if (!ocrText && !fallbackLabel) continue;

    // Extract title line from OCR text if available
    let title = fallbackLabel;
    if (ocrText.length >= 40) {
      const sentence = ocrText
        .replace(/PROCUREMENT NOTICE\s*\|?\s*/i, '')
        .split(/(?:\.|[\n\r]+)/)
        .map((s) => s.trim())
        .find((s) => s.length >= 25 && !/^department of agriculture$/i.test(s));
      title = (sentence || ocrText.slice(0, 140)).slice(0, 185);
    }
    if (!title || title.length < 12) continue;

    const description = (ocrText || fallbackLabel).slice(0, 2400);
    const facts = extractFactsFromNoticeText(`${title}\n${description}`);
    const criticalDates = extractCriticalDates(`${title}\n${description}`, facts.closingAt, facts.openingAt);
    const geo = extractRichGeography({
      title,
      description,
      procuringEntity: entry.name,
      sourceProvince: entry.province,
      sourceDistrict: entry.district,
    });
    const noticeType = detectNoticeType(title, description, null);
    const procGroup = inferProcurementGroup(null, title, description);
    const { category } = categorizeTender(title, `${title} ${description}`, procGroup);
    const languages = cached?.languages?.length ? cached.languages : detectLanguages(`${title} ${description}`);
    const status = computeTenderStatus(facts.closingAt, `${title} ${description.slice(0, 200)}`, ctx.now, null);

    const attachment: TenderAttachment = {
      id: `${entry.id}-att-${shortHash(item.id)}`,
      title: `Official Notice (${cached?.ocrUsed ? 'OCR' : 'Drive'})`,
      url: viewUrl,
      mimeType: cached?.method === 'ocr-tesseract' ? 'image/jpeg' : 'application/pdf',
      language: languages.join(', '),
      extractedExcerpt: ocrText ? ocrText.slice(0, 600) : null,
      ocrUsed: cached?.ocrUsed ?? false,
      extractionMethod: cached?.method ?? 'ocr-tesseract',
    };

    const base: Omit<
      TenderRecord,
      'contentHash' | 'firstSeenAt' | 'lastSeenAt' | 'lastVerifiedAt' | 'isNew' | 'isAmended' | 'amendments' | 'ai'
    > = {
      id: `${entry.id}-${shortHash(item.id)}`,
      sourceId: item.id,
      sourceSystem: entry.id,
      sourceLabel: entry.shortLabel,
      sourceUrl: entry.listingUrl,
      referenceNumber: facts.referenceNumber,
      title,
      procuringEntity: entry.name,
      description,
      publishedAt: null,
      openingAt: facts.openingAt,
      closingAt: facts.closingAt,
      procurementMethod: null,
      procurementGroup: procGroup,
      status,
      category,
      cpvCodes: [],
      location: geo.projectLocation || (geo.district ? `${geo.district}, Sri Lanka` : 'Sri Lanka'),
      district: geo.district,
      districts: geo.districts,
      locationScope: geo.locationScope,
      geoConfidence: geo.geoConfidence,
      geoEvidence: geo.geoEvidence,
      province: geo.province,
      projectLocation: geo.projectLocation,
      deliveryLocation: geo.deliveryLocation,
      submissionLocation: geo.submissionLocation,
      siteVisitLocation: geo.siteVisitLocation,
      officeLocation: geo.officeLocation,
      criticalDates,
      hasMandatorySiteVisit: criticalDates.hasMandatorySiteVisit,
      noticeType,
      languages,
      extractionMethod: cached?.ocrUsed ? 'ocr-tesseract' : cached?.method ?? 'html-structured',
      extractionConfidence: cached?.confidence ?? 'low',
      ocrUsed: cached?.ocrUsed ?? false,
      sourceCitations: [
        {
          sourceId: entry.id,
          sourceLabel: entry.shortLabel,
          sourceUrl: viewUrl,
          language: languages.join(', '),
          seenAt: ctx.nowIso,
        },
      ],
      fundingSource: facts.fundingSource,
      estimatedValue: {
        amount: facts.estimatedValueAmount,
        currency: facts.estimatedValueCurrency,
        raw: facts.estimatedValueRaw,
      },
      bidSecurity: facts.bidSecurity,
      documentFee: facts.documentFee,
      eligibilityCriteria: facts.eligibilityCriteria,
      contactInfo: {
        name: null,
        organization: entry.name,
        email: facts.email,
        phone: facts.phone,
        address: null,
      },
      submissionRequirements: facts.submissionRequirements,
      requiredDocuments: facts.requiredDocuments,
      attachments: [attachment],
      isFixture: false,
    };

    tenders.push({
      ...base,
      contentHash: computeContentHash(base),
      firstSeenAt: ctx.nowIso,
      lastSeenAt: ctx.nowIso,
      lastVerifiedAt: ctx.nowIso,
      isNew: false,
      isAmended: false,
      amendments: [],
      ai: null,
    });
  }

  if (cacheDirty) saveDocumentCache(docCache);

  return {
    tenders,
    planned: [],
    awards: [],
    health: {
      sourceSystem: entry.id,
      label: entry.name,
      officialUrl: entry.listingUrl,
      status: tenders.length > 0 ? 'ok' : 'degraded',
      lastAttemptedAt: ctx.nowIso,
      lastSucceededAt: tenders.length > 0 ? ctx.nowIso : null,
      fetchedCount: tenders.length,
      newCount: 0,
      updatedCount: 0,
      errorMessage: null,
      notes: `Discovered ${links.length} Google Drive notice(s), produced ${tenders.length} record(s) (${newOcrRuns} fresh OCR run(s), rest cached).`,
    },
    httpStatus: res.status,
    failureKind: tenders.length > 0 ? 'none' : 'empty-result',
    diagnostic: `${links.length} Drive links; ${newOcrRuns} new OCR`,
  };
};
