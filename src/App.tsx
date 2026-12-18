import { User } from 'firebase/auth';
import { Menu } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPanelView } from './components/AdminPanelView';
import { ChatView } from './components/ChatView';
import { ConfirmationDialog } from './components/ConfirmationDialog';
import { GoogleAuthScreen } from './components/GoogleAuthScreen';
import { HomeView } from './components/HomeView';
import { RobotMascot } from './components/RobotMascot';
import { SettingsView } from './components/SettingsView';
import { SidebarDrawer } from './components/SidebarDrawer';
import { TopUpModal } from './components/TopUpModal';
import { WelcomeView } from './components/WelcomeView';
import { isAdminAccount } from './services/adminAccess';
import {
  executeAgentPlanOnDevice,
  getAgentBridgeStatus,
  openAndroidAccessibilitySettings,
} from './services/agentBridge';
import {
  parseAgentJsonResponse,
  validateAgentPlanSecurity,
} from './services/agentSecurity';
import {
  signInWithGoogleAccount,
  signOutGoogleAccount,
  subscribeToAuthState,
} from './services/authService';
import { fetchPublicConfig, sendProxyChat } from './services/chatApi';
import {
  clearAllStoredData,
  loadActiveThreadId,
  loadClientSettings,
  loadTheme,
  loadThreads,
  saveActiveThreadId,
  saveClientSettings,
  saveTheme,
  saveThreads,
} from './services/storage';
import {
  canUseMode,
  getTodayDateString,
  TopUpPackage,
} from './services/usageLimits';
import {
  consumeModeQuotaInFirestore,
  ensureUserAccountDoc,
  redeemTopUpInFirestore,
  subscribeUserQuota,
} from './services/userQuotaStore';
import {
  AgentActionPlan,
  AppMode,
  ChatMessage,
  ChatThread,
  ClientSettings,
  DailyUsageState,
  PublicAppConfig,
  SecurityValidationResult,
  ThemeMode,
} from './types/chat';

type ActiveTab = 'welcome' | 'home' | 'chat' | 'settings' | 'admin';

const ONBOARDED_KEY = 'relaychat_onboarded_v1';

function createEmptyUsage(): DailyUsageState {
  return {
    date: getTodayDateString(),
    chatUsed: 0,
    agentUsed: 0,
    credits: 0,
    bKashHistory: [],
  };
}

