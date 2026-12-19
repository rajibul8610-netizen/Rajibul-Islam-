import { User as FirebaseUser } from 'firebase/auth';
import {
  Check,
  Coins,
  Download,
  FileText,
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  ChatThread,
  CustomizeAiSettings,
  DailyUsageState,
  ThemeMode,
} from '../types/chat';

interface SettingsViewProps {
  user: FirebaseUser;
  threads: ChatThread[];
  theme: ThemeMode;
  usage: DailyUsageState;
  limits: { chatFreeLimit: number; agentFreeLimit: number };
  customizeAi: CustomizeAiSettings;
  accessibilityEnabled: boolean;
  isNativeAndroid: boolean;
  onSaveCustomizeAi: (next: CustomizeAiSettings) => void;
  onThemeChange: (next: ThemeMode) => void;
  onClearAllData: () => void;
  onOpenTopUp: () => void;
  onOpenAccessibilitySettings: () => void;
  onBackToChat: () => void;
  backLabel?: string;
  onSignOut: () => void;
}

export function SettingsView({
  user,
  threads,
  theme,
  usage,
  limits,
  customizeAi,
  accessibilityEnabled,
  isNativeAndroid,
  onSaveCustomizeAi,
  onThemeChange,
  onClearAllData,
  onOpenTopUp,
  onOpenAccessibilitySettings,
  onBackToChat,
  backLabel = 'Back',
  onSignOut,
}: SettingsViewProps) {
  const [instructionsDraft, setInstructionsDraft] = useState(customizeAi.customInstructions);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const displayName = user.displayName || user.email?.split('@')[0] || 'Google User';
  const initial = displayName.charAt(0).toUpperCase();

  const chatRemaining = Math.max(0, limits.chatFreeLimit - usage.chatUsed);
  const agentRemaining = Math.max(0, limits.agentFreeLimit - usage.agentUsed);
  const chatPercent =
    limits.chatFreeLimit > 0 ? Math.min(100, Math.round((chatRemaining / limits.chatFreeLimit) * 100)) : 0;
  const agentPercent =
    limits.agentFreeLimit > 0 ? Math.min(100, Math.round((agentRemaining / limits.agentFreeLimit) * 100)) : 0;

  useEffect(() => {
    setInstructionsDraft(customizeAi.customInstructions);
  }, [customizeAi.customInstructions]);

  const handleSaveInstructions = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCustomizeAi({
      ...customizeAi,
      customInstructions: instructionsDraft.trim().slice(0, 600),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleToggleMemory = () => {
    onSaveCustomizeAi({
      ...customizeAi,
      memoryEnabled: !customizeAi.memoryEnabled,
    });
  };

  const handleRemoveMemory = (idx: number) => {
    onSaveCustomizeAi({
      ...customizeAi,
      memories: customizeAi.memories.filter((_, i) => i !== idx),
    });
  };

  const handleClearMemories = () => {
    onSaveCustomizeAi({
      ...customizeAi,
      memories: [],
    });
  };

  const handleExportChats = () => {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), threads }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `binista-ai-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-[#0A0B10] px-4 py-6 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-5 pb-12">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              App Settings
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              অ্যাকাউন্ট, দৈনিক লিমিট, AI পছন্দ, থিম এবং প্রাইভেসি নিয়ন্ত্রণ করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#161822] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            {backLabel}
          </button>
        </div>

        {/* 1. Account */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-slate-200 dark:border-white/[0.12] shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#C8F32B] text-[#0A0B10] font-bold text-base flex items-center justify-center shrink-0">
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-600 dark:text-[#C8F32B]">
                Google Verified Account
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </section>

        {/* 2. Usage & Limits */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Usage &amp; Limits
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                আজকের বাকি ফ্রি কোটা ও বর্তমান ক্রেডিট ব্যালেন্স
              </p>
            </div>

            <button
              type="button"
              onClick={onOpenTopUp}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Add Credits</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-slate-50 dark:bg-[#0E1018] p-3.5 space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">Chat Mode বাকি</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {chatRemaining}{' '}
                <span className="text-xs font-normal text-slate-400">/ {limits.chatFreeLimit}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 dark:bg-[#C8F32B] transition-all"
                  style={{ width: `${chatPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-[#0E1018] p-3.5 space-y-2">
              <div className="text-xs text-slate-500 dark:text-slate-400">Agent Mode বাকি</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {agentRemaining}{' '}
                <span className="text-xs font-normal text-slate-400">/ {limits.agentFreeLimit}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 dark:bg-[#C8F32B] transition-all"
                  style={{ width: `${agentPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-[#0E1018] p-3.5 space-y-1.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Credits Balance</div>
              <div className="text-xl font-bold text-slate-900 dark:text-[#C8F32B] tabular-nums">
                {usage.credits} Cr
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                ফ্রি লিমিট শেষ হলে স্বয়ংক্রিয়ভাবে ব্যবহার হবে
              </div>
            </div>
          </div>
        </section>

        {/* 3. Customize AI (Custom Instructions + Memory Toggle) */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-5 h-5 text-indigo-600 dark:text-[#C8F32B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Customize AI
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  BINISTA AI আপনার সাথে কীভাবে কথা বলবে ও কী মনে রাখবে তা ঠিক করুন।
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveInstructions} className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="custom-instructions"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Custom Instructions
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {instructionsDraft.length}/600
              </span>
            </div>
            <textarea
              id="custom-instructions"
              rows={3}
              maxLength={600}
              value={instructionsDraft}
              onChange={(e) => setInstructionsDraft(e.target.value)}
              placeholder="যেমন: উত্তর সহজ ও সংক্ষিপ্ত রাখো, কোড বা ব্যাখ্যায় উদাহরণ দাও…"
              className="w-full rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 dark:focus:border-[#C8F32B]"
            />
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                Save Instructions
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                  <Check className="w-4 h-4" />
                  <span>Saved</span>
                </span>
              )}
            </div>
          </form>

          {/* Memory Toggle */}
          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.07] space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-white">
                  AI Memory
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  চালু থাকলে আপনার নাম, পেশা বা &ldquo;মনে রেখো&rdquo; বলা তথ্য পরবর্তী চ্যাটে মনে রাখবে।
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={customizeAi.memoryEnabled}
                aria-label="Toggle AI Memory"
                onClick={handleToggleMemory}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  customizeAi.memoryEnabled
                    ? 'bg-indigo-600 dark:bg-[#C8F32B]'
                    : 'bg-slate-300 dark:bg-white/[0.15]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#0A0B10] shadow transition-transform ${
                    customizeAi.memoryEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {customizeAi.memoryEnabled && customizeAi.memories.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>সংরক্ষিত স্মৃতি ({customizeAi.memories.length})</span>
                  <button
                    type="button"
                    onClick={handleClearMemories}
                    className="text-red-500 hover:underline font-medium"
                  >
                    Clear Memories
                  </button>
                </div>
                <div className="space-y-1.5">
                  {customizeAi.memories.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-[#0E1018] px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <span className="truncate">{item}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveMemory(idx)}
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-500 shrink-0"
                        aria-label="Remove memory item"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 4. Appearance */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Appearance
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              আপনার চোখের আরাম অনুযায়ী Light বা Dark থিম বেছে নিন
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-[#0A0B10] border border-slate-200 dark:border-white/[0.08] shrink-0">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </section>

        {/* 5. Android Accessibility */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Android Accessibility
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                অনুমোদিত অ্যাপ:{' '}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Facebook, Messenger, TikTok, WhatsApp
                </span>
                । ব্যাংকিং, পেমেন্ট, OTP ও পাসওয়ার্ড সম্পূর্ণ সুরক্ষিত ও নিষিদ্ধ।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {isNativeAndroid
                ? accessibilityEnabled
                  ? 'স্ট্যাটাস: চালু আছে'
                  : 'স্ট্যাটাস: বন্ধ আছে'
                : 'স্ট্যাটাস: ওয়েব প্রিভিউ (অ্যান্ড্রয়েড অ্যাপে চালু হবে)'}
            </div>
            {isNativeAndroid && (
              <button
                type="button"
                onClick={onOpenAccessibilitySettings}
                className="min-h-[40px] px-4 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-semibold hover:opacity-95 whitespace-nowrap"
              >
                Accessibility Settings
              </button>
            )}
          </div>
        </section>

        {/* 6. Privacy & Data */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Privacy &amp; Data
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              আপনার চ্যাট হিস্ট্রি এক্সপোর্ট করুন, লোকাল ডেটা মুছুন অথবা প্রাইভেসি নীতিমালা পড়ুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportChats}
              disabled={threads.length === 0}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Export Chats</span>
            </button>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>Privacy Policy</span>
            </button>

            {confirmClearAll ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllData();
                    setConfirmClearAll(false);
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-red-600 text-white text-xs sm:text-sm font-medium hover:bg-red-700 transition-colors whitespace-nowrap"
                >
                  Confirm Delete Data
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[44px] px-3 rounded-full text-xs sm:text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border border-red-200 dark:border-red-900/60 text-xs sm:text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear Local Data</span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Privacy Policy Sheet */}
      {privacyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-policy-title"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#12141E] shadow-2xl overflow-hidden max-h-[85dvh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-3">
              <h3
                id="privacy-policy-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                BINISTA AI Privacy Policy
              </h3>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                aria-label="Close privacy policy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                <strong>১. অ্যাকাউন্ট তথ্য:</strong> Google Sign-In-এর মাধ্যমে কেবল আপনার নাম, ইমেইল ও প্রোফাইল ছবি সেশন ও দৈনিক লিমিট সংরক্ষণের জন্য ব্যবহৃত হয়।
              </p>
              <p>
                <strong>২. চ্যাট ও মেমোরি নিয়ন্ত্রণ:</strong> আপনার কথোপকথন ও Customize AI-এর মেমোরি আপনার ডিভাইসে সংরক্ষিত থাকে। আপনি যেকোনো সময় Export বা Clear Local Data দিয়ে সব মুছে ফেলতে পারেন।
              </p>
              <p>
                <strong>৩. Android Accessibility সুরক্ষা:</strong> Agent Mode কেবল আপনার অনুমতিতে Facebook, Messenger, TikTok ও WhatsApp-এ কাজ করে। ব্যাংকিং, পেমেন্ট, পাসওয়ার্ড, OTP বা সিস্টেম সেটিংসে কখনোই প্রবেশ করে না।
              </p>
              <p>
                <strong>৪. নিরাপদ সংযোগ:</strong> সব যোগাযোগ শুধুমাত্র এনক্রিপ্টেড HTTPS সংযোগের মাধ্যমে সম্পন্ন হয়।
              </p>
            </div>
            <div className="p-4 border-t border-slate-100 dark:border-white/[0.07] flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="min-h-[42px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
