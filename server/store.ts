import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ProviderAdapterType = 'openai-compatible' | 'anthropic-messages' | 'gemini-generate';

export interface ServerProviderConfig {
  id: string;
  displayName: string;
  adapterType: ProviderAdapterType;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  supportsChat: boolean;
  supportsAgent: boolean;
  enabled: boolean;
  updatedAt: number;
}

export interface ServerAdminStore {
  adminPinHash: string | null;
  providers: ServerProviderConfig[];
  defaultChatProviderId: string | null;
  defaultAgentProviderId: string | null;
  chatFreeLimit: number;
  agentFreeLimit: number;
}

export interface PublicProviderInfo {
  id: string;
  displayName: string;
  adapterType: ProviderAdapterType;
  modelName: string;
  supportsChat: boolean;
  supportsAgent: boolean;
  enabled: boolean;
}

export interface AdminProviderView {
  id: string;
  displayName: string;
  adapterType: ProviderAdapterType;
  baseUrl: string;
  hasApiKey: boolean;
  apiKeyMasked: string;
  modelName: string;
  supportsChat: boolean;
  supportsAgent: boolean;
  enabled: boolean;
  updatedAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'admin-config.json');

const DEFAULT_STORE: ServerAdminStore = {
  adminPinHash: null,
  providers: [],
  defaultChatProviderId: null,
  defaultAgentProviderId: null,
  chatFreeLimit: 20,
  agentFreeLimit: 5,
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

export function readAdminStore(): ServerAdminStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { ...DEFAULT_STORE, providers: [] };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerAdminStore>;
    return {
      adminPinHash: typeof parsed.adminPinHash === 'string' ? parsed.adminPinHash : null,
      providers: Array.isArray(parsed.providers) ? parsed.providers : [],
      defaultChatProviderId:
        typeof parsed.defaultChatProviderId === 'string' ? parsed.defaultChatProviderId : null,
      defaultAgentProviderId:
        typeof parsed.defaultAgentProviderId === 'string' ? parsed.defaultAgentProviderId : null,
      chatFreeLimit:
        typeof parsed.chatFreeLimit === 'number' && parsed.chatFreeLimit >= 0
          ? Math.floor(parsed.chatFreeLimit)
          : 20,
      agentFreeLimit:
        typeof parsed.agentFreeLimit === 'number' && parsed.agentFreeLimit >= 0
          ? Math.floor(parsed.agentFreeLimit)
          : 5,
    };
  } catch {
    return { ...DEFAULT_STORE, providers: [] };
  }
}

export function writeAdminStore(next: ServerAdminStore): void {
  ensureDataDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(next, null, 2), { mode: 0o600 });
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function toPublicProviders(store: ServerAdminStore): PublicProviderInfo[] {
  return store.providers
    .filter((p) => p.enabled)
    .map((p) => ({
      id: p.id,
      displayName: p.displayName,
      adapterType: p.adapterType,
      modelName: p.modelName,
      supportsChat: p.supportsChat,
      supportsAgent: p.supportsAgent,
      enabled: p.enabled,
    }));
}

export function toAdminProviders(store: ServerAdminStore): AdminProviderView[] {
  return store.providers.map((p) => ({
    id: p.id,
    displayName: p.displayName,
    adapterType: p.adapterType,
    baseUrl: p.baseUrl,
    hasApiKey: p.apiKey.trim().length > 0,
    apiKeyMasked: maskApiKey(p.apiKey),
    modelName: p.modelName,
    supportsChat: p.supportsChat,
    supportsAgent: p.supportsAgent,
    enabled: p.enabled,
    updatedAt: p.updatedAt,
  }));
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPinHash(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(pin, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}
