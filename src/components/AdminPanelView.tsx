import { User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { isAdminAccount } from '../services/adminAccess';
import {
  fetchAdminConfig,
  saveAdminConfig,
  testAdminProvider,
} from '../services/chatApi';
import {
  AdminProviderInput,
  AdminProviderView,
  ProviderAdapterType,
} from '../types/chat';

interface AdminPanelViewProps {
  user: FirebaseUser;
  backendUrl: string;
  onPublicConfigRefresh: () => void;
  onBackToChat: () => void;
}

interface ProviderPreset {
  label: string;
  adapterType: ProviderAdapterType;
  baseUrl: string;
  displayNameHint: string;
  modelHint: string;
}

const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    label: 'Groq',
    adapterType: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai',
    displayNameHint: 'Llama 3.3 70B',
    modelHint: 'llama-3.3-70b-versatile',
  },
  {
    label: 'OpenAI',
    adapterType: 'openai-compatible',
    baseUrl: 'https://api.openai.com',
    displayNameHint: 'GPT-4o',
    modelHint: 'gpt-4o',
  },
  {
    label: 'OpenRouter',
    adapterType: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api',
    displayNameHint: 'OpenRouter Model',
    modelHint: 'meta-llama/llama-3.3-70b-instruct',
  },
  {
    label: 'Anthropic',
    adapterType: 'anthropic-messages',
    baseUrl: 'https://api.anthropic.com',
    displayNameHint: 'Claude Sonnet',
    modelHint: 'claude-sonnet-4-20250514',
  },
  {
    label: 'Gemini',
    adapterType: 'gemini-generate',
    baseUrl: 'https://generativelanguage.googleapis.com',
    displayNameHint: 'Gemini 2.5 Flash',
    modelHint: 'gemini-2.5-flash',
  },
];

const EMPTY_DRAFT: AdminProviderInput = {
  displayName: '',
  adapterType: 'openai-compatible',
  baseUrl: '',
  apiKey: '',
  modelName: '',
  supportsChat: true,
  supportsAgent: true,
  enabled: true,
};

