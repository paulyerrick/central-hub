import {
  Calendar,
  Command,
  LayoutGrid,
  Mail,
  MessageSquare,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Video,
} from 'lucide-react';
import { useMemo } from 'react';
import type {
  CalendarEvent,
  GoogleAuthStatus,
  LayoutPreferences,
  PaneId,
} from '../types/hub';

interface TopBarProps {
  prefs: LayoutPreferences;
  authStatus: GoogleAuthStatus;
  isLiveGoogle: boolean;
  unreadCount: number;
  events: CalendarEvent[];
  syncing: boolean;
  onTogglePane: (pane: PaneId) => void;
  onApplyPreset: (preset: 'all' | 'mailCal' | 'mailChat' | 'calChat') => void;
  onOpenCommandPalette: () => void;
  onOpenSettings: () => void;
  onRefresh: () => void;
  onCycleTheme: () => void;
  onOpenExternal: (url: string) => void;
}

export function TopBar({
  prefs,
  authStatus,
  isLiveGoogle,
  unreadCount,
  events,
  syncing,
  onTogglePane,
  onApplyPreset,
  onOpenCommandPalette,
  onOpenSettings,
  onRefresh,
  onCycleTheme,
  onOpenExternal,
}: TopBarProps) {
  const nextEvent = useMemo(() => {
    const now = Date.now();
    const upcoming = events
      .filter(ev => !ev.allDay && new Date(ev.end).getTime() > now)
      .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
    const next = upcoming[0];
    if (!next) return null;

    const startMs = new Date(next.start).getTime();
    const diffMin = Math.round((startMs - now) / 60_000);
    let label = '';
    if (diffMin <= 0) {
      label = 'Now';
    } else if (diffMin < 60) {
      label = `in ${diffMin}m`;
    } else if (diffMin < 60 * 12) {
      const h = Math.floor(diffMin / 60);
      const m = diffMin % 60;
      label = m > 0 ? `in ${h}h ${m}m` : `in ${h}h`;
    } else {
      return null;
    }
    return { event: next, label, live: diffMin <= 0 };
  }, [events]);

  const paneButton = (
    id: PaneId,
    label: string,
    Icon: typeof Mail,
    badge?: number,
  ) => {
    const active = prefs.focusedPane
      ? prefs.focusedPane === id
      : prefs.visiblePanes[id];
    return (
      <button
        key={id}
        type="button"
        onClick={() => onTogglePane(id)}
        title={`Toggle ${label}`}
        className={`app-no-drag flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
          active
            ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900'
            : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
        }`}
      >
        <Icon className="h-3.5 w-3.5" />
        <span>{label}</span>
        {badge !== undefined && badge > 0 && (
          <span
            className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
              active
                ? 'bg-blue-500 text-white dark:bg-blue-600'
                : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
            }`}
          >
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <header className="app-drag flex h-11 shrink-0 items-center justify-between border-b border-zinc-200/80 bg-zinc-100/90 pl-20 pr-3 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/90">
      {/* Left: Brand & Pane Toggles */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600 text-white shadow-sm">
            <LayoutGrid className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Central Hub
          </span>
        </div>

        <div className="h-4 w-px bg-zinc-300 dark:bg-zinc-700" />

        <div className="app-no-drag flex items-center gap-1 rounded-lg bg-zinc-200/70 p-0.5 dark:bg-zinc-800/80">
          {paneButton('mail', 'Mail', Mail, unreadCount)}
          {paneButton('calendar', 'Calendar', Calendar)}
          {paneButton('chat', 'Chat', MessageSquare)}
        </div>

        <div className="app-no-drag hidden items-center gap-1 lg:flex">
          <button
            type="button"
            onClick={() => onApplyPreset('all')}
            className="rounded px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            title="Show all 3 panes (Cmd+0)"
          >
            All 3
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('mailCal')}
            className="rounded px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            Mail + Cal
          </button>
          <button
            type="button"
            onClick={() => onApplyPreset('mailChat')}
            className="rounded px-2 py-1 text-[11px] font-medium text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            Mail + Chat
          </button>
        </div>
      </div>

      {/* Center: Next Up Meeting Pill */}
      {prefs.showNextUpBanner && nextEvent && (
        <div className="app-no-drag hidden max-w-md items-center gap-2 rounded-full border border-zinc-200/90 bg-white/90 px-3 py-1 text-xs shadow-sm dark:border-zinc-700/80 dark:bg-zinc-800/90 xl:flex">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              nextEvent.live ? 'animate-pulse bg-emerald-500' : 'bg-blue-500'
            }`}
          />
          <span className="truncate font-medium text-zinc-800 dark:text-zinc-100">
            {nextEvent.event.title}
          </span>
          <span className="shrink-0 text-[11px] text-zinc-500 dark:text-zinc-400">
            {nextEvent.label}
          </span>
          {nextEvent.event.meetLink && (
            <button
              type="button"
              onClick={() => onOpenExternal(nextEvent.event.meetLink!)}
              className="ml-1 flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500"
            >
              <Video className="h-2.5 w-2.5" />
              Join
            </button>
          )}
        </div>
      )}

      {/* Right: Command Palette, Account Pill, Refresh, Theme, Settings */}
      <div className="app-no-drag flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-1.5 rounded-md border border-zinc-200/90 bg-white/80 px-2.5 py-1 text-xs text-zinc-500 hover:border-zinc-300 hover:text-zinc-800 dark:border-zinc-700/80 dark:bg-zinc-800/70 dark:text-zinc-400 dark:hover:text-zinc-100"
          title="Command Palette (Cmd+K)"
        >
          <Command className="h-3 w-3" />
          <span className="hidden sm:inline">Search</span>
          <kbd className="rounded bg-zinc-100 px-1 text-[10px] text-zinc-500 dark:bg-zinc-700 dark:text-zinc-300">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
            isLiveGoogle
              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-emerald-900/70'
              : 'bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:hover:bg-amber-900/70'
          }`}
          title={
            isLiveGoogle
              ? `Connected to ${authStatus.profile?.email}`
              : 'Running in Demo Mode — click to connect Google Workspace'
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isLiveGoogle ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span>
            {isLiveGoogle
              ? authStatus.profile?.email?.split('@')[0] || 'Google Live'
              : 'Demo Mode'}
          </span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          title="Refresh Gmail & Calendar (Cmd+R)"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onCycleTheme}
          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          title={`Theme: ${prefs.theme} (click to switch)`}
        >
          {prefs.theme === 'dark' ? (
            <Moon className="h-3.5 w-3.5" />
          ) : (
            <Sun className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          title="Customize Layout & Google Connection (Cmd+,)"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