function createThread(): ChatThread {
  const now = Date.now();
  return {
    id: `thread_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Chat',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function deriveThreadTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New Chat';
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean;
}

const EMPTY_PUBLIC_CONFIG: PublicAppConfig = {
  providers: [],
  defaultChatProviderId: null,
  defaultAgentProviderId: null,
  chatFreeLimit: 20,
  agentFreeLimit: 5,
};

export default function App() {
  const [clientSettings, setClientSettings] = useState<ClientSettings>(() => loadClientSettings());
  const [publicConfig, setPublicConfig] = useState<PublicAppConfig>(EMPTY_PUBLIC_CONFIG);
  const [selectedChatProviderId, setSelectedChatProviderId] = useState<string | null>(null);
  const [selectedAgentProviderId, setSelectedAgentProviderId] = useState<string | null>(null);

  const [threads, setThreads] = useState<ChatThread[]>(() => {
    const existing = loadThreads();
    return existing.length > 0 ? existing : [createThread()];
  });
  const [activeThreadId, setActiveThreadId] = useState<string | null>(() => {
    const savedId = loadActiveThreadId();
    const existing = loadThreads();
    if (savedId && existing.some((t) => t.id === savedId)) return savedId;
    return existing[0]?.id ?? null;
  });
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [mode, setMode] = useState<AppMode>('chat');
  const [usage, setUsage] = useState<DailyUsageState>(() => createEmptyUsage());
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [isNativeAndroid, setIsNativeAndroid] = useState(false);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<{
    msgId: string;
    plan: AgentActionPlan;
  } | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [limitExhaustedMode, setLimitExhaustedMode] = useState<AppMode | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const usageRef = useRef<DailyUsageState>(usage);

  useEffect(() => {
    usageRef.current = usage;
  }, [usage]);

  useEffect(() => {
    return subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUsage(createEmptyUsage());
        setActiveTab('chat');
      } else if (isAdminAccount(nextUser)) {
        setActiveTab('admin');
      } else {
        setActiveTab((prev) => (prev === 'admin' ? 'chat' : prev));
      }
    });
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let unsubQuota: (() => void) | undefined;
    let cancelled = false;

    void ensureUserAccountDoc(user)
      .then(() => {
        if (cancelled) return;
        unsubQuota = subscribeUserQuota(
          user.uid,
          (nextUsage) => setUsage(nextUsage),
          (err) => setAuthError(err.message)
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setAuthError(err instanceof Error ? err.message : 'অ্যাকাউন্ট তথ্য লোড করা যায়নি।');
        }
      });

    return () => {
      cancelled = true;
      unsubQuota?.();
    };
  }, [authReady, user]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  useEffect(() => {
    if (!activeThreadId || !threads.some((t) => t.id === activeThreadId)) {
      const nextId = threads[0]?.id ?? null;
      setActiveThreadId(nextId);
      saveActiveThreadId(nextId);
    } else {
      saveActiveThreadId(activeThreadId);
    }
  }, [threads, activeThreadId]);

  const refreshPublicConfig = useCallback(async () => {
    try {
      const cfg = await fetchPublicConfig(clientSettings.backendUrl);
      setPublicConfig(cfg);
    } catch {
      // Keep existing config if offline
    }
  }, [clientSettings.backendUrl]);

  useEffect(() => {
    void refreshPublicConfig();
  }, [refreshPublicConfig]);

  const refreshBridgeStatus = async () => {
    const status = await getAgentBridgeStatus();
    setIsNativeAndroid(status.isNativeAndroid);
    setAccessibilityEnabled(status.accessibilityEnabled);
  };

  useEffect(() => {
    void refreshBridgeStatus();
    const onFocus = () => void refreshBridgeStatus();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

  const limits = {
    chatFreeLimit: publicConfig.chatFreeLimit,
    agentFreeLimit: publicConfig.agentFreeLimit,
  };

  const compatibleProviders = publicConfig.providers.filter(
    (p) => p.enabled && (mode === 'agent' ? p.supportsAgent : p.supportsChat)
  );
  const preferredId =
    mode === 'agent'
      ? selectedAgentProviderId || publicConfig.defaultAgentProviderId
      : selectedChatProviderId || publicConfig.defaultChatProviderId;

  const activeProvider =
    compatibleProviders.find((p) => p.id === preferredId) ?? compatibleProviders[0] ?? null;

  const handleSelectProvider = (id: string) => {
    if (mode === 'agent') {
      setSelectedAgentProviderId(id);
    } else {
      setSelectedChatProviderId(id);
    }
  };

  const handleSaveClientSettings = (next: ClientSettings) => {
    setClientSettings(next);
    saveClientSettings(next);
  };

  const handleFinishWelcome = () => {
    try {
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // Ignore storage error
    }
    setActiveTab('home');
  };

  const handleNewChat = (targetMode?: AppMode) => {
    if (targetMode) {
      setMode(targetMode);
    }
    if (isGenerating) {
      abortRef.current?.abort();
      setIsGenerating(false);
    }
    const emptyExisting = threads.find((t) => t.messages.length === 0);
    if (emptyExisting) {
      setActiveThreadId(emptyExisting.id);
      setActiveTab('chat');
      return;
    }
    const fresh = createThread();
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setActiveTab('chat');
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const remaining = prev.filter((t) => t.id !== id);
      return remaining.length > 0 ? remaining : [createThread()];
    });
  };

  const handleClearChat = () => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, title: 'New Chat', messages: [], updatedAt: Date.now() }
          : t
      )
    );
  };

  const handleClearAllData = () => {
    abortRef.current?.abort();
    setIsGenerating(false);
    const resetSettings = clearAllStoredData();
    const fresh = createThread();
    setClientSettings(resetSettings);
    setThreads([fresh]);
    setActiveThreadId(fresh.id);
  };

  const handleContinueWithGoogle = async () => {
    if (authLoading) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signedInUser = await signInWithGoogleAccount();
      await ensureUserAccountDoc(signedInUser);
      try {
        localStorage.setItem(ONBOARDED_KEY, '1');
      } catch {
        // Ignore storage error
      }
      if (isAdminAccount(signedInUser)) {
        setActiveTab('admin');
      } else {
        setActiveTab('chat');
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In সম্পন্ন হয়নি। আবার চেষ্টা করুন।'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    abortRef.current?.abort();
    setIsGenerating(false);
    setMobileMenuOpen(false);
    try {
      await signOutGoogleAccount();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'সাইন-আউট করতে সমস্যা হয়েছে।');
    }
  };

  const executePlanAndLog = async (
    threadId: string,
    msgId: string,
    plan: AgentActionPlan,
    confirmed: boolean
  ) => {
    const result = await executeAgentPlanOnDevice(plan, confirmed);
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? {
              ...t,
              messages: t.messages.map((m) =>
                m.id === msgId ? { ...m, executionLog: result.message } : m
              ),
            }
          : t
      )
    );
  };

  const handleRequestExecutePlan = (
    msgId: string,
    plan: AgentActionPlan,
    validation: SecurityValidationResult
  ) => {
    if (!validation.allowed) return;
    if (validation.requiresConfirmation) {
      setPendingConfirm({ msgId, plan });
      return;
    }
    if (activeThread) {
      void executePlanAndLog(activeThread.id, msgId, plan, true);
    }
  };

  const runCompletion = async (
    threadId: string,
    targetMode: AppMode,
    userText: string,
    historyForRequest: ChatMessage[],
    assistantMsgId: string,
    providerId: string | null
  ) => {
    setIsGenerating(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // Keep Chat Mode and Agent Mode context strictly isolated so JSON plans never pollute Chat answers
      const modeHistory = historyForRequest.filter(
        (m) => (m.mode || 'chat') === targetMode
      );
      const response = await sendProxyChat({
        backendUrl: clientSettings.backendUrl,
        providerId,
        mode: targetMode,
        messages: modeHistory.length > 0 ? modeHistory : historyForRequest.slice(-1),
        maxTokens: clientSettings.maxTokens,
        signal: controller.signal,
      });

      if (user) {
        try {
          const nextUsage = await consumeModeQuotaInFirestore(
            user,
            usageRef.current,
            targetMode,
            limits
          );
          setUsage(nextUsage);
        } catch {
          // Do not discard assistant response if quota sync fails transiently
        }
      }

      if (targetMode === 'agent') {
        const parsedPlan = parseAgentJsonResponse(response.content);
        const validation = validateAgentPlanSecurity(userText, parsedPlan);

        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  updatedAt: Date.now(),
                  messages: t.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: response.content,
                          model: response.model,
                          providerName: response.displayName,
                          agentPlan: parsedPlan,
                          validation,
                        }
                      : m
                  ),
                }
              : t
          )
        );

        if (validation.allowed && validation.requiresConfirmation) {
          setPendingConfirm({
            msgId: assistantMsgId,
            plan: validation.sanitizedPlan,
          });
        } else if (
          validation.allowed &&
          !validation.requiresConfirmation &&
          isNativeAndroid &&
          accessibilityEnabled
        ) {
          void executePlanAndLog(threadId, assistantMsgId, validation.sanitizedPlan, true);
        }
      } else {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  updatedAt: Date.now(),
                  messages: t.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: response.content,
                          model: response.model,
                          providerName: response.displayName,
                        }
                      : m
                  ),
                }
              : t
          )
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  messages: t.messages.filter(
                    (m) => m.id !== assistantMsgId || m.content.trim().length > 0
                  ),
                }
              : t
          )
        );
      } else {
        const message = err instanceof Error ? err.message : 'Unexpected error calling API.';
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  updatedAt: Date.now(),
                  messages: t.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: message, error: true }
                      : m
                  ),
                }
              : t
          )
        );
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsGenerating(false);
    }
  };

  const handleSendMessage = async (text: string) => {
    if (!activeThread || isGenerating) return;

    const quota = canUseMode(usage, mode, limits);
    if (!quota.allowed) {
      setLimitExhaustedMode(mode);
      setTopUpOpen(true);
      return;
    }

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `msg_u_${now}`,
      role: 'user',
      mode,
      content: text,
      createdAt: now,
    };
    const assistantMsgId = `msg_a_${now + 1}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      mode,
      content: '',
      createdAt: now + 1,
      model: activeProvider?.modelName,
      providerName: activeProvider?.displayName,
    };

    const nextHistory = [...activeThread.messages, userMsg];
    const nextTitle =
      activeThread.messages.length === 0 ? deriveThreadTitle(text) : activeThread.title;

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: nextTitle,
              updatedAt: now,
              messages: [...nextHistory, placeholderAssistant],
            }
          : t
      )
    );

    await runCompletion(
      activeThread.id,
      mode,
      text,
      nextHistory,
      assistantMsgId,
      activeProvider?.id ?? null
    );
  };

  const handleRetryLast = async () => {
    if (!activeThread || isGenerating) return;
    const msgs = [...activeThread.messages];
    const last = msgs[msgs.length - 1];
    if (!last || last.role !== 'assistant') return;

    const targetMode = last.mode || mode;
    const quota = canUseMode(usage, targetMode, limits);
    if (!quota.allowed) {
      setLimitExhaustedMode(targetMode);
      setTopUpOpen(true);
      return;
    }

    const historyWithoutLast = msgs.slice(0, -1);
    const lastUserMsg = [...historyWithoutLast].reverse().find((m) => m.role === 'user');

    const assistantMsgId = `msg_a_${Date.now()}`;
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      mode: targetMode,
      content: '',
      createdAt: Date.now(),
      model: activeProvider?.modelName,
      providerName: activeProvider?.displayName,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: [...historyWithoutLast, placeholder] }
          : t
      )
    );

    await runCompletion(
      activeThread.id,
      targetMode,
      lastUserMsg?.content ?? '',
      historyWithoutLast,
      assistantMsgId,
      activeProvider?.id ?? null
    );
  };

  const handleRedeemBkash = async (pkg: TopUpPackage, trxId: string) => {
    if (!user) {
      throw new Error('টপ-আপ করতে আগে Google অ্যাকাউন্টে লগইন করুন।');
    }
    const nextCredits = await redeemTopUpInFirestore(user, usageRef.current.credits, pkg, trxId);
    setUsage((prev) => ({ ...prev, credits: nextCredits }));
    setLimitExhaustedMode(null);
  };

  if (!authReady) {
    return (
      <div className="h-dvh w-full flex flex-col items-center justify-center gap-5 bg-slate-50 dark:bg-[#0A0B10] text-slate-900 dark:text-white px-6">
        <RobotMascot size="md" />
        <p className="text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">
          Checking Google session…
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <GoogleAuthScreen
        loading={authLoading}
        error={authError}
        onContinueWithGoogle={() => void handleContinueWithGoogle()}
      />
    );
  }

  const isAdmin = isAdminAccount(user);
  const currentTab: ActiveTab = !isAdmin && activeTab === 'admin' ? 'chat' : activeTab;
  const openAdminHandler = isAdmin ? () => setActiveTab('admin') : undefined;
  const showMobileHeader = currentTab === 'settings' || currentTab === 'admin';

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-slate-50 dark:bg-[#0A0B10] text-slate-900 dark:text-white">
      {currentTab !== 'welcome' && (
        <SidebarDrawer
          user={user}
          threads={threads}
          activeThreadId={activeThread?.id ?? null}
          activeTab={currentTab}
          activeProvider={activeProvider}
          showAdmin={isAdmin}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectThread={(id) => {
            setActiveThreadId(id);
            setActiveTab('chat');
          }}
          onNewChat={() => handleNewChat()}
          onDeleteThread={handleDeleteThread}
          onSelectTab={(nextTab) => {
            if (nextTab === 'admin' && !isAdmin) return;
            setActiveTab(nextTab);
          }}
          onSignOut={() => void handleSignOut()}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Compact Mobile Top App Bar (Settings / Admin only; Home & Chat have native Screen 2/3 headers) */}
        {showMobileHeader && (
          <header className="lg:hidden shrink-0 pt-safe border-b border-slate-200 dark:border-white/[0.07] bg-white/95 dark:bg-[#0E1018]/95 backdrop-blur-md">
            <div className="h-[52px] px-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex-1 text-center min-w-0">
                <div className="text-sm font-semibold truncate text-slate-900 dark:text-white">
                  {currentTab === 'admin' ? 'Admin Panel' : 'App Settings'}
                </div>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-slate-900 dark:text-[#C8F32B] hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
                >
                  Home
                </button>
              </div>
            </div>
          </header>
        )}

        {currentTab === 'welcome' ? (
          <WelcomeView onStart={handleFinishWelcome} />
        ) : currentTab === 'home' ? (
          <HomeView
            user={user}
            threads={threads}
            providers={publicConfig.providers}
            selectedProvider={activeProvider}
            mode={mode}
            usage={usage}
            limits={limits}
            onSelectProvider={handleSelectProvider}
            onStartChat={(targetMode) => handleNewChat(targetMode)}
            onOpenThread={(id) => {
              setActiveThreadId(id);
              setActiveTab('chat');
            }}
            onOpenTopUp={() => {
              setLimitExhaustedMode(null);
              setTopUpOpen(true);
            }}
            onOpenAdmin={openAdminHandler}
            onOpenSettings={() => setActiveTab('settings')}
          />
        ) : currentTab === 'admin' && isAdmin ? (
          <AdminPanelView
            user={user}
            backendUrl={clientSettings.backendUrl}
            onPublicConfigRefresh={() => void refreshPublicConfig()}
            onBackToChat={() => setActiveTab('chat')}
          />
        ) : currentTab === 'settings' ? (
          <SettingsView
            user={user}
            clientSettings={clientSettings}
            threads={threads}
            theme={theme}
            accessibilityEnabled={accessibilityEnabled}
            isNativeAndroid={isNativeAndroid}
            onSaveClientSettings={handleSaveClientSettings}
            onThemeChange={setTheme}
            onClearAllData={handleClearAllData}
            onOpenAccessibilitySettings={() => void openAndroidAccessibilitySettings()}
            onOpenAdmin={openAdminHandler}
            onBackToChat={() => setActiveTab('chat')}
            onSignOut={() => void handleSignOut()}
          />
        ) : (
          <ChatView
            messages={activeThread?.messages ?? []}
            providers={publicConfig.providers}
            selectedProvider={activeProvider}
            mode={mode}
            usage={usage}
            limits={limits}
            isGenerating={isGenerating}
            accessibilityEnabled={accessibilityEnabled}
            isNativeAndroid={isNativeAndroid}
            onModeChange={setMode}
            onSelectProvider={handleSelectProvider}
            onSendMessage={handleSendMessage}
            onStopGenerating={() => abortRef.current?.abort()}
            onRetryLast={handleRetryLast}
            onClearChat={handleClearChat}
            onBackHome={() => setActiveTab('home')}
            onOpenMenu={() => setMobileMenuOpen(true)}
            onOpenAdmin={openAdminHandler}
            onOpenTopUp={() => {
              setLimitExhaustedMode(null);
              setTopUpOpen(true);
            }}
            onOpenAccessibilitySettings={() => void openAndroidAccessibilitySettings()}
            onRequestExecutePlan={handleRequestExecutePlan}
          />
        )}
      </div>

      <ConfirmationDialog
        plan={pendingConfirm?.plan ?? null}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={(plan) => {
          const target = pendingConfirm;
          setPendingConfirm(null);
          if (target && activeThread) {
            void executePlanAndLog(activeThread.id, target.msgId, plan, true);
          }
        }}
      />

      <TopUpModal
        open={topUpOpen}
        usage={usage}
        limits={limits}
        limitExhaustedMode={limitExhaustedMode}
        onRedeem={handleRedeemBkash}
        onClose={() => {
          setTopUpOpen(false);
          setLimitExhaustedMode(null);
        }}
      />
    </div>
  );
}
