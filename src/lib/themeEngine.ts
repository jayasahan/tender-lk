export type DesignSystemId =
  | 'apple-liquid-glass'
  | 'swiss-brutalism'
  | 'material-3-expressive'
  | 'minimal-linear'
  | 'fluent-2'
  | 'editorial-newspaper';

export type ColorMode = 'system' | 'light' | 'dark';
export type DensityMode = 'comfortable' | 'compact';
export type FontSizeScale = 'sm' | 'md' | 'lg';
export type GlassIntensity = 'subtle' | 'balanced' | 'enhanced';
export type AccentPresetId =
  | 'default'
  | 'swiss-red'
  | 'emerald'
  | 'cobalt'
  | 'burgundy'
  | 'amber'
  | 'slate';

export interface AppearanceSettings {
  schemaVersion: number;
  designSystem: DesignSystemId;
  colorMode: ColorMode;
  density: DensityMode;
  fontSize: FontSizeScale;
  glassIntensity: GlassIntensity;
  accentPreset: AccentPresetId;
  reducedMotion: boolean;
  reducedTransparency: boolean;
  highContrast: boolean;
  /** Tracks whether the user intentionally chose a specific design system */
  explicitThemeChoice?: boolean;
  /** Play the Folded T animated launch splash once per cold session */
  animatedSplash?: boolean;
  /** Enable subtle interface transitions and motion */
  interfaceAnimations?: boolean;
  /** Enable subtle 4-color Gemini AI interaction glow effects */
  aiEffectsEnabled?: boolean;
}

export interface DesignSystemMeta {
  id: DesignSystemId;
  code: string;
  name: string;
  tagline: string;
  description: string;
  supportsCustomAccent: boolean;
  supportsGlassIntensity?: boolean;
  preview: {
    lightBg: string;
    lightSurface: string;
    lightText: string;
    lightBorder: string;
    lightAccent: string;
    darkBg: string;
    darkSurface: string;
    darkAccent: string;
    radius: string;
    borderWidth: string;
    headlineFont: string;
  };
}

export const APPEARANCE_STORAGE_KEY = 'tender-lk-appearance-v1';
export const CURRENT_APPEARANCE_SCHEMA_VERSION = 2;

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  schemaVersion: CURRENT_APPEARANCE_SCHEMA_VERSION,
  designSystem: 'apple-liquid-glass',
  colorMode: 'light',
  density: 'comfortable',
  fontSize: 'md',
  glassIntensity: 'enhanced',
  accentPreset: 'default',
  reducedMotion: false,
  reducedTransparency: false,
  highContrast: false,
  explicitThemeChoice: false,
  animatedSplash: true,
  interfaceAnimations: true,
  aiEffectsEnabled: true,
};

