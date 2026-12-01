import type {
  CalendarEvent,
  CalendarInfo,
  EmailMessage,
  EmailThread,
  GoogleAccount,
} from '../types/hub';

function todayAt(hour: number, minute = 0, dayOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function dateOnly(dayOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  return d.toISOString().slice(0, 10);
}

export const DEMO_WORK_ACCOUNT_ID = 'paul@company.com';
export const DEMO_PERSONAL_ACCOUNT_ID = 'paul.personal@gmail.com';

export const DEMO_ACCOUNTS: GoogleAccount[] = [
  {
    id: DEMO_WORK_ACCOUNT_ID,
    email: 'paul@company.com',
    name: 'Paul Yerrick',
    label: 'Work',
    color: '#3b82f6',
  },
  {
    id: DEMO_PERSONAL_ACCOUNT_ID,
    email: 'paul.personal@gmail.com',
    name: 'Paul Yerrick',
    label: 'Personal',
    color: '#10b981',
  },
];

export const DEMO_CALENDARS: CalendarInfo[] = [
  {
    id: 'primary',
    accountId: DEMO_WORK_ACCOUNT_ID,
    summary: 'Work (Primary)',
    backgroundColor: '#3b82f6',
    primary: true,
    selected: true,
  },
  {
    id: 'team-ops',
    accountId: DEMO_WORK_ACCOUNT_ID,
    summary: 'Leadership & Ops',
    backgroundColor: '#8b5cf6',
    selected: true,
  },
  {
    id: 'primary',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    summary: 'Personal & Family',
    backgroundColor: '#10b981',
    primary: true,
    selected: true,
  },
];

export const DEMO_EMAILS: EmailMessage[] = [
  {
    id: 'demo-m1',
    threadId: 'demo-t1',
    accountId: DEMO_WORK_ACCOUNT_ID,
    from: 'Tyler Kaneshiro <tyler@company.com>',
    fromName: 'Tyler Kaneshiro',
    fromEmail: 'tyler@company.com',
    to: 'paul@company.com',
    subject: 'Contractor Framework Proposal — Ready for Review',
    snippet:
      "Here's the contractor framework proposal. It's probably 75% accurate. Let me know what you think about the section leads before our sync...",
    bodyText:
      "Hey Paul,\n\nHere's the contractor framework proposal. It's probably 75% accurate right now — I'd love your eyes on the section leads and onboarding milestones before we review it in Ops Team today.\n\nKey open items:\n1. Standardizing SOW templates across engineering and design\n2. Single point of approval for renewals under $15k\n3. Shared Slack/Chat channel access policy\n\nLet me know if you want to walk through it at 11:30 or right after lunch.\n\nBest,\nTyler",
    date: todayAt(9, 18),
    unread: true,
    starred: true,
    labels: ['INBOX', 'UNREAD', 'STARRED'],
    hasAttachments: true,
    attachments: [
      {
        filename: 'Contractor-Framework-v2.pdf',
        mimeType: 'application/pdf',
        size: 482_300,
      },
    ],
    messageCount: 3,
  },
  {
    id: 'demo-p1',
    threadId: 'demo-tp1',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    from: 'United Airlines <receipts@united.com>',
    fromName: 'United Airlines',
    fromEmail: 'receipts@united.com',
    to: 'paul.personal@gmail.com',
    subject: 'Check-in open: DEN → SFO Flight UA 1420',
    snippet:
      'Your flight tomorrow departs at 1:40 PM from Terminal B, Gate B32. Check in now to grab your mobile boarding pass...',
    bodyText:
      'Hi Paul,\n\nOnline check-in is now open for your upcoming trip.\n\nFlight: UA 1420 (DEN → SFO)\nDeparture: Tomorrow at 1:40 PM\nSeat: 8A (Economy Plus)\nConfirmation: K7M2PX\n\nHave a great flight!',
    date: todayAt(9, 5),
    unread: true,
    starred: false,
    labels: ['INBOX', 'UNREAD'],
    messageCount: 1,
  },
  {
    id: 'demo-m2',
    threadId: 'demo-t2',
    accountId: DEMO_WORK_ACCOUNT_ID,
    from: 'Mark Miller <mark.miller@company.com>',
    fromName: 'Mark Miller',
    fromEmail: 'mark.miller@company.com',
    to: 'paul@company.com, darrin@company.com',
    subject: 'Google Cloud internal AI tool architecture',
    snippet:
      'Darrin and I sketched out the project scope for giving Jesse, Karl, Karen, and Michael an internal AI agent. Sharing the notes here...',
    bodyText:
      'Team,\n\nDarrin and I put together the initial Google Cloud project layout for the internal AI assistant.\n\nWe want to keep OAuth tightly scoped to internal Workspace users only so there is zero external exposure. Can we get 15 minutes this afternoon to lock down the IAM roles?\n\n— Mark',
    date: todayAt(8, 42),
    unread: true,
    starred: false,
    labels: ['INBOX', 'UNREAD'],
    messageCount: 2,
  },
  {
    id: 'demo-m3',
    threadId: 'demo-t3',
    accountId: DEMO_WORK_ACCOUNT_ID,
    from: 'Keala Widdifield <keala@company.com>',
    fromName: 'Keala Widdifield',
    fromEmail: 'keala@company.com',
    to: 'paul@company.com',
    subject: 'Q1 Experience Team Offsite — Venue & Agenda',
    snippet:
      'Confirmed the catering and AV setup for Thursday. Sharing the draft run-of-show so we can finalize speaker slots by EOD...',
    bodyText:
      'Hi Paul,\n\nConfirmed the venue, catering, and AV setup for the Experience Team offsite. Draft run-of-show:\n\n- 9:00 AM: Kickoff & Q4 Wins\n- 10:30 AM: Roadmap Deep Dive\n- 1:00 PM: Cross-functional breakouts\n\nLet me know if you want to adjust the afternoon session!\n\nThanks,\nKeala',
    date: todayAt(7, 55),
    unread: true,
    starred: false,
    labels: ['INBOX', 'UNREAD'],
    messageCount: 1,
  },
  {
    id: 'demo-p2',
    threadId: 'demo-tp2',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    from: 'Apple Store <orders@apple.com>',
    fromName: 'Apple Store',
    fromEmail: 'orders@apple.com',
    to: 'paul.personal@gmail.com',
    subject: 'Your order is ready for pickup at FlatIron Crossing',
    snippet:
      'Good news — your Thunderbolt 5 Pro Cable is ready for pickup. Bring a valid photo ID and your order number...',
    bodyText:
      'Hello Paul,\n\nYour Apple Store pickup order is ready.\n\nItem: Thunderbolt 5 (USB-C) Pro Cable (1 m)\nLocation: Apple FlatIron Crossing\nPickup window: Today through Dec 8\n\nSee you soon!',
    date: todayAt(7, 12),
    unread: false,
    starred: true,
    labels: ['INBOX', 'STARRED'],
    messageCount: 1,
  },
  {
    id: 'demo-m4',
    threadId: 'demo-t4',
    accountId: DEMO_WORK_ACCOUNT_ID,
    from: 'Amanda Brown <amanda@company.com>',
    fromName: 'Amanda Brown',
    fromEmail: 'amanda@company.com',
    to: 'paul@company.com',
    subject: 'Re: T2 Values Winners Lunch at Acreage',
    snippet:
      'Reservation is locked in for 12:00 PM under your name. Looking forward to celebrating the team!',
    bodyText:
      'Hey Paul,\n\nThe table for 8 is confirmed at Acreage for 12:00 PM today. I reminded everyone about parking on the north side.\n\nSee you there!\nAmanda',
    date: todayAt(16, 20, -1),
    unread: false,
    starred: true,
    labels: ['INBOX', 'STARRED'],
    messageCount: 2,
  },
  {
    id: 'demo-m5',
    threadId: 'demo-t5',
    accountId: DEMO_WORK_ACCOUNT_ID,
    from: 'Google Workspace Support <workspace-noreply@google.com>',
    fromName: 'Google Workspace Support',
    fromEmail: 'workspace-noreply@google.com',
    to: 'paul@company.com',
    subject: 'Monthly Workspace Security & Access Digest',
    snippet:
      'Your organization passed 100% of 2-Step Verification checks this month. Review newly connected OAuth apps in the Admin Console...',
    bodyText:
      'Monthly Summary:\n\n- 100% of users have 2-Step Verification enrolled\n- 0 suspicious login alerts\n- 2 new internal OAuth apps authorized\n\nNo action required.',
    date: todayAt(11, 5, -1),
    unread: false,
    starred: false,
    labels: ['INBOX'],
    messageCount: 1,
  },
  {
    id: 'demo-m6',
    threadId: 'demo-t6',
    accountId: DEMO_WORK_ACCOUNT_ID,
    from: 'Me <paul@company.com>',
    fromName: 'Me',
    fromEmail: 'paul@company.com',
    to: 'mark.miller@company.com',
    subject: 'Re: Central Hub Workspace Prototype',
    snippet:
      'Spinning up a custom macOS command center that puts Gmail, Calendar, and Google Chat side-by-side so I can customize every pane.',
    bodyText:
      'Spinning up a custom macOS command center that puts Gmail, Calendar, and Google Chat side-by-side so I can customize every pane.',
    date: todayAt(15, 10, -1),
    unread: false,
    starred: false,
    labels: ['SENT'],
    messageCount: 1,
  },
];

export const DEMO_THREADS: Record<string, EmailThread> = {
  'demo-t1': {
    id: 'demo-t1',
    accountId: DEMO_WORK_ACCOUNT_ID,
    subject: 'Contractor Framework Proposal — Ready for Review',
    messages: [
      {
        ...DEMO_EMAILS[0],
        id: 'demo-m1-prev',
        fromName: 'Me',
        fromEmail: 'paul@company.com',
        date: todayAt(15, 15, -1),
        unread: false,
        bodyText:
          'Hey Tyler — once you have a first pass on the contractor framework doc, send it over and I will review before the Ops Team sync.',
      },
      DEMO_EMAILS[0],
    ],
  },
  'demo-tp1': {
    id: 'demo-tp1',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    subject: 'Check-in open: DEN → SFO Flight UA 1420',
    messages: [DEMO_EMAILS[1]],
  },
  'demo-t2': {
    id: 'demo-t2',
    accountId: DEMO_WORK_ACCOUNT_ID,
    subject: 'Google Cloud internal AI tool architecture',
    messages: [DEMO_EMAILS[2]],
  },
  'demo-t3': {
    id: 'demo-t3',
    accountId: DEMO_WORK_ACCOUNT_ID,
    subject: 'Q1 Experience Team Offsite — Venue & Agenda',
    messages: [DEMO_EMAILS[3]],
  },
  'demo-tp2': {
    id: 'demo-tp2',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    subject: 'Your order is ready for pickup at FlatIron Crossing',
    messages: [DEMO_EMAILS[4]],
  },
  'demo-t4': {
    id: 'demo-t4',
    accountId: DEMO_WORK_ACCOUNT_ID,
    subject: 'Re: T2 Values Winners Lunch at Acreage',
    messages: [DEMO_EMAILS[5]],
  },
  'demo-t5': {
    id: 'demo-t5',
    accountId: DEMO_WORK_ACCOUNT_ID,
    subject: 'Monthly Workspace Security & Access Digest',
    messages: [DEMO_EMAILS[6]],
  },
  'demo-t6': {
    id: 'demo-t6',
    accountId: DEMO_WORK_ACCOUNT_ID,
    subject: 'Re: Central Hub Workspace Prototype',
    messages: [DEMO_EMAILS[7]],
  },
};

export const DEMO_EVENTS: CalendarEvent[] = [
  {
    id: 'demo-e0',
    accountId: DEMO_WORK_ACCOUNT_ID,
    calendarId: 'team-ops',
    calendarName: 'Leadership & Ops',
    color: '#8b5cf6',
    title: 'Karl OOO',
    start: dateOnly(0),
    end: dateOnly(1),
    allDay: true,
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e1',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Personal & Family',
    color: '#10b981',
    title: 'Morning Workout',
    start: todayAt(7, 30),
    end: todayAt(8, 30),
    allDay: false,
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e2',
    accountId: DEMO_WORK_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Work (Primary)',
    color: '#3b82f6',
    title: 'Leadership L10 Sync',
    start: todayAt(9, 0),
    end: todayAt(10, 30),
    allDay: false,
    location: "Jim's Office / Google Meet",
    meetLink: 'https://meet.google.com/abc-defg-hij',
    description:
      'Weekly scorecard review, rocks check-in, and IDS priority list.',
    attendees: [
      {
        email: 'mark.miller@company.com',
        displayName: 'Mark Miller',
        responseStatus: 'accepted',
      },
      {
        email: 'tyler@company.com',
        displayName: 'Tyler Kaneshiro',
        responseStatus: 'accepted',
      },
      {
        email: 'paul@company.com',
        displayName: 'You',
        responseStatus: 'accepted',
        self: true,
      },
    ],
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e3',
    accountId: DEMO_WORK_ACCOUNT_ID,
    calendarId: 'team-ops',
    calendarName: 'Leadership & Ops',
    color: '#8b5cf6',
    title: '1:1 — Amanda & Steven',
    start: todayAt(11, 0),
    end: todayAt(11, 45),
    allDay: false,
    meetLink: 'https://meet.google.com/klm-nopq-rst',
    description: 'Walk through Q1 hiring milestones and onboarding timeline.',
    attendees: [
      {
        email: 'amanda@company.com',
        displayName: 'Amanda Brown',
        responseStatus: 'accepted',
      },
      {
        email: 'steven@company.com',
        displayName: 'Steven Taylor',
        responseStatus: 'tentative',
      },
      {
        email: 'paul@company.com',
        displayName: 'You',
        responseStatus: 'accepted',
        self: true,
      },
    ],
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e4',
    accountId: DEMO_WORK_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Work (Primary)',
    color: '#3b82f6',
    title: 'T2 Values Winners Lunch',
    start: todayAt(12, 0),
    end: todayAt(13, 30),
    allDay: false,
    location: 'Acreage (1380 Horizon Ave)',
    description: 'Celebrating Q4 T2 Values Winners with the leadership group.',
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e5',
    accountId: DEMO_WORK_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Work (Primary)',
    color: '#3b82f6',
    title: 'Ops Team Weekly',
    start: todayAt(14, 0),
    end: todayAt(15, 0),
    allDay: false,
    meetLink: 'https://meet.google.com/uvw-xyza-bcd',
    description: 'Review contractor framework proposal & GCP AI tooling scope.',
    selfResponseStatus: 'needsAction',
    attendees: [
      {
        email: 'tyler@company.com',
        displayName: 'Tyler Kaneshiro',
        responseStatus: 'accepted',
      },
      {
        email: 'keala@company.com',
        displayName: 'Keala Widdifield',
        responseStatus: 'accepted',
      },
      {
        email: 'paul@company.com',
        displayName: 'You',
        responseStatus: 'needsAction',
        self: true,
      },
    ],
  },
  {
    id: 'demo-e6',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Personal & Family',
    color: '#10b981',
    title: 'Pick up Apple Store Order & Dinner Prep',
    start: todayAt(17, 15),
    end: todayAt(18, 15),
    allDay: false,
    location: 'FlatIron Crossing',
    description: 'Thunderbolt cable pickup before heading home.',
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e7',
    accountId: DEMO_WORK_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Work (Primary)',
    color: '#3b82f6',
    title: 'Experience Team Design Review',
    start: todayAt(10, 0, 1),
    end: todayAt(11, 0, 1),
    allDay: false,
    meetLink: 'https://meet.google.com/efg-hijk-lmn',
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e8',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Personal & Family',
    color: '#10b981',
    title: 'Flight UA 1420 — DEN → SFO',
    start: todayAt(13, 40, 1),
    end: todayAt(15, 30, 1),
    allDay: false,
    location: 'Denver International Airport, Gate B32',
    selfResponseStatus: 'accepted',
  },
  {
    id: 'demo-e9',
    accountId: DEMO_WORK_ACCOUNT_ID,
    calendarId: 'primary',
    calendarName: 'Work (Primary)',
    color: '#3b82f6',
    title: 'All-Hands Preview & Slides Check',
    start: todayAt(9, 30, 2),
    end: todayAt(10, 15, 2),
    allDay: false,
    meetLink: 'https://meet.google.com/yza-bcde-fgh',
    selfResponseStatus: 'accepted',
  },
];

export interface DemoChatMessage {
  id: string;
  accountId: string;
  sender: string;
  initials: string;
  color: string;
  preview: string;
  time: string;
  unread: boolean;
  isSpace?: boolean;
  messages: { sender: string; text: string; time: string; isMe?: boolean }[];
}

export const DEMO_CHATS: DemoChatMessage[] = [
  {
    id: 'chat-1',
    accountId: DEMO_WORK_ACCOUNT_ID,
    sender: 'Mark Miller',
    initials: 'MM',
    color: '#3b82f6',
    preview: 'Dude. Love this.',
    time: '9:24 AM',
    unread: false,
    messages: [
      {
        sender: 'You',
        text: 'Putting together a custom Central Hub desktop app for Gmail, Calendar, and Chat.',
        time: '9:21 AM',
        isMe: true,
      },
      { sender: 'Mark Miller', text: 'Dude. Love this.', time: '9:24 AM' },
    ],
  },
  {
    id: 'chat-2',
    accountId: DEMO_WORK_ACCOUNT_ID,
    sender: 'Tyler Kaneshiro',
    initials: 'TK',
    color: '#8b5cf6',
    preview: "Here's the contractor framework proposal. Probably 75% accurate.",
    time: 'Yesterday',
    unread: true,
    messages: [
      {
        sender: 'Tyler Kaneshiro',
        text: "Here's the contractor framework proposal. It's probably 75% accurate. Not sure if the breakdowns of section leads make sense yet.",
        time: 'Yesterday',
      },
    ],
  },
  {
    id: 'chat-3',
    accountId: DEMO_WORK_ACCOUNT_ID,
    sender: 'Experience Team',
    initials: 'ET',
    color: '#10b981',
    preview: 'Keala: Offsite agenda is posted in the Drive folder!',
    time: '8:50 AM',
    unread: true,
    isSpace: true,
    messages: [
      {
        sender: 'Keala Widdifield',
        text: 'Offsite agenda is posted in the Drive folder — drop comments before 3pm!',
        time: '8:50 AM',
      },
    ],
  },
  {
    id: 'chat-p1',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    sender: 'Family Group',
    initials: 'FG',
    color: '#10b981',
    preview: 'What time do you land in SFO tomorrow?',
    time: '9:10 AM',
    unread: true,
    isSpace: true,
    messages: [
      {
        sender: 'Sarah',
        text: 'What time do you land in SFO tomorrow?',
        time: '9:10 AM',
      },
    ],
  },
  {
    id: 'chat-p2',
    accountId: DEMO_PERSONAL_ACCOUNT_ID,
    sender: 'Alex Chen',
    initials: 'AC',
    color: '#f59e0b',
    preview: 'Still on for coffee Friday morning?',
    time: 'Yesterday',
    unread: false,
    messages: [
      {
        sender: 'Alex Chen',
        text: 'Still on for coffee Friday morning?',
        time: 'Yesterday',
      },
    ],
  },
];
