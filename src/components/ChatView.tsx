import {
  AlertCircle,
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Lock,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Shield,
  Square,
  Trash2,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  AgentActionPlan,
  AppMode,
  ChatMessage,
  DailyUsageState,
  PublicProviderInfo,
  SecurityValidationResult,
} from '../types/chat';
import { AgentPlanCard } from './AgentPlanCard';
import { MessageContent } from './MessageContent';
import { ModelSelector } from './ModelSelector';
import { RobotMascot } from './RobotMascot';

interface ChatViewProps {
  messages: ChatMessage[];
  providers: PublicProviderInfo[];
  selectedProvider: PublicProviderInfo | null;
  mode: AppMode;
  usage: DailyUsageState;
  limits: { chatFreeLimit: number; agentFreeLimit: number };
  isGenerating: boolean;
  accessibilityEnabled: boolean;
  isNativeAndroid: boolean;
  voiceListening: boolean;
  voiceMuted: boolean;
  voicePartial: string;
  voiceError: string | null;
  onModeChange: (next: AppMode) => void;
  onSelectProvider: (id: string) => void;
  onSendMessage: (text: string) => void;
  onStopGenerating: () => void;
  onRetryLast: () => void;
  onClearChat: () => void;
  onBackHome: () => void;
  onOpenMenu: () => void;
  onOpenAdmin?: () => void;
  onOpenTopUp: () => void;
  onOpenAccessibilitySettings: () => void;
  onStartVoice: () => void;
  onStopVoice: () => void;
  onToggleVoiceMute: () => void;
  onRequestExecutePlan: (
    msgId: string,
    plan: AgentActionPlan,
    validation: SecurityValidationResult
  ) => void;
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ChatView({
  messages,
  providers,
  selectedProvider,
  mode,
  usage,
  limits,
  isGenerating,
  accessibilityEnabled,
  isNativeAndroid,
  voiceListening,
  voiceMuted,
  voicePartial,
  voiceError,
  onModeChange,
  onSelectProvider,
  onSendMessage,
  onStopGenerating,
  onRetryLast,
  onClearChat,
  onBackHome,
  onOpenMenu,
  onOpenAdmin,
  onOpenTopUp,
  onOpenAccessibilitySettings,
  onStartVoice,
  onStopVoice,
  onToggleVoiceMute,
  onRequestExecutePlan,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const feedEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const hasActiveModel = Boolean(selectedProvider);
  const chatRemaining = Math.max(0, limits.chatFreeLimit - usage.chatUsed);
  const agentRemaining = Math.max(0, limits.agentFreeLimit - usage.agentUsed);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [draft]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isGenerating) return;
    if (!hasActiveModel) {
      if (onOpenAdmin) {
        onOpenAdmin();
      }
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
    <div className="relative flex flex-col flex-1 min-h-0 bg-slate-50 dark:bg-[#0A0B10]">
      {/* Subtle Top Ambient Glow */}
      <div
        className="pointer-events-none absolute -top-20 right-0 w-72 h-72 rounded-full bg-indigo-600/15 blur-3xl"
        aria-hidden="true"
      />

      {/* Unified Sleek Screen 3 Header (Mobile + Desktop) */}
      <header className="relative z-20 shrink-0 pt-safe border-b border-slate-200 dark:border-white/[0.07] bg-white/95 dark:bg-[#0E1018]/95 backdrop-blur-md">
        <div className="px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
              aria-label="Back to Home"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onOpenMenu}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <ModelSelector
              providers={providers}
              selectedProviderId={selectedProvider?.id ?? null}
              mode={mode}
              onSelectProvider={onSelectProvider}
              onOpenAdmin={onOpenAdmin}
            />
          </div>

          {/* Right: Quota + Clear + Robot Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenTopUp}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] tabular-nums whitespace-nowrap"
            >
              <Wallet className="w-3.5 h-3.5 text-pink-500 dark:text-[#C8F32B]" />
              <span className="hidden sm:inline">
                Chat {chatRemaining}/{limits.chatFreeLimit} · Agent {agentRemaining}/{limits.agentFreeLimit} · Cr {usage.credits}
              </span>
              <span className="sm:hidden">
                {mode === 'chat' ? chatRemaining : agentRemaining} · Cr {usage.credits}
              </span>
            </button>

            {messages.length > 0 && (
              confirmClear ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClearChat();
                      setConfirmClear(false);
                    }}
                    className="min-h-[32px] px-2.5 rounded-full text-[11px] font-semibold bg-red-600 text-white whitespace-nowrap"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[32px] px-2 rounded-full text-[11px] text-slate-500 dark:text-slate-300 whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  aria-label="Clear chat"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )
            )}

            {onOpenAdmin ? (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="rounded-full p-0.5 hover:ring-2 hover:ring-[#C8F32B]/50 transition-all shrink-0"
                aria-label="Open Admin Panel"
              >
                <RobotMascot size="sm" />
              </button>
            ) : (
              <div className="rounded-full p-0.5 shrink-0" aria-hidden="true">
                <RobotMascot size="sm" />
              </div>
            )}
          </div>
        </div>

        {/* Clean Chat Mode / Agent Mode Switch Strip */}
        <div className="px-3 sm:px-6 pb-2.5">
          <div className="max-w-3xl mx-auto flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-[#161822] border border-slate-200 dark:border-white/[0.06]">
            <button
              type="button"
              onClick={() => onModeChange('chat')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 min-h-[32px] px-3 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'chat'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-[#0A0B10]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Chat Mode</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('agent')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 min-h-[32px] px-3 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'agent'
                  ? 'bg-slate-900 text-white dark:bg-[#C8F32B] dark:text-[#0A0B10]'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Agent Mode</span>
            </button>
          </div>
        </div>
      </header>

      {/* Messages Feed */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-5">
          {mode === 'agent' && isNativeAndroid && !accessibilityEnabled && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
                <Shield className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <div className="font-semibold">Accessibility Service বন্ধ আছে</div>
                  <p className="mt-0.5 opacity-90">
                    WhatsApp, Facebook, Messenger বা TikTok অটোমেশন চালাতে Android Accessibility অনুমতি চালু করুন।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenAccessibilitySettings}
                className="min-h-[40px] px-4 rounded-full bg-amber-500 hover:bg-amber-600 text-[#0A0B10] text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Enable Accessibility
              </button>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="pt-2 pb-6">
              {!hasActiveModel ? (
                onOpenAdmin ? (
                  <div className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] overflow-hidden shadow-sm">
                    <div className="h-28 bg-gradient-to-r from-indigo-950 via-violet-900/80 to-[#161822] px-6 flex items-center justify-between">
                      <div>
                        <div className="text-[11px] font-mono uppercase tracking-widest text-indigo-200/80">
                          Multi-Provider Gateway
                        </div>
                        <div className="text-xl font-bold text-white mt-0.5">
                          BINISTA AI Setup
                        </div>
                      </div>
                      <RobotMascot size="md" />
                    </div>
                    <div className="p-6 space-y-4">
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        সুরক্ষিত Admin Panel থেকে যেকোনো OpenAI-compatible, Anthropic বা Gemini প্রোভাইডার ও API Key সেট করুন। আসল API Key কখনোই ইউজার অ্যাপে এক্সপোজ হবে না।
                      </p>
                      <button
                        type="button"
                        onClick={onOpenAdmin}
                        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
                      >
                        <Lock className="w-4 h-4" />
                        <span>Open Admin Panel</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] overflow-hidden shadow-sm">
                    <div className="relative h-32 bg-gradient-to-br from-indigo-100 via-violet-100 to-slate-100 dark:from-[#C7C5F4]/25 dark:via-[#261D52] dark:to-[#161822] px-6 flex items-center justify-between overflow-hidden">
                      <div className="relative z-10">
                        <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white/90">
                          {mode === 'chat' ? 'CHAT MODE' : 'AGENT MODE'}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 dark:text-indigo-200/80 mt-0.5">
                          BINISTA AI Assistant
                        </div>
                      </div>
                      <RobotMascot size="md" />
                    </div>
                    <div className="p-5 sm:p-6 space-y-2">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                        AI সেবা প্রস্তুত হচ্ছে
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 leading-relaxed">
                        এই মুহূর্তে সার্ভার থেকে মডেল সংযোগ সক্রিয় করা হচ্ছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।
                      </p>
                    </div>
                  </div>
                )
              ) : (
                /* Screen 3 Editorial Feature Card */
                <div className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] overflow-hidden shadow-sm">
                  <div className="relative h-32 bg-gradient-to-br from-indigo-100 via-violet-100 to-slate-100 dark:from-[#C7C5F4]/25 dark:via-[#261D52] dark:to-[#161822] px-6 flex items-center justify-between overflow-hidden">
                    <div className="relative z-10">
                      <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white/90">
                        {mode === 'chat' ? 'CHAT MODE' : 'AGENT MODE'}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 dark:text-indigo-200/80 mt-0.5">
                        {selectedProvider?.displayName || 'BINISTA AI'} · BINISTA AI
                      </div>
                    </div>
                    <RobotMascot size="md" />
                  </div>
                  <div className="p-5 sm:p-6 space-y-3">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {mode === 'chat'
                        ? 'BINISTA AI সহকারী প্রস্তুত'
                        : 'নিরাপদ ভয়েস ও Android অটোমেশন প্রস্তুত'}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300/85 leading-relaxed">
                      {mode === 'chat'
                        ? 'যেকোনো প্রশ্ন করুন—আমি BINISTA AI, ধাপে ধাপে যুক্তি সাজিয়ে নির্ভুল ও পরিষ্কার উত্তর দেব।'
                        : 'লিখে বা মাইক বাটনে ট্যাপ করে মুখে নির্দেশ দিন (যেমন: "WhatsApp-এ রাহিমকে মেসেজ পাঠাও")। "থামো" বা "বন্ধ করো" বললে ভয়েস বন্ধ হবে।'}
                    </p>
                    <button
                      type="button"
                      onClick={() => onModeChange(mode === 'chat' ? 'agent' : 'chat')}
                      className="text-xs font-semibold text-indigo-600 dark:text-[#C8F32B] hover:underline"
                    >
                      {mode === 'chat' ? 'Switch to Agent Mode' : 'Switch to Chat Mode'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            messages.map((msg, index) => {
              const isUser = msg.role === 'user';
              const isLast = index === messages.length - 1;
              const isThinking = !isUser && isGenerating && isLast && !msg.content && !msg.error;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {/* Timestamp above bubble */}
                  <div
                    className={`mb-1.5 px-1 flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums ${
                      !isUser ? 'pl-12' : ''
                    }`}
                  >
                    <span>{formatTime(msg.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{msg.mode === 'agent' ? 'Agent' : 'Chat'}</span>
                    {!isUser && (msg.providerName || msg.model) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[160px]">
                          {msg.providerName || msg.model}
                        </span>
                      </>
                    )}
                  </div>

                  <div
                    className={`flex items-end gap-2.5 max-w-[92%] sm:max-w-[84%] ${
                      isUser ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    {!isUser && (
                      <div className="shrink-0 mb-0.5">
                        <RobotMascot size="sm" />
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div
                      className={`rounded-2xl px-4 py-3 ${
                        isUser
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-[#0A0B10] shadow-sm'
                          : msg.error
                          ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-900 dark:text-red-200'
                          : 'bg-white dark:bg-[#1B1D29] border border-slate-200 dark:border-white/[0.08] text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {msg.error ? (
                        <div className="flex items-start gap-2.5 text-sm">
                          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          <div className="space-y-2">
                            <p className="font-medium">রিকোয়েস্ট ব্যর্থ হয়েছে</p>
                            <p className="text-xs leading-relaxed opacity-90 break-words">
                              {msg.content}
                            </p>
                            {isLast && !isGenerating && (
                              <button
                                type="button"
                                onClick={onRetryLast}
                                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors whitespace-nowrap"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Retry</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ) : isThinking ? (
                        <div className="flex items-center gap-1.5 py-1 px-1" aria-label="Thinking">
                          <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-300 animate-pulse" />
                          <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-300/70 animate-pulse" />
                          <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-300/40 animate-pulse" />
                        </div>
                      ) : !isUser && msg.agentPlan && msg.validation ? (
                        <AgentPlanCard
                          plan={msg.agentPlan}
                          validation={msg.validation}
                          executionLog={msg.executionLog}
                          onRequestExecute={(plan, validation) =>
                            onRequestExecutePlan(msg.id, plan, validation)
                          }
                        />
                      ) : (
                        <MessageContent content={msg.content} isUser={isUser} />
                      )}
                    </div>
                  </div>

                  {!isUser && !msg.error && msg.content && (
                    <div className="mt-1 pl-12">
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(msg.id, msg.content)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors py-1"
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
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={feedEndRef} />
        </div>
      </div>

      {/* Bottom Composer + Agent Mode Live Voice Indicator */}
      <div className="relative z-20 shrink-0 px-3 py-3 sm:px-6 pb-safe bg-gradient-to-t from-slate-50 via-slate-50/95 to-transparent dark:from-[#0A0B10] dark:via-[#0A0B10]/95 dark:to-transparent">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-2.5">
          {/* Live Voice Status Banner (Strictly Agent Mode Only) */}
          {mode === 'agent' && (voiceListening || voiceError) && (
            <div
              className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-sm ${
                voiceError
                  ? 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-200'
                  : 'border-indigo-200 dark:border-[#C8F32B]/40 bg-white dark:bg-[#161822] text-slate-900 dark:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {voiceError ? (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                ) : (
                  <div className="flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
                    <span
                      className={`w-1 rounded-full ${
                        voiceMuted
                          ? 'h-1.5 bg-slate-400'
                          : 'h-3 bg-indigo-600 dark:bg-[#C8F32B] animate-pulse motion-reduce:animate-none'
                      }`}
                    />
                    <span
                      className={`w-1 rounded-full ${
                        voiceMuted
                          ? 'h-1.5 bg-slate-400'
                          : 'h-4 bg-indigo-600 dark:bg-[#C8F32B] animate-pulse motion-reduce:animate-none'
                      }`}
                    />
                    <span
                      className={`w-1 rounded-full ${
                        voiceMuted
                          ? 'h-1.5 bg-slate-400'
                          : 'h-2.5 bg-indigo-600 dark:bg-[#C8F32B] animate-pulse motion-reduce:animate-none'
                      }`}
                    />
                  </div>
                )}

                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {voiceError
                      ? voiceError
                      : voiceMuted
                      ? 'Voice Paused (Agent Mode)'
                      : 'Listening (Agent Mode)'}
                  </div>
                  {!voiceError && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {voicePartial
                        ? `“${voicePartial}”`
                        : 'কমান্ড বলুন… ("থামো" বা "বন্ধ করো" বললে বন্ধ হবে)'}
                    </div>
                  )}
                </div>
              </div>

              {voiceListening && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onToggleVoiceMute}
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-full border border-slate-200 dark:border-white/[0.12] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
                  >
                    {voiceMuted ? (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        <span>Mute</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onStopVoice}
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop Voice</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {!hasActiveModel && (
            <div className="flex items-center justify-between gap-3 px-2 text-xs text-amber-700 dark:text-amber-400">
              <span className="truncate">
                {onOpenAdmin
                  ? 'চ্যাট শুরু করতে Admin Panel থেকে একটি মডেল চালু করুন।'
                  : 'এই মুহূর্তে কোনো মডেল সক্রিয় নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।'}
              </span>
              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="font-medium underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  Admin Panel
                </button>
              )}
            </div>
          )}

          <div className="flex items-end gap-2">
            <div className="flex-1 flex items-end rounded-[26px] border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#161822] px-4 py-1 shadow-lg focus-within:border-slate-400 dark:focus-within:border-[#C8F32B]/60 transition-colors">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  !hasActiveModel
                    ? onOpenAdmin
                      ? 'Configure a model in Admin Panel first…'
                      : 'AI সেবা প্রস্তুত হচ্ছে…'
                    : mode === 'chat'
                    ? 'Ask me something…'
                    : 'Command for WhatsApp / FB / Messenger / TikTok…'
                }
                className="flex-1 min-h-[42px] max-h-36 resize-none bg-transparent py-2.5 text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
            </div>

            {/* Agent Mode Live Voice Button (Never shown in Chat Mode) */}
            {mode === 'agent' && (
              <button
                type="button"
                onClick={voiceListening ? onStopVoice : onStartVoice}
                className={`min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center transition-all shrink-0 shadow-md ${
                  voiceListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-[#161822] text-slate-700 dark:text-[#C8F32B] hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                }`}
                aria-label={voiceListening ? 'Stop Agent Voice' : 'Start Agent Voice Command'}
                title={voiceListening ? 'Stop Voice' : 'Voice Command (Agent Mode)'}
              >
                {voiceListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            {isGenerating ? (
              <button
                type="button"
                onClick={onStopGenerating}
                className="min-h-[48px] min-w-[48px] rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] flex items-center justify-center hover:opacity-90 transition-opacity shrink-0 shadow-lg"
                aria-label="Stop generating"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={hasActiveModel && !draft.trim()}
                className="min-h-[48px] min-w-[48px] rounded-full bg-[#C8F32B] text-[#0A0B10] flex items-center justify-center hover:brightness-95 disabled:opacity-40 disabled:pointer-events-none transition-all shrink-0 shadow-[0_6px_20px_rgba(200,243,43,0.32)]"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
