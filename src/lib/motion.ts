import { useEffect, useState } from 'react';

/**
 * Navigation transition helper.
 *
 * Intentionally avoids `document.startViewTransition()` on the full root
 * document during hash navigation because React updates asynchronously on
 * `hashchange` and root snapshots tear down `backdrop-filter` glass layers,
 * causing visible flickering on every click. Instead, updates run
 * synchronously in a single frame and rely on GPU-composited container motion.
 */
export function runViewTransition(update: () => void, _reducedMotion = false): void {
  void _reducedMotion;
  update();
}

/**
 * Subtle GPU-friendly integer count-up for KPI numerals.
 * Immediately returns target value when reducedMotion is enabled.
 */
export function useAnimatedNumber(target: number, disabled = false): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    const prefersReduced =
      disabled ||
      (typeof document !== 'undefined' &&
        document.documentElement.getAttribute('data-reduced-motion') === 'true') ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (prefersReduced || typeof requestAnimationFrame !== 'function') {
      setValue(target);
      return;
    }

    const startVal = value;
    const diff = target - startVal;
    if (diff === 0) return;

    const duration = 260;
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(startVal + diff * eased));
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, disabled]);

  return value;
}
