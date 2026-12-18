import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ProviderAdapterType = 'openai-compatible' | 'anthropic-messages' | 'gemini-generate';
export type PaymentMethod = 'bkash' | 'nagad' | 'rocket';
export type PaymentVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentAccountsConfig {
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
}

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
  defaultMaxTokens: number | null;
  paymentAccounts: PaymentAccountsConfig;
}

export interface PublicProviderInfo {
  id: string;
  displayName: string;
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

export interface CanonicalCreditPackage {
  id: string;
  label: string;
  amountBdt: number;
  credits: number;
}

export const CANONICAL_CREDIT_PACKAGES: readonly CanonicalCreditPackage[] = [
  { id: 'starter_50', label: 'Starter Pack', amountBdt: 50, credits: 50 },
  { id: 'pro_120', label: 'Standard Pack', amountBdt: 120, credits: 150 },
  { id: 'power_299', label: 'Power Pack', amountBdt: 299, credits: 500 },
];

export interface ServerPaymentRecord {
  id: string;
  trxId: string;
  uid: string;
  userEmail: string;
  userName: string;
  method: PaymentMethod;
  packageId: string;
  packageLabel: string;
  amountBdt: number;
  creditsAdded: number;
  status: PaymentVerificationStatus;
  adminNote: string;
  createdAt: number;
  updatedAt: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'admin-config.json');
const PAYMENTS_PATH = path.resolve(DATA_DIR, 'payments.json');

const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccountsConfig = {
  bkashNumber: '01700-000000',
  nagadNumber: '01800-000000',
  rocketNumber: '01700-000000-0',
};

const DEFAULT_STORE: ServerAdminStore = {
  adminPinHash: null,
  providers: [],
  defaultChatProviderId: null,
  defaultAgentProviderId: null,
  chatFreeLimit: 20,
  agentFreeLimit: 5,
  defaultMaxTokens: null,
  paymentAccounts: { ...DEFAULT_PAYMENT_ACCOUNTS },
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function sanitizePhone(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.trim().slice(0, 32);
  return cleaned || fallback;
}

export function readAdminStore(): ServerAdminStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return {
        ...DEFAULT_STORE,
        providers: [],
        paymentAccounts: { ...DEFAULT_PAYMENT_ACCOUNTS },
      };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerAdminStore>;
    const rawAccounts = parsed.paymentAccounts;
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
      defaultMaxTokens:
        typeof parsed.defaultMaxTokens === 'number' &&
        Number.isFinite(parsed.defaultMaxTokens) &&
        parsed.defaultMaxTokens > 0
          ? Math.floor(parsed.defaultMaxTokens)
          : null,
      paymentAccounts: {
        bkashNumber: sanitizePhone(rawAccounts?.bkashNumber, DEFAULT_PAYMENT_ACCOUNTS.bkashNumber),
        nagadNumber: sanitizePhone(rawAccounts?.nagadNumber, DEFAULT_PAYMENT_ACCOUNTS.nagadNumber),
        rocketNumber: sanitizePhone(rawAccounts?.rocketNumber, DEFAULT_PAYMENT_ACCOUNTS.rocketNumber),
      },
    };
  } catch {
    return {
      ...DEFAULT_STORE,
      providers: [],
      paymentAccounts: { ...DEFAULT_PAYMENT_ACCOUNTS },
    };
  }
}

export function writeAdminStore(next: ServerAdminStore): void {
  ensureDataDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(next, null, 2), { mode: 0o600 });
}

export function readPaymentLedger(): ServerPaymentRecord[] {
  try {
    if (!fs.existsSync(PAYMENTS_PATH)) return [];
    const raw = fs.readFileSync(PAYMENTS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as ServerPaymentRecord[];
  } catch {
    return [];
  }
}

export function writePaymentLedger(records: ServerPaymentRecord[]): void {
  ensureDataDir();
  fs.writeFileSync(PAYMENTS_PATH, JSON.stringify(records, null, 2), { mode: 0o600 });
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function sanitizePublicDisplayLabel(label: string): string {
  const cleaned = label
    .replace(/\b(?:meta(?:'s)?\s+)?llama(?:[-_\s]*\d+(?:\.\d+)*(?:[-a-z0-9]*)?)?\b/gi, 'BINISTA AI')
    .replace(/\bgroq(?:\s*(?:api|cloud))?\b/gi, 'BINISTA AI')
    .replace(/\bmeta(?:\s+ai)?\b/gi, 'BINISTA AI')
    .replace(/(?:BINISTA AI)(?:\s+BINISTA AI)+/g, 'BINISTA AI')
    .trim();
  return cleaned || 'BINISTA AI';
}

export function toPublicProviders(store: ServerAdminStore): PublicProviderInfo[] {
  return store.providers
    .filter((p) => p.enabled)
    .map((p) => ({
      id: p.id,
      displayName: sanitizePublicDisplayLabel(p.displayName),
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
