import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  HelpCircle,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Plus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  type CalendarEvent,
  type CalendarInfo,
  calendarKey,
  type CalendarViewMode,
  type GoogleAccount,
} from '../types/hub';

interface CalendarPaneProps {
  selectedDate: Date;
  onDateChange: (d: Date) => void;
  viewMode: CalendarViewMode;
  onViewModeChange: (v: CalendarViewMode) => void;
  startHour: number;
  endHour: number;
  calendars: CalendarInfo[];
  accountMap: Map<string, GoogleAccount>;
  onToggleCalendar: (accountId: string, calendarId: string) => void;
  events: CalendarEvent[];
  loading: boolean;
  isFocused: boolean;
  onToggleFocus: () => void;
  onNewEvent: () => void;
  onRsvp: (
    ev: CalendarEvent,
    status: 'accepted' | 'declined' | 'tentative',
  ) => void;
  onOpenExternal: (url: string) => void;
}

const HOUR_HEIGHT = 56; // px per hour

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatHour(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function formatTimeRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const opts: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: '2-digit',
  };
  return `${s.toLocaleTimeString([], opts)} – ${e.toLocaleTimeString([], opts)}`;
}

interface PositionedEvent {
  event: CalendarEvent;
  top: number;
  height: number;
  col: number;
  colCount: number;
}

