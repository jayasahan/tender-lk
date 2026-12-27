import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ExternalLink,
  FileText,
  KeyRound,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BusinessProfile,
  ContractAward,
  GeminiChatMessage,
  LogisticsProfile,
  PlannedProcurement,
  TenderRecord,
  UserTenderState,
} from '../types/tender';
import { ALL_DISTRICT_NAMES } from '../lib/sriLankaGeography';
import {
  chatWithGeminiGrounded,
  GeminiApiError,
  getStoredGeminiApiKey,
  isGeminiAbortError,
  loadGeminiSettings,
  saveGeminiSettings,
  type GeminiResponseMode,
} from '../lib/geminiClient';
import { AiGlowButton } from '../components/AiGlowButton';
import { SlidingTabs } from '../components/SlidingTabs';

export type GeminiChatScope = 'all' | 'local-promise' | 'saved' | 'single' | 'plans' | 'awards';

interface GeminiChatPageProps {
  tenders: TenderRecord[];
  plannedItems?: PlannedProcurement[];
  awardItems?: ContractAward[];
  userStates: Record<string, UserTenderState>;
  activeProfile: BusinessProfile | null;
  logisticsProfile?: LogisticsProfile | null;
  chatHistory: GeminiChatMessage[];
  initialScope?: GeminiChatScope;
  initialDistrict?: string;
  initialPrompt?: string | null;
  focusedTenderId?: string | null;
  onAddChatMessage: (msg: GeminiChatMessage) => Promise<void>;
  onClearChat: () => Promise<void>;
  onOpenTender: (id: string) => void;
  onToggleSave?: (id: string) => void;
  onNavigate?: (route: string) => void;
  onOpenAiSettings: () => void;
  onOpenWebHandoff: (tenders: TenderRecord[]) => void;
}

const STARTER_PROMPTS = [
  'Which active tenders fit ICT, cybersecurity, or consultancy firms, and what deadlines are closest?',
  'Summarize upcoming planned procurements in Procurement Radar and suggest early bid preparation steps.',
  'Compare my top 3 active opportunities and give a Bid / No-Bid risk breakdown.',
  'Review recent contract awards to highlight active procuring agencies and disclosed supplier trends.',
];

