import type { CriticalDateEntry, TenderRecord } from '../types/tender';

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n')
    .slice(0, 600);
}

function toIcsUtcStamp(iso: string): string | null {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function addMinutesUtcStamp(iso: string, mins: number): string | null {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return toIcsUtcStamp(new Date(ms + mins * 60 * 1000).toISOString());
}

/**
 * Generates an RFC 5545 compliant .ics calendar string for a tender's critical dates
 * (closing, opening, site visit, pre-bid meeting, clarification deadline, document sale end).
 */
export function buildTenderIcs(tender: TenderRecord): string {
  const nowStamp = toIcsUtcStamp(new Date().toISOString()) || '20261226T000000Z';
  const entries: CriticalDateEntry[] = [...(tender.criticalDates?.entries ?? [])];

  // Ensure closingAt / openingAt are included even for older records lacking criticalDates
  if (tender.closingAt && !entries.some((e) => e.kind === 'bid-closing')) {
    entries.push({
      kind: 'bid-closing',
      label: 'Bid Closing Deadline',
      date: tender.closingAt,
      rawText: tender.closingAt,
      mandatory: true,
    });
  }
  if (tender.openingAt && !entries.some((e) => e.kind === 'bid-opening')) {
    entries.push({
      kind: 'bid-opening',
      label: 'Bid Opening',
      date: tender.openingAt,
      rawText: tender.openingAt,
      mandatory: null,
    });
  }

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tender LK//Sri Lanka Procurement Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(tender.referenceNumber || tender.title.slice(0, 60))}`,
    'X-WR-TIMEZONE:Asia/Colombo',
  ];

  for (const e of entries) {
    if (e.kind === 'published') continue;
    const dtStart = toIcsUtcStamp(e.date);
    const dtEnd = addMinutesUtcStamp(e.date, 60);
    if (!dtStart || !dtEnd) continue;
    const mandatoryTag = e.mandatory === true ? ' [MANDATORY]' : e.mandatory === false ? ' [Optional]' : '';
    const summary = `${e.label}${mandatoryTag}: ${tender.title.slice(0, 90)}`;
    const desc = [
      `Entity: ${tender.procuringEntity}`,
      tender.referenceNumber ? `Reference: ${tender.referenceNumber}` : null,
      e.location ? `Location: ${e.location}` : tender.projectLocation ? `Location: ${tender.projectLocation}` : null,
      `Official Source: ${tender.sourceUrl}`,
      'Always verify latest deadline/amendments on the official notice before submission.',
    ]
      .filter(Boolean)
      .join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsText(`${tender.id}-${e.kind}-${dtStart}@tender-lk.local`)}`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(desc)}`,
      `URL:${tender.sourceUrl}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadTenderIcs(tender: TenderRecord): void {
  const ics = buildTenderIcs(tender);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (tender.referenceNumber || tender.id).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 48);
  a.href = url;
  a.download = `tender-lk-${safeName}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
