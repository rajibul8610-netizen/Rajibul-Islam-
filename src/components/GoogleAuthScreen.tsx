import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { BinistaLogo, TopographicBackdrop } from './RobotMascot';

interface GoogleAuthScreenProps {
  loading: boolean;
  error: string | null;
  onContinueWithGoogle: () => void;
}

function GoogleColorLogo() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function GoogleAuthScreen({
  loading,
  error,
  onContinueWithGoogle,
}: GoogleAuthScreenProps) {
  return (
    <div className="relative flex-1 min-h-dvh flex flex-col items-center justify-between overflow-hidden bg-slate-50 dark:bg-[#0A0B10] px-6 py-10 sm:py-14 pb-safe">
      <TopographicBackdrop />

      {/* Subtle Ambient Top Glow */}
      <div
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Top Enterprise Brand + Headline */}
      <div className="relative z-10 w-full max-w-md pt-4 sm:pt-8 text-center space-y-3">
        <div className="text-xs font-bold tracking-[0.22em] text-indigo-600 dark:text-[#C8F32B]">
          BINISTA AI
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.14] text-slate-900 dark:text-white text-balance">
          Best Personal
          <br />
          AI Assistant
        </h1>
      </div>

      {/* Center Official Logo + Electric Lime Brand Badge */}
      <div className="relative z-10 my-4 flex flex-col items-center gap-5">
        <BinistaLogo size="lg" />
        <span className="inline-flex items-center px-5 py-1.5 rounded-full bg-[#C8F32B] text-[#0A0B10] text-xs font-extrabold tracking-wider shadow-[0_8px_24px_rgba(200,243,43,0.3)]">
          BINISTA AI
        </span>
      </div>

      {/* Minimalist Google Sign-In Gate */}
      <div className="relative z-10 w-full max-w-sm space-y-4 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          চালিয়ে যেতে আপনার Google অ্যাকাউন্ট নির্বাচন করুন
        </p>

        {error && (
          <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-left flex items-start gap-2 text-xs text-red-700 dark:text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed break-words">{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={onContinueWithGoogle}
          className="w-full min-h-[54px] px-6 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] text-sm font-semibold shadow-xl hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition-all inline-flex items-center justify-center gap-3"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Signing in…</span>
            </>
          ) : (
            <>
              <GoogleColorLogo />
              <span>Continue with Google</span>
            </>
          )}
        </button>

        <div className="inline-flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>অ্যাকাউন্ট, ডেইলি লিমিট ও ক্রেডিট সুরক্ষিতভাবে সংযুক্ত থাকে</span>
        </div>
      </div>
    </div>
  );
}
