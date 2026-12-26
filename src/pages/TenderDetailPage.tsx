import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bookmark,
  BookmarkCheck,
  Calendar,
  CheckSquare,
  ExternalLink,
  FileText,
  GitCompare,
  Lock,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BidEconomicsModel,
  BusinessProfile,
  FollowUpTask,
  LogisticsProfile,
  OpportunityDecisionBrief,
  RelevanceEvaluation,
  SupplierQuote,
  TenderRecord,
  UserGeoOverride,
  UserTenderState,
  WorkflowStage,
} from '../types/tender';
import {
  formatColomboDateTime,
  formatCountdown,
  formatCurrency,
} from '../lib/format';
import { ALL_DISTRICT_NAMES, DISTRICT_TO_PROVINCE } from '../lib/sriLankaGeography';
import { downloadTenderIcs } from '../lib/icsExport';
import {
  generateOpportunityDecisionBrief,
  GeminiApiError,
  getStoredGeminiApiKey,
  loadGeminiSettings,
} from '../lib/geminiClient';
import { normalizeWorkflowStage, WORKFLOW_STAGES } from '../lib/storage';
import { BidEconomicsPanel } from '../components/BidEconomicsPanel';
import { statusBadgeClass } from '../components/TenderCard';

interface TenderDetailPageProps {
  tender: TenderRecord;
  relatedTenders: TenderRecord[];
  userState: UserTenderState;
  relevance: RelevanceEvaluation | null;
  comparing: boolean;
  publicShareMode?: boolean;
  activeProfile?: BusinessProfile | null;
  bidEconomics?: BidEconomicsModel | null;
  logisticsProfile?: LogisticsProfile | null;
  geoOverride?: UserGeoOverride | null;
  onBack: () => void;
  onOpenTender: (id: string) => void;
  onUpdateUserState: (next: UserTenderState) => void;
  onSaveBidEconomics?: (model: BidEconomicsModel) => void;
  onSaveGeoOverride?: (override: UserGeoOverride) => void;
  onDeleteGeoOverride?: (tenderId: string) => void;
  onOpenMapDistrict?: (district: string) => void;
  onToggleCompare: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tender: TenderRecord) => void;
  onAskGeminiPrompt?: (tender: TenderRecord, prompt: string) => void;
}

