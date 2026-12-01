import { shell } from 'electron';
import crypto from 'node:crypto';
import http from 'node:http';
import type {
  GoogleAccount,
  GoogleAccountProfile,
  GoogleAuthStatus,
} from '../src/types/hub';
import {
  loadGoogleAccounts,
  loadGoogleCredentials,
  removeGoogleAccount,
  saveGoogleAccounts,
  type StoredGoogleAccount,
  updateGoogleAccountMeta,
  upsertGoogleAccount,
} from './storage';

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_ENDPOINT =
  'https://www.googleapis.com/oauth2/v2/userinfo';

const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar',
].join(' ');

function base64UrlEncode(buf: Buffer): string {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function toPublicAccount(acc: StoredGoogleAccount): GoogleAccount {
  return {
    id: acc.id,
    email: acc.email,
    name: acc.name,
    picture: acc.picture,
    label: acc.label,
    color: acc.color,
  };
}

export function getGoogleAuthStatus(): GoogleAuthStatus {
  const creds = loadGoogleCredentials();
  const stored = loadGoogleAccounts();
  const accounts = stored.map(toPublicAccount);
  const first = accounts[0];
  return {
    connected: accounts.length > 0,
    hasCredentials: Boolean(creds?.clientId),
    clientId: creds?.clientId,
    accounts,
    profile: first
      ? { email: first.email, name: first.name, picture: first.picture }
      : undefined,
  };
}

export function getTargetAccounts(accountIds?: string[]): StoredGoogleAccount[] {
  const all = loadGoogleAccounts();
  if (!accountIds || accountIds.length === 0) return all;
  const set = new Set(accountIds.map(id => id.toLowerCase()));
  return all.filter(a => set.has(a.id));
}

async function fetchUserProfile(
  accessToken: string,
): Promise<GoogleAccountProfile | undefined> {
  const res = await fetch(GOOGLE_USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return undefined;
  const data = (await res.json()) as {
    email?: string;
    name?: string;
    picture?: string;
  };
  if (!data.email) return undefined;
  return {
    email: data.email,
    name: data.name || data.email,
    picture: data.picture,
  };
}

export async function getValidAccessToken(accountId?: string): Promise<string> {
  const accounts = loadGoogleAccounts();
  if (accounts.length === 0) {
    throw new Error('Not signed in to Google Workspace');
  }

  const normalizedId = accountId?.toLowerCase();
  const account = normalizedId
    ? accounts.find(a => a.id === normalizedId)
    : accounts[0];

  if (!account?.accessToken) {
    throw new Error(
      accountId
        ? `Account ${accountId} is not connected`
        : 'Not signed in to Google Workspace',
    );
  }

  // Still valid with 2-minute buffer
  if (Date.now() < account.expiresAt - 120_000) {
    return account.accessToken;
  }

  if (!account.refreshToken) {
    throw new Error(
      `Session expired for ${account.email} — please reconnect in Settings`,
    );
  }

  const creds = loadGoogleCredentials();
  if (!creds?.clientId) {
    throw new Error('Google OAuth credentials are missing');
  }

  const body = new URLSearchParams({
    client_id: creds.clientId,
    grant_type: 'refresh_token',
    refresh_token: account.refreshToken,
  });
  if (creds.clientSecret) {
    body.set('client_secret', creds.clientSecret);
  }

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Failed to refresh token for ${account.email}: ${errText}`,
    );
  }

  const refreshed = (await res.json()) as {
    access_token: string;
    expires_in: number;
    scope?: string;
  };

  const updatedAccounts = loadGoogleAccounts().map(a =>
    a.id === account.id
      ? {
          ...a,
          accessToken: refreshed.access_token,
          expiresAt: Date.now() + refreshed.expires_in * 1000,
          scope: refreshed.scope ?? a.scope,
        }
      : a,
  );
  saveGoogleAccounts(updatedAccounts);
  return refreshed.access_token;
}

export async function signInWithGoogle(): Promise<{
  status: GoogleAuthStatus;
  addedAccount: GoogleAccount;
}> {
  const creds = loadGoogleCredentials();
  if (!creds?.clientId) {
    throw new Error(
      'Please add your Google OAuth Client ID in Settings before signing in.',
    );
  }

  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(
    crypto.createHash('sha256').update(codeVerifier).digest(),
  );
  const state = base64UrlEncode(crypto.randomBytes(16));

  return new Promise((resolve, reject) => {
    let settled = false;
    const server = http.createServer(async (req, res) => {
      if (!req.url) return;
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname !== '/oauth2callback') {
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const returnedState = url.searchParams.get('state');
      const code = url.searchParams.get('code');
      const error = url.searchParams.get('error');

      const finish = (ok: boolean, message: string, err?: Error) => {
        if (settled) return;
        settled = true;
        res.writeHead(ok ? 200 : 400, {
          'Content-Type': 'text/html; charset=utf-8',
        });
        res.end(`
          <!doctype html>
          <html>
            <body style="font-family:-apple-system,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#09090b;color:#f4f4f5;">
              <div style="text-align:center;max-width:420px;padding:32px;border:1px solid #27272a;border-radius:16px;background:#18181b;">
                <h2 style="margin:0 0 8px;">${ok ? 'Connected to Central Hub' : 'Sign-in Failed'}</h2>
                <p style="margin:0;color:#a1a1aa;font-size:14px;">${message}</p>
              </div>
            </body>
          </html>
        `);
        server.close();
        if (err) {
          reject(err);
        }
      };

      if (error) {
        finish(false, `Google returned: ${error}`, new Error(error));
        return;
      }
      if (!code || returnedState !== state) {
        finish(
          false,
          'Invalid OAuth callback state.',
          new Error('Invalid OAuth state'),
        );
        return;
      }

      try {
        const address = server.address();
        const port =
          typeof address === 'object' && address ? address.port : 0;
        const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;

        const tokenBody = new URLSearchParams({
          code,
          client_id: creds.clientId,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: codeVerifier,
        });
        if (creds.clientSecret) {
          tokenBody.set('client_secret', creds.clientSecret);
        }

        const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: tokenBody.toString(),
        });

        if (!tokenRes.ok) {
          const text = await tokenRes.text();
          throw new Error(`Token exchange failed: ${text}`);
        }

        const tokenData = (await tokenRes.json()) as {
          access_token: string;
          refresh_token?: string;
          expires_in: number;
          scope?: string;
        };

        const profile = await fetchUserProfile(tokenData.access_token);
        const email = profile?.email || `account-${Date.now()}@google.com`;
        const stored = upsertGoogleAccount({
          id: email.toLowerCase(),
          email,
          name: profile?.name || email,
          picture: profile?.picture,
          accessToken: tokenData.access_token,
          refreshToken: tokenData.refresh_token,
          expiresAt: Date.now() + tokenData.expires_in * 1000,
          scope: tokenData.scope,
        });

        finish(
          true,
          `Connected ${stored.email}. You can close this tab and return to Central Hub.`,
        );
        resolve({
          status: getGoogleAuthStatus(),
          addedAccount: toPublicAccount(stored),
        });
      } catch (err) {
        const e = err instanceof Error ? err : new Error(String(err));
        finish(false, e.message, e);
      }
    });

    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Failed to start local OAuth callback server'));
        return;
      }
      const redirectUri = `http://127.0.0.1:${address.port}/oauth2callback`;
      const authUrl = new URL(GOOGLE_AUTH_ENDPOINT);
      authUrl.searchParams.set('client_id', creds.clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', SCOPES);
      authUrl.searchParams.set('access_type', 'offline');
      // Always show Google account picker so users can add multiple accounts cleanly
      authUrl.searchParams.set('prompt', 'select_account consent');
      authUrl.searchParams.set('state', state);
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');

      void shell.openExternal(authUrl.toString());
    });

    setTimeout(() => {
      if (!settled) {
        settled = true;
        server.close();
        reject(new Error('Google sign-in timed out after 3 minutes.'));
      }
    }, 180_000);
  });
}

export function signOutGoogle(accountId?: string): GoogleAuthStatus {
  removeGoogleAccount(accountId);
  return getGoogleAuthStatus();
}

export function updateAccountMeta(params: {
  accountId: string;
  label?: string;
  color?: string;
}): GoogleAuthStatus {
  updateGoogleAccountMeta(params);
  return getGoogleAuthStatus();
}
