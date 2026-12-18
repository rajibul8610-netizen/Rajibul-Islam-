import {
  AlertCircle,
  ArrowUp,
  Check,
  Copy,
  RotateCcw,
  Settings,
  Square,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { isSettingsConfigured, resolveCompletionsEndpoint } from '../services/chatApi';
import { ApiSettings, ChatMessage } from '../types/chat';
import { MessageContent } from './MessageContent';

interface ChatViewProps {
  messages: ChatMessage[];
  settings: ApiSettings;
  isGenerating: boolean;
  onSendMessage: (text: string) => void;
  onStopGenerating: () => void;
  onRetryLast: () => void;
  onClearChat: () => void;
  onOpenSettings: () => void;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ChatView({
  messages,
  settings,
  isGenerating,
  onSendMessage,
  onStopGenerating,
  onRetryLast,
  onClearChat,
  onOpenSettings,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const feedEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const configured = isSettingsConfigured(settings);

  let resolvedEndpoint = '';
  if (settings.baseUrl.trim()) {
    try {
      resolvedEndpoint = resolveCompletionsEndpoint(settings.baseUrl);
    } catch {
      resolvedEndpoint = settings.baseUrl.trim();
    }
  }

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [draft]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating) return;
    if (!configured) {
      onOpenSettings();
      return;
    }
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    onSendMessage(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-slate-50 dark:bg-zinc-950">
      {/* Desktop / Sub-header status strip */}
      <div className="hidden lg:flex items-center justify-between px-6 py-3 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 min-w-0">
          {configured ? (
            <>
              <span className="font-medium text-slate-800 dark:text-zinc-200 truncate">
                {settings.model}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono truncate">{resolvedEndpoint}</span>
            </>
          ) : (
            <span>No custom endpoint configured yet</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {messages.length > 0 && (
            confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearChat();
                    setConfirmClear(false);
                  }}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap"
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear chat</span>
              </button>
            )
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>API Settings</span>
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-5">
          {messages.length === 0 ? (
            <div className="pt-8 sm:pt-14 pb-6">
              {!configured ? (
                <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-sm">
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-zinc-100 text-balance">
                    Connect your custom API endpoint
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400 leading-relaxed">
                    No built-in AI model is preloaded. Open Settings to enter your own
                    OpenAI-compatible Base URL, API Key, and Model Name before sending messages.
                  </p>
                  <div className="mt-5 pt-5 border-t border-slate-100 dark:border-zinc-800 space-y-2 text-xs text-slate-500 dark:text-zinc-400">
                    <div>
                      <span className="font-medium text-slate-700 dark:text-zinc-300">Protocol:</span>{' '}
                      <span className="font-mono">POST /v1/chat/completions</span>
                    </div>
                    <div>
                      <span className="font-medium text-slate-700 dark:text-zinc-300">Storage:</span>{' '}
                      Saved locally on your device only
                    </div>
                  </div>
                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
                    >
                      <Settings className="w-4 h-4" />
                      <span>Open Settings</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8">
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-zinc-100 text-balance">
                    Ready to chat
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-zinc-400">
                    Messages are sent directly to your configured OpenAI-compatible server.
                  </p>
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-zinc-400">
                    <span className="font-medium text-slate-800 dark:text-zinc-200">
                      {settings.model}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono break-all">{resolvedEndpoint}</span>
                  </div>
                </div>
              )}
            </div>
          ) : (
            messages.map((msg, index) => {
              const isUser = msg.role === 'user';
              const isLast = index === messages.length - 1;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-blue-600 text-white'
                        : msg.error
                        ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200'
                        : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100'
                    }`}
                  >
                    {msg.error ? (
                      <div className="flex items-start gap-2.5 text-sm">
                        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        <div className="space-y-2">
                          <p className="font-medium">Request failed</p>
                          <p className="text-xs leading-relaxed opacity-90 break-words">
                            {msg.content}
                          </p>
                          {isLast && !isGenerating && (
                            <button
                              type="button"
                              onClick={onRetryLast}
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Retry</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <MessageContent
                        content={
                          msg.content ||
                          (isGenerating && isLast ? 'Waiting for response…' : '')
                        }
                        isUser={isUser}
                      />
                    )}
                  </div>

                  {/* Unboxed quiet metadata row */}
                  <div className="mt-1.5 px-1 flex items-center gap-2 text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
                    <span>{formatTime(msg.createdAt)}</span>
                    {!isUser && msg.model && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[180px]">{msg.model}</span>
                      </>
                    )}
                    {!isUser && !msg.error && msg.content && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-zinc-300 transition-colors py-1"
                          aria-label="Copy message"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={feedEndRef} />
        </div>
      </div>

      {/* Thumb-zone Bottom Composer */}
      <div className="shrink-0 border-t border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md px-3 py-2.5 sm:px-6 pb-safe">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          {!configured && (
            <div className="mb-2 flex items-center justify-between gap-3 px-1 text-xs text-amber-700 dark:text-amber-400">
              <span className="truncate">Configure Base URL and Model Name in Settings to chat.</span>
              <button
                type="button"
                onClick={onOpenSettings}
                className="font-medium underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Settings
              </button>
            </div>
          )}

          <div className="flex items-end gap-2 rounded-2xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 p-1.5 focus-within:border-blue-600 dark:focus-within:border-blue-500 transition-colors">
            <textarea
              ref={textareaRef}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                configured
                  ? 'Write a message…'
                  : 'Set up your API endpoint in Settings first…'
              }
              className="flex-1 min-h-[44px] max-h-36 resize-none bg-transparent px-3 py-2.5 text-[15px] text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
            />
            {isGenerating ? (
              <button
                type="button"
                onClick={onStopGenerating}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center hover:opacity-90 transition-opacity shrink-0"
                aria-label="Stop generating"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={configured && !draft.trim()}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 disabled:opacity-40 disabled:pointer-events-none transition-colors shrink-0"
                aria-label="Send message"
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
