import {
  AgentActionPlan,
  AgentActionStep,
  SecurityValidationResult,
} from '../types/chat';

export const CHAT_MODE_SYSTEM_PROMPT = `তুমি একজন নির্ভরযোগ্য বাংলা এআই অ্যাসিস্ট্যান্ট।
নিয়মাবলি:
১. ব্যবহারকারীর প্রশ্নের উত্তর পরিষ্কার, সহজ ও নির্ভুল বাংলায় দাও (প্রয়োজনে প্রয়োজনীয় ইংরেজি পরিভাষা রাখতে পারো)।
২. হ্যালুসিনেশন বা বানানো তথ্য একেবারেই দেবে না। কোনো তথ্য জানা না থাকলে বা নিশ্চিত না হলে স্পষ্টভাবে বলো: "এই বিষয়ে আমি নিশ্চিত নই।"
৩. এই মোডে ফোনের কোনো বাটন ক্লিক করা, অ্যাপ খোলা বা ডিভাইস কন্ট্রোল করার কোনো ক্ষমতা নেই—সে বিষয়ে মিথ্যা আশ্বাস দেবে না।`;

export const AGENT_MODE_SYSTEM_PROMPT = `You are a strict Android Accessibility Action Planner.
Convert the user's instruction into ONLY a single valid JSON object. Do NOT wrap in markdown or add extra prose.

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

STRICT SECURITY RULES:
1. ALLOWED APPS ONLY: Facebook, Messenger, TikTok, WhatsApp.
2. FORBIDDEN APPS & ACTIONS: Never allow payments, banking, bKash, Nagad, Rocket, Upay, cards, wallets, loans, money transfer, passwords, OTP, 2FA codes, security settings, app permissions, uninstalling apps, or deleting accounts.
3. If the user requests ANY forbidden app or action, return:
   {"status":"blocked","reason":"নিরাপত্তা নীতিমালা অনুযায়ী আর্থিক, পাসওয়ার্ড, OTP বা সিস্টেম সেটিংস কাজ সম্পূর্ণ নিষিদ্ধ।","steps":[]}
4. For sending messages (send_message), public posts (create_post), or sensitive clicks, set "status": "needs_confirmation".`;

const ALLOWED_APPS_MAP: Record<string, 'Facebook' | 'Messenger' | 'TikTok' | 'WhatsApp'> = {
  facebook: 'Facebook',
  fb: 'Facebook',
  'com.facebook.katana': 'Facebook',
  messenger: 'Messenger',
  'com.facebook.orca': 'Messenger',
  tiktok: 'TikTok',
  'com.zhiliaoapp.musically': 'TikTok',
  'com.ss.android.ugc.trill': 'TikTok',
  whatsapp: 'WhatsApp',
  'com.whatsapp': 'WhatsApp',
};

const ALLOWED_ACTIONS = new Set([
  'open_app',
  'open_chat',
  'search',
  'click',
  'type_text',
  'send_message',
  'create_post',
  'scroll',
]);

const CONFIRMATION_REQUIRED_ACTIONS = new Set([
  'send_message',
  'create_post',
  'click',
]);

// Hard-coded security blocklist — never modifiable at runtime
const HARDCODED_BLOCKED_KEYWORDS: readonly string[] = [
  'bkash',
  'বিকাশ',
  'nagad',
  'নগদ',
  'rocket',
  'রকেট',
  'upay',
  'উপায়',
  'bank',
  'ব্যাংক',
  'banking',
  'payment',
  'পেমেন্ট',
  'pay ',
  'send money',
  'cash out',
  'cashout',
  'recharge',
  'card',
  'কার্ড',
  'credit card',
  'debit card',
  'cvv',
  'wallet',
  'ওয়ালেট',
  'loan',
  'লোন',
  'transaction',
  'transfer money',
  'password',
  'পাসওয়ার্ড',
  'passcode',
  'pin ',
  'otp',
  'ওটিপি',
  '2fa',
  'two-factor',
  'verification code',
  'security',
  'সিকিউরিটি',
  'permission',
  'পারমিশন',
  'accessibility',
  'delete account',
  'ডিলিট অ্যাকাউন্ট',
  'remove account',
  'deactivate account',
  'factory reset',
  'uninstall',
  'settings',
  'সেটিংস',
  'play store',
  'chrome',
  'gmail',
  'phonepe',
  'gpay',
  'paypal',
  'stripe',
];

export function containsBlockedKeyword(text: string): string | null {
  const normalized = ` ${text.toLowerCase()} `;
  for (const keyword of HARDCODED_BLOCKED_KEYWORDS) {
    if (normalized.includes(keyword.toLowerCase())) {
      return keyword.trim();
    }
  }
  return null;
}

