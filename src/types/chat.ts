export type ThemeMode = 'light' | 'dark';

export type AppMode = 'chat' | 'agent';

export type ProviderAdapterType =
  | 'openai-compatible'
  | 'anthropic-messages'
  | 'gemini-generate';

export type PaymentMethod = 'bkash' | 'nagad' | 'rocket';
export type PaymentVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface PaymentAccountsConfig {
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
}

export const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccountsConfig = {
  bkashNumber: '01700-000000',
  nagadNumber: '01800-000000',
  rocketNumber: '01700-000000-0',
};

export interface PublicProviderInfo {
  id: string;
  displayName: string;
  supportsChat: boolean;
  supportsAgent: boolean;
  enabled: boolean;
}

export interface PublicAppConfig {
  providers: PublicProviderInfo[];
  defaultChatProviderId: string | null;
  defaultAgentProviderId: string | null;
  chatFreeLimit: number;
  agentFreeLimit: number;
  paymentAccounts?: PaymentAccountsConfig;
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

export interface AdminProviderInput {
  id?: string;
  displayName: string;
  adapterType: ProviderAdapterType;
  baseUrl: string;
  apiKey?: string;
  modelName: string;
  supportsChat: boolean;
  supportsAgent: boolean;
  enabled: boolean;
}

export interface AdminConfigResponse {
  providers: AdminProviderView[];
  defaultChatProviderId: string | null;
  defaultAgentProviderId: string | null;
  chatFreeLimit: number;
  agentFreeLimit: number;
  defaultMaxTokens?: number | null;
  paymentAccounts?: PaymentAccountsConfig;
}

export interface ClientSettings {
  backendUrl: string;
  maxTokens: string;
}

export const DEFAULT_CLIENT_SETTINGS: ClientSettings = {
  backendUrl: '',
  maxTokens: '',
};

export interface CustomizeAiSettings {
  customInstructions: string;
  memoryEnabled: boolean;
  memories: string[];
}

export const DEFAULT_CUSTOMIZE_AI: CustomizeAiSettings = {
  customInstructions: '',
  memoryEnabled: true,
  memories: [],
};

export type AgentPlanStatus = 'ok' | 'blocked' | 'needs_confirmation';

export interface AgentActionStep {
  app: string;
  action: string;
  target: string;
  text?: string;
}

export interface AgentActionPlan {
  status: AgentPlanStatus;
  reason: string;
  steps: AgentActionStep[];
}

export interface SecurityValidationResult {
  allowed: boolean;
  requiresConfirmation: boolean;
  blockedReason?: string;
  sanitizedPlan: AgentActionPlan;
}

export interface TopUpInvoiceRecord {
  id: string;
  trxId: string;
  method: PaymentMethod;
  packageId: string;
  packageLabel: string;
  amountBdt: number;
  creditsAdded: number;
  status: PaymentVerificationStatus;
  adminNote: string;
  createdAt: number;
  updatedAt?: number;
}

export interface AdminPaymentRequest extends TopUpInvoiceRecord {
  uid: string;
  userEmail: string;
  userName: string;
}

export interface DailyUsageState {
  date: string;
  chatUsed: number;
  agentUsed: number;
  credits: number;
  bKashHistory: TopUpInvoiceRecord[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: AppMode;
  content: string;
  createdAt: number;
  model?: string;
  providerName?: string;
  error?: boolean;
  agentPlan?: AgentActionPlan;
  validation?: SecurityValidationResult;
  executionLog?: string;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}
