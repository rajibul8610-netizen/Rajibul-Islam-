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

function resolveApiBase(backendUrl: string): string {
  const trimmed = backendUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    const envUrl = (import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/+$/, '');
    return envUrl;
  }
  return trimmed;
}

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const text = await res.text();
    if (!text || text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
      return 'সার্ভার URL সঠিক নয় অথবা ব্যাকএণ্ড সার্ভার অফলাইন আছে। Admin Panel থেকে সঠিক Backend Server URL সেট করুন।';
    }
    const data = JSON.parse(text) as { error?: string; message?: string };
    return data.error || data.message || fallback;
  } catch {
    return `${fallback} (HTTP ${res.status})`;
  }
}

export async function fetchPublicConfig(backendUrl: string): Promise<PublicAppConfig> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/public/config`);
  if (!res.ok) {
    throw new Error(await parseError(res, 'কনফিগ লোড করা যায়নি'));
  }
  return (await res.json()) as PublicAppConfig;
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

  if (!res.ok) {
    throw new Error(await parseError(res, 'AI রিকোয়েস্ট ব্যর্থ হয়েছে'));
  }

  return (await res.json()) as {
    content: string;
    model: string;
    providerId: string;
    displayName: string;
  };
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
  if (!res.ok) {
    throw new Error(await parseError(res, 'পেমেন্ট অনুরোধ জমা দেওয়া যায়নি'));
  }
  const data = (await res.json()) as { record: TopUpInvoiceRecord };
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
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to load admin config'));
  }
  return (await res.json()) as AdminConfigResponse;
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
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to save admin config'));
  }
  return (await res.json()) as AdminConfigResponse;
}

export async function fetchAdminPayments(
  backendUrl: string,
  idToken: string
): Promise<AdminPaymentRequest[]> {
  const base = resolveApiBase(backendUrl);
  const res = await fetch(`${base}/api/admin/payments`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    throw new Error(await parseError(res, 'Failed to load payment queue'));
  }
  const data = (await res.json()) as { payments: AdminPaymentRequest[] };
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
  return (await res.json()) as {
    ok: boolean;
    latencyMs: number;
    replyPreview?: string;
    error?: string;
  };
}
