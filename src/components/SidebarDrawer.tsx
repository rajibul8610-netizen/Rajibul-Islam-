import { User as FirebaseUser } from 'firebase/auth';
import {
  Home,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ChatThread, PublicProviderInfo } from '../types/chat';
import { BinistaLogo } from './RobotMascot';

interface SidebarDrawerProps {
  user: FirebaseUser;
  threads: ChatThread[];
  activeThreadId: string | null;
  activeTab: 'welcome' | 'home' | 'chat' | 'settings' | 'admin';
  activeProvider: PublicProviderInfo | null;
  showAdmin?: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectThread: (id: string) => void;
  onNewChat: () => void;
  onDeleteThread: (id: string) => void;
  onSelectTab: (tab: 'welcome' | 'home' | 'chat' | 'settings' | 'admin') => void;
  onSignOut: () => void;
}

export function SidebarDrawer({
  user,
  threads,
  activeThreadId,
  activeTab,
  activeProvider,
  showAdmin = false,
  mobileOpen,
  onCloseMobile,
  onSelectThread,
  onNewChat,
  onDeleteThread,
  onSelectTab,
  onSignOut,
}: SidebarDrawerProps) {
  const [search, setSearch] = useState('');

  const filtered = threads.filter((t) =>
    t.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const displayName = user.displayName || user.email?.split('@')[0] || 'Google User';
  const initial = displayName.charAt(0).toUpperCase();

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0E1018] border-r border-slate-200 dark:border-white/[0.07]">
      {/* Brand & New Chat */}
      <div className="p-4 pt-safe border-b border-slate-100 dark:border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BinistaLogo size="sm" />
            <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate">
              BINISTA AI
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full min-h-[44px] px-4 rounded-full bg-slate-900 dark:bg-[#C8F32B] text-white dark:text-[#0A0B10] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>New Chat</span>
        </button>

        {threads.length > 3 && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats…"
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#161822] pl-9 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#C8F32B]"
            />
          </div>
        )}
      </div>

      {/* Primary View Links */}
      <div className="px-2.5 pt-2.5 space-y-1">
        <button
          type="button"
          onClick={() => {
            onSelectTab('home');
            onCloseMobile();
          }}
          className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'home'
              ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span>Home Hub</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTab('welcome');
            onCloseMobile();
          }}
          className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'welcome'
              ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>Welcome Screen</span>
        </button>
      </div>

      {/* Thread History */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        <div className="px-2 py-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Recent Chats
        </div>
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
            {threads.length === 0 ? 'No conversations yet' : 'No matching chats'}
          </div>
        ) : (
          filtered.map((thread) => {
            const isSelected = activeTab === 'chat' && thread.id === activeThreadId;
            return (
              <div
                key={thread.id}
                className={`group flex items-center rounded-xl transition-colors ${
                  isSelected
                    ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectThread(thread.id);
                    onCloseMobile();
                  }}
                  className="flex-1 min-h-[44px] px-3 py-2 flex items-center gap-2.5 text-left min-w-0"
                >
                  <MessageSquare className="w-4 h-4 shrink-0 opacity-60" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{thread.title}</div>
                    <div className="text-[11px] opacity-70 tabular-nums">
                      {thread.messages.length} messages
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteThread(thread.id)}
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-500 opacity-70 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
                  aria-label={`Delete ${thread.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Profile + Settings (+ Admin only for authorized admin email) + Sign Out */}
      <div className="p-3 pb-safe border-t border-slate-100 dark:border-white/[0.06] space-y-1.5">
        {showAdmin && (
          <button
            type="button"
            onClick={() => {
              onSelectTab('admin');
              onCloseMobile();
            }}
            className={`w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'admin'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10]'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>Admin Panel</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onSelectTab('settings');
            onCloseMobile();
          }}
          className={`w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'settings'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-[#0A0B10]'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>App Settings</span>
        </button>

        {/* Signed-in Google Profile Card + Sign Out */}
        <div className="pt-2 mt-1 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-white/[0.12] shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#C8F32B] text-[#0A0B10] font-bold text-xs flex items-center justify-center shrink-0">
                {initial}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onSignOut();
            }}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
            aria-label="Sign Out"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="px-2 text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {activeProvider ? `${activeProvider.displayName} · Active` : 'No model active'}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col h-full">
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-80 max-w-[85vw] h-full z-10">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
