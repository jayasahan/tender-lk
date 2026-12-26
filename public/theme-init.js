/* Pre-paint theme initializer — CSP-compliant external script preventing theme FOUC */
(function () {
  try {
    var root = document.documentElement;
    var raw = localStorage.getItem('tender-lk-appearance-v1');
    var cfg = raw ? JSON.parse(raw) : {};
    var ds = cfg.designSystem || 'swiss-brutalism';
    var cm = cfg.colorMode || 'system';
    var resolved = cm;
    if (cm === 'system') {
      resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    root.setAttribute('data-design-system', ds);
    root.setAttribute('data-theme', resolved);
    root.setAttribute('data-density', cfg.density || 'comfortable');
    root.setAttribute('data-font-size', cfg.fontSize || 'md');
    root.setAttribute('data-reduced-motion', String(Boolean(cfg.reducedMotion)));
    root.setAttribute('data-reduced-transparency', String(Boolean(cfg.reducedTransparency)));
    root.setAttribute('data-high-contrast', String(Boolean(cfg.highContrast)));
  } catch (e) {
    document.documentElement.setAttribute('data-design-system', 'swiss-brutalism');
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
