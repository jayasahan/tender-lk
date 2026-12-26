import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type JSX,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

export interface SlidingTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: ReactNode;
  badge?: string | number;
  ariaLabel?: string;
  testId?: string;
}

export interface SlidingTabsProps<T extends string = string> {
  items: SlidingTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  variant?: 'track' | 'segmented' | 'compact';
  className?: string;
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Reusable FLIP sliding pill tablist.
 * Measures the active tab button's offsetLeft & offsetWidth (with ResizeObserver
 * guarded for jsdom) and glides `.sliding-tabs-pill` via GPU translate3d.
 * Falls back cleanly to `.sliding-tab-btn.is-active` CSS before first layout
 * measurement or in non-layout test environments.
 */
export function SlidingTabs<T extends string = string>({
  items,
  activeId,
  onChange,
  ariaLabel,
  variant = 'segmented',
  className,
}: SlidingTabsProps<T>): JSX.Element {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Map<T, HTMLButtonElement | null>>(new Map());
  const [pill, setPill] = useState<{ left: number; width: number; animate: boolean }>({
    left: 0,
    width: 0,
    animate: false,
  });

  const measure = useCallback(() => {
    const activeBtn = buttonRefs.current.get(activeId);
    if (!activeBtn) {
      setPill((prev) => (prev.width === 0 ? prev : { left: 0, width: 0, animate: false }));
      return;
    }

    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;

    setPill((prev) => {
      if (prev.left === left && prev.width === width) {
        return prev;
      }
      return {
        left,
        width,
        animate: prev.width > 0 && width > 0,
      };
    });
  }, [activeId]);

  useIsomorphicLayoutEffect(() => {
    measure();
  }, [measure, items]);

  useEffect(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        measure();
      });
      observer.observe(trackEl);
      const activeBtn = buttonRefs.current.get(activeId);
      if (activeBtn) {
        observer.observe(activeBtn);
      }
    }

    const handleResize = () => measure();
    window.addEventListener('resize', handleResize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [measure, activeId, items]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (items.length === 0) return;

    const currentIndex = items.findIndex((item) => item.id === activeId);
    const baseIndex = currentIndex >= 0 ? currentIndex : 0;
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight') {
      nextIndex = (baseIndex + 1) % items.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (baseIndex - 1 + items.length) % items.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = items.length - 1;
    }

    if (nextIndex === null) return;

    event.preventDefault();
    const nextItem = items[nextIndex];
    if (!nextItem) return;
    onChange(nextItem.id);
    buttonRefs.current.get(nextItem.id)?.focus();
  };

  const hasPill = pill.width > 0;
  const containerClassName = [
    'sliding-tabs',
    `sliding-tabs--${variant}`,
    hasPill ? 'has-pill' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={containerClassName}
      onKeyDown={handleKeyDown}
    >
      <span
        className="sliding-tabs-pill"
        aria-hidden="true"
        style={{
          width: hasPill ? `${pill.width}px` : 0,
          transform: `translate3d(${pill.left}px, 0, 0)`,
          opacity: hasPill ? 1 : 0,
          transition: pill.animate ? undefined : 'none',
        }}
      />
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={(el) => {
              if (el) {
                buttonRefs.current.set(item.id, el);
              } else {
                buttonRefs.current.delete(item.id);
              }
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-label={item.ariaLabel}
            tabIndex={isActive ? 0 : -1}
            data-testid={item.testId}
            className={`sliding-tab-btn${isActive ? ' is-active' : ''}`}
            onClick={() => onChange(item.id)}
          >
            {item.icon ? <span className="sliding-tab-icon">{item.icon}</span> : null}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== '' ? (
              <span className="sliding-tab-badge">{item.badge}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
