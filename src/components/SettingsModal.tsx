import {
  ArrowLeft,
  ArrowRight,
  Cloud,
  ExternalLink,
  FolderOpen,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  GoogleAuthStatus,
  LayoutPreferences,
  PaneId,
} from '../types/hub';

interface SettingsModalProps {
  open: boolean;
  initialTab?: 'layout' | 'google';
  prefs: LayoutPreferences;
  authStatus: GoogleAuthStatus;
  onClose: () => void;
  onUpdatePrefs: (
    updater:
      | Partial<LayoutPreferences>
      | ((p: LayoutPreferences) => LayoutPreferences),
  ) => void;
  onSaveCredentials: (creds: {
    clientId: string;
    clientSecret?: string;
  }) => Promise<void>;
  onImportCredentialsFile: () => Promise<{
    canceled?: boolean;
    error?: string;
  }>;
  onSignInGoogle: () => Promise<{ ok: boolean; error?: string }>;
  onSignOutGoogle: (accountId?: string) => Promise<void>;
  onUpdateAccountMeta: (params: {
    accountId: string;
    label?: string;
    color?: string;
  }) => Promise<void>;
  onOpenExternal: (url: string) => void;
}

const PANE_LABELS: Record<PaneId, string> = {
  mail: 'Gmail',
  calendar: 'Google Calendar',
  chat: 'Google Chat',
};

const COLOR_SWATCHES = [
  '#3b82f6',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#ef4444',
];

