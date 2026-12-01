import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_CALENDARS,
  DEMO_EMAILS,
  DEMO_EVENTS,
  DEMO_THREADS,
} from '../data/demoData';
import type {
  CalendarEvent,
  CalendarInfo,
  CreateEventPayload,
  EmailMessage,
  EmailThread,
  GoogleAuthStatus,
  LayoutPreferences,
  MailFilter,
  SendEmailPayload,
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
};

const LOCAL_PREFS_KEY = 'central-hub-prefs-v1';

export function useHubData() {
  const [prefs, setPrefsState] = useState<LayoutPreferences>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  const [authStatus, setAuthStatus] = useState<GoogleAuthStatus>({
    connected: false,
    hasCredentials: false,
  });

  // Mail state
  const [mailFilter, setMailFilter] = useState<MailFilter>('inbox');
  const [mailQuery, setMailQuery] = useState('');
  const [demoEmails, setDemoEmails] = useState<EmailMessage[]>(DEMO_EMAILS);
  const [demoThreads, setDemoThreads] =
    useState<Record<string, EmailThread>>(DEMO_THREADS);
  const [liveEmails, setLiveEmails] = useState<EmailMessage[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [selectedThread, setSelectedThread] = useState<EmailThread | null>(
    null,
  );
  const [loadingMail, setLoadingMail] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);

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
          // Auto-switch to google if already connected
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
          setAuthStatus(status);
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
    (updater: Partial<LayoutPreferences> | ((p: LayoutPreferences) => LayoutPreferences)) => {
      setPrefsState(prev => {
        const next =
          typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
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

  // Fetch live Gmail
  const refreshMail = useCallback(async () => {
    if (!isLiveGoogle || !window.centralHub) return;
    setLoadingMail(true);
    setSyncError(null);
    try {
      const list = await window.centralHub.listEmails({
        filter: mailFilter,
        query: mailQuery,
        maxResults: 30,
      });
      setLiveEmails(list);
      setLastSyncedAt(new Date());
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to load Gmail');
    } finally {
      setLoadingMail(false);
    }
  }, [isLiveGoogle, mailFilter, mailQuery]);

  // Fetch live Calendar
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
        const prevMap = new Map(prev.map(c => [c.id, c.selected]));
        return cals.map(c => ({
          ...c,
          selected: prevMap.has(c.id) ? Boolean(prevMap.get(c.id)) : c.selected,
        }));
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

  // Trigger fetches when live mode or filters change
  useEffect(() => {
    if (!prefsLoaded) return;
    if (isLiveGoogle) {
      void refreshMail();
    }
  }, [prefsLoaded, isLiveGoogle, refreshMail]);

  useEffect(() => {
    if (!prefsLoaded) return;
    if (isLiveGoogle) {
      void refreshCalendar();
    } else {
      setCalendars(DEMO_CALENDARS);
    }
  }, [prefsLoaded, isLiveGoogle, refreshCalendar]);

  // Background auto-refresh in live mode
  useEffect(() => {
    if (!isLiveGoogle || prefs.refreshIntervalMinutes <= 0) return;
    const ms = prefs.refreshIntervalMinutes * 60_000;
    const id = window.setInterval(() => {
      void refreshMail();
      void refreshCalendar();
    }, ms);
    return () => window.clearInterval(id);
  }, [isLiveGoogle, prefs.refreshIntervalMinutes, refreshMail, refreshCalendar]);

  // Filtered emails list
  const emails = useMemo(() => {
    if (isLiveGoogle) return liveEmails;
    const q = mailQuery.trim().toLowerCase();
    return demoEmails.filter(m => {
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
  }, [isLiveGoogle, liveEmails, demoEmails, mailFilter, mailQuery]);

  // Filtered events list
  const events = useMemo(() => {
    const source = isLiveGoogle ? liveEvents : demoEvents;
    const activeCalIds = new Set(
      calendars.filter(c => c.selected).map(c => c.id),
    );
    return source.filter(ev => {
      if (activeCalIds.size > 0 && !activeCalIds.has(ev.calendarId)) {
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
    calendars,
    prefs.showDeclinedEvents,
  ]);

  const unreadCount = useMemo(() => {
    const source = isLiveGoogle ? liveEmails : demoEmails;
    return source.filter(m => m.unread && m.labels.includes('INBOX')).length;
  }, [isLiveGoogle, liveEmails, demoEmails]);

  // Open thread
  const selectThread = useCallback(
    async (threadId: string | null) => {
      setSelectedThreadId(threadId);
      if (!threadId) {
        setSelectedThread(null);
        return;
      }

      if (!isLiveGoogle) {
        const thread = demoThreads[threadId];
        if (thread) {
          setSelectedThread(thread);
          setDemoEmails(prev =>
            prev.map(m =>
              m.threadId === threadId ? { ...m, unread: false } : m,
            ),
          );
        }
        return;
      }

      if (!window.centralHub) return;
      setLoadingThread(true);
      try {
        const thread = await window.centralHub.getThread(threadId);
        setSelectedThread(thread);
        // Mark as read automatically when opening
        const hasUnread = thread.messages.some(m => m.unread);
        if (hasUnread) {
          setLiveEmails(prev =>
            prev.map(m =>
              m.threadId === threadId ? { ...m, unread: false } : m,
            ),
          );
          void window.centralHub.modifyEmail({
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
    [isLiveGoogle, demoThreads, showToast],
  );

  // Modify email action
  const modifyEmailAction = useCallback(
    async (
      email: EmailMessage,
      action: 'archive' | 'markRead' | 'markUnread' | 'star' | 'unstar' | 'trash',
    ) => {
      const applyLocal = (list: EmailMessage[]) => {
        if (action === 'archive' || action === 'trash') {
          return list.filter(m => m.threadId !== email.threadId);
        }
        return list.map(m => {
          if (m.threadId !== email.threadId) return m;
          if (action === 'markRead') return { ...m, unread: false };
          if (action === 'markUnread') return { ...m, unread: true };
          if (action === 'star') return { ...m, starred: true };
          if (action === 'unstar') return { ...m, starred: false };
          return m;
        });
      };

      if (action === 'archive' || action === 'trash') {
        if (selectedThreadId === email.threadId) {
          setSelectedThreadId(null);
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
    [isLiveGoogle, selectedThreadId, showToast, refreshMail],
  );

  // Send email / reply
  const sendEmailAction = useCallback(
    async (payload: SendEmailPayload) => {
      if (!isLiveGoogle) {
        const newMsg: EmailMessage = {
          id: `demo-sent-${Date.now()}`,
          threadId: payload.threadId || `demo-t-${Date.now()}`,
          from: 'Me <me@company.com>',
          fromName: 'Me',
          fromEmail: 'me@company.com',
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
          if (selectedThreadId === payload.threadId) {
            setSelectedThread(updatedThread);
          }
        } else {
          setDemoEmails(prev => [newMsg, ...prev]);
          setDemoThreads(prev => ({
            ...prev,
            [newMsg.threadId]: {
              id: newMsg.threadId,
              subject: newMsg.subject,
              messages: [newMsg],
            },
          }));
        }
        showToast('Sent (Demo Mode)');
        return;
      }

      await window.centralHub?.sendEmail(payload);
      showToast('Email sent');
      if (payload.threadId && selectedThreadId === payload.threadId) {
        void selectThread(payload.threadId);
      }
      void refreshMail();
    },
    [isLiveGoogle, demoThreads, selectedThreadId, showToast, selectThread, refreshMail],
  );

  // Create calendar event
  const createEventAction = useCallback(
    async (payload: CreateEventPayload) => {
      if (!isLiveGoogle) {
        const startIso = new Date(
          `${payload.date}T${payload.startTime}:00`,
        ).toISOString();
        const endIso = new Date(
          `${payload.date}T${payload.endTime}:00`,
        ).toISOString();
        const cal =
          calendars.find(c => c.id === payload.calendarId) ?? calendars[0];
        const newEvent: CalendarEvent = {
          id: `demo-ev-${Date.now()}`,
          calendarId: cal?.id || 'primary',
          calendarName: cal?.summary || 'Work (Primary)',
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

      const created = await window.centralHub?.createCalendarEvent(payload);
      if (created) {
        setLiveEvents(prev => [...prev, created]);
      }
      showToast('Calendar event created');
      void refreshCalendar();
    },
    [isLiveGoogle, calendars, showToast, refreshCalendar],
  );

  // RSVP to event
  const rsvpEventAction = useCallback(
    async (
      ev: CalendarEvent,
      status: 'accepted' | 'declined' | 'tentative',
    ) => {
      const updateList = (list: CalendarEvent[]) =>
        list.map(item =>
          item.id === ev.id ? { ...item, selfResponseStatus: status } : item,
        );

      if (!isLiveGoogle) {
        setDemoEvents(updateList);
        showToast(`RSVP updated: ${status}`);
        return;
      }

      setLiveEvents(updateList);
      try {
        await window.centralHub?.rsvpCalendarEvent({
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

  const toggleCalendarSelection = useCallback((calendarId: string) => {
    setCalendars(prev =>
      prev.map(c => (c.id === calendarId ? { ...c, selected: !c.selected } : c)),
    );
  }, []);

  // Google Auth handlers
  const saveCredentials = useCallback(
    async (creds: { clientId: string; clientSecret?: string }) => {
      if (!window.centralHub) return;
      const status = await window.centralHub.saveGoogleCredentials(creds);
      setAuthStatus(status);
      showToast('Google OAuth credentials saved');
    },
    [showToast],
  );

  const importCredentialsFile = useCallback(async () => {
    if (!window.centralHub) return { error: 'Available in desktop app only' };
    const res = await window.centralHub.importGoogleCredentialsFile();
    if (res.status) {
      setAuthStatus(res.status);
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
      setAuthStatus(res.status);
      updatePrefs({ dataSource: 'google' });
      showToast(`Connected as ${res.status.profile?.email ?? 'Google'}`);
    }
    return res;
  }, [updatePrefs, showToast]);

  const signOutGoogle = useCallback(async () => {
    if (!window.centralHub) return;
    const status = await window.centralHub.signOutGoogle();
    setAuthStatus(status);
    updatePrefs({ dataSource: 'demo' });
    setSelectedThreadId(null);
    setSelectedThread(null);
    showToast('Disconnected Google Workspace');
  }, [updatePrefs, showToast]);

  return {
    prefs,
    updatePrefs,
    authStatus,
    isLiveGoogle,
    mailFilter,
    setMailFilter,
    mailQuery,
    setMailQuery,
    emails,
    unreadCount,
    selectedThreadId,
    selectedThread,
    selectThread,
    loadingMail,
    loadingThread,
    modifyEmailAction,
    sendEmailAction,
    selectedDate,
    setSelectedDate,
    calendars,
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
  };
}
