import DOMPurify from 'dompurify';
import {
  Archive,
  ArrowLeft,
  ExternalLink,
  Loader2,
  Mail,
  MailOpen,
  Maximize2,
  Minimize2,
  Paperclip,
  PenSquare,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { type MouseEvent, type UIEvent, useState } from 'react';
import type {
  DensityMode,
  EmailMessage,
  EmailThread,
  GoogleAccount,
  MailFilter,
  SendEmailPayload,
} from '../types/hub';

interface MailPaneProps {
  emails: EmailMessage[];
  accountMap: Map<string, GoogleAccount>;
  showAccountBadges: boolean;
  filter: MailFilter;
  onFilterChange: (f: MailFilter) => void;
  query: string;
  onQueryChange: (q: string) => void;
  selectedThreadId: string | null;
  selectedThread: EmailThread | null;
  onSelectThread: (threadId: string | null, accountId?: string) => void;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  loadingThread: boolean;
  density: DensityMode;
  isFocused: boolean;
  onToggleFocus: () => void;
  onCompose: () => void;
  onModify: (
    email: EmailMessage,
    action: 'archive' | 'markRead' | 'markUnread' | 'star' | 'unstar' | 'trash',
  ) => void;
  onSendReply: (payload: SendEmailPayload) => Promise<void>;
  onOpenExternal: (url: string) => void;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (name.slice(0, 2) || '?').toUpperCase();
}

const AVATAR_COLORS = [
  'bg-blue-500/15 text-blue-600 dark:text-blue-400',
  'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  'bg-rose-500/15 text-rose-600 dark:text-rose-400',
];

function avatarColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function MailPane({
  emails,
  accountMap,
  showAccountBadges,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  selectedThreadId,
  selectedThread,
  onSelectThread,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  loadingThread,
  density,
  isFocused,
  onToggleFocus,
  onCompose,
  onModify,
  onSendReply,
  onOpenExternal,
}: MailPaneProps) {
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const selectedListEmail = emails.find(
    e =>
      e.threadId === selectedThreadId &&
      (!selectedThread || e.accountId === selectedThread.accountId),
  );
  const selectedThreadAccount = selectedThread
    ? accountMap.get(selectedThread.accountId)
    : selectedListEmail
      ? accountMap.get(selectedListEmail.accountId)
      : undefined;

  const handleReplySubmit = async () => {
    if (!replyBody.trim() || !selectedThread) return;
    const latest = selectedThread.messages[selectedThread.messages.length - 1];
    if (!latest) return;

    setSendingReply(true);
    try {
      const subject = selectedThread.subject.startsWith('Re:')
        ? selectedThread.subject
        : `Re: ${selectedThread.subject}`;
      await onSendReply({
        accountId: selectedThread.accountId,
        to: latest.fromEmail,
        subject,
        body: replyBody.trim(),
        threadId: selectedThread.id,
      });
      setReplyBody('');
    } finally {
      setSendingReply(false);
    }
  };

  const handleListScroll = (e: UIEvent<HTMLDivElement>) => {
    if (!hasMore || loadingMore || loading) return;
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 180) {
      onLoadMore();
    }
  };

  const filters: { id: MailFilter; label: string }[] = [
    { id: 'inbox', label: 'Inbox' },
    { id: 'unread', label: 'Unread' },
    { id: 'starred', label: 'Starred' },
    { id: 'sent', label: 'Sent' },
    { id: 'all', label: 'All Mail' },
  ];

  const isCompact = density === 'compact';

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Pane Header */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-zinc-200/80 px-3 dark:border-zinc-800/80">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-red-500" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Gmail
          </h2>
          <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {emails.length}
            {hasMore ? '+' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onCompose}
            className="flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white shadow-sm hover:bg-blue-500"
            title="Compose Email (C)"
          >
            <PenSquare className="h-3 w-3" />
            <span>Compose</span>
          </button>
          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            title={isFocused ? 'Restore Split View' : 'Maximize Mail'}
          >
            {isFocused ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Thread Reader View (or Split inside Mail when focused) */}
      {selectedThreadId && !isFocused ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Reader Toolbar */}
          <div className="flex items-center justify-between border-b border-zinc-200/80 bg-zinc-50/70 px-3 py-2 dark:border-zinc-800/80 dark:bg-zinc-900/50">
            <button
              type="button"
              onClick={() => onSelectThread(null)}
              className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            {selectedListEmail && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onModify(selectedListEmail, 'archive')}
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  title="Archive"
                >
                  <Archive className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onModify(
                      selectedListEmail,
                      selectedListEmail.starred ? 'unstar' : 'star',
                    )
                  }
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
                  title={selectedListEmail.starred ? 'Unstar' : 'Star'}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      selectedListEmail.starred
                        ? 'fill-amber-400 text-amber-400'
                        : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onModify(selectedListEmail, 'trash')}
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                  title="Move to Trash"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const authParam = selectedThreadAccount?.email
                      ? `?authuser=${encodeURIComponent(selectedThreadAccount.email)}`
                      : '';
                    onOpenExternal(
                      `https://mail.google.com/mail/${authParam}#inbox/${selectedThreadId}`,
                    );
                  }}
                  className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  title="Open in Gmail Web"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <ThreadContent
            thread={selectedThread}
            account={selectedThreadAccount}
            showAccountBadge={showAccountBadges}
            loading={loadingThread}
            replyBody={replyBody}
            setReplyBody={setReplyBody}
            sendingReply={sendingReply}
            onSendReply={handleReplySubmit}
            onOpenExternal={onOpenExternal}
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Inbox List Column */}
          <div
            className={`flex min-h-0 flex-col ${
              isFocused && selectedThreadId
                ? 'w-[380px] shrink-0 border-r border-zinc-200/80 dark:border-zinc-800/80'
                : 'flex-1'
            }`}
          >
            {/* Filter & Search Bar */}
            <div className="space-y-2 border-b border-zinc-200/80 p-2.5 dark:border-zinc-800/80">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={e => onQueryChange(e.target.value)}
                  placeholder="Search Gmail..."
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-blue-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => onQueryChange('')}
                    className="absolute right-2 top-2 text-zinc-400 hover:text-zinc-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {filters.map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onFilterChange(f.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      filter === f.id
                        ? 'bg-blue-600/15 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300'
                        : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Email Rows */}
            <div
              onScroll={handleListScroll}
              className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900"
            >
              {loading && emails.length === 0 ? (
                <div className="flex h-40 items-center justify-center text-xs text-zinc-400">
                  Loading messages...
                </div>
              ) : emails.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center gap-1.5 px-6 text-center text-xs text-zinc-400">
                  <MailOpen className="h-6 w-6 opacity-40" />
                  <p className="font-medium text-zinc-500 dark:text-zinc-400">
                    All caught up
                  </p>
                  <p className="text-[11px]">
                    No messages match this filter right now.
                  </p>
                </div>
              ) : (
                emails.map(email => {
                  const isSelected =
                    selectedThreadId === email.threadId &&
                    (!selectedThread ||
                      selectedThread.accountId === email.accountId);
                  const acc = accountMap.get(email.accountId);
                  return (
                    <div
                      key={`${email.accountId}:${email.id}`}
                      onClick={() =>
                        onSelectThread(email.threadId, email.accountId)
                      }
                      className={`group relative flex cursor-pointer items-start gap-2.5 px-3 transition-colors ${
                        isCompact ? 'py-2' : 'py-3'
                      } ${
                        isSelected
                          ? 'bg-blue-50/90 dark:bg-blue-950/30'
                          : email.unread
                            ? 'bg-white hover:bg-zinc-50 dark:bg-zinc-950 dark:hover:bg-zinc-900/70'
                            : 'bg-zinc-50/40 hover:bg-zinc-50 dark:bg-zinc-950/60 dark:hover:bg-zinc-900/50'
                      }`}
                    >
                      {/* Unread dot */}
                      <div className="mt-1.5 flex w-2 shrink-0 justify-center">
                        {email.unread && (
                          <span className="h-2 w-2 rounded-full bg-blue-500" />
                        )}
                      </div>

                      {/* Avatar */}
                      {!isCompact && (
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${avatarColor(
                            email.fromName,
                          )}`}
                        >
                          {getInitials(email.fromName)}
                        </div>
                      )}

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={`truncate text-xs ${
                                email.unread
                                  ? 'font-semibold text-zinc-900 dark:text-zinc-50'
                                  : 'font-medium text-zinc-700 dark:text-zinc-300'
                              }`}
                            >
                              {email.fromName}
                            </span>
                            {showAccountBadges && acc && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-zinc-100 px-1.5 py-0.2 text-[9.5px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: acc.color }}
                                />
                                {acc.label}
                              </span>
                            )}
                            {email.messageCount && email.messageCount > 1 && (
                              <span className="rounded bg-zinc-200/80 px-1 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                                {email.messageCount}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0 text-[11px] text-zinc-400 group-hover:hidden">
                            {formatShortTime(email.date)}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span
                            className={`truncate text-xs ${
                              email.unread
                                ? 'font-semibold text-zinc-800 dark:text-zinc-100'
                                : 'text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {email.subject}
                          </span>
                          {email.hasAttachments && (
                            <Paperclip className="h-3 w-3 shrink-0 text-zinc-400" />
                          )}
                        </div>

                        {!isCompact && (
                          <p className="mt-0.5 line-clamp-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                            {email.snippet}
                          </p>
                        )}
                      </div>

                      {/* Quick Hover Actions */}
                      <div
                        className="absolute right-2 top-2 hidden items-center gap-0.5 rounded-md border border-zinc-200 bg-white/95 p-0.5 shadow-sm group-hover:flex dark:border-zinc-700 dark:bg-zinc-900/95"
                        onClick={e => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onModify(email, 'archive')}
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          title="Archive"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModify(
                              email,
                              email.starred ? 'unstar' : 'star',
                            )
                          }
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          title={email.starred ? 'Unstar' : 'Star'}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              email.starred
                                ? 'fill-amber-400 text-amber-400'
                                : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onModify(
                              email,
                              email.unread ? 'markRead' : 'markUnread',
                            )
                          }
                          className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          title={
                            email.unread ? 'Mark as Read' : 'Mark as Unread'
                          }
                        >
                          <MailOpen className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onModify(email, 'trash')}
                          className="rounded p-1 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          title="Trash"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}

              {emails.length > 0 && hasMore && (
                <div className="p-2.5 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={onLoadMore}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-1.5 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                  >
                    {loadingMore && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {loadingMore ? 'Loading older emails...' : 'Load more emails'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Side-by-side Reader when Mail is Maximized */}
          {isFocused && (
            <div className="flex min-h-0 flex-1 flex-col bg-zinc-50/40 dark:bg-zinc-950">
              {selectedThreadId ? (
                <ThreadContent
                  thread={selectedThread}
                  account={selectedThreadAccount}
                  showAccountBadge={showAccountBadges}
                  loading={loadingThread}
                  replyBody={replyBody}
                  setReplyBody={setReplyBody}
                  sendingReply={sendingReply}
                  onSendReply={handleReplySubmit}
                  onOpenExternal={onOpenExternal}
                />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-zinc-400">
                  <Mail className="h-8 w-8 opacity-30" />
                  <p>Select a conversation to read</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ThreadContent({
  thread,
  account,
  showAccountBadge,
  loading,
  replyBody,
  setReplyBody,
  sendingReply,
  onSendReply,
  onOpenExternal,
}: {
  thread: EmailThread | null;
  account?: GoogleAccount;
  showAccountBadge: boolean;
  loading: boolean;
  replyBody: string;
  setReplyBody: (v: string) => void;
  sendingReply: boolean;
  onSendReply: () => Promise<void>;
  onOpenExternal: (url: string) => void;
}) {
  if (loading || !thread) {
    return (
      <div className="flex flex-1 items-center justify-center text-xs text-zinc-400">
        {loading ? 'Loading thread...' : 'No message selected'}
      </div>
    );
  }

  const handleEmailLinkClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href')?.trim();
    if (!rawHref) return;
    e.preventDefault();
    if (
      rawHref.startsWith('http://') ||
      rawHref.startsWith('https://') ||
      rawHref.startsWith('mailto:')
    ) {
      onOpenExternal(rawHref);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto p-4 select-text">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
            {thread.subject}
          </h3>
          {showAccountBadge && account && (
            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: account.color }}
              />
              {account.label} · {account.email}
            </span>
          )}
        </div>

        {thread.messages.map(msg => (
          <article
            key={msg.id}
            className="rounded-xl border border-zinc-200/80 bg-white p-3.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-zinc-100 pb-2 dark:border-zinc-800">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {msg.fromName}
                </div>
                <div className="truncate text-[11px] text-zinc-400">
                  {msg.fromEmail}
                </div>
              </div>
              <span className="shrink-0 text-[11px] text-zinc-400">
                {new Date(msg.date).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </span>
            </div>

            {msg.bodyHtml ? (
              <div
                onClick={handleEmailLinkClick}
                className="email-prose text-zinc-800 dark:text-zinc-200"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(msg.bodyHtml, {
                    USE_PROFILES: { html: true },
                    FORBID_TAGS: ['script', 'iframe', 'object', 'embed'],
                  }),
                }}
              />
            ) : (
              <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-200">
                {msg.bodyText}
              </pre>
            )}

            {msg.attachments && msg.attachments.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                {msg.attachments.map(att => (
                  <span
                    key={att.filename}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  >
                    <Paperclip className="h-3 w-3" />
                    {att.filename}
                  </span>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Inline Quick Reply */}
      <div className="shrink-0 border-t border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800/80 dark:bg-zinc-900/80">
        <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-2 focus-within:border-blue-500 dark:border-zinc-700 dark:bg-zinc-950">
          <textarea
            rows={2}
            value={replyBody}
            onChange={e => setReplyBody(e.target.value)}
            onKeyDown={e => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void onSendReply();
              }
            }}
            placeholder={
              account
                ? `Reply as ${account.email}... (⌘Enter to send)`
                : 'Write a quick reply... (⌘Enter to send)'
            }
            className="w-full resize-none bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
          />
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-zinc-400">
              Press ⌘↵ to send
            </span>
            <button
              type="button"
              disabled={sendingReply || !replyBody.trim()}
              onClick={() => void onSendReply()}
              className="flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
            >
              <Send className="h-3 w-3" />
              {sendingReply ? 'Sending...' : 'Reply'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
