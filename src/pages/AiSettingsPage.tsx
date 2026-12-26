import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AI_STUDIO_KEY_URL,
  discoverGeminiModels,
  GEMINI_FREE_TIER_DATA_NOTICE,
  GeminiApiError,
  getStoredGeminiApiKey,
  loadGeminiSettings,
  loadGeminiUsage,
  RECOMMENDED_FREE_MODELS,
  removeStoredGeminiApiKey,
  saveGeminiSettings,
  storeGeminiApiKey,
  testGeminiConnection,
  type DiscoveredModel,
  type GeminiSettings,
} from '../lib/geminiClient';
import { clearAiCache, countAiCacheEntries } from '../lib/aiCache';

interface AiSettingsPageProps {
  onOpenChat: () => void;
  onToast: (msg: string) => void;
  onKeyChanged: () => void;
}

export function AiSettingsPage({ onOpenChat, onToast, onKeyChanged }: AiSettingsPageProps) {
  const [apiKey, setApiKey] = useState<string>(getStoredGeminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [settings, setSettings] = useState<GeminiSettings>(loadGeminiSettings);
  const [usage, setUsage] = useState(loadGeminiUsage);
  const [discovered, setDiscovered] = useState<DiscoveredModel[]>([]);
  const [testing, setTesting] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [cacheCount, setCacheCount] = useState<number>(0);

  useEffect(() => {
    void countAiCacheEntries().then(setCacheCount);
  }, []);

  const hasKey = apiKey.trim().length > 0;

  const handleSaveKey = () => {
    storeGeminiApiKey(apiKey, settings.persistKeyOptIn);
    saveGeminiSettings(settings);
    onKeyChanged();
    onToast(
      settings.persistKeyOptIn
        ? 'Gemini API key saved in local device storage (explicit opt-in).'
        : 'Gemini API key stored for this browser session only.',
    );
  };

  const handleRemoveKey = () => {
    removeStoredGeminiApiKey();
    setApiKey('');
    setDiscovered([]);
    setTestResult(null);
    const next = { ...settings, persistKeyOptIn: false };
    setSettings(next);
    saveGeminiSettings(next);
    onKeyChanged();
    onToast('Gemini API key removed from device storage.');
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      storeGeminiApiKey(apiKey, settings.persistKeyOptIn);
      saveGeminiSettings(settings);
      onKeyChanged();
      const res = await testGeminiConnection(apiKey, settings.model);
      setUsage(loadGeminiUsage());
      setTestResult({
        ok: true,
        text: `Connected via ${res.modelUsed} (${res.discoveredCount} models available). Reply: "${res.reply}"`,
      });
      onToast('Gemini API connection verified.');
    } catch (err) {
      const msg = err instanceof GeminiApiError ? err.message : String(err);
      setTestResult({ ok: false, text: msg });
      setUsage(loadGeminiUsage());
    } finally {
      setTesting(false);
    }
  };

  const handleDiscover = async () => {
    setDiscovering(true);
    try {
      const models = await discoverGeminiModels(apiKey);
      setDiscovered(models);
      onToast(`Discovered ${models.length} Gemini model(s) on your Google AI Studio key.`);
    } catch (err) {
      onToast(err instanceof GeminiApiError ? err.message : 'Model discovery failed.');
    } finally {
      setDiscovering(false);
    }
  };

  const updateSetting = <K extends keyof GeminiSettings>(key: K, value: GeminiSettings[K]) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveGeminiSettings(next);
    if (key === 'persistKeyOptIn' && apiKey.trim()) {
      storeGeminiApiKey(apiKey, Boolean(value));
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Gemini AI Settings (BYOK)</h1>
          <p className="page-subtitle">
            Bring Your Own free-tier Google AI Studio API key for integrated chat & post-crawl analysis — zero billing required
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <a
            className="btn"
            href={AI_STUDIO_KEY_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={15} /> Create Free AI Studio Key
          </a>
          <button type="button" className="btn btn-primary" onClick={onOpenChat}>
            <Sparkles size={15} /> Open Gemini Chat
          </button>
        </div>
      </div>

      {/* Security & Privacy Notice */}
      <div className="banner banner-info">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13 }}>
            <strong>Zero-Server Security Model:</strong> Your key is sent exclusively to Google&apos;s official endpoint (<code>generativelanguage.googleapis.com</code>) via the <code>x-goog-api-key</code> HTTP header. It is <strong>never</strong> committed to GitHub, cached by the Service Worker, placed in shared URLs, or exported in workspace backups. Note that browser-side keys do not have the same isolation as server-side secrets; prefer <strong>session-only storage</strong> (default) or the native Tender LK Android app. Google AI Pro is separate from Google AI Studio Developer API quotas.
          </div>
        </div>
      </div>

      {/* API Key Card */}
      <section className="surface surface-padded" style={{ marginBottom: 18 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 17, fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={17} /> Google AI Studio API Key
        </h2>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
            <input
              type={showKey ? 'text' : 'password'}
              className="field-input"
              style={{ width: '100%', paddingRight: 40, fontFamily: 'var(--font-mono)' }}
              placeholder="Paste your Google AI Studio API key (AIza...)"
              autoComplete="off"
              spellCheck={false}
              aria-label="Google AI Studio API key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm"
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              style={{ position: 'absolute', right: 4, top: 3 }}
              onClick={() => setShowKey((s) => !s)}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <button type="button" className="btn btn-primary" disabled={!hasKey} onClick={handleSaveKey}>
            Save Key
          </button>
          <button type="button" className="btn" disabled={!hasKey || testing} onClick={handleTest}>
            <RefreshCw size={14} /> {testing ? 'Testing…' : 'Test Connection'}
          </button>
          {hasKey && (
            <button type="button" className="btn btn-danger" onClick={handleRemoveKey}>
              <Trash2 size={14} /> Remove Key
            </button>
          )}
        </div>

        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13, cursor: 'pointer', marginBottom: 10 }}>
          <input
            type="checkbox"
            checked={settings.persistKeyOptIn}
            onChange={(e) => updateSetting('persistKeyOptIn', e.target.checked)}
            style={{ marginTop: 3 }}
          />
          <span>
            <strong>Remember key across browser restarts (optional opt-in):</strong> Leave unchecked on shared computers so the key stays in <code>sessionStorage</code> and is cleared automatically when the tab closes.
          </span>
        </label>

        {testResult && (
          <div className={`banner ${testResult.ok ? 'banner-ok' : 'banner-warn'}`} style={{ marginTop: 10, marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {testResult.ok ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}
              <span>{testResult.text}</span>
            </div>
          </div>
        )}
      </section>

      {/* Model Selection & Free-Tier Recommendations */}
      <section className="surface surface-padded" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontFamily: 'var(--font-display)' }}>
            Model Selection & Free-Tier Recommendations
          </h2>
          <button type="button" className="btn btn-sm" disabled={!hasKey || discovering} onClick={handleDiscover}>
            <RefreshCw size={14} /> {discovering ? 'Discovering…' : 'Discover Live Models'}
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10, marginBottom: 14 }}>
          {RECOMMENDED_FREE_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => updateSetting('model', m.id)}
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                borderRadius: 'var(--radius-sm)',
                border: `1px solid ${settings.model === m.id ? 'var(--brand)' : 'var(--border-hairline)'}`,
                background: settings.model === m.id ? 'var(--brand-soft)' : 'var(--bg-canvas)',
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>{m.label}</div>
              <div style={{ fontSize: 11.5, color: 'var(--brand-text)', marginTop: 3 }}>{m.tierNote}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{m.recommendedFor}</div>
            </button>
          ))}
        </div>

        {discovered.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <label className="field-label" htmlFor="discovered-model-select">
              Live Models Discovered on Your Key ({discovered.length})
            </label>
            <select
              id="discovered-model-select"
              className="field-select"
              style={{ width: '100%' }}
              value={settings.model}
              onChange={(e) => updateSetting('model', e.target.value)}
            >
              {discovered.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.displayName} ({d.id})
                </option>
              ))}
            </select>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
          <div>
            <label className="field-label" htmlFor="max-output-tokens">
              Max Output Tokens per Reply
            </label>
            <input
              id="max-output-tokens"
              type="number"
              min={256}
              max={4096}
              step={128}
              className="field-input"
              style={{ width: '100%' }}
              value={settings.maxOutputTokens}
              onChange={(e) => updateSetting('maxOutputTokens', Number(e.target.value) || 1200)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="daily-req-budget">
              Local Daily Request Cap (Quota Guard)
            </label>
            <input
              id="daily-req-budget"
              type="number"
              min={5}
              max={500}
              className="field-input"
              style={{ width: '100%' }}
              value={settings.dailyRequestBudget}
              onChange={(e) => updateSetting('dailyRequestBudget', Number(e.target.value) || 60)}
            />
          </div>
        </div>
      </section>

      {/* Local Usage, AI Cache & Privacy Consent */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 10px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
            Today&apos;s Local API Usage ({usage.dateUtc})
          </h2>
          <div className="fact-grid" style={{ marginBottom: 14 }}>
            <div className="fact-box">
              <div className="fact-box-label">Requests Used</div>
              <div className="fact-box-value">
                {usage.requestsToday} / {settings.dailyRequestBudget}
              </div>
            </div>
            <div className="fact-box">
              <div className="fact-box-label">Est. Tokens</div>
              <div className="fact-box-value">
                {(usage.estimatedInputTokens + usage.estimatedOutputTokens).toLocaleString()}
              </div>
            </div>
            <div className="fact-box">
              <div className="fact-box-label">Rate Limit Hits</div>
              <div className="fact-box-value">{usage.rateLimitHits}</div>
            </div>
            <div className="fact-box">
              <div className="fact-box-label">Cached Briefs</div>
              <div className="fact-box-value">{cacheCount}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            disabled={cacheCount === 0}
            onClick={async () => {
              await clearAiCache();
              setCacheCount(0);
              onToast('Cleared local IndexedDB AI brief cache.');
            }}
          >
            <Trash2 size={13} /> Clear AI Cache ({cacheCount})
          </button>
        </section>

        <section className="surface surface-padded">
          <h2 style={{ margin: '0 0 10px', fontSize: 16, fontFamily: 'var(--font-display)' }}>
            Data Handling &amp; Privacy Consent (All Off by Default)
          </h2>
          <div className="banner banner-warn" style={{ fontSize: 12, marginBottom: 12, padding: '8px 10px' }}>
            <strong>March 23, 2026 Free Tier Data-Use Notice:</strong> {GEMINI_FREE_TIER_DATA_NOTICE}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.includeProfileConsent}
                onChange={(e) => updateSetting('includeProfileConsent', e.target.checked)}
              />
              Allow sending active Business Profile
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.includePrivateNotesConsent}
                onChange={(e) => updateSetting('includePrivateNotesConsent', e.target.checked)}
              />
              Allow sending private tender notes
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.includeBidEconomicsConsent}
                onChange={(e) => updateSetting('includeBidEconomicsConsent', e.target.checked)}
              />
              Allow sending Bid Profitability scenarios (confidential pricing)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={settings.includeLogisticsConsent}
                onChange={(e) => updateSetting('includeLogisticsConsent', e.target.checked)}
              />
              Allow sending private warehouses &amp; Logistics Profile
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}
