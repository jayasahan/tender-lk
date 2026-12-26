import { useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { TenderRecord } from '../types/tender';

interface ImportPromiseModalProps {
  onImport: (records: TenderRecord[]) => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

/**
 * Browser-side parser for authorized local PROMISe HTML/JSON/CSV imports.
 * Records stay strictly in the user's local IndexedDB and are never pushed to GitHub.
 */
function parseLocalPromiseInput(raw: string, fileName: string): TenderRecord[] {
  const nowIso = new Date().toISOString();
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // 1. JSON array or TendersDataset
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as TenderRecord[] | { tenders?: TenderRecord[] };
    const arr = Array.isArray(parsed) ? parsed : parsed.tenders ?? [];
    return arr
      .filter((item) => item && item.title)
      .map((item, idx) => ({
        ...item,
        id: item.id || `promise-local-${Date.now()}-${idx}`,
        sourceSystem: 'promise-lk',
        sourceLabel: item.sourceLabel || 'PROMISe Sri Lanka e-GP (Local Import)',
        sourceUrl: item.sourceUrl || 'https://www.promise.lk/',
        procuringEntity: item.procuringEntity || 'Government of Sri Lanka (PROMISe)',
        firstSeenAt: item.firstSeenAt || nowIso,
        lastSeenAt: nowIso,
        lastVerifiedAt: nowIso,
        isFixture: false,
      }));
  }

  // 2. HTML saved from promise.lk
  if (trimmed.includes('<table') || trimmed.includes('<tr')) {
    const doc = new DOMParser().parseFromString(trimmed, 'text/html');
    const results: TenderRecord[] = [];
    doc.querySelectorAll('table').forEach((table) => {
      const headers = Array.from(table.querySelectorAll('thead th, tr:first-child th')).map((th) =>
        (th.textContent || '').trim().toLowerCase(),
      );
      if (headers.length < 2) return;
      table.querySelectorAll('tbody tr, tr').forEach((tr, rowIdx) => {
        const tds = Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').trim());
        if (tds.length < 2) return;
        const title = tds[1] || tds[0];
        if (!title || title.length < 4) return;
        const ref = tds[0] !== title ? tds[0] : null;
        const entity = tds[2] || 'Government of Sri Lanka (PROMISe)';
        const anchor = tr.querySelector('a[href]')?.getAttribute('href');
        const link = anchor && anchor.startsWith('http') ? anchor : 'https://www.promise.lk/';
        const id = `promise-local-${fileName.replace(/[^a-z0-9]/gi, '').slice(0, 12)}-${rowIdx}-${Date.now()}`;
        results.push({
          id,
          sourceId: ref || String(rowIdx),
          sourceSystem: 'promise-lk',
          sourceLabel: 'PROMISe Sri Lanka e-GP (Local Import)',
          sourceUrl: link,
          referenceNumber: ref,
          title,
          procuringEntity: entity,
          description: tds.join(' | '),
          publishedAt: nowIso,
          openingAt: null,
          closingAt: null,
          procurementMethod: null,
          procurementGroup: 'Mixed / Unspecified',
          status: 'active',
          category: 'General Public Procurement',
          cpvCodes: [],
          location: 'Sri Lanka',
          district: null,
          fundingSource: 'Government of Sri Lanka (GOSL)',
          estimatedValue: { amount: null, currency: null, raw: null },
          bidSecurity: null,
          documentFee: null,
          eligibilityCriteria: [],
          contactInfo: { name: null, organization: entity, email: null, phone: null, address: null },
          submissionRequirements: null,
          requiredDocuments: [],
          attachments: [],
          amendments: [],
          firstSeenAt: nowIso,
          lastSeenAt: nowIso,
          lastVerifiedAt: nowIso,
          contentHash: id.slice(-12),
          isNew: true,
          isAmended: false,
          isFixture: false,
          ai: null,
        });
      });
    });
    return results;
  }

  // 3. Simple CSV (Title, Entity, Reference, ClosingDate, URL)
  const lines = trimmed.split(/\r?\n/).filter(Boolean);
  if (lines.length >= 2) {
    return lines.slice(1).map((line, idx) => {
      const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const title = cols[0] || `PROMISe Notice #${idx + 1}`;
      const entity = cols[1] || 'Government of Sri Lanka (PROMISe)';
      const ref = cols[2] || null;
      const closingRaw = cols[3] ? new Date(cols[3]) : null;
      const closingAt = closingRaw && !Number.isNaN(closingRaw.getTime()) ? closingRaw.toISOString() : null;
      const url = cols[4] && cols[4].startsWith('https://') ? cols[4] : 'https://www.promise.lk/';
      const id = `promise-csv-${idx}-${Date.now()}`;
      return {
        id,
        sourceId: ref || id,
        sourceSystem: 'promise-lk',
        sourceLabel: 'PROMISe Sri Lanka e-GP (Local CSV Import)',
        sourceUrl: url,
        referenceNumber: ref,
        title,
        procuringEntity: entity,
        description: `Imported from ${fileName}: ${title} (${entity}).`,
        publishedAt: nowIso,
        openingAt: null,
        closingAt,
        procurementMethod: null,
        procurementGroup: 'Mixed / Unspecified',
        status: 'active',
        category: 'General Public Procurement',
        cpvCodes: [],
        location: 'Sri Lanka',
        district: null,
        fundingSource: 'Government of Sri Lanka (GOSL)',
        estimatedValue: { amount: null, currency: null, raw: null },
        bidSecurity: null,
        documentFee: null,
        eligibilityCriteria: [],
        contactInfo: { name: null, organization: entity, email: null, phone: null, address: null },
        submissionRequirements: null,
        requiredDocuments: [],
        attachments: [],
        amendments: [],
        firstSeenAt: nowIso,
        lastSeenAt: nowIso,
        lastVerifiedAt: nowIso,
        contentHash: id.slice(-12),
        isNew: true,
        isAmended: false,
        isFixture: false,
        ai: null,
      };
    });
  }

  return [];
}

export function ImportPromiseModal({ onImport, onClose, onToast }: ImportPromiseModalProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const content = await file.text();
    try {
      const records = parseLocalPromiseInput(content, file.name);
      if (records.length === 0) {
        setError('No procurement rows could be parsed from that file. Provide a PROMISe HTML table, JSON array, or CSV.');
        return;
      }
      await onImport(records);
      onToast(`Imported ${records.length} PROMISe notice(s) into local IndexedDB.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse file.');
    }
  };

  const handlePasteImport = async () => {
    setError(null);
    try {
      const records = parseLocalPromiseInput(text, 'pasted-promise');
      if (records.length === 0) {
        setError('No procurement rows found. Paste a saved promise.lk HTML table, JSON array, or CSV with header row.');
        return;
      }
      await onImport(records);
      onToast(`Imported ${records.length} PROMISe notice(s) into local IndexedDB.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse pasted content.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Import Local PROMISe Export">
      <div className="modal-card" style={{ maxWidth: 580 }}>
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: 18, fontFamily: 'var(--font-display)' }}>
            Import Authorized PROMISe Data (Local Only)
          </h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Because <code>www.promise.lk</code> currently times out from overseas cloud runners, you can import saved HTML pages, CSVs (<code>Title,Entity,Reference,ClosingDate,URL</code>), or JSON exports directly from your Sri Lanka browser. Imported notices stay privately inside your device&apos;s IndexedDB.
        </p>

        <div style={{ marginBottom: 14 }}>
          <label className="btn btn-primary" style={{ display: 'inline-flex' }}>
            <Upload size={15} />
            Choose HTML / CSV / JSON File
            <input
              type="file"
              accept=".html,.htm,.csv,.json"
              style={{ display: 'none' }}
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
        </div>

        <label className="field-label" htmlFor="promise-paste-input">
          Or paste HTML / CSV / JSON directly
        </label>
        <textarea
          id="promise-paste-input"
          className="field-textarea"
          placeholder={'Title,Entity,Reference,ClosingDate,URL\nSupply of Office Laptops,Ministry of Finance,MOF/2026/01,2027-01-20,https://www.promise.lk/'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        {error && (
          <div className="banner banner-warn" style={{ marginTop: 10 }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handlePasteImport}>
            Import to Local Workspace
          </button>
        </div>
      </div>
    </div>
  );
}
