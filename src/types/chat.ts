export type ThemeMode = 'light' | 'dark';

export type AppMode = 'chat' | 'agent';

export type ProviderAdapterType =
  | 'openai-compatible'
  | 'anthropic-messages'
  | 'gemini-generate';

export interface PublicProviderInfo {
  id: string;
  displayName: string;
  adapterType: ProviderAdapterType;
  modelName: string;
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
}

export interface ClientSettings {
  backendUrl: string;
  maxTokens: string;
}

export const DEFAULT_CLIENT_SETTINGS: ClientSettings = {
  backendUrl: '',
  maxTokens: '',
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

export interface DailyUsageState {
  date: string;
  chatUsed: number;
  agentUsed: number;
  credits: number;
  bKashHistory: Array<{
    id: string;
    trxId: string;
    amountBdt: number;
    creditsAdded: number;
    createdAt: number;
  }>;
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
