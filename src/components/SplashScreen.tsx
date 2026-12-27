import { useCallback, useEffect, useRef, useState } from 'react';

export const SPLASH_SESSION_KEY = 'tender-lk-splash-seen';
export const SPLASH_FAILSAFE_MS = 1450;
export const SPLASH_EXIT_START_MS = 900;
export const SPLASH_EXIT_DURATION_MS = 300;

export interface ColdSplashOptions {
  animatedSplash: boolean;
  reducedMotion: boolean;
  hash: string;
}

export interface SplashScreenProps {
  enabled: boolean;
  reducedMotion: boolean;
  ready: boolean;
  onFinish?: () => void;
}

/**
 * Pure, unit-testable guard deciding whether the cold-launch Folded T splash
 * should run for the current browser session and route.
 */
export function shouldShowColdSplash(options: ColdSplashOptions): boolean {
  if (!options.animatedSplash || options.reducedMotion) {
    return false;
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }

  try {
    if (
      typeof sessionStorage !== 'undefined' &&
      sessionStorage.getItem(SPLASH_SESSION_KEY) === '1'
    ) {
      return false;
    }
  } catch {
    // If sessionStorage is unavailable (e.g., restricted context), fall through safely.
  }

  const normalizedHash = (options.hash || '').trim();
  if (/^#?\/(share|tender)(\/|\?|$)/i.test(normalizedHash)) {
    return false;
  }

  return true;
}

/**
 * Tender LK v1.6.0 — Animated Folded T Launch Splash Screen
 *
 * Timeline (GPU-composited transforms & opacity only):
 * - 0–200ms:    Clean pearl-white (#F7F9FC) / deep-slate (#080C14) canvas + translucent paper sheet fades in.
 * - 200–650ms:  Separate geometric SVG layers fold along diagonal/vertical edges to construct the Folded T
 *               silhouette (#102A56, #3478F6, #87B9FF).
 * - 650–900ms:  Completed Folded T settles with a subtle diagonal specular highlight sweep.
 * - 900–1200ms: Smooth fade/settle transition out into the dashboard.
 * - 1450ms:     Hard failsafe guarantees immediate unmount even if app readiness stalls.
 */
export function SplashScreen({
  enabled,
  reducedMotion,
  ready,
  onFinish,
}: SplashScreenProps) {
  const [visible, setVisible] = useState<boolean>(() =>
    shouldShowColdSplash({
      animatedSplash: enabled,
      reducedMotion,
      hash: typeof window !== 'undefined' ? window.location.hash : '',
    }),
  );
  const [exiting, setExiting] = useState(false);
  const [minPhaseComplete, setMinPhaseComplete] = useState(false);

  const finishedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const completeNow = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    setVisible(false);
    setExiting(false);
    onFinishRef.current?.();
  }, []);

  const beginExit = useCallback(() => {
    if (finishedRef.current) return;
    setExiting(true);
    if (exitTimerRef.current === null) {
      exitTimerRef.current = window.setTimeout(() => {
        completeNow();
      }, SPLASH_EXIT_DURATION_MS);
    }
  }, [completeNow]);

  // If skipped on mount, notify caller once without rendering overlay.
  useEffect(() => {
    if (!visible && !finishedRef.current) {
      finishedRef.current = true;
      onFinishRef.current?.();
    }
  }, [visible]);

  // Record session flag immediately on launch & schedule timeline + 1450ms hard failsafe.
  useEffect(() => {
    if (!visible) return;

    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const phaseTimer = window.setTimeout(() => {
      setMinPhaseComplete(true);
    }, SPLASH_EXIT_START_MS);

    const failsafeTimer = window.setTimeout(() => {
      completeNow();
    }, SPLASH_FAILSAFE_MS);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        completeNow();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(phaseTimer);
      window.clearTimeout(failsafeTimer);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [visible, completeNow]);

  // Trigger smooth exit once 0–900ms sequence completes and app is ready.
  useEffect(() => {
    if (visible && minPhaseComplete && ready && !exiting) {
      beginExit();
    }
  }, [visible, minPhaseComplete, ready, exiting, beginExit]);

  if (!visible) return null;

  return (
    <div
      className={`lk-splash-overlay${exiting ? ' is-exiting' : ''}`}
      role="status"
      aria-label="Loading Tender LK"
      aria-live="polite"
      data-testid="splash-screen"
      onClick={completeNow}
    >
      <div className="lk-splash-stage">
        {/* 0–200ms: Translucent paper sheet fades in */}
        <div className="lk-splash-paper" aria-hidden="true" />

        {/* 200–900ms: Multi-layer Folded T SVG construction + specular sweep */}
        <svg
          className="lk-splash-svg"
          viewBox="0 0 120 120"
          width="96"
          height="96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="lk-fold-navy-grad" x1="48" y1="36" x2="72" y2="104" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#102A56" />
              <stop offset="100%" stopColor="#1B3F7D" />
            </linearGradient>
            <linearGradient id="lk-fold-blue-grad" x1="16" y1="20" x2="104" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3478F6" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
            <linearGradient id="lk-fold-sky-grad" x1="60" y1="20" x2="104" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#87B9FF" />
              <stop offset="100%" stopColor="#5A9BFF" />
            </linearGradient>
            <linearGradient id="lk-specular-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
              <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
            <clipPath id="lk-folded-t-clip">
              <path d="M18 22 H102 L90 44 H70 V100 L48 92 V44 H28 Z" />
            </clipPath>
          </defs>

          {/* Layer 1: Deep Navy vertical stem folding along vertical spine */}
          <g className="lk-fold-stem">
            <path d="M48 40 H70 V100 L48 92 Z" fill="url(#lk-fold-navy-grad)" />
            {/* Inner crease shadow under crossbar */}
            <polygon points="48,40 70,40 70,52 48,46" fill="#0B1D3D" opacity="0.45" />
          </g>

          {/* Layer 2: Cobalt Blue top crossbar folding down from top-left edge */}
          <g className="lk-fold-bar">
            <path d="M18 22 H102 L90 44 H28 Z" fill="url(#lk-fold-blue-grad)" />
          </g>

          {/* Layer 3: Sky Blue origami folded wing along diagonal crease */}
          <g className="lk-fold-wing">
            <polygon points="62,22 102,22 90,44 70,44" fill="url(#lk-fold-sky-grad)" />
            <polygon points="48,44 70,44 48,64" fill="#87B9FF" opacity="0.34" />
          </g>

          {/* 650–900ms: Subtle diagonal specular highlight sweep clipped to Folded T */}
          <g clipPath="url(#lk-folded-t-clip)">
            <rect
              className="lk-specular-sweep"
              x="-60"
              y="-10"
              width="48"
              height="140"
              transform="skewX(-24)"
              fill="url(#lk-specular-grad)"
            />
          </g>
        </svg>

        <div className="lk-splash-wordmark">
          <span className="lk-splash-title">Tender LK</span>
          <span className="lk-splash-subtitle">Sri Lanka Procurement Intelligence</span>
        </div>
      </div>
    </div>
  );
}
