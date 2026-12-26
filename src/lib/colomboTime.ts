/**
 * Sri Lanka (Asia/Colombo, UTC+05:30) live time and calendar utilities.
 * Ensures calendar day boundaries, "Today" highlighting, and live clock
 * readouts always reflect Sri Lanka Standard Time regardless of the device's
 * system timezone.
 */

export const COLOMBO_TZ = 'Asia/Colombo';

export interface ColomboDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  weekday: number; // 0 (Sun) .. 6 (Sat)
  hour: number; // 0..23
  minute: number;
  second: number;
  dateKey: string; // YYYY-MM-DD in Asia/Colombo
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const partsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: COLOMBO_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function getColomboParts(date: Date = new Date()): ColomboDateParts {
  const parts = partsFormatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const year = Number(map.year || '2026');
  const month = Number(map.month || '1');
  const day = Number(map.day || '1');
  const hour = Number(map.hour || '0') % 24;
  const minute = Number(map.minute || '0');
  const second = Number(map.second || '0');
  const weekday = WEEKDAY_MAP[map.weekday || 'Sun'] ?? 0;
  const dateKey = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return { year, month, day, weekday, hour, minute, second, dateKey };
}

export function toColomboDateKey(isoOrDate: string | Date | null | undefined): string | null {
  if (!isoOrDate) return null;
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return null;
  return getColomboParts(d).dateKey;
}

export function formatColomboClockReadout(date: Date = new Date()): {
  shortDate: string;
  compactDate: string;
  timeWithSeconds: string;
  timeShort: string;
  fullDateLabel: string;
  dateKey: string;
} {
  const shortDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(date);

  const compactDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TZ,
    day: '2-digit',
    month: 'short',
  }).format(date);

  const timeWithSeconds = new Intl.DateTimeFormat('en-US', {
    timeZone: COLOMBO_TZ,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);

  const timeShort = new Intl.DateTimeFormat('en-US', {
    timeZone: COLOMBO_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  const fullDateLabel = new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

  return {
    shortDate,
    compactDate,
    timeWithSeconds,
    timeShort,
    fullDateLabel,
    dateKey: getColomboParts(date).dateKey,
  };
}

export function formatColomboTimeOnly(iso: string | null | undefined): string {
  if (!iso) return 'Time TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Time TBA';
  return (
    new Intl.DateTimeFormat('en-US', {
      timeZone: COLOMBO_TZ,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d) + ' LKT'
  );
}

export function formatDateKeyHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  // Use noon UTC so Asia/Colombo (UTC+5:30) stays on the exact same calendar day
  const safe = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(safe);
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const SHORT_MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export interface CalendarDayCell {
  dateKey: string;
  year: number;
  month: number; // 1..12
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  /** Label shown on 1st of month (e.g. "Oct 1") just like Apple Calendar */
  displayLabel: string;
}

export function makeDateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Builds Sunday-start weeks (5 or 6 rows x 7 columns) for a given year and 1-indexed month.
 */
export function buildMonthCalendarWeeks(
  year: number,
  month: number,
  todayDateKey: string,
): CalendarDayCell[][] {
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const prevMonthDate = new Date(Date.UTC(year, month - 1, 0));
  const prevYear = prevMonthDate.getUTCFullYear();
  const prevMonth = prevMonthDate.getUTCMonth() + 1;
  const daysInPrevMonth = prevMonthDate.getUTCDate();

  const nextMonthDate = new Date(Date.UTC(year, month, 1));
  const nextYear = nextMonthDate.getUTCFullYear();
  const nextMonth = nextMonthDate.getUTCMonth() + 1;

  const totalCells = firstDayOfWeek + daysInMonth > 35 ? 42 : 35;
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    let cellYear = year;
    let cellMonth = month;
    let cellDay = 1;
    let inCurrentMonth = true;

    if (i < firstDayOfWeek) {
      cellYear = prevYear;
      cellMonth = prevMonth;
      cellDay = daysInPrevMonth - (firstDayOfWeek - 1 - i);
      inCurrentMonth = false;
    } else if (i >= firstDayOfWeek + daysInMonth) {
      cellYear = nextYear;
      cellMonth = nextMonth;
      cellDay = i - (firstDayOfWeek + daysInMonth) + 1;
      inCurrentMonth = false;
    } else {
      cellDay = i - firstDayOfWeek + 1;
    }

    const dateKey = makeDateKey(cellYear, cellMonth, cellDay);
    const displayLabel =
      cellDay === 1 ? `${SHORT_MONTH_NAMES[cellMonth - 1]} 1` : String(cellDay);

    cells.push({
      dateKey,
      year: cellYear,
      month: cellMonth,
      day: cellDay,
      inCurrentMonth,
      isToday: dateKey === todayDateKey,
      displayLabel,
    });
  }

  const weeks: CalendarDayCell[][] = [];
  for (let w = 0; w < cells.length; w += 7) {
    weeks.push(cells.slice(w, w + 7));
  }
  return weeks;
}

/**
 * Returns the 7 Sunday..Saturday cells containing a given dateKey.
 */
export function buildWeekAroundDateKey(dateKey: string, todayDateKey: string): CalendarDayCell[] {
  const [y, m, d] = dateKey.split('-').map(Number);
  const anchor = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const startOffset = anchor.getUTCDay();
  const start = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate() - startOffset));
  const result: CalendarDayCell[] = [];
  for (let i = 0; i < 7; i++) {
    const curr = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + i));
    const cy = curr.getUTCFullYear();
    const cm = curr.getUTCMonth() + 1;
    const cd = curr.getUTCDate();
    const key = makeDateKey(cy, cm, cd);
    result.push({
      dateKey: key,
      year: cy,
      month: cm,
      day: cd,
      inCurrentMonth: cm === (m || 1),
      isToday: key === todayDateKey,
      displayLabel: `${SHORT_MONTH_NAMES[cm - 1]} ${cd}`,
    });
  }
  return result;
}