function layoutDayEvents(
  dayEvents: CalendarEvent[],
  startHour: number,
  endHour: number,
): PositionedEvent[] {
  const sorted = [...dayEvents].sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
  );

  const clusters: CalendarEvent[][] = [];
  let currentCluster: CalendarEvent[] = [];
  let clusterEnd = 0;

  for (const ev of sorted) {
    const s = new Date(ev.start).getTime();
    const e = new Date(ev.end).getTime();
    if (currentCluster.length === 0 || s < clusterEnd) {
      currentCluster.push(ev);
      clusterEnd = Math.max(clusterEnd, e);
    } else {
      clusters.push(currentCluster);
      currentCluster = [ev];
      clusterEnd = e;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedEvent[] = [];
  const minMins = startHour * 60;
  const maxMins = endHour * 60;

  for (const cluster of clusters) {
    const colEnds: number[] = [];
    const assigned: { event: CalendarEvent; col: number }[] = [];

    for (const ev of cluster) {
      const s = new Date(ev.start).getTime();
      const e = new Date(ev.end).getTime();
      let col = colEnds.findIndex(endTime => endTime <= s);
      if (col === -1) {
        col = colEnds.length;
        colEnds.push(e);
      } else {
        colEnds[col] = e;
      }
      assigned.push({ event: ev, col });
    }

    const colCount = Math.max(1, colEnds.length);
    for (const { event, col } of assigned) {
      const sDate = new Date(event.start);
      const eDate = new Date(event.end);
      const startM = sDate.getHours() * 60 + sDate.getMinutes();
      const endM = Math.max(
        startM + 25,
        eDate.getHours() * 60 + eDate.getMinutes(),
      );
      const clampedStart = Math.max(minMins, Math.min(maxMins - 15, startM));
      const clampedEnd = Math.max(clampedStart + 25, Math.min(maxMins, endM));
      const top = ((clampedStart - minMins) / 60) * HOUR_HEIGHT;
      const height = Math.max(
        26,
        ((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT,
      );
      positioned.push({ event, top, height, col, colCount });
    }
  }

  return positioned;
}

export function CalendarPane({
  selectedDate,
  onDateChange,
  viewMode,
  onViewModeChange,
  startHour,
  endHour,
  calendars,
  accountMap,
  onToggleCalendar,
  events,
  loading,
  isFocused,
  onToggleFocus,
  onNewEvent,
  onRsvp,
  onOpenExternal,
}: CalendarPaneProps) {
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(
    null,
  );
  const [showCalPicker, setShowCalPicker] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const hours = useMemo(() => {
    const arr: number[] = [];
    for (let h = startHour; h < endHour; h++) arr.push(h);
    return arr;
  }, [startHour, endHour]);

  const visibleDays = useMemo(() => {
    const count = viewMode === 'threeDay' ? 3 : 1;
    return Array.from({ length: count }, (_, idx) => {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() + idx);
      return d;
    });
  }, [selectedDate, viewMode]);

  const stepDate = (delta: number) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + (viewMode === 'threeDay' ? delta * 3 : delta));
    onDateChange(next);
  };

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowTop = ((nowMinutes - startHour * 60) / 60) * HOUR_HEIGHT;
  const showNowLine =
    nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60;

  // Group events by day for Agenda view
  const agendaDays = useMemo(() => {
    const groups: { date: Date; key: string; items: CalendarEvent[] }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(selectedDate);
      d.setDate(d.getDate() + i);
      const key = dateKey(d);
      const items = events.filter(ev => {
        if (ev.allDay) {
          return ev.start.slice(0, 10) <= key && ev.end.slice(0, 10) > key;
        }
        return isSameDay(new Date(ev.start), d);
      });
      if (items.length > 0 || i === 0) {
        groups.push({ date: d, key, items });
      }
    }
    return groups;
  }, [events, selectedDate]);

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      {/* Pane Header */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-zinc-200/80 px-3 dark:border-zinc-800/80">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-blue-500" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Calendar
          </h2>
        </div>

        <div className="flex items-center gap-1">
          {/* Calendar Layer Filter */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowCalPicker(v => !v)}
              className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              title="Filter Calendars"
            >
              <Layers className="h-3.5 w-3.5" />
            </button>
            {showCalPicker && (
              <div className="absolute right-0 top-8 z-30 w-60 rounded-xl border border-zinc-200 bg-white p-2 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                <div className="mb-1.5 flex items-center justify-between px-1.5">
                  <span className="text-[11px] font-semibold text-zinc-500">
                    Calendars
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCalPicker(false)}
                    className="text-zinc-400 hover:text-zinc-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                {calendars.map(cal => {
                  const key = calendarKey(cal.accountId, cal.id);
                  const acc = accountMap.get(cal.accountId);
                  return (
                    <label
                      key={key}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="checkbox"
                          checked={cal.selected}
                          onChange={() =>
                            onToggleCalendar(cal.accountId, cal.id)
                          }
                          className="rounded"
                        />
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cal.backgroundColor }}
                        />
                        <span className="truncate text-zinc-800 dark:text-zinc-200">
                          {cal.summary}
                        </span>
                      </div>
                      {accountMap.size > 1 && acc && (
                        <span className="shrink-0 text-[10px] text-zinc-400">
                          {acc.label}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onNewEvent}
            className="flex items-center gap-1 rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            title="New Event"
          >
            <Plus className="h-3 w-3" />
            <span>Event</span>
          </button>

          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            title={isFocused ? 'Restore Split View' : 'Maximize Calendar'}
          >
            {isFocused ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Sub-header: Date Controls & View Mode */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-200/80 bg-zinc-50/60 px-3 py-2 dark:border-zinc-800/80 dark:bg-zinc-900/40">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onDateChange(new Date())}
            className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => stepDate(-1)}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => stepDate(1)}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <span className="ml-1 text-xs font-semibold text-zinc-800 dark:text-zinc-100">
            {selectedDate.toLocaleDateString([], {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
          </span>
        </div>

        <div className="flex items-center rounded-md bg-zinc-200/70 p-0.5 dark:bg-zinc-800">
          {(
            [
              { id: 'day', label: 'Day' },
              { id: 'threeDay', label: '3-Day' },
              { id: 'agenda', label: 'Agenda' },
            ] as const
          ).map(v => (
            <button
              key={v.id}
              type="button"
              onClick={() => onViewModeChange(v.id)}
              className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                viewMode === v.id
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Calendar Body */}
      {loading && events.length === 0 ? (
        <div className="flex flex-1 items-center justify-center text-xs text-zinc-400">
          Loading schedule...
        </div>
      ) : viewMode === 'agenda' ? (
        <div className="flex-1 space-y-4 overflow-y-auto p-3">
          {agendaDays.map(group => {
            const today = isSameDay(group.date, now);
            return (
              <div key={group.key}>
                <div className="mb-1.5 flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      today
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {today
                      ? 'Today'
                      : group.date.toLocaleDateString([], {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                        })}
                  </span>
                  <div className="h-px flex-1 bg-zinc-200/70 dark:bg-zinc-800" />
                </div>

                {group.items.length === 0 ? (
                  <p className="py-2 text-xs text-zinc-400">
                    No events scheduled.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {group.items.map(ev => {
                      const acc = accountMap.get(ev.accountId);
                      return (
                        <div
                          key={`${ev.accountId}:${ev.id}`}
                          onClick={() => setSelectedEvent(ev)}
                          className="group flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-white px-3 py-2 transition-colors hover:border-blue-400/70 dark:border-zinc-800 dark:bg-zinc-900/70"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-8 w-1 shrink-0 rounded-full"
                              style={{ backgroundColor: ev.color }}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                  {ev.title}
                                </p>
                                {accountMap.size > 1 && acc && (
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-1.5 py-0.2 text-[9.5px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                    <span
                                      className="h-1.5 w-1.5 rounded-full"
                                      style={{ backgroundColor: acc.color }}
                                    />
                                    {acc.label}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                {ev.allDay
                                  ? 'All day'
                                  : formatTimeRange(ev.start, ev.end)}
                                {ev.location ? ` · ${ev.location}` : ''}
                              </p>
                            </div>
                          </div>
                          {ev.meetLink && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                onOpenExternal(ev.meetLink!);
                              }}
                              className="flex shrink-0 items-center gap-1 rounded-md bg-emerald-600/15 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-400 dark:hover:text-white"
                            >
                              <Video className="h-3 w-3" />
                              Join
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Day Headers + All-Day Row */}
          <div className="shrink-0 border-b border-zinc-200/80 bg-white pl-12 dark:border-zinc-800/80 dark:bg-zinc-950">
            <div
              className="grid"
              style={{
                gridTemplateColumns: `repeat(${visibleDays.length}, minmax(0, 1fr))`,
              }}
            >
              {visibleDays.map(day => {
                const key = dateKey(day);
                const today = isSameDay(day, now);
                const allDayEvents = events.filter(
                  ev =>
                    ev.allDay &&
                    ev.start.slice(0, 10) <= key &&
                    ev.end.slice(0, 10) > key,
                );
                return (
                  <div
                    key={key}
                    className="border-l border-zinc-100 px-2 py-1.5 dark:border-zinc-900"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium uppercase text-zinc-400">
                        {day.toLocaleDateString([], { weekday: 'short' })}
                      </span>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                          today
                            ? 'bg-blue-600 text-white'
                            : 'text-zinc-700 dark:text-zinc-200'
                        }`}
                      >
                        {day.getDate()}
                      </span>
                    </div>
                    {allDayEvents.length > 0 && (
                      <div className="mt-1 space-y-1">
                        {allDayEvents.map(ev => (
                          <button
                            key={`${ev.accountId}:${ev.id}`}
                            type="button"
                            onClick={() => setSelectedEvent(ev)}
                            style={{ backgroundColor: ev.color }}
                            className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-semibold text-white"
                          >
                            {ev.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scrollable Timeline Grid */}
          <div className="flex-1 overflow-y-auto">
            <div
              className="relative flex"
              style={{ height: `${hours.length * HOUR_HEIGHT}px` }}
            >
              {/* Left Hour Axis */}
              <div className="w-12 shrink-0 select-none">
                {hours.map(hour => (
                  <div
                    key={hour}
                    style={{ height: `${HOUR_HEIGHT}px` }}
                    className="relative pr-2 text-right"
                  >
                    <span className="-top-2 relative text-[10px] font-medium text-zinc-400">
                      {formatHour(hour)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Day Columns */}
              <div
                className="relative grid flex-1"
                style={{
                  gridTemplateColumns: `repeat(${visibleDays.length}, minmax(0, 1fr))`,
                }}
              >
                {visibleDays.map(day => {
                  const key = dateKey(day);
                  const today = isSameDay(day, now);
                  const timedEvents = events.filter(
                    ev => !ev.allDay && isSameDay(new Date(ev.start), day),
                  );
                  const positioned = layoutDayEvents(
                    timedEvents,
                    startHour,
                    endHour,
                  );

                  return (
                    <div
                      key={key}
                      className="relative border-l border-zinc-200/70 dark:border-zinc-800/80"
                    >
                      {/* Horizontal Hour Lines */}
                      {hours.map(h => (
                        <div
                          key={h}
                          style={{ height: `${HOUR_HEIGHT}px` }}
                          className="border-b border-zinc-100 dark:border-zinc-900"
                        />
                      ))}

                      {/* Current Time Indicator */}
                      {today && showNowLine && (
                        <div
                          style={{ top: `${nowTop}px` }}
                          className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                        >
                          <span className="-ml-1 h-2 w-2 rounded-full bg-red-500" />
                          <div className="h-[1.5px] flex-1 bg-red-500" />
                        </div>
                      )}

                      {/* Event Blocks */}
                      {positioned.map(({ event, top, height, col, colCount }) => {
                        const widthPct = 100 / colCount;
                        const leftPct = col * widthPct;
                        const isPending =
                          event.selfResponseStatus === 'needsAction';
                        return (
                          <div
                            key={`${event.accountId}:${event.id}`}
                            onClick={() => setSelectedEvent(event)}
                            style={{
                              top: `${top + 1}px`,
                              height: `${height - 2}px`,
                              left: `calc(${leftPct}% + 3px)`,
                              width: `calc(${widthPct}% - 6px)`,
                              backgroundColor: isPending
                                ? 'transparent'
                                : `${event.color}22`,
                              borderLeft: `3px solid ${event.color}`,
                              borderColor: isPending ? event.color : undefined,
                            }}
                            className={`absolute z-10 cursor-pointer overflow-hidden rounded-md px-2 py-1 text-left transition-all hover:brightness-95 dark:hover:brightness-110 ${
                              isPending ? 'border border-dashed' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <p className="truncate text-[11.5px] font-semibold leading-tight text-zinc-900 dark:text-zinc-50">
                                {event.title}
                              </p>
                              {event.meetLink && height >= 36 && (
                                <button
                                  type="button"
                                  onClick={e => {
                                    e.stopPropagation();
                                    onOpenExternal(event.meetLink!);
                                  }}
                                  className="shrink-0 rounded bg-emerald-600 p-0.5 text-white hover:bg-emerald-500"
                                  title="Join Google Meet"
                                >
                                  <Video className="h-2.5 w-2.5" />
                                </button>
                              )}
                            </div>
                            {height >= 38 && (
                              <p className="mt-0.5 truncate text-[10px] text-zinc-600 dark:text-zinc-300">
                                {formatTimeRange(event.start, event.end)}
                              </p>
                            )}
                            {height >= 58 && event.location && (
                              <p className="mt-0.5 truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                                {event.location}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Event Detail Slide-up Drawer */}
      {selectedEvent && (
        <div className="absolute inset-x-3 bottom-3 z-30 rounded-xl border border-zinc-200 bg-white/95 p-3.5 shadow-2xl backdrop-blur-md dark:border-zinc-700 dark:bg-zinc-900/95">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span
                className="mt-1 h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: selectedEvent.color }}
              />
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  {selectedEvent.title}
                </h3>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  <Clock className="h-3 w-3" />
                  <span>
                    {selectedEvent.allDay
                      ? 'All day'
                      : formatTimeRange(selectedEvent.start, selectedEvent.end)}
                  </span>
                  {accountMap.size > 1 &&
                    accountMap.get(selectedEvent.accountId) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-1.5 py-0.2 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: accountMap.get(
                              selectedEvent.accountId,
                            )?.color,
                          }}
                        />
                        {accountMap.get(selectedEvent.accountId)?.label} ·{' '}
                        {selectedEvent.calendarName}
                      </span>
                    )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedEvent(null)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {selectedEvent.location && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
              <span>{selectedEvent.location}</span>
            </p>
          )}

          {selectedEvent.description && (
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
              {selectedEvent.description}
            </p>
          )}

          {selectedEvent.attendees && selectedEvent.attendees.length > 0 && (
            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {selectedEvent.attendees
                  .map(a => a.displayName || a.email)
                  .join(', ')}
              </span>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
            {/* RSVP Buttons */}
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'accepted', label: 'Yes', Icon: Check },
                  { id: 'tentative', label: 'Maybe', Icon: HelpCircle },
                  { id: 'declined', label: 'No', Icon: X },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = selectedEvent.selfResponseStatus === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onRsvp(selectedEvent, id);
                      setSelectedEvent({
                        ...selectedEvent,
                        selfResponseStatus: id,
                      });
                    }}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              {selectedEvent.meetLink && (
                <button
                  type="button"
                  onClick={() => onOpenExternal(selectedEvent.meetLink!)}
                  className="flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500"
                >
                  <Video className="h-3.5 w-3.5" />
                  Join Meet
                </button>
              )}
              {selectedEvent.htmlLink && (
                <button
                  type="button"
                  onClick={() => onOpenExternal(selectedEvent.htmlLink!)}
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  title="Open in Google Calendar"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
