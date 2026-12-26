import { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  X,
} from 'lucide-react';
import type { TenderRecord, UserTenderState } from '../types/tender';
import {
  buildMonthCalendarWeeks,
  buildWeekAroundDateKey,
  formatColomboClockReadout,
  formatColomboTimeOnly,
  formatDateKeyHeading,
  getColomboParts,
  MONTH_NAMES,
  toColomboDateKey,
  WEEKDAY_LABELS,
  type CalendarDayCell,
} from '../lib/colomboTime';
import { formatColomboDateTime, formatCountdown } from '../lib/format';
import { statusBadgeClass } from '../components/TenderCard';

type CalendarViewMode = 'month' | 'week' | 'list';
type CalendarBucket = 'urgent' | 'soon' | 'active' | 'shortlisted' | 'closed';

interface CalendarPageProps {
  tenders: TenderRecord[];
  userStates?: Record<string, UserTenderState>;
  onOpenTender: (id: string) => void;
}

function classifyTenderBucket(
  tender: TenderRecord,
  isSaved: boolean,
  nowMs: number,
): CalendarBucket {
  if (isSaved) return 'shortlisted';
  const cd = formatCountdown(tender.closingAt, tender.status, nowMs);
  if (cd.urgency === 'closed') return 'closed';
  if (cd.urgency === 'urgent') return 'urgent';
  if (cd.urgency === 'soon') return 'soon';
  return 'active';
}

