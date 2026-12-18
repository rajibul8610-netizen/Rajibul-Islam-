import { ApiSettings, ChatMessage, ConnectionTestResult } from '../types/chat';

export interface OpenAIChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function resolveCompletionsEndpoint(rawBaseUrl: string): string {
  const trimmed = rawBaseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Base URL is empty. Please configure it in Settings.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid Base URL. Include http:// or https:// (e.g., https://api.example.com).');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Base URL must start with http:// or https://.');
  }

  const pathname = parsed.pathname.replace(/\/+$/, '');
  if (pathname.endsWith('/chat/completions')) {
    return `${parsed.origin}${pathname}`;
  }
  if (pathname.endsWith('/v1')) {
    return `${parsed.origin}${pathname}/chat/completions`;
  }
  return `${parsed.origin}${pathname}/v1/chat/completions`;
}

export function isSettingsConfigured(settings: ApiSettings): boolean {
  return settings.baseUrl.trim().length > 0 && settings.model.trim().length > 0;
}

function buildHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const trimmedKey = apiKey.trim();
  if (trimmedKey) {
    headers['Authorization'] = `Bearer ${trimmedKey}`;
  }
  return headers;
}

function buildMessagesPayload(
  history: ChatMessage[],
  systemPrompt: string
): OpenAIChatMessage[] {
  const payload: OpenAIChatMessage[] = [];
  const cleanSystem = systemPrompt.trim();
  if (cleanSystem) {
    payload.push({ role: 'system', content: cleanSystem });
  }
  for (const msg of history) {
    if (!msg.error && msg.content.trim().length > 0) {
      payload.push({ role: msg.role, content: msg.content });
    }
  }
  return payload;
}

function extractErrorMessage(rawBody: string, status: number): string {
  try {
    const parsed = JSON.parse(rawBody);
    const msg =
      parsed?.error?.message ||
      parsed?.message ||
      parsed?.detail ||
      (typeof parsed?.error === 'string' ? parsed.error : null);
    if (msg) {
      return `HTTP ${status}: ${msg}`;
    }
  } catch {
    // Non-JSON error body
  }
  const snippet = rawBody.trim().slice(0, 220);
  return snippet ? `HTTP ${status}: ${snippet}` : `Request failed with HTTP ${status}`;
}

function extractTextFromJsonChoice(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const record = data as Record<string, unknown>;
  const choices = record.choices;
  if (!Array.isArray(choices) || choices.length === 0) return '';
  const first = choices[0] as Record<string, unknown>;
  const message = first.message as Record<string, unknown> | undefined;
  if (message && typeof message.content === 'string') {
    return message.content;
  }
  const delta = first.delta as Record<string, unknown> | undefined;
  if (delta && typeof delta.content === 'string') {
    return delta.content;
  }
  if (typeof first.text === 'string') {
    return first.text;
  }
  return '';
}

export async function sendChatCompletion(params: {
  settings: ApiSettings;
  messages: ChatMessage[];
  signal?: AbortSignal;
  onToken: (accumulatedText: string) => void;
}): Promise<string> {
  const { settings, messages, signal, onToken } = params;

  const modelName = settings.model.trim();
  if (!modelName) {
    throw new Error('Model Name is required. Please enter your model in Settings.');
  }

  const endpoint = resolveCompletionsEndpoint(settings.baseUrl);
  const parsedMaxTokens = Number.parseInt(settings.maxTokens.trim(), 10);

  const requestBody: Record<string, unknown> = {
    model: modelName,
    messages: buildMessagesPayload(messages, settings.systemPrompt),
    temperature: settings.temperature,
    stream: settings.stream,
  };

  if (!Number.isNaN(parsedMaxTokens) && parsedMaxTokens > 0) {
    requestBody.max_tokens = parsedMaxTokens;
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: buildHeaders(settings.apiKey),
      body: JSON.stringify(requestBody),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    const detail = err instanceof Error ? err.message : 'Network error';
    throw new Error(
      `Connection failed (${detail}). Verify Base URL, network access, or server CORS headers.`
    );
  }

  if (!response.ok) {
    const rawError = await response.text().catch(() => '');
    throw new Error(extractErrorMessage(rawError, response.status));
  }

  const contentType = response.headers.get('content-type') || '';
  const shouldParseStream =
    settings.stream &&
    response.body &&
    (contentType.includes('text/event-stream') || !contentType.includes('application/json'));

  if (!shouldParseStream || !response.body) {
    const json = await response.json();
    const content = extractTextFromJsonChoice(json);
    if (!content) {
      throw new Error('Server returned an empty response or unexpected JSON format.');
    }
    onToken(content);
    return content;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) continue;

        if (trimmed.startsWith('data:')) {
          const payloadStr = trimmed.slice(5).trim();
          if (payloadStr === '[DONE]') {
            return fullText;
          }
          try {
            const parsed = JSON.parse(payloadStr);
            const deltaContent = extractTextFromJsonChoice(parsed);
            if (deltaContent) {
              fullText += deltaContent;
              onToken(fullText);
            }
          } catch {
            // Skip malformed partial chunk
          }
        } else if (trimmed.startsWith('{')) {
          // Handle non-SSE JSON returned even with stream:true
          try {
            const parsed = JSON.parse(trimmed);
            const text = extractTextFromJsonChoice(parsed);
            if (text) {
              fullText += text;
              onToken(fullText);
            }
          } catch {
            // Ignore partial JSON line
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (!fullText && buffer.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(buffer.trim());
      const text = extractTextFromJsonChoice(parsed);
      if (text) {
        fullText = text;
        onToken(fullText);
      }
    } catch {
      // Ignore trailing parse error
    }
  }

  if (!fullText) {
    throw new Error('Stream completed with empty response content.');
  }

  return fullText;
}

export async function testApiConnection(
  settings: ApiSettings,
  signal?: AbortSignal
): Promise<ConnectionTestResult> {
  const startedAt = performance.now();
  let endpoint = '';

  try {
    endpoint = resolveCompletionsEndpoint(settings.baseUrl);
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - startedAt),
      endpoint: settings.baseUrl.trim() || '(empty)',
      error: err instanceof Error ? err.message : 'Invalid Base URL',
    };
  }

  const modelName = settings.model.trim();
  if (!modelName) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - startedAt),
      endpoint,
      error: 'Model Name is required before testing.',
    };
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: buildHeaders(settings.apiKey),
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 16,
        stream: false,
      }),
      signal,
    });

    const latencyMs = Math.round(performance.now() - startedAt);
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        ok: false,
        status: response.status,
        latencyMs,
        endpoint,
        error: extractErrorMessage(errText, response.status),
      };
    }

    const data = await response.json();
    const reply = extractTextFromJsonChoice(data);
    return {
      ok: true,
      status: response.status,
      latencyMs,
      endpoint,
      replyPreview: reply ? reply.slice(0, 120) : 'Connected (valid JSON response)',
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - startedAt),
      endpoint,
      error: err instanceof Error ? err.message : 'Network connection failed',
    };
  }
}
