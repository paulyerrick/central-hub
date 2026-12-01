import { app, safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { GoogleAccountProfile, LayoutPreferences } from '../src/types/hub';

export interface StoredGoogleCredentials {
  clientId: string;
  clientSecret?: string;
}

export interface StoredGoogleTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope?: string;
  profile?: GoogleAccountProfile;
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
        // Fallback if previously stored unencrypted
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

export function loadGoogleTokens(): StoredGoogleTokens | null {
  return readEncrypted<StoredGoogleTokens>('google-tokens.enc');
}

export function saveGoogleTokens(tokens: StoredGoogleTokens): void {
  writeEncrypted('google-tokens.enc', tokens);
}

export function clearGoogleTokens(): void {
  deleteFile('google-tokens.enc');
}
