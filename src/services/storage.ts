import { ApiSettings, ChatThread, EMPTY_API_SETTINGS, SavedProfile, ThemeMode } from '../types/chat';

const KEYS = {
  SETTINGS: 'relaychat_api_settings_v1',
  PROFILES: 'relaychat_saved_profiles_v1',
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

export function loadSettings(): ApiSettings {
  const stored = safeRead<Partial<ApiSettings>>(KEYS.SETTINGS, {});
  return {
    ...EMPTY_API_SETTINGS,
    ...stored,
    temperature:
      typeof stored.temperature === 'number' && !Number.isNaN(stored.temperature)
        ? stored.temperature
        : EMPTY_API_SETTINGS.temperature,
    stream: typeof stored.stream === 'boolean' ? stored.stream : EMPTY_API_SETTINGS.stream,
  };
}

export function saveSettings(settings: ApiSettings): void {
  safeWrite(KEYS.SETTINGS, settings);
}

export function loadProfiles(): SavedProfile[] {
  const list = safeRead<SavedProfile[]>(KEYS.PROFILES, []);
  return Array.isArray(list) ? list : [];
}

export function saveProfiles(profiles: SavedProfile[]): void {
  safeWrite(KEYS.PROFILES, profiles);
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
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(KEYS.THEME, theme);
  } catch {
    // Ignore storage errors
  }
}

export function clearAllStoredData(): void {
  try {
    Object.values(KEYS).forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }
}
