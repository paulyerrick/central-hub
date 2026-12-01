import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_ACCOUNTS,
  DEMO_CALENDARS,
  DEMO_EMAILS,
  DEMO_EVENTS,
  DEMO_THREADS,
} from '../data/demoData';
import {
  type CalendarEvent,
  type CalendarInfo,
  calendarKey,
  type CreateEventPayload,
  type EmailMessage,
  type EmailThread,
  type GoogleAccount,
  type GoogleAuthStatus,
  type LayoutPreferences,
  type MailFilter,
  type SendEmailPayload,
} from '../types/hub';

export const DEFAULT_PREFS: LayoutPreferences = {
  paneOrder: ['mail', 'calendar', 'chat'],
  visiblePanes: { mail: true, calendar: true, chat: true },
  paneSizes: { mail: 38, calendar: 30, chat: 32 },
  focusedPane: null,
  theme: 'system',
  density: 'comfortable',
  showNextUpBanner: true,
  calendarView: 'day',
  calendarStartHour: 7,
  calendarEndHour: 20,
  showDeclinedEvents: false,
  chatMode: 'live',
  chatUrl: 'https://chat.google.com',
  dataSource: 'demo',
  refreshIntervalMinutes: 2,
  activeAccountFilter: 'all',
  activeChatAccountId: null,
};

const LOCAL_PREFS_KEY = 'central-hub-prefs-v1';

