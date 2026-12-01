import { CalendarPlus, Video, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type CalendarInfo,
  calendarKey,
  type CreateEventPayload,
  type GoogleAccount,
} from '../types/hub';

interface QuickEventModalProps {
  open: boolean;
  defaultDate: Date;
  calendars: CalendarInfo[];
  accountMap: Map<string, GoogleAccount>;
  onClose: () => void;
  onCreate: (payload: CreateEventPayload) => Promise<void>;
}

export function QuickEventModal({
  open,
  defaultDate,
  calendars,
  accountMap,
  onClose,
  onCreate,
}: QuickEventModalProps) {
  const defaultCal = calendars.find(c => c.primary) ?? calendars[0];
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() =>
    defaultDate.toISOString().slice(0, 10),
  );
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:30');
  const [location, setLocation] = useState('');
  const [selectedCalKey, setSelectedCalKey] = useState(
    defaultCal ? calendarKey(defaultCal.accountId, defaultCal.id) : '',
  );
  const [addMeetLink, setAddMeetLink] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(defaultDate.toISOString().slice(0, 10));
      const cal = calendars.find(c => c.primary) ?? calendars[0];
      if (cal) {
        setSelectedCalKey(calendarKey(cal.accountId, cal.id));
      }
    }
  }, [open, defaultDate, calendars]);

  if (!open) return null;

  const showAccountPrefix = accountMap.size > 1;

  const submit = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const chosen =
        calendars.find(
          c => calendarKey(c.accountId, c.id) === selectedCalKey,
        ) ?? calendars[0];
      await onCreate({
        accountId: chosen?.accountId,
        calendarId: chosen?.id || 'primary',
        title: title.trim(),
        date,
        startTime,
        endTime,
        location: location.trim() || undefined,
        addMeetLink,
      });
      setTitle('');
      setLocation('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <CalendarPlus className="h-4 w-4 text-blue-500" />
            New Calendar Event
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Event title (e.g. Design Review)"
            autoFocus
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[10px] font-medium text-zinc-500">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-medium text-zinc-500">
                Start
              </label>
              <input
                type="time"
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-medium text-zinc-500">
                End
              </label>
              <input
                type="time"
                value={endTime}
                onChange={e => setEndTime(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          <input
            type="text"
            value={location}
            onChange={e => setLocation(e.target.value)}
            placeholder="Location (optional)"
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />

          <div className="flex items-center justify-between gap-2">
            <select
              value={selectedCalKey}
              onChange={e => setSelectedCalKey(e.target.value)}
              className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {calendars.map(c => {
                const key = calendarKey(c.accountId, c.id);
                const acc = accountMap.get(c.accountId);
                return (
                  <option key={key} value={key}>
                    {showAccountPrefix && acc
                      ? `${acc.label} — ${c.summary}`
                      : c.summary}
                  </option>
                );
              })}
            </select>

            <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={addMeetLink}
                onChange={e => setAddMeetLink(e.target.checked)}
              />
              <Video className="h-3.5 w-3.5 text-emerald-500" />
              Google Meet
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving || !title.trim()}
            onClick={() => void submit()}
            className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
          >
            {saving ? 'Saving...' : 'Create Event'}
          </button>
        </div>
      </div>
    </div>
  );
}