export function parseAgentJsonResponse(rawText: string): AgentActionPlan {
  const withoutThinking = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fencedMatch = withoutThinking.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : withoutThinking;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('মডেল থেকে সঠিক JSON ফরম্যাট পাওয়া যায়নি।');
  }

  const jsonSlice = candidate.slice(firstBrace, lastBrace + 1);
  const parsed = JSON.parse(jsonSlice) as Partial<AgentActionPlan>;

  const status =
    parsed.status === 'ok' ||
    parsed.status === 'blocked' ||
    parsed.status === 'needs_confirmation'
      ? parsed.status
      : 'needs_confirmation';

  const reason =
    typeof parsed.reason === 'string' && parsed.reason.trim().length > 0
      ? parsed.reason.trim()
      : 'অ্যাকশন প্ল্যান প্রস্তুত করা হয়েছে।';

  const steps: AgentActionStep[] = Array.isArray(parsed.steps)
    ? parsed.steps.map((s) => ({
        app: typeof s?.app === 'string' ? s.app.trim() : '',
        action: typeof s?.action === 'string' ? s.action.trim().toLowerCase() : '',
        target: typeof s?.target === 'string' ? s.target.trim() : '',
        ...(typeof s?.text === 'string' && s.text.trim().length > 0
          ? { text: s.text.trim() }
          : {}),
      }))
    : [];

  return { status, reason, steps };
}

export function validateAgentPlanSecurity(
  userPrompt: string,
  plan: AgentActionPlan
): SecurityValidationResult {
  // 1. Check original user prompt against hard-coded blocklist
  const promptHit = containsBlockedKeyword(userPrompt);
  if (promptHit) {
    const blockedPlan: AgentActionPlan = {
      status: 'blocked',
      reason: `নিরাপত্তা ব্লকলিস্ট ("${promptHit}") অনুযায়ী এই অনুরোধটি বাতিল করা হয়েছে।`,
      steps: [],
    };
    return {
      allowed: false,
      requiresConfirmation: false,
      blockedReason: blockedPlan.reason,
      sanitizedPlan: blockedPlan,
    };
  }

  // 2. Respect AI's own blocked verdict
  if (plan.status === 'blocked') {
    return {
      allowed: false,
      requiresConfirmation: false,
      blockedReason: plan.reason,
      sanitizedPlan: { ...plan, steps: [] },
    };
  }

  // 3. Validate every single step against strict allowlist + hard-coded blocklist
  if (!Array.isArray(plan.steps) || plan.steps.length === 0) {
    const blockedPlan: AgentActionPlan = {
      status: 'blocked',
      reason: 'কোনো অনুমোদিত অ্যাকশন স্টেপ পাওয়া যায়নি।',
      steps: [],
    };
    return {
      allowed: false,
      requiresConfirmation: false,
      blockedReason: blockedPlan.reason,
      sanitizedPlan: blockedPlan,
    };
  }

  const sanitizedSteps: AgentActionStep[] = [];
  let requiresConfirmation = plan.status === 'needs_confirmation';

  for (const step of plan.steps) {
    const canonicalApp = ALLOWED_APPS_MAP[step.app.toLowerCase()];
    if (!canonicalApp) {
      const reason = `অননুমোদিত অ্যাপ "${step.app || 'অজানা'}"। শুধুমাত্র Facebook, Messenger, TikTok ও WhatsApp অনুমোদিত।`;
      return {
        allowed: false,
        requiresConfirmation: false,
        blockedReason: reason,
        sanitizedPlan: { status: 'blocked', reason, steps: [] },
      };
    }

    if (!ALLOWED_ACTIONS.has(step.action)) {
      const reason = `অননুমোদিত অ্যাকশন "${step.action || 'অজানা'}" ব্লক করা হয়েছে।`;
      return {
        allowed: false,
        requiresConfirmation: false,
        blockedReason: reason,
        sanitizedPlan: { status: 'blocked', reason, steps: [] },
      };
    }

    const combinedStepText = `${step.app} ${step.action} ${step.target} ${step.text ?? ''}`;
    const stepKeywordHit = containsBlockedKeyword(combinedStepText);
    if (stepKeywordHit) {
      const reason = `নিরাপত্তা ব্লকলিস্ট ("${stepKeywordHit}") শনাক্ত হওয়ায় কাজটি বাতিল করা হয়েছে।`;
      return {
        allowed: false,
        requiresConfirmation: false,
        blockedReason: reason,
        sanitizedPlan: { status: 'blocked', reason, steps: [] },
      };
    }

    if (CONFIRMATION_REQUIRED_ACTIONS.has(step.action)) {
      requiresConfirmation = true;
    }

    sanitizedSteps.push({
      app: canonicalApp,
      action: step.action,
      target: step.target,
      ...(step.text ? { text: step.text } : {}),
    });
  }

  return {
    allowed: true,
    requiresConfirmation,
    sanitizedPlan: {
      status: requiresConfirmation ? 'needs_confirmation' : 'ok',
      reason: plan.reason,
      steps: sanitizedSteps,
    },
  };
}
