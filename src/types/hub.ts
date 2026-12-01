export type PaneId = 'mail' | 'calendar' | 'chat';

export type MailFilter = 'inbox' | 'unread' | 'starred' | 'sent' | 'all';

export type CalendarViewMode = 'day' | 'threeDay' | 'agenda';

export type DensityMode = 'comfortable' | 'compact';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface GoogleAccountProfile {
  email: string;
  name: string;
  picture?: string;
}

export interface GoogleAccount extends GoogleAccountProfile {
  id: string; // normalized lowercase email
  label: string; // short label e.g. 'Work', 'Personal'
  color: string; // hex badge color
}

export interface GoogleAuthStatus {
  connected: boolean;
  hasCredentials: boolean;
  clientId?: string;
  accounts: GoogleAccount[];
  profile?: GoogleAccountProfile;
}

export interface EmailMessage {
  id: string;
  threadId: string;
  accountId: string;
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
  accountId: string;
  subject: string;
  messages: EmailMessage[];
}

export interface CalendarInfo {
  id: string;
  accountId: string;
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
  accountId: string;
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
  activeAccountFilter: 'all' | string;
  activeChatAccountId: string | null;
}

export interface SendEmailPayload {
  accountId?: string;
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  inReplyTo?: string;
}

export interface CreateEventPayload {
  accountId?: string;
  calendarId?: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string;
  description?: string;
  addMeetLink?: boolean;
}

export interface EmailListResult {
  emails: EmailMessage[];
  nextPageTokens: Record<string, string>;
  hasMore: boolean;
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
    addedAccount?: GoogleAccount;
    error?: string;
  }>;
  signOutGoogle: (accountId?: string) => Promise<GoogleAuthStatus>;
  updateAccountMeta: (params: {
    accountId: string;
    label?: string;
    color?: string;
  }) => Promise<GoogleAuthStatus>;
  listEmails: (params: {
    filter: MailFilter;
    query?: string;
    maxResults?: number;
    accountIds?: string[];
    pageTokens?: Record<string, string>;
  }) => Promise<EmailListResult>;
  getThread: (params: {
    accountId: string;
    threadId: string;
  }) => Promise<EmailThread>;
  modifyEmail: (params: {
    accountId: string;
    messageId: string;
    threadId?: string;
    action: 'archive' | 'markRead' | 'markUnread' | 'star' | 'unstar' | 'trash';
  }) => Promise<void>;
  sendEmail: (payload: SendEmailPayload) => Promise<void>;
  listCalendars: (accountIds?: string[]) => Promise<CalendarInfo[]>;
  listCalendarEvents: (params: {
    timeMin: string;
    timeMax: string;
    accountIds?: string[];
    calendarIds?: string[];
  }) => Promise<CalendarEvent[]>;
  createCalendarEvent: (payload: CreateEventPayload) => Promise<CalendarEvent>;
  rsvpCalendarEvent: (params: {
    accountId: string;
    calendarId: string;
    eventId: string;
    status: 'accepted' | 'declined' | 'tentative';
  }) => Promise<void>;
  openExternal: (url: string) => Promise<void>;
  getAppVersion: () => Promise<string>;
}

export function calendarKey(accountId: string, calendarId: string): string {
  return `${accountId}::${calendarId}`;
}

export function getChatPartitionForAccount(accountId: string | null): string {
  if (!accountId) return 'persist:google-chat';
  const slug = accountId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `persist:google-chat-${slug}` : 'persist:google-chat';
}

declare global {
  interface Window {
    centralHub?: CentralHubAPI;
  }
}
