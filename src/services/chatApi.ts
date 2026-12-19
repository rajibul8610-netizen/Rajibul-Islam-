import { Capacitor } from '@capacitor/core';
import {
  AdminConfigResponse,
  AdminPaymentRequest,
  AdminProviderInput,
  AppMode,
  ChatMessage,
  PaymentAccountsConfig,
  PaymentMethod,
  ProviderAdapterType,
  PublicAppConfig,
  TopUpInvoiceRecord,
} from '../types/chat';

export const DEFAULT_NATIVE_BACKEND_URL =
  'https://ais-pre-ooyttthacvgzsq26xp763r-363435015510.asia-east1.run.app';

export function getEffectiveBackendUrl(backendUrl: string): string {
  const trimmed = backendUrl.trim().replace(/\/+$/, '');
  if (trimmed) return trimmed;
  const envUrl = (import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  if (Capacitor.isNativePlatform()) {
    return DEFAULT_NATIVE_BACKEND_URL;
  }
  return '';
}

function resolveApiBase(backendUrl: string): string {
  return getEffectiveBackendUrl(backendUrl);
}

function isHtmlResponse(res: Response, text: string): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  const trimmed = text.trimStart().toLowerCase();
  return (
    ct.includes('text/html') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html')
  );
}

const SERVER_UNAVAILABLE_MSG =
  'ব্যাকএন্ড সার্ভার এখনো লাইভ নেই (অথবা 404/HTML আসছে)। AI Studio-তে একবার Publish বাটনে ক্লিক করে সার্ভার চালু করুন, তারপর Retry দিন।';

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const text = await res.text();
    if (!text || isHtmlResponse(res, text)) {
      return SERVER_UNAVAILABLE_MSG;
    }
    const data = JSON.parse(text) as { error?: string; message?: string };
    return data.error || data.message || fallback;
  } catch {
    return `${fallback} (HTTP ${res.status})`;
  }
}

async function parseJsonResponse<T>(res: Response, fallback: string): Promise<T> {
  const text = await res.text();
  if (isHtmlResponse(res, text)) {
    throw new Error(SERVER_UNAVAILABLE_MSG);
  }
  if (!res.ok) {
    try {
      const data = JSON.parse(text) as { error?: string; message?: string };
      throw new Error(data.error || data.message || fallback);
    } catch (err) {
      if (err instanceof Error && err.message !== fallback && !(err instanceof SyntaxError)) {
        throw err;
      }
      throw new Error(`${fallback} (HTTP ${res.status})`);
    }
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(SERVER_UNAVAILABLE_MSG);
  }
}

export async function fetchPublicConfig(backendUrl: string): Promise<PublicAppConfig> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/public/config`);
  return parseJsonResponse<PublicAppConfig>(res, 'কনফিগ লোড করা যায়নি');
}

export async function sendProxyChat(params: {
  backendUrl: string;
  providerId: string | null;
  mode: AppMode;
  messages: ChatMessage[];
  maxTokens?: string;
  customInstructions?: string;
  memoryContext?: string;
  signal?: AbortSignal;
}): Promise<{ content: string; model: string; providerId: string; displayName: string }> {
  const {
    backendUrl,
    providerId,
    mode,
    messages,
    maxTokens,
    customInstructions,
    memoryContext,
    signal,
  } = params;
  const base = resolveApiBase(backendUrl);
  const parsedMaxTokens = maxTokens ? Number.parseInt(maxTokens.trim(), 10) : NaN;

  const res = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      providerId,
      mode,
      messages: messages
        .filter((m) => !m.error && m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content })),
      ...(!Number.isNaN(parsedMaxTokens) && parsedMaxTokens > 0
        ? { maxTokens: parsedMaxTokens }
        : {}),
      ...(customInstructions?.trim()
        ? { customInstructions: customInstructions.trim() }
        : {}),
      ...(memoryContext?.trim() ? { memoryContext: memoryContext.trim() } : {}),
    }),
    signal,
  });

  return parseJsonResponse<{
    content: string;
    model: string;
    providerId: string;
    displayName: string;
  }>(res, 'AI রিকোয়েস্ট ব্যর্থ হয়েছে');
}

export async function submitServerPaymentRequest(
  backendUrl: string,
  idToken: string,
  payload: {
    method: PaymentMethod;
    packageId: string;
    trxId: string;
  }
): Promise<TopUpInvoiceRecord> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/payments/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonResponse<{ record: TopUpInvoiceRecord }>(
    res,
    'পেমেন্ট অনুরোধ জমা দেওয়া যায়নি'
  );
  return data.record;
}

export async function fetchAdminConfig(
  backendUrl: string,
  idToken: string
): Promise<AdminConfigResponse> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/admin/config`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  return parseJsonResponse<AdminConfigResponse>(res, 'Failed to load admin config');
}

export async function saveAdminConfig(
  backendUrl: string,
  idToken: string,
  payload: {
    providers: AdminProviderInput[];
    defaultChatProviderId: string | null;
    defaultAgentProviderId: string | null;
    chatFreeLimit: number;
    agentFreeLimit: number;
    defaultMaxTokens?: number | null;
    paymentAccounts?: PaymentAccountsConfig;
  }
): Promise<AdminConfigResponse> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/admin/config`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<AdminConfigResponse>(res, 'Failed to save admin config');
}

export async function fetchAdminPayments(
  backendUrl: string,
  idToken: string
): Promise<AdminPaymentRequest[]> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/admin/payments`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  const data = await parseJsonResponse<{ payments: AdminPaymentRequest[] }>(
    res,
    'Failed to load payment queue'
  );
  return data.payments ?? [];
}

export async function approveServerPayment(
  backendUrl: string,
  idToken: string,
  trxId: string,
  adminNote = ''
): Promise<void> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/admin/payments/${encodeURIComponent(trxId)}/approve`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ adminNote }),
  });
  if (!res.ok && res.status !== 404 && res.status !== 409) {
    throw new Error(await parseError(res, 'Failed to approve payment on server'));
  }
}

export async function rejectServerPayment(
  backendUrl: string,
  idToken: string,
  trxId: string,
  adminNote = ''
): Promise<void> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/admin/payments/${encodeURIComponent(trxId)}/reject`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ adminNote }),
  });
  if (!res.ok && res.status !== 404 && res.status !== 409) {
    throw new Error(await parseError(res, 'Failed to reject payment on server'));
  }
}

export async function testAdminProvider(
  backendUrl: string,
  idToken: string,
  payload: {
    id?: string;
    adapterType: ProviderAdapterType;
    baseUrl: string;
    apiKey?: string;
    modelName: string;
  }
): Promise<{ ok: boolean; latencyMs: number; replyPreview?: string; error?: string }> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/admin/test-provider`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{
    ok: boolean;
    latencyMs: number;
    replyPreview?: string;
    error?: string;
  }>(res, 'Provider test failed');
}
