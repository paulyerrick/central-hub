import type {
  EmailListResult,
  EmailMessage,
  EmailThread,
  MailFilter,
  SendEmailPayload,
} from '../src/types/hub';
import { getTargetAccounts, getValidAccessToken } from './googleAuth';

const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';

interface GmailHeader {
  name: string;
  value: string;
}

interface GmailPart {
  mimeType?: string;
  filename?: string;
  body?: { data?: string; size?: number };
  parts?: GmailPart[];
}

interface GmailMessageRaw {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart & { headers?: GmailHeader[] };
}

function decodeBase64Url(input?: string): string {
  if (!input) return '';
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf8');
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find(h => h.name.toLowerCase() === target)?.value ?? '';
}

function parseSender(raw: string): { fromName: string; fromEmail: string } {
  const match = raw.match(/^(?:"?([^"]*?)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      fromName: (match[1] || match[2]).trim(),
      fromEmail: match[2].trim(),
    };
  }
  const clean = raw.trim();
  return { fromName: clean || 'Unknown', fromEmail: clean };
}

function extractBody(part?: GmailPart): {
  html?: string;
  text: string;
  attachments: { filename: string; mimeType: string; size?: number }[];
} {
  let html: string | undefined;
  let text = '';
  const attachments: { filename: string; mimeType: string; size?: number }[] =
    [];

  const walk = (node?: GmailPart) => {
    if (!node) return;
    if (node.filename && node.filename.length > 0) {
      attachments.push({
        filename: node.filename,
        mimeType: node.mimeType || 'application/octet-stream',
        size: node.body?.size,
      });
    }
    if (node.mimeType === 'text/html' && node.body?.data && !html) {
      html = decodeBase64Url(node.body.data);
    } else if (node.mimeType === 'text/plain' && node.body?.data && !text) {
      text = decodeBase64Url(node.body.data);
    }
    if (node.parts) {
      for (const child of node.parts) walk(child);
    }
  };

  walk(part);
  if (!text && !html && part?.body?.data) {
    const decoded = decodeBase64Url(part.body.data);
    if (part.mimeType === 'text/html') {
      html = decoded;
    } else {
      text = decoded;
    }
  }
  return { html, text, attachments };
}

function mapGmailMessage(
  raw: GmailMessageRaw,
  accountId: string,
): EmailMessage {
  const headers = raw.payload?.headers;
  const fromRaw = getHeader(headers, 'From');
  const { fromName, fromEmail } = parseSender(fromRaw);
  const to = getHeader(headers, 'To');
  const subject = getHeader(headers, 'Subject') || '(No subject)';
  const labels = raw.labelIds ?? [];
  const { html, text, attachments } = extractBody(raw.payload);
  const dateMs = raw.internalDate ? Number(raw.internalDate) : Date.now();

  return {
    id: raw.id,
    threadId: raw.threadId,
    accountId,
    from: fromRaw,
    fromName,
    fromEmail,
    to,
    subject,
    snippet: raw.snippet ?? '',
    bodyHtml: html,
    bodyText: text || raw.snippet || '',
    date: new Date(dateMs).toISOString(),
    unread: labels.includes('UNREAD'),
    starred: labels.includes('STARRED'),
    labels,
    hasAttachments: attachments.length > 0,
    attachments,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    async () => {
      while (true) {
        const current = nextIndex++;
        if (current >= items.length) break;
        results[current] = await fn(items[current]);
      }
    },
  );

  await Promise.all(workers);
  return results;
}

async function gmailFetch<T>(
  accountId: string | undefined,
  apiPath: string,
  init?: RequestInit,
): Promise<T> {
  const token = await getValidAccessToken(accountId);
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fetch(`${GMAIL_API}${apiPath}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (res.ok) {
      return (await res.json()) as T;
    }

    const retryable = res.status === 429 || res.status >= 500;
    if (retryable && attempt < maxAttempts) {
      const retryAfterSec = Number(res.headers.get('retry-after'));
      const backoffMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? Math.min(retryAfterSec * 1000, 3000)
          : 300 * 2 ** (attempt - 1);
      await sleep(backoffMs);
      continue;
    }

    const errText = await res.text();
    throw new Error(`Gmail API error (${res.status}): ${errText}`);
  }

  throw new Error('Gmail API request failed after retries');
}

async function listEmailsForAccount(
  accountId: string,
  params: {
    filter: MailFilter;
    query?: string;
    maxResults?: number;
    pageToken?: string;
  },
): Promise<{ items: EmailMessage[]; nextPageToken?: string }> {
  const queryParts: string[] = [];
  if (params.filter === 'inbox') queryParts.push('in:inbox');
  if (params.filter === 'unread') queryParts.push('in:inbox is:unread');
  if (params.filter === 'starred') queryParts.push('is:starred');
  if (params.filter === 'sent') queryParts.push('in:sent');
  // 'all' intentionally omits label filters (Gmail excludes Spam & Trash by default)
  if (params.query?.trim()) queryParts.push(params.query.trim());

  const max = params.maxResults ?? 50;
  const urlParams = new URLSearchParams({
    maxResults: String(max),
  });
  const q = queryParts.join(' ');
  if (q) urlParams.set('q', q);
  if (params.pageToken) urlParams.set('pageToken', params.pageToken);

  const list = await gmailFetch<{
    threads?: { id: string }[];
    nextPageToken?: string;
  }>(accountId, `/threads?${urlParams.toString()}`);

  const threadRefs = list.threads ?? [];
  if (threadRefs.length === 0) {
    return { items: [], nextPageToken: undefined };
  }

  // Throttle concurrency to stay safely under Gmail's per-user 250 quota units/sec limit
  const threads = await mapWithConcurrency(
    threadRefs.slice(0, max),
    8,
    async ref => {
      try {
        return await gmailFetch<{
          id: string;
          messages?: GmailMessageRaw[];
        }>(
          accountId,
          `/threads/${ref.id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
        );
      } catch {
        return null;
      }
    },
  );

  const items: EmailMessage[] = [];
  for (const t of threads) {
    if (!t?.messages?.length) continue;
    const latest = t.messages[t.messages.length - 1];
    const mapped = mapGmailMessage(latest, accountId);
    mapped.unread = t.messages.some(m => m.labelIds?.includes('UNREAD'));
    mapped.starred = t.messages.some(m => m.labelIds?.includes('STARRED'));
    mapped.messageCount = t.messages.length;
    items.push(mapped);
  }

  return { items, nextPageToken: list.nextPageToken };
}

