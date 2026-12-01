import { Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GoogleAccount, SendEmailPayload } from '../types/hub';

interface ComposeModalProps {
  open: boolean;
  accounts: GoogleAccount[];
  defaultAccountId?: string;
  onClose: () => void;
  onSend: (payload: SendEmailPayload) => Promise<void>;
}

export function ComposeModal({
  open,
  accounts,
  defaultAccountId,
  onClose,
  onSend,
}: ComposeModalProps) {
  const [fromAccountId, setFromAccountId] = useState(
    defaultAccountId || accounts[0]?.id || '',
  );
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFromAccountId(defaultAccountId || accounts[0]?.id || '');
    }
  }, [open, defaultAccountId, accounts]);

  if (!open) return null;

  const submit = async () => {
    if (!to.trim() || !subject.trim()) {
      setError('Please enter a recipient and subject.');
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onSend({
        accountId: fromAccountId || accounts[0]?.id,
        to: to.trim(),
        subject: subject.trim(),
        body: body.trim(),
      });
      setTo('');
      setSubject('');
      setBody('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            New Email
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600 dark:bg-red-950/50 dark:text-red-400">
              {error}
            </p>
          )}

          {accounts.length > 1 && (
            <div className="flex items-center gap-2">
              <label className="w-10 text-xs font-medium text-zinc-500">
                From
              </label>
              <select
                value={fromAccountId}
                onChange={e => setFromAccountId(e.target.value)}
                className="flex-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.label} — {acc.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          <input
            type="email"
            value={to}
            onChange={e => setTo(e.target.value)}
            placeholder="To (e.g. alex@company.com)"
            autoFocus
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <input
            type="text"
            value={subject}
            onChange={e => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
          <textarea
            rows={7}
            value={body}
            onChange={e => setBody(e.target.value)}
            onKeyDown={e => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder="Write your message..."
            className="w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-relaxed text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
          <span className="text-[11px] text-zinc-400">⌘↵ to send</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void submit()}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? 'Sending...' : 'Send'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
