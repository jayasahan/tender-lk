import { useEffect, useState } from 'react';

interface DocumentWithViewTransition {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
}

/**
 * Progressive enhancement wrapper around the browser View Transitions API.
 * Never delays navigation when unsupported or when reduced-motion is active.
 */
export function runViewTransition(update: () => void, reducedMotion = false): void {
  if (typeof document === 'undefined' || reducedMotion) {
    update();
    return;
  }
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as unknown as DocumentWithViewTransition;

  if (!prefersReduced && typeof doc.startViewTransition === 'function') {
    try {
      doc.startViewTransition(() => {
        update();
      });
      return;
    } catch {
      // Fallback cleanly
    }
  }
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

    const duration = 320;
    const startTime = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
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
