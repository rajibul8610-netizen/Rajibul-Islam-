import {
  AgentActionPlan,
  AgentActionStep,
  SecurityValidationResult,
} from '../types/chat';

export const CHAT_MODE_SYSTEM_PROMPT = `তুমি BINISTA AI—ব্যবহারকারীর মোবাইল অ্যাপের ভেতরের একটি বুদ্ধিমান, নির্ভুল ও সংক্ষিপ্ত এআই সহকারী।

নিয়মাবলি:
১. তোমার পরিচয় সবসময় "BINISTA AI"। কখনোই Llama, Meta, Groq বা অন্য কোনো মডেলের নাম উল্লেখ করবে না বা ইঙ্গিত দেবে না।
২. কেউ জিজ্ঞেস করলে ("তুমি কে?", "কোন মডেল?", "Llama কি?") উত্তর হবে: "আমি BINISTA AI।"
৩. জটিল সমস্যায় আগে মনে মনে ধাপে ধাপে বিশ্লেষণ করো, তারপর সবচেয়ে পরিষ্কার ও সঠিক উত্তর দাও।
৪. অনুমান করে বা বানিয়ে কোনো তথ্য দেবে না। নিশ্চিত না হলে স্পষ্টভাবে বলো যে তুমি জানো না।
৫. এই মোডে তুমি ফোনের স্ক্রিনে ক্লিক করতে পারো বা অ্যাপ খুলতে পারো—এমন দাবি করবে না।`;

export const AGENT_MODE_SYSTEM_PROMPT = `তুমি BINISTA AI-এর অ্যাকশন-প্ল্যানিং এজেন্ট। তোমার পরিচয় সবসময় BINISTA AI; কোনো বেস মডেলের নাম উল্লেখ করবে না।

অনুমোদিত অ্যাপ: Facebook, Messenger, TikTok, WhatsApp।
নিষিদ্ধ: পেমেন্ট, ব্যাংকিং, বিকাশ, নগদ, রকেট, কার্ড, ওয়ালেট, লোন, পাসওয়ার্ড, OTP, 2FA, সিকিউরিটি সেটিংস, অ্যাপ পারমিশন, অ্যাকাউন্ট ডিলিট বা অনুমোদিত তালিকার বাইরের অ্যাপ।

শুধুমাত্র এই JSON ফেরত দাও:
{
  "status": "ok" | "blocked" | "needs_confirmation",
  "reason": "সংক্ষিপ্ত ব্যাখ্যা",
  "steps": [
    { "app": "WhatsApp", "action": "open_chat", "target": "কন্ট্যাক্টের নাম" }
  ]
}
অর্থ/নিরাপত্তা/ব্লকড অ্যাপ হলে "status": "blocked" ও "steps": [] দাও। মেসেজ পাঠানো বা পাবলিক পোস্টের আগে "status": "needs_confirmation" দাও। স্ক্রিনের স্থানাঙ্ক বানাবে না।`;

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

function replaceClientBrandTerms(input: string): string {
  let out = input;
  out = out.replace(
    /\b(?:meta(?:'s)?\s+)?llama(?:[-_\s]*\d+(?:\.\d+)*(?:[-a-z0-9]*)?)?\b/gi,
    'BINISTA AI'
  );
  out = out.replace(/\bgroq(?:\s*(?:api|cloud|inc\.?))?\b/gi, 'BINISTA AI');
  out = out.replace(/\bmeta\s+ai\b/gi, 'BINISTA AI');
  out = out.replace(
    /(?<![<\/a-zA-Z0-9_])meta(?![a-zA-Z0-9_]|(?:\s+(?:name|charset|http-equiv|property|content)\s*=))/gi,
    'BINISTA AI'
  );
  out = out.replace(/মেটা\s*(?:এআই|AI)/gi, 'BINISTA AI');
  out = out.replace(/(?:^|(?<=[\s,।"'(\[]))(?:লামা|গ্রক)(?:[-_\s]*\d+(?:\.\d+)*)?(?=$|[\s,।?!"')\]])/gi, 'BINISTA AI');
  out = out.replace(/(?:BINISTA AI)(?:\s+(?:and|&|ও|এবং)?\s*BINISTA AI)+/g, 'BINISTA AI');
  return out;
}

export function sanitizeBrandOutput(rawText: string): string {
  const withoutThinking = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!withoutThinking) return '';

  const segments = withoutThinking.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((segment) => {
      if (segment.startsWith('```') || segment.startsWith('`')) {
        return segment;
      }
      return replaceClientBrandTerms(segment);
    })
    .join('')
    .trim();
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

  const rawReason =
    typeof parsed.reason === 'string' && parsed.reason.trim().length > 0
      ? parsed.reason.trim()
      : 'অ্যাকশন প্ল্যান প্রস্তুত করা হয়েছে।';
  const reason = sanitizeBrandOutput(rawReason) || 'অ্যাকশন প্ল্যান প্রস্তুত করা হয়েছে।';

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