export const DESIGN_SYSTEMS: DesignSystemMeta[] = [
  {
    id: 'apple-liquid-glass',
    code: '01',
    name: 'Apple Liquid Glass',
    tagline: 'Default · Pearl Frosted Glass & Optical Depth',
    description:
      'Web-compatible interpretation of Apple Liquid Glass: pearl-white frosted layers, soft sky-blue ambient lighting, delicate specular inner borders, floating chrome, and configurable Glass Intensity.',
    supportsCustomAccent: true,
    supportsGlassIntensity: true,
    preview: {
      lightBg: 'linear-gradient(145deg, #EEF4FC 0%, #F6F8FB 52%, #E8F0FA 100%)',
      lightSurface: 'rgba(255, 255, 255, 0.78)',
      lightText: '#14181F',
      lightBorder: 'rgba(255, 255, 255, 0.85)',
      lightAccent: '#0071E3',
      darkBg: 'linear-gradient(145deg, #090E17 0%, #0E1522 100%)',
      darkSurface: 'rgba(30, 38, 52, 0.76)',
      darkAccent: '#409CFF',
      radius: '18px',
      borderWidth: '1px',
      headlineFont: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', sans-serif",
    },
  },
  {
    id: 'swiss-brutalism',
    code: '02',
    name: 'Swiss Brutalism',
    tagline: 'International Typographic Terminal',
    description:
      'Modular grid discipline, sharp rectangular rules, high-contrast archival paper & press ink, large tabular statistics, and restrained Swiss red accents.',
    supportsCustomAccent: true,
    preview: {
      lightBg: '#F4F3EE',
      lightSurface: '#FFFFFF',
      lightText: '#111111',
      lightBorder: '#111111',
      lightAccent: '#D62323',
      darkBg: '#0E0E0D',
      darkSurface: '#161614',
      darkAccent: '#FF453A',
      radius: '0px',
      borderWidth: '2px',
      headlineFont: "'Helvetica Neue', Arial, sans-serif",
    },
  },
  {
    id: 'material-3-expressive',
    code: '03',
    name: 'Material 3 Expressive',
    tagline: 'Tonal Surface Hierarchy · Dynamic Color',
    description:
      'Google Material 3 semantic color roles, layered tonal containers, expressive pill controls, filter chips, and dynamic tonal palettes generated from your selected accent seed.',
    supportsCustomAccent: true,
    preview: {
      lightBg: '#F7FAF7',
      lightSurface: '#EEF4EF',
      lightText: '#191D1A',
      lightBorder: '#C1C9C1',
      lightAccent: '#0E6B50',
      darkBg: '#101412',
      darkSurface: '#1B211E',
      darkAccent: '#6ADBB5',
      radius: '22px',
      borderWidth: '1px',
      headlineFont: "'Inter', 'Roboto', sans-serif",
    },
  },
  {
    id: 'minimal-linear',
    code: '04',
    name: 'Minimal / Linear',
    tagline: 'High-Density Keyboard Workspace',
    description:
      'Restrained neutral surfaces, hairline 1px borders, compact desktop tables, muted secondary chrome, and fast keyboard-driven scanning.',
    supportsCustomAccent: true,
    preview: {
      lightBg: '#FAFAFB',
      lightSurface: '#FFFFFF',
      lightText: '#111318',
      lightBorder: '#E5E7EB',
      lightAccent: '#4F46E5',
      darkBg: '#0A0B0E',
      darkSurface: '#111318',
      darkAccent: '#818CF8',
      radius: '6px',
      borderWidth: '1px',
      headlineFont: "'Inter', sans-serif",
    },
  },
  {
    id: 'fluent-2',
    code: '05',
    name: 'Microsoft Fluent 2',
    tagline: 'Mica-Inspired Layers · Command Focus',
    description:
      'Web-compatible Fluent 2 elevation hierarchy, Mica-tinted canvas, left-indicator navigation rail, crisp 4px/8px corners, and clear accessible interaction states.',
    supportsCustomAccent: true,
    preview: {
      lightBg: '#F3F3F3',
      lightSurface: '#FFFFFF',
      lightText: '#242424',
      lightBorder: '#E0E0E0',
      lightAccent: '#0F6CBD',
      darkBg: '#202020',
      darkSurface: '#292929',
      darkAccent: '#479EF5',
      radius: '8px',
      borderWidth: '1px',
      headlineFont: "'Segoe UI Variable', 'Segoe UI', 'Inter', sans-serif",
    },
  },
  {
    id: 'editorial-newspaper',
    code: '06',
    name: 'Editorial Newspaper',
    tagline: 'Financial Broadsheet · Serif Briefings',
    description:
      'Financial-newspaper procurement terminal pairing classic editorial serif headlines with crisp sans-serif controls, thin column rules, warm off-white newsprint, and restrained burgundy accents.',
    supportsCustomAccent: true,
    preview: {
      lightBg: '#FAF7F2',
      lightSurface: '#FFFDF9',
      lightText: '#1B1917',
      lightBorder: '#D6CEC2',
      lightAccent: '#7C1D26',
      darkBg: '#141210',
      darkSurface: '#1D1A17',
      darkAccent: '#E07A84',
      radius: '2px',
      borderWidth: '1px',
      headlineFont: "Georgia, 'Newsreader', 'Times New Roman', serif",
    },
  },
];

