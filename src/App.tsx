import { AlertCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarPane } from './components/CalendarPane';
import { ChatPane } from './components/ChatPane';
import { CommandPalette } from './components/CommandPalette';
import { ComposeModal } from './components/ComposeModal';
import { MailPane } from './components/MailPane';
import { QuickEventModal } from './components/QuickEventModal';
import { ResizableSplit } from './components/ResizableSplit';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { useHubData } from './hooks/useHubData';
import type { PaneId } from './types/hub';

export default function App() {
  const hub = useHubData();
  const [composeOpen, setComposeOpen] = useState(false);
  const [quickEventOpen, setQuickEventOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'layout' | 'google'>('layout');

  const openSettings = useCallback((tab: 'layout' | 'google' = 'layout') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  const openExternal = useCallback((url: string) => {
    if (window.centralHub) {
      void window.centralHub.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }, []);

  const togglePane = useCallback(
    (pane: PaneId) => {
      hub.updatePrefs(prev => {
        if (prev.focusedPane) {
          return {
            ...prev,
            focusedPane: prev.focusedPane === pane ? null : pane,
          };
        }
        const currentlyVisible = Object.values(prev.visiblePanes).filter(
          Boolean,
        ).length;
        if (prev.visiblePanes[pane] && currentlyVisible <= 1) {
          return prev;
        }
        return {
          ...prev,
          visiblePanes: {
            ...prev.visiblePanes,
            [pane]: !prev.visiblePanes[pane],
          },
        };
      });
    },
    [hub],
  );

  const toggleFocus = useCallback(
    (pane: PaneId) => {
      hub.updatePrefs(prev => ({
        ...prev,
        focusedPane: prev.focusedPane === pane ? null : pane,
      }));
    },
    [hub],
  );

  const applyPreset = useCallback(
    (preset: 'all' | 'mailCal' | 'mailChat' | 'calChat') => {
      const map = {
        all: { mail: true, calendar: true, chat: true },
        mailCal: { mail: true, calendar: true, chat: false },
        mailChat: { mail: true, calendar: false, chat: true },
        calChat: { mail: false, calendar: true, chat: true },
      };
      hub.updatePrefs({
        focusedPane: null,
        visiblePanes: map[preset],
      });
    },
    [hub],
  );

  const cycleTheme = useCallback(() => {
    const order = ['system', 'light', 'dark'] as const;
    const next = order[(order.indexOf(hub.prefs.theme) + 1) % order.length];
    hub.updatePrefs({ theme: next });
  }, [hub]);

  const handleAddAccountFromMenu = useCallback(() => {
    if (hub.authStatus.hasCredentials) {
      void hub.signInGoogle().then(res => {
        if (!res.ok) {
          openSettings('google');
        }
      });
    } else {
      openSettings('google');
    }
  }, [hub, openSettings]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(v => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        hub.cycleAccountFilter();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        setSettingsTab('layout');
        setSettingsOpen(v => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '0') {
        e.preventDefault();
        applyPreset('all');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '1') {
        e.preventDefault();
        toggleFocus('mail');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '2') {
        e.preventDefault();
        toggleFocus('calendar');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '3') {
        e.preventDefault();
        toggleFocus('chat');
        return;
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
        setComposeOpen(false);
        setQuickEventOpen(false);
        setSettingsOpen(false);
        return;
      }
      if (!inInput && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setComposeOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyPreset, toggleFocus, hub]);

  const activePanes = useMemo(() => {
    if (hub.prefs.focusedPane) return [hub.prefs.focusedPane];
    return hub.prefs.paneOrder.filter(id => hub.prefs.visiblePanes[id]);
  }, [hub.prefs.focusedPane, hub.prefs.paneOrder, hub.prefs.visiblePanes]);

  const showAccountBadges =
    hub.activeAccountFilter === 'all' && hub.accounts.length > 1;

  const defaultComposeAccountId =
    hub.activeAccountFilter !== 'all'
      ? hub.activeAccountFilter
      : hub.accounts[0]?.id;

  const renderPane = (pane: PaneId) => {
    if (pane === 'mail') {
      return (
        <MailPane
          emails={hub.emails}
          accountMap={hub.accountMap}
          showAccountBadges={showAccountBadges}
          filter={hub.mailFilter}
          onFilterChange={hub.setMailFilter}
          query={hub.mailQuery}
          onQueryChange={hub.setMailQuery}
          selectedThreadId={hub.selectedThreadId}
          selectedThread={hub.selectedThread}
          onSelectThread={(id, accountId) =>
            void hub.selectThread(id, accountId)
          }
          loading={hub.loadingMail}
          loadingMore={hub.loadingMoreMail}
          hasMore={hub.hasMoreMail}
          onLoadMore={() => void hub.loadMoreMail()}
          loadingThread={hub.loadingThread}
          density={hub.prefs.density}
          isFocused={hub.prefs.focusedPane === 'mail'}
          onToggleFocus={() => toggleFocus('mail')}
          onCompose={() => setComposeOpen(true)}
          onModify={(email, action) => void hub.modifyEmailAction(email, action)}
          onSendReply={hub.sendEmailAction}
          onOpenExternal={openExternal}
        />
      );
    }

    if (pane === 'calendar') {
      return (
        <CalendarPane
          selectedDate={hub.selectedDate}
          onDateChange={hub.setSelectedDate}
          viewMode={hub.prefs.calendarView}
          onViewModeChange={v => hub.updatePrefs({ calendarView: v })}
          startHour={hub.prefs.calendarStartHour}
          endHour={hub.prefs.calendarEndHour}
          calendars={hub.calendars}
          accountMap={hub.accountMap}
          onToggleCalendar={hub.toggleCalendarSelection}
          events={hub.events}
          loading={hub.loadingCalendar}
          isFocused={hub.prefs.focusedPane === 'calendar'}
          onToggleFocus={() => toggleFocus('calendar')}
          onNewEvent={() => setQuickEventOpen(true)}
          onRsvp={(ev, status) => void hub.rsvpEventAction(ev, status)}
          onOpenExternal={openExternal}
        />
      );
    }

    return (
      <ChatPane
        mode={hub.prefs.chatMode}
        chatUrl={hub.prefs.chatUrl}
        accounts={hub.accounts}
        activeChatAccountId={hub.activeChatAccountId}
        onSelectChatAccount={hub.setActiveChatAccountId}
        onModeChange={mode => hub.updatePrefs({ chatMode: mode })}
        isFocused={hub.prefs.focusedPane === 'chat'}
        onToggleFocus={() => toggleFocus('chat')}
        onOpenExternal={openExternal}
      />
    );
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <TopBar
        prefs={hub.prefs}
        isLiveGoogle={hub.isLiveGoogle}
        accounts={hub.accounts}
        activeAccountFilter={hub.activeAccountFilter}
        unreadCount={hub.unreadCount}
        unreadByAccount={hub.unreadByAccount}
        events={hub.events}
        syncing={hub.loadingMail || hub.loadingCalendar}
        onSelectAccountFilter={hub.setActiveAccountFilter}
        onAddAccount={handleAddAccountFromMenu}
        onManageAccounts={() => openSettings('google')}
        onTogglePane={togglePane}
        onApplyPreset={applyPreset}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenSettings={() => openSettings('layout')}
        onRefresh={() => void hub.refreshAll()}
        onCycleTheme={cycleTheme}
        onOpenExternal={openExternal}
      />

      {hub.syncError && (
        <div className="flex shrink-0 items-center justify-between bg-red-600 px-4 py-1.5 text-xs text-white">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5" />
            <span>{hub.syncError}</span>
          </div>
          <button
            type="button"
            onClick={() => openSettings('google')}
            className="rounded bg-white/20 px-2 py-0.5 text-[11px] font-medium hover:bg-white/30"
          >
            Check Connection
          </button>
        </div>
      )}

      <main className="flex min-h-0 flex-1 overflow-hidden">
        <ResizableSplit
          panes={activePanes}
          sizes={hub.prefs.paneSizes}
          onResize={paneSizes => hub.updatePrefs({ paneSizes })}
          renderPane={renderPane}
        />
      </main>

      {/* Modals */}
      <ComposeModal
        open={composeOpen}
        accounts={hub.accounts}
        defaultAccountId={defaultComposeAccountId}
        onClose={() => setComposeOpen(false)}
        onSend={hub.sendEmailAction}
      />

      <QuickEventModal
        open={quickEventOpen}
        defaultDate={hub.selectedDate}
        calendars={hub.calendars}
        accountMap={hub.accountMap}
        onClose={() => setQuickEventOpen(false)}
        onCreate={hub.createEventAction}
      />

      <CommandPalette
        open={commandOpen}
        emails={hub.emails}
        events={hub.events}
        accounts={hub.accounts}
        accountMap={hub.accountMap}
        onClose={() => setCommandOpen(false)}
        onSelectEmail={(threadId, accountId) => {
          hub.updatePrefs(prev => ({
            ...prev,
            visiblePanes: { ...prev.visiblePanes, mail: true },
          }));
          void hub.selectThread(threadId, accountId);
        }}
        onSelectAccountFilter={hub.setActiveAccountFilter}
        onOpenExternal={openExternal}
        onCompose={() => setComposeOpen(true)}
        onNewEvent={() => setQuickEventOpen(true)}
        onOpenSettings={() => openSettings('google')}
        onRefresh={() => void hub.refreshAll()}
        onShowAllPanes={() => applyPreset('all')}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        prefs={hub.prefs}
        authStatus={hub.authStatus}
        onClose={() => setSettingsOpen(false)}
        onUpdatePrefs={hub.updatePrefs}
        onSaveCredentials={hub.saveCredentials}
        onImportCredentialsFile={hub.importCredentialsFile}
        onSignInGoogle={hub.signInGoogle}
        onSignOutGoogle={hub.signOutGoogle}
        onUpdateAccountMeta={hub.updateAccountMeta}
        onOpenExternal={openExternal}
      />

      {/* Toast Notification */}
      {hub.toast && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-xl dark:bg-zinc-100 dark:text-zinc-900">
          {hub.toast}
        </div>
      )}
    </div>
  );
}
