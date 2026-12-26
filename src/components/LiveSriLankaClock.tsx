import { useEffect, useState } from 'react';
import { formatColomboClockReadout } from '../lib/colomboTime';

/**
 * Compact, self-contained live Sri Lanka (Asia/Colombo, UTC+05:30) date & time widget.
 * Keeps its 1-second timer isolated inside this leaf component so ticking never
 * re-renders the main application shell or causes UI flicker.
 */
export function LiveSriLankaClock({ onOpenCalendar }: { onOpenCalendar: () => void }) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const readout = formatColomboClockReadout(now);

  return (
    <button
      type="button"
      className="lk-live-clock"
      onClick={onOpenCalendar}
      title={`Sri Lanka Live Time (Asia/Colombo, UTC+05:30) — ${readout.fullDateLabel}. Click to open Deadline Calendar.`}
      aria-label={`Sri Lanka live date and time: ${readout.shortDate}, ${readout.timeWithSeconds} LKT. Open calendar.`}
    >
      <span className="lk-live-dot" aria-hidden="true" />
      <span className="lk-clock-text">
        <span className="lk-clock-date">{readout.shortDate}</span>
        <span className="lk-clock-time">{readout.timeWithSeconds}</span>
        <span className="lk-clock-tz">LK</span>
      </span>
    </button>
  );
}