export function useHubData() {
  const [prefs, setPrefsState] = useState<LayoutPreferences>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  const [authStatus, setAuthStatus] = useState<GoogleAuthStatus>({
    connected: false,
    hasCredentials: false,
    accounts: [],
  });

  // Mail state
  const [mailFilter, setMailFilter] = useState<MailFilter>('inbox');
  const [mailQuery, setMailQuery] = useState('');
  const [debouncedMailQuery, setDebouncedMailQuery] = useState('');
  const [demoEmails, setDemoEmails] = useState<EmailMessage[]>(DEMO_EMAILS);
  const [demoThreads, setDemoThreads] =
    useState<Record<string, EmailThread>>(DEMO_THREADS);
  const [liveEmails, setLiveEmails] = useState<EmailMessage[]>([]);
  const [mailPageTokens, setMailPageTokens] = useState<Record<string, string>>(
    {},
  );
  const [selectedThreadKey, setSelectedThreadKey] = useState<{
    accountId: string;
    threadId: string;
  } | null>(null);
  const [selectedThread, setSelectedThread] = useState<EmailThread | null>(
    null,
  );
  const [loadingMail, setLoadingMail] = useState(false);
  const [loadingMoreMail, setLoadingMoreMail] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const mailRequestIdRef = useRef(0);
  const hasPaginatedRef = useRef(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedMailQuery(mailQuery), 250);
    return () => window.clearTimeout(t);
  }, [mailQuery]);

  // Calendar state
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [calendars, setCalendars] = useState<CalendarInfo[]>(DEMO_CALENDARS);
  const [demoEvents, setDemoEvents] = useState<CalendarEvent[]>(DEMO_EVENTS);
  const [liveEvents, setLiveEvents] = useState<CalendarEvent[]>([]);
  const [loadingCalendar, setLoadingCalendar] = useState(false);

  // Global status / toast
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Load initial preferences and auth status
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (window.centralHub) {
          const [loadedPrefs, status] = await Promise.all([
            window.centralHub.getPreferences(),
            window.centralHub.getAuthStatus(),
          ]);
          if (!active) return;
          const mergedPrefs: LayoutPreferences = {
            ...DEFAULT_PREFS,
            ...loadedPrefs,
            dataSource:
              status.connected && loadedPrefs.dataSource === 'google'
                ? 'google'
                : status.connected
                  ? loadedPrefs.dataSource
                  : 'demo',
          };
          setPrefsState(mergedPrefs);
          setAuthStatus({
            ...status,
            accounts: status.accounts ?? [],
          });
        } else {
          const raw = localStorage.getItem(LOCAL_PREFS_KEY);
          if (raw) {
            setPrefsState({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
          }
        }
      } catch {
        // Fallback to defaults
      } finally {
        if (active) setPrefsLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const updatePrefs = useCallback(
    (
      updater:
        | Partial<LayoutPreferences>
        | ((p: LayoutPreferences) => LayoutPreferences),
    ) => {
      setPrefsState(prev => {
        const next =
          typeof updater === 'function'
            ? updater(prev)
            : { ...prev, ...updater };
        if (window.centralHub) {
          void window.centralHub.savePreferences(next);
        } else {
          localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(next));
        }
        return next;
      });
    },
    [],
  );

  // Apply light/dark theme class to document
  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark =
        prefs.theme === 'dark' || (prefs.theme === 'system' && mq.matches);
      root.classList.toggle('dark', dark);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [prefs.theme]);

  const isLiveGoogle = prefs.dataSource === 'google' && authStatus.connected;

  // Active accounts list (Live Google accounts or Demo accounts)
  const accounts: GoogleAccount[] = useMemo(
    () => (isLiveGoogle ? authStatus.accounts : DEMO_ACCOUNTS),
    [isLiveGoogle, authStatus.accounts],
  );

  const accountMap = useMemo(() => {
    const map = new Map<string, GoogleAccount>();
    for (const acc of accounts) {
      map.set(acc.id, acc);
    }
    return map;
  }, [accounts]);

  // Normalized active account filter (falls back to 'all' if stored account was removed or switched modes)
  const activeAccountFilter: 'all' | string = useMemo(() => {
    if (prefs.activeAccountFilter === 'all') return 'all';
    return accountMap.has(prefs.activeAccountFilter)
      ? prefs.activeAccountFilter
      : 'all';
  }, [prefs.activeAccountFilter, accountMap]);

  // Normalized active chat account (always points to a valid account when available)
  const activeChatAccountId: string | null = useMemo(() => {
    if (
      prefs.activeChatAccountId &&
      accountMap.has(prefs.activeChatAccountId)
    ) {
      return prefs.activeChatAccountId;
    }
    if (activeAccountFilter !== 'all' && accountMap.has(activeAccountFilter)) {
      return activeAccountFilter;
    }
    return accounts[0]?.id ?? null;
  }, [prefs.activeChatAccountId, activeAccountFilter, accountMap, accounts]);

  const setActiveAccountFilter = useCallback(
    (next: 'all' | string) => {
      updatePrefs(prev => ({
        ...prev,
        activeAccountFilter: next,
        // When selecting a single account, also sync Google Chat to that account
        activeChatAccountId:
          next !== 'all' ? next : prev.activeChatAccountId,
      }));
    },
    [updatePrefs],
  );

  const setActiveChatAccountId = useCallback(
    (accountId: string) => {
      updatePrefs({ activeChatAccountId: accountId });
    },
    [updatePrefs],
  );

  const cycleAccountFilter = useCallback(() => {
    if (accounts.length <= 1) return;
    const sequence: ('all' | string)[] = ['all', ...accounts.map(a => a.id)];
    const currentIdx = sequence.indexOf(activeAccountFilter);
    const next = sequence[(currentIdx + 1) % sequence.length];
    setActiveAccountFilter(next);
    const acc = next === 'all' ? null : accountMap.get(next);
    showToast(
      acc ? `Switched to ${acc.label} (${acc.email})` : 'Showing All Accounts',
    );
  }, [accounts, activeAccountFilter, setActiveAccountFilter, accountMap, showToast]);

  // Fetch live Gmail across ALL connected accounts (so unified & filtered switching is instant)
  const refreshMail = useCallback(
    async (options?: { preserveLoaded?: boolean }) => {
      if (!isLiveGoogle || !window.centralHub) return;
      const requestId = ++mailRequestIdRef.current;
      const preserveLoaded = Boolean(
        options?.preserveLoaded && hasPaginatedRef.current,
      );
      if (!preserveLoaded) {
        setLoadingMail(true);
      }
      setSyncError(null);
      try {
        const res = await window.centralHub.listEmails({
          filter: mailFilter,
          query: debouncedMailQuery,
          maxResults: 50,
        });
        if (requestId !== mailRequestIdRef.current) return;

        if (preserveLoaded) {
          setLiveEmails(prev => {
            const map = new Map<string, EmailMessage>();
            for (const item of prev) {
              map.set(`${item.accountId}::${item.threadId}`, item);
            }
            for (const item of res.emails) {
              map.set(`${item.accountId}::${item.threadId}`, item);
            }
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
            );
          });
        } else {
          hasPaginatedRef.current = false;
          setLiveEmails(res.emails);
          setMailPageTokens(res.nextPageTokens);
        }
        setLastSyncedAt(new Date());
      } catch (err) {
        if (requestId !== mailRequestIdRef.current) return;
        setSyncError(
          err instanceof Error ? err.message : 'Failed to load Gmail',
        );
      } finally {
        if (requestId === mailRequestIdRef.current) {
          setLoadingMail(false);
        }
      }
    },
    [isLiveGoogle, mailFilter, debouncedMailQuery],
  );

  const hasMoreMail = useMemo(() => {
    if (!isLiveGoogle) return false;
    if (activeAccountFilter === 'all') {
      return Object.keys(mailPageTokens).length > 0;
    }
    return Boolean(mailPageTokens[activeAccountFilter]);
  }, [isLiveGoogle, activeAccountFilter, mailPageTokens]);

  const loadMoreMail = useCallback(async () => {
    if (
      !isLiveGoogle ||
      !window.centralHub ||
      loadingMail ||
      loadingMoreMail ||
      !hasMoreMail
    ) {
      return;
    }

    const requestId = mailRequestIdRef.current;
    const tokensToQuery: Record<string, string> =
      activeAccountFilter === 'all'
        ? { ...mailPageTokens }
        : mailPageTokens[activeAccountFilter]
          ? { [activeAccountFilter]: mailPageTokens[activeAccountFilter] }
          : {};
    const queriedAccountIds = Object.keys(tokensToQuery);
    if (queriedAccountIds.length === 0) return;

    setLoadingMoreMail(true);
    setSyncError(null);
    try {
      const res = await window.centralHub.listEmails({
        filter: mailFilter,
        query: debouncedMailQuery,
        maxResults: 50,
        accountIds: queriedAccountIds,
        pageTokens: tokensToQuery,
      });
      if (requestId !== mailRequestIdRef.current) return;

      hasPaginatedRef.current = true;
      setLiveEmails(prev => {
        const map = new Map<string, EmailMessage>();
        for (const item of prev) {
          map.set(`${item.accountId}::${item.threadId}`, item);
        }
        for (const item of res.emails) {
          map.set(`${item.accountId}::${item.threadId}`, item);
        }
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
        );
      });
      setMailPageTokens(prev => {
        const next = { ...prev };
        for (const accId of queriedAccountIds) {
          if (res.nextPageTokens[accId]) {
            next[accId] = res.nextPageTokens[accId];
          } else {
            delete next[accId];
          }
        }
        return next;
      });
    } catch (err) {
      if (requestId !== mailRequestIdRef.current) return;
      setSyncError(
        err instanceof Error ? err.message : 'Failed to load more emails',
      );
    } finally {
      if (requestId === mailRequestIdRef.current) {
        setLoadingMoreMail(false);
      }
    }
  }, [
    isLiveGoogle,
    loadingMail,
    loadingMoreMail,
    hasMoreMail,
    activeAccountFilter,
    mailPageTokens,
    mailFilter,
    debouncedMailQuery,
  ]);

  // Fetch live Calendar across ALL connected accounts
  const refreshCalendar = useCallback(async () => {
    if (!isLiveGoogle || !window.centralHub) return;
    setLoadingCalendar(true);
    setSyncError(null);
    try {
      const start = new Date(selectedDate);
      start.setDate(start.getDate() - 2);
      start.setHours(0, 0, 0, 0);
      const end = new Date(selectedDate);
      end.setDate(end.getDate() + 14);
      end.setHours(23, 59, 59, 999);

      const [cals, evs] = await Promise.all([
        window.centralHub.listCalendars(),
        window.centralHub.listCalendarEvents({
          timeMin: start.toISOString(),
          timeMax: end.toISOString(),
        }),
      ]);
      setCalendars(prev => {
        const prevMap = new Map(
          prev.map(c => [calendarKey(c.accountId, c.id), c.selected]),
        );
        return cals.map(c => {
          const key = calendarKey(c.accountId, c.id);
          return {
            ...c,
            selected: prevMap.has(key) ? Boolean(prevMap.get(key)) : c.selected,
          };
        });
      });
      setLiveEvents(evs);
      setLastSyncedAt(new Date());
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Failed to load Calendar',
      );
    } finally {
      setLoadingCalendar(false);
    }
  }, [isLiveGoogle, selectedDate]);

  const refreshAll = useCallback(async () => {
    if (!isLiveGoogle) {
      showToast('Demo data is up to date');
      return;
    }
    await Promise.all([refreshMail(), refreshCalendar()]);
    showToast('Synced Gmail & Calendar');
  }, [isLiveGoogle, refreshMail, refreshCalendar, showToast]);

  // Trigger fetches when live mode, accounts, or filters change
  useEffect(() => {
    if (!prefsLoaded) return;
    if (isLiveGoogle) {
      void refreshMail();
    }
  }, [prefsLoaded, isLiveGoogle, authStatus.accounts.length, refreshMail]);

  useEffect(() => {
    if (!prefsLoaded) return;
    if (isLiveGoogle) {
      void refreshCalendar();
    } else {
      setCalendars(DEMO_CALENDARS);
    }
  }, [prefsLoaded, isLiveGoogle, authStatus.accounts.length, refreshCalendar]);

  // Background auto-refresh in live mode
  useEffect(() => {
    if (!isLiveGoogle || prefs.refreshIntervalMinutes <= 0) return;
    const ms = prefs.refreshIntervalMinutes * 60_000;
    const id = window.setInterval(() => {
      void refreshMail({ preserveLoaded: true });
      void refreshCalendar();
    }, ms);
    return () => window.clearInterval(id);
  }, [isLiveGoogle, prefs.refreshIntervalMinutes, refreshMail, refreshCalendar]);

  // Filtered emails list (respects activeAccountFilter)
  const emails = useMemo(() => {
    if (isLiveGoogle) {
      if (activeAccountFilter === 'all') return liveEmails;
      return liveEmails.filter(m => m.accountId === activeAccountFilter);
    }
    const q = mailQuery.trim().toLowerCase();
    return demoEmails.filter(m => {
      if (
        activeAccountFilter !== 'all' &&
        m.accountId !== activeAccountFilter
      ) {
        return false;
      }
      if (mailFilter === 'inbox' && !m.labels.includes('INBOX')) return false;
      if (
        mailFilter === 'unread' &&
        (!m.labels.includes('INBOX') || !m.unread)
      )
        return false;
      if (mailFilter === 'starred' && !m.starred) return false;
      if (mailFilter === 'sent' && !m.labels.includes('SENT')) return false;
      if (!q) return true;
      return (
        m.subject.toLowerCase().includes(q) ||
        m.fromName.toLowerCase().includes(q) ||
        m.snippet.toLowerCase().includes(q)
      );
    });
  }, [
    isLiveGoogle,
    liveEmails,
    demoEmails,
    activeAccountFilter,
    mailFilter,
    mailQuery,
  ]);

  // Calendars visible under current account filter
  const visibleCalendars = useMemo(() => {
    if (activeAccountFilter === 'all') return calendars;
    return calendars.filter(c => c.accountId === activeAccountFilter);
  }, [calendars, activeAccountFilter]);

  // Filtered events list (respects activeAccountFilter & calendar selection)
  const events = useMemo(() => {
    const source = isLiveGoogle ? liveEvents : demoEvents;
    const activeCalKeys = new Set(
      visibleCalendars
        .filter(c => c.selected)
        .map(c => calendarKey(c.accountId, c.id)),
    );
    return source.filter(ev => {
      if (
        activeAccountFilter !== 'all' &&
        ev.accountId !== activeAccountFilter
      ) {
        return false;
      }
      if (
        activeCalKeys.size > 0 &&
        !activeCalKeys.has(calendarKey(ev.accountId, ev.calendarId))
      ) {
        return false;
      }
      if (!prefs.showDeclinedEvents && ev.selfResponseStatus === 'declined') {
        return false;
      }
      return true;
    });
  }, [
    isLiveGoogle,
    liveEvents,
    demoEvents,
    visibleCalendars,
    activeAccountFilter,
    prefs.showDeclinedEvents,
  ]);

  // Unread counts per account + total
  const unreadByAccount = useMemo(() => {
    const source = isLiveGoogle ? liveEmails : demoEmails;
    const counts: Record<string, number> = {};
    for (const m of source) {
      if (m.unread && m.labels.includes('INBOX')) {
        counts[m.accountId] = (counts[m.accountId] ?? 0) + 1;
      }
    }
    return counts;
  }, [isLiveGoogle, liveEmails, demoEmails]);

  const unreadCount = useMemo(() => {
    if (activeAccountFilter !== 'all') {
      return unreadByAccount[activeAccountFilter] ?? 0;
    }
    return Object.values(unreadByAccount).reduce((sum, n) => sum + n, 0);
  }, [activeAccountFilter, unreadByAccount]);

  const selectedThreadId = selectedThreadKey?.threadId ?? null;

  // Open thread
  const selectThread = useCallback(
    async (threadId: string | null, accountId?: string) => {
      if (!threadId) {
        setSelectedThreadKey(null);
        setSelectedThread(null);
        return;
      }

      const sourceList = isLiveGoogle ? liveEmails : demoEmails;
      const resolvedAccountId =
        accountId ??
        sourceList.find(m => m.threadId === threadId)?.accountId ??
        accounts[0]?.id ??
        '';

      setSelectedThreadKey({ accountId: resolvedAccountId, threadId });

      if (!isLiveGoogle) {
        const thread = demoThreads[threadId];
        if (thread) {
          setSelectedThread(thread);
          setDemoEmails(prev =>
            prev.map(m =>
              m.threadId === threadId && m.accountId === resolvedAccountId
                ? { ...m, unread: false }
                : m,
            ),
          );
        }
        return;
      }

      if (!window.centralHub) return;
      setLoadingThread(true);
      try {
        const thread = await window.centralHub.getThread({
          accountId: resolvedAccountId,
          threadId,
        });
        setSelectedThread(thread);
        const hasUnread = thread.messages.some(m => m.unread);
        if (hasUnread) {
          setLiveEmails(prev =>
            prev.map(m =>
              m.threadId === threadId && m.accountId === resolvedAccountId
                ? { ...m, unread: false }
                : m,
            ),
          );
          void window.centralHub.modifyEmail({
            accountId: resolvedAccountId,
            messageId: thread.messages[thread.messages.length - 1].id,
            threadId,
            action: 'markRead',
          });
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Failed to load email thread',
        );
      } finally {
        setLoadingThread(false);
      }
    },
    [isLiveGoogle, liveEmails, demoEmails, demoThreads, accounts, showToast],
  );

  // Modify email action
  const modifyEmailAction = useCallback(
    async (
      email: EmailMessage,
      action:
        | 'archive'
        | 'markRead'
        | 'markUnread'
        | 'star'
        | 'unstar'
        | 'trash',
    ) => {
      const sameThread = (m: EmailMessage) =>
        m.threadId === email.threadId && m.accountId === email.accountId;

      const applyLocal = (list: EmailMessage[]) => {
        if (action === 'archive' || action === 'trash') {
          return list.filter(m => !sameThread(m));
        }
        return list.map(m => {
          if (!sameThread(m)) return m;
          if (action === 'markRead') return { ...m, unread: false };
          if (action === 'markUnread') return { ...m, unread: true };
          if (action === 'star') return { ...m, starred: true };
          if (action === 'unstar') return { ...m, starred: false };
          return m;
        });
      };

      if (action === 'archive' || action === 'trash') {
        if (
          selectedThreadKey?.threadId === email.threadId &&
          selectedThreadKey?.accountId === email.accountId
        ) {
          setSelectedThreadKey(null);
          setSelectedThread(null);
        }
      }

      if (!isLiveGoogle) {
        setDemoEmails(applyLocal);
        showToast(
          action === 'archive'
            ? 'Archived conversation'
            : action === 'trash'
              ? 'Moved to Trash'
              : action === 'star'
                ? 'Starred'
                : action === 'unstar'
                  ? 'Removed star'
                  : action === 'markRead'
                    ? 'Marked as read'
                    : 'Marked as unread',
        );
        return;
      }

      setLiveEmails(applyLocal);
      try {
        await window.centralHub?.modifyEmail({
          accountId: email.accountId,
          messageId: email.id,
          threadId: email.threadId,
          action,
        });
        showToast(
          action === 'archive'
            ? 'Archived'
            : action === 'trash'
              ? 'Moved to Trash'
              : 'Updated',
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Action failed — refreshing',
        );
        void refreshMail();
      }
    },
    [isLiveGoogle, selectedThreadKey, showToast, refreshMail],
  );

  // Send email / reply
  const sendEmailAction = useCallback(
    async (payload: SendEmailPayload) => {
      const senderAccountId =
        payload.accountId ??
        (activeAccountFilter !== 'all'
          ? activeAccountFilter
          : accounts[0]?.id) ??
        '';
      const senderAccount = accountMap.get(senderAccountId);

      if (!isLiveGoogle) {
        const senderEmail = senderAccount?.email || 'paul@company.com';
        const newMsg: EmailMessage = {
          id: `demo-sent-${Date.now()}`,
          threadId: payload.threadId || `demo-t-${Date.now()}`,
          accountId: senderAccountId || accounts[0]?.id || '',
          from: `Me <${senderEmail}>`,
          fromName: 'Me',
          fromEmail: senderEmail,
          to: payload.to,
          subject: payload.subject,
          snippet: payload.body.slice(0, 120),
          bodyText: payload.body,
          date: new Date().toISOString(),
          unread: false,
          starred: false,
          labels: ['SENT'],
          messageCount: 1,
        };

        if (payload.threadId && demoThreads[payload.threadId]) {
          const updatedThread: EmailThread = {
            ...demoThreads[payload.threadId],
            messages: [...demoThreads[payload.threadId].messages, newMsg],
          };
          setDemoThreads(prev => ({
            ...prev,
            [payload.threadId!]: updatedThread,
          }));
          if (selectedThreadKey?.threadId === payload.threadId) {
            setSelectedThread(updatedThread);
          }
        } else {
          setDemoEmails(prev => [newMsg, ...prev]);
          setDemoThreads(prev => ({
            ...prev,
            [newMsg.threadId]: {
              id: newMsg.threadId,
              accountId: newMsg.accountId,
              subject: newMsg.subject,
              messages: [newMsg],
            },
          }));
        }
        showToast(`Sent from ${senderAccount?.label ?? senderEmail} (Demo)`);
        return;
      }

      await window.centralHub?.sendEmail({
        ...payload,
        accountId: senderAccountId,
      });
      showToast(
        senderAccount ? `Sent from ${senderAccount.email}` : 'Email sent',
      );
      if (payload.threadId && selectedThreadKey?.threadId === payload.threadId) {
        void selectThread(payload.threadId, senderAccountId);
      }
      void refreshMail();
    },
    [
      isLiveGoogle,
      activeAccountFilter,
      accounts,
      accountMap,
      demoThreads,
      selectedThreadKey,
      showToast,
      selectThread,
      refreshMail,
    ],
  );

  // Create calendar event
  const createEventAction = useCallback(
    async (payload: CreateEventPayload) => {
      const targetAccountId =
        payload.accountId ??
        (activeAccountFilter !== 'all'
          ? activeAccountFilter
          : accounts[0]?.id) ??
        '';

      if (!isLiveGoogle) {
        const startIso = new Date(
          `${payload.date}T${payload.startTime}:00`,
        ).toISOString();
        const endIso = new Date(
          `${payload.date}T${payload.endTime}:00`,
        ).toISOString();
        const cal =
          calendars.find(
            c =>
              c.accountId === targetAccountId && c.id === payload.calendarId,
          ) ??
          calendars.find(c => c.accountId === targetAccountId) ??
          calendars[0];
        const newEvent: CalendarEvent = {
          id: `demo-ev-${Date.now()}`,
          accountId: cal?.accountId || targetAccountId,
          calendarId: cal?.id || 'primary',
          calendarName: cal?.summary || 'Primary',
          color: cal?.backgroundColor || '#3b82f6',
          title: payload.title,
          start: startIso,
          end: endIso,
          allDay: false,
          location: payload.location,
          description: payload.description,
          meetLink: payload.addMeetLink
            ? 'https://meet.google.com/new-demo-meet'
            : undefined,
          selfResponseStatus: 'accepted',
        };
        setDemoEvents(prev => [...prev, newEvent]);
        showToast('Event added (Demo Mode)');
        return;
      }

      const created = await window.centralHub?.createCalendarEvent({
        ...payload,
        accountId: targetAccountId,
      });
      if (created) {
        setLiveEvents(prev => [...prev, created]);
      }
      showToast('Calendar event created');
      void refreshCalendar();
    },
    [
      isLiveGoogle,
      activeAccountFilter,
      accounts,
      calendars,
      showToast,
      refreshCalendar,
    ],
  );

  // RSVP to event
  const rsvpEventAction = useCallback(
    async (
      ev: CalendarEvent,
      status: 'accepted' | 'declined' | 'tentative',
    ) => {
      const updateList = (list: CalendarEvent[]) =>
        list.map(item =>
          item.id === ev.id && item.accountId === ev.accountId
            ? { ...item, selfResponseStatus: status }
            : item,
        );

      if (!isLiveGoogle) {
        setDemoEvents(updateList);
        showToast(`RSVP updated: ${status}`);
        return;
      }

      setLiveEvents(updateList);
      try {
        await window.centralHub?.rsvpCalendarEvent({
          accountId: ev.accountId,
          calendarId: ev.calendarId,
          eventId: ev.id,
          status,
        });
        showToast(`RSVP updated: ${status}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'RSVP failed');
        void refreshCalendar();
      }
    },
    [isLiveGoogle, showToast, refreshCalendar],
  );

  const toggleCalendarSelection = useCallback(
    (accountId: string, calendarId: string) => {
      setCalendars(prev =>
        prev.map(c =>
          c.accountId === accountId && c.id === calendarId
            ? { ...c, selected: !c.selected }
            : c,
        ),
      );
    },
    [],
  );

  // Google Auth handlers
  const saveCredentials = useCallback(
    async (creds: { clientId: string; clientSecret?: string }) => {
      if (!window.centralHub) return;
      const status = await window.centralHub.saveGoogleCredentials(creds);
      setAuthStatus({ ...status, accounts: status.accounts ?? [] });
      showToast('Google OAuth credentials saved');
    },
    [showToast],
  );

  const importCredentialsFile = useCallback(async () => {
    if (!window.centralHub) return { error: 'Available in desktop app only' };
    const res = await window.centralHub.importGoogleCredentialsFile();
    if (res.status) {
      setAuthStatus({ ...res.status, accounts: res.status.accounts ?? [] });
      showToast('Imported Google OAuth JSON');
    }
    return res;
  }, [showToast]);

  const signInGoogle = useCallback(async () => {
    if (!window.centralHub) {
      return { ok: false, error: 'Available in desktop app only' };
    }
    const res = await window.centralHub.signInGoogle();
    if (res.ok && res.status) {
      setAuthStatus({ ...res.status, accounts: res.status.accounts ?? [] });
      updatePrefs(prev => ({
        ...prev,
        dataSource: 'google',
        activeChatAccountId:
          prev.activeChatAccountId ?? res.addedAccount?.id ?? null,
      }));
      showToast(
        `Connected ${res.addedAccount?.email ?? res.status.profile?.email ?? 'Google'}`,
      );
    }
    return res;
  }, [updatePrefs, showToast]);

  const signOutGoogle = useCallback(
    async (accountId?: string) => {
      if (!window.centralHub) return;
      const status = await window.centralHub.signOutGoogle(accountId);
      setAuthStatus({ ...status, accounts: status.accounts ?? [] });
      if (!status.connected) {
        updatePrefs({
          dataSource: 'demo',
          activeAccountFilter: 'all',
          activeChatAccountId: null,
        });
        setLiveEmails([]);
        setMailPageTokens({});
        hasPaginatedRef.current = false;
        setLiveEvents([]);
        setSelectedThreadKey(null);
        setSelectedThread(null);
        showToast('Disconnected Google Workspace');
      } else {
        if (accountId && selectedThreadKey?.accountId === accountId) {
          setSelectedThreadKey(null);
          setSelectedThread(null);
        }
        updatePrefs(prev => ({
          ...prev,
          activeAccountFilter:
            prev.activeAccountFilter === accountId
              ? 'all'
              : prev.activeAccountFilter,
          activeChatAccountId:
            prev.activeChatAccountId === accountId
              ? (status.accounts[0]?.id ?? null)
              : prev.activeChatAccountId,
        }));
        showToast(`Disconnected ${accountId}`);
      }
    },
    [updatePrefs, selectedThreadKey, showToast],
  );

  const updateAccountMeta = useCallback(
    async (params: { accountId: string; label?: string; color?: string }) => {
      if (!window.centralHub) return;
      const status = await window.centralHub.updateAccountMeta(params);
      setAuthStatus({ ...status, accounts: status.accounts ?? [] });
    },
    [],
  );

  return {
    prefs,
    updatePrefs,
    authStatus,
    isLiveGoogle,
    accounts,
    accountMap,
    activeAccountFilter,
    setActiveAccountFilter,
    activeChatAccountId,
    setActiveChatAccountId,
    cycleAccountFilter,
    unreadByAccount,
    mailFilter,
    setMailFilter,
    mailQuery,
    setMailQuery,
    emails,
    unreadCount,
    selectedThreadId,
    selectedThreadKey,
    selectedThread,
    selectThread,
    loadingMail,
    loadingMoreMail,
    hasMoreMail,
    loadMoreMail,
    loadingThread,
    modifyEmailAction,
    sendEmailAction,
    selectedDate,
    setSelectedDate,
    calendars: visibleCalendars,
    allCalendars: calendars,
    toggleCalendarSelection,
    events,
    loadingCalendar,
    createEventAction,
    rsvpEventAction,
    refreshAll,
    refreshMail,
    refreshCalendar,
    syncError,
    lastSyncedAt,
    toast,
    showToast,
    saveCredentials,
    importCredentialsFile,
    signInGoogle,
    signOutGoogle,
    updateAccountMeta,
  };
}
