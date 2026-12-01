import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type {
  GoogleAccount,
  GoogleAccountProfile,
  LayoutPreferences,
} from '../src/types/hub';

export interface StoredGoogleCredentials {
  clientId: string;
  clientSecret?: string;
}

export interface StoredGoogleAccount extends GoogleAccount {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope?: string;
}

interface LegacyStoredGoogleTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope?: string;
  profile?: GoogleAccountProfile;
}

export const ACCOUNT_COLOR_PALETTE = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#8b5cf6', // violet
  '#f59e0b', // amber
  '#ec4899', // pink
  '#06b6d4', // cyan
];

export function deriveDefaultAccountLabel(email: string): string {
  const [local, domain = ''] = email.toLowerCase().split('@');
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return 'Personal';
  }
  const domainRoot = domain.split('.')[0];
  if (domainRoot && domainRoot.length > 1) {
    return domainRoot.charAt(0).toUpperCase() + domainRoot.slice(1);
  }
  return local ? local.charAt(0).toUpperCase() + local.slice(1) : 'Account';
}

export const DEFAULT_PREFERENCES: LayoutPreferences = {
  paneOrder: ['mail', 'calendar', 'chat'],
  visiblePanes: {
    mail: true,
    calendar: true,
    chat: true,
  },
  paneSizes: {
    mail: 38,
    calendar: 30,
    chat: 32,
  },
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

function getDataDir(): string {
  const dir = path.join(app.getPath('userData'), 'central-hub-data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function readJson<T>(filename: string): T | null {
  const fullPath = path.join(getDataDir(), filename);
  if (!fs.existsSync(fullPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function writeJson(filename: string, data: unknown): void {
  const fullPath = path.join(getDataDir(), filename);
  fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), 'utf8');
}

function writeEncrypted(filename: string, data: unknown): void {
  const fullPath = path.join(getDataDir(), filename);
  const json = JSON.stringify(data);
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(json);
    fs.writeFileSync(fullPath, encrypted);
  } else {
    fs.writeFileSync(fullPath, json, 'utf8');
  }
}

function readEncrypted<T>(filename: string): T | null {
  const fullPath = path.join(getDataDir(), filename);
  if (!fs.existsSync(fullPath)) return null;
  try {
    const raw = fs.readFileSync(fullPath);
    if (safeStorage.isEncryptionAvailable()) {
      try {
        const decrypted = safeStorage.decryptString(raw);
        return JSON.parse(decrypted) as T;
      } catch {
        return JSON.parse(raw.toString('utf8')) as T;
      }
    }
    return JSON.parse(raw.toString('utf8')) as T;
  } catch {
    return null;
  }
}

function deleteFile(filename: string): void {
  const fullPath = path.join(getDataDir(), filename);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

export function loadPreferences(): LayoutPreferences {
  const saved = readJson<Partial<LayoutPreferences>>('preferences.json');
  if (!saved) return { ...DEFAULT_PREFERENCES };
  return {
    ...DEFAULT_PREFERENCES,
    ...saved,
    visiblePanes: {
      ...DEFAULT_PREFERENCES.visiblePanes,
      ...(saved.visiblePanes ?? {}),
    },
    paneSizes: {
      ...DEFAULT_PREFERENCES.paneSizes,
      ...(saved.paneSizes ?? {}),
    },
  };
}

export function savePreferences(prefs: LayoutPreferences): void {
  writeJson('preferences.json', prefs);
}

export function loadGoogleCredentials(): StoredGoogleCredentials | null {
  return readEncrypted<StoredGoogleCredentials>('google-credentials.enc');
}

export function saveGoogleCredentials(creds: StoredGoogleCredentials): void {
  writeEncrypted('google-credentials.enc', creds);
}

export function loadGoogleAccounts(): StoredGoogleAccount[] {
  const accounts = readEncrypted<StoredGoogleAccount[]>('google-accounts.enc');
  if (accounts && Array.isArray(accounts)) {
    return accounts;
  }

  // Seamless migration from legacy single-account file
  const legacy = readEncrypted<LegacyStoredGoogleTokens>('google-tokens.enc');
  if (legacy?.accessToken) {
    const email = legacy.profile?.email || 'account@google.com';
    const migrated: StoredGoogleAccount = {
      id: email.toLowerCase(),
      email,
      name: legacy.profile?.name || email,
      picture: legacy.profile?.picture,
      label: deriveDefaultAccountLabel(email),
      color: ACCOUNT_COLOR_PALETTE[0],
      accessToken: legacy.accessToken,
      refreshToken: legacy.refreshToken,
      expiresAt: legacy.expiresAt,
      scope: legacy.scope,
    };
    saveGoogleAccounts([migrated]);
    deleteFile('google-tokens.enc');
    return [migrated];
  }

  return [];
}

export function saveGoogleAccounts(accounts: StoredGoogleAccount[]): void {
  if (accounts.length === 0) {
    deleteFile('google-accounts.enc');
    deleteFile('google-tokens.enc');
    return;
  }
  writeEncrypted('google-accounts.enc', accounts);
}

export function upsertGoogleAccount(
  incoming: Omit<StoredGoogleAccount, 'label' | 'color'> & {
    label?: string;
    color?: string;
  },
): StoredGoogleAccount {
  const accounts = loadGoogleAccounts();
  const normalizedId = incoming.id.toLowerCase();
  const idx = accounts.findIndex(a => a.id === normalizedId);

  if (idx !== -1) {
    const existing = accounts[idx];
    const updated: StoredGoogleAccount = {
      ...existing,
      ...incoming,
      id: normalizedId,
      label: incoming.label ?? existing.label,
      color: incoming.color ?? existing.color,
      refreshToken: incoming.refreshToken ?? existing.refreshToken,
    };
    accounts[idx] = updated;
    saveGoogleAccounts(accounts);
    return updated;
  }

  const usedColors = new Set(accounts.map(a => a.color));
  const nextColor =
    incoming.color ??
    ACCOUNT_COLOR_PALETTE.find(c => !usedColors.has(c)) ??
    ACCOUNT_COLOR_PALETTE[accounts.length % ACCOUNT_COLOR_PALETTE.length];

  const created: StoredGoogleAccount = {
    ...incoming,
    id: normalizedId,
    label: incoming.label ?? deriveDefaultAccountLabel(incoming.email),
    color: nextColor,
  };
  accounts.push(created);
  saveGoogleAccounts(accounts);
  return created;
}

export function removeGoogleAccount(accountId?: string): void {
  if (!accountId) {
    saveGoogleAccounts([]);
    return;
  }
  const normalizedId = accountId.toLowerCase();
  const remaining = loadGoogleAccounts().filter(a => a.id !== normalizedId);
  saveGoogleAccounts(remaining);
}

export function updateGoogleAccountMeta(params: {
  accountId: string;
  label?: string;
  color?: string;
}): void {
  const normalizedId = params.accountId.toLowerCase();
  const accounts = loadGoogleAccounts().map(a => {
    if (a.id !== normalizedId) return a;
    return {
      ...a,
      label: params.label?.trim() || a.label,
      color: params.color || a.color,
    };
  });
  saveGoogleAccounts(accounts);
}