export interface AccentPreset {
  id: AccentPresetId;
  label: string;
  swatch: string;
  lightHex: string;
  lightHover: string;
  darkHex: string;
  darkHover: string;
  lightSoft: string;
  darkSoft: string;
  lightContainer: string;
  lightOnContainer: string;
  darkContainer: string;
  darkOnContainer: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'default',
    label: 'Theme Default',
    swatch: '#0071E3',
    lightHex: '',
    lightHover: '',
    darkHex: '',
    darkHover: '',
    lightSoft: '',
    darkSoft: '',
    lightContainer: '',
    lightOnContainer: '',
    darkContainer: '',
    darkOnContainer: '',
  },
  {
    id: 'swiss-red',
    label: 'Swiss Red',
    swatch: '#D62323',
    lightHex: '#D62323',
    lightHover: '#B41B1B',
    darkHex: '#FF453A',
    darkHover: '#FF6961',
    lightSoft: 'rgba(214, 35, 35, 0.11)',
    darkSoft: 'rgba(255, 69, 58, 0.18)',
    lightContainer: '#FFDAD6',
    lightOnContainer: '#410002',
    darkContainer: '#93000A',
    darkOnContainer: '#FFDAD6',
  },
  {
    id: 'emerald',
    label: 'Deep Emerald',
    swatch: '#0A6847',
    lightHex: '#0A6847',
    lightHover: '#075238',
    darkHex: '#10B981',
    darkHover: '#34D399',
    lightSoft: 'rgba(10, 104, 71, 0.11)',
    darkSoft: 'rgba(16, 185, 129, 0.18)',
    lightContainer: '#C5F3DF',
    lightOnContainer: '#002116',
    darkContainer: '#005138',
    darkOnContainer: '#C5F3DF',
  },
  {
    id: 'cobalt',
    label: 'Cobalt Blue',
    swatch: '#0F6CBD',
    lightHex: '#0F6CBD',
    lightHover: '#0B5596',
    darkHex: '#479EF5',
    darkHover: '#6AB3FA',
    lightSoft: 'rgba(15, 108, 189, 0.11)',
    darkSoft: 'rgba(71, 158, 245, 0.18)',
    lightContainer: '#D4E6FF',
    lightOnContainer: '#001C3A',
    darkContainer: '#004880',
    darkOnContainer: '#D4E6FF',
  },
  {
    id: 'burgundy',
    label: 'Editorial Burgundy',
    swatch: '#7C1D26',
    lightHex: '#7C1D26',
    lightHover: '#5F141B',
    darkHex: '#E07A84',
    darkHover: '#EB98A0',
    lightSoft: 'rgba(124, 29, 38, 0.11)',
    darkSoft: 'rgba(224, 122, 132, 0.18)',
    lightContainer: '#FFD9DC',
    lightOnContainer: '#3B070D',
    darkContainer: '#69131C',
    darkOnContainer: '#FFD9DC',
  },
  {
    id: 'amber',
    label: 'Ochre Amber',
    swatch: '#B45309',
    lightHex: '#B45309',
    lightHover: '#92400E',
    darkHex: '#F59E0B',
    darkHover: '#FBBF24',
    lightSoft: 'rgba(180, 83, 9, 0.12)',
    darkSoft: 'rgba(245, 158, 11, 0.18)',
    lightContainer: '#FFDFB8',
    lightOnContainer: '#351900',
    darkContainer: '#7A3800',
    darkOnContainer: '#FFDFB8',
  },
  {
    id: 'slate',
    label: 'Monochrome Slate',
    swatch: '#334155',
    lightHex: '#334155',
    lightHover: '#1E293B',
    darkHex: '#94A3B8',
    darkHover: '#CBD5E1',
    lightSoft: 'rgba(51, 65, 85, 0.11)',
    darkSoft: 'rgba(148, 163, 184, 0.18)',
    lightContainer: '#E2E8F0',
    lightOnContainer: '#0F172A',
    darkContainer: '#334155',
    darkOnContainer: '#F1F5F9',
  },
];

