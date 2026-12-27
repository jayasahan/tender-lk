/* Tender LK v1.3 Pre-Paint Theme Initializer (zero FOUC, strict CSP script-src 'self') */
(function () {
  try {
    var root = document.documentElement;
    var raw = localStorage.getItem('tender-lk-appearance-v1');
    var parsed = raw ? JSON.parse(raw) : null;
    var valid = [
      'apple-liquid-glass',
      'swiss-brutalism',
      'material-3-expressive',
      'minimal-linear',
      'fluent-2',
      'editorial-newspaper',
    ];

    var ds = 'apple-liquid-glass';
    var mode = 'light';
    var glass = 'enhanced';

    if (parsed && typeof parsed === 'object') {
      var schemaVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;
      var candidateDs = valid.indexOf(parsed.designSystem) !== -1 ? parsed.designSystem : 'apple-liquid-glass';
      var isUnmodifiedV12 =
        schemaVersion < 2 && parsed.explicitThemeChoice !== true && candidateDs === 'swiss-brutalism';

      ds = isUnmodifiedV12 ? 'apple-liquid-glass' : candidateDs;
      mode = isUnmodifiedV12
        ? parsed.colorMode === 'dark'
          ? 'dark'
          : 'light'
        : parsed.colorMode === 'light' || parsed.colorMode === 'dark' || parsed.colorMode === 'system'
          ? parsed.colorMode
          : 'light';

      if (parsed.glassIntensity === 'subtle' || parsed.glassIntensity === 'balanced' || parsed.glassIntensity === 'enhanced') {
        glass = parsed.glassIntensity;
      }
    } else {
      var legacyRaw = localStorage.getItem('tender-lk-prefs');
      if (legacyRaw) {
        var legacy = JSON.parse(legacyRaw);
        if (legacy && (legacy.theme === 'light' || legacy.theme === 'dark')) {
          mode = legacy.theme;
        }
      }
    }

    var resolved = mode;
    if (mode === 'system') {
      resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    root.setAttribute('data-design-system', ds);
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-glass-intensity', glass);
    root.setAttribute('data-density', parsed && parsed.density === 'compact' ? 'compact' : 'comfortable');
    root.setAttribute(
      'data-font-size',
      parsed && (parsed.fontSize === 'sm' || parsed.fontSize === 'lg') ? parsed.fontSize : 'md',
    );
    root.setAttribute('data-reduced-motion', String(Boolean(parsed && parsed.reducedMotion)));
    root.setAttribute('data-reduced-transparency', String(Boolean(parsed && parsed.reducedTransparency)));
    root.setAttribute('data-high-contrast', String(Boolean(parsed && parsed.highContrast)));
    root.setAttribute(
      'data-interface-animations',
      String(!(parsed && parsed.interfaceAnimations === false)),
    );
    root.setAttribute(
      'data-ai-effects',
      String(!(parsed && parsed.aiEffectsEnabled === false)),
    );
  } catch (_e) {
    document.documentElement.setAttribute('data-design-system', 'apple-liquid-glass');
    document.documentElement.setAttribute('data-theme', 'light');
    document.documentElement.setAttribute('data-glass-intensity', 'enhanced');
    document.documentElement.setAttribute('data-interface-animations', 'true');
    document.documentElement.setAttribute('data-ai-effects', 'true');
  }
})();
