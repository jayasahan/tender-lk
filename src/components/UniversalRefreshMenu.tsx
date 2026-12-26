import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  CloudCog,
  ExternalLink,
  KeyRound,
  Radio,
  RefreshCw,
} from 'lucide-react';
import {
  getSessionGitHubToken,
  setSessionGitHubToken,
  triggerCloudSyncWorkflow,
} from '../lib/githubSync';

interface UniversalRefreshMenuProps {
  refreshing: boolean;
  onRefreshDashboard: () => void;
  onOpenLocalCrawl: () => void;
  onToast: (msg: string) => void;
  compact?: boolean;
}

export function UniversalRefreshMenu({
  refreshing,
  onRefreshDashboard,
  onOpenLocalCrawl,
  onToast,
  compact = false,
}: UniversalRefreshMenuProps) {
  const [open, setOpen] = useState(false);
  const [showDispatchForm, setShowDispatchForm] = useState(false);
  const [tokenInput, setTokenInput] = useState(() => getSessionGitHubToken());
  const [dispatching, setDispatching] = useState(false);
  const [dispatchedUrl, setDispatchedUrl] = useState<string | null>(null);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleDispatch = async () => {
    setDispatchError(null);
    setDispatchedUrl(null);
    const cleaned = tokenInput.trim();
    if (!cleaned) {
      setDispatchError('Enter a session-only fine-grained PAT (actions: write).');
      return;
    }
    setDispatching(true);
    try {
      setSessionGitHubToken(cleaned);
      const res = await triggerCloudSyncWorkflow({ token: cleaned, slot: 'manual' });
      setDispatchedUrl(res.actionsUrl);
      onToast('Triggered unattended GitHub Actions cloud sync.');
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : String(err));
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div ref={menuRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        ref={triggerRef}
        type="button"
        className={`btn btn-primary ${compact ? 'btn-sm' : ''}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        <RefreshCw size={compact ? 14 : 15} className={refreshing ? 'spin' : ''} />
        <span>{compact ? 'Refresh' : 'Refresh Tender Intelligence'}</span>
        <ChevronDown
          size={14}
          style={{
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 180ms var(--ease-fluid, cubic-bezier(0.22, 1, 0.36, 1))',
          }}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="surface surface-elevated popover-in"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            width: 'min(316px, calc(100vw - 24px))',
            zIndex: 80,
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            boxShadow: 'var(--shadow-pop, var(--shadow-lg))',
          }}
        >
          <button
            type="button"
            role="menuitem"
            className="btn btn-ghost interactive-row"
            style={{
              width: '100%',
              justifyContent: 'flex-start',
              height: 'auto',
              padding: '10px 12px',
              textAlign: 'left',
              borderRadius: 'var(--radius-sm)',
            }}
            onClick={() => {
              onRefreshDashboard();
              setOpen(false);
            }}
          >
            <RefreshCw size={15} className={refreshing ? 'spin' : ''} style={{ flexShrink: 0, color: 'var(--brand-text)' }} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>Refresh Dashboard Data</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 400 }}>
                Reload latest cloud-synced JSON datasets
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            className="btn btn-ghost interactive-row"
            style={{
              width: '100%',
              justifyContent: 'flex-start',
              height: 'auto',
              padding: '10px 12px',
              textAlign: 'left',
              borderRadius: 'var(--radius-sm)',
            }}
            onClick={() => {
              onOpenLocalCrawl();
              setOpen(false);
            }}
          >
            <Radio size={15} style={{ flexShrink: 0, color: 'var(--brand-text)' }} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>Crawl PROMISe Locally (Optional)</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 400 }}>
                Use Sri Lankan device network (Android / iOS / PC)
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            className="btn btn-ghost interactive-row"
            style={{
              width: '100%',
              justifyContent: 'flex-start',
              height: 'auto',
              padding: '10px 12px',
              textAlign: 'left',
              borderRadius: 'var(--radius-sm)',
            }}
            onClick={() => setShowDispatchForm((s) => !s)}
          >
            <CloudCog size={15} style={{ flexShrink: 0, color: 'var(--text-secondary)' }} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>Trigger Cloud Sync Now</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 400 }}>
                Optional GitHub Actions run (session PAT)
              </div>
            </div>
          </button>

          {showDispatchForm && (
            <div
              style={{
                borderTop: '1px solid var(--border-hairline)',
                paddingTop: 8,
                marginTop: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <label style={{ fontSize: 11.5, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 5 }}>
                <KeyRound size={12} /> Session-only PAT (<code>actions: write</code>)
              </label>
              <input
                type="password"
                className="field-input"
                placeholder="github_pat_..."
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                autoComplete="off"
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={dispatching}
                onClick={() => void handleDispatch()}
              >
                {dispatching ? 'Dispatching…' : 'Run Cloud Workflow'}
              </button>
              {dispatchError && (
                <div style={{ fontSize: 11.5, color: 'var(--status-danger)' }}>{dispatchError}</div>
              )}
              {dispatchedUrl && (
                <a
                  href={dispatchedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  View live workflow run <ExternalLink size={12} />
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
