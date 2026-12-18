import { AppMode, DailyUsageState } from '../types/chat';

const USAGE_STORAGE_KEY = 'relaychat_daily_usage_v1';

export interface TopUpPackage {
  id: string;
  label: string;
  amountBdt: number;
  credits: number;
  description: string;
}

export const BKASH_PACKAGES: TopUpPackage[] = [
  {
    id: 'starter_50',
    label: 'Starter Pack',
    amountBdt: 50,
    credits: 50,
    description: '৫০টি অতিরিক্ত Chat বা Agent রিকোয়েস্ট',
  },
  {
    id: 'pro_120',
    label: 'Standard Pack',
    amountBdt: 120,
    credits: 150,
    description: '১৫০টি অতিরিক্ত Chat বা Agent রিকোয়েস্ট',
  },
  {
    id: 'power_299',
    label: 'Power Pack',
    amountBdt: 299,
    credits: 500,
    description: '৫০০টি অতিরিক্ত Chat বা Agent রিকোয়েস্ট',
  },
];

export function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadDailyUsage(): DailyUsageState {
  const today = getTodayDateString();
  const fallback: DailyUsageState = {
    date: today,
    chatUsed: 0,
    agentUsed: 0,
    credits: 0,
    bKashHistory: [],
  };

  try {
    const raw = localStorage.getItem(USAGE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DailyUsageState>;

    const isSameDay = parsed.date === today;
    return {
      date: today,
      chatUsed: isSameDay && typeof parsed.chatUsed === 'number' ? parsed.chatUsed : 0,
      agentUsed: isSameDay && typeof parsed.agentUsed === 'number' ? parsed.agentUsed : 0,
      credits: typeof parsed.credits === 'number' && parsed.credits >= 0 ? parsed.credits : 0,
      bKashHistory: Array.isArray(parsed.bKashHistory) ? parsed.bKashHistory : [],
    };
  } catch {
    return fallback;
  }
}

export function saveDailyUsage(state: DailyUsageState): void {
  try {
    localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage error
  }
}

export function canUseMode(
  usage: DailyUsageState,
  mode: AppMode,
  limits: { chatFreeLimit: number; agentFreeLimit: number }
): { allowed: boolean; usingCredits: boolean; remainingFree: number } {
  const todayUsage =
    usage.date === getTodayDateString()
      ? usage
      : { ...usage, date: getTodayDateString(), chatUsed: 0, agentUsed: 0 };

  const freeLimit = mode === 'chat' ? limits.chatFreeLimit : limits.agentFreeLimit;
  const used = mode === 'chat' ? todayUsage.chatUsed : todayUsage.agentUsed;
  const remainingFree = Math.max(0, freeLimit - used);

  if (remainingFree > 0) {
    return { allowed: true, usingCredits: false, remainingFree };
  }
  return { allowed: todayUsage.credits > 0, usingCredits: true, remainingFree: 0 };
}

export function recordModeUsage(
  usage: DailyUsageState,
  mode: AppMode,
  limits: { chatFreeLimit: number; agentFreeLimit: number }
): DailyUsageState {
  const today = getTodayDateString();
  const base: DailyUsageState =
    usage.date === today
      ? { ...usage }
      : { ...usage, date: today, chatUsed: 0, agentUsed: 0 };

  if (mode === 'chat') {
    if (base.chatUsed < limits.chatFreeLimit) {
      base.chatUsed += 1;
    } else if (base.credits > 0) {
      base.credits -= 1;
      base.chatUsed += 1;
    }
  } else {
    if (base.agentUsed < limits.agentFreeLimit) {
      base.agentUsed += 1;
    } else if (base.credits > 0) {
      base.credits -= 1;
      base.agentUsed += 1;
    }
  }

  saveDailyUsage(base);
  return base;
}

export function redeemBkashTopUp(
  usage: DailyUsageState,
  pkg: TopUpPackage,
  trxId: string
): DailyUsageState {
  const cleanTrx = trxId.trim().toUpperCase();
  if (cleanTrx.length < 6) {
    throw new Error('সঠিক Transaction ID (TrxID) লিখুন।');
  }
  if (usage.bKashHistory.some((h) => h.trxId === cleanTrx)) {
    throw new Error('এই TrxID ইতিমধ্যেই ব্যবহার করা হয়েছে।');
  }

  const updated: DailyUsageState = {
    ...usage,
    bKashHistory: [
      {
        id: cleanTrx,
        trxId: cleanTrx,
        method: 'bkash',
        packageId: pkg.id,
        packageLabel: pkg.label,
        amountBdt: pkg.amountBdt,
        creditsAdded: pkg.credits,
        status: 'pending',
        adminNote: '',
        createdAt: Date.now(),
      },
      ...usage.bKashHistory,
    ],
  };
  saveDailyUsage(updated);
  return updated;
}

export function resetDailyUsageStorage(): void {
  try {
    localStorage.removeItem(USAGE_STORAGE_KEY);
  } catch {
    // Ignore storage error
  }
}
