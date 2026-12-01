import {
  Calendar,
  Check,
  ChevronDown,
  Command,
  Layers,
  LayoutGrid,
  Mail,
  MessageSquare,
  Moon,
  Plus,
  RefreshCw,
  Settings,
  Sun,
  Video,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CalendarEvent,
  GoogleAccount,
  LayoutPreferences,
  PaneId,
} from '../types/hub';

interface TopBarProps {
  prefs: LayoutPreferences;
  isLiveGoogle: boolean;
  accounts: GoogleAccount[];
  activeAccountFilter: 'all' | string;
  unreadCount: number;
  unreadByAccount: Record<string, number>;
  events: CalendarEvent[];
  syncing: boolean;
  onSelectAccountFilter: (next: 'all' | string) => void;
  onAddAccount: () => void;
  onManageAccounts: () => void;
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
  isLiveGoogle,
  accounts,
  activeAccountFilter,
  unreadCount,
  unreadByAccount,
  events,
  syncing,
  onSelectAccountFilter,
  onAddAccount,
  onManageAccounts,
  onTogglePane,
  onApplyPreset,
  onOpenCommandPalette,
  onOpenSettings,
  onRefresh,
  onCycleTheme,
  onOpenExternal,
}: TopBarProps) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  const activeAccount = useMemo(
    () =>
      activeAccountFilter === 'all'
        ? null
        : (accounts.find(a => a.id === activeAccountFilter) ?? null),
    [accounts, activeAccountFilter],
  );

  const totalUnreadAll = useMemo(
    () => Object.values(unreadByAccount).reduce((s, n) => s + n, 0),
    [unreadByAccount],
  );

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
    <header className="app-drag relative z-30 flex h-11 shrink-0 items-center justify-between border-b border-zinc-200/80 bg-zinc-100/90 pl-20 pr-3 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-900/90">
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

      {/* Right: Command Palette, Account Switcher, Refresh, Theme, Settings */}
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

        {/* Account Switcher Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setAccountMenuOpen(v => !v)}
            className="flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-zinc-800 shadow-sm transition-colors hover:border-zinc-300 hover:bg-white dark:border-zinc-700/80 dark:bg-zinc-800/90 dark:text-zinc-100 dark:hover:bg-zinc-800"
            title="Switch Google Account or Unified View (⇧⌘A)"
          >
            {activeAccount ? (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: activeAccount.color }}
              />
            ) : (
              <span className="flex items-center -space-x-1">
                {accounts.slice(0, 3).map(acc => (
                  <span
                    key={acc.id}
                    className="h-2 w-2 rounded-full ring-1 ring-white dark:ring-zinc-800"
                    style={{ backgroundColor: acc.color }}
                  />
                ))}
              </span>
            )}
            <span className="max-w-[120px] truncate">
              {activeAccount
                ? activeAccount.label
                : accounts.length > 1
                  ? `All (${accounts.length})`
                  : accounts[0]?.label || 'Account'}
            </span>
            {!isLiveGoogle && (
              <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                Demo
              </span>
            )}
            <ChevronDown className="h-3 w-3 text-zinc-400" />
          </button>

          {accountMenuOpen && (
            <div className="absolute right-0 top-9 z-50 w-72 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-zinc-100 px-3 py-2 dark:border-zinc-800">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  {isLiveGoogle ? 'Google Accounts' : 'Demo Accounts'}
                </span>
                <kbd className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-400 dark:bg-zinc-800">
                  ⇧⌘A
                </kbd>
              </div>

              <div className="p-1.5">
                {accounts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectAccountFilter('all');
                      setAccountMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      activeAccountFilter === 'all'
                        ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-100'
                        : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                        <Layers className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold">
                          All Accounts (Unified)
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Combine Mail &amp; Calendar across {accounts.length}{' '}
                          accounts
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {totalUnreadAll > 0 && (
                        <span className="rounded-full bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                          {totalUnreadAll}
                        </span>
                      )}
                      {activeAccountFilter === 'all' && (
                        <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      )}
                    </div>
                  </button>
                )}

                <div className="mt-1 space-y-0.5">
                  {accounts.map(acc => {
                    const selected = activeAccountFilter === acc.id;
                    const accUnread = unreadByAccount[acc.id] ?? 0;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          onSelectAccountFilter(acc.id);
                          setAccountMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                          selected
                            ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-100'
                            : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {acc.picture ? (
                            <img
                              src={acc.picture}
                              alt={acc.name}
                              className="h-7 w-7 shrink-0 rounded-full object-cover ring-2"
                              style={{ borderColor: acc.color }}
                            />
                          ) : (
                            <div
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                              style={{ backgroundColor: acc.color }}
                            >
                              {acc.label.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{ backgroundColor: acc.color }}
                              />
                              <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                {acc.label}
                              </p>
                            </div>
                            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                              {acc.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {accUnread > 0 && (
                            <span className="rounded-full bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                              {accUnread}
                            </span>
                          )}
                          {selected && (
                            <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-zinc-100 bg-zinc-50/70 p-1.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    onAddAccount();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isLiveGoogle
                    ? 'Add Another Google Account'
                    : 'Connect Live Google Account'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    onManageAccounts();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Manage Accounts &amp; Labels
                </button>
              </div>
            </div>
          )}
        </div>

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
