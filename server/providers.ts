import net from 'node:net';
import type { ProviderAdapterType, ServerProviderConfig } from './store.ts';

export interface AdapterChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AdapterRequestParams {
  provider: ServerProviderConfig;
  mode: 'chat' | 'agent';
  messages: AdapterChatMessage[];
  maxTokens?: number;
  stream: boolean;
  signal?: AbortSignal;
}

const CHAT_SYSTEM_PROMPT = `You are a precise, honest, and helpful AI assistant.
Rules:
1. Answer the user's exact question directly, accurately, and concisely without drifting off-topic.
2. Reply in the same language the user uses (if the user writes in Bengali, respond in clear, natural Bengali; if English, respond in clear English).
3. Never fabricate facts, statistics, URLs, or pretend to execute actions on the user's phone. If you do not know or are uncertain, clearly state that you are not sure instead of guessing.`;

const AGENT_SYSTEM_PROMPT = `You are a strict Android Accessibility Action Planner.
Convert the user's instruction into ONLY a single valid JSON object. Do NOT wrap in markdown or add any prose outside JSON.

REQUIRED JSON SCHEMA:
{
  "status": "ok" | "blocked" | "needs_confirmation",
  "reason": "সংক্ষিপ্ত বাংলা ব্যাখ্যা",
  "steps": [
    {
      "app": "WhatsApp" | "Facebook" | "Messenger" | "TikTok",
      "action": "open_app" | "open_chat" | "search" | "click" | "type_text" | "send_message" | "create_post" | "scroll",
      "target": "কন্ট্যাক্ট বা UI এলিমেন্টের নাম",
      "text": "ঐচ্ছিক মেসেজ বা সার্চ টেক্সট"
    }
  ]
}

PLANNING GUIDELINES:
- Always include an initial "open_app" step before interacting inside an app unless the user only wants to scroll the current screen.
- Example for sending a message on WhatsApp: [{"app":"WhatsApp","action":"open_app","target":"WhatsApp"},{"app":"WhatsApp","action":"open_chat","target":"Contact Name"},{"app":"WhatsApp","action":"send_message","target":"Send","text":"Message text"}].
- If the user asks to open or scroll or search only, set "status": "ok".
- For sending messages (send_message), public posts (create_post), or sensitive clicks, set "status": "needs_confirmation".

STRICT SECURITY RULES:
1. ALLOWED APPS ONLY: Facebook, Messenger, TikTok, WhatsApp.
2. FORBIDDEN APPS & ACTIONS: Never allow payments, banking, bKash, Nagad, Rocket, Upay, cards, wallets, loans, money transfer, passwords, OTP, 2FA codes, security settings, app permissions, uninstalling apps, or deleting accounts.
3. If the user requests ANY forbidden app or action, return:
   {"status":"blocked","reason":"নিরাপত্তা নীতিমালা অনুযায়ী আর্থিক, পাসওয়ার্ড, OTP বা সিস্টেম সেটিংস কাজ সম্পূর্ণ নিষিদ্ধ।","steps":[]}`;

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  } else if (ipVersion === 6) {
    if (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

export function validateAndResolveProviderUrl(
  rawBaseUrl: string,
  adapterType: ProviderAdapterType,
  modelName: string
): string {
  const trimmed = rawBaseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Base URL is required.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid Base URL. Must start with https:// or http://.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// endpoints are supported.');
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error('Loopback, private network, and metadata addresses are blocked for security.');
  }

  const pathname = parsed.pathname.replace(/\/+$/, '');

  if (adapterType === 'anthropic-messages') {
    if (pathname.endsWith('/messages')) return `${parsed.origin}${pathname}`;
    if (pathname.endsWith('/v1')) return `${parsed.origin}${pathname}/messages`;
    return `${parsed.origin}${pathname}/v1/messages`;
  }

  if (adapterType === 'gemini-generate') {
    const cleanModel = encodeURIComponent(modelName.trim());
    if (pathname.includes(':generateContent')) return `${parsed.origin}${pathname}`;
    if (pathname.endsWith('/v1beta') || pathname.endsWith('/v1')) {
      return `${parsed.origin}${pathname}/models/${cleanModel}:generateContent`;
    }
    return `${parsed.origin}${pathname}/v1beta/models/${cleanModel}:generateContent`;
  }

  // Default: OpenAI-compatible (/v1/chat/completions)
  if (pathname.endsWith('/chat/completions')) {
    return `${parsed.origin}${pathname}`;
  }
  if (pathname.endsWith('/v1')) {
    return `${parsed.origin}${pathname}/chat/completions`;
  }
  return `${parsed.origin}${pathname}/v1/chat/completions`;
}

export function buildServerMessages(
  mode: 'chat' | 'agent',
  incoming: AdapterChatMessage[]
): AdapterChatMessage[] {
  const systemContent = mode === 'agent' ? AGENT_SYSTEM_PROMPT : CHAT_SYSTEM_PROMPT;
  const filtered = incoming
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content }));

  const sliced = mode === 'agent' ? filtered.slice(-6) : filtered.slice(-30);
  return [{ role: 'system', content: systemContent }, ...sliced];
}