export function GeminiChatPage({
  tenders,
  plannedItems = [],
  awardItems = [],
  userStates,
  activeProfile,
  logisticsProfile = null,
  chatHistory,
  initialScope = 'all',
  initialDistrict = '',
  initialPrompt = null,
  focusedTenderId = null,
  onAddChatMessage,
  onClearChat,
  onOpenTender,
  onToggleSave,
  onNavigate,
  onOpenAiSettings,
  onOpenWebHandoff,
}: GeminiChatPageProps) {
  const [scope, setScope] = useState<GeminiChatScope>(
    focusedTenderId ? 'single' : initialScope,
  );
  const [districtFilter, setDistrictFilter] = useState<string>(initialDistrict || '');
  const [selectedTenderId, setSelectedTenderId] = useState<string>(focusedTenderId || tenders[0]?.id || '');
  const [responseMode, setResponseMode] = useState<GeminiResponseMode>('concise');
  const [input, setInput] = useState(initialPrompt || '');
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cancelledNotice, setCancelledNotice] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    kind: 'shortlist' | 'open-detail' | 'open-notice';
    tender: TenderRecord;
  } | null>(null);
  const [settings, setSettings] = useState(loadGeminiSettings);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (focusedTenderId) {
      setScope('single');
      setSelectedTenderId(focusedTenderId);
    } else if (initialScope) {
      setScope(initialScope);
    }
  }, [focusedTenderId, initialScope]);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
  }, [initialPrompt]);

  const apiKey = getStoredGeminiApiKey();
  const hasKey = apiKey.trim().length > 0;

  const candidateTenders = useMemo(() => {
    if (scope === 'local-promise') {
      return tenders.filter((t) => t.sourceSystem === 'promise-lk' || t.syncState === 'local-only');
    }
    if (scope === 'saved') {
      return tenders.filter((t) => userStates[t.id]?.saved);
    }
    if (scope === 'single') {
      const found = tenders.find((t) => t.id === selectedTenderId);
      return found ? [found] : tenders.slice(0, 1);
    }
    return tenders;
  }, [scope, selectedTenderId, tenders, userStates]);

  const tenderById = useMemo(() => new Map(tenders.map((t) => [t.id, t])), [tenders]);
  const planById = useMemo(() => new Map(plannedItems.map((p) => [p.id, p])), [plannedItems]);
  const awardById = useMemo(() => new Map(awardItems.map((a) => [a.id, a])), [awardItems]);

  const scopeCountLabel = useMemo(() => {
    if (scope === 'plans') return `${plannedItems.length} planned items`;
    if (scope === 'awards') return `${awardItems.length} contract awards`;
    return `${candidateTenders.length} notices`;
  }, [scope, plannedItems.length, awardItems.length, candidateTenders.length]);

  const latestModelMessage = useMemo(() => {
    for (let i = chatHistory.length - 1; i >= 0; i -= 1) {
      if (chatHistory[i].role === 'model') return chatHistory[i];
    }
    return null;
  }, [chatHistory]);

  const contextualTender = useMemo<TenderRecord | null>(() => {
    if (focusedTenderId && tenderById.has(focusedTenderId)) {
      return tenderById.get(focusedTenderId) ?? null;
    }
    if (scope === 'single' && selectedTenderId && tenderById.has(selectedTenderId)) {
      return tenderById.get(selectedTenderId) ?? null;
    }
    if (latestModelMessage?.citedTenderIds?.length) {
      for (const cid of latestModelMessage.citedTenderIds) {
        const match = tenderById.get(cid);
        if (match) return match;
      }
    }
    return null;
  }, [focusedTenderId, scope, selectedTenderId, latestModelMessage, tenderById]);

  const handleCancelRequest = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  };

  const handleConfirmPendingAction = () => {
    if (!pendingAction) return;
    const { kind, tender: target } = pendingAction;
    setPendingAction(null);
    if (kind === 'shortlist' && onToggleSave) {
      onToggleSave(target.id);
    } else if (kind === 'open-detail') {
      onOpenTender(target.id);
    } else if (kind === 'open-notice') {
      window.open(target.sourceUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleSend = async (promptOverride?: string) => {
    const q = (promptOverride ?? input).trim();
    if (!q || sending) return;
    setError(null);
    setCancelledNotice(null);
    setPendingAction(null);

    if (!hasKey) {
      setError('No Google AI Studio API key configured. Add your free key in AI Settings or use Gemini AI Pro Web Handoff below.');
      return;
    }

    const userMsg: GeminiChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: q,
      createdAt: new Date().toISOString(),
    };
    await onAddChatMessage(userMsg);
    if (!promptOverride) setInput('');
    setSending(true);
    setStreamingText('');

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await chatWithGeminiGrounded({
        apiKey,
        model: settings.model,
        question: q,
        history: [...chatHistory, userMsg],
        candidateTenders: candidateTenders.length > 0 ? candidateTenders : tenders,
        plannedItems,
        awardItems,
        scope,
        districtFilter: districtFilter || null,
        activeProfile,
        userStates,
        logisticsProfile,
        includeProfile: settings.includeProfileConsent,
        includeNotes: settings.includePrivateNotesConsent,
        includeLogistics: settings.includeLogisticsConsent,
        maxOutputTokens: settings.maxOutputTokens,
        responseMode,
        signal: controller.signal,
        onChunk: (accumulated) => setStreamingText(accumulated),
      });

      const modelMsg: GeminiChatMessage = {
        id: `msg-m-${Date.now()}`,
        role: 'model',
        text: res.replyText,
        createdAt: new Date().toISOString(),
        modelUsed: settings.model,
        citedTenderIds: res.citedTenderIds,
        tokenEstimate: res.tokenEstimate,
      };
      await onAddChatMessage(modelMsg);
    } catch (err) {
      if (isGeminiAbortError(err)) {
        setCancelledNotice('Request cancelled. You can adjust your prompt or response mode and try again.');
      } else {
        setError(err instanceof GeminiApiError ? err.message : String(err));
      }
    } finally {
      abortControllerRef.current = null;
      setSending(false);
      setStreamingText('');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // Retrieval-Grounded AI Workspace</div>
          <h1 className="page-title">Gemini Procurement Intelligence</h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
            <span className={`badge ${hasKey ? 'badge-ok' : 'badge-muted'}`}>
              {hasKey ? `API Connected · ${settings.model}` : 'BYOK Not Configured (Web Handoff Ready)'}
            </span>
            <span className="badge badge-brand">
              BM25 + Verified Local Stats
            </span>
            <span className="badge badge-muted">
              Max Output: {settings.maxOutputTokens} tokens · Scope: {scopeCountLabel}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn"
            onClick={() => onOpenWebHandoff(candidateTenders.slice(0, 4))}
          >
            <ExternalLink size={15} /> Gemini AI Pro Web Handoff
          </button>
          <button type="button" className="btn btn-primary" onClick={onOpenAiSettings}>
            <KeyRound size={15} /> {hasKey ? 'AI Settings' : 'Configure Free API Key'}
          </button>
        </div>
      </div>

      {!hasKey && (
        <div className="banner banner-info">
          <div style={{ fontSize: 13 }}>
            <strong>Optional BYOK Integrated Chat:</strong> Add your free-tier Google AI Studio key in{' '}
            <button
              type="button"
              onClick={onOpenAiSettings}
              style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--ai-accent)', fontWeight: 600, textDecoration: 'underline' }}
            >
              AI Settings
            </button>{' '}
            to chat directly inside Tender LK — or click <strong>Gemini AI Pro Web Handoff</strong> anytime with zero API key.
          </div>
        </div>
      )}

      {/* Scope & Consent Bar */}
      <div className="surface filter-bar" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            className="field-select"
            aria-label="Chat knowledge scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as GeminiChatScope)}
          >
            <option value="all">All Indexed Notices + Radar + Awards ({tenders.length})</option>
            <option value="plans">Procurement Radar — Planned ({plannedItems.length})</option>
            <option value="awards">Contract Awards ({awardItems.length})</option>
            <option value="local-promise">
              Newly Crawled / Local PROMISe ({tenders.filter((t) => t.sourceSystem === 'promise-lk' || t.syncState === 'local-only').length})
            </option>
            <option value="saved">
              Shortlisted Tenders ({tenders.filter((t) => userStates[t.id]?.saved).length})
            </option>
            <option value="single">Single Specific Tender</option>
          </select>

          {scope !== 'plans' && scope !== 'awards' && scope !== 'single' && (
            <select
              className="field-select"
              aria-label="Filter AI retrieval by district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
            >
              <option value="">All Districts</option>
              {ALL_DISTRICT_NAMES.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          )}

          {scope === 'single' && (
            <select
              className="field-select"
              style={{ maxWidth: 320 }}
              aria-label="Select tender to discuss"
              value={selectedTenderId}
              onChange={(e) => setSelectedTenderId(e.target.value)}
            >
              {tenders.slice(0, 60).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title.slice(0, 65)} ({t.id})
                </option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: 12.5 }}>
          <SlidingTabs<GeminiResponseMode>
            ariaLabel="Gemini response mode"
            variant="compact"
            activeId={responseMode}
            onChange={(mode) => setResponseMode(mode)}
            items={[
              { id: 'concise', label: 'Concise', testId: 'gemini-mode-concise' },
              { id: 'detailed', label: 'Detailed', testId: 'gemini-mode-detailed' },
            ]}
          />
          {activeProfile && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.includeProfileConsent}
                onChange={(e) => {
                  const next = { ...settings, includeProfileConsent: e.target.checked };
                  setSettings(next);
                  saveGeminiSettings(next);
                }}
              />
              Share Profile
            </label>
          )}
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={settings.includePrivateNotesConsent}
              onChange={(e) => {
                const next = { ...settings, includePrivateNotesConsent: e.target.checked };
                setSettings(next);
                saveGeminiSettings(next);
              }}
            />
            Share Private Notes
          </label>
          {chatHistory.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClearChat}>
              <Trash2 size={13} /> Clear History
            </button>
          )}
        </div>
      </div>

      {/* Chat Transcript */}
      <section className="surface surface-padded" style={{ minHeight: 340, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {chatHistory.length === 0 ? (
          <div style={{ padding: '16px 6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <Sparkles size={18} color="var(--ai-accent)" />
              <strong style={{ fontSize: 15 }}>Ask anything about Sri Lankan government tenders</strong>
            </div>
            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Gemini retrieves only the top matching notices, planned procurements, and contract awards, fences external text against prompt injection, and cites verified source records.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 }}>
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className="btn"
                  style={{ height: 'auto', padding: '10px 12px', whiteSpace: 'normal', textAlign: 'left', justifyContent: 'flex-start', fontSize: 13 }}
                  onClick={() => handleSend(sp)}
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {chatHistory.map((m) => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: m.role === 'user' ? 'var(--brand)' : 'var(--bg-canvas)',
                  color: m.role === 'user' ? '#FFFFFF' : 'var(--text-primary)',
                  border: m.role === 'model' ? '1px solid var(--border-hairline)' : 'none',
                }}
              >
                <div style={{ whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.55 }}>{m.text}</div>
                {m.role === 'model' && m.citedTenderIds && m.citedTenderIds.length > 0 && (
                  <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border-hairline)', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)', alignSelf: 'center' }}>
                      Verified Citations:
                    </span>
                    {m.citedTenderIds.map((cid) => {
                      const t = tenderById.get(cid);
                      const p = !t ? planById.get(cid) : undefined;
                      const a = !t && !p ? awardById.get(cid) : undefined;
                      return (
                        <button
                          key={cid}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            if (t) onOpenTender(cid);
                            else if (p && onNavigate) onNavigate('radar');
                            else if (a && onNavigate) onNavigate('awards');
                            else onOpenTender(cid);
                          }}
                        >
                          {t
                            ? `${t.referenceNumber || cid} — ${t.title.slice(0, 28)}…`
                            : p
                              ? `Plan: ${p.title.slice(0, 28)}…`
                              : a
                                ? `Award: ${a.title.slice(0, 28)}…`
                                : cid}
                        </button>
                      );
                    })}
                  </div>
                )}
                {m.role === 'model' && m.modelUsed && (
                  <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-tertiary)' }}>
                    {m.modelUsed}{m.tokenEstimate ? ` · ~${m.tokenEstimate.toLocaleString()} tokens` : ''} · Verify critical facts in official notice
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  maxWidth: '88%',
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-canvas)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
                aria-live="polite"
              >
                <div style={{ whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.55 }}>
                  {streamingText || 'Retrieving relevant Sri Lankan procurement notices…'}
                  <span className="streaming-cursor" aria-hidden="true" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Confirmation-Gated Contextual Follow-Up Actions */}
        {contextualTender && !sending && (
          <div
            data-testid="gemini-contextual-actions"
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-hairline)',
              background: 'var(--bg-canvas)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Contextual Follow-Up Actions for <strong>{contextualTender.referenceNumber || contextualTender.title.slice(0, 48)}</strong>:
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {onToggleSave && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setPendingAction({ kind: 'shortlist', tender: contextualTender })}
                  >
                    {userStates[contextualTender.id]?.saved ? (
                      <BookmarkCheck size={13} />
                    ) : (
                      <Bookmark size={13} />
                    )}
                    {userStates[contextualTender.id]?.saved ? 'Shortlisted' : 'Shortlist tender'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setPendingAction({ kind: 'open-detail', tender: contextualTender })}
                >
                  <FileText size={13} /> Open tender details
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setPendingAction({ kind: 'open-notice', tender: contextualTender })}
                >
                  <ExternalLink size={13} /> Open official notice
                </button>
              </div>
            </div>

            {pendingAction && (
              <div
                role="region"
                aria-label="Confirm follow-up action"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border-hairline)',
                  fontSize: 12.5,
                }}
              >
                <span>
                  {pendingAction.kind === 'shortlist'
                    ? userStates[pendingAction.tender.id]?.saved
                      ? `Remove "${pendingAction.tender.title.slice(0, 52)}" from your local shortlist?`
                      : `Add "${pendingAction.tender.title.slice(0, 52)}" to your local shortlist?`
                    : pendingAction.kind === 'open-detail'
                      ? `Open Tender Details for "${pendingAction.tender.title.slice(0, 52)}"?`
                      : `Open external official notice (${pendingAction.tender.sourceLabel}) in a new tab?`}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={handleConfirmPendingAction}
                  >
                    <Check size={13} /> Confirm
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => setPendingAction(null)}
                  >
                    <X size={13} /> Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {cancelledNotice && !error && (
          <div className="banner banner-info" style={{ marginBottom: 0, fontSize: 12.5 }}>
            {cancelledNotice}
          </div>
        )}

        {error && (
          <div className="banner banner-warn" style={{ marginBottom: 0 }}>
            {error}
          </div>
        )}

        {/* Input Composer */}
        <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--border-hairline)', display: 'flex', gap: 8 }}>
          <input
            className="field-input"
            style={{ flex: 1, height: 42 }}
            placeholder={
              hasKey
                ? 'Ask Gemini to compare bids, audit eligibility, draft clarification emails...'
                : 'Configure your free AI Studio API key in AI Settings to chat here...'
            }
            value={input}
            disabled={sending}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
          />
          {sending && (
            <button
              type="button"
              className="btn"
              style={{ height: 42 }}
              onClick={handleCancelRequest}
              data-testid="gemini-cancel-request"
            >
              <Square size={13} /> Cancel Request
            </button>
          )}
          <AiGlowButton
            variant="primary"
            processing={sending}
            error={Boolean(error)}
            style={{ height: 42 }}
            disabled={sending || !input.trim()}
            onClick={() => handleSend()}
          >
            <Send size={15} /> {sending ? 'Analyzing…' : 'Send'}
          </AiGlowButton>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--text-tertiary)' }}>
          <ShieldCheck size={13} />
          <span>
            External tender text is fenced inside <code>&lt;UNTRUSTED_TENDER_DATA&gt;</code>. Chat history is stored locally in IndexedDB only.
          </span>
        </div>
      </section>
    </div>
  );
}
