import type {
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

async function gmailFetch<T>(
  accountId: string | undefined,
  apiPath: string,
  init?: RequestInit,
): Promise<T> {
  const token = await getValidAccessToken(accountId);
  const res = await fetch(`${GMAIL_API}${apiPath}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gmail API error (${res.status}): ${errText}`);
  }
  return (await res.json()) as T;
}

async function listEmailsForAccount(
  accountId: string,
  params: {
    filter: MailFilter;
    query?: string;
    maxResults?: number;
  },
): Promise<EmailMessage[]> {
  const queryParts: string[] = [];
  if (params.filter === 'inbox') queryParts.push('in:inbox');
  if (params.filter === 'unread') queryParts.push('in:inbox is:unread');
  if (params.filter === 'starred') queryParts.push('is:starred');
  if (params.filter === 'sent') queryParts.push('in:sent');
  if (params.query?.trim()) queryParts.push(params.query.trim());

  const max = params.maxResults ?? 25;
  const urlParams = new URLSearchParams({
    maxResults: String(max),
    q: queryParts.join(' '),
  });

  const list = await gmailFetch<{
    threads?: { id: string }[];
  }>(accountId, `/threads?${urlParams.toString()}`);

  const threadRefs = list.threads ?? [];
  if (threadRefs.length === 0) return [];

  const threads = await Promise.all(
    threadRefs.slice(0, max).map(async ref => {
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
    }),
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

  return items;
}

export async function listEmails(params: {
  filter: MailFilter;
  query?: string;
  maxResults?: number;
  accountIds?: string[];
}): Promise<EmailMessage[]> {
  const accounts = getTargetAccounts(params.accountIds);
  if (accounts.length === 0) return [];

  const perAccountLimit =
    accounts.length > 1
      ? Math.max(15, Math.ceil((params.maxResults ?? 30) / accounts.length) + 5)
      : (params.maxResults ?? 30);

  const settled = await Promise.allSettled(
    accounts.map(acc =>
      listEmailsForAccount(acc.id, {
        filter: params.filter,
        query: params.query,
        maxResults: perAccountLimit,
      }),
    ),
  );

  const allEmails: EmailMessage[] = [];
  let firstError: unknown = null;
  let succeeded = 0;

  for (const result of settled) {
    if (result.status === 'fulfilled') {
      succeeded++;
      allEmails.push(...result.value);
    } else if (!firstError) {
      firstError = result.reason;
    }
  }

  if (succeeded === 0 && firstError) {
    throw firstError instanceof Error
      ? firstError
      : new Error(String(firstError));
  }

  return allEmails.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );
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
