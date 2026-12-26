import { useState } from 'react';
import { ShieldCheck, Upload, X } from 'lucide-react';
import type { TenderRecord } from '../types/tender';
import { parseStructuredImportUniversal } from '../lib/crawlerCore';

interface ImportPromiseModalProps {
  onImport: (records: TenderRecord[]) => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function ImportPromiseModal({ onImport, onClose, onToast }: ImportPromiseModalProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('File exceeds the 10 MB safety limit.');
      return;
    }
    const content = await file.text();
    try {
      const records = parseStructuredImportUniversal(content, file.name, 'manual-import');
      if (records.length === 0) {
        setError('No procurement rows could be parsed. Provide a saved PROMISe HTML page, CSV, or JSON export.');
        return;
      }
      await onImport(records);
      onToast(`Imported ${records.length} sanitized PROMISe notice(s) into local IndexedDB.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse file.');
    }
  };

  const handlePasteImport = async () => {
    setError(null);
    try {
      const records = parseStructuredImportUniversal(text, 'pasted-manual-fallback', 'manual-import');
      if (records.length === 0) {
        setError('No procurement rows found. Paste a saved promise.lk HTML table, JSON array, or CSV with header row.');
        return;
      }
      await onImport(records);
      onToast(`Imported ${records.length} sanitized PROMISe notice(s) into local IndexedDB.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse pasted content.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Manual PROMISe Fallback Import">
      <div className="modal-card" style={{ maxWidth: 580 }}>
        <div className="modal-header">
          <div>
            <span className="badge badge-muted" style={{ marginBottom: 4 }}>
              Manual / Browser-Assisted Fallback
            </span>
            <h3 style={{ margin: 0, fontSize: 18, fontFamily: 'var(--font-display)' }}>
              Import Saved PROMISe Data (Local Only)
            </h3>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="banner banner-ok" style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
            <ShieldCheck size={15} style={{ flexShrink: 0 }} />
            <span>
              All imported HTML is strictly sanitized (scripts, iframes, and event handlers are stripped and never executed). Records stay privately in IndexedDB until you explicitly sync public records.
            </span>
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label className="btn btn-primary" style={{ display: 'inline-flex' }}>
            <Upload size={15} />
            Choose Saved HTML / CSV / JSON File
            <input
              type="file"
              accept=".html,.htm,.csv,.json"
              style={{ display: 'none' }}
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
          </label>
        </div>

        <label className="field-label" htmlFor="promise-paste-input">
          Or paste saved HTML / CSV / JSON directly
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
            Import Sanitized Records
          </button>
        </div>
      </div>
    </div>
  );
}