export async function invokeProviderCompletion(params: AdapterRequestParams): Promise<{
  text: string;
  model: string;
}> {
  const { provider, mode, messages, maxTokens, signal } = params;
  const endpoint = validateAndResolveProviderUrl(
    provider.baseUrl,
    provider.adapterType,
    provider.modelName
  );
  const fullMessages = buildServerMessages(mode, messages);
  const temperature = mode === 'chat' ? 0.15 : 0.1;

  if (provider.adapterType === 'anthropic-messages') {
    const systemMsg = fullMessages.find((m) => m.role === 'system')?.content ?? '';
    const userAssistant = fullMessages.filter((m) => m.role !== 'system');
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': provider.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: provider.modelName,
        system: systemMsg,
        messages: userAssistant,
        temperature,
        max_tokens: maxTokens && maxTokens > 0 ? maxTokens : 1024,
      }),
      signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Provider HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const json = (await res.json()) as { content?: Array<{ text?: string }> };
    const text = json.content?.[0]?.text ?? '';
    if (!text) throw new Error('Provider returned empty Anthropic content.');
    return { text, model: provider.modelName };
  }

  if (provider.adapterType === 'gemini-generate') {
    const systemMsg = fullMessages.find((m) => m.role === 'system')?.content ?? '';
    const contents = fullMessages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': provider.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemMsg }] },
        contents,
        generationConfig: {
          temperature,
          ...(mode === 'agent' ? { responseMimeType: 'application/json' } : {}),
          ...(maxTokens && maxTokens > 0 ? { maxOutputTokens: maxTokens } : {}),
        },
      }),
      signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Provider HTTP ${res.status}: ${errBody.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!text) throw new Error('Provider returned empty Gemini response.');
    return { text, model: provider.modelName };
  }

  // OpenAI-compatible (/v1/chat/completions)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (provider.apiKey.trim()) {
    headers['Authorization'] = `Bearer ${provider.apiKey.trim()}`;
  }

  const body: Record<string, unknown> = {
    model: provider.modelName,
    messages: fullMessages,
    temperature,
    stream: false,
  };
  if (mode === 'agent') {
    body.response_format = { type: 'json_object' };
  }
  if (maxTokens && maxTokens > 0) {
    body.max_tokens = maxTokens;
  }

  let res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok && mode === 'agent' && res.status === 400) {
    const fallbackBody = { ...body };
    delete fallbackBody.response_format;
    res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(fallbackBody),
      signal,
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let msg = errText.slice(0, 220);
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string }; message?: string };
      msg = parsed?.error?.message || parsed?.message || msg;
    } catch {
      // Non-JSON error body
    }
    throw new Error(`Provider HTTP ${res.status}: ${msg}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string }; text?: string }>;
  };
  const text = json.choices?.[0]?.message?.content ?? json.choices?.[0]?.text ?? '';
  if (!text) {
    throw new Error('Provider returned an empty response.');
  }
  return { text, model: provider.modelName };
}