function downloadTenderIcs(t: TenderRecord): void {
  if (!t.closingAt) return;
  const dt = new Date(t.closingAt).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tender LK//Sri Lanka Procurement//EN',
    'BEGIN:VEVENT',
    `UID:${t.id}@tender-lk`,
    `DTSTART:${dt}`,
    `DTEND:${dt}`,
    `SUMMARY:[Tender Deadline] ${t.title.replace(/\n/g, ' ')}`,
    `DESCRIPTION:Entity: ${t.procuringEntity}\\nRef: ${t.referenceNumber ?? t.sourceId}\\nOfficial URL: ${t.sourceUrl}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${t.id}-deadline.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function CalendarPage({ tenders, userStates = {}, onOpenTender }: CalendarPageProps) {
  // Live Sri Lanka time (Asia/Colombo) synced every second
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const colomboNow = useMemo(() => getColomboParts(now), [now]);
  const liveClock = useMemo(() => formatColomboClockReadout(now), [now]);
  const todayKey = colomboNow.dateKey;
  const nowMs = now.getTime();

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [viewYear, setViewYear] = useState<number>(colomboNow.year);
  const [viewMonth, setViewMonth] = useState<number>(colomboNow.month);
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [enabledBuckets, setEnabledBuckets] = useState<Record<CalendarBucket, boolean>>({
    urgent: true,
    soon: true,
    active: true,
    shortlisted: true,
    closed: false,
  });

  const toggleBucket = (bucket: CalendarBucket) => {
    setEnabledBuckets((prev) => ({ ...prev, [bucket]: !prev[bucket] }));
  };

  // Index tenders with explicit deadlines by Asia/Colombo calendar date key
  const { filteredDeadlines, byDateKey, bucketCounts, nextUpcomingDateKey } = useMemo(() => {
    const counts: Record<CalendarBucket, number> = {
      urgent: 0,
      soon: 0,
      active: 0,
      shortlisted: 0,
      closed: 0,
    };

    const withDate = tenders
      .filter((t) => Boolean(t.closingAt) && t.status !== 'awarded' && t.status !== 'cancelled')
      .map((t) => {
        const isSaved = Boolean(userStates[t.id]?.saved);
        const bucket = classifyTenderBucket(t, isSaved, nowMs);
        const dateKey = toColomboDateKey(t.closingAt);
        return { tender: t, bucket, dateKey };
      })
      .filter((x): x is { tender: TenderRecord; bucket: CalendarBucket; dateKey: string } => Boolean(x.dateKey));

    for (const item of withDate) {
      counts[item.bucket] += 1;
    }

    const filtered = withDate
      .filter((item) => {
        if (!enabledBuckets[item.bucket]) return false;
        if (sourceFilter !== 'all' && item.tender.sourceSystem !== sourceFilter) return false;
        return true;
      })
      .sort((a, b) => Date.parse(a.tender.closingAt!) - Date.parse(b.tender.closingAt!));

    const map = new Map<string, Array<{ tender: TenderRecord; bucket: CalendarBucket }>>();
    for (const item of filtered) {
      const list = map.get(item.dateKey) ?? [];
      list.push({ tender: item.tender, bucket: item.bucket });
      map.set(item.dateKey, list);
    }

    const upcoming = filtered.find((item) => item.dateKey >= todayKey)?.dateKey ?? null;

    return {
      filteredDeadlines: filtered,
      byDateKey: map,
      bucketCounts: counts,
      nextUpcomingDateKey: upcoming,
    };
  }, [tenders, userStates, nowMs, enabledBuckets, sourceFilter, todayKey]);

  const monthWeeks = useMemo(
    () => buildMonthCalendarWeeks(viewYear, viewMonth, todayKey),
    [viewYear, viewMonth, todayKey],
  );

  const weekCells = useMemo(
    () => buildWeekAroundDateKey(selectedDateKey ?? todayKey, todayKey),
    [selectedDateKey, todayKey],
  );

  const monthTotalCount = useMemo(() => {
    const prefix = `${String(viewYear).padStart(4, '0')}-${String(viewMonth).padStart(2, '0')}-`;
    let total = 0;
    for (const [k, items] of byDateKey.entries()) {
      if (k.startsWith(prefix)) total += items.length;
    }
    return total;
  }, [byDateKey, viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYear, viewMonth - 1 + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth() + 1);
  };

  const shiftWeek = (deltaWeeks: number) => {
    const base = selectedDateKey ?? todayKey;
    const [y, m, d] = base.split('-').map(Number);
    const next = new Date(Date.UTC(y, m - 1, d + deltaWeeks * 7));
    const ny = next.getUTCFullYear();
    const nm = next.getUTCMonth() + 1;
    const nd = next.getUTCDate();
    setViewYear(ny);
    setViewMonth(nm);
    setSelectedDateKey(
      `${String(ny).padStart(4, '0')}-${String(nm).padStart(2, '0')}-${String(nd).padStart(2, '0')}`,
    );
  };

  const handleJumpToday = () => {
    setViewYear(colomboNow.year);
    setViewMonth(colomboNow.month);
    setSelectedDateKey(todayKey);
  };

  const handleJumpToDateKey = (dateKey: string) => {
    const [y, m] = dateKey.split('-').map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m);
    }
    setSelectedDateKey(dateKey);
  };

  const handleClickDayCell = (cell: CalendarDayCell) => {
    if (!cell.inCurrentMonth) {
      setViewYear(cell.year);
      setViewMonth(cell.month);
      setSelectedDateKey(cell.dateKey);
      return;
    }
    setSelectedDateKey((prev) => (prev === cell.dateKey ? null : cell.dateKey));
  };

  const renderExpandedDayPanel = (dateKey: string) => {
    const items = byDateKey.get(dateKey) ?? [];
    const isToday = dateKey === todayKey;
    return (
      <div className="cal-expanded-card" role="region" aria-label={`Deadlines for ${formatDateKeyHeading(dateKey)}`}>
        <div className="cal-expanded-header">
          <div>
            <div className="cal-expanded-title-row">
              <h3 className="cal-expanded-title">{formatDateKeyHeading(dateKey)}</h3>
              {isToday && <span className="badge badge-danger">Today · LKT</span>}
              <span className="badge badge-brand">
                {items.length} deadline{items.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="cal-expanded-sub">
              All times shown in Sri Lanka Standard Time (Asia/Colombo, UTC+05:30)
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSelectedDateKey(null)}
            aria-label="Collapse selected date"
          >
            <X size={14} /> Close
          </button>
        </div>

        {items.length === 0 ? (
          <div className="cal-expanded-empty">
            <span>No tender deadlines fall on this date under your active filters.</span>
            {nextUpcomingDateKey && nextUpcomingDateKey !== dateKey && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => handleJumpToDateKey(nextUpcomingDateKey)}
              >
                Jump to Next Deadline ({nextUpcomingDateKey})
              </button>
            )}
          </div>
        ) : (
          <div className="cal-expanded-list">
            {items.map(({ tender, bucket }) => {
              const cd = formatCountdown(tender.closingAt, tender.status, nowMs);
              return (
                <div key={tender.id} className={`cal-expanded-item cal-bucket-border-${bucket}`}>
                  <div className="cal-expanded-item-main">
                    <div className="cal-expanded-item-meta">
                      <span className={`cal-pill-dot cal-dot-${bucket}`} />
                      <span className="cal-expanded-time">{formatColomboTimeOnly(tender.closingAt)}</span>
                      <span className={statusBadgeClass(tender.status)}>{cd.label}</span>
                      <span className="badge badge-muted">{tender.sourceLabel}</span>
                    </div>
                    <button
                      type="button"
                      className="cal-expanded-item-title"
                      onClick={() => onOpenTender(tender.id)}
                    >
                      {tender.title}
                    </button>
                    <div className="cal-expanded-item-entity">
                      {tender.procuringEntity}
                      {tender.referenceNumber ? ` · Ref: ${tender.referenceNumber}` : ''}
                    </div>
                  </div>
                  <div className="cal-expanded-item-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenTender(tender.id)}
                    >
                      Open <ExternalLink size={12} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => downloadTenderIcs(tender)}
                    >
                      <CalendarIcon size={12} /> .ics
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const bucketItems: Array<{ key: CalendarBucket; label: string; colorClass: string }> = [
    { key: 'urgent', label: 'Urgent (≤ 3 days)', colorClass: 'cal-dot-urgent' },
    { key: 'soon', label: 'Closing Soon (4–7d)', colorClass: 'cal-dot-soon' },
    { key: 'active', label: 'Active Deadlines', colorClass: 'cal-dot-active' },
    { key: 'shortlisted', label: 'Shortlisted', colorClass: 'cal-dot-shortlisted' },
    { key: 'closed', label: 'Past / Closed', colorClass: 'cal-dot-closed' },
  ];

  return (
    <div className="calendar-page">
      <div className="cal-shell surface">
        {/* Left Sidebar — Apple Calendar Inspired */}
        <aside className="cal-sidebar" aria-label="Calendar filters and mini calendar">
          <div className="cal-live-banner">
            <div className="cal-live-banner-label">
              <Clock size={12} /> Sri Lanka Live Time
            </div>
            <div className="cal-live-banner-time">{liveClock.timeWithSeconds}</div>
            <div className="cal-live-banner-date">{liveClock.fullDateLabel}</div>
          </div>

          <div className="cal-sidebar-section">
            <div className="cal-sidebar-heading">Calendars</div>
            <div className="cal-filter-list">
              {bucketItems.map((b) => (
                <label key={b.key} className="cal-filter-row">
                  <input
                    type="checkbox"
                    checked={enabledBuckets[b.key]}
                    onChange={() => toggleBucket(b.key)}
                  />
                  <span className={`cal-pill-dot ${b.colorClass}`} />
                  <span className="cal-filter-label">{b.label}</span>
                  <span className="cal-filter-count">{bucketCounts[b.key]}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="cal-sidebar-section">
            <div className="cal-sidebar-heading">Source</div>
            <div className="cal-source-chips">
              {[
                { id: 'all', label: 'All' },
                { id: 'promise-lk', label: 'PROMISe' },
                { id: 'treasury-lk', label: 'Treasury' },
                { id: 'worldbank-lk', label: 'World Bank' },
              ].map((src) => (
                <button
                  key={src.id}
                  type="button"
                  className={`cal-source-chip ${sourceFilter === src.id ? 'active' : ''}`}
                  onClick={() => setSourceFilter(src.id)}
                >
                  {src.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mini Month Navigator */}
          <div className="cal-mini-wrap">
            <div className="cal-mini-header">
              <button
                type="button"
                className="cal-mini-nav"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft size={14} />
              </button>
              <span className="cal-mini-title">
                {MONTH_NAMES[viewMonth - 1]} {viewYear}
              </span>
              <button
                type="button"
                className="cal-mini-nav"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={14} />
              </button>
            </div>
            <div className="cal-mini-weekdays">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                <span key={idx}>{d}</span>
              ))}
            </div>
            <div className="cal-mini-grid">
              {monthWeeks.flat().map((cell) => {
                const count = byDateKey.get(cell.dateKey)?.length ?? 0;
                const isSelected = selectedDateKey === cell.dateKey;
                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    className={`cal-mini-day ${!cell.inCurrentMonth ? 'muted' : ''} ${
                      cell.isToday ? 'today' : ''
                    } ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleJumpToDateKey(cell.dateKey)}
                  >
                    <span>{cell.day}</span>
                    {count > 0 && <span className="cal-mini-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Calendar Canvas */}
        <div className="cal-main">
          <div className="cal-toolbar">
            <div className="cal-month-heading">
              <h1>
                <strong>{MONTH_NAMES[viewMonth - 1]}</strong>{' '}
                <span className="cal-year-light">{viewYear}</span>
              </h1>
              <span className="cal-month-summary">
                {monthTotalCount} deadline{monthTotalCount === 1 ? '' : 's'} this month · Click any date to expand
              </span>
            </div>

            <div className="cal-toolbar-controls">
              <div className="segmented-control" role="tablist" aria-label="Calendar view">
                {(['month', 'week', 'list'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={viewMode === m}
                    className={`segmented-btn ${viewMode === m ? 'active' : ''}`}
                    onClick={() => setViewMode(m)}
                  >
                    {m === 'month' ? 'Month' : m === 'week' ? 'Week' : 'List'}
                  </button>
                ))}
              </div>

              <div className="cal-nav-group">
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label={viewMode === 'week' ? 'Previous week' : 'Previous month'}
                  onClick={() => (viewMode === 'week' ? shiftWeek(-1) : shiftMonth(-1))}
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleJumpToday}
                >
                  Today
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label={viewMode === 'week' ? 'Next week' : 'Next month'}
                  onClick={() => (viewMode === 'week' ? shiftWeek(1) : shiftMonth(1))}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'month' && (
            <div className="cal-grid-wrap">
              <div className="cal-weekdays-header" role="row">
                {WEEKDAY_LABELS.map((wd) => (
                  <div key={wd} className="cal-weekday-cell" role="columnheader">
                    {wd}
                  </div>
                ))}
              </div>

              <div className="cal-weeks-stack" role="grid" aria-label={`${MONTH_NAMES[viewMonth - 1]} ${viewYear} Tender Deadlines`}>
                {monthWeeks.map((week, wIdx) => {
                  const expandedKeyInWeek =
                    selectedDateKey && week.some((c) => c.dateKey === selectedDateKey)
                      ? selectedDateKey
                      : null;

                  return (
                    <div key={`week-${wIdx}`} className="cal-week-block">
                      <div className="cal-week-row" role="row">
                        {week.map((cell) => {
                          const dayItems = byDateKey.get(cell.dateKey) ?? [];
                          const isSelected = selectedDateKey === cell.dateKey;
                          const isWeekend = cell.dateKey === week[0].dateKey || cell.dateKey === week[6].dateKey;
                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              role="gridcell"
                              aria-selected={isSelected}
                              aria-expanded={isSelected}
                              className={`cal-day-cell ${!cell.inCurrentMonth ? 'out-month' : ''} ${
                                isWeekend ? 'weekend' : ''
                              } ${cell.isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''} ${
                                dayItems.length > 0 ? 'has-events' : ''
                              }`}
                              onClick={() => handleClickDayCell(cell)}
                            >
                              <div className="cal-day-top">
                                {dayItems.length > 0 && (
                                  <span className="cal-day-mobile-count" aria-hidden="true">
                                    {dayItems.length}
                                  </span>
                                )}
                                <span className={`cal-day-num ${cell.isToday ? 'today-circle' : ''}`}>
                                  {cell.displayLabel}
                                </span>
                              </div>

                              <div className="cal-day-events">
                                {dayItems.slice(0, 3).map(({ tender, bucket }) => (
                                  <div
                                    key={tender.id}
                                    className={`cal-event-pill cal-pill-${bucket}`}
                                    title={`${tender.title} — ${formatColomboTimeOnly(tender.closingAt)}`}
                                  >
                                    <span className="cal-event-pill-text">{tender.title}</span>
                                  </div>
                                ))}
                                {dayItems.length > 3 && (
                                  <div className="cal-event-more">+{dayItems.length - 3} more</div>
                                )}
                              </div>

                              {/* Mobile compact indicator dots */}
                              {dayItems.length > 0 && (
                                <div className="cal-day-dots" aria-hidden="true">
                                  {dayItems.slice(0, 4).map(({ tender, bucket }) => (
                                    <span key={tender.id} className={`cal-pill-dot cal-dot-${bucket}`} />
                                  ))}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Smooth Inline Expansion Drawer Directly Under Clicked Week */}
                      <div className={`smooth-expand ${expandedKeyInWeek ? 'is-open' : ''}`}>
                        <div className="smooth-expand-inner">
                          {expandedKeyInWeek ? renderExpandedDayPanel(expandedKeyInWeek) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'week' && (
            <div className="cal-week-view">
              <div className="cal-week-columns">
                {weekCells.map((cell, idx) => {
                  const items = byDateKey.get(cell.dateKey) ?? [];
                  return (
                    <div
                      key={cell.dateKey}
                      className={`cal-week-col ${cell.isToday ? 'is-today' : ''}`}
                    >
                      <div className="cal-week-col-header">
                        <span className="cal-week-col-wd">{WEEKDAY_LABELS[idx]}</span>
                        <span className={`cal-day-num ${cell.isToday ? 'today-circle' : ''}`}>
                          {cell.day}
                        </span>
                      </div>
                      <div className="cal-week-col-body">
                        {items.length === 0 ? (
                          <div className="cal-week-col-empty">—</div>
                        ) : (
                          items.map(({ tender, bucket }) => (
                            <button
                              key={tender.id}
                              type="button"
                              className={`cal-week-card cal-pill-${bucket}`}
                              onClick={() => onOpenTender(tender.id)}
                            >
                              <div className="cal-week-card-time">{formatColomboTimeOnly(tender.closingAt)}</div>
                              <div className="cal-week-card-title">{tender.title}</div>
                              <div className="cal-week-card-entity">{tender.procuringEntity}</div>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'list' && (
            <div className="cal-list-view">
              {filteredDeadlines.length === 0 ? (
                <div className="cal-expanded-empty" style={{ padding: 28 }}>
                  No tenders match the active calendar filters. Try enabling &ldquo;Past / Closed&rdquo; or switching to All Sources.
                </div>
              ) : (
                filteredDeadlines.map(({ tender, bucket }) => {
                  const cd = formatCountdown(tender.closingAt, tender.status, nowMs);
                  return (
                    <div key={tender.id} className={`cal-expanded-item cal-bucket-border-${bucket}`}>
                      <div className="cal-expanded-item-main">
                        <div className="cal-expanded-item-meta">
                          <span className={`cal-pill-dot cal-dot-${bucket}`} />
                          <span className={statusBadgeClass(tender.status)}>{cd.label}</span>
                          <span className="cal-expanded-time">{formatColomboDateTime(tender.closingAt)}</span>
                        </div>
                        <button
                          type="button"
                          className="cal-expanded-item-title"
                          onClick={() => onOpenTender(tender.id)}
                        >
                          {tender.title}
                        </button>
                        <div className="cal-expanded-item-entity">
                          {tender.procuringEntity}
                          {tender.referenceNumber ? ` · ${tender.referenceNumber}` : ''}
                        </div>
                      </div>
                      <div className="cal-expanded-item-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => onOpenTender(tender.id)}
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => downloadTenderIcs(tender)}
                        >
                          <CalendarIcon size={12} /> Add .ics
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
