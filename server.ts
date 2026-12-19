import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import {
  invokeProviderCompletion,
  sanitizeBrandText,
  validateAndResolveProviderUrl,
} from './server/providers.ts';
import {
  CANONICAL_CREDIT_PACKAGES,
  readAdminStore,
  readPaymentLedger,
  sanitizePublicDisplayLabel,
  toAdminProviders,
  toPublicProviders,
  writeAdminStore,
  writePaymentLedger,
  type PaymentAccountsConfig,
  type PaymentMethod,
  type ProviderAdapterType,
  type ServerAdminStore,
  type ServerPaymentRecord,
  type ServerProviderConfig,
} from './server/store.ts';

dotenv.config();

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const ADMIN_EMAIL = 'rajibul8610@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Fallback below
  }
  return process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0346195566';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch Google public certificates (${res.status}).`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number.parseInt(maxAgeMatch[1], 10) : 3600;
  cachedCerts = certs;
  certsExpiresAt = now + Math.max(300, maxAgeSec) * 1000;
  return certs;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  name: string;
}

async function verifyFirebaseUserIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as typeof header;
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as typeof payload;
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  const cleanEmail = String(payload.email || '').trim().toLowerCase();
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== expectedIssuer ||
    typeof payload.sub !== 'string' ||
    payload.sub.trim().length === 0 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    payload.email_verified !== true ||
    !cleanEmail
  ) {
    return null;
  }

  let certs = await getFirebasePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getFirebasePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureBytes = Buffer.from(sigB64, 'base64url');
  const valid = verifier.verify(cert, signatureBytes);
  if (!valid) return null;

  return {
    uid: payload.sub,
    email: cleanEmail,
    name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : cleanEmail,
  };
}

function extractBearerToken(req: express.Request): string {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

interface AuthenticatedRequest extends express.Request {
  authUser?: VerifiedFirebaseUser;
}

async function requireVerifiedUser(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  try {
    const verified = await verifyFirebaseUserIdToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
      return;
    }
    req.authUser = verified;
    next();
  } catch {
    res.status(401).json({ error: 'Authentication failed.' });
  }
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  try {
    const verified = await verifyFirebaseUserIdToken(token);
    if (!verified || verified.email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    req.authUser = verified;
    next();
  } catch {
    res.status(403).json({ error: 'Access denied.' });
  }
}

function applyNativeCapacitorCors(
  req: express.Request,
  res: express.Response,
  allowAuthHeader: boolean
): boolean {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin.startsWith('capacitor://') || origin === 'https://localhost' || origin === 'http://localhost')
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader(
      'Access-Control-Allow-Headers',
      allowAuthHeader ? 'Content-Type, Authorization' : 'Content-Type'
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return true;
  }
  return false;
}

function normalizeTrxId(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toUpperCase() : '';
}

function isValidTrxIdFormat(trxId: string): boolean {
  return /^[A-Z0-9_-]{6,32}$/.test(trxId);
}

