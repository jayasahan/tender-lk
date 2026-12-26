import { useEffect, useRef, useState } from 'react';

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
 * Tracks latest rendered value via ref to prevent stale-closure jumps when
 * targets update mid-animation, and immediately snaps when reduced motion is enabled.
 */
export function useAnimatedNumber(target: number, disabled = false): number {
  const [value, setValue] = useState(target);
  const latestValueRef = useRef(target);

  useEffect(() => {
    const prefersReduced =
      disabled ||
      (typeof document !== 'undefined' &&
        (document.documentElement.dataset.reducedMotion === 'true' ||
          document.documentElement.getAttribute('data-reduced-motion') === 'true')) ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (prefersReduced || typeof requestAnimationFrame !== 'function') {
      latestValueRef.current = target;
      setValue(target);
      return;
    }

    const startVal = latestValueRef.current;
    const diff = target - startVal;
    if (diff === 0) {
      setValue(target);
      return;
    }

    const duration = 280;
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let rafId = 0;

    const step = (now: number) => {
      const elapsed = Math.max(0, now - startTime);
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t >= 1 ? target : Math.round(startVal + diff * eased);
      latestValueRef.current = next;
      setValue(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
    };
  }, [target, disabled]);

  return value;
}
