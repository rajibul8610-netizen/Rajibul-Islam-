import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Lock,
  Receipt,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { BKASH_PACKAGES, TopUpPackage } from '../services/usageLimits';
import {
  DailyUsageState,
  DEFAULT_PAYMENT_ACCOUNTS,
  PaymentAccountsConfig,
  PaymentMethod,
} from '../types/chat';
import { BinistaLogo } from './RobotMascot';

interface PaymentChannel {
  id: PaymentMethod;
  name: string;
  shortCode: string;
  channelType: string;
  trxLabel: string;
  trxExample: string;
  activeBorderClass: string;
  badgeBgClass: string;
}

const PAYMENT_CHANNELS: PaymentChannel[] = [
  {
    id: 'bkash',
    name: 'bKash',
    shortCode: 'bK',
    channelType: 'Send Money / Merchant',
    trxLabel: 'bKash TrxID',
    trxExample: 'BKA8X92M1P',
    activeBorderClass:
      'border-[#E2136E] ring-1 ring-[#E2136E] bg-[#E2136E]/[0.05] dark:bg-[#E2136E]/[0.09]',
    badgeBgClass: 'bg-[#E2136E] text-white',
  },
  {
    id: 'nagad',
    name: 'Nagad',
    shortCode: 'NG',
    channelType: 'Send Money / Merchant',
    trxLabel: 'Nagad TrxID',
    trxExample: '73KL91MN2Q',
    activeBorderClass:
      'border-[#F6921E] ring-1 ring-[#F6921E] bg-[#F6921E]/[0.05] dark:bg-[#F6921E]/[0.09]',
    badgeBgClass: 'bg-[#F6921E] text-white',
  },
  {
    id: 'rocket',
    name: 'Rocket',
    shortCode: 'RK',
    channelType: 'DBBL Mobile Banking',
    trxLabel: 'Rocket TrxID',
    trxExample: 'RKT4829103',
    activeBorderClass:
      'border-[#8C3494] ring-1 ring-[#8C3494] bg-[#8C3494]/[0.05] dark:bg-[#8C3494]/[0.09]',
    badgeBgClass: 'bg-[#8C3494] text-white',
  },
];