function isValidPaymentMethod(val: unknown): val is PaymentMethod {
  return val === 'bkash' || val === 'nagad' || val === 'rocket';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/public', (req, res, next) => {
    if (applyNativeCapacitorCors(req, res, false)) return;
    next();
  });

  app.use('/api/chat', (req, res, next) => {
    if (applyNativeCapacitorCors(req, res, false)) return;
    next();
  });

  app.use('/api/payments', (req, res, next) => {
    if (applyNativeCapacitorCors(req, res, true)) return;
    next();
  });

  app.use('/api/admin', (req, res, next) => {
    if (applyNativeCapacitorCors(req, res, true)) return;
    next();
  });

  // Public safe config (ZERO API keys or private secrets ever returned)
  app.get('/api/public/config', (_req, res) => {
    const store = readAdminStore();
    const providers = toPublicProviders(store);
    res.json({
      providers,
      defaultChatProviderId: store.defaultChatProviderId,
      defaultAgentProviderId: store.defaultAgentProviderId,
      chatFreeLimit: store.chatFreeLimit,
      agentFreeLimit: store.agentFreeLimit,
      paymentAccounts: store.paymentAccounts,
    });
  });

  // Public AI proxy route (API key stays strictly on server)
  app.post('/api/chat', async (req, res) => {
    const body = req.body as {
      providerId?: string;
      mode?: 'chat' | 'agent';
      messages?: Array<{ role?: string; content?: string }>;
      maxTokens?: number;
      customInstructions?: string;
      memoryContext?: string;
    };

    const mode = body.mode === 'agent' ? 'agent' : 'chat';
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages = rawMessages.filter(
      (m): m is { role: 'user' | 'assistant'; content: string } =>
        (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string'
    );

    if (messages.length === 0) {
      res.status(400).json({ error: 'At least one user message is required.' });
      return;
    }

    const store = readAdminStore();
    const preferredId =
      body.providerId ||
      (mode === 'agent' ? store.defaultAgentProviderId : store.defaultChatProviderId);

    let provider = store.providers.find((p) => p.id === preferredId && p.enabled);
    if (!provider) {
      provider = store.providers.find(
        (p) => p.enabled && (mode === 'agent' ? p.supportsAgent : p.supportsChat)
      );
    }

    if (!provider) {
      res.status(503).json({
        error: 'এই মুহূর্তে AI সেবা প্রস্তুত হচ্ছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
      });
      return;
    }

    if ((mode === 'agent' && !provider.supportsAgent) || (mode === 'chat' && !provider.supportsChat)) {
      res.status(400).json({
        error: `নির্বাচিত মডেল "${provider.displayName}" এই মোডের জন্য অনুমোদিত নয়।`,
      });
      return;
    }

    try {
      const result = await invokeProviderCompletion({
        provider,
        mode,
        messages,
        maxTokens:
          typeof body.maxTokens === 'number' && body.maxTokens > 0
            ? body.maxTokens
            : store.defaultMaxTokens ?? undefined,
        customInstructions:
          typeof body.customInstructions === 'string' ? body.customInstructions : undefined,
        memoryContext:
          typeof body.memoryContext === 'string' ? body.memoryContext : undefined,
        stream: false,
      });

      const safeLabel = sanitizePublicDisplayLabel(provider.displayName);
      res.json({
        content: result.text,
        model: safeLabel,
        providerId: provider.id,
        displayName: safeLabel,
      });
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : 'Provider request failed.';
      res.status(502).json({ error: sanitizeBrandText(rawMessage) });
    }
  });

  // Submit TrxID for Pending Verification (NEVER auto-credits wallet balance)
  app.post('/api/payments/submit', requireVerifiedUser, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const body = req.body as {
      method?: unknown;
      packageId?: unknown;
      trxId?: unknown;
    };

    if (!isValidPaymentMethod(body.method)) {
      res.status(400).json({ error: 'সঠিক পেমেন্ট মেথড (bKash, Nagad বা Rocket) নির্বাচন করুন।' });
      return;
    }

    const pkg = CANONICAL_CREDIT_PACKAGES.find((p) => p.id === body.packageId);
    if (!pkg) {
      res.status(400).json({ error: 'অবৈধ ক্রেডিট প্যাকেজ নির্বাচন করা হয়েছে।' });
      return;
    }

    const cleanTrx = normalizeTrxId(body.trxId);
    if (!isValidTrxIdFormat(cleanTrx)) {
      res.status(400).json({
        error: 'সঠিক Transaction ID (কমপক্ষে ৬ অক্ষর, শুধু ইংরেজি অক্ষর ও সংখ্যা) লিখুন।',
      });
      return;
    }

    const ledger = readPaymentLedger();
    const duplicate = ledger.find((entry) => entry.trxId === cleanTrx);
    if (duplicate) {
      res.status(409).json({
        error: 'এই Transaction ID (TrxID) ইতিমধ্যেই জমা দেওয়া হয়েছে। ডুপ্লিকেট TrxID গ্রহণযোগ্য নয়।',
      });
      return;
    }

    const now = Date.now();
    const record: ServerPaymentRecord = {
      id: cleanTrx,
      trxId: cleanTrx,
      uid: user.uid,
      userEmail: user.email,
      userName: user.name,
      method: body.method,
      packageId: pkg.id,
      packageLabel: pkg.label,
      amountBdt: pkg.amountBdt,
      creditsAdded: pkg.credits,
      status: 'pending',
      adminNote: '',
      createdAt: now,
      updatedAt: now,
    };

    writePaymentLedger([record, ...ledger]);
    res.status(201).json({ record });
  });

  app.get('/api/payments/mine', requireVerifiedUser, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const ledger = readPaymentLedger();
    const mine = ledger
      .filter((r) => r.uid === user.uid)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30);
    res.json({ payments: mine });
  });

  // Strict Google Identity verification for Admin endpoints (only rajibul8610@gmail.com)
  app.get('/api/admin/auth-status', requireAdmin, (_req, res) => {
    res.json({ authenticated: true, adminEmail: ADMIN_EMAIL });
  });

  // Admin config read (masked API keys only)
  app.get('/api/admin/config', requireAdmin, (_req, res) => {
    const store = readAdminStore();
    res.json({
      providers: toAdminProviders(store),
      defaultChatProviderId: store.defaultChatProviderId,
      defaultAgentProviderId: store.defaultAgentProviderId,
      chatFreeLimit: store.chatFreeLimit,
      agentFreeLimit: store.agentFreeLimit,
      defaultMaxTokens: store.defaultMaxTokens,
      paymentAccounts: store.paymentAccounts,
    });
  });

  // Admin save/update providers, limits, & payment merchant numbers
  app.put('/api/admin/config', requireAdmin, (req, res) => {
    const body = req.body as {
      providers?: Array<{
        id?: string;
        displayName?: string;
        adapterType?: ProviderAdapterType;
        baseUrl?: string;
        apiKey?: string;
        modelName?: string;
        supportsChat?: boolean;
        supportsAgent?: boolean;
        enabled?: boolean;
      }>;
      defaultChatProviderId?: string | null;
      defaultAgentProviderId?: string | null;
      chatFreeLimit?: number;
      agentFreeLimit?: number;
      defaultMaxTokens?: number | null;
      paymentAccounts?: Partial<PaymentAccountsConfig>;
    };

    const existingStore = readAdminStore();
    const existingById = new Map(existingStore.providers.map((p) => [p.id, p]));

    const incomingProviders = Array.isArray(body.providers) ? body.providers : [];
    const nextProviders: ServerProviderConfig[] = [];

    for (const item of incomingProviders) {
      const id =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim()
          : `prov_${crypto.randomBytes(4).toString('hex')}`;
      const prev = existingById.get(id);

      const displayName = typeof item.displayName === 'string' ? item.displayName.trim() : '';
      const modelName = typeof item.modelName === 'string' ? item.modelName.trim() : '';
      const baseUrl = typeof item.baseUrl === 'string' ? item.baseUrl.trim() : '';
      const adapterType: ProviderAdapterType =
        item.adapterType === 'anthropic-messages' || item.adapterType === 'gemini-generate'
          ? item.adapterType
          : 'openai-compatible';

      if (!displayName || !modelName || !baseUrl) {
        res.status(400).json({
          error: 'Each provider requires Display Name, Base URL, and Model Name.',
        });
        return;
      }

      try {
        validateAndResolveProviderUrl(baseUrl, adapterType, modelName);
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Invalid provider Base URL.',
        });
        return;
      }

      const submittedKey = typeof item.apiKey === 'string' ? item.apiKey.trim() : '';
      const apiKey = submittedKey.length > 0 ? submittedKey : (prev?.apiKey ?? '');

      nextProviders.push({
        id,
        displayName,
        adapterType,
        baseUrl,
        apiKey,
        modelName,
        supportsChat: item.supportsChat !== false,
        supportsAgent: item.supportsAgent !== false,
        enabled: item.enabled !== false,
        updatedAt: Date.now(),
      });
    }

    const chatFreeLimit =
      typeof body.chatFreeLimit === 'number' &&
      Number.isFinite(body.chatFreeLimit) &&
      body.chatFreeLimit >= 0
        ? Math.floor(body.chatFreeLimit)
        : existingStore.chatFreeLimit;

    const agentFreeLimit =
      typeof body.agentFreeLimit === 'number' &&
      Number.isFinite(body.agentFreeLimit) &&
      body.agentFreeLimit >= 0
        ? Math.floor(body.agentFreeLimit)
        : existingStore.agentFreeLimit;

    const defaultMaxTokens =
      body.defaultMaxTokens === null
        ? null
        : typeof body.defaultMaxTokens === 'number' &&
          Number.isFinite(body.defaultMaxTokens) &&
          body.defaultMaxTokens > 0
        ? Math.floor(body.defaultMaxTokens)
        : existingStore.defaultMaxTokens;

    const paymentAccounts: PaymentAccountsConfig = {
      bkashNumber:
        typeof body.paymentAccounts?.bkashNumber === 'string' &&
        body.paymentAccounts.bkashNumber.trim()
          ? body.paymentAccounts.bkashNumber.trim().slice(0, 32)
          : existingStore.paymentAccounts.bkashNumber,
      nagadNumber:
        typeof body.paymentAccounts?.nagadNumber === 'string' &&
        body.paymentAccounts.nagadNumber.trim()
          ? body.paymentAccounts.nagadNumber.trim().slice(0, 32)
          : existingStore.paymentAccounts.nagadNumber,
      rocketNumber:
        typeof body.paymentAccounts?.rocketNumber === 'string' &&
        body.paymentAccounts.rocketNumber.trim()
          ? body.paymentAccounts.rocketNumber.trim().slice(0, 32)
          : existingStore.paymentAccounts.rocketNumber,
    };

    const nextStore: ServerAdminStore = {
      ...existingStore,
      providers: nextProviders,
      defaultChatProviderId:
        typeof body.defaultChatProviderId === 'string' &&
        nextProviders.some((p) => p.id === body.defaultChatProviderId)
          ? body.defaultChatProviderId
          : nextProviders.find((p) => p.enabled && p.supportsChat)?.id ?? null,
      defaultAgentProviderId:
        typeof body.defaultAgentProviderId === 'string' &&
        nextProviders.some((p) => p.id === body.defaultAgentProviderId)
          ? body.defaultAgentProviderId
          : nextProviders.find((p) => p.enabled && p.supportsAgent)?.id ?? null,
      chatFreeLimit,
      agentFreeLimit,
      defaultMaxTokens,
      paymentAccounts,
    };

    writeAdminStore(nextStore);
    res.json({
      providers: toAdminProviders(nextStore),
      defaultChatProviderId: nextStore.defaultChatProviderId,
      defaultAgentProviderId: nextStore.defaultAgentProviderId,
      chatFreeLimit: nextStore.chatFreeLimit,
      agentFreeLimit: nextStore.agentFreeLimit,
      defaultMaxTokens: nextStore.defaultMaxTokens,
      paymentAccounts: nextStore.paymentAccounts,
    });
  });

  // Admin: list pending & processed TrxID requests
  app.get('/api/admin/payments', requireAdmin, (_req, res) => {
    const ledger = readPaymentLedger().sort((a, b) => b.createdAt - a.createdAt);
    res.json({ payments: ledger });
  });

  app.post('/api/admin/payments/:trxId/approve', requireAdmin, (req, res) => {
    const cleanTrx = normalizeTrxId(req.params.trxId);
    const body = req.body as { adminNote?: string };
    const ledger = readPaymentLedger();
    const index = ledger.findIndex((r) => r.trxId === cleanTrx);

    if (index === -1) {
      res.status(404).json({ error: 'Payment request not found.' });
      return;
    }

    const current = ledger[index];
    if (current.status !== 'pending') {
      res.status(409).json({ error: `Payment already marked as ${current.status}.` });
      return;
    }

    const updated: ServerPaymentRecord = {
      ...current,
      status: 'approved',
      adminNote: typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 240) : '',
      updatedAt: Date.now(),
    };
    ledger[index] = updated;
    writePaymentLedger(ledger);
    res.json({ record: updated });
  });

  app.post('/api/admin/payments/:trxId/reject', requireAdmin, (req, res) => {
    const cleanTrx = normalizeTrxId(req.params.trxId);
    const body = req.body as { adminNote?: string };
    const ledger = readPaymentLedger();
    const index = ledger.findIndex((r) => r.trxId === cleanTrx);

    if (index === -1) {
      res.status(404).json({ error: 'Payment request not found.' });
      return;
    }

    const current = ledger[index];
    if (current.status !== 'pending') {
      res.status(409).json({ error: `Payment already marked as ${current.status}.` });
      return;
    }

    const updated: ServerPaymentRecord = {
      ...current,
      status: 'rejected',
      adminNote:
        typeof body.adminNote === 'string' && body.adminNote.trim()
          ? body.adminNote.trim().slice(0, 240)
          : 'Transaction ID verified as invalid or unmatched.',
      updatedAt: Date.now(),
    };
    ledger[index] = updated;
    writePaymentLedger(ledger);
    res.json({ record: updated });
  });

  // Admin test provider from server
  app.post('/api/admin/test-provider', requireAdmin, async (req, res) => {
    const body = req.body as {
      id?: string;
      adapterType?: ProviderAdapterType;
      baseUrl?: string;
      apiKey?: string;
      modelName?: string;
    };

    const store = readAdminStore();
    const existing = body.id ? store.providers.find((p) => p.id === body.id) : undefined;
    const adapterType: ProviderAdapterType =
      body.adapterType === 'anthropic-messages' || body.adapterType === 'gemini-generate'
        ? body.adapterType
        : existing?.adapterType ?? 'openai-compatible';

    const provider: ServerProviderConfig = {
      id: body.id || 'test',
      displayName: 'Test',
      adapterType,
      baseUrl: typeof body.baseUrl === 'string' ? body.baseUrl.trim() : (existing?.baseUrl ?? ''),
      apiKey:
        typeof body.apiKey === 'string' && body.apiKey.trim().length > 0
          ? body.apiKey.trim()
          : (existing?.apiKey ?? ''),
      modelName:
        typeof body.modelName === 'string' ? body.modelName.trim() : (existing?.modelName ?? ''),
      supportsChat: true,
      supportsAgent: false,
      enabled: true,
      updatedAt: Date.now(),
    };

    const startedAt = performance.now();
    try {
      const result = await invokeProviderCompletion({
        provider,
        mode: 'chat',
        messages: [{ role: 'user', content: 'Say OK in Bengali.' }],
        maxTokens: 16,
        stream: false,
      });
      res.json({
        ok: true,
        latencyMs: Math.round(performance.now() - startedAt),
        replyPreview: result.text.slice(0, 120),
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        latencyMs: Math.round(performance.now() - startedAt),
        error: err instanceof Error ? err.message : 'Test failed.',
      });
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
