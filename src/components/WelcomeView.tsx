import { BinistaLogo, TopographicBackdrop } from './RobotMascot';

interface WelcomeViewProps {
  onStart: () => void;
}

export function WelcomeView({ onStart }: WelcomeViewProps) {
  return (
    <div className="relative flex-1 flex flex-col items-center justify-between overflow-hidden bg-slate-50 dark:bg-[#0A0B10] px-6 py-10 sm:py-14 pb-safe">
      <TopographicBackdrop />

      {/* Subtle Ambient Top Glow */}
      <div
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Top Heading */}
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

      {/* Center Official BINISTA AI Logo + Electric Lime Badge */}
      <div className="relative z-10 my-4 flex flex-col items-center gap-5">
        <BinistaLogo size="lg" />
        <span className="inline-flex items-center px-5 py-1.5 rounded-full bg-[#C8F32B] text-[#0A0B10] text-xs font-extrabold tracking-wider shadow-[0_8px_24px_rgba(200,243,43,0.3)]">
          BINISTA AI
        </span>
      </div>

      {/* Bottom Prompt + White Pill CTA */}
      <div className="relative z-10 w-full max-w-sm space-y-5 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Nice to meet you! How can I help you?
        </p>
        <button
          type="button"
          onClick={onStart}
          className="w-full min-h-[54px] px-6 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10] text-sm font-semibold shadow-xl hover:opacity-95 active:scale-[0.99] transition-all"
        >
          Let&apos;s start chatting
        </button>
      </div>
    </div>
  );
}
