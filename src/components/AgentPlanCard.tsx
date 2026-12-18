import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Play,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { AgentActionPlan, SecurityValidationResult } from '../types/chat';

interface AgentPlanCardProps {
  plan: AgentActionPlan;
  validation: SecurityValidationResult;
  executionLog?: string;
  onRequestExecute: (plan: AgentActionPlan, validation: SecurityValidationResult) => void;
}

export function AgentPlanCard({
  plan,
  validation,
  executionLog,
  onRequestExecute,
}: AgentPlanCardProps) {
  const [showRawJson, setShowRawJson] = useState(false);

  const isBlocked = !validation.allowed || validation.sanitizedPlan.status === 'blocked';
  const needsConfirm = validation.requiresConfirmation;

  return (
    <div className="space-y-3 text-sm">
      {/* Security Status Header */}
      <div
        className={`flex items-start gap-2.5 rounded-xl border p-3 ${
          isBlocked
            ? 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200'
            : needsConfirm
            ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
            : 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
        }`}
      >
        {isBlocked ? (
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
        ) : needsConfirm ? (
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
        ) : (
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
        )}
        <div className="space-y-1 min-w-0">
          <div className="font-semibold text-xs">
            {isBlocked
              ? 'নিরাপত্তা ব্লকলিস্ট: অ্যাকশন বাতিল'
              : needsConfirm
              ? 'কনফার্মেশন প্রয়োজন'
              : 'নিরাপদ অ্যাকশন প্ল্যান প্রস্তুত'}
          </div>
          <p className="text-xs leading-relaxed opacity-90">
            {validation.blockedReason || validation.sanitizedPlan.reason || plan.reason}
          </p>
        </div>
      </div>

      {/* Action Steps List */}
      {!isBlocked && validation.sanitizedPlan.steps.length > 0 && (
        <div className="space-y-2">
          {validation.sanitizedPlan.steps.map((step, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0E1018] px-3 py-2.5 text-xs space-y-1"
            >
              <div className="flex items-center gap-2 text-slate-900 dark:text-white font-medium">
                <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <span>{step.app}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-indigo-600 dark:text-[#C8F32B]">{step.action}</span>
              </div>
              {step.target && (
                <div className="pl-6 text-slate-600 dark:text-slate-400">
                  টার্গেট: <span className="font-medium text-slate-800 dark:text-slate-200">{step.target}</span>
                </div>
              )}
              {step.text && (
                <div className="pl-6 text-slate-600 dark:text-slate-400">
                  টেক্সট: <span className="font-mono">{step.text}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Execution Log */}
      {executionLog && (
        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0E1018] px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
          {executionLog}
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {!isBlocked && validation.sanitizedPlan.steps.length > 0 && (
          <button
            type="button"
            onClick={() => onRequestExecute(validation.sanitizedPlan, validation)}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{needsConfirm ? 'অনুমতি দিয়ে চালান' : 'অ্যাকশন চালান'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowRawJson((prev) => !prev)}
          className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
        >
          <span>JSON দেখুন</span>
          {showRawJson ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {showRawJson && (
        <pre className="p-3 rounded-xl bg-slate-900 dark:bg-[#0A0B10] text-slate-100 border border-slate-800 dark:border-white/[0.08] text-[11px] font-mono overflow-x-auto">
          {JSON.stringify(validation.sanitizedPlan, null, 2)}
        </pre>
      )}
    </div>
  );
}
