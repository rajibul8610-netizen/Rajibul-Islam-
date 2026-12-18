import {
  ChatThread,
  ClientSettings,
  CustomizeAiSettings,
  DEFAULT_CLIENT_SETTINGS,
  DEFAULT_CUSTOMIZE_AI,
  ThemeMode,
} from '../types/chat';
import { resetDailyUsageStorage } from './usageLimits';

const KEYS = {
  CLIENT_SETTINGS: 'relaychat_client_settings_v2',
  CUSTOMIZE_AI: 'binista_customize_ai_v1',
  LEGACY_API_SETTINGS: 'relaychat_api_settings_v1',
  LEGACY_PROFILES: 'relaychat_saved_profiles_v1',
  THREADS: 'relaychat_chat_threads_v1',
  ACTIVE_THREAD: 'relaychat_active_thread_v1',
  THEME: 'relaychat_theme_v1',
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function loadClientSettings(): ClientSettings {
  // Scrub any legacy plain-text API key storage if present
  try {
    localStorage.removeItem(KEYS.LEGACY_API_SETTINGS);
    localStorage.removeItem(KEYS.LEGACY_PROFILES);
  } catch {
    // Ignore storage errors
  }

  const stored = safeRead<Partial<ClientSettings>>(KEYS.CLIENT_SETTINGS, {});
  return {
    backendUrl: typeof stored.backendUrl === 'string' ? stored.backendUrl : '',
    maxTokens: typeof stored.maxTokens === 'string' ? stored.maxTokens : '',
  };
}

export function saveClientSettings(settings: ClientSettings): void {
  safeWrite(KEYS.CLIENT_SETTINGS, {
    backendUrl: settings.backendUrl.trim(),
    maxTokens: settings.maxTokens.trim(),
  });
}

export function loadThreads(): ChatThread[] {
  const list = safeRead<ChatThread[]>(KEYS.THREADS, []);
  return Array.isArray(list) ? list : [];
}

export function saveThreads(threads: ChatThread[]): void {
  safeWrite(KEYS.THREADS, threads);
}

export function loadActiveThreadId(): string | null {
  try {
    return localStorage.getItem(KEYS.ACTIVE_THREAD);
  } catch {
    return null;
  }
}

export function saveActiveThreadId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(KEYS.ACTIVE_THREAD, id);
    } else {
      localStorage.removeItem(KEYS.ACTIVE_THREAD);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(KEYS.THEME);
    if (raw === 'dark' || raw === 'light') return raw;
    return 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomizeAiSettings(): CustomizeAiSettings {
  const stored = safeRead<Partial<CustomizeAiSettings>>(KEYS.CUSTOMIZE_AI, {});
  return {
    customInstructions:
      typeof stored.customInstructions === 'string'
        ? stored.customInstructions.slice(0, 600)
        : DEFAULT_CUSTOMIZE_AI.customInstructions,
    memoryEnabled:
      typeof stored.memoryEnabled === 'boolean'
        ? stored.memoryEnabled
        : DEFAULT_CUSTOMIZE_AI.memoryEnabled,
    memories: Array.isArray(stored.memories)
      ? stored.memories
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .slice(0, 12)
      : [],
  };
}

export function saveCustomizeAiSettings(settings: CustomizeAiSettings): void {
  safeWrite(KEYS.CUSTOMIZE_AI, {
    customInstructions: settings.customInstructions.trim().slice(0, 600),
    memoryEnabled: settings.memoryEnabled,
    memories: settings.memories.slice(0, 12),
  });
}

export function extractMemoryCandidate(userMessage: string): string | null {
  const clean = userMessage.replace(/\s+/g, ' ').trim();
  if (clean.length < 6 || clean.length > 160) return null;

  const patterns = [
    /(?:^|\s)(?:মনে রাখো|মনে রেখো|নোট রাখো|আমার নাম|আমি একজন|আমার পেশা|আমি পছন্দ করি)/i,
    /(?:^|\s)(?:remember that|my name is|i am a|i work as|i prefer|please call me)/i,
  ];
  if (patterns.some((p) => p.test(clean))) {
    return clean;
  }
  return null;
}

export function clearAllStoredData(): ClientSettings {
  try {
    Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
    resetDailyUsageStorage();
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_CLIENT_SETTINGS };
}
