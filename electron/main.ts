import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  type Session,
  session,
  shell,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CreateEventPayload,
  LayoutPreferences,
  MailFilter,
  SendEmailPayload,
} from '../src/types/hub';
import {
  createCalendarEvent,
  listCalendarEvents,
  listCalendars,
  rsvpCalendarEvent,
} from './calendarService';
import {
  getThread,
  listEmails,
  modifyEmail,
  sendEmail,
} from './gmailService';
import {
  getGoogleAuthStatus,
  signInWithGoogle,
  signOutGoogle,
  updateAccountMeta,
} from './googleAuth';
import {
  loadPreferences,
  saveGoogleCredentials,
  savePreferences,
} from './storage';

const CHROME_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

let mainWindow: BrowserWindow | null = null;
const configuredSessions = new WeakSet<Session>();

function configureChatSession(targetSession: Session): void {
  if (configuredSessions.has(targetSession)) return;
  configuredSessions.add(targetSession);
  targetSession.setUserAgent(CHROME_USER_AGENT);
  targetSession.setPermissionRequestHandler((_wc, permission, callback) => {
    const allowed = [
      'notifications',
      'media',
      'clipboard-read',
      'clipboard-sanitized-write',
    ];
    callback(allowed.includes(permission));
  });
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function isGoogleAuthOrChatUrl(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return (
      hostname === 'accounts.google.com' ||
      hostname === 'chat.google.com' ||
      hostname === 'mail.google.com' ||
      (hostname.endsWith('.google.com') &&
        (hostname.includes('accounts') || hostname.includes('chat')))
    );
  } catch {
    return false;
  }
}

function getAppEntry(): { devUrl?: string; indexPath: string } {
  return {
    devUrl: process.env.VITE_DEV_SERVER_URL,
    indexPath: path.join(__dirname, '../dist/index.html'),
  };
}

function loadMainApp(win: BrowserWindow): void {
  const { devUrl, indexPath } = getAppEntry();
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(indexPath);
  }
}

function isAppOriginUrl(url: string): boolean {
  const { devUrl, indexPath } = getAppEntry();
  try {
    const parsed = new URL(url);
    if (devUrl) {
      return parsed.origin === new URL(devUrl).origin;
    }
    return (
      parsed.protocol === 'file:' &&
      decodeURIComponent(parsed.pathname) === path.resolve(indexPath)
    );
  } catch {
    return false;
  }
}

