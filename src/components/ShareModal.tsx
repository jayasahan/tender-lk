import {
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MessageCircle,
  Printer,
  Send,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { TenderRecord } from '../types/tender';
import { getTenderDetailUrl } from '../lib/format';
import {
  buildPublicShareSummary,
  copyToClipboard,
  getEmailShareUrl,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  shareViaNativeMenu,
} from '../lib/share';

interface ShareModalProps {
  tender: TenderRecord;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function ShareModal({ tender, onClose, onToast }: ShareModalProps) {
  const summary = buildPublicShareSummary(tender);
  const publicShareUrl = getTenderDetailUrl(tender.id, true);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyToClipboard(text);
    onToast(ok ? `${label} copied to clipboard.` : 'Copy failed — please copy manually.');
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Share Public Tender Brief">
      <div className="modal-card" style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: 18, fontFamily: 'var(--font-display)' }}>
            Share Public Tender Brief
          </h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="banner banner-ok" style={{ marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <ShieldCheck size={16} style={{ flexShrink: 0 }} />
            <span>
              <strong>Public data only:</strong> Private local notes, tasks, decisions, and your business profile are never included.
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 14 }}>
          {canNativeShare && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                const ok = await shareViaNativeMenu(tender);
                if (ok) onToast('Shared via device share sheet.');
              }}
            >
              <Share2 size={15} /> Native Share
            </button>
          )}
          <a
            className="btn"
            href={getWhatsAppShareUrl(tender)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={15} /> WhatsApp
          </a>
          <a
            className="btn"
            href={getTelegramShareUrl(tender)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Send size={15} /> Telegram
          </a>
          <a className="btn" href={getEmailShareUrl(tender)}>
            <Mail size={15} /> Email
          </a>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleCopy(summary, 'Formatted summary')}
          >
            <Copy size={14} /> Copy Summary
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => handleCopy(publicShareUrl, 'Public Tender LK link')}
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
            className="btn btn-sm"
            onClick={() => {
              onClose();
              setTimeout(() => window.print(), 150);
            }}
          >
            <Printer size={14} /> Print / PDF Brief
          </button>
        </div>

        <label className="field-label" htmlFor="share-preview-text">
          Preview of shared public text
        </label>
        <textarea
          id="share-preview-text"
          className="field-textarea"
          readOnly
          value={summary}
          style={{ minHeight: 150, fontSize: 12.5, background: 'var(--bg-canvas)' }}
        />
      </div>
    </div>
  );
}