export function AdminPanelView({
  user,
  backendUrl,
  onPublicConfigRefresh,
  onBackToChat,
}: AdminPanelViewProps) {
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [providers, setProviders] = useState<AdminProviderView[]>([]);
  const [defaultChatProviderId, setDefaultChatProviderId] = useState<string | null>(null);
  const [defaultAgentProviderId, setDefaultAgentProviderId] = useState<string | null>(null);
  const [chatFreeLimit, setChatFreeLimit] = useState(20);
  const [agentFreeLimit, setAgentFreeLimit] = useState(5);

  const [draft, setDraft] = useState<AdminProviderInput>(EMPTY_DRAFT);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showDraftForm, setShowDraftForm] = useState(false);
  const [showDraftKey, setShowDraftKey] = useState(false);

  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{
    id: string;
    ok: boolean;
    latencyMs: number;
    detail: string;
  } | null>(null);

  const loadConfig = useCallback(async () => {
    const idToken = await user.getIdToken();
    const cfg = await fetchAdminConfig(backendUrl, idToken);
    setProviders(cfg.providers);
    setDefaultChatProviderId(cfg.defaultChatProviderId);
    setDefaultAgentProviderId(cfg.defaultAgentProviderId);
    setChatFreeLimit(cfg.chatFreeLimit);
    setAgentFreeLimit(cfg.agentFreeLimit);
  }, [backendUrl, user]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      if (!isAdminAccount(user)) {
        if (active) {
          setAuthError('Access denied.');
          setAuthLoading(false);
        }
        return;
      }
      setAuthLoading(true);
      setAuthError(null);
      try {
        await loadConfig();
      } catch (err) {
        if (!active) return;
        setAuthError(err instanceof Error ? err.message : 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [loadConfig, user]);

  const persistAll = async (
    nextProviders: AdminProviderInput[],
    nextChatId = defaultChatProviderId,
    nextAgentId = defaultAgentProviderId,
    nextChatLimit = chatFreeLimit,
    nextAgentLimit = agentFreeLimit
  ) => {
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const idToken = await user.getIdToken();
      const updated = await saveAdminConfig(backendUrl, idToken, {
        providers: nextProviders,
        defaultChatProviderId: nextChatId,
        defaultAgentProviderId: nextAgentId,
        chatFreeLimit: nextChatLimit,
        agentFreeLimit: nextAgentLimit,
      });
      setProviders(updated.providers);
      setDefaultChatProviderId(updated.defaultChatProviderId);
      setDefaultAgentProviderId(updated.defaultAgentProviderId);
      setChatFreeLimit(updated.chatFreeLimit);
      setAgentFreeLimit(updated.agentFreeLimit);
      setStatusMessage('Admin কনফিগ নিরাপদে সার্ভারে সেভ হয়েছে।');
      onPublicConfigRefresh();
      setTimeout(() => setStatusMessage(null), 2600);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save admin config');
    } finally {
      setSaving(false);
    }
  };

  const toInputs = (list: AdminProviderView[]): AdminProviderInput[] =>
    list.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      adapterType: p.adapterType,
      baseUrl: p.baseUrl,
      modelName: p.modelName,
      supportsChat: p.supportsChat,
      supportsAgent: p.supportsAgent,
      enabled: p.enabled,
    }));

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const baseList = toInputs(providers);
    let nextList: AdminProviderInput[];
    if (editingId) {
      nextList = baseList.map((p) =>
        p.id === editingId ? { ...draft, id: editingId } : p
      );
    } else {
      nextList = [...baseList, { ...draft }];
    }
    await persistAll(nextList);
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
    setShowDraftForm(false);
  };

  const handleToggleEnabled = async (id: string) => {
    const nextList = toInputs(providers).map((p) =>
      p.id === id ? { ...p, enabled: !p.enabled } : p
    );
    await persistAll(nextList);
  };

  const handleDeleteProvider = async (id: string) => {
    const nextList = toInputs(providers).filter((p) => p.id !== id);
    await persistAll(nextList);
  };

  const handleTest = async (p: AdminProviderView) => {
    setTestingId(p.id);
    setTestResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await testAdminProvider(backendUrl, idToken, {
        id: p.id,
        adapterType: p.adapterType,
        baseUrl: p.baseUrl,
        modelName: p.modelName,
      });
      setTestResult({
        id: p.id,
        ok: res.ok,
        latencyMs: res.latencyMs,
        detail: res.ok ? res.replyPreview || 'Connected' : res.error || 'Failed',
      });
    } finally {
      setTestingId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-slate-500 dark:text-zinc-400">
        Google Admin সেশন যাচাই করা হচ্ছে…
      </div>
    );
  }

  if (authError) {
    return (
      <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-[#0A0B10] px-4 py-10 sm:px-6">
        <div className="max-w-md mx-auto rounded-3xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#161822] p-6 space-y-4 shadow-xl">
          <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
            <Lock className="w-5 h-5 shrink-0" />
            <h1 className="text-base font-bold">Admin Connection Error</h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{authError}</p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadConfig()}
              className="min-h-[40px] px-4 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-semibold"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={onBackToChat}
              className="min-h-[40px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Back to Chat
            </button>
          </div>
        </div>
      </div>
    );
  }

  const chatProviders = providers.filter((p) => p.enabled && p.supportsChat);
  const agentProviders = providers.filter((p) => p.enabled && p.supportsAgent);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-[#0A0B10] px-4 py-6 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-6 pb-12">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-[#C8F32B] mb-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Admin · {user.email}</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Admin Panel
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              API Key সার্ভারে সুরক্ষিত থাকে; সাধারণ ইউজার অ্যাপে কোনো Admin অপশন বা Key থাকে না।
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToChat}
              className="min-h-[40px] px-4 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-semibold hover:opacity-95 whitespace-nowrap"
            >
              Back to Chat
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="flex items-center gap-2 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-xs text-red-800 dark:text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Daily Limits & Mode Defaults */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            দৈনিক লিমিট ও ডিফল্ট মোড রাউটিং
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Chat Mode Daily Free Limit
              </label>
              <input
                type="number"
                min={0}
                value={chatFreeLimit}
                onChange={(e) => setChatFreeLimit(Number.parseInt(e.target.value || '0', 10))}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Agent Mode Daily Free Limit
              </label>
              <input
                type="number"
                min={0}
                value={agentFreeLimit}
                onChange={(e) => setAgentFreeLimit(Number.parseInt(e.target.value || '0', 10))}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Default Chat Mode Provider
              </label>
              <select
                value={defaultChatProviderId || ''}
                onChange={(e) => setDefaultChatProviderId(e.target.value || null)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
              >
                <option value="">Auto (First enabled)</option>
                {chatProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName} ({p.modelName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Default Agent Mode Provider
              </label>
              <select
                value={defaultAgentProviderId || ''}
                onChange={(e) => setDefaultAgentProviderId(e.target.value || null)}
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
              >
                <option value="">Auto (First enabled)</option>
                {agentProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName} ({p.modelName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void persistAll(toInputs(providers))}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] disabled:opacity-50 text-sm font-semibold hover:opacity-95 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving…' : 'Save Limits & Routing'}</span>
          </button>
        </section>

        {/* Providers List */}
        <section className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Configured AI Providers
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                OpenAI-compatible, Anthropic বা Gemini যেকোনো প্রোভাইডার যুক্ত ও চালু/বন্ধ করুন।
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setDraft(EMPTY_DRAFT);
                setShowDraftForm(true);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] text-xs font-semibold hover:opacity-95 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Provider</span>
            </button>
          </div>

          {providers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/[0.1] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              এখনও কোনো প্রোভাইডার যুক্ত করা হয়নি। উপরে &ldquo;Add Provider&rdquo; বাটনে ক্লিক করে শুরু করুন।
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-white/[0.07]">
              {providers.map((p) => (
                <div key={p.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>{p.displayName}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`text-xs font-medium ${
                            p.enabled ? 'text-emerald-600 dark:text-[#C8F32B]' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {p.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                        {p.modelName} · {p.adapterType} · {p.baseUrl}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Key: <span className="font-mono">{p.hasApiKey ? p.apiKeyMasked : 'None'}</span>
                        {' · '}
                        Modes: {[p.supportsChat && 'Chat', p.supportsAgent && 'Agent'].filter(Boolean).join(', ') || 'None'}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleEnabled(p.id)}
                        className={`min-h-[36px] px-3 rounded-full text-xs font-medium border transition-colors whitespace-nowrap ${
                          p.enabled
                            ? 'border-emerald-200 dark:border-[#C8F32B]/40 text-emerald-700 dark:text-[#C8F32B]'
                            : 'border-slate-200 dark:border-white/[0.1] text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {p.enabled ? 'Disable' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleTest(p)}
                        disabled={testingId === p.id}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-full border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>{testingId === p.id ? 'Testing…' : 'Test'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(p.id);
                          setDraft({
                            id: p.id,
                            displayName: p.displayName,
                            adapterType: p.adapterType,
                            baseUrl: p.baseUrl,
                            apiKey: '',
                            modelName: p.modelName,
                            supportsChat: p.supportsChat,
                            supportsAgent: p.supportsAgent,
                            enabled: p.enabled,
                          });
                          setShowDraftForm(true);
                        }}
                        className="min-h-[36px] px-3 rounded-full border border-slate-200 dark:border-white/[0.1] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteProvider(p.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                        aria-label={`Delete ${p.displayName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {testResult && testResult.id === p.id && (
                    <div
                      className={`rounded-2xl border px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                        testResult.ok
                          ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                          : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        {testResult.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{testResult.detail}</span>
                      </span>
                      <span className="font-mono tabular-nums shrink-0">{testResult.latencyMs} ms</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Add/Edit Provider Form */}
        {showDraftForm && (
          <form
            onSubmit={handleSaveDraft}
            className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editingId ? 'Edit Provider' : 'New Provider'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {PROVIDER_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        displayName: draft.displayName || preset.displayNameHint,
                        adapterType: preset.adapterType,
                        baseUrl: preset.baseUrl,
                        modelName: draft.modelName || preset.modelHint,
                      })
                    }
                    className="min-h-[32px] px-3 rounded-full border border-slate-200 dark:border-white/[0.1] text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Display Name (ইউজার দেখবে)
                </label>
                <input
                  type="text"
                  required
                  value={draft.displayName}
                  onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                  placeholder="যেমন: Llama 3.3 70B বা GPT-4o"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Request Adapter
                </label>
                <select
                  value={draft.adapterType}
                  onChange={(e) =>
                    setDraft({ ...draft, adapterType: e.target.value as ProviderAdapterType })
                  }
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
                >
                  <option value="openai-compatible">OpenAI-Compatible (/v1/chat/completions)</option>
                  <option value="anthropic-messages">Anthropic Messages (/v1/messages)</option>
                  <option value="gemini-generate">Gemini Native (:generateContent)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Base URL
                </label>
                <input
                  type="url"
                  required
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  placeholder="https://api.groq.com/openai"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Model ID
                </label>
                <input
                  type="text"
                  required
                  value={draft.modelName}
                  onChange={(e) => setDraft({ ...draft, modelName: e.target.value })}
                  placeholder="llama-3.3-70b-versatile"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] px-3.5 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                API Key {editingId ? '(পরিবর্তন না করলে খালি রাখুন)' : ''}
              </label>
              <div className="mt-1.5 relative flex items-center">
                <input
                  type={showDraftKey ? 'text' : 'password'}
                  value={draft.apiKey || ''}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder={editingId ? 'আগের Key অপরিবর্তিত রাখতে খালি রাখুন' : 'সার্ভারে সংরক্ষিত থাকবে'}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0A0B10] pl-3.5 pr-12 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#C8F32B]"
                />
                <button
                  type="button"
                  onClick={() => setShowDraftKey((prev) => !prev)}
                  className="absolute right-1 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500"
                >
                  {showDraftKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.supportsChat}
                  onChange={(e) => setDraft({ ...draft, supportsChat: e.target.checked })}
                  className="accent-[#C8F32B] w-4 h-4"
                />
                <span>Allow in Chat Mode</span>
              </label>

              <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.supportsAgent}
                  onChange={(e) => setDraft({ ...draft, supportsAgent: e.target.checked })}
                  className="accent-[#C8F32B] w-4 h-4"
                />
                <span>Allow in Agent Mode</span>
              </label>

              <label className="inline-flex items-center gap-2 min-h-[40px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                  className="accent-[#C8F32B] w-4 h-4"
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-sm font-semibold hover:opacity-95 whitespace-nowrap"
              >
                {editingId ? 'Update Provider' : 'Save Provider'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDraftForm(false);
                  setEditingId(null);
                  setDraft(EMPTY_DRAFT);
                }}
                className="min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Security Reminder */}
        <div className="rounded-3xl border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] p-4 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
          <Shield className="w-4 h-4 text-emerald-600 dark:text-[#C8F32B] shrink-0 mt-0.5" />
          <span>
            Agent Mode-এর Allowlist (Facebook, Messenger, TikTok, WhatsApp), হার্ড-কোডেড Blocklist এবং Confirmation Dialog সর্বদা সক্রিয় থাকে।
          </span>
        </div>
      </div>
    </div>
  );
}
