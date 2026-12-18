import { AlertTriangle, X } from 'lucide-react';
import { AgentActionPlan } from '../types/chat';

interface ConfirmationDialogProps {
  plan: AgentActionPlan | null;
  onConfirm: (plan: AgentActionPlan) => void;
  onCancel: () => void;
}

export function ConfirmationDialog({
  plan,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  if (!plan) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-agent-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#161822] border border-slate-200 dark:border-white/[0.08] p-5 sm:p-6 pb-safe space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-500 dark:text-amber-400 shrink-0" />
            <h2
              id="confirm-agent-title"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              অ্যাকশন কনফার্ম করুন
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
            aria-label="Close confirmation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Accessibility Service নিচের কাজগুলো আপনার ফোনে চালাবে। মেসেজ পাঠানো বা পাবলিক পোস্টের আগে প্রতিটি ধাপ মিলিয়ে নিন:
        </p>

        <div className="max-h-56 overflow-y-auto space-y-2">
          {plan.steps.map((step, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 dark:border-white/[0.07] bg-slate-50 dark:bg-[#0E1018] p-3 text-xs space-y-1"
            >
              <div className="font-medium text-slate-900 dark:text-white">
                <span className="font-mono tabular-nums mr-1.5 text-slate-400">
                  {idx + 1}.
                </span>
                {step.app} · <span className="font-mono text-indigo-600 dark:text-[#C8F32B]">{step.action}</span>
              </div>
              {step.target && (
                <div className="text-slate-600 dark:text-slate-400">টার্গেট: {step.target}</div>
              )}
              {step.text && (
                <div className="text-slate-700 dark:text-slate-300 font-mono">
                  বার্তা: {step.text}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 rounded-full border border-slate-200 dark:border-white/[0.1] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
          >
            বাতিল করুন
          </button>
          <button
            type="button"
            onClick={() => onConfirm(plan)}
            className="min-h-[44px] px-5 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            হ্যাঁ, অনুমতি দিচ্ছি
          </button>
        </div>
      </div>
    </div>
  );
}