function createWindow(): void {
  const isMac = process.platform === 'darwin';

  mainWindow = new BrowserWindow({
    width: 1520,
    height: 940,
    minWidth: 960,
    minHeight: 620,
    title: 'Central Hub',
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: isMac ? { x: 14, y: 13 } : undefined,
    backgroundColor: '#09090b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: true,
    },
  });

  loadMainApp(mainWindow);

  // Never let clicked links (e.g. inside HTML emails) hijack the Central Hub window
  const handleExternalNavigation = (event: Electron.Event, url: string) => {
    if (isAppOriginUrl(url)) return;
    event.preventDefault();
    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
  };
  mainWindow.webContents.on('will-navigate', handleExternalNavigation);
  mainWindow.webContents.on('will-redirect', handleExternalNavigation);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupAppMenu(): void {
  const isMac = process.platform === 'darwin';
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: 'Central Hub',
            submenu: [
              { role: 'about' as const, label: 'About Central Hub' },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const, label: 'Hide Central Hub' },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const, label: 'Quit Central Hub' },
            ],
          },
        ]
      : []),
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Return to Central Hub',
          accelerator: 'CmdOrCtrl+Shift+H',
          click: () => {
            if (mainWindow) {
              loadMainApp(mainWindow);
            }
          },
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac
          ? [{ type: 'separator' as const }, { role: 'front' as const }]
          : [{ role: 'close' as const }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerIpcHandlers(): void {
  ipcMain.handle('prefs:get', () => loadPreferences());
  ipcMain.handle('prefs:save', (_e, prefs: LayoutPreferences) => {
    savePreferences(prefs);
  });

  ipcMain.handle('auth:status', () => getGoogleAuthStatus());
  ipcMain.handle(
    'auth:saveCredentials',
    (_e, creds: { clientId: string; clientSecret?: string }) => {
      saveGoogleCredentials({
        clientId: creds.clientId.trim(),
        clientSecret: creds.clientSecret?.trim() || undefined,
      });
      return getGoogleAuthStatus();
    },
  );
  ipcMain.handle('auth:importCredentialsFile', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Select Google OAuth Client JSON',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }
    try {
      const raw = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8')) as {
        installed?: { client_id?: string; client_secret?: string };
        web?: { client_id?: string; client_secret?: string };
        client_id?: string;
        client_secret?: string;
      };
      const block = raw.installed ?? raw.web ?? raw;
      if (!block.client_id) {
        return {
          error:
            'Could not find client_id in that JSON file. Export a Desktop App OAuth client from Google Cloud Console.',
        };
      }
      saveGoogleCredentials({
        clientId: block.client_id,
        clientSecret: block.client_secret,
      });
      return { status: getGoogleAuthStatus() };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to parse JSON file',
      };
    }
  });
  ipcMain.handle('auth:signIn', async () => {
    try {
      const { status, addedAccount } = await signInWithGoogle();
      return { ok: true, status, addedAccount };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google sign-in failed',
      };
    }
  });
  ipcMain.handle('auth:signOut', (_e, accountId?: string) =>
    signOutGoogle(accountId),
  );
  ipcMain.handle(
    'auth:updateAccountMeta',
    (_e, params: { accountId: string; label?: string; color?: string }) =>
      updateAccountMeta(params),
  );

  ipcMain.handle(
    'gmail:list',
    (
      _e,
      params: {
        filter: MailFilter;
        query?: string;
        maxResults?: number;
        accountIds?: string[];
        pageTokens?: Record<string, string>;
      },
    ) => listEmails(params),
  );
  ipcMain.handle(
    'gmail:getThread',
    (_e, params: { accountId: string; threadId: string }) => getThread(params),
  );
  ipcMain.handle(
    'gmail:modify',
    (
      _e,
      params: {
        accountId: string;
        messageId: string;
        threadId?: string;
        action:
          | 'archive'
          | 'markRead'
          | 'markUnread'
          | 'star'
          | 'unstar'
          | 'trash';
      },
    ) => modifyEmail(params),
  );
  ipcMain.handle('gmail:send', (_e, payload: SendEmailPayload) =>
    sendEmail(payload),
  );

  ipcMain.handle('calendar:listCalendars', (_e, accountIds?: string[]) =>
    listCalendars(accountIds),
  );
  ipcMain.handle(
    'calendar:listEvents',
    (
      _e,
      params: {
        timeMin: string;
        timeMax: string;
        accountIds?: string[];
        calendarIds?: string[];
      },
    ) => listCalendarEvents(params),
  );
  ipcMain.handle('calendar:createEvent', (_e, payload: CreateEventPayload) =>
    createCalendarEvent(payload),
  );
  ipcMain.handle(
    'calendar:rsvp',
    (
      _e,
      params: {
        accountId: string;
        calendarId: string;
        eventId: string;
        status: 'accepted' | 'declined' | 'tentative';
      },
    ) => rsvpCalendarEvent(params),
  );

  ipcMain.handle('shell:openExternal', async (_e, url: string) => {
    if (isSafeExternalUrl(url)) {
      await shell.openExternal(url);
    }
  });
  ipcMain.handle('app:version', () => app.getVersion());
}

app.setName('Central Hub');

app.whenReady().then(() => {
  // Pre-configure default Google Chat partition
  configureChatSession(session.fromPartition('persist:google-chat'));

  // Dynamically configure every per-account Google Chat webview partition & keep auth popups isolated per session
  app.on('web-contents-created', (_event, contents) => {
    if (contents.getType() === 'webview') {
      configureChatSession(contents.session);
      contents.setUserAgent(CHROME_USER_AGENT);
      contents.setWindowOpenHandler(({ url }) => {
        if (isGoogleAuthOrChatUrl(url)) {
          return {
            action: 'allow',
            overrideBrowserWindowOptions: {
              width: 520,
              height: 680,
              autoHideMenuBar: true,
              webPreferences: {
                session: contents.session,
              },
            },
          };
        }
        if (isSafeExternalUrl(url)) {
          void shell.openExternal(url);
        }
        return { action: 'deny' };
      });
    }
  });

  setupAppMenu();
  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
