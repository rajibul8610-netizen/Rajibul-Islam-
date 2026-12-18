import { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowRight,
  Bot,
  Home,
  Lock,
  MessageSquare,
  Plus,
  Settings,
  User,
  Wallet,
} from 'lucide-react';
import {
  AppMode,
  ChatThread,
  DailyUsageState,
  PublicProviderInfo,
} from '../types/chat';
import { ModelSelector } from './ModelSelector';
import { GlowingOrbVisual } from './RobotMascot';

interface HomeViewProps {
  user: FirebaseUser;
  threads: ChatThread[];
  providers: PublicProviderInfo[];
  selectedProvider: PublicProviderInfo | null;
  mode: AppMode;
  usage: DailyUsageState;
  limits: { chatFreeLimit: number; agentFreeLimit: number };
  onSelectProvider: (id: string) => void;
  onStartChat: (targetMode: AppMode) => void;
  onOpenThread: (id: string) => void;
  onOpenTopUp: () => void;
  onOpenAdmin?: () => void;
  onOpenSettings: () => void;
}

export function HomeView({
  user,
  threads,
  providers,
  selectedProvider,
  mode,
  usage,
  limits,
  onSelectProvider,
  onStartChat,
  onOpenThread,
  onOpenTopUp,
  onOpenAdmin,
  onOpenSettings,
}: HomeViewProps) {
  const chatRemaining = Math.max(0, limits.chatFreeLimit - usage.chatUsed);
  const agentRemaining = Math.max(0, limits.agentFreeLimit - usage.agentUsed);
  const recentThreads = threads.filter((t) => t.messages.length > 0).slice(0, 5);
  const firstName =
    (user.displayName || user.email?.split('@')[0] || 'Friend').split(' ')[0];

  return (
    <div className="relative flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-[#0A0B10]">
      {/* Signature Top Indigo/Violet Gradient Wash */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-indigo-500/15 via-violet-500/5 to-transparent dark:from-[#261D52]/75 dark:via-[#121225]/35 dark:to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-safe pb-28 sm:px-8 sm:py-8">
        <div className="max-w-4xl mx-auto pt-4 sm:pt-0 space-y-5">
          {/* Screen 2 Header: BINISTA AI Brand + Greeting + Google Profile Avatar */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-[0.2em] text-indigo-600 dark:text-[#C8F32B]">
                BINISTA AI
              </div>
              <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Hey {firstName}
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Let&apos;s see what can I do for you?
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full border border-slate-200 dark:border-white/[0.15] bg-white/90 dark:bg-white/[0.08] text-slate-700 dark:text-white overflow-hidden hover:ring-2 hover:ring-[#C8F32B]/60 transition-all"
                aria-label="Open Profile and Settings"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={firstName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Model Selector + Unboxed Quota Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ModelSelector
              providers={providers}
              selectedProviderId={selectedProvider?.id ?? null}
              mode={mode}
              onSelectProvider={onSelectProvider}
              onOpenAdmin={onOpenAdmin}
            />

            <button
              type="button"
              onClick={onOpenTopUp}
              className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white tabular-nums"
            >
              Chat {chatRemaining}/{limits.chatFreeLimit} · Agent {agentRemaining}/{limits.agentFreeLimit} ·{' '}
              <span className="font-semibold text-slate-900 dark:text-[#C8F32B]">
                Cr {usage.credits}
              </span>
            </button>
          </div>

          {/* Screen 2 Signature 2-Column Bento Split (preserved on mobile & desktop) */}
          <div className="grid grid-cols-2 gap-3 items-stretch">
            {/* Left Tall Violet Orb Feature Card */}
            <div className="rounded-3xl border border-slate-200 dark:border-white/[0.09] bg-gradient-to-b from-indigo-100 via-white to-slate-50 dark:from-[#30226B] dark:via-[#1B1938] dark:to-[#11131E] p-3.5 sm:p-5 flex flex-col justify-between min-h-[224px] sm:min-h-[248px]">
              <div className="flex justify-center pt-1 sm:pt-2">
                <GlowingOrbVisual />
              </div>

              <div className="space-y-3 mt-2">
                <div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                    Safe Accessibility Agent Mode
                  </div>
                  <p className="mt-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300/80 leading-snug">
                    WhatsApp, FB, Messenger ও TikTok অটোমেশন
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartChat('agent')}
                  className="w-full min-h-[40px] sm:min-h-[44px] px-3 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity shadow-md whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  <span>Let&apos;s Talk</span>
                </button>
              </div>
            </div>

            {/* Right Column: Two Stacked Dark Bento Cards */}
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => onStartChat('chat')}
                className="flex-1 text-left rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] hover:bg-slate-50 dark:hover:bg-[#1C1F2D] p-3.5 sm:p-5 flex flex-col justify-between transition-colors min-h-[106px]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 dark:bg-white/[0.09] flex items-center justify-center text-slate-800 dark:text-white">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                      Start new chat
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-300 shrink-0" />
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenTopUp}
                className="flex-1 text-left rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] hover:bg-slate-50 dark:hover:bg-[#1C1F2D] p-3.5 sm:p-5 flex flex-col justify-between transition-colors min-h-[106px]"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 dark:bg-white/[0.09] flex items-center justify-center text-slate-800 dark:text-white">
                  <Wallet className="w-4 h-4" />
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                      Limits &amp; Credits
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-300 shrink-0" />
                </div>
              </button>
            </div>
          </div>

          {/* Recent Chats Section */}
          <section className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Chats
              </h2>
              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <Lock className="w-3 h-3" />
                  <span>Admin</span>
                </button>
              )}
            </div>

            {recentThreads.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#161822] p-4 text-xs text-slate-500 dark:text-slate-400">
                এখনো কোনো কথোপকথন শুরু হয়নি। উপরে &ldquo;Start new chat&rdquo; বা নিচের <span className="font-semibold text-[#C8F32B]">+</span> বাটনে ট্যাপ করুন।
              </div>
            ) : (
              <div className="space-y-2">
                {recentThreads.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onOpenThread(t.id)}
                    className="w-full min-h-[54px] rounded-2xl border border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#161822] hover:bg-slate-50 dark:hover:bg-[#1B1E2C] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.08] flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200">
                        <MessageSquare className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {t.title}
                      </span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Screen 2 Mobile Bottom Dock with Center Protruding Electric Lime '+' FAB */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 pb-safe border-t border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#12141F]/95 backdrop-blur-md"
      >
        <div className="h-16 px-8 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {}}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-900 dark:text-white"
            aria-label="Home"
          >
            <Home className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onStartChat('chat')}
            className="-mt-6 w-14 h-14 rounded-full bg-[#C8F32B] text-[#0A0B10] flex items-center justify-center shadow-[0_8px_24px_rgba(200,243,43,0.4)] active:scale-95 transition-transform"
            aria-label="Start new chat"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            aria-label="Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </nav>
    </div>
  );
}
