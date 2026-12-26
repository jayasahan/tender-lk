import type {
  SourceQualityMetrics,
  SourceRegistryEntry,
  SourceRuntimeMetrics,
  SourceStatusClassification,
  TenderRecord,
} from '../../src/types/tender.ts';

export function computeSourceQuality(
  records: TenderRecord[],
  evaluatedAt: string = new Date().toISOString(),
): SourceQualityMetrics {
  const n = records.length;
  if (n === 0) {
    return {
      closingDateRate: 0,
      publishedDateRate: 0,
      districtSpecificityRate: 0,
      attachmentRate: 0,
      referenceNumberRate: 0,
      activeRecordRatio: 0,
      overallScore: 0,
      sampleSize: 0,
      evaluatedAt,
    };
  }

  let withClosing = 0;
  let withPublished = 0;
  let withSpecificGeo = 0;
  let withAttachment = 0;
  let withRef = 0;
  let activeCount = 0;

  for (const r of records) {
    if (r.closingAt) withClosing++;
    if (r.publishedAt) withPublished++;
    if (
      r.geoConfidence === 'verified-exact' ||
      r.geoConfidence === 'verified-locality' ||
      r.geoConfidence === 'verified-district' ||
      (r.locationScope === 'nationwide' && r.geoEvidence?.includes('Explicit'))
    ) {
      withSpecificGeo++;
    }
    if (r.attachments && r.attachments.length > 0) withAttachment++;
    if (r.referenceNumber) withRef++;
    if (r.status === 'active' || r.status === 'closing-soon') activeCount++;
  }

  const closingDateRate = Math.round((withClosing / n) * 1000) / 1000;
  const publishedDateRate = Math.round((withPublished / n) * 1000) / 1000;
  const districtSpecificityRate = Math.round((withSpecificGeo / n) * 1000) / 1000;
  const attachmentRate = Math.round((withAttachment / n) * 1000) / 1000;
  const referenceNumberRate = Math.round((withRef / n) * 1000) / 1000;
  const activeRecordRatio = Math.round((activeCount / n) * 1000) / 1000;

  const overallScore = Math.round(
    closingDateRate * 32 +
      publishedDateRate * 18 +
      districtSpecificityRate * 18 +
      attachmentRate * 14 +
      referenceNumberRate * 10 +
      Math.min(1, activeRecordRatio * 2.5) * 8,
  );

  return {
    closingDateRate,
    publishedDateRate,
    districtSpecificityRate,
    attachmentRate,
    referenceNumberRate,
    activeRecordRatio,
    overallScore: Math.max(0, Math.min(100, overallScore)),
    sampleSize: n,
    evaluatedAt,
  };
}

export function classifySourceStatus(
  entry: SourceRegistryEntry,
  rt: Pick<
    SourceRuntimeMetrics,
    | 'circuitState'
    | 'failureKind'
    | 'httpStatus'
    | 'recordsTotal'
    | 'recordsPlanned'
    | 'recordsAwarded'
    | 'lastSucceededAt'
    | 'consecutiveFailures'
  >,
  quality: SourceQualityMetrics,
  nowMs: number = Date.now(),
): SourceStatusClassification {
  if (entry.state === 'restricted') return 'restricted';
  if (rt.failureKind === 'cooldown' || rt.circuitState === 'open' || entry.connectorType === 'promise-cooldown') {
    return 'cooldown';
  }
  if (entry.state === 'active') {
    if (rt.failureKind === 'empty-result' && rt.recordsTotal + rt.recordsPlanned + rt.recordsAwarded === 0) {
      return rt.httpStatus === 200 ? 'legitimate-empty' : 'empty-upstream';
    }
    if (rt.consecutiveFailures >= 2 || (rt.httpStatus && rt.httpStatus >= 400)) {
      return 'unreachable';
    }
    if (rt.lastSucceededAt) {
      const ageDays = (nowMs - Date.parse(rt.lastSucceededAt)) / (24 * 60 * 60 * 1000);
      if (ageDays > 10) return 'stale';
    }
    if (rt.recordsTotal > 0 && quality.overallScore < 22) {
      return 'degraded';
    }
    if (rt.recordsTotal + rt.recordsPlanned + rt.recordsAwarded > 0) {
      return 'healthy';
    }
    return rt.httpStatus === 200 ? 'legitimate-empty' : 'unreachable';
  }
  if (entry.state === 'temporarily-unavailable') return 'unreachable';
  if (entry.state === 'stale') return 'stale';
  return 'degraded';
}
