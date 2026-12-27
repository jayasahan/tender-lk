import { forwardRef, useCallback, useEffect, useRef } from 'react';

export interface AiGlowButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Shows the travelling 4-color Gemini edge indicator while AI is streaming/working */
  processing?: boolean;
  /** Stops processing animation and applies a semantic red error border */
  error?: boolean;
  /** Visual size/emphasis variant */
  variant?: 'primary' | 'subtle' | 'sm';
}

const PULSE_DURATION_MS = 320;

/**
 * Tender LK v1.6.0 — Subtle Google-Inspired 4-Color Gemini Glow Button
 *
 * - Zero React rerenders on pointer move: updates `--glow-x` / `--glow-y` directly on the DOM node.
 * - Strictly subtle: 10–15% ambient glow opacity, 14px blur, 200ms hover-in / 280ms hover-out.
 * - Click pulse (320ms), processing travelling edge (2.4s), semantic red error state.
 * - Cleanly disabled when `data-ai-effects="false"`, `data-reduced-motion="true"`,
 *   `data-reduced-transparency="true"`, `data-high-contrast="true"`, or `prefers-reduced-motion: reduce`.
 */
export const AiGlowButton = forwardRef<HTMLButtonElement, AiGlowButtonProps>(
  function AiGlowButton(
    {
      processing = false,
      error = false,
      variant = 'subtle',
      className = '',
      type = 'button',
      onPointerMove,
      onClick,
      children,
      ...rest
    },
    forwardedRef,
  ) {
    const internalRef = useRef<HTMLButtonElement | null>(null);
    const pulseTimerRef = useRef<number | null>(null);

    const assignRef = useCallback(
      (node: HTMLButtonElement | null) => {
        internalRef.current = node;
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    useEffect(() => {
      return () => {
        if (pulseTimerRef.current !== null) {
          window.clearTimeout(pulseTimerRef.current);
          pulseTimerRef.current = null;
        }
      };
    }, []);

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLButtonElement>) => {
        const el = internalRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          el.style.setProperty('--glow-x', `${x.toFixed(1)}px`);
          el.style.setProperty('--glow-y', `${y.toFixed(1)}px`);
        }
        onPointerMove?.(e);
      },
      [onPointerMove],
    );

    const handleClick = useCallback(
      (e: React.MouseEvent<HTMLButtonElement>) => {
        const el = internalRef.current;
        if (el && !error) {
          el.classList.remove('is-pulse');
          // Restart the 320ms illumination pulse without React state rerenders
          void el.offsetWidth;
          el.classList.add('is-pulse');
          if (pulseTimerRef.current !== null) {
            window.clearTimeout(pulseTimerRef.current);
          }
          pulseTimerRef.current = window.setTimeout(() => {
            el.classList.remove('is-pulse');
            pulseTimerRef.current = null;
          }, PULSE_DURATION_MS);
        }
        onClick?.(e);
      },
      [error, onClick],
    );

    const variantClass =
      variant === 'primary'
        ? 'ai-glow-primary'
        : variant === 'sm'
          ? 'btn-sm ai-glow-sm'
          : 'ai-glow-subtle';

    const classes = [
      'btn',
      'btn-ai',
      'ai-glow',
      variantClass,
      processing && !error ? 'is-processing' : '',
      error ? 'is-error' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <button
        ref={assignRef}
        type={type}
        className={classes}
        aria-busy={processing && !error ? true : undefined}
        onPointerMove={handlePointerMove}
        onClick={handleClick}
        {...rest}
      >
        <span className="ai-glow-content">{children}</span>
      </button>
    );
  },
);
