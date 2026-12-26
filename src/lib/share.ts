import type { TenderRecord } from '../types/tender';
import { formatColomboDateTime, getTenderDetailUrl } from './format';

/**
 * Generates a strictly public-only formatted tender summary for sharing.
 * Never includes private notes, internal decisions, or business profile details.
 */
export function buildPublicShareSummary(tender: TenderRecord): string {
  const publicUrl = getTenderDetailUrl(tender.id, true);
  const lines = [
    `TENDER LK — Public Procurement Notice`,
    `Title: ${tender.title}`,
    `Institution: ${tender.procuringEntity}`,
    `Reference: ${tender.referenceNumber ?? tender.sourceId}`,
    `Deadline: ${formatColomboDateTime(tender.closingAt)}`,
    `Category: ${tender.category}`,
    tender.ai?.plainEnglishSummary ? `\nSummary: ${tender.ai.plainEnglishSummary}` : '',
    `\nOfficial Source: ${tender.sourceUrl}`,
    `Tender LK Public Brief: ${publicUrl}`,
  ];
  return lines.filter(Boolean).join('\n');
}

export async function shareViaNativeMenu(tender: TenderRecord): Promise<boolean> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  try {
    await navigator.share({
      title: `${tender.title} — Tender LK`,
      text: buildPublicShareSummary(tender),
      url: getTenderDetailUrl(tender.id, true),
    });
    return true;
  } catch {
    return false;
  }
}

export function getWhatsAppShareUrl(tender: TenderRecord): string {
  return `https://wa.me/?text=${encodeURIComponent(buildPublicShareSummary(tender))}`;
}

export function getTelegramShareUrl(tender: TenderRecord): string {
  const url = getTenderDetailUrl(tender.id, true);
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(buildPublicShareSummary(tender))}`;
}

export function getEmailShareUrl(tender: TenderRecord): string {
  const subject = `[Tender LK] ${tender.title} (${tender.referenceNumber ?? tender.sourceId})`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(buildPublicShareSummary(tender))}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}
