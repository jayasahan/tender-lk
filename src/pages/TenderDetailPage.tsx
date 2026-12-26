import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckSquare,
  ExternalLink,
  FileText,
  GitCompare,
  Lock,
  Plus,
  Printer,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  FollowUpTask,
  RelevanceEvaluation,
  TenderRecord,
  UserTenderState,
  WorkflowStage,
} from '../types/tender';
import {
  formatColomboDateTime,
  formatCountdown,
  formatCurrency,
} from '../lib/format';
import { statusBadgeClass } from '../components/TenderCard';

interface TenderDetailPageProps {
  tender: TenderRecord;
  relatedTenders: TenderRecord[];
  userState: UserTenderState;
  relevance: RelevanceEvaluation | null;
  comparing: boolean;
  publicShareMode?: boolean;
  onBack: () => void;
  onOpenTender: (id: string) => void;
  onUpdateUserState: (next: UserTenderState) => void;
  onToggleCompare: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tender: TenderRecord) => void;
}

const STAGES: { id: WorkflowStage; label: string }[] = [
  { id: 'watching', label: 'Watching' },
  { id: 'evaluating', label: 'Evaluating' },
  { id: 'pursue', label: 'Pursue' },
  { id: 'preparing', label: 'Preparing Bid' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'no-bid', label: 'No-Bid' },
];

export function TenderDetailPage({
  tender,
  relatedTenders,
  userState,
  relevance,
  comparing,
  publicShareMode = false,
  onBack,
  onOpenTender,
  onUpdateUserState,
  onToggleCompare,
  onShare,
  onAskGemini,
}: TenderDetailPageProps) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [expandedPdf, setExpandedPdf] = useState<string | null>(null);
  const countdown = formatCountdown(tender.closingAt, tender.status);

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

          {/* Amendments & Provenance History */}
          <section className="surface surface-padded">
            <h2 style={{ margin: '0 0 10px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
              Amendments & Provenance History
            </h2>
            {tender.amendments.length === 0 ? (
              <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-secondary)' }}>
                No amendments or deadline changes detected since first indexed.
              </p>
            ) : (
              <ul style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 13 }}>
                {tender.amendments.map((am, idx) => (
                  <li key={idx} style={{ marginBottom: 6 }}>
                    <strong>{formatColomboDateTime(am.detectedAt)}:</strong> {am.summary}
                  </li>
                ))}
              </ul>
            )}
            <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
              First seen: {formatColomboDateTime(tender.firstSeenAt)} · Last verified: {formatColomboDateTime(tender.lastVerifiedAt)} · Content hash: <code>{tender.contentHash}</code>
            </div>
          </section>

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
                  value={userState.stage}
                  onChange={(e) =>
                    onUpdateUserState({
                      ...userState,
                      saved: true,
                      savedAt: userState.savedAt || new Date().toISOString(),
                      stage: e.target.value as WorkflowStage,
                    })
                  }
                >
                  {STAGES.map((s) => (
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
                  Private Notes & Decision Rationale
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
