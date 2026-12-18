import {
  Check,
  CheckCircle2,
  CreditCard,
  Lock,
  Receipt,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { BKASH_PACKAGES, TopUpPackage } from '../services/usageLimits';
import { DailyUsageState } from '../types/chat';
import { BinistaLogo } from './RobotMascot';

type PaymentChannelId = 'bkash' | 'nagad' | 'rocket';

interface PaymentChannel {
  id: PaymentChannelId;
  name: string;
  subtitle: string;
  badgeColor: string;
  trxExample: string;
}

const PAYMENT_CHANNELS: PaymentChannel[] = [
  {
    id: 'bkash',
    name: 'bKash',
    subtitle: 'Send Money / Merchant Pay',
    badgeColor: '#E2136E',
    trxExample: 'BKA8X92M1P',
  },
  {
    id: 'nagad',
    name: 'Nagad',
    subtitle: 'Send Money / Merchant Pay',
    badgeColor: '#F6921E',
    trxExample: '73KL91MN2Q',
  },
  {
    id: 'rocket',
    name: 'Rocket',
    subtitle: 'DBBL Mobile Banking',
    badgeColor: '#8C3494',
    trxExample: 'RKT4829103',
  },
];

interface TopUpModalProps {
  open: boolean;
  usage: DailyUsageState;
  limits: { chatFreeLimit: number; agentFreeLimit: number };
  limitExhaustedMode?: 'chat' | 'agent' | null;
  onRedeem: (pkg: TopUpPackage, trxId: string) => Promise<void>;
  onClose: () => void;
}

export function TopUpModal({
  open,
  usage,
  limits,
  limitExhaustedMode,
  onRedeem,
  onClose,
}: TopUpModalProps) {
  const [view, setView] = useState<'checkout' | 'history'>('checkout');
  const [selectedPkg, setSelectedPkg] = useState<TopUpPackage>(BKASH_PACKAGES[1]);
  const [channel, setChannel] = useState<PaymentChannel>(PAYMENT_CHANNELS[0]);
  const [trxId, setTrxId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const chatRemaining = Math.max(0, limits.chatFreeLimit - usage.chatUsed);
  const agentRemaining = Math.max(0, limits.agentFreeLimit - usage.agentUsed);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await onRedeem(selectedPkg, trxId);
      setTrxId('');
      setSuccessMsg(`${selectedPkg.credits} ক্রেডিট সফলভাবে আপনার অ্যাকাউন্টে যোগ হয়েছে।`);
      setTimeout(() => {
        setSuccessMsg(null);
        onClose();
      }, 1100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'পেমেন্ট যাচাই করতে সমস্যা হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="billing-modal-title"
    >
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#12141E] border border-slate-200 dark:border-white/[0.09] shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Top Enterprise Header */}
        <div className="shrink-0 px-5 py-4 sm:px-6 border-b border-slate-200 dark:border-white/[0.07] bg-slate-50/80 dark:bg-[#0E1018] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BinistaLogo size="sm" />
            <div className="min-w-0">
              <h2
                id="billing-modal-title"
                className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate"
              >
                {limitExhaustedMode ? 'BINISTA AI · Upgrade & Top-Up' : 'BINISTA AI · Billing & Credits'}
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Lock className="w-3 h-3 text-emerald-500" />
                <span>Instant Wallet Sync · Secure Account Ledger</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors shrink-0"
            aria-label="Close billing modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 pb-safe space-y-5">
          {/* Limit Exhausted Notice */}
          {limitExhaustedMode && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              আজকের ফ্রি {limitExhaustedMode === 'agent' ? 'Agent Mode' : 'Chat Mode'} লিমিট শেষ হয়েছে। নিরবচ্ছিন্নভাবে চালিয়ে যেতে নিচের যেকোনো ক্রেডিট প্যাক সক্রিয় করুন।
            </div>
          )}

          {/* Account Balance Summary Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#171A26] px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Chat Left</div>
              <div className="mt-0.5 text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {chatRemaining}
                <span className="text-xs font-normal text-slate-400">/{limits.chatFreeLimit}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#171A26] px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Agent Left</div>
              <div className="mt-0.5 text-sm sm:text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {agentRemaining}
                <span className="text-xs font-normal text-slate-400">/{limits.agentFreeLimit}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-[#C8F32B]/25 bg-slate-900 dark:bg-[#181E12] px-3.5 py-2.5">
              <div className="text-[11px] text-slate-300 dark:text-[#C8F32B]/80">Wallet Balance</div>
              <div className="mt-0.5 text-sm sm:text-base font-bold text-[#C8F32B] tabular-nums">
                {usage.credits} Cr
              </div>
            </div>
          </div>

          {/* Checkout / Billing History Switch */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-[#181B27] border border-slate-200 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => setView('checkout')}
              className={`flex-1 min-h-[36px] px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                view === 'checkout'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-[#0A0B10] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Add Credits</span>
            </button>
            <button
              type="button"
              onClick={() => setView('history')}
              className={`flex-1 min-h-[36px] px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                view === 'history'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-[#0A0B10] shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Invoices ({usage.bKashHistory.length})</span>
            </button>
          </div>

          {view === 'history' ? (
            <div className="space-y-2.5">
              {usage.bKashHistory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-white/[0.1] p-8 text-center space-y-1.5">
                  <Receipt className="w-6 h-6 text-slate-400 mx-auto" />
                  <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    এখনো কোনো পেমেন্ট ইনভয়েস নেই
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ক্রেডিট যোগ করলে প্রতিটি ভেরিফাইড ট্রানজ্যাকশন এখানে রসিদ হিসেবে থাকবে।
                  </p>
                </div>
              ) : (
                usage.bKashHistory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#171A26] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate">
                          {item.trxId}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-[#C8F32B]">
                          <CheckCircle2 className="w-3 h-3" />
                          Verified
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {new Date(item.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        +{item.creditsAdded} Cr
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        ৳{item.amountBdt}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Step 1: Select Tier */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    1. Select Credit Plan
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Never expires
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {BKASH_PACKAGES.map((pkg, idx) => {
                    const active = selectedPkg.id === pkg.id;
                    const unitRate = (pkg.amountBdt / pkg.credits).toFixed(2);
                    const isPopular = idx === 1;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkg(pkg)}
                        className={`relative text-left rounded-2xl border p-3.5 transition-all flex flex-col justify-between ${
                          active
                            ? 'border-slate-900 bg-slate-50 dark:bg-[#191D2C] dark:border-[#C8F32B] ring-1 ring-slate-900 dark:ring-[#C8F32B]'
                            : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] hover:bg-slate-50 dark:hover:bg-[#1B1E2C]'
                        }`}
                      >
                        {isPopular && (
                          <span className="inline-flex items-center gap-1 self-start mb-2 px-2 py-0.5 rounded-full bg-[#C8F32B] text-[#0A0B10] text-[10px] font-bold">
                            <Sparkles className="w-2.5 h-2.5" />
                            POPULAR
                          </span>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {pkg.label}
                          </span>
                          {active && (
                            <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </div>

                        <div className="mt-2">
                          <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                            ৳{pkg.amountBdt}
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-indigo-600 dark:text-[#C8F32B] tabular-nums">
                            {pkg.credits} Credits
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            ৳{unitRate} / request
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Select Payment Method */}
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. Payment Method
                </span>

                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_CHANNELS.map((item) => {
                    const active = channel.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setChannel(item)}
                        className={`rounded-2xl border px-3 py-2.5 text-left transition-all ${
                          active
                            ? 'border-slate-900 dark:border-[#C8F32B] bg-slate-50 dark:bg-[#191D2C]'
                            : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.badgeColor }}
                          />
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {item.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Order Summary & Verification Form */}
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#161822] p-4 space-y-4"
              >
                {/* Itemized Summary */}
                <div className="space-y-1.5 text-xs pb-3 border-b border-slate-200 dark:border-white/[0.07]">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Selected Plan</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {selectedPkg.label} (+{selectedPkg.credits} Credits)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Gateway Channel</span>
                    <span className="font-medium text-slate-900 dark:text-white">{channel.name}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Processing Fee</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">৳0.00</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-sm font-bold text-slate-900 dark:text-white">
                    <span>Total Payable</span>
                    <span className="font-mono text-[#0A0B10] dark:text-[#C8F32B]">
                      ৳{selectedPkg.amountBdt}.00
                    </span>
                  </div>
                </div>

                {/* Instructions */}
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  আপনার <span className="font-semibold text-slate-900 dark:text-white">{channel.name}</span> অ্যাপ থেকে{' '}
                  <span className="font-mono font-bold text-slate-900 dark:text-white">৳{selectedPkg.amountBdt}</span>{' '}
                  পেমেন্ট করে নিচে Transaction ID (TrxID) দিয়ে কনফার্ম করুন।
                </div>

                <div>
                  <label
                    htmlFor="payment-trx-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {channel.name} Transaction ID (TrxID)
                  </label>
                  <input
                    id="payment-trx-input"
                    type="text"
                    autoCapitalize="characters"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    placeholder={`উদাহরণ: ${channel.trxExample}`}
                    className="mt-1.5 w-full min-h-[46px] rounded-xl border border-slate-300 dark:border-white/[0.12] bg-white dark:bg-[#0A0B10] px-3.5 text-sm font-mono uppercase text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-[#C8F32B]"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                    {error}
                  </div>
                )}

                {successMsg && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-700 dark:text-[#C8F32B] flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>ডুপ্লিকেট TrxID সুরক্ষা সক্রিয়</span>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!trxId.trim() || submitting}
                      className="min-h-[44px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-bold hover:opacity-95 disabled:opacity-40 transition-opacity whitespace-nowrap shadow-md"
                    >
                      {submitting
                        ? 'যাচাই হচ্ছে…'
                        : `Pay ৳${selectedPkg.amountBdt} & Activate`}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
