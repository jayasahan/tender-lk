import { Check, Eye, Monitor, Moon, Palette, RotateCcw, ShieldCheck, Sparkles, Sun, Type } from 'lucide-react';
import {
  ACCENT_PRESETS,
  APPEARANCE_STORAGE_KEY,
  DESIGN_SYSTEMS,
  resolveColorMode,
  type AccentPresetId,
  type AppearanceSettings,
  type ColorMode,
  type DensityMode,
  type DesignSystemId,
  type FontSizeScale,
  type GlassIntensity,
} from '../lib/themeEngine';

interface AppearanceSettingsPageProps {
  appearance: AppearanceSettings;
  onUpdateAppearance: (patch: Partial<AppearanceSettings>) => void;
  onResetAppearance: () => void;
  onNavigate: (hash: string) => void;
}

export function AppearanceSettingsPage({
  appearance,
  onUpdateAppearance,
  onResetAppearance,
  onNavigate,
}: AppearanceSettingsPageProps) {
  const resolvedMode = resolveColorMode(appearance.colorMode);
  const activeMeta = DESIGN_SYSTEMS.find((d) => d.id === appearance.designSystem) ?? DESIGN_SYSTEMS[0];

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">01 // Design System &amp; Accessibility</div>
          <h1 className="page-title">Appearance &amp; Themes</h1>
          <p className="page-subtitle">
            Apple Liquid Glass Light (Enhanced) is the default. Switch between six distinct design systems with live
            preview, Glass Intensity controls, density options, and WCAG 2.2 AA accessibility preferences.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn"
            onClick={() => onNavigate('#/settings')}
          >
            Back to Settings
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onResetAppearance}
            data-testid="reset-appearance-btn"
          >
            <RotateCcw size={14} /> Reset Appearance
          </button>
        </div>
      </div>

      {/* Section 01: Six Selectable Design Systems */}
      <div className="section-heading">
        <h2>
          <span className="section-index">01</span> Select Design System ({activeMeta.name})
        </h2>
        <span className="badge badge-brand">Live Preview Active</span>
      </div>

      <div className="theme-gallery-grid" role="radiogroup" aria-label="Design system themes">
        {DESIGN_SYSTEMS.map((theme) => {
          const isSelected = appearance.designSystem === theme.id;
          const isDark = resolvedMode === 'dark';
          const bg = isDark ? theme.preview.darkBg : theme.preview.lightBg;
          const surface = isDark ? theme.preview.darkSurface : theme.preview.lightSurface;
          const accent = isDark ? theme.preview.darkAccent : theme.preview.lightAccent;
          const ink = isDark ? '#F2F2F2' : theme.preview.lightText;
          const border = isDark ? 'rgba(255,255,255,0.22)' : theme.preview.lightBorder;

          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`theme-card ${isSelected ? 'active' : ''}`}
              data-testid={`theme-card-${theme.id}`}
              onClick={() =>
                onUpdateAppearance({
                  designSystem: theme.id as DesignSystemId,
                  explicitThemeChoice: true,
                })
              }
            >
              {/* Miniature Visual Preview */}
              <div
                className="theme-mini-canvas"
                aria-hidden="true"
                style={{
                  background: bg,
                  border: `${theme.preview.borderWidth} solid ${border}`,
                  borderRadius: theme.preview.radius,
                }}
              >
                {/* Mini sidebar */}
                <div
                  style={{
                    background: surface,
                    border: `1px solid ${border}`,
                    borderRadius: theme.preview.radius === '0px' ? '0px' : '6px',
                    padding: 5,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ height: 7, width: '75%', background: accent, borderRadius: theme.preview.radius }} />
                  <div style={{ height: 4, width: '90%', background: ink, opacity: 0.25 }} />
                  <div style={{ height: 4, width: '70%', background: ink, opacity: 0.2 }} />
                  <div style={{ height: 4, width: '80%', background: ink, opacity: 0.15 }} />
                </div>

                {/* Mini content stage */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: theme.preview.headlineFont,
                      fontWeight: 800,
                      fontSize: 12,
                      color: ink,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      letterSpacing: theme.id === 'swiss-brutalism' ? '-0.03em' : '0',
                      textTransform: theme.id === 'swiss-brutalism' ? 'uppercase' : 'none',
                    }}
                  >
                    Tender LK · 222
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, flex: 1 }}>
                    <div
                      style={{
                        background: surface,
                        border: `${theme.preview.borderWidth} solid ${border}`,
                        borderRadius: theme.preview.radius === '0px' ? '0px' : '6px',
                        padding: 5,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div style={{ height: 4, width: '55%', background: ink, opacity: 0.35 }} />
                      <div style={{ height: 10, width: '70%', background: accent, borderRadius: theme.preview.radius }} />
                    </div>
                    <div
                      style={{
                        background: surface,
                        border: `${theme.preview.borderWidth} solid ${border}`,
                        borderRadius: theme.preview.radius === '0px' ? '0px' : '6px',
                        padding: 5,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div style={{ height: 4, width: '65%', background: ink, opacity: 0.35 }} />
                      <div style={{ height: 6, width: '90%', background: ink, opacity: 0.2 }} />
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--brand-text)', fontWeight: 700 }}>
                    THEME {theme.code}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 700, fontFamily: 'var(--font-display)' }}>
                    {theme.name}
                  </div>
                </div>
                {isSelected && (
                  <span className="badge badge-brand">
                    <Check size={12} /> Active
                  </span>
                )}
              </div>

              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                {theme.tagline}
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-tertiary)', lineHeight: 1.45 }}>
                {theme.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Section 02: Color Mode, Glass Intensity, Density & Typography */}
      <div className="two-col-grid" style={{ marginTop: 22 }}>
        <div className="surface surface-padded">
          <div className="section-heading" style={{ marginTop: 0 }}>
            <h2>
              <span className="section-index">02</span> Mode, Glass Intensity &amp; Density
            </h2>
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sun size={14} /> Color Appearance
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Currently rendering <strong>{resolvedMode}</strong> mode
              </div>
            </div>
            <div className="segmented-control" role="group" aria-label="Color appearance">
              {(
                [
                  { id: 'system', label: 'System', icon: Monitor },
                  { id: 'light', label: 'Light', icon: Sun },
                  { id: 'dark', label: 'Dark', icon: Moon },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`segmented-btn ${appearance.colorMode === id ? 'active' : ''}`}
                  data-testid={`color-mode-${id}`}
                  onClick={() => onUpdateAppearance({ colorMode: id as ColorMode })}
                >
                  <Icon size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} /> Glass Intensity
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Controls Liquid Glass blur, translucency, specular highlights &amp; depth
              </div>
            </div>
            <div className="segmented-control" role="group" aria-label="Glass intensity">
              {(
                [
                  { id: 'subtle', label: 'Subtle' },
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'enhanced', label: 'Enhanced' },
                ] as { id: GlassIntensity; label: string }[]
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`segmented-btn ${appearance.glassIntensity === g.id ? 'active' : ''}`}
                  data-testid={`glass-intensity-${g.id}`}
                  disabled={appearance.reducedTransparency}
                  onClick={() => onUpdateAppearance({ glassIntensity: g.id })}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Layout Density</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Compact tightens cards, padding, and table rows for rapid scanning
              </div>
            </div>
            <div className="segmented-control" role="group" aria-label="Layout density">
              {(['comfortable', 'compact'] as DensityMode[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`segmented-btn ${appearance.density === d ? 'active' : ''}`}
                  data-testid={`density-${d}`}
                  onClick={() => onUpdateAppearance({ density: d })}
                >
                  {d === 'comfortable' ? 'Comfortable' : 'Compact'}
                </button>
              ))}
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Type size={14} /> Base Font Size
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Scales reading size across dashboards, tables, and tender notices
              </div>
            </div>
            <div className="segmented-control" role="group" aria-label="Font size">
              {(
                [
                  { id: 'sm', label: 'Small' },
                  { id: 'md', label: 'Default' },
                  { id: 'lg', label: 'Large' },
                ] as { id: FontSizeScale; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`segmented-btn ${appearance.fontSize === f.id ? 'active' : ''}`}
                  data-testid={`font-size-${f.id}`}
                  onClick={() => onUpdateAppearance({ fontSize: f.id })}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Accent Customization & Accessibility */}
        <div className="surface surface-padded">
          <div className="section-heading" style={{ marginTop: 0 }}>
            <h2>
              <span className="section-index">03</span> Accent Palette & Accessibility
            </h2>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Palette size={14} /> Accent Color Seed
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
              Overrides the primary accent and generates accessible Material 3 tonal containers automatically.
            </div>
            <div className="accent-swatch-row" role="radiogroup" aria-label="Accent color presets">
              {ACCENT_PRESETS.map((preset) => {
                const active = appearance.accentPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`accent-swatch-btn ${active ? 'active' : ''}`}
                    data-testid={`accent-${preset.id}`}
                    onClick={() => onUpdateAppearance({ accentPreset: preset.id as AccentPresetId })}
                  >
                    <span
                      className="accent-dot"
                      style={{
                        background:
                          preset.id === 'default'
                            ? 'conic-gradient(#D62323, #007AFF, #0A6847, #7C1D26, #D62323)'
                            : preset.swatch,
                      }}
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Reduced Motion</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Disables transitions and hover movement (also honors OS setting)
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Reduced Motion"
              data-testid="toggle-reduced-motion"
              checked={appearance.reducedMotion}
              onChange={(e) => onUpdateAppearance({ reducedMotion: e.target.checked })}
              style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
            />
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} /> Reduced Transparency
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Replaces Liquid Glass & Fluent Mica blur with solid high-readability chrome
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="Reduced Transparency"
              data-testid="toggle-reduced-transparency"
              checked={appearance.reducedTransparency}
              onChange={(e) => onUpdateAppearance({ reducedTransparency: e.target.checked })}
              style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
            />
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Eye size={14} /> High Contrast Mode
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Enforces pure black/white surfaces and 2px borders for maximum legibility
              </div>
            </div>
            <input
              type="checkbox"
              aria-label="High Contrast Mode"
              data-testid="toggle-high-contrast"
              checked={appearance.highContrast}
              onChange={(e) => onUpdateAppearance({ highContrast: e.target.checked })}
              style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
            />
          </div>
        </div>
      </div>

      {/* Section 04: Motion & AI Interaction Effects */}
      <div className="surface surface-padded" style={{ marginTop: 18 }}>
        <div className="section-heading" style={{ marginTop: 0 }}>
          <h2>
            <span className="section-index">04</span> Motion &amp; AI Interaction Effects
          </h2>
          <span className="badge">GPU-Composited · WCAG Safe</span>
        </div>

        <div className="toggle-row">
          <div>
            <div style={{ fontWeight: 600, fontSize: 13.5 }}>Animated launch screen</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Plays the 1.2s Folded T paper-fold launch sequence once per cold session (skipped on deep links &amp; reduced motion)
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Animated launch screen"
            data-testid="toggle-animated-splash"
            checked={appearance.animatedSplash !== false}
            onChange={(e) => onUpdateAppearance({ animatedSplash: e.target.checked })}
            style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
          />
        </div>

        <div className="toggle-row">
          <div>
            <div style={{ fontWeight: 600, fontSize: 13.5 }}>Interface animations</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Enables subtle page-settle transitions, popovers, and smooth panel disclosures
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="Interface animations"
            data-testid="toggle-interface-animations"
            checked={appearance.interfaceAnimations !== false}
            onChange={(e) => onUpdateAppearance({ interfaceAnimations: e.target.checked })}
            style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
          />
        </div>

        <div className="toggle-row">
          <div>
            <div style={{ fontWeight: 600, fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} /> AI interaction effects
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Adds a subtle 4-color Gemini ambient glow and processing edge on AI action buttons (auto-disabled under Reduced Motion, Reduced Transparency, or High Contrast)
            </div>
          </div>
          <input
            type="checkbox"
            aria-label="AI interaction effects"
            data-testid="toggle-ai-effects"
            checked={appearance.aiEffectsEnabled !== false}
            onChange={(e) => onUpdateAppearance({ aiEffectsEnabled: e.target.checked })}
            style={{ width: 20, height: 20, accentColor: 'var(--brand)' }}
          />
        </div>
      </div>

      {/* Disclosure & Local Storage Guarantee */}
      <div className="banner banner-info" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <ShieldCheck size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Zero-FOUC Local Persistence & Web-Compatibility Disclosure:</strong> Appearance preferences are
            saved locally in <code>{APPEARANCE_STORAGE_KEY}</code> and applied synchronously before the first visible
            paint on both the GitHub Pages PWA and Android APK. Theme settings never contain API keys, GitHub tokens,
            or private workspace notes. Apple Liquid Glass and Microsoft Fluent 2 are standards-compliant CSS
            interpretations — not native OS compositors.
          </div>
        </div>
      </div>
    </div>
  );
}
