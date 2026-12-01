import {
  ArrowLeft,
  ExternalLink,
  Maximize2,
  MessageSquare,
  Minimize2,
  RefreshCw,
  Send,
} from 'lucide-react';
import { type RefObject, useRef, useState } from 'react';
import { DEMO_CHATS, type DemoChatMessage } from '../data/demoData';

interface ChatPaneProps {
  mode: 'live' | 'demo';
  chatUrl: string;
  onModeChange: (mode: 'live' | 'demo') => void;
  isFocused: boolean;
  onToggleFocus: () => void;
  onOpenExternal: (url: string) => void;
}

interface ElectronWebviewElement extends HTMLElement {
  reload: () => void;
  goBack: () => void;
  canGoBack: () => boolean;
}

export function ChatPane({
  mode,
  chatUrl,
  onModeChange,
  isFocused,
  onToggleFocus,
  onOpenExternal,
}: ChatPaneProps) {
  const webviewRef = useRef<ElectronWebviewElement | null>(null);
  const [chats, setChats] = useState<DemoChatMessage[]>(DEMO_CHATS);
  const [activeChatId, setActiveChatId] = useState<string>(DEMO_CHATS[0].id);
  const [draft, setDraft] = useState('');

  const isElectron = Boolean(window.centralHub);
  const effectiveMode = isElectron ? mode : 'demo';
  const activeChat = chats.find(c => c.id === activeChatId) ?? chats[0];

  const handleSendDemo = () => {
    if (!draft.trim() || !activeChat) return;
    const text = draft.trim();
    setChats(prev =>
      prev.map(c =>
        c.id === activeChat.id
          ? {
              ...c,
              preview: `You: ${text}`,
              time: 'Just now',
              unread: false,
              messages: [
                ...c.messages,
                { sender: 'You', text, time: 'Just now', isMe: true },
              ],
            }
          : c,
      ),
    );
    setDraft('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Pane Header */}
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-zinc-200/80 px-3 dark:border-zinc-800/80">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-500" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Google Chat
          </h2>
        </div>

        <div className="flex items-center gap-1">
          {isElectron && (
            <div className="mr-1 flex items-center rounded-md bg-zinc-100 p-0.5 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => onModeChange('live')}
                className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                  mode === 'live'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => onModeChange('demo')}
                className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                  mode === 'demo'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400'
                }`}
              >
                Demo
              </button>
            </div>
          )}

          {effectiveMode === 'live' && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (webviewRef.current?.canGoBack?.()) {
                    webviewRef.current.goBack();
                  }
                }}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                title="Back"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => webviewRef.current?.reload?.()}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                title="Reload Google Chat"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenExternal(chatUrl)}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                title="Open Google Chat in Browser"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            title={isFocused ? 'Restore Split View' : 'Maximize Chat'}
          >
            {isFocused ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Live Embedded Google Chat Webview */}
      {effectiveMode === 'live' ? (
        <div className="relative flex min-h-0 flex-1 flex-col bg-white dark:bg-zinc-950">
          <webview
            ref={webviewRef as unknown as RefObject<HTMLWebViewElement>}
            src={chatUrl}
            partition="persist:google-chat"
            allowpopups={'true' as unknown as boolean}
            className="h-full w-full flex-1"
          />
        </div>
      ) : (
        /* Interactive Demo Chat Preview */
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Conversation Strip */}
          <div className="shrink-0 divide-y divide-zinc-100 border-b border-zinc-200/80 dark:divide-zinc-900 dark:border-zinc-800/80">
            {chats.map(chat => (
              <button
                key={chat.id}
                type="button"
                onClick={() => {
                  setActiveChatId(chat.id);
                  setChats(prev =>
                    prev.map(c =>
                      c.id === chat.id ? { ...c, unread: false } : c,
                    ),
                  );
                }}
                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                  chat.id === activeChat?.id
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                }`}
              >
                <div
                  style={{ backgroundColor: chat.color }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                >
                  {chat.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`truncate text-xs ${
                        chat.unread
                          ? 'font-semibold text-zinc-900 dark:text-zinc-50'
                          : 'font-medium text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {chat.sender}
                    </span>
                    <span className="shrink-0 text-[10px] text-zinc-400">
                      {chat.time}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                    {chat.preview}
                  </p>
                </div>
                {chat.unread && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                )}
              </button>
            ))}
          </div>

          {/* Active Conversation Messages */}
          {activeChat && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                {activeChat.messages.map((m, i) => (
                  <div
                    key={i}
                    className={`flex flex-col ${
                      m.isMe ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                        m.isMe
                          ? 'bg-emerald-600 text-white'
                          : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100'
                      }`}
                    >
                      {!m.isMe && (
                        <p className="mb-0.5 text-[10px] font-semibold opacity-70">
                          {m.sender}
                        </p>
                      )}
                      <p>{m.text}</p>
                    </div>
                    <span className="mt-0.5 px-1 text-[10px] text-zinc-400">
                      {m.time}
                    </span>
                  </div>
                ))}
              </div>

              <div className="shrink-0 border-t border-zinc-200/80 p-2.5 dark:border-zinc-800/80">
                <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 focus-within:border-emerald-500 focus-within:bg-white dark:border-zinc-700 dark:bg-zinc-900">
                  <input
                    type="text"
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSendDemo();
                      }
                    }}
                    placeholder={`Message ${activeChat.sender} (Demo)...`}
                    className="flex-1 bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={handleSendDemo}
                    disabled={!draft.trim()}
                    className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-500 disabled:opacity-40"
                  >
                    <Send className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