export function TenderDetailPage({
  tender,
  relatedTenders,
  userState,
  relevance,
  comparing,
  publicShareMode = false,
  activeProfile = null,
  bidEconomics = null,
  logisticsProfile = null,
  geoOverride = null,
  onBack,
  onOpenTender,
  onUpdateUserState,
  onSaveBidEconomics,
  onSaveGeoOverride,
  onDeleteGeoOverride,
  onOpenMapDistrict,
  onToggleCompare,
  onShare,
  onAskGemini,
  onAskGeminiPrompt,
}: TenderDetailPageProps) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [expandedPdf, setExpandedPdf] = useState<string | null>(null);
  const [brief, setBrief] = useState<OpportunityDecisionBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [showGeoEditor, setShowGeoEditor] = useState(false);
  const [geoDraftDist, setGeoDraftDist] = useState(geoOverride?.district ?? tender.district ?? 'Colombo');
  const [geoDraftDelivery, setGeoDraftDelivery] = useState(geoOverride?.deliveryLocation ?? tender.deliveryLocation ?? '');
  const [geoDraftEvidence, setGeoDraftEvidence] = useState(geoOverride?.evidence ?? '');
  const [quoteSupplier, setQuoteSupplier] = useState('');
  const [quoteAmount, setQuoteAmount] = useState('');
  const [quoteLeadDays, setQuoteLeadDays] = useState('');
  const countdown = formatCountdown(tender.closingAt, tender.status);

  const handleAnalyseOpportunity = async (forceRefresh = false) => {
    const key = getStoredGeminiApiKey();
    if (!key) {
      onAskGemini(tender);
      return;
    }
    setBriefLoading(true);
    setBriefError(null);
    try {
      const settings = loadGeminiSettings();
      const result = await generateOpportunityDecisionBrief({
        apiKey: key,
        model: settings.model,
        tender,
        activeProfile,
        userState,
        bidEconomics,
        logisticsProfile,
        settings,
        forceRefresh,
      });
      setBrief(result);
    } catch (err) {
      setBriefError(err instanceof GeminiApiError ? err.message : String(err));
    } finally {
      setBriefLoading(false);
    }
  };

  const handleAddQuote = () => {
    if (!quoteSupplier.trim()) return;
    const nextQuote: SupplierQuote = {
      id: `q-${Date.now()}`,
      supplierName: quoteSupplier.trim(),
      itemOrScope: tender.title.slice(0, 60),
      amount: quoteAmount === '' ? null : Number(quoteAmount),
      currency: 'LKR',
      leadTimeDays: quoteLeadDays === '' ? null : Number(quoteLeadDays),
      validityDate: null,
      notes: '',
      selected: false,
    };
    onUpdateUserState({
      ...userState,
      supplierQuotes: [...(userState.supplierQuotes ?? []), nextQuote],
    });
    setQuoteSupplier('');
    setQuoteAmount('');
    setQuoteLeadDays('');
  };

  const addTask = () => {
    if (!newTaskTitle.trim()) return;
    const task: FollowUpTask = {
      id: `task-${Date.now()}`,
      title: newTaskTitle.trim(),
      assignee: newTaskAssignee.trim() || userState.assignee || 'Me',
      dueDate: tender.closingAt ? tender.closingAt.slice(0, 10) : null,
      done: false,
    };
    onUpdateUserState({ ...userState, tasks: [...userState.tasks, task] });
    setNewTaskTitle('');
    setNewTaskAssignee('');
  };

  return (
    <div>
      {publicShareMode && (
        <div className="banner banner-ok no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={16} />
            <span>
              <strong>Public Share Brief:</strong> Displaying verified official procurement data and public summaries only. Private notes and local profiles are hidden.
            </span>
          </div>
        </div>
      )}

      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} /> Back
        </button>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {!publicShareMode && (
            <>
              <button
                type="button"
                className={`btn ${userState.saved ? 'btn-primary' : ''}`}
                onClick={() =>
                  onUpdateUserState({
                    ...userState,
                    saved: !userState.saved,
                    savedAt: !userState.saved ? new Date().toISOString() : null,
                  })
                }
              >
                {userState.saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                {userState.saved ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                className={`btn ${comparing ? 'btn-primary' : ''}`}
                onClick={() => onToggleCompare(tender.id)}
              >
                <GitCompare size={15} /> {comparing ? 'Comparing' : 'Compare'}
              </button>
              <button type="button" className="btn btn-ai" onClick={() => onAskGemini(tender)}>
                <Sparkles size={15} /> Ask Gemini
              </button>
            </>
          )}
          <button type="button" className="btn" onClick={() => onShare(tender)}>
            <Share2 size={15} /> Share
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={15} /> Print Brief
          </button>
          <a
            className="btn btn-primary"
            href={tender.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={15} /> Official Notice
          </a>
        </div>
      </div>

      {/* Main Header Surface */}
      <section className="surface surface-padded" style={{ marginBottom: 18 }}>
        <div className="tender-meta-row" style={{ marginBottom: 10 }}>
          <span className={statusBadgeClass(tender.status)}>{tender.status}</span>
          <span className="badge badge-muted">{tender.sourceLabel}</span>
          <span className="badge badge-brand">{tender.category}</span>
          {tender.noticeType && (
            <span className="badge badge-muted">{tender.noticeType}</span>
          )}
          {tender.referenceNumber && (
            <span className="badge badge-muted" style={{ fontFamily: 'var(--font-mono)' }}>
              {tender.referenceNumber}
            </span>
          )}
          {tender.extractionMethod && (
            <span className="badge badge-muted">
              {tender.ocrUsed ? 'OCR (Tesseract)' : tender.extractionMethod}
            </span>
          )}
          {tender.isAmended && <span className="badge badge-warn">Amended</span>}
        </div>

        <h1 className="page-title" style={{ fontSize: 24 }}>
          {tender.title}
        </h1>
        <p className="page-subtitle" style={{ fontSize: 15, marginTop: 6 }}>
          {tender.procuringEntity}
          {(tender.projectLocation || tender.district || tender.province) && (
            <> · Location: <strong>{tender.projectLocation || tender.district || tender.province}</strong></>
          )}
          {tender.officeLocation && tender.projectLocation && tender.officeLocation !== tender.projectLocation && (
            <> (Office HQ: {tender.officeLocation})</>
          )}
        </p>

        {tender.fieldConflicts && tender.fieldConflicts.length > 0 && (
          <div className="banner banner-warn" style={{ marginTop: 14, marginBottom: 0 }}>
            <div style={{ fontSize: 12.5 }}>
              <strong>Cross-Source Conflict Detected:</strong>{' '}
              {tender.fieldConflicts.map((c) => `${c.field}: ${c.values.map((v) => `${v.sourceId}="${v.value}"`).join(' vs ')}`).join(' · ')}. Verify in the official notice.
            </div>
          </div>
        )}

        {tender.sourceCitations && tender.sourceCitations.length > 1 && (
          <div className="banner banner-ok" style={{ marginTop: 12, marginBottom: 0 }}>
            <div style={{ fontSize: 12.5 }}>
              <strong>Corroborated across {tender.sourceCitations.length} official sources:</strong>{' '}
              {tender.sourceCitations.map((c, idx) => (
                <span key={`${c.sourceId}-${idx}`}>
                  {idx > 0 ? ' · ' : ''}
                  <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">{c.sourceLabel}</a>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="fact-grid" style={{ marginTop: 18 }}>
          <div className="fact-box">
            <div className="fact-box-label">Closing Deadline (LKT)</div>
            <div className="fact-box-value">{formatColomboDateTime(tender.closingAt)}</div>
            <div style={{ fontSize: 12, color: countdown.urgency === 'urgent' ? 'var(--status-danger)' : 'var(--text-secondary)', marginTop: 2 }}>
              {countdown.label}
            </div>
          </div>

          <div className="fact-box">
            <div className="fact-box-label">Published Date (LKT)</div>
            <div className="fact-box-value">{formatColomboDateTime(tender.publishedAt)}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Verified {formatColomboDateTime(tender.lastVerifiedAt)}
            </div>
          </div>

          <div className="fact-box">
            <div className="fact-box-label">Procurement Method</div>
            <div className="fact-box-value">{tender.procurementMethod || 'Not specified'}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Group: {tender.procurementGroup}
            </div>
          </div>

          <div className="fact-box">
            <div className="fact-box-label">Estimated / Disclosed Value</div>
            <div className="fact-box-value">
              {formatCurrency(
                tender.estimatedValue.amount,
                tender.estimatedValue.currency,
                tender.estimatedValue.raw,
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Funding: {tender.fundingSource || 'Not specified'}
            </div>
          </div>
        </div>
      </section>

      <div className={publicShareMode ? '' : 'detail-grid'}>
        {/* Left Column: Grounded AI Insights + Verified Official Facts */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* AI-Generated Intelligence Section (explicitly separated from raw source!) */}
          {tender.ai && (
            <section className="surface surface-padded">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
                <span className="badge badge-ai">
                  <Sparkles size={13} /> AI Interpretation & Executive Summary
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                  {tender.ai.generatedBy} · Verify against official notice
                </span>
              </div>

              <p style={{ margin: '0 0 12px', fontSize: 14.5, lineHeight: 1.6 }}>
                {tender.ai.executiveSummary}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginTop: 14 }}>
                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 13.5 }}>Key Commercial Requirements</h3>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {tender.ai.keyCommercialRequirements.map((r, i) => (
                      <li key={i} style={{ marginBottom: 4 }}>
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 style={{ margin: '0 0 8px', fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <AlertTriangle size={14} /> Potential Risks & Gaps
                  </h3>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {tender.ai.potentialRisks.map((r, i) => (
                      <li key={i} style={{ marginBottom: 4 }}>
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {tender.ai.clarificationQuestions.length > 0 && (
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border-hairline)' }}>
                  <h3 style={{ margin: '0 0 8px', fontSize: 13.5 }}>Suggested Pre-Bid Clarification Questions</h3>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {tender.ai.clarificationQuestions.map((q, i) => (
                      <li key={i} style={{ marginBottom: 4 }}>
                        {q}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div style={{ marginTop: 12, fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                <strong>Citations:</strong> {tender.ai.citations.join(' · ')}
              </div>
            </section>
          )}

          {/* Business Profile Relevance Breakdown (local private view only) */}
          {!publicShareMode && relevance && (
            <section className="surface surface-padded">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)' }}>
                  Business Fit Evaluation — {relevance.profileName}
                </h2>
                <span
                  className={`badge ${
                    relevance.recommendation === 'Pursue'
                      ? 'badge-ok'
                      : relevance.recommendation === 'Investigate'
                        ? 'badge-warn'
                        : 'badge-muted'
                  }`}
                >
                  {relevance.recommendation} · Fit Index {relevance.score}/100
                </span>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--text-tertiary)' }}>
                Transparent decision-support match index calculated locally against your business profile (not a statistical probability of winning).
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                {relevance.dimensions.map((d) => (
                  <div key={d.label} className="fact-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="fact-box-label">{d.label}</span>
                      <span
                        className={`badge ${
                          d.status === 'match'
                            ? 'badge-ok'
                            : d.status === 'partial'
                              ? 'badge-warn'
                              : d.status === 'mismatch'
                                ? 'badge-danger'
                                : 'badge-muted'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 5 }}>
                      {d.detail}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Verified Official Source Details */}
          <section className="surface surface-padded">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span className="badge badge-ok">
                <ShieldCheck size={13} /> Verified Official Source Record
              </span>
              <a href={tender.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12.5 }}>
                Open Authoritative Notice ↗
              </a>
            </div>

            <h3 style={{ margin: '0 0 6px', fontSize: 14 }}>Original Procurement Description</h3>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>
              {tender.description}
            </p>

            <div className="fact-grid" style={{ marginBottom: 16 }}>
              <div className="fact-box">
                <div className="fact-box-label">Bid Security</div>
                <div className="fact-box-value">{tender.bidSecurity || 'Not specified'}</div>
              </div>
              <div className="fact-box">
                <div className="fact-box-label">Document Fee</div>
                <div className="fact-box-value">{tender.documentFee || 'Not specified'}</div>
              </div>
              <div className="fact-box">
                <div className="fact-box-label">Location / District</div>
                <div className="fact-box-value">{tender.location || 'Sri Lanka'}</div>
              </div>
              <div className="fact-box">
                <div className="fact-box-label">Contact Info</div>
                <div className="fact-box-value" style={{ fontSize: 13 }}>
                  {[tender.contactInfo.name, tender.contactInfo.email, tender.contactInfo.phone]
                    .filter(Boolean)
                    .join(' · ') || 'See official notice'}
                </div>
              </div>
            </div>

            {tender.eligibilityCriteria.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <h3 style={{ margin: '0 0 6px', fontSize: 14 }}>Extracted Eligibility Clauses</h3>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {tender.eligibilityCriteria.map((c, idx) => (
                    <li key={idx} style={{ marginBottom: 4 }}>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tender.submissionRequirements && (
              <div style={{ marginBottom: 14 }}>
                <h3 style={{ margin: '0 0 6px', fontSize: 14 }}>Submission Requirements</h3>
                <p style={{ margin: 0, fontSize: 13 }}>{tender.submissionRequirements}</p>
              </div>
            )}

            {/* Official Attachments */}
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>
                Official Tender Documents & Attachments ({tender.attachments.length})
              </h3>
              {tender.attachments.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                  No direct PDF attachments indexed. Visit the official notice URL to inspect downloadable bidding documents.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {tender.attachments.map((att) => (
                    <div
                      key={att.id}
                      style={{
                        border: '1px solid var(--border-hairline)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '10px 12px',
                        background: 'var(--bg-canvas)',
                      }}
                    >
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <FileText size={16} color="var(--brand)" />
                          <strong style={{ fontSize: 13.5 }}>{att.title}</strong>
                          {att.language && <span className="badge badge-muted">{att.language}</span>}
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {att.extractedExcerpt && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => setExpandedPdf(expandedPdf === att.id ? null : att.id)}
                            >
                              {expandedPdf === att.id ? 'Hide Excerpt' : 'Preview PDF Text'}
                            </button>
                          )}
                          <a
                            className="btn btn-sm btn-primary"
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink size={13} /> Open PDF
                          </a>
                        </div>
                      </div>
                      {expandedPdf === att.id && att.extractedExcerpt && (
                        <pre
                          style={{
                            margin: '10px 0 0',
                            padding: 10,
                            background: 'var(--bg-surface)',
                            borderRadius: 'var(--radius-xs)',
                            fontSize: 12,
                            whiteSpace: 'pre-wrap',
                            maxHeight: 260,
                            overflowY: 'auto',
                          }}
                        >
                          {att.extractedExcerpt}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* v1.5 Opportunity Decision Brief (Cached BYOK / Web Handoff) */}
          {!publicShareMode && (
            <section className="surface surface-padded no-print">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={16} color="var(--brand)" />
                  <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)' }}>
                    Opportunity Decision Brief (AI)
                  </h2>
                  {brief?.fromCache && <span className="badge badge-muted">Cached</span>}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {brief && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={briefLoading}
                      onClick={() => void handleAnalyseOpportunity(true)}
                    >
                      <RefreshCw size={13} /> Refresh
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-ai"
                    disabled={briefLoading}
                    onClick={() => void handleAnalyseOpportunity(false)}
                  >
                    <Sparkles size={13} /> {briefLoading ? 'Analyzing…' : 'Analyse Opportunity'}
                  </button>
                </div>
              </div>
              {briefError && <div className="banner banner-warn" style={{ fontSize: 12.5 }}>{briefError}</div>}
              {!brief ? (
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Generates a structured, citation-grounded Bid/No-Bid brief cached locally in IndexedDB. Uses your free Google AI Studio BYOK key if set, or opens the Gemini AI Pro Web Handoff with zero key required.
                </p>
              ) : (
                <div style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-brand">{brief.fitRating}</span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                      AI interpretation ({brief.modelUsed}) — verify against official notice.
                    </span>
                  </div>
                  <p style={{ margin: 0 }}>{brief.summary}</p>
                  {brief.keyRequirements.length > 0 && (
                    <div><strong>Key Requirements:</strong><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{brief.keyRequirements.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                  )}
                  {brief.commercialAndLogisticsRisks.length > 0 && (
                    <div><strong>Risks:</strong><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{brief.commercialAndLogisticsRisks.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                  )}
                  {brief.questionsForClarification.length > 0 && (
                    <div><strong>Questions for Clarification:</strong><ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{brief.questionsForClarification.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                  )}
                  <div><strong>Next Step:</strong> {brief.recommendedNextStep}</div>
                </div>
              )}
            </section>
          )}

          {/* v1.5 Critical Dates Timeline + .ics Export + Reminders */}
          <section className="surface surface-padded">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={16} color="var(--brand)" /> Critical Dates &amp; Deadlines
              </h2>
              <button type="button" className="btn btn-sm no-print" onClick={() => downloadTenderIcs(tender)}>
                <Calendar size={13} /> Download .ics
              </button>
            </div>
            {(tender.criticalDates?.entries ?? []).length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {tender.criticalDates!.entries.map((entry, idx) => (
                  <div
                    key={`${entry.kind}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      padding: '7px 10px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-canvas)',
                      border: '1px solid var(--border-hairline)',
                      fontSize: 12.5,
                    }}
                  >
                    <span>
                      <strong>{entry.label}</strong>{' '}
                      {entry.mandatory === true && <span className="badge badge-danger">Mandatory</span>}
                      {entry.mandatory === false && <span className="badge badge-muted">Optional</span>}
                    </span>
                    <span style={{ color: 'var(--text-secondary)' }}>{formatColomboDateTime(entry.date)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
                Closing: <strong>{tender.closingAt ? formatColomboDateTime(tender.closingAt) : 'Not published'}</strong>
                {tender.openingAt ? ` · Opening: ${formatColomboDateTime(tender.openingAt)}` : ''}
              </div>
            )}
            {tender.criticalDates?.validityDays && (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
                Bid Validity Period: <strong>{tender.criticalDates.validityDays} days</strong>
              </div>
            )}
            {!publicShareMode && tender.closingAt && (
              <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontSize: 12 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
                  <Bell size={13} /> Local Reminders:
                </span>
                {([24, 72, 168] as const).map((hrs) => {
                  const list = userState.reminderSettings ?? [
                    { leadHours: 24, enabled: false },
                    { leadHours: 72, enabled: false },
                    { leadHours: 168, enabled: false },
                  ];
                  const active = list.some((r) => r.leadHours === hrs && r.enabled);
                  return (
                    <label key={hrs} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => {
                          const updated = list.map((r) =>
                            r.leadHours === hrs ? { ...r, enabled: !r.enabled } : r,
                          );
                          if (!updated.some((r) => r.leadHours === hrs)) {
                            updated.push({ leadHours: hrs, enabled: true });
                          }
                          onUpdateUserState({ ...userState, reminderSettings: updated });
                        }}
                      />
                      {hrs === 168 ? '7d before' : `${hrs}h before`}
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {/* v1.5 Geographic Provenance & Private Override */}
          <section className="surface surface-padded">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={16} color="var(--brand)" /> Geographic Provenance
              </h2>
              <div className="no-print" style={{ display: 'flex', gap: 6 }}>
                {(geoOverride?.district || tender.district) && onOpenMapDistrict && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenMapDistrict(geoOverride?.district || tender.district!)}
                  >
                    Open on Map
                  </button>
                )}
                {!publicShareMode && onSaveGeoOverride && (
                  <button type="button" className="btn btn-sm" onClick={() => setShowGeoEditor((v) => !v)}>
                    {showGeoEditor ? 'Cancel' : geoOverride ? 'Edit Override' : 'Private Override'}
                  </button>
                )}
              </div>
            </div>
            <div style={{ fontSize: 12.5, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
              <div><strong>Scope:</strong> {tender.locationScope ?? 'unknown'}</div>
              <div><strong>Confidence:</strong> {geoOverride ? 'Private User Override' : tender.geoConfidence ?? 'unknown'}</div>
              <div><strong>District(s):</strong> {geoOverride?.district || (tender.districts?.length ? tender.districts.join(', ') : tender.district ?? 'Not specified')}</div>
              <div><strong>Delivery:</strong> {geoOverride?.deliveryLocation || tender.deliveryLocation || 'Not specified'}</div>
              <div><strong>Submission:</strong> {tender.submissionLocation || 'Not specified'}</div>
              <div><strong>Office HQ:</strong> {tender.officeLocation || 'Not specified'}</div>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 6 }}>
              Evidence: {geoOverride ? `Private override — ${geoOverride.evidence}` : tender.geoEvidence || 'No location evidence extracted.'}
            </div>
            {showGeoEditor && onSaveGeoOverride && (
              <div className="no-print" style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-hairline)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                  <select className="field-select" value={geoDraftDist} onChange={(e) => setGeoDraftDist(e.target.value)}>
                    {ALL_DISTRICT_NAMES.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                  <input type="text" className="field-input" placeholder="Delivery town/site (optional)" value={geoDraftDelivery} onChange={(e) => setGeoDraftDelivery(e.target.value)} />
                </div>
                <input type="text" className="field-input" placeholder="Evidence source (required, e.g. 'BOQ Section 3 states Galle hospital')" value={geoDraftEvidence} onChange={(e) => setGeoDraftEvidence(e.target.value)} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={geoDraftEvidence.trim().length < 5}
                    onClick={() => {
                      onSaveGeoOverride({
                        tenderId: tender.id,
                        province: DISTRICT_TO_PROVINCE[geoDraftDist] ?? null,
                        district: geoDraftDist,
                        districts: [geoDraftDist],
                        deliveryLocation: geoDraftDelivery.trim() || null,
                        evidence: geoDraftEvidence.trim(),
                        updatedAt: new Date().toISOString(),
                      });
                      setShowGeoEditor(false);
                    }}
                  >
                    Save Private Override
                  </button>
                  {geoOverride && onDeleteGeoOverride && (
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => { onDeleteGeoOverride(tender.id); setShowGeoEditor(false); }}>
                      Remove Override
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Amendments & Provenance History (Old -> New Diff Table) */}
          <section className="surface surface-padded">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontFamily: 'var(--font-display)' }}>
                Amendments &amp; Provenance History
              </h2>
              {tender.amendments.length > 0 && onAskGeminiPrompt && !publicShareMode && (
                <button
                  type="button"
                  className="btn btn-sm btn-ai no-print"
                  onClick={() =>
                    onAskGeminiPrompt(
                      tender,
                      `Explain the impact of these amendments on my bid preparation and deadlines:\n${tender.amendments.map((a) => `- ${a.field}: "${a.previousValue ?? 'N/A'}" → "${a.newValue ?? 'N/A'}"`).join('\n')}`,
                    )
                  }
                >
                  <Sparkles size={13} /> Explain Impact
                </button>
              )}
            </div>
            {tender.amendments.length === 0 ? (
              <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-secondary)' }}>
                No amendments or deadline changes detected since first indexed.
              </p>
            ) : (
              <div style={{ overflowX: 'auto', marginBottom: 12 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Detected (LKT)</th>
                      <th>Field</th>
                      <th>Previous</th>
                      <th>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tender.amendments.map((am, idx) => (
                      <tr key={idx}>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatColomboDateTime(am.detectedAt)}</td>
                        <td><strong>{am.field}</strong></td>
                        <td style={{ color: 'var(--text-secondary)' }}>{am.previousValue ?? '—'}</td>
                        <td style={{ color: 'var(--status-warn)', fontWeight: 600 }}>{am.newValue ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              First seen: {formatColomboDateTime(tender.firstSeenAt)} · Last verified: {formatColomboDateTime(tender.lastVerifiedAt)} · Content hash: <code>{tender.contentHash}</code>
            </div>
          </section>

          {/* v1.5 Private Bid Profitability & Cashflow Calculator */}
          {!publicShareMode && onSaveBidEconomics && (
            <div className="no-print">
              <BidEconomicsPanel
                tenderId={tender.id}
                defaultCurrency={tender.estimatedValue.currency || 'LKR'}
                model={bidEconomics}
                onSaveModel={onSaveBidEconomics}
              />
            </div>
          )}

          {/* Related Tenders */}
          {relatedTenders.length > 0 && (
            <section className="surface surface-padded no-print">
              <h2 style={{ margin: '0 0 12px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
                Related Procurement Notices
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {relatedTenders.map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    onClick={() => onOpenTender(rt.id)}
                    style={{
                      textAlign: 'left',
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-canvas)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{rt.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {rt.procuringEntity} · {rt.category}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Private Local Workspace (IndexedDB Only, never in GitHub!) */}
        {!publicShareMode && (
          <aside className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <section className="surface surface-padded">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                <Lock size={14} color="var(--brand)" />
                <h2 style={{ margin: 0, fontSize: 15, fontFamily: 'var(--font-display)' }}>
                  Private Bid Workspace
                </h2>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 11.5, color: 'var(--text-tertiary)' }}>
                Saved strictly inside this browser&apos;s IndexedDB. Never uploaded to GitHub.
              </p>

              <div style={{ marginBottom: 10 }}>
                <label className="field-label" htmlFor="ws-stage">
                  Workflow Stage
                </label>
                <select
                  id="ws-stage"
                  className="field-select"
                  style={{ width: '100%' }}
                  value={normalizeWorkflowStage(userState.stage)}
                  onChange={(e) =>
                    onUpdateUserState({
                      ...userState,
                      saved: true,
                      savedAt: userState.savedAt || new Date().toISOString(),
                      stage: e.target.value as WorkflowStage,
                    })
                  }
                >
                  {WORKFLOW_STAGES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 10 }}>
                <label className="field-label" htmlFor="ws-decision">
                  Bid / No-Bid Decision
                </label>
                <select
                  id="ws-decision"
                  className="field-select"
                  style={{ width: '100%' }}
                  value={userState.decision}
                  onChange={(e) =>
                    onUpdateUserState({
                      ...userState,
                      saved: true,
                      savedAt: userState.savedAt || new Date().toISOString(),
                      decision: e.target.value as UserTenderState['decision'],
                    })
                  }
                >
                  <option value="undecided">Undecided</option>
                  <option value="pursue">Pursue</option>
                  <option value="investigate">Investigate Further</option>
                  <option value="no-bid">No-Bid</option>
                </select>
              </div>

              <div style={{ marginBottom: 10 }}>
                <label className="field-label" htmlFor="ws-assignee">
                  Assigned Colleague / Assistant
                </label>
                <input
                  id="ws-assignee"
                  className="field-input"
                  style={{ width: '100%' }}
                  placeholder="e.g., Kasun (Ops) or Finance Team"
                  value={userState.assignee}
                  onChange={(e) =>
                    onUpdateUserState({ ...userState, assignee: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="field-label" htmlFor="ws-notes">
                  Private Notes &amp; Decision Rationale
                </label>
                <textarea
                  id="ws-notes"
                  className="field-textarea"
                  placeholder="Record supplier quotes, bid bond bank contact, margin notes..."
                  value={userState.notes}
                  onChange={(e) =>
                    onUpdateUserState({ ...userState, notes: e.target.value })
                  }
                />
              </div>
            </section>

            {/* v1.5 Private Supplier Quotes Comparison */}
            <section className="surface surface-padded">
              <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Supplier Quotes (Private)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                {(userState.supplierQuotes ?? []).length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>No quotes recorded yet.</div>
                ) : (
                  (userState.supplierQuotes ?? []).map((q) => (
                    <div
                      key={q.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 12,
                        padding: '6px 8px',
                        borderRadius: 'var(--radius-sm)',
                        background: q.selected ? 'var(--brand-soft)' : 'var(--bg-canvas)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', flex: 1 }}>
                        <input
                          type="checkbox"
                          checked={q.selected}
                          onChange={() =>
                            onUpdateUserState({
                              ...userState,
                              supplierQuotes: (userState.supplierQuotes ?? []).map((x) =>
                                x.id === q.id ? { ...x, selected: !x.selected } : x,
                              ),
                            })
                          }
                        />
                        <span>
                          <strong>{q.supplierName}</strong>
                          {q.amount !== null ? ` · ${formatCurrency(q.amount, q.currency)}` : ''}
                          {q.leadTimeDays !== null ? ` · ${q.leadTimeDays}d` : ''}
                        </span>
                      </label>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        aria-label={`Remove quote from ${q.supplierName}`}
                        onClick={() =>
                          onUpdateUserState({
                            ...userState,
                            supplierQuotes: (userState.supplierQuotes ?? []).filter((x) => x.id !== q.id),
                          })
                        }
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <input type="text" className="field-input" placeholder="Supplier name" value={quoteSupplier} onChange={(e) => setQuoteSupplier(e.target.value)} />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 80px', gap: 6 }}>
                  <input type="number" min={0} className="field-input" placeholder="LKR amount" value={quoteAmount} onChange={(e) => setQuoteAmount(e.target.value)} />
                  <input type="number" min={0} className="field-input" placeholder="Days" value={quoteLeadDays} onChange={(e) => setQuoteLeadDays(e.target.value)} />
                </div>
                <button type="button" className="btn btn-sm" onClick={handleAddQuote}>
                  <Plus size={13} /> Add Quote
                </button>
              </div>
            </section>

            {/* Document Preparation Checklist */}
            <section className="surface surface-padded">
              <h3 style={{ margin: '0 0 10px', fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckSquare size={15} /> Document Preparation
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(tender.ai?.documentChecklist ?? tender.requiredDocuments).map((doc, idx) => {
                  const key = `doc-${idx}`;
                  const checked = Boolean(userState.checklistCompleted[key]);
                  return (
                    <label
                      key={key}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        fontSize: 13,
                        cursor: 'pointer',
                        textDecoration: checked ? 'line-through' : 'none',
                        color: checked ? 'var(--text-tertiary)' : 'var(--text-primary)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        style={{ marginTop: 3 }}
                        onChange={() =>
                          onUpdateUserState({
                            ...userState,
                            checklistCompleted: {
                              ...userState.checklistCompleted,
                              [key]: !checked,
                            },
                          })
                        }
                      />
                      <span>{doc}</span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Follow-up Tasks */}
            <section className="surface surface-padded">
              <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Follow-up Tasks</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {userState.tasks.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                      padding: '6px 8px',
                      borderRadius: 'var(--radius-xs)',
                      background: 'var(--bg-canvas)',
                      fontSize: 13,
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', flex: 1 }}>
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() =>
                          onUpdateUserState({
                            ...userState,
                            tasks: userState.tasks.map((t) =>
                              t.id === task.id ? { ...t, done: !t.done } : t,
                            ),
                          })
                        }
                      />
                      <span style={{ textDecoration: task.done ? 'line-through' : 'none' }}>
                        {task.title} <em style={{ color: 'var(--text-tertiary)' }}>({task.assignee})</em>
                      </span>
                    </label>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm"
                      aria-label="Delete task"
                      onClick={() =>
                        onUpdateUserState({
                          ...userState,
                          tasks: userState.tasks.filter((t) => t.id !== task.id),
                        })
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <input
                  className="field-input"
                  placeholder="Add follow-up task..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addTask()}
                />
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="field-input"
                    style={{ flex: 1 }}
                    placeholder="Owner (optional)"
                    value={newTaskAssignee}
                    onChange={(e) => setNewTaskAssignee(e.target.value)}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={addTask}>
                    <Plus size={14} /> Add
                  </button>
                </div>
              </div>
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}
