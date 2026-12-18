import { Menu, Plus, Settings } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ChatView } from './components/ChatView';
import { SettingsView } from './components/SettingsView';
import { SidebarDrawer } from './components/SidebarDrawer';
import { sendChatCompletion } from './services/chatApi';
import {
  clearAllStoredData,
  loadActiveThreadId,
  loadProfiles,
  loadSettings,
  loadTheme,
  loadThreads,
  saveActiveThreadId,
  saveProfiles,
  saveSettings,
  saveTheme,
  saveThreads,
} from './services/storage';
import {
  ApiSettings,
  ChatMessage,
  ChatThread,
  EMPTY_API_SETTINGS,
  SavedProfile,
  ThemeMode,
} from './types/chat';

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

export default function App() {
  const [settings, setSettings] = useState<ApiSettings>(() => loadSettings());
  const [profiles, setProfiles] = useState<SavedProfile[]>(() => loadProfiles());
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
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [activeTab, setActiveTab] = useState<'chat' | 'settings'>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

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

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

  const handleSaveSettings = (next: ApiSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleSaveProfile = (profile: SavedProfile) => {
    const next = [profile, ...profiles];
    setProfiles(next);
    saveProfiles(next);
  };

  const handleDeleteProfile = (id: string) => {
    const next = profiles.filter((p) => p.id !== id);
    setProfiles(next);
    saveProfiles(next);
  };

  const handleNewChat = () => {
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
    clearAllStoredData();
    const fresh = createThread();
    setSettings(EMPTY_API_SETTINGS);
    setProfiles([]);
    setThreads([fresh]);
    setActiveThreadId(fresh.id);
  };

  const runCompletion = async (threadId: string, historyForRequest: ChatMessage[], assistantMsgId: string) => {
    setIsGenerating(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await sendChatCompletion({
        settings,
        messages: historyForRequest,
        signal: controller.signal,
        onToken: (accumulatedText) => {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === threadId
                ? {
                    ...t,
                    updatedAt: Date.now(),
                    messages: t.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, content: accumulatedText } : m
                    ),
                  }
                : t
            )
          );
        },
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // Keep whatever partial text was received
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

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `msg_u_${now}`,
      role: 'user',
      content: text,
      createdAt: now,
    };
    const assistantMsgId = `msg_a_${now + 1}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: now + 1,
      model: settings.model.trim(),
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

    await runCompletion(activeThread.id, nextHistory, assistantMsgId);
  };

  const handleRetryLast = async () => {
    if (!activeThread || isGenerating) return;
    const msgs = [...activeThread.messages];
    const last = msgs[msgs.length - 1];
    if (!last || last.role !== 'assistant') return;

    const historyWithoutLast = msgs.slice(0, -1);
    const assistantMsgId = `msg_a_${Date.now()}`;
    const placeholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      model: settings.model.trim(),
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? { ...t, messages: [...historyWithoutLast, placeholder] }
          : t
      )
    );

    await runCompletion(activeThread.id, historyWithoutLast, assistantMsgId);
  };

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
      <SidebarDrawer
        threads={threads}
        activeThreadId={activeThread?.id ?? null}
        activeTab={activeTab}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectThread={(id) => {
          setActiveThreadId(id);
          setActiveTab('chat');
        }}
        onNewChat={handleNewChat}
        onDeleteThread={handleDeleteThread}
        onSelectTab={setActiveTab}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Compact Mobile Top App Bar (<= 54px, under 15% sticky cap) */}
        <header className="lg:hidden shrink-0 pt-safe border-b border-slate-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md">
          <div className="h-[52px] px-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 shrink-0"
              aria-label="Open conversations"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex-1 text-center min-w-0">
              <div className="text-sm font-semibold truncate text-slate-900 dark:text-zinc-100">
                {activeTab === 'settings' ? 'API Settings' : activeThread?.title || 'RelayChat'}
              </div>
              {activeTab === 'chat' && settings.model.trim() && (
                <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 truncate">
                  {settings.model}
                </div>
              )}
            </div>

            <div className="flex items-center shrink-0">
              {activeTab === 'chat' ? (
                <>
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    aria-label="New chat"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    aria-label="Open settings"
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  Chat
                </button>
              )}
            </div>
          </div>
        </header>

        {activeTab === 'settings' ? (
          <SettingsView
            settings={settings}
            profiles={profiles}
            threads={threads}
            theme={theme}
            onSaveSettings={handleSaveSettings}
            onSaveProfile={handleSaveProfile}
            onDeleteProfile={handleDeleteProfile}
            onThemeChange={setTheme}
            onClearAllData={handleClearAllData}
            onBackToChat={() => setActiveTab('chat')}
          />
        ) : (
          <ChatView
            messages={activeThread?.messages ?? []}
            settings={settings}
            isGenerating={isGenerating}
            onSendMessage={handleSendMessage}
            onStopGenerating={() => abortRef.current?.abort()}
            onRetryLast={handleRetryLast}
            onClearChat={handleClearChat}
            onOpenSettings={() => setActiveTab('settings')}
          />
        )}
      </div>
    </div>
  );
}
