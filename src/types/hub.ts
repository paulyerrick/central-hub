export type PaneId = 'mail' | 'calendar' | 'chat';

export type MailFilter = 'inbox' | 'unread' | 'starred' | 'sent';

export type CalendarViewMode = 'day' | 'threeDay' | 'agenda';

export type DensityMode = 'comfortable' | 'compact';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface EmailMessage {
  id: string;
  threadId: string;
  from: string;
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  snippet: string;
  bodyHtml?: string;
  bodyText: string;
  date: string; // ISO string
  unread: boolean;
  starred: boolean;
  labels: string[];
  hasAttachments?: boolean;
  attachments?: { filename: string; mimeType: string; size?: number }[];
  messageCount?: number;
}

export interface EmailThread {
  id: string;
  subject: string;
  messages: EmailMessage[];
}

export interface CalendarInfo {
  id: string;
  summary: string;
  backgroundColor: string;
  primary?: boolean;
  selected: boolean;
}

export interface CalendarAttendee {
  email: string;
  displayName?: string;
  responseStatus?: 'accepted' | 'declined' | 'tentative' | 'needsAction';
  self?: boolean;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  calendarName: string;
  color: string;
  title: string;
  start: string; // ISO string or YYYY-MM-DD for all-day
  end: string;
  allDay: boolean;
  location?: string;
  description?: string;
  meetLink?: string;
  htmlLink?: string;
  attendees?: CalendarAttendee[];
  selfResponseStatus?: 'accepted' | 'declined' | 'tentative' | 'needsAction';
}

export interface GoogleAccountProfile {
  email: string;
  name: string;
  picture?: string;
}

export interface GoogleAuthStatus {
  connected: boolean;
  hasCredentials: boolean;
  clientId?: string;
  profile?: GoogleAccountProfile;
}

export interface LayoutPreferences {
  paneOrder: PaneId[];
  visiblePanes: Record<PaneId, boolean>;
  paneSizes: Record<PaneId, number>; // relative flex weights
  focusedPane: PaneId | null;
  theme: ThemeMode;
  density: DensityMode;
  showNextUpBanner: boolean;
  calendarView: CalendarViewMode;
  calendarStartHour: number;
  calendarEndHour: number;
  showDeclinedEvents: boolean;
  chatMode: 'live' | 'demo';
  chatUrl: string;
  dataSource: 'demo' | 'google';
  refreshIntervalMinutes: number;
}

export interface SendEmailPayload {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  inReplyTo?: string;
}

export interface CreateEventPayload {
  calendarId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string;
  description?: string;
  addMeetLink?: boolean;
}

export interface CentralHubAPI {
  getPreferences: () => Promise<LayoutPreferences>;
  savePreferences: (prefs: LayoutPreferences) => Promise<void>;
  getAuthStatus: () => Promise<GoogleAuthStatus>;
  saveGoogleCredentials: (creds: {
    clientId: string;
    clientSecret?: string;
  }) => Promise<GoogleAuthStatus>;
  importGoogleCredentialsFile: () => Promise<{
    canceled?: boolean;
    status?: GoogleAuthStatus;
    error?: string;
  }>;
  signInGoogle: () => Promise<{
    ok: boolean;
    status?: GoogleAuthStatus;
    error?: string;
  }>;
  signOutGoogle: () => Promise<GoogleAuthStatus>;
  listEmails: (params: {
    filter: MailFilter;
    query?: string;
    maxResults?: number;
  }) => Promise<EmailMessage[]>;
  getThread: (threadId: string) => Promise<EmailThread>;
  modifyEmail: (params: {
    messageId: string;
    threadId?: string;
    action: 'archive' | 'markRead' | 'markUnread' | 'star' | 'unstar' | 'trash';
  }) => Promise<void>;
  sendEmail: (payload: SendEmailPayload) => Promise<void>;
  listCalendars: () => Promise<CalendarInfo[]>;
  listCalendarEvents: (params: {
    timeMin: string;
    timeMax: string;
    calendarIds?: string[];
  }) => Promise<CalendarEvent[]>;
  createCalendarEvent: (payload: CreateEventPayload) => Promise<CalendarEvent>;
  rsvpCalendarEvent: (params: {
    calendarId: string;
    eventId: string;
    status: 'accepted' | 'declined' | 'tentative';
  }) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  getAppVersion: () => Promise<string>;
}

declare global {
  interface Window {
    centralHub?: CentralHubAPI;
  }
}