function PaymentBrandSlot({ channel }: { channel: PaymentChannel }) {
  const [stage, setStage] = useState<'png' | 'svg' | 'fallback'>('png');

  if (stage === 'fallback') {
    return (
      <div
        className={`w-9 h-9 rounded-xl ${channel.badgeBgClass} flex items-center justify-center text-xs font-extrabold tracking-tight shrink-0`}
        aria-hidden="true"
      >
        {channel.shortCode}
      </div>
    );
  }

  const src = `/payments/${channel.id}.${stage}`;
  return (
    <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 dark:border-white/[0.12] flex items-center justify-center overflow-hidden shrink-0 p-1">
      <img
        src={src}
        alt={`${channel.name} logo`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain"
        onError={() => {
          setStage((prev) => (prev === 'png' ? 'svg' : 'fallback'));
        }}
      />
    </div>
  );
}

interface TopUpModalProps {
  open: boolean;
  usage: DailyUsageState;
  limits: { chatFreeLimit: number; agentFreeLimit: number };
  paymentAccounts?: PaymentAccountsConfig;
  limitExhaustedMode?: 'chat' | 'agent' | null;
  onSubmitPayment: (pkg: TopUpPackage, method: PaymentMethod, trxId: string) => Promise<void>;
  onClose: () => void;
}

export function TopUpModal({
  open,
  usage,
  limits,
  paymentAccounts,
  limitExhaustedMode,
  onSubmitPayment,
  onClose,
}: TopUpModalProps) {
  const [view, setView] = useState<'checkout' | 'history'>('checkout');
  const [selectedPkg, setSelectedPkg] = useState<TopUpPackage>(BKASH_PACKAGES[1]);
  const [channel, setChannel] = useState<PaymentChannel>(PAYMENT_CHANNELS[0]);
  const [trxId, setTrxId] = useState('');
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const accounts = paymentAccounts ?? DEFAULT_PAYMENT_ACCOUNTS;
  const activeAccountNumber =
    channel.id === 'bkash'
      ? accounts.bkashNumber
      : channel.id === 'nagad'
      ? accounts.nagadNumber
      : accounts.rocketNumber;

  const chatRemaining = Math.max(0, limits.chatFreeLimit - usage.chatUsed);
  const agentRemaining = Math.max(0, limits.agentFreeLimit - usage.agentUsed);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(activeAccountNumber);
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccessMsg(null);

    const normalized = trxId.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{6,32}$/.test(normalized)) {
      setError('সঠিক Transaction ID (কমপক্ষে ৬ অক্ষর, শুধু ইংরেজি অক্ষর ও সংখ্যা) লিখুন।');
      return;
    }

    if (usage.bKashHistory.some((h) => h.trxId.toUpperCase() === normalized)) {
      setError('এই Transaction ID ইতিমধ্যেই আপনার ইনভয়েসে জমা দেওয়া হয়েছে।');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitPayment(selectedPkg, channel.id, normalized);
      setTrxId('');
      setSuccessMsg(
        `${channel.name} TrxID (${normalized}) যাচাইয়ের জন্য জমা হয়েছে। অ্যাডমিন অ্যাপ্রুভ করলে ${selectedPkg.credits} ক্রেডিট ওয়ালেটে যোগ হবে।`
      );
      setTimeout(() => {
        setView('history');
      }, 950);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'পেমেন্ট অনুরোধ জমা দিতে সমস্যা হয়েছে।');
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
                <span>Verified Checkout · TrxID Audit Protection</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-500 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors shrink-0"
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
              আজকের ফ্রি {limitExhaustedMode === 'agent' ? 'Agent Mode' : 'Chat Mode'} লিমিট শেষ হয়েছে। নিরবচ্ছিন্নভাবে চালিয়ে যেতে নিচের যেকোনো ক্রেডিট প্যাক নির্বাচন করে পেমেন্ট সাবমিট করুন।
            </div>
          )}

          {/* Account Balance Summary Strip (Preserved) */}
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

          {/* Checkout / Invoices Switch */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-[#181B27] border border-slate-200 dark:border-white/[0.07]">
            <button
              type="button"
              onClick={() => setView('checkout')}
              className={`flex-1 min-h-[40px] px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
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
              className={`flex-1 min-h-[40px] px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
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
                    TrxID সাবমিট করলে পেমেন্টের অবস্থা (Pending / Verified) এখানে রসিদ হিসেবে দেখাবে।
                  </p>
                </div>
              ) : (
                usage.bKashHistory.map((item) => {
                  const methodLabel =
                    item.method === 'nagad'
                      ? 'Nagad'
                      : item.method === 'rocket'
                      ? 'Rocket'
                      : 'bKash';

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#171A26] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                              {item.trxId}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              · {methodLabel}
                            </span>
                            {item.status === 'approved' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-[#C8F32B]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Verified
                              </span>
                            ) : item.status === 'rejected' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Rejected
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                <Clock className="w-3.5 h-3.5" />
                                Pending Verification
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.packageLabel} · {new Date(item.createdAt).toLocaleString()}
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

                      {item.status === 'rejected' && item.adminNote && (
                        <div className="text-[11px] text-red-600 dark:text-red-400 pt-1 border-t border-slate-200/70 dark:border-white/[0.06]">
                          কারণ: {item.adminNote}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Step 1: Select Tier (৳50, ৳120, ৳299 preserved) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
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
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {pkg.label}
                          </span>
                          {active ? (
                            <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          ) : isPopular ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-indigo-600 dark:text-[#C8F32B]">
                              <Sparkles className="w-3 h-3" />
                              Popular
                            </span>
                          ) : null}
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

              {/* Step 2: Official Payment Method Cards (bKash, Nagad, Rocket) */}
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  2. Payment Method
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PAYMENT_CHANNELS.map((item) => {
                    const active = channel.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setChannel(item);
                          setCopiedNumber(false);
                        }}
                        className={`rounded-2xl border px-3.5 py-3 text-left transition-all flex items-center gap-3 min-h-[60px] ${
                          active
                            ? item.activeBorderClass
                            : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#161822] hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <PaymentBrandSlot channel={item} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {item.name}
                            </span>
                            {active && (
                              <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white shrink-0" />
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.channelType}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Payment Account Bar + Order Summary + Pending TrxID Form */}
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#161822] p-4 space-y-4"
              >
                {/* Payment Number Copy Bar */}
                <div className="rounded-xl bg-white dark:bg-[#0E1018] border border-slate-200 dark:border-white/[0.07] px-3.5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {channel.name} ({channel.channelType}) নম্বর
                    </div>
                    <div className="mt-0.5 text-sm sm:text-base font-mono font-bold text-slate-900 dark:text-white tabular-nums tracking-wide">
                      {activeAccountNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyNumber()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-[#161822] text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedNumber ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Number</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Itemized Checkout Summary */}
                <div className="space-y-1.5 text-xs pb-3 border-b border-slate-200 dark:border-white/[0.07]">
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Selected Plan</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {selectedPkg.label} (+{selectedPkg.credits} Credits)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Method</span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {channel.name} · {channel.channelType}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                    <span>Fee</span>
                    <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      ৳0.00
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-sm font-bold text-slate-900 dark:text-white">
                    <span>Total Payable</span>
                    <span className="font-mono tabular-nums text-[#0A0B10] dark:text-[#C8F32B]">
                      ৳{selectedPkg.amountBdt}.00
                    </span>
                  </div>
                </div>

                {/* Method-Specific Instructions */}
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  আপনার <span className="font-semibold text-slate-900 dark:text-white">{channel.name}</span> অ্যাপ থেকে উপরের{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{activeAccountNumber}</span> নম্বরে{' '}
                  <span className="font-mono font-bold text-slate-900 dark:text-white">৳{selectedPkg.amountBdt}</span>{' '}
                  ({channel.channelType}) পাঠিয়ে নিচে {channel.trxLabel} জমা দিন। যাচাইয়ের পর ক্রেডিট ওয়ালেটে যোগ হবে।
                </div>

                <div>
                  <label
                    htmlFor="payment-trx-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    {channel.trxLabel}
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
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2 font-medium leading-relaxed">
                    <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>ডুপ্লিকেট TrxID ও অ্যাডমিন ভেরিফিকেশন সুরক্ষা সক্রিয়</span>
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
                        ? 'সাবমিট হচ্ছে…'
                        : `Submit ৳${selectedPkg.amountBdt} TrxID`}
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
