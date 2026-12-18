import {
  Activity,
  AlertCircle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Moon,
  Save,
  Sun,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { resolveCompletionsEndpoint, testApiConnection } from '../services/chatApi';
import {
  ApiSettings,
  ChatThread,
  ConnectionTestResult,
  SavedProfile,
  ThemeMode,
} from '../types/chat';

interface SettingsViewProps {
  settings: ApiSettings;
  profiles: SavedProfile[];
  threads: ChatThread[];
  theme: ThemeMode;
  onSaveSettings: (next: ApiSettings) => void;
  onSaveProfile: (profile: SavedProfile) => void;
  onDeleteProfile: (id: string) => void;
  onThemeChange: (next: ThemeMode) => void;
  onClearAllData: () => void;
  onBackToChat: () => void;
}

export function SettingsView({
  settings,
  profiles,
  threads,
  theme,
  onSaveSettings,
  onSaveProfile,
  onDeleteProfile,
  onThemeChange,
  onClearAllData,
  onBackToChat,
}: SettingsViewProps) {
  const [form, setForm] = useState<ApiSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [profileName, setProfileName] = useState('');
  const [showProfileInput, setShowProfileInput] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const testAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    return () => {
      testAbortRef.current?.abort();
    };
  }, []);

  let endpointPreview = 'Enter a Base URL to preview the /v1/chat/completions target';
  let urlValid = false;
  if (form.baseUrl.trim()) {
    try {
      endpointPreview = resolveCompletionsEndpoint(form.baseUrl);
      urlValid = true;
    } catch (err) {
      endpointPreview = err instanceof Error ? err.message : 'Invalid Base URL';
    }
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...form,
      baseUrl: form.baseUrl.trim(),
      apiKey: form.apiKey.trim(),
      model: form.model.trim(),
    });
    setSaveNotice('Settings saved locally');
    setTimeout(() => setSaveNotice(null), 2400);
  };

  const handleTest = async () => {
    if (testing) {
      testAbortRef.current?.abort();
      setTesting(false);
      return;
    }
    setTesting(true);
    setTestResult(null);
    const controller = new AbortController();
    testAbortRef.current = controller;

    const result = await testApiConnection(form, controller.signal);
    if (!controller.signal.aborted) {
      setTestResult(result);
      setTesting(false);
    }
  };

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = profileName.trim();
    if (!cleanName || !form.baseUrl.trim() || !form.model.trim()) return;

    onSaveSettings(form);
    onSaveProfile({
      id: `prof_${Date.now()}`,
      name: cleanName,
      baseUrl: form.baseUrl.trim(),
      apiKey: form.apiKey.trim(),
      model: form.model.trim(),
      systemPrompt: form.systemPrompt,
    });
    setProfileName('');
    setShowProfileInput(false);
    setSaveNotice(`Saved profile "${cleanName}"`);
    setTimeout(() => setSaveNotice(null), 2400);
  };

  const handleSelectProfile = (profile: SavedProfile) => {
    const updated: ApiSettings = {
      ...form,
      baseUrl: profile.baseUrl,
      apiKey: profile.apiKey,
      model: profile.model,
      systemPrompt: profile.systemPrompt,
    };
    setForm(updated);
    onSaveSettings(updated);
    setTestResult(null);
    setSaveNotice(`Loaded "${profile.name}"`);
    setTimeout(() => setSaveNotice(null), 2000);
  };

  const handleExportChats = () => {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), threads }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relaychat-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-zinc-950 px-4 py-6 sm:px-8">
      <div className="max-w-2xl mx-auto space-y-6 pb-10">
        {/* Page Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              API Settings
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Configure your own OpenAI-compatible server, API key, and model identifier.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
          >
            Back to Chat
          </button>
        </div>

        {/* Primary API Form */}
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5"
        >
          <div className="space-y-4">
            {/* Base URL */}
            <div>
              <label
                htmlFor="api-base-url"
                className="block text-sm font-medium text-slate-800 dark:text-zinc-200"
              >
                Base URL
              </label>
              <input
                id="api-base-url"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={form.baseUrl}
                onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                placeholder="https://your-server.example.com"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
              />
              <p
                className={`mt-1.5 text-xs font-mono break-all ${
                  !form.baseUrl.trim()
                    ? 'text-slate-400 dark:text-zinc-500'
                    : urlValid
                    ? 'text-slate-600 dark:text-zinc-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {urlValid ? `Target: ${endpointPreview}` : endpointPreview}
              </p>
            </div>

            {/* API Key */}
            <div>
              <label
                htmlFor="api-key-input"
                className="block text-sm font-medium text-slate-800 dark:text-zinc-200"
              >
                API Key
              </label>
              <div className="mt-1.5 relative flex items-center">
                <input
                  id="api-key-input"
                  type={showKey ? 'text' : 'password'}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={form.apiKey}
                  onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                  placeholder="Optional if your server does not require a key"
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 pl-3.5 pr-12 py-2.5 text-sm font-mono text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Model Name */}
            <div>
              <label
                htmlFor="model-name-input"
                className="block text-sm font-medium text-slate-800 dark:text-zinc-200"
              >
                Model Name
              </label>
              <input
                id="model-name-input"
                type="text"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="Enter your custom model name"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
              />
              <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
                Sent verbatim as the <code className="font-mono">model</code> field in{' '}
                <code className="font-mono">/v1/chat/completions</code>.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>Save Settings</span>
            </button>

            <button
              type="button"
              onClick={handleTest}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Activity className="w-4 h-4" />
              <span>{testing ? 'Cancel Test' : 'Test Connection'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowProfileInput((prev) => !prev)}
              disabled={!form.baseUrl.trim() || !form.model.trim()}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none text-sm font-medium transition-colors whitespace-nowrap"
            >
              <BookmarkPlus className="w-4 h-4" />
              <span>Save as Profile</span>
            </button>
          </div>

          {saveNotice && (
            <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4 shrink-0" />
              <span>{saveNotice}</span>
            </div>
          )}

          {testResult && (
            <div
              className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                testResult.ok
                  ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  {testResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                  )}
                  <span>{testResult.ok ? 'Connection succeeded' : 'Connection failed'}</span>
                </span>
                <span className="font-mono tabular-nums">{testResult.latencyMs} ms</span>
              </div>
              <div className="font-mono opacity-80 break-all">{testResult.endpoint}</div>
              {testResult.ok && testResult.replyPreview && (
                <div className="pt-1 opacity-90">Response: {testResult.replyPreview}</div>
              )}
              {!testResult.ok && testResult.error && (
                <div className="pt-1 break-words">{testResult.error}</div>
              )}
            </div>
          )}
        </form>

        {/* Save Profile Inline Box */}
        {showProfileInput && (
          <form
            onSubmit={handleAddProfile}
            className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Profile label (e.g. Home Server)"
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3.5 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={!profileName.trim()}
              className="min-h-[44px] px-5 rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium disabled:opacity-40 whitespace-nowrap"
            >
              Add Profile
            </button>
          </form>
        )}

        {/* Saved Profiles List */}
        {profiles.length > 0 && (
          <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Saved Profiles
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-zinc-800">
              {profiles.map((prof) => (
                <div
                  key={prof.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectProfile(prof)}
                    className="flex-1 text-left min-h-[44px] flex flex-col justify-center min-w-0"
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
                      {prof.name}
                    </span>
                    <span className="text-xs font-mono text-slate-500 dark:text-zinc-400 truncate">
                      {prof.model} · {prof.baseUrl}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProfile(prof.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                    aria-label={`Delete profile ${prof.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Request Parameters */}
        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Request Parameters
          </h2>

          <div>
            <label
              htmlFor="system-prompt"
              className="block text-sm font-medium text-slate-800 dark:text-zinc-200"
            >
              System Prompt
            </label>
            <textarea
              id="system-prompt"
              rows={3}
              value={form.systemPrompt}
              onChange={(e) => setForm({ ...form, systemPrompt: e.target.value })}
              placeholder="Optional instructions prepended as a system message"
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 p-3 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="temp-range"
                  className="text-sm font-medium text-slate-800 dark:text-zinc-200"
                >
                  Temperature
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                  {form.temperature.toFixed(1)}
                </span>
              </div>
              <input
                id="temp-range"
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={form.temperature}
                onChange={(e) =>
                  setForm({ ...form, temperature: Number.parseFloat(e.target.value) })
                }
                className="mt-3 w-full accent-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="max-tokens"
                className="block text-sm font-medium text-slate-800 dark:text-zinc-200"
              >
                Max Tokens
              </label>
              <input
                id="max-tokens"
                type="number"
                min={1}
                inputMode="numeric"
                value={form.maxTokens}
                onChange={(e) => setForm({ ...form, maxTokens: e.target.value })}
                placeholder="Server default"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <div className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Stream Responses (SSE)
              </div>
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                Disable if your custom server only returns standard JSON responses.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.stream}
              onClick={() => {
                const next = { ...form, stream: !form.stream };
                setForm(next);
                onSaveSettings(next);
              }}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                form.stream ? 'bg-blue-600' : 'bg-slate-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition-transform ${
                  form.stream ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              Save Parameters
            </button>
          </div>
        </section>

        {/* Appearance & Data */}
        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Appearance &amp; Local Data
          </h2>

          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-800 dark:text-zinc-200">Theme</span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => onThemeChange('light')}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onThemeChange('dark')}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'dark'
                    ? 'bg-zinc-950 text-zinc-100 shadow-sm'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportChats}
              disabled={threads.length === 0}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap"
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
                  className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors whitespace-nowrap"
                >
                  Confirm Wipe Everything
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[44px] px-3 rounded-xl text-sm text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-red-200 dark:border-red-900/60 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear All Data</span>
              </button>
            )}
          </div>
        </section>

        {/* GitHub & Android APK Packaging Reference */}
        <section className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Android APK Build Setup
          </h2>
          <p className="text-xs text-slate-600 dark:text-zinc-400 leading-relaxed">
            This repository includes Capacitor configuration (<code className="font-mono">capacitor.config.json</code>) with native HTTP enabled for CORS-free custom API requests and a GitHub Actions workflow (<code className="font-mono">.github/workflows/build-apk.yml</code>) that automatically builds <code className="font-mono">app-debug.apk</code> when pushed to GitHub.
          </p>
        </section>
      </div>
    </div>
  );
}
