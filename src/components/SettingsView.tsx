import { User as FirebaseUser } from 'firebase/auth';
import {
  Check,
  Download,
  Lock,
  LogOut,
  Moon,
  Save,
  Server,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ChatThread, ClientSettings, ThemeMode } from '../types/chat';

interface SettingsViewProps {
  user: FirebaseUser;
  clientSettings: ClientSettings;
  threads: ChatThread[];
  theme: ThemeMode;
  accessibilityEnabled: boolean;
  isNativeAndroid: boolean;
  onSaveClientSettings: (next: ClientSettings) => void;
  onThemeChange: (next: ThemeMode) => void;
  onClearAllData: () => void;
  onOpenAccessibilitySettings: () => void;
  onOpenAdmin?: () => void;
  onBackToChat: () => void;
  onSignOut: () => void;
}

export function SettingsView({
  user,
  clientSettings,
  threads,
  theme,
  accessibilityEnabled,
  isNativeAndroid,
  onSaveClientSettings,
  onThemeChange,
  onClearAllData,
  onOpenAccessibilitySettings,
  onOpenAdmin,
  onBackToChat,
  onSignOut,
}: SettingsViewProps) {
  const [form, setForm] = useState<ClientSettings>(clientSettings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const displayName = user.displayName || user.email?.split('@')[0] || 'Google User';
  const initial = displayName.charAt(0).toUpperCase();

  useEffect(() => {
    setForm(clientSettings);
  }, [clientSettings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveClientSettings({
      backendUrl: form.backendUrl.trim(),
      maxTokens: form.maxTokens.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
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
      <div className="max-w-2xl mx-auto space-y-6 pb-10">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              App Settings
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Google অ্যাকাউন্ট, থিম, Android Accessibility এবং লোকাল ডেটা ম্যানেজ করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#161822] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            Back to Chat
          </button>
        </div>

        {/* Google Account & Sign Out */}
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
              <div className="mt-0.5 text-[11px] font-mono text-slate-400 dark:text-slate-500 truncate">
                UID: {user.uid}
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

        {/* Protected Admin Shortcut (strictly visible to authorized admin only) */}
        {onOpenAdmin && (
          <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-indigo-600 dark:text-[#C8F32B] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Provider &amp; Model Management
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  API Key ও মডেল কনফিগারেশন সুরক্ষিত Admin Panel-এ সংরক্ষিত থাকে। ইউজার ডিভাইসে কোনো API Key রাখা হয় না।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[44px] px-5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] text-xs font-semibold hover:opacity-95 whitespace-nowrap shrink-0"
            >
              Open Admin Panel
            </button>
          </section>
        )}

        {/* Android Accessibility Service */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Android Accessibility Agent
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                অনুমোদিত অ্যাপ: <span className="font-medium text-slate-700 dark:text-slate-200">Facebook, Messenger, TikTok, WhatsApp</span>।
                ব্যাংকিং, bKash/Nagad/Rocket, OTP, পাসওয়ার্ড ও সেটিংস হার্ড-কোডেডভাবে নিষিদ্ধ।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {isNativeAndroid
                ? accessibilityEnabled
                  ? 'স্ট্যাটাস: Accessibility Service চালু আছে'
                  : 'স্ট্যাটাস: Accessibility Service বন্ধ আছে'
                : 'স্ট্যাটাস: ওয়েব প্রিভিউ (APK ইনস্টল করলে অটোমেশন চালু হবে)'}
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

        {/* Optional Backend URL (for Android APK connecting to hosted server.ts) */}
        <form
          onSubmit={handleSave}
          className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Server Connection &amp; Preferences
            </h2>
          </div>

          <div>
            <label
              htmlFor="backend-url"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Backend Server URL (শুধুমাত্র Android APK ব্যবহারের জন্য; ওয়েবে খালি রাখুন)
            </label>
            <input
              id="backend-url"
              type="url"
              value={form.backendUrl}
              onChange={(e) => setForm({ ...form, backendUrl: e.target.value })}
              placeholder="https://your-hosted-relaychat.run.app"
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
            />
          </div>

          <div>
            <label
              htmlFor="max-tokens-pref"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Max Tokens (ঐচ্ছিক)
            </label>
            <input
              id="max-tokens-pref"
              type="number"
              min={1}
              value={form.maxTokens}
              onChange={(e) => setForm({ ...form, maxTokens: e.target.value })}
              placeholder="Server default"
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-sm font-semibold hover:opacity-95 whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>Save Preferences</span>
            </button>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                <Check className="w-4 h-4" />
                <span>Saved</span>
              </span>
            )}
          </div>
        </form>

        {/* Appearance & Data */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Appearance &amp; Local Data
          </h2>

          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">Theme</span>
            <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-[#0A0B10] border border-slate-200 dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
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
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'dark'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-white/[0.07] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportChats}
              disabled={threads.length === 0}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Export Chats (JSON)</span>
            </button>

            {confirmClearAll ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearAllData();
                    setConfirmClearAll(false);
                  }}
                  className="min-h-[44px] px-4 rounded-full bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors whitespace-nowrap"
                >
                  Confirm Wipe Local Chats
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[44px] px-3 rounded-full text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border border-red-200 dark:border-red-900/60 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear Local Data</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