export function resolveColorMode(mode: ColorMode): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function loadAppearanceSettings(): AppearanceSettings {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) {
      // Migrate legacy v1.1 light/dark preference cleanly onto the new Liquid Glass default
      const legacyRaw = localStorage.getItem('tender-lk-prefs');
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as { theme?: ColorMode };
        if (legacy.theme === 'light' || legacy.theme === 'dark') {
          return { ...DEFAULT_APPEARANCE, colorMode: legacy.theme };
        }
      }
      return { ...DEFAULT_APPEARANCE };
    }

    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    const priorSchemaVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;

    const validTheme = DESIGN_SYSTEMS.some((d) => d.id === parsed.designSystem)
      ? parsed.designSystem!
      : DEFAULT_APPEARANCE.designSystem;
    const validAccent = ACCENT_PRESETS.some((a) => a.id === parsed.accentPreset)
      ? parsed.accentPreset!
      : 'default';
    const validGlass: GlassIntensity =
      parsed.glassIntensity === 'subtle' ||
      parsed.glassIntensity === 'balanced' ||
      parsed.glassIntensity === 'enhanced'
        ? parsed.glassIntensity
        : 'enhanced';

    // Smart v1.2 -> v1.3 migration:
    // If an existing v1.2 install never explicitly selected a theme (still on old v1.2 default Swiss Brutalism + system),
    // upgrade smoothly to the new v1.3 default Apple Liquid Glass Light while keeping density/font/a11y intact.
    const isUnmodifiedV12Default =
      priorSchemaVersion < CURRENT_APPEARANCE_SCHEMA_VERSION &&
      parsed.explicitThemeChoice !== true &&
      validTheme === 'swiss-brutalism';

    const migratedDesignSystem: DesignSystemId = isUnmodifiedV12Default
      ? 'apple-liquid-glass'
      : validTheme;

    const migratedColorMode: ColorMode = isUnmodifiedV12Default
      ? parsed.colorMode === 'dark'
        ? 'dark'
        : 'light'
      : parsed.colorMode === 'light' || parsed.colorMode === 'dark' || parsed.colorMode === 'system'
        ? parsed.colorMode
        : DEFAULT_APPEARANCE.colorMode;

    const result: AppearanceSettings = {
      schemaVersion: CURRENT_APPEARANCE_SCHEMA_VERSION,
      designSystem: migratedDesignSystem,
      colorMode: migratedColorMode,
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      fontSize: parsed.fontSize === 'sm' || parsed.fontSize === 'lg' ? parsed.fontSize : 'md',
      glassIntensity: validGlass,
      accentPreset: validAccent,
      reducedMotion: Boolean(parsed.reducedMotion),
      reducedTransparency: Boolean(parsed.reducedTransparency),
      highContrast: Boolean(parsed.highContrast),
      explicitThemeChoice: isUnmodifiedV12Default
        ? false
        : parsed.explicitThemeChoice !== undefined
          ? Boolean(parsed.explicitThemeChoice)
          : true,
      ...(parsed.animatedSplash !== undefined
        ? { animatedSplash: Boolean(parsed.animatedSplash) }
        : {}),
      ...(parsed.interfaceAnimations !== undefined
        ? { interfaceAnimations: Boolean(parsed.interfaceAnimations) }
        : {}),
      ...(parsed.aiEffectsEnabled !== undefined
        ? { aiEffectsEnabled: Boolean(parsed.aiEffectsEnabled) }
        : {}),
    };

    if (isUnmodifiedV12Default) {
      saveAppearanceSettings(result);
    }

    return result;
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearanceSettings(settings: AppearanceSettings): void {
  try {
    localStorage.setItem(
      APPEARANCE_STORAGE_KEY,
      JSON.stringify({ ...settings, schemaVersion: CURRENT_APPEARANCE_SCHEMA_VERSION }),
    );
  } catch {
    // ignore storage errors
  }
}

export function resetAppearanceSettings(): AppearanceSettings {
  try {
    localStorage.removeItem(APPEARANCE_STORAGE_KEY);
  } catch {
    // ignore
  }
  const fresh = { ...DEFAULT_APPEARANCE };
  applyAppearanceToDocument(fresh);
  return fresh;
}

export function applyAppearanceToDocument(settings: AppearanceSettings): 'light' | 'dark' {
  const resolvedMode = resolveColorMode(settings.colorMode);
  if (typeof document === 'undefined') return resolvedMode;

  const root = document.documentElement;
  root.setAttribute('data-design-system', settings.designSystem);
  root.setAttribute('data-theme', resolvedMode);
  root.setAttribute('data-density', settings.density);
  root.setAttribute('data-font-size', settings.fontSize);
  root.setAttribute('data-glass-intensity', settings.glassIntensity || 'enhanced');
  root.setAttribute('data-reduced-motion', String(settings.reducedMotion));
  root.setAttribute('data-reduced-transparency', String(settings.reducedTransparency));
  root.setAttribute('data-high-contrast', String(settings.highContrast));
  root.setAttribute('data-interface-animations', String(settings.interfaceAnimations !== false));
  root.setAttribute('data-ai-effects', String(settings.aiEffectsEnabled !== false));

  const preset = ACCENT_PRESETS.find((a) => a.id === settings.accentPreset);
  const overrideVars = [
    '--brand',
    '--brand-hover',
    '--brand-soft',
    '--brand-text',
    '--m3-primary-container',
    '--m3-on-primary-container',
  ];

  if (preset && preset.id !== 'default') {
    const isDark = resolvedMode === 'dark';
    root.style.setProperty('--brand', isDark ? preset.darkHex : preset.lightHex);
    root.style.setProperty('--brand-hover', isDark ? preset.darkHover : preset.lightHover);
    root.style.setProperty('--brand-soft', isDark ? preset.darkSoft : preset.lightSoft);
    root.style.setProperty('--brand-text', isDark ? preset.darkHex : preset.lightHex);
    root.style.setProperty(
      '--m3-primary-container',
      isDark ? preset.darkContainer : preset.lightContainer,
    );
    root.style.setProperty(
      '--m3-on-primary-container',
      isDark ? preset.darkOnContainer : preset.lightOnContainer,
    );
  } else {
    for (const v of overrideVars) {
      root.style.removeProperty(v);
    }
  }

  return resolvedMode;
}
