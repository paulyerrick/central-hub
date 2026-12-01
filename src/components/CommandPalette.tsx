import {
  Calendar,
  LayoutGrid,
  Mail,
  PenSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Video,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CalendarEvent, EmailMessage } from '../types/hub';

interface CommandPaletteProps {
  open: boolean;
  emails: EmailMessage[];
  events: CalendarEvent[];
  onClose: () => void;
  onSelectEmail: (threadId: string) => void;
  onOpenExternal: (url: string) => void;
  onCompose: () => void;
  onNewEvent: () => void;
  onOpenSettings: () => void;
  onRefresh: () => void;
  onShowAllPanes: () => void;
}

export function CommandPalette({
  open,
  emails,
  events,
  onClose,
  onSelectEmail,
  onOpenExternal,
  onCompose,
  onNewEvent,
  onOpenSettings,
  onRefresh,
  onShowAllPanes,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const q = query.trim().toLowerCase();

  const matchingEmails = useMemo(() => {
    if (!q) return emails.slice(0, 4);
    return emails
      .filter(
        e =>
          e.subject.toLowerCase().includes(q) ||
          e.fromName.toLowerCase().includes(q) ||
          e.snippet.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [emails, q]);

  const matchingEvents = useMemo(() => {
    if (!q) return events.slice(0, 4);
    return events
      .filter(
        ev =>
          ev.title.toLowerCase().includes(q) ||
          ev.location?.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [events, q]);

  if (!open) return null;

  const actions = [
    {
      label: 'Compose New Email',
      Icon: PenSquare,
      run: () => {
        onClose();
        onCompose();
      },
    },
    {
      label: 'Create Calendar Event',
      Icon: Plus,
      run: () => {
        onClose();
        onNewEvent();
      },
    },
    {
      label: 'Show All 3 Panes (Mail + Calendar + Chat)',
      Icon: LayoutGrid,
      run: () => {
        onShowAllPanes();
        onClose();
      },
    },
    {
      label: 'Sync Gmail & Calendar',
      Icon: RefreshCw,
      run: () => {
        onRefresh();
        onClose();
      },
    },
    {
      label: 'Customize Layout & Google Connection',
      Icon: Settings,
      run: () => {
        onClose();
        onOpenSettings();
      },
    },
  ].filter(a => !q || a.label.toLowerCase().includes(q));

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search emails, calendar events, or run an action..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
          />
          <kbd className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[420px] space-y-3 overflow-y-auto p-3">
          {actions.length > 0 && (
            <div>
              <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Quick Actions
              </p>
              {actions.map(({ label, Icon, run }) => (
                <button
                  key={label}
                  type="button"
                  onClick={run}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Icon className="h-3.5 w-3.5 text-zinc-400" />
                  {label}
                </button>
              ))}
            </div>
          )}

          {matchingEmails.length > 0 && (
            <div>
              <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Gmail
              </p>
              {matchingEmails.map(email => (
                <button
                  key={email.id}
                  type="button"
                  onClick={() => {
                    onSelectEmail(email.threadId);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-red-500" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        {email.subject}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {email.fromName}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {matchingEvents.length > 0 && (
            <div>
              <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Calendar
              </p>
              {matchingEvents.map(ev => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        {ev.title}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {ev.allDay
                          ? 'All day'
                          : new Date(ev.start).toLocaleString([], {
                              weekday: 'short',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                      </p>
                    </div>
                  </div>
                  {ev.meetLink && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenExternal(ev.meetLink!);
                        onClose();
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-500"
                    >
                      <Video className="h-3 w-3" />
                      Join
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
