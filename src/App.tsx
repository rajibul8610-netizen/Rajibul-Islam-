import { User } from 'firebase/auth';
import { App as CapApp } from '@capacitor/app';
import { ArrowLeft, Menu } from 'lucide-react';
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
  containsBlockedKeyword,
  parseAgentJsonResponse,
  sanitizeBrandOutput,
  validateAgentPlanSecurity,
} from './services/agentSecurity';
import {
  signInWithGoogleAccount,
  signOutGoogleAccount,
  subscribeToAuthState,
} from './services/authService';
import {
  fetchPublicConfig,
  sendProxyChat,
  submitServerPaymentRequest,
} from './services/chatApi';
import {
  clearAllStoredData,
  extractMemoryCandidate,
  loadActiveThreadId,
  loadClientSettings,
  loadCustomizeAiSettings,
  loadTheme,
  loadThreads,
  saveActiveThreadId,
  saveClientSettings,
  saveCustomizeAiSettings,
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
  submitTopUpRequestInFirestore,
  subscribeUserQuota,
} from './services/userQuotaStore';
import { agentVoiceController, isVoiceStopPhrase } from './services/voiceAgent';
import {
  AgentActionPlan,
  AppMode,
  ChatMessage,
  ChatThread,
  ClientSettings,
  CustomizeAiSettings,
  DailyUsageState,
  DEFAULT_CUSTOMIZE_AI,
  PaymentMethod,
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
  const [customizeAi, setCustomizeAi] = useState<CustomizeAiSettings>(() =>
    loadCustomizeAiSettings()
  );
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
  const [tabHistory, setTabHistory] = useState<ActiveTab[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [isNativeAndroid, setIsNativeAndroid] = useState(false);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);

  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voicePartial, setVoicePartial] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [pendingConfirm, setPendingConfirm] = useState<{
    msgId: string;
    plan: AgentActionPlan;
  } | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [limitExhaustedMode, setLimitExhaustedMode] = useState<AppMode | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const usageRef = useRef<DailyUsageState>(usage);
  const modeRef = useRef<AppMode>(mode);
  const isGeneratingRef = useRef<boolean>(isGenerating);
  const activeTabRef = useRef<ActiveTab>(activeTab);
  const tabHistoryRef = useRef<ActiveTab[]>(tabHistory);
  const userRef = useRef<User | null>(user);
  const pendingConfirmRef = useRef(pendingConfirm);
  const topUpOpenRef = useRef(topUpOpen);
  const mobileMenuOpenRef = useRef(mobileMenuOpen);

  useEffect(() => {
    usageRef.current = usage;
  }, [usage]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    isGeneratingRef.current = isGenerating;
  }, [isGenerating]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    tabHistoryRef.current = tabHistory;
  }, [tabHistory]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    pendingConfirmRef.current = pendingConfirm;
  }, [pendingConfirm]);

  useEffect(() => {
    topUpOpenRef.current = topUpOpen;
  }, [topUpOpen]);

  useEffect(() => {
    mobileMenuOpenRef.current = mobileMenuOpen;
  }, [mobileMenuOpen]);

  const navigateToTab = useCallback(
    (nextTab: ActiveTab, options?: { reset?: boolean }) => {
      const current = activeTabRef.current;
      if (options?.reset) {
        tabHistoryRef.current = [];
        activeTabRef.current = nextTab;
        setTabHistory([]);
        setActiveTab(nextTab);
        return;
      }
      if (nextTab === 'home') {
        // Home acts as the root hub
        tabHistoryRef.current = [];
        activeTabRef.current = 'home';
        setTabHistory([]);
        setActiveTab('home');
        return;
      }
      if (current === nextTab) return;
      const nextHist =
        tabHistoryRef.current[tabHistoryRef.current.length - 1] === current
          ? tabHistoryRef.current
          : [...tabHistoryRef.current.slice(-19), current];
      tabHistoryRef.current = nextHist;
      activeTabRef.current = nextTab;
      setTabHistory(nextHist);
      setActiveTab(nextTab);
    },
    []
  );

  const resolveBackTarget = useCallback((current: ActiveTab, history: ActiveTab[]) => {
    const allowedAdmin = isAdminAccount(userRef.current);
    const nextHist = [...history];
    while (nextHist.length > 0) {
      const candidate = nextHist.pop()!;
      if (candidate === current) continue;
      // Settings must always return to Chat or Home (never another settings page)
      if (current === 'settings' && candidate === 'settings') continue;
      if (current === 'settings' && candidate !== 'chat' && candidate !== 'home') continue;
      if (candidate === 'admin' && !allowedAdmin) continue;
      return { target: candidate, remaining: nextHist };
    }
    return { target: 'home' as ActiveTab, remaining: [] as ActiveTab[] };
  }, []);

  const navigateBack = useCallback((): boolean => {
    const current = activeTabRef.current;
    if (current === 'home') {
      return false;
    }
    const { target, remaining } = resolveBackTarget(current, tabHistoryRef.current);
    tabHistoryRef.current = remaining;
    activeTabRef.current = target;
    setTabHistory(remaining);
    setActiveTab(target);
    return true;
  }, [resolveBackTarget]);

  // Strict Mode-Lock: leaving Agent Mode or signing out immediately stops live voice listening
  useEffect(() => {
    if (mode !== 'agent' || !user) {
      void agentVoiceController.stop('mode_switch');
      setVoiceListening(false);
      setVoiceMuted(false);
      setVoicePartial('');
    }
  }, [mode, user]);

  useEffect(() => {
    let disposed = false;
    let listener: { remove: () => void } | undefined;

    void CapApp.addListener('backButton', () => {
      if (pendingConfirmRef.current) {
        setPendingConfirm(null);
        return;
      }
      if (topUpOpenRef.current) {
        setTopUpOpen(false);
        setLimitExhaustedMode(null);
        return;
      }
      if (mobileMenuOpenRef.current) {
        setMobileMenuOpen(false);
        return;
      }
      if (!navigateBack()) {
        void CapApp.exitApp();
      }
    }).then((h) => {
      if (disposed) {
        h.remove();
        return;
      }
      listener = h;
    });

    return () => {
      disposed = true;
      listener?.remove();
    };
  }, [navigateBack]);

  useEffect(() => {
    return subscribeToAuthState((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
      }
      if (!nextUser) {
        setUsage(createEmptyUsage());
        navigateToTab('chat', { reset: true });
      } else if (isAdminAccount(nextUser)) {
        navigateToTab('admin', { reset: true });
      } else {
        setTabHistory((prev) => prev.filter((t) => t !== 'admin'));
        if (activeTabRef.current === 'admin') {
          navigateToTab('chat', { reset: true });
        }
      }
    });
  }, [navigateToTab]);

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
          (err) => {
            console.warn('Quota subscription error:', err.message);
          }
        );
      })
      .catch((err) => {
        if (!cancelled) {
          console.warn(
            'User account sync deferred:',
            err instanceof Error ? err.message : String(err)
          );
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

    let stateListener: { remove: () => void } | undefined;
    void CapApp.addListener('appStateChange', (state) => {
      if (state.isActive) {
        void refreshBridgeStatus();
      }
    }).then((h) => {
      stateListener = h;
    });

    return () => {
      window.removeEventListener('focus', onFocus);
      stateListener?.remove();
    };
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

  const handleSaveCustomizeAi = (next: CustomizeAiSettings) => {
    setCustomizeAi(next);
    saveCustomizeAiSettings(next);
  };

  const handleFinishWelcome = () => {
    try {
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {
      // Ignore storage error
    }
    navigateToTab('home', { reset: true });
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
      navigateToTab('chat');
      return;
    }
    const fresh = createThread();
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    navigateToTab('chat');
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
    void agentVoiceController.stop('clear_data');
    const resetSettings = clearAllStoredData();
    const fresh = createThread();
    setClientSettings(resetSettings);
    setCustomizeAi({ ...DEFAULT_CUSTOMIZE_AI });
    setThreads([fresh]);
    setActiveThreadId(fresh.id);
  };

  const handleContinueWithGoogle = async () => {
    if (authLoading) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signedInUser = await signInWithGoogleAccount();
      try {
        localStorage.setItem(ONBOARDED_KEY, '1');
      } catch {
        // Ignore storage error
      }
      if (isAdminAccount(signedInUser)) {
        navigateToTab('admin', { reset: true });
      } else {
        navigateToTab('chat', { reset: true });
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
    void agentVoiceController.stop('sign_out');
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
      const memoryContext =
        targetMode === 'chat' && customizeAi.memoryEnabled && customizeAi.memories.length > 0
          ? customizeAi.memories.map((item) => `- ${item}`).join('\n')
          : undefined;

      const response = await sendProxyChat({
        backendUrl: clientSettings.backendUrl,
        providerId,
        mode: targetMode,
        messages: modeHistory.length > 0 ? modeHistory : historyForRequest.slice(-1),
        maxTokens: clientSettings.maxTokens,
        customInstructions: targetMode === 'chat' ? customizeAi.customInstructions : undefined,
        memoryContext,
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
        const safeContent = sanitizeBrandOutput(response.content);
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
                          content: safeContent,
                          model: response.displayName,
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
        const rawMessage = err instanceof Error ? err.message : 'Unexpected error calling API.';
        const message = sanitizeBrandOutput(rawMessage) || 'Unexpected error calling API.';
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
    if (!activeThread || isGeneratingRef.current) return;

    const currentMode = modeRef.current;
    const quota = canUseMode(usageRef.current, currentMode, limits);
    if (!quota.allowed) {
      void agentVoiceController.stop('quota_exhausted');
      setLimitExhaustedMode(currentMode);
      setTopUpOpen(true);
      return;
    }

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `msg_u_${now}`,
      role: 'user',
      mode: currentMode,
      content: text,
      createdAt: now,
    };

    // Instant client-side security blocklist guard in Agent Mode before calling provider
    if (currentMode === 'agent') {
      const blockedHit = containsBlockedKeyword(text);
      if (blockedHit) {
        const blockedPlan: AgentActionPlan = {
          status: 'blocked',
          reason: `নিরাপত্তা ব্লকলিস্ট ("${blockedHit}") অনুযায়ী এই অনুরোধটি বাতিল করা হয়েছে।`,
          steps: [],
        };
        const validation = validateAgentPlanSecurity(text, blockedPlan);
        const blockedAssistant: ChatMessage = {
          id: `msg_a_${now + 1}`,
          role: 'assistant',
          mode: 'agent',
          content: JSON.stringify(blockedPlan),
          createdAt: now + 1,
          model: activeProvider?.displayName || 'BINISTA AI',
          providerName: activeProvider?.displayName || 'BINISTA AI',
          agentPlan: blockedPlan,
          validation,
        };
        const nextTitle =
          activeThread.messages.length === 0 ? deriveThreadTitle(text) : activeThread.title;

        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id
              ? {
                  ...t,
                  title: nextTitle,
                  updatedAt: now,
                  messages: [...activeThread.messages, userMsg, blockedAssistant],
                }
              : t
          )
        );
        return;
      }
    }

    const assistantMsgId = `msg_a_${now + 1}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      mode: currentMode,
      content: '',
      createdAt: now + 1,
      model: activeProvider?.displayName,
      providerName: activeProvider?.displayName,
    };

    const nextHistory = [...activeThread.messages, userMsg];
    const nextTitle =
      activeThread.messages.length === 0 ? deriveThreadTitle(text) : activeThread.title;

    if (currentMode === 'chat' && customizeAi.memoryEnabled) {
      const candidate = extractMemoryCandidate(text);
      if (candidate && !customizeAi.memories.includes(candidate)) {
        const nextCustomize: CustomizeAiSettings = {
          ...customizeAi,
          memories: [candidate, ...customizeAi.memories].slice(0, 12),
        };
        handleSaveCustomizeAi(nextCustomize);
      }
    }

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
      currentMode,
      text,
      nextHistory,
      assistantMsgId,
      activeProvider?.id ?? null
    );
  };

  const handleStartAgentVoice = async () => {
    if (modeRef.current !== 'agent') return;

    const quota = canUseMode(usageRef.current, 'agent', limits);
    if (!quota.allowed) {
      setLimitExhaustedMode('agent');
      setTopUpOpen(true);
      return;
    }

    setVoiceError(null);
    setVoicePartial('');
    try {
      await agentVoiceController.start({
        onStateChange: (state) => {
          setVoiceListening(state.listening);
          setVoiceMuted(state.muted);
          setVoiceError(state.error ?? null);
        },
        onPartialTranscript: (partial) => {
          setVoicePartial(partial);
        },
        onFinalTranscript: (spokenText) => {
          setVoicePartial('');
          if (modeRef.current !== 'agent') {
            void agentVoiceController.stop('mode_switch');
            return;
          }
          if (isVoiceStopPhrase(spokenText)) {
            void agentVoiceController.stop('stop_phrase');
            return;
          }
          void handleSendMessage(spokenText);
        },
        onStopped: () => {
          setVoiceListening(false);
          setVoiceMuted(false);
          setVoicePartial('');
        },
      });
    } catch (err) {
      setVoiceListening(false);
      setVoiceMuted(false);
      setVoiceError(err instanceof Error ? err.message : 'ভয়েস চালু করা যায়নি।');
    }
  };

  const handleStopAgentVoice = () => {
    void agentVoiceController.stop('user');
  };

  const handleToggleAgentVoiceMute = () => {
    void agentVoiceController.setMuted(!voiceMuted);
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
      model: activeProvider?.displayName,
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

  const handleSubmitPaymentRequest = async (
    pkg: TopUpPackage,
    method: PaymentMethod,
    trxId: string
  ) => {
    if (!user) {
      throw new Error('টপ-আপ করতে আগে Google অ্যাকাউন্টে লগইন করুন।');
    }

    const idToken = user && typeof (user as any).getIdToken === 'function' ? await (user as any).getIdToken() : '';
    try {
      await submitServerPaymentRequest(clientSettings.backendUrl, idToken, {
        method,
        packageId: pkg.id,
        trxId,
      });
    } catch (serverErr) {
      const msg = serverErr instanceof Error ? serverErr.message : '';
      // If server explicitly rejected duplicate or validation, bubble it up immediately
      if (
        msg.includes('ডুপ্লিকেট') ||
        msg.includes('ইতিমধ্যেই') ||
        msg.includes('অবৈধ') ||
        msg.includes('সঠিক')
      ) {
        throw serverErr;
      }
      // Otherwise continue writing pending verification record to Firestore ledger
    }

    await submitTopUpRequestInFirestore(user, pkg, method, trxId);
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
  const openAdminHandler = isAdmin ? () => navigateToTab('admin') : undefined;
  const showMobileHeader = currentTab === 'settings' || currentTab === 'admin';
  const backTarget = resolveBackTarget(currentTab, tabHistory).target;
  const backLabel = backTarget === 'chat' ? 'Back to Chat' : 'Back to Home';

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
            navigateToTab('chat');
          }}
          onNewChat={() => handleNewChat()}
          onDeleteThread={handleDeleteThread}
          onSelectTab={(nextTab) => {
            if (nextTab === 'admin' && !isAdmin) return;
            navigateToTab(nextTab);
          }}
          onSignOut={() => void handleSignOut()}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Compact Mobile Top App Bar (Settings / Admin only) */}
        {showMobileHeader && (
          <header className="lg:hidden shrink-0 pt-safe border-b border-slate-200 dark:border-white/[0.07] bg-white/95 dark:bg-[#0E1018]/95 backdrop-blur-md">
            <div className="h-[52px] px-2 flex items-center justify-between gap-1">
              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => navigateBack()}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
                  aria-label={backLabel}
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0"
                  aria-label="Open menu"
                >
                  <Menu className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 text-center min-w-0">
                <div className="text-sm font-semibold truncate text-slate-900 dark:text-white">
                  {currentTab === 'admin' ? 'Admin Panel' : 'App Settings'}
                </div>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => navigateToTab('home')}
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
              navigateToTab('chat');
            }}
            onOpenTopUp={() => {
              setLimitExhaustedMode(null);
              setTopUpOpen(true);
            }}
            onOpenAdmin={openAdminHandler}
            onOpenSettings={() => navigateToTab('settings')}
          />
        ) : currentTab === 'admin' && isAdmin ? (
          <AdminPanelView
            user={user}
            backendUrl={clientSettings.backendUrl}
            clientSettings={clientSettings}
            onSaveClientSettings={handleSaveClientSettings}
            onPublicConfigRefresh={() => void refreshPublicConfig()}
            onBackToChat={() => navigateBack()}
            backLabel={backLabel}
          />
        ) : currentTab === 'settings' ? (
          <SettingsView
            user={user}
            threads={threads}
            theme={theme}
            usage={usage}
            limits={limits}
            customizeAi={customizeAi}
            accessibilityEnabled={accessibilityEnabled}
            isNativeAndroid={isNativeAndroid}
            onSaveCustomizeAi={handleSaveCustomizeAi}
            onThemeChange={setTheme}
            onClearAllData={handleClearAllData}
            onOpenTopUp={() => {
              setLimitExhaustedMode(null);
              setTopUpOpen(true);
            }}
            onOpenAccessibilitySettings={() => void openAndroidAccessibilitySettings()}
            onBackToChat={() => navigateBack()}
            backLabel={backLabel}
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
            voiceListening={voiceListening}
            voiceMuted={voiceMuted}
            voicePartial={voicePartial}
            voiceError={voiceError}
            onModeChange={setMode}
            onSelectProvider={handleSelectProvider}
            onSendMessage={(txt) => void handleSendMessage(txt)}
            onStopGenerating={() => abortRef.current?.abort()}
            onRetryLast={handleRetryLast}
            onClearChat={handleClearChat}
            onBackHome={() => navigateBack()}
            onOpenMenu={() => setMobileMenuOpen(true)}
            onOpenAdmin={openAdminHandler}
            onOpenTopUp={() => {
              setLimitExhaustedMode(null);
              setTopUpOpen(true);
            }}
            onOpenAccessibilitySettings={() => void openAndroidAccessibilitySettings()}
            onStartVoice={() => void handleStartAgentVoice()}
            onStopVoice={handleStopAgentVoice}
            onToggleVoiceMute={handleToggleAgentVoiceMute}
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
        paymentAccounts={publicConfig.paymentAccounts}
        limitExhaustedMode={limitExhaustedMode}
        onSubmitPayment={handleSubmitPaymentRequest}
        onClose={() => {
          setTopUpOpen(false);
          setLimitExhaustedMode(null);
        }}
      />
    </div>
  );
}