export function SettingsModal({
  open,
  initialTab = 'layout',
  prefs,
  authStatus,
  onClose,
  onUpdatePrefs,
  onSaveCredentials,
  onImportCredentialsFile,
  onSignInGoogle,
  onSignOutGoogle,
  onUpdateAccountMeta,
  onOpenExternal,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'layout' | 'google'>(initialTab);
  const [clientId, setClientId] = useState(authStatus.clientId ?? '');
  const [clientSecret, setClientSecret] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [editingLabels, setEditingLabels] = useState<Record<string, string>>(
    {},
  );

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (authStatus.clientId) setClientId(authStatus.clientId);
    }
  }, [open, initialTab, authStatus.clientId]);

  if (!open) return null;

  const movePane = (pane: PaneId, dir: -1 | 1) => {
    const idx = prefs.paneOrder.indexOf(pane);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= prefs.paneOrder.length) return;
    const next = [...prefs.paneOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    onUpdatePrefs({ paneOrder: next });
  };

  const handleSaveCreds = async () => {
    if (!clientId.trim()) {
      setAuthError('Client ID is required.');
      return;
    }
    setAuthError(null);
    await onSaveCredentials({
      clientId: clientId.trim(),
      clientSecret: clientSecret.trim() || undefined,
    });
  };

  const handleImportFile = async () => {
    setAuthError(null);
    const res = await onImportCredentialsFile();
    if (res.error) setAuthError(res.error);
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await onSignInGoogle();
      if (!res.ok && res.error) {
        setAuthError(res.error);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Central Hub Settings
            </h3>
            <div className="flex items-center rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setTab('layout')}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                  tab === 'layout'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                Layout &amp; Display
              </button>
              <button
                type="button"
                onClick={() => setTab('google')}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                  tab === 'google'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                <Cloud className="h-3.5 w-3.5" />
                Google Accounts
                {authStatus.accounts.length > 0 && (
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    {authStatus.accounts.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'layout' ? (
            <div className="space-y-6">
              {/* Column Order & Visibility */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Column Order &amp; Visibility
                    </h4>
                    <p className="text-[11px] text-zinc-500">
                      Arrange your panes in the exact order you want to see them.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePrefs({
                        paneOrder: ['mail', 'calendar', 'chat'],
                        paneSizes: { mail: 38, calendar: 30, chat: 32 },
                        visiblePanes: { mail: true, calendar: true, chat: true },
                        focusedPane: null,
                      })
                    }
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {prefs.paneOrder.map((paneId, idx) => (
                    <div
                      key={paneId}
                      className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {PANE_LABELS[paneId]}
                        </span>
                        <input
                          type="checkbox"
                          checked={prefs.visiblePanes[paneId]}
                          onChange={e =>
                            onUpdatePrefs(prev => ({
                              ...prev,
                              focusedPane: null,
                              visiblePanes: {
                                ...prev.visiblePanes,
                                [paneId]: e.target.checked,
                              },
                            }))
                          }
                        />
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400">
                          Column {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePane(paneId, -1)}
                            className="rounded p-1 text-zinc-500 hover:bg-zinc-200 disabled:opacity-30 dark:hover:bg-zinc-800"
                            title="Move left"
                          >
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === prefs.paneOrder.length - 1}
                            onClick={() => movePane(paneId, 1)}
                            className="rounded p-1 text-zinc-500 hover:bg-zinc-200 disabled:opacity-30 dark:hover:bg-zinc-800"
                            title="Move right"
                          >
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Appearance */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Theme
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
                    {(['system', 'light', 'dark'] as const).map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => onUpdatePrefs({ theme: t })}
                        className={`rounded-md py-1.5 text-xs font-medium capitalize ${
                          prefs.theme === t
                            ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Inbox Density
                  </label>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-800">
                    {(['comfortable', 'compact'] as const).map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onUpdatePrefs({ density: d })}
                        className={`rounded-md py-1.5 text-xs font-medium capitalize ${
                          prefs.density === d
                            ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                            : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Calendar & Widgets */}
              <div className="space-y-3 rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800">
                <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Calendar &amp; Top Bar Options
                </h4>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-500">
                      Day Starts At
                    </label>
                    <select
                      value={prefs.calendarStartHour}
                      onChange={e =>
                        onUpdatePrefs({
                          calendarStartHour: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {[5, 6, 7, 8, 9].map(h => (
                        <option key={h} value={h}>
                          {h}:00 AM
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-500">
                      Day Ends At
                    </label>
                    <select
                      value={prefs.calendarEndHour}
                      onChange={e =>
                        onUpdatePrefs({
                          calendarEndHour: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {[18, 19, 20, 21, 22, 23].map(h => (
                        <option key={h} value={h}>
                          {h - 12}:00 PM
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                  <span>Show &quot;Next Up&quot; meeting countdown in top bar</span>
                  <input
                    type="checkbox"
                    checked={prefs.showNextUpBanner}
                    onChange={e =>
                      onUpdatePrefs({ showNextUpBanner: e.target.checked })
                    }
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between text-xs text-zinc-700 dark:text-zinc-300">
                  <span>Show declined calendar invitations</span>
                  <input
                    type="checkbox"
                    checked={prefs.showDeclinedEvents}
                    onChange={e =>
                      onUpdatePrefs({ showDeclinedEvents: e.target.checked })
                    }
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Data Source Mode Switch */}
              <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-950">
                <div>
                  <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Active Data Source (Gmail &amp; Calendar)
                  </h4>
                  <p className="text-[11px] text-zinc-500">
                    Switch between sample accounts and your live Google accounts.
                  </p>
                </div>
                <div className="flex items-center rounded-lg bg-zinc-200/70 p-0.5 dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ dataSource: 'demo' })}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      prefs.dataSource === 'demo'
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                        : 'text-zinc-500'
                    }`}
                  >
                    Demo Mode
                  </button>
                  <button
                    type="button"
                    disabled={!authStatus.connected}
                    onClick={() => onUpdatePrefs({ dataSource: 'google' })}
                    className={`rounded-md px-3 py-1 text-xs font-medium disabled:opacity-40 ${
                      prefs.dataSource === 'google'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-zinc-500'
                    }`}
                  >
                    Live Google
                  </button>
                </div>
              </div>

              {/* Connected Accounts List */}
              {authStatus.accounts.length > 0 && (
                <div className="space-y-2.5 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Connected Google Accounts ({authStatus.accounts.length})
                      </h4>
                      <p className="text-[11px] text-zinc-500">
                        Customize badge labels and colors for Unified View.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={authLoading || !authStatus.hasCredentials}
                      onClick={() => void handleSignIn()}
                      className="flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {authLoading ? 'Waiting...' : 'Add Account'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    {authStatus.accounts.map(acc => {
                      const labelValue =
                        editingLabels[acc.id] !== undefined
                          ? editingLabels[acc.id]
                          : acc.label;
                      return (
                        <div
                          key={acc.id}
                          className="flex flex-col gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {acc.picture ? (
                                <img
                                  src={acc.picture}
                                  alt={acc.name}
                                  className="h-8 w-8 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <div
                                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                                  style={{ backgroundColor: acc.color }}
                                >
                                  {acc.label.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                                  {acc.name}
                                </p>
                                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {acc.email}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => void onSignOutGoogle(acc.id)}
                              className="flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            >
                              <LogOut className="h-3 w-3" />
                              Remove
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/70 pt-2 dark:border-zinc-800/80">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-zinc-500">
                                Label:
                              </span>
                              <input
                                type="text"
                                value={labelValue}
                                onChange={e =>
                                  setEditingLabels(prev => ({
                                    ...prev,
                                    [acc.id]: e.target.value,
                                  }))
                                }
                                onBlur={() => {
                                  const trimmed = labelValue.trim();
                                  if (trimmed && trimmed !== acc.label) {
                                    void onUpdateAccountMeta({
                                      accountId: acc.id,
                                      label: trimmed,
                                    });
                                  }
                                }}
                                onKeyDown={e => {
                                  if (e.key === 'Enter') {
                                    (e.target as HTMLInputElement).blur();
                                  }
                                }}
                                className="w-28 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-xs text-zinc-800 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                              />
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-zinc-500">
                                Badge:
                              </span>
                              {COLOR_SWATCHES.map(swatch => (
                                <button
                                  key={swatch}
                                  type="button"
                                  onClick={() =>
                                    void onUpdateAccountMeta({
                                      accountId: acc.id,
                                      color: swatch,
                                    })
                                  }
                                  className={`h-4 w-4 rounded-full transition-transform ${
                                    acc.color === swatch
                                      ? 'scale-110 ring-2 ring-zinc-900 ring-offset-1 dark:ring-white dark:ring-offset-zinc-900'
                                      : 'opacity-70 hover:opacity-100'
                                  }`}
                                  style={{ backgroundColor: swatch }}
                                  title="Pick badge color"
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {authError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {authError}
                </div>
              )}

              {/* OAuth Credentials Setup */}
              <div className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Google OAuth Desktop Credentials
                    </h4>
                    <p className="text-[11px] text-zinc-500">
                      Set up once — reused for all Google accounts you connect.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleImportFile()}
                    className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Import JSON
                  </button>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={clientId}
                    onChange={e => setClientId(e.target.value)}
                    placeholder="OAuth Client ID (e.g. 123456.apps.googleusercontent.com)"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                  <input
                    type="password"
                    value={clientSecret}
                    onChange={e => setClientSecret(e.target.value)}
                    placeholder="Client Secret (optional for Desktop App OAuth)"
                    className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveCreds()}
                    className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                  >
                    Save Credentials
                  </button>
                  <button
                    type="button"
                    disabled={authLoading || !authStatus.hasCredentials}
                    onClick={() => void handleSignIn()}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    {authLoading
                      ? 'Waiting for browser sign-in...'
                      : authStatus.accounts.length > 0
                        ? 'Add Another Google Account'
                        : 'Sign in with Google'}
                  </button>
                </div>
              </div>

              {/* Quick Setup Checklist */}
              <div className="rounded-xl bg-zinc-50 p-4 text-xs text-zinc-600 dark:bg-zinc-950 dark:text-zinc-400">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="font-semibold text-zinc-800 dark:text-zinc-200">
                    2-Minute Google Cloud Setup (Works for Multiple Accounts)
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenExternal(
                        'https://console.cloud.google.com/apis/credentials',
                      )
                    }
                    className="flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Open Google Cloud Console
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
                <ol className="list-decimal space-y-1.5 pl-4 text-[11.5px] leading-relaxed">
                  <li>
                    Create or pick a project in Google Cloud Console and enable{' '}
                    <strong>Gmail API</strong> and{' '}
                    <strong>Google Calendar API</strong>.
                  </li>
                  <li>
                    In <strong>OAuth consent screen</strong>, choose{' '}
                    <strong>External</strong> (Testing) and add all of your
                    Google emails (work + personal) under{' '}
                    <strong>Test Users</strong>.
                  </li>
                  <li>
                    Go to{' '}
                    <strong>
                      Credentials → Create Credentials → OAuth client ID
                    </strong>{' '}
                    and pick <strong>Desktop app</strong>.
                  </li>
                  <li>
                    Download the JSON file, click <strong>Import JSON</strong>{' '}
                    above, then click <strong>Sign in with Google</strong> for
                    each account you want to add.
                  </li>
                </ol>
                <p className="mt-2.5 text-[11px] text-zinc-500">
                  Tip: Each account also gets its own isolated{' '}
                  <strong>Google Chat</strong> login session — switch accounts
                  using the pills at the top of the Chat pane.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
