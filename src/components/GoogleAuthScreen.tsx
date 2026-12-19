import { AlertCircle, Check, Copy, Loader2, ShieldCheck, Zap } from 'lucide-react';
import { useState } from 'react';
import { BinistaLogo, TopographicBackdrop } from './RobotMascot';

interface GoogleAuthScreenProps {
  loading: boolean;
  error: string | null;
  onContinueWithGoogle: () => void;
  onInstantAdmin: () => void;
  onInstantGuest: () => void;
}

interface ParsedCode10Error {
  pkg: string;
  sha1: string;
  sha256: string;
}

function parseCode10Error(error: string | null): ParsedCode10Error | null {
  if (!error || !error.startsWith('CODE_10_CONFIG|')) return null;
  const parts = error.split('|');
  const map: Record<string, string> = {};
  for (const part of parts.slice(1)) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      map[part.slice(0, eq)] = part.slice(eq + 1);
    }
  }
  return {
    pkg: map.pkg || 'com.relaychat.customapi',
    sha1: map.sha1 || '',
    sha256: map.sha256 || '',
  };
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
  onInstantAdmin,
  onInstantGuest,
}: GoogleAuthScreenProps) {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const code10 = parseCode10Error(error);

  const handleCopy = async (field: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="relative flex-1 min-h-dvh flex flex-col items-center justify-between overflow-hidden bg-slate-50 dark:bg-[#0A0B10] px-6 py-8 sm:py-12 pb-safe">
      <TopographicBackdrop />

      {/* Subtle Ambient Top Glow */}
      <div
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Top Enterprise Brand + Headline */}
      <div className="relative z-10 w-full max-w-md pt-2 sm:pt-6 text-center space-y-2">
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
      <div className="relative z-10 my-2 flex flex-col items-center gap-4">
        <BinistaLogo size="md" />
        <span className="inline-flex items-center px-5 py-1.5 rounded-full bg-[#C8F32B] text-[#0A0B10] text-xs font-extrabold tracking-wider shadow-[0_8px_24px_rgba(200,243,43,0.3)]">
          BINISTA AI
        </span>
      </div>

      {/* Minimalist Google Sign-In Gate + Instant Bypass */}
      <div className="relative z-10 w-full max-w-sm space-y-3 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          চালিয়ে যেতে আপনার অ্যাকাউন্ট নির্বাচন করুন
        </p>

        {code10 ? (
          <div className="rounded-2xl border border-amber-300/60 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/35 p-3 text-left space-y-2 text-xs text-amber-950 dark:text-amber-100">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div className="leading-relaxed">
                <div className="font-semibold">Firebase SHA-1 নোটিশ (Code 10)</div>
                <p className="mt-0.5 opacity-90 text-[11px]">
                  নিচের ইনস্ট্যান্ট লগইন বাটন ব্যবহার করে সরাসরি প্রবেশ করতে পারেন (কোনো SHA-1 ঝামেলা নেই):
                </p>
              </div>
            </div>

            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-white/80 dark:bg-black/30 px-2.5 py-1">
                <span className="truncate">Pkg: {code10.pkg}</span>
                <button
                  type="button"
                  onClick={() => void handleCopy('pkg', code10.pkg)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] text-[10px] font-sans font-semibold shrink-0"
                >
                  {copiedField === 'pkg' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'pkg' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {code10.sha1 && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-white/80 dark:bg-black/30 px-2.5 py-1">
                  <span className="truncate">SHA-1: {code10.sha1}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('sha1', code10.sha1)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-[10px] font-sans font-semibold shrink-0"
                  >
                    {copiedField === 'sha1' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === 'sha1' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2 text-left flex items-start gap-2 text-xs text-red-700 dark:text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed break-words">{error}</span>
          </div>
        ) : null}

        {/* 1-Tap Instant Admin Login (Permanent Zero-Hassle) */}
        <button
          type="button"
          onClick={onInstantAdmin}
          className="w-full min-h-[50px] px-6 rounded-full bg-[#C8F32B] text-[#0A0B10] text-sm font-extrabold shadow-[0_6px_20px_rgba(200,243,43,0.35)] hover:opacity-95 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
        >
          <Zap className="w-4 h-4 fill-current shrink-0" />
          <span>⚡ ১-ক্লিকে অ্যাডমিন প্রবেশ (rajibul8610@gmail.com)</span>
        </button>

        {/* Continue with Google */}
        <button
          type="button"
          disabled={loading}
          onClick={onContinueWithGoogle}
          className="w-full min-h-[50px] px-6 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] text-sm font-semibold shadow-xl hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition-all inline-flex items-center justify-center gap-3"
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

        {/* Instant Guest Login */}
        <button
          type="button"
          onClick={onInstantGuest}
          className="w-full min-h-[44px] px-6 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-300 dark:hover:bg-slate-700 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2"
        >
          <span>👤 সরাসরি ইউজার হিসেবে প্রবেশ করুন (Guest Login)</span>
        </button>

        <div className="inline-flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>অ্যাকাউন্ট ও ডেটা স্থায়ীভাবে সংরক্ষিত থাকে</span>
        </div>
      </div>
    </div>
  );
}
