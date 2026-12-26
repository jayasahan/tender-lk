import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { BusinessProfile, TenderRecord } from '../types/tender';
import {
  buildGeminiPrompt,
  GEMINI_WEB_URL,
  type GeminiTaskMode,
} from '../lib/geminiHandoff';
import { copyToClipboard } from '../lib/share';

interface GeminiModalProps {
  tenders: TenderRecord[];
  profile: BusinessProfile | null;
  initialMode?: GeminiTaskMode;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const MODES: { id: GeminiTaskMode; label: string }[] = [
  { id: 'bid-decision', label: 'Bid / No-Bid Analysis' },
  { id: 'eligibility-check', label: 'Eligibility Check' },
  { id: 'document-checklist', label: 'Document Checklist' },
  { id: 'clarification-questions', label: 'Clarification Email' },
  { id: 'delegation-brief', label: 'Delegation Brief' },
  { id: 'compare', label: 'Side-by-Side Compare' },
];

export function GeminiModal({
  tenders,
  profile,
  initialMode,
  onClose,
  onToast,
}: GeminiModalProps) {
  const [mode, setMode] = useState<GeminiTaskMode>(
    initialMode ?? (tenders.length > 1 ? 'compare' : 'bid-decision'),
  );
  const [customQuestion, setCustomQuestion] = useState('');
  const [copied, setCopied] = useState(false);

  const promptText = useMemo(
    () => buildGeminiPrompt(mode, tenders, profile, customQuestion),
    [mode, tenders, profile, customQuestion],
  );

  const handleCopyOnly = async () => {
    const ok = await copyToClipboard(promptText);
    if (ok) {
      setCopied(true);
      onToast('Context-rich Gemini prompt copied to clipboard.');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenGemini = async () => {
    await copyToClipboard(promptText);
    onToast('Prompt copied — paste directly into your Gemini AI Pro chat.');
    window.open(GEMINI_WEB_URL, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Ask Gemini AI Pro">
      <div className="modal-card">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="badge badge-ai" style={{ padding: '6px 10px' }}>
              <Sparkles size={15} /> Gemini AI Pro Handoff
            </span>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {tenders.length} tender{tenders.length > 1 ? 's' : ''} loaded
            </span>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Prepares a strictly grounded, prompt-injection-fenced brief with verified source facts, official document links, and your active local business profile for zero-cost analysis inside your existing <strong>Google AI Pro</strong> account.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
          {MODES.filter((m) => (tenders.length > 1 ? true : m.id !== 'compare')).map((m) => (
            <button
              key={m.id}
              type="button"
              className={`btn btn-sm ${mode === m.id ? 'btn-primary' : ''}`}
              onClick={() => setMode(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div style={{ marginBottom: 12 }}>
          <label className="field-label" htmlFor="gemini-custom-q">
            Optional follow-up question
          </label>
          <input
            id="gemini-custom-q"
            className="field-input"
            style={{ width: '100%' }}
            placeholder="e.g., Check if LKR 50M annual turnover is required or draft a WhatsApp summary for my ops lead"
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
          />
        </div>

        <div style={{ marginBottom: 14 }}>
          <label className="field-label" htmlFor="gemini-prompt-preview">
            Prepared Prompt Preview ({promptText.length.toLocaleString()} chars)
          </label>
          <textarea
            id="gemini-prompt-preview"
            className="field-textarea"
            style={{
              minHeight: 200,
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              background: 'var(--bg-canvas)',
            }}
            readOnly
            value={promptText}
          />
        </div>

        <div className="banner banner-info" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 12.5 }}>
              <strong>Zero-Key Security Architecture:</strong> Static GitHub Pages apps cannot safely hold backend API keys without exposing them publicly. Automated summaries are generated remotely by Antigravity Cloud Automations 3× daily; interactive deep analysis hands off directly to your Google AI Pro Gemini account at $0 extra cost.
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn" onClick={handleCopyOnly}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? 'Copied' : 'Copy Prompt'}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleOpenGemini}>
            <ExternalLink size={15} />
            Copy & Open Gemini
          </button>
        </div>
      </div>
    </div>
  );
}
