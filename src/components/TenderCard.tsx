import {
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  FileText,
  GitCompare,
  MapPin,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { RelevanceEvaluation, TenderRecord } from '../types/tender';
import { formatColomboDate, formatCountdown } from '../lib/format';

interface TenderCardProps {
  tender: TenderRecord;
  saved: boolean;
  comparing: boolean;
  relevance: RelevanceEvaluation | null;
  onOpen: (id: string) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onShare: (tender: TenderRecord) => void;
  onAskGemini: (tender: TenderRecord) => void;
}

export function statusBadgeClass(status: TenderRecord['status']): string {
  switch (status) {
    case 'active':
      return 'badge badge-ok';
    case 'closing-soon':
      return 'badge badge-danger';
    case 'amended':
      return 'badge badge-warn';
    case 'awarded':
      return 'badge badge-brand';
    default:
      return 'badge badge-muted';
  }
}

export function sourceShortLabel(sourceSystem: TenderRecord['sourceSystem'], fallbackLabel?: string): string {
  switch (sourceSystem) {
    case 'promise-lk':
      return 'PROMISe';
    case 'treasury-lk':
      return 'Treasury LK';
    case 'worldbank-lk':
      return 'World Bank LK';
    case 'epms-nprocom-plans':
      return 'ePMS Plans';
    case 'gazette-lk':
      return 'Gov Gazette';
    case 'health-gov-lk':
      return 'Health Min';
    case 'manual-import':
      return 'Imported';
    default:
      return fallbackLabel || sourceSystem;
  }
}

export function noticeTypeLabel(noticeType?: TenderRecord['noticeType']): string | null {
  switch (noticeType) {
    case 'supplier-registration':
      return 'Supplier Reg';
    case 'auction-disposal':
      return 'Auction / Disposal';
    case 'rfq':
      return 'RFQ';
    case 'rfp':
      return 'RFP';
    case 'eoi':
      return 'EOI';
    case 'prequalification':
      return 'Prequalification';
    case 'amendment':
      return 'Corrigendum';
    case 'cancellation':
      return 'Cancelled';
    case 'framework-agreement':
      return 'Framework';
    default:
      return null;
  }
}

export function TenderCard({
  tender,
  saved,
  comparing,
  relevance,
  onOpen,
  onToggleSave,
  onToggleCompare,
  onShare,
  onAskGemini,
}: TenderCardProps) {
  const countdown = formatCountdown(tender.closingAt, tender.status);
  const ntLabel = noticeTypeLabel(tender.noticeType);
  const citationCount = tender.sourceCitations?.length ?? 0;

  return (
    <article className="tender-card" aria-label={tender.title}>
      <div className="tender-card-top">
        <div className="tender-meta-row">
          <span className={statusBadgeClass(tender.status)}>
            {tender.status === 'closing-soon'
              ? 'Closing Soon'
              : tender.status.charAt(0).toUpperCase() + tender.status.slice(1)}
          </span>
          <span className="badge badge-muted">{sourceShortLabel(tender.sourceSystem, tender.sourceLabel)}</span>
          {ntLabel && <span className="badge badge-brand">{ntLabel}</span>}
          {citationCount > 1 && (
            <span className="badge badge-ok" title={`Corroborated across ${citationCount} official sources`}>
              {citationCount} sources
            </span>
          )}
          {tender.syncState === 'local-only' && (
            <span className="badge badge-ai" title="Collected locally on this device — not yet published to GitHub">
              Local Only
            </span>
          )}
          {tender.isNew && <span className="badge badge-brand">New</span>}
          {tender.isAmended && <span className="badge badge-warn">Amended</span>}
        </div>
        {relevance && (
          <span
            className={`badge ${
              relevance.recommendation === 'Pursue'
                ? 'badge-ok'
                : relevance.recommendation === 'Investigate'
                  ? 'badge-warn'
                  : 'badge-muted'
            }`}
            title={`Profile fit index (${relevance.profileName}) — NOT a win probability`}
          >
            {relevance.recommendation} · {relevance.score}
          </span>
        )}
      </div>

      <div>
        <h3 className="tender-title">
          <button
            type="button"
            className="tender-title-btn"
            onClick={() => onOpen(tender.id)}
            style={{
              border: 'none',
              background: 'transparent',
              padding: 0,
              margin: 0,
              textAlign: 'left',
              width: '100%',
              color: 'inherit',
              font: 'inherit',
              letterSpacing: 'inherit',
              lineHeight: 'inherit',
              borderRadius: 'var(--radius-xs)',
            }}
          >
            {tender.title}
          </button>
        </h3>
        <div className="tender-entity" style={{ marginTop: 5 }}>
          <Building2 size={14} aria-hidden="true" />
          <span>{tender.procuringEntity}</span>
        </div>
      </div>

      <p className="tender-summary">
        {tender.ai?.plainEnglishSummary || tender.description}
      </p>

      <div className="tender-facts-strip">
        <span className="tender-fact">
          <Calendar size={13} aria-hidden="true" />
          <strong
            style={{
              color:
                countdown.urgency === 'urgent'
                  ? 'var(--status-danger)'
                  : countdown.urgency === 'soon'
                    ? 'var(--status-warn)'
                    : 'var(--text-primary)',
            }}
          >
            {countdown.label}
          </strong>
        </span>
        <span className="tender-fact">{tender.category}</span>
        {tender.referenceNumber && (
          <span className="tender-fact" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
            {tender.referenceNumber}
          </span>
        )}
        {(tender.district || tender.province) && (
          <span className="tender-fact">
            <MapPin size={13} aria-hidden="true" />
            {tender.district
              ? tender.province && tender.province !== 'National / All Island'
                ? `${tender.district}, ${tender.province}`
                : tender.district
              : tender.province}
          </span>
        )}
        {tender.attachments.length > 0 && (
          <span className="tender-fact">
            <FileText size={13} aria-hidden="true" />
            {tender.attachments.length} doc{tender.attachments.length > 1 ? 's' : ''}
          </span>
        )}
        {tender.publishedAt && (
          <span className="tender-fact">Pub {formatColomboDate(tender.publishedAt)}</span>
        )}
      </div>

      <div className="tender-actions">
        <div className="tender-actions-left">
          <button
            type="button"
            className={`btn btn-icon ${saved ? 'btn-primary' : ''}`}
            aria-label={saved ? 'Remove bookmark' : 'Save tender'}
            aria-pressed={saved}
            title={saved ? 'Saved in shortlist' : 'Save tender'}
            onClick={() => onToggleSave(tender.id)}
          >
            {saved ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
          </button>
          <button
            type="button"
            className={`btn btn-icon ${comparing ? 'btn-primary' : ''}`}
            aria-label={comparing ? 'Remove from comparison' : 'Add to comparison'}
            aria-pressed={comparing}
            title={comparing ? 'Selected for comparison' : 'Compare tender'}
            onClick={() => onToggleCompare(tender.id)}
          >
            <GitCompare size={16} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            aria-label="Share tender"
            title="Share public tender brief"
            onClick={() => onShare(tender)}
          >
            <Share2 size={16} />
          </button>
        </div>

        <div className="tender-actions-right">
          <button
            type="button"
            className="btn btn-ai btn-sm"
            onClick={() => onAskGemini(tender)}
          >
            <Sparkles size={14} />
            Ask Gemini
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onOpen(tender.id)}
          >
            Details
          </button>
        </div>
      </div>
    </article>
  );
}
