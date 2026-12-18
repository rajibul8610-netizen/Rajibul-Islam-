import { Brain } from 'lucide-react';
import { useState } from 'react';

export const BINISTA_LOGO_SRC = '/assets/aistudio/received_4901519013467859_ff860166.jpeg';

export function TopographicBackdrop() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full opacity-25 dark:opacity-35"
      viewBox="0 0 400 760"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path
        d="M-50 90C40 45 120 120 210 75C300 30 365 95 450 60"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/30 dark:text-white/15"
      />
      <path
        d="M-50 145C55 90 135 175 225 125C315 75 375 150 450 115"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/25 dark:text-white/12"
      />
      <path
        d="M-50 210C65 150 145 240 235 185C325 130 380 210 450 175"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/25 dark:text-white/12"
      />
      <path
        d="M-50 290C60 225 155 315 245 255C335 195 380 280 450 245"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/20 dark:text-white/10"
      />
      <path
        d="M-50 380C55 320 155 410 245 350C335 290 385 370 450 335"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/20 dark:text-white/10"
      />
      <path
        d="M-50 475C65 420 155 505 245 450C335 395 385 465 450 435"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/25 dark:text-white/12"
      />
      <path
        d="M-50 565C75 510 160 595 250 540C340 485 390 555 450 520"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/25 dark:text-white/12"
      />
      <path
        d="M-50 655C80 600 165 685 255 630C345 575 395 640 450 610"
        stroke="currentColor"
        strokeWidth="0.9"
        className="text-slate-400/20 dark:text-white/10"
      />
      <ellipse
        cx="200"
        cy="345"
        rx="115"
        ry="95"
        stroke="currentColor"
        strokeWidth="0.8"
        className="text-indigo-400/20 dark:text-indigo-300/15"
      />
      <ellipse
        cx="200"
        cy="345"
        rx="168"
        ry="142"
        stroke="currentColor"
        strokeWidth="0.8"
        className="text-violet-400/15 dark:text-violet-300/12"
      />
    </svg>
  );
}

export function BinistaLogo({ size = 'lg' }: { size?: 'sm' | 'md' | 'lg' }) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-9 h-9 rounded-full'
      : size === 'md'
      ? 'w-14 h-14 rounded-[18px]'
      : 'w-40 h-40 sm:w-44 sm:h-44 rounded-[40px]';

  return (
    <div className={`relative flex items-center justify-center shrink-0 ${dims}`}>
      {size === 'lg' && (
        <div
          className="pointer-events-none absolute -inset-4 rounded-[48px] bg-gradient-to-tr from-violet-600/35 via-fuchsia-500/25 to-orange-400/30 blur-2xl"
          aria-hidden="true"
        />
      )}

      <div
        className={`relative w-full h-full overflow-hidden bg-white ring-1 ring-slate-200 dark:ring-white/20 ${
          size === 'lg'
            ? 'rounded-[40px] shadow-[0_24px_64px_rgba(124,58,237,0.34)]'
            : size === 'md'
            ? 'rounded-[18px] shadow-[0_10px_28px_rgba(124,58,237,0.25)]'
            : 'rounded-full shadow-sm'
        }`}
      >
        {!imgFailed ? (
          <img
            src={BINISTA_LOGO_SRC}
            alt="BINISTA AI Logo"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.06]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-violet-600 via-fuchsia-500 to-orange-400 flex items-center justify-center text-white">
            <Brain className={size === 'lg' ? 'w-16 h-16' : size === 'md' ? 'w-7 h-7' : 'w-4 h-4'} />
          </div>
        )}
      </div>
    </div>
  );
}

export function RobotMascot({ size = 'lg' }: { size?: 'sm' | 'md' | 'lg' }) {
  return <BinistaLogo size={size} />;
}

export function GlowingOrbVisual() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center">
      <div
        className="absolute inset-0 rounded-full bg-gradient-to-tr from-violet-600 via-fuchsia-500 to-orange-400 opacity-55 blur-xl"
        aria-hidden="true"
      />
      <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-violet-400 via-fuchsia-500 to-orange-400 p-[2px] shadow-[0_0_32px_rgba(139,92,246,0.55)]">
        <div className="w-full h-full rounded-full overflow-hidden bg-white flex items-center justify-center">
          {!imgFailed ? (
            <img
              src={BINISTA_LOGO_SRC}
              alt="BINISTA AI"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover scale-[1.08]"
            />
          ) : (
            <Brain className="w-8 h-8 text-violet-600" />
          )}
        </div>
      </div>
    </div>
  );
}
