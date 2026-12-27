import { useMemo, useState } from 'react';
import {
  CheckSquare,
  FileCheck2,
  Info,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import type { ChecklistItemOverride, TenderRecord } from '../types/tender';

export interface DocumentChecklistPanelProps {
  tender: TenderRecord;
  checklistCompleted: Record<string, boolean>;
  manualItems?: ChecklistItemOverride[];
  onToggleItem: (itemId: string, completed: boolean) => void;
  onUpdateManualItems?: (items: ChecklistItemOverride[]) => void;
}

interface ResolvedChecklistRow {
  id: string;
  label: string;
  classification: 'verified-mandatory' | 'recommended';
  evidenceNote: string;
  owner: string;
  completed: boolean;
  isManual: boolean;
}

const RECOMMENDED_PREP_ITEMS: { id: string; label: string; evidenceNote: string }[] = [
  {
    id: 'rec-business-reg',
    label: 'Business Registration / Incorporation Certificate',
    evidenceNote: 'Standard Sri Lanka public procurement preparation item',
  },
  {
    id: 'rec-tax-clearance',
    label: 'Tax Clearance / TIN & VAT Registration Certificate',
    evidenceNote: 'Recommended readiness check — verify if required in bidding document',
  },
  {
    id: 'rec-tech-fin-proposal',
    label: 'Signed Technical & Financial Proposal Forms (BOQ / Price Schedule)',
    evidenceNote: 'Standard bid submission package',
  },
  {
    id: 'rec-bid-security',
    label: 'Bid Security / Bid Securing Declaration (Original Bank Guarantee)',
    evidenceNote: 'Check exact amount, validity days, and format in official notice',
  },
  {
    id: 'rec-experience',
    label: 'Past Experience & Completion Certificates / Client References',
    evidenceNote: 'Recommended qualification evidence',
  },
];

export function DocumentChecklistPanel({
  tender,
  checklistCompleted,
  manualItems = [],
  onToggleItem,
  onUpdateManualItems,
}: DocumentChecklistPanelProps) {
  const [newLabel, setNewLabel] = useState('');
  const [newClassification, setNewClassification] = useState<'recommended' | 'verified-mandatory'>('recommended');
  const [newOwner, setNewOwner] = useState('');
  const [newEvidenceNote, setNewEvidenceNote] = useState('');

  const rows = useMemo<ResolvedChecklistRow[]>(() => {
    const list: ResolvedChecklistRow[] = [];

    // 1. Source-verified mandatory items ONLY when present in tender.requiredDocuments
    const sourceDocs = (tender.requiredDocuments ?? []).filter((d) => Boolean(d && d.trim()));
    sourceDocs.forEach((doc, idx) => {
      const id = `src-doc-${idx}-${doc.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}`;
      list.push({
        id,
        label: doc.trim(),
        classification: 'verified-mandatory',
        evidenceNote: `Extracted from official notice (${tender.sourceLabel})`,
        owner: '',
        completed: Boolean(checklistCompleted[id]),
        isManual: false,
      });
    });

    // 2. Recommended preparation items (distinctly labeled as 'recommended')
    for (const rec of RECOMMENDED_PREP_ITEMS) {
      list.push({
        id: rec.id,
        label: rec.label,
        classification: 'recommended',
        evidenceNote: rec.evidenceNote,
        owner: '',
        completed: Boolean(checklistCompleted[rec.id]),
        isManual: false,
      });
    }

    // 3. User-added manual items
    for (const manual of manualItems) {
      list.push({
        id: manual.id,
        label: manual.label,
        classification: manual.classification,
        evidenceNote: manual.evidenceNote || 'Added manually in local workspace',
        owner: manual.owner || '',
        completed: manual.completed || Boolean(checklistCompleted[manual.id]),
        isManual: true,
      });
    }

    return list;
  }, [tender.requiredDocuments, tender.sourceLabel, checklistCompleted, manualItems]);

  const completedCount = rows.filter((r) => r.completed).length;
  const totalCount = rows.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleToggle = (row: ResolvedChecklistRow) => {
    const nextCompleted = !row.completed;
    onToggleItem(row.id, nextCompleted);
    if (row.isManual && onUpdateManualItems) {
      onUpdateManualItems(
        manualItems.map((item) =>
          item.id === row.id ? { ...item, completed: nextCompleted } : item,
        ),
      );
    }
  };

  const handleAddManualItem = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label || !onUpdateManualItems) return;

    const created: ChecklistItemOverride = {
      id: `manual-doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      classification: newClassification,
      evidenceNote: newEvidenceNote.trim() || undefined,
      owner: newOwner.trim() || undefined,
      completed: false,
    };

    onUpdateManualItems([...manualItems, created]);
    setNewLabel('');
    setNewOwner('');
    setNewEvidenceNote('');
    setNewClassification('recommended');
  };

  const handleUpdateOwner = (id: string, owner: string) => {
    if (!onUpdateManualItems) return;
    onUpdateManualItems(
      manualItems.map((item) => (item.id === id ? { ...item, owner } : item)),
    );
  };

  const handleDeleteManual = (id: string) => {
    if (!onUpdateManualItems) return;
    onUpdateManualItems(manualItems.filter((item) => item.id !== id));
  };

  return (
    <section className="surface surface-padded" style={{ marginTop: 18 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          marginBottom: 10,
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: 17,
              fontFamily: 'var(--font-display)',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <FileCheck2 size={17} color="var(--brand)" /> Document Readiness Checklist
          </h2>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
            Distinguishes source-listed mandatory documents from general preparation items.
          </div>
        </div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
            fontWeight: 700,
          }}
        >
          <CheckSquare size={15} color="var(--brand)" />
          <span>
            {completedCount} of {totalCount} items checked ({progressPct}%)
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Document preparation progress"
        style={{
          height: 6,
          borderRadius: 999,
          background: 'var(--bg-canvas)',
          border: '1px solid var(--border)',
          overflow: 'hidden',
          marginBottom: 14,
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: 'var(--brand)',
            transition: 'width 180ms ease',
          }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((row) => (
          <div
            key={row.id}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: row.completed
                ? 'color-mix(in srgb, var(--brand) 5%, var(--bg-canvas))'
                : 'var(--bg-canvas)',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                cursor: 'pointer',
                flex: 1,
              }}
            >
              <input
                type="checkbox"
                checked={row.completed}
                onChange={() => handleToggle(row)}
                style={{ marginTop: 3 }}
              />
              <div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    textDecoration: row.completed ? 'line-through' : 'none',
                    color: row.completed ? 'var(--text-secondary)' : 'var(--text-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 6,
                  }}
                >
                  <span>{row.label}</span>
                  {row.classification === 'verified-mandatory' ? (
                    <span className="badge badge-warn" style={{ fontSize: 10.5 }}>
                      <ShieldCheck size={11} /> Verified Mandatory
                    </span>
                  ) : (
                    <span
                      className="badge"
                      style={{
                        fontSize: 10.5,
                        background: 'transparent',
                        border: '1px solid var(--border)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Recommended Prep
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {row.evidenceNote}
                </div>
              </div>
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              {row.isManual && onUpdateManualItems ? (
                <>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <User size={12} color="var(--text-secondary)" />
                    <input
                      type="text"
                      className="field-input"
                      aria-label={`Owner for ${row.label}`}
                      placeholder="Owner"
                      value={row.owner}
                      onChange={(e) => handleUpdateOwner(row.id, e.target.value)}
                      style={{ width: 105, padding: '4px 7px', fontSize: 11.5 }}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => handleDeleteManual(row.id)}
                    aria-label={`Remove ${row.label}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              ) : row.owner ? (
                <span className="badge" style={{ fontSize: 11 }}>
                  <User size={11} /> {row.owner}
                </span>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {onUpdateManualItems && (
        <form
          onSubmit={handleAddManualItem}
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: '1px solid var(--border)',
            display: 'grid',
            gridTemplateColumns: 'minmax(180px, 2fr) minmax(130px, 1fr) minmax(110px, 1fr) auto',
            gap: 8,
            alignItems: 'end',
          }}
        >
          <div>
            <label className="field-label" htmlFor="doc-manual-label">
              Add Preparation Document
            </label>
            <input
              id="doc-manual-label"
              className="field-input"
              placeholder="e.g., CIDA Grade C5 Certificate"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="doc-manual-class">
              Classification
            </label>
            <select
              id="doc-manual-class"
              className="field-select"
              value={newClassification}
              onChange={(e) =>
                setNewClassification(e.target.value as 'recommended' | 'verified-mandatory')
              }
            >
              <option value="recommended">Recommended Prep</option>
              <option value="verified-mandatory">Verified Mandatory</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="doc-manual-owner">
              Owner (for Brief)
            </label>
            <input
              id="doc-manual-owner"
              className="field-input"
              placeholder="e.g., Finance"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-sm btn-primary" disabled={!newLabel.trim()}>
            <Plus size={14} /> Add
          </button>
          <div style={{ gridColumn: '1 / -1' }}>
            <input
              className="field-input"
              placeholder="Optional evidence note (e.g., Section 4.2 of Bidding Document)"
              value={newEvidenceNote}
              onChange={(e) => setNewEvidenceNote(e.target.value)}
              style={{ fontSize: 12 }}
            />
          </div>
        </form>
      )}

      <div
        style={{
          marginTop: 12,
          padding: '8px 10px',
          borderRadius: 8,
          background: 'var(--bg-canvas)',
          fontSize: 11.5,
          color: 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: 7,
        }}
      >
        <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
        <span>
          Checklist completion tracks internal bid preparation tasks only — it does not confirm official eligibility or compliance with the procuring entity&apos;s bidding document.
        </span>
      </div>
    </section>
  );
}
