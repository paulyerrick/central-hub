import crypto from 'node:crypto';
import type {
  CalendarAttendee,
  CalendarEvent,
  CalendarInfo,
  CreateEventPayload,
} from '../src/types/hub';
import { getTargetAccounts, getValidAccessToken } from './googleAuth';

const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';

interface RawCalendarListEntry {
  id: string;
  summary?: string;
  backgroundColor?: string;
  primary?: boolean;
  selected?: boolean;
}

interface RawCalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: { entryPointType?: string; uri?: string }[];
  };
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: CalendarAttendee[];
}

async function calendarFetch<T>(
  accountId: string | undefined,
  apiPath: string,
  init?: RequestInit,
): Promise<T> {
  const token = await getValidAccessToken(accountId);
  const res = await fetch(`${CALENDAR_API}${apiPath}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Calendar API error (${res.status}): ${errText}`);
  }
  return (await res.json()) as T;
}

function extractMeetLink(ev: RawCalendarEvent): string | undefined {
  if (ev.hangoutLink) return ev.hangoutLink;
  const videoEntry = ev.conferenceData?.entryPoints?.find(
    e => e.entryPointType === 'video' && e.uri,
  );
  if (videoEntry?.uri) return videoEntry.uri;

  const text = `${ev.location ?? ''} ${ev.description ?? ''}`;
  const urlMatch = text.match(
    /https:\/\/(?:meet\.google\.com\/[a-z-]+|[a-z0-9.-]*zoom\.us\/j\/[^\s<"']+)/i,
  );
  return urlMatch?.[0];
}

async function listCalendarsForAccount(
  accountId: string,
  fallbackColor: string,
): Promise<CalendarInfo[]> {
  const data = await calendarFetch<{ items?: RawCalendarListEntry[] }>(
    accountId,
    '/users/me/calendarList',
  );
  return (data.items ?? []).map(c => ({
    id: c.id,
    accountId,
    summary: c.summary || c.id,
    backgroundColor: c.backgroundColor || fallbackColor || '#3b82f6',
    primary: Boolean(c.primary),
    selected: c.selected !== false,
  }));
}

export async function listCalendars(
  accountIds?: string[],
): Promise<CalendarInfo[]> {
  const accounts = getTargetAccounts(accountIds);
  if (accounts.length === 0) return [];

  const settled = await Promise.allSettled(
    accounts.map(acc => listCalendarsForAccount(acc.id, acc.color)),
  );

  const calendars: CalendarInfo[] = [];
  let firstError: unknown = null;
  let succeeded = 0;

  for (const result of settled) {
    if (result.status === 'fulfilled') {
      succeeded++;
      calendars.push(...result.value);
    } else if (!firstError) {
      firstError = result.reason;
    }
  }

  if (succeeded === 0 && firstError) {
    throw firstError instanceof Error
      ? firstError
      : new Error(String(firstError));
  }

  return calendars;
}

async function listEventsForAccount(
  accountId: string,
  fallbackColor: string,
  params: {
    timeMin: string;
    timeMax: string;
    calendarIds?: string[];
  },
): Promise<CalendarEvent[]> {
  const calendars = await listCalendarsForAccount(accountId, fallbackColor);
  const targetCalendars = params.calendarIds?.length
    ? calendars.filter(c => params.calendarIds?.includes(c.id))
    : calendars.filter(c => c.selected);

  const activeCalendars =
    targetCalendars.length > 0 ? targetCalendars : calendars.slice(0, 1);

  const results = await Promise.all(
    activeCalendars.map(async cal => {
      const qs = new URLSearchParams({
        timeMin: params.timeMin,
        timeMax: params.timeMax,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '100',
      });
      try {
        const res = await calendarFetch<{ items?: RawCalendarEvent[] }>(
          accountId,
          `/calendars/${encodeURIComponent(cal.id)}/events?${qs.toString()}`,
        );
        return (res.items ?? []).map((ev): CalendarEvent => {
          const allDay = Boolean(ev.start?.date && !ev.start?.dateTime);
          const selfAttendee = ev.attendees?.find(a => a.self);
          return {
            id: ev.id,
            accountId,
            calendarId: cal.id,
            calendarName: cal.summary,
            color: cal.backgroundColor,
            title: ev.summary || '(Untitled event)',
            start: ev.start?.dateTime || ev.start?.date || params.timeMin,
            end: ev.end?.dateTime || ev.end?.date || params.timeMax,
            allDay,
            location: ev.location,
            description: ev.description,
            meetLink: extractMeetLink(ev),
            htmlLink: ev.htmlLink,
            attendees: ev.attendees,
            selfResponseStatus: selfAttendee?.responseStatus,
          };
        });
      } catch {
        return [];
      }
    }),
  );

  return results.flat();
}

export async function listCalendarEvents(params: {
  timeMin: string;
  timeMax: string;
  accountIds?: string[];
  calendarIds?: string[];
}): Promise<CalendarEvent[]> {
  const accounts = getTargetAccounts(params.accountIds);
  if (accounts.length === 0) return [];

  const settled = await Promise.allSettled(
    accounts.map(acc => listEventsForAccount(acc.id, acc.color, params)),
  );

  const allEvents: CalendarEvent[] = [];
  let firstError: unknown = null;
  let succeeded = 0;

  for (const result of settled) {
    if (result.status === 'fulfilled') {
      succeeded++;
      allEvents.push(...result.value);
    } else if (!firstError) {
      firstError = result.reason;
    }
  }

  if (succeeded === 0 && firstError) {
    throw firstError instanceof Error
      ? firstError
      : new Error(String(firstError));
  }

  return allEvents.sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
  );
}

export async function createCalendarEvent(
  payload: CreateEventPayload,
): Promise<CalendarEvent> {
  const accounts = getTargetAccounts(
    payload.accountId ? [payload.accountId] : undefined,
  );
  const account = accounts[0];
  const accountId = payload.accountId || account?.id || 'primary';
  const calendarId = payload.calendarId || 'primary';
  const startDate = new Date(`${payload.date}T${payload.startTime}:00`);
  const endDate = new Date(`${payload.date}T${payload.endTime}:00`);

  const body: Record<string, unknown> = {
    summary: payload.title,
    location: payload.location || undefined,
    description: payload.description || undefined,
    start: { dateTime: startDate.toISOString() },
    end: { dateTime: endDate.toISOString() },
  };

  if (payload.addMeetLink) {
    body.conferenceData = {
      createRequest: {
        requestId: crypto.randomUUID(),
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }

  const query = payload.addMeetLink ? '?conferenceDataVersion=1' : '';
  const created = await calendarFetch<RawCalendarEvent>(
    accountId,
    `/calendars/${encodeURIComponent(calendarId)}/events${query}`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );

  return {
    id: created.id,
    accountId,
    calendarId,
    calendarName: 'Primary',
    color: account?.color || '#3b82f6',
    title: created.summary || payload.title,
    start: created.start?.dateTime || startDate.toISOString(),
    end: created.end?.dateTime || endDate.toISOString(),
    allDay: false,
    location: created.location,
    description: created.description,
    meetLink: extractMeetLink(created),
    htmlLink: created.htmlLink,
  };
}

export async function rsvpCalendarEvent(params: {
  accountId: string;
  calendarId: string;
  eventId: string;
  status: 'accepted' | 'declined' | 'tentative';
}): Promise<void> {
  const existing = await calendarFetch<RawCalendarEvent>(
    params.accountId,
    `/calendars/${encodeURIComponent(params.calendarId)}/events/${encodeURIComponent(params.eventId)}`,
  );
  const attendees = (existing.attendees ?? []).map(a =>
    a.self ? { ...a, responseStatus: params.status } : a,
  );
  await calendarFetch(
    params.accountId,
    `/calendars/${encodeURIComponent(params.calendarId)}/events/${encodeURIComponent(params.eventId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ attendees }),
    },
  );
}
