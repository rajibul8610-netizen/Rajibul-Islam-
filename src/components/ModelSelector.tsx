import { Check, ChevronDown, Lock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AppMode, PublicProviderInfo } from '../types/chat';

interface ModelSelectorProps {
  providers: PublicProviderInfo[];
  selectedProviderId: string | null;
  mode: AppMode;
  onSelectProvider: (id: string) => void;
  onOpenAdmin?: () => void;
}

export function ModelSelector({
  providers,
  selectedProviderId,
  mode,
  onSelectProvider,
  onOpenAdmin,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const compatible = providers.filter((p) =>
    p.enabled && (mode === 'agent' ? p.supportsAgent : p.supportsChat)
  );
  const active = compatible.find((p) => p.id === selectedProviderId) ?? compatible[0] ?? null;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 min-h-[38px] max-w-[200px] sm:max-w-[250px] px-3.5 rounded-full border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#161822] hover:bg-slate-50 dark:hover:bg-[#1E2130] text-xs sm:text-sm font-medium text-slate-900 dark:text-white transition-colors"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="truncate">
          {active ? active.displayName : 'Select Model'}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 mt-2 w-72 max-w-[85vw] rounded-2xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#151722] shadow-2xl z-40 overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-white/[0.07] text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {mode === 'chat' ? 'Chat Mode Models' : 'Agent Mode Models'}
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            {compatible.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-slate-500 dark:text-slate-400">
                {onOpenAdmin
                  ? 'No active model for this mode. Add one in Admin Panel.'
                  : 'এই মোডের জন্য কোনো মডেল এখনো প্রস্তুত নয়।'}
              </div>
            ) : (
              compatible.map((provider) => {
                const isSelected = active?.id === provider.id;
                return (
                  <button
                    key={provider.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectProvider(provider.id);
                      setOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-white/[0.07] text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{provider.displayName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {provider.supportsChat && provider.supportsAgent
                          ? 'BINISTA AI · Chat & Agent'
                          : provider.supportsAgent
                          ? 'BINISTA AI · Agent'
                          : 'BINISTA AI · Chat'}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-4 h-4 text-slate-900 dark:text-[#C8F32B] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {onOpenAdmin && (
            <div className="border-t border-slate-100 dark:border-white/[0.07] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenAdmin();
                }}
                className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Admin Panel (Manage Models)</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
