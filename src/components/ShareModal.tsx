import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Printer,
  Send,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ShareBriefFormat, TenderRecord, UserTenderState } from '../types/tender';
import { getTenderDetailUrl } from '../lib/format';
import { generateTenderBrief } from '../lib/briefGenerator';
import { copyToClipboard } from '../lib/share';

interface ShareModalProps {
  tender: TenderRecord;
  userState?: UserTenderState | null;
  comparisonTenders?: TenderRecord[];
  onClose: () => void;
  onToast: (msg: string) => void;
}

const FORMAT_OPTIONS: { id: ShareBriefFormat; label: string; hint: string }[] = [
  { id: 'quick', label: 'Quick Share', hint: 'Concise summary for WhatsApp, Telegram, or Email' },
  { id: 'executive', label: 'Executive Brief', hint: 'Structured one-page decision brief' },
  { id: 'assistant', label: 'Assistant Brief', hint: 'Delegation brief with documents & verification questions' },
  { id: 'technical', label: 'Technical Brief', hint: 'Specifications, eligibility & submission obligations' },
  { id: 'comparison', label: 'Comparison Brief', hint: 'Side-by-side multi-tender comparison table' },
];

export function ShareModal({
  tender,
  userState = null,
  comparisonTenders = [],
  onClose,
  onToast,
}: ShareModalProps) {
  const [format, setFormat] = useState<ShareBriefFormat>('quick');
  const [includePrivateNotes, setIncludePrivateNotes] = useState(false);
  const [includeTasks, setIncludeTasks] = useState(false);
  const [includeQuotes, setIncludeQuotes] = useState(false);

  const isLocalOnly = tender.syncState === 'local-only';
  const publicShareUrl = isLocalOnly ? null : getTenderDetailUrl(tender.id, true);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const hasNotes = Boolean(userState?.notes && userState.notes.trim());
  const hasTasks = Boolean(userState?.tasks && userState.tasks.length > 0);
  const hasQuotes = Boolean(userState?.supplierQuotes && userState.supplierQuotes.length > 0);
  const hasPrivateOptIn = includePrivateNotes || includeTasks || includeQuotes;

  const brief = useMemo(
    () =>
      generateTenderBrief({
        format,
        tender,
        comparisonTenders,
        userState,
        includePrivateNotes,
        includeTasks,
        includeQuotes,
        publicShareUrl,
      }),
    [
      format,
      tender,
      comparisonTenders,
      userState,
      includePrivateNotes,
      includeTasks,
      includeQuotes,
      publicShareUrl,
    ],
  );

  // Strictly public-only brief for external share links (WhatsApp, Telegram, Email, Native Share)
  const publicBrief = useMemo(
    () =>
      generateTenderBrief({
        format,
        tender,
        comparisonTenders,
        userState: null,
        includePrivateNotes: false,
        includeTasks: false,
        includeQuotes: false,
        publicShareUrl,
      }),
    [format, tender, comparisonTenders, publicShareUrl],
  );

  const whatsAppUrl = `https://wa.me/?text=${encodeURIComponent(publicBrief.plainText)}`;
  const telegramUrl = publicShareUrl
    ? `https://t.me/share/url?url=${encodeURIComponent(publicShareUrl)}&text=${encodeURIComponent(publicBrief.plainText)}`
    : `https://t.me/share/url?url=${encodeURIComponent(tender.sourceUrl)}&text=${encodeURIComponent(publicBrief.plainText)}`;
  const emailSubject = `[Tender LK] ${tender.title} (${tender.referenceNumber ?? tender.sourceId})`;
  const emailUrl = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(publicBrief.plainText)}`;

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyToClipboard(text);
    onToast(ok ? `${label} copied to clipboard.` : 'Copy failed — please copy manually.');
  };

  const handlePrintPdfBrief = () => {
    try {
      const printWin = window.open('', '_blank', 'noopener,noreferrer');
      if (printWin) {
        printWin.document.open();
        printWin.document.write(brief.htmlDocument);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => {
          try {
            printWin.print();
          } catch {
            // User can trigger print manually in the opened preview window
          }
        }, 200);
        onToast('Opened printable brief preview.');
        return;
      }
    } catch {
      // Fall back to current window print if popup blocked
    }
    onClose();
    setTimeout(() => window.print(), 150);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Share Public Tender Brief">
      <div className="modal-card" style={{ maxWidth: 660, maxHeight: '90vh', overflowY: 'auto' }}>
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: 18, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={18} color="var(--brand)" /> Share Tender Brief
          </h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="banner banner-ok" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
            <span>
              <strong>Public data only:</strong> Private local notes, tasks, supplier quotes, profit margins, and your business profile are excluded by default and never embedded in public share links.
            </span>
          </div>
        </div>

        {isLocalOnly && (
          <div className="banner banner-warn" style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5 }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                <strong>Local-only tender:</strong> This notice was imported or crawled locally on this device and is not in the public synced dataset. Public Tender LK links are disabled to prevent broken URLs; share the formatted text or official source URL instead.
              </span>
            </div>
          </div>
        )}

        {/* Brief Format Selector */}
        <div style={{ marginBottom: 14 }}>
          <div className="field-label" style={{ marginBottom: 6 }}>
            Brief Format
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="tablist" aria-label="Brief format">
            {FORMAT_OPTIONS.map((opt) => {
              const active = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={active ? 'btn btn-sm btn-primary' : 'btn btn-sm'}
                  onClick={() => setFormat(opt.id)}
                  title={opt.hint}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 5 }}>
            {FORMAT_OPTIONS.find((o) => o.id === format)?.hint}
          </div>
        </div>

        {/* Privacy & Inclusion Preview */}
        <div
          style={{
            background: 'var(--bg-canvas)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: '10px 12px',
            marginBottom: 14,
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Lock size={13} color="var(--brand)" /> Privacy &amp; Inclusion Preview
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 3 }}>
                Included in brief:
              </div>
              <div style={{ color: 'var(--text-primary)', lineHeight: 1.45 }}>
                {brief.includedFields.join(' · ')}
              </div>
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 3 }}>
                Excluded (kept private):
              </div>
              <div style={{ color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                {brief.excludedPrivateFields.join(' · ')}
              </div>
            </div>
          </div>

          {(hasNotes || hasTasks || hasQuotes) && (
            <div
              style={{
                marginTop: 10,
                paddingTop: 8,
                borderTop: '1px solid var(--border)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Local copy / PDF opt-ins (never in public links):
              </span>
              {hasNotes && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includePrivateNotes}
                    onChange={(e) => setIncludePrivateNotes(e.target.checked)}
                  />
                  Include private notes
                </label>
              )}
              {hasTasks && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includeTasks}
                    onChange={(e) => setIncludeTasks(e.target.checked)}
                  />
                  Include assigned tasks
                </label>
              )}
              {hasQuotes && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includeQuotes}
                    onChange={(e) => setIncludeQuotes(e.target.checked)}
                  />
                  Include supplier quotes
                </label>
              )}
            </div>
          )}
        </div>

        {/* Share Channels */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            gap: 8,
            marginBottom: 12,
          }}
        >
          {canNativeShare && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                try {
                  await navigator.share({
                    title: `${tender.title} — Tender LK`,
                    text: publicBrief.plainText,
                    url: publicShareUrl ?? tender.sourceUrl,
                  });
                  onToast('Shared via device share sheet.');
                } catch {
                  // User cancelled share sheet
                }
              }}
            >
              <Share2 size={15} /> Native Share
            </button>
          )}
          <a
            className="btn"
            href={whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={15} /> WhatsApp
          </a>
          <a
            className="btn"
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Send size={15} /> Telegram
          </a>
          <a className="btn" href={emailUrl}>
            <Mail size={15} /> Email
          </a>
        </div>

        {/* Copy & Print Actions */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              handleCopy(
                brief.plainText,
                hasPrivateOptIn ? 'Formatted brief (with opted-in local items)' : 'Formatted brief',
              )
            }
          >
            <Copy size={14} /> Copy Brief
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isLocalOnly || !publicShareUrl}
            title={
              isLocalOnly
                ? 'Public links are disabled for local-only tenders'
                : 'Copy public Tender LK link (never contains private workspace data)'
            }
            onClick={() => {
              if (publicShareUrl) {
                handleCopy(publicShareUrl, 'Public Tender LK link');
              }
            }}
          >
            <Link2 size={14} /> Copy Public Link
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleCopy(tender.sourceUrl, 'Official source URL')}
          >
            <ExternalLink size={14} /> Copy Official URL
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={handlePrintPdfBrief}
          >
            <Printer size={14} /> Print / Save PDF Brief
          </button>
        </div>

        <label className="field-label" htmlFor="share-preview-text">
          Preview of {hasPrivateOptIn ? 'local brief (includes opted-in private items)' : 'shared public brief'}
        </label>
        <textarea
          id="share-preview-text"
          className="field-textarea"
          readOnly
          value={brief.plainText}
          style={{ minHeight: 170, fontSize: 12.5, background: 'var(--bg-canvas)' }}
        />
      </div>
    </div>
  );
}