export async function listEmails(params: {
  filter: MailFilter;
  query?: string;
  maxResults?: number;
  accountIds?: string[];
  pageTokens?: Record<string, string>;
}): Promise<EmailListResult> {
  let accounts = getTargetAccounts(params.accountIds);
  if (accounts.length === 0) {
    return { emails: [], nextPageTokens: {}, hasMore: false };
  }

  // When loading a subsequent page, only query accounts that still have a nextPageToken
  if (params.pageTokens) {
    accounts = accounts.filter(acc => Boolean(params.pageTokens?.[acc.id]));
    if (accounts.length === 0) {
      return { emails: [], nextPageTokens: {}, hasMore: false };
    }
  }

  const perAccountLimit = params.maxResults ?? 50;

  const settled = await Promise.allSettled(
    accounts.map(async acc => {
      const page = await listEmailsForAccount(acc.id, {
        filter: params.filter,
        query: params.query,
        maxResults: perAccountLimit,
        pageToken: params.pageTokens?.[acc.id],
      });
      return { accountId: acc.id, ...page };
    }),
  );

  const allEmails: EmailMessage[] = [];
  const nextPageTokens: Record<string, string> = {};
  let firstError: unknown = null;
  let succeeded = 0;

  for (const result of settled) {
    if (result.status === 'fulfilled') {
      succeeded++;
      allEmails.push(...result.value.items);
      if (result.value.nextPageToken) {
        nextPageTokens[result.value.accountId] = result.value.nextPageToken;
      }
    } else if (!firstError) {
      firstError = result.reason;
    }
  }

  if (succeeded === 0 && firstError) {
    throw firstError instanceof Error
      ? firstError
      : new Error(String(firstError));
  }

  allEmails.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  return {
    emails: allEmails,
    nextPageTokens,
    hasMore: Object.keys(nextPageTokens).length > 0,
  };
}

export async function getThread(params: {
  accountId: string;
  threadId: string;
}): Promise<EmailThread> {
  const raw = await gmailFetch<{
    id: string;
    messages?: GmailMessageRaw[];
  }>(params.accountId, `/threads/${params.threadId}?format=full`);

  const messages = (raw.messages ?? []).map(m =>
    mapGmailMessage(m, params.accountId),
  );
  return {
    id: raw.id,
    accountId: params.accountId,
    subject: messages[0]?.subject || '(No subject)',
    messages,
  };
}

export async function modifyEmail(params: {
  accountId: string;
  messageId: string;
  threadId?: string;
  action: 'archive' | 'markRead' | 'markUnread' | 'star' | 'unstar' | 'trash';
}): Promise<void> {
  const target = params.threadId
    ? `/threads/${params.threadId}`
    : `/messages/${params.messageId}`;

  if (params.action === 'trash') {
    await gmailFetch(params.accountId, `${target}/trash`, { method: 'POST' });
    return;
  }

  const addLabelIds: string[] = [];
  const removeLabelIds: string[] = [];

  switch (params.action) {
    case 'archive':
      removeLabelIds.push('INBOX');
      break;
    case 'markRead':
      removeLabelIds.push('UNREAD');
      break;
    case 'markUnread':
      addLabelIds.push('UNREAD');
      break;
    case 'star':
      addLabelIds.push('STARRED');
      break;
    case 'unstar':
      removeLabelIds.push('STARRED');
      break;
  }

  await gmailFetch(params.accountId, `${target}/modify`, {
    method: 'POST',
    body: JSON.stringify({ addLabelIds, removeLabelIds }),
  });
}

export async function sendEmail(payload: SendEmailPayload): Promise<void> {
  const headers = [
    `To: ${payload.to}`,
    `Subject: ${payload.subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
  ];
  if (payload.inReplyTo) {
    headers.push(`In-Reply-To: ${payload.inReplyTo}`);
    headers.push(`References: ${payload.inReplyTo}`);
  }
  const mime = `${headers.join('\r\n')}\r\n\r\n${payload.body}`;
  const raw = encodeBase64Url(mime);

  await gmailFetch(payload.accountId, '/messages/send', {
    method: 'POST',
    body: JSON.stringify({
      raw,
      ...(payload.threadId ? { threadId: payload.threadId } : {}),
    }),
  });
}
