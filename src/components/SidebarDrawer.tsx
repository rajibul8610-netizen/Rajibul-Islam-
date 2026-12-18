import { MessageSquare, Plus, Search, Settings, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { isSettingsConfigured } from '../services/chatApi';
import { ApiSettings, ChatThread } from '../types/chat';

interface SidebarDrawerProps {
  threads: ChatThread[];
  activeThreadId: string | null;
  activeTab: 'chat' | 'settings';
  settings: ApiSettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectThread: (id: string) => void;
  onNewChat: () => void;
  onDeleteThread: (id: string) => void;
  onSelectTab: (tab: 'chat' | 'settings') => void;
}

export function SidebarDrawer({
  threads,
  activeThreadId,
  activeTab,
  settings,
  mobileOpen,
  onCloseMobile,
  onSelectThread,
  onNewChat,
  onDeleteThread,
  onSelectTab,
}: SidebarDrawerProps) {
  const [search, setSearch] = useState('');
  const configured = isSettingsConfigured(settings);

  const filtered = threads.filter((t) =>
    t.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-900 border-r border-slate-200 dark:border-zinc-800">
      {/* Brand & New Chat */}
      <div className="p-4 pt-safe border-b border-slate-100 dark:border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap">
            RelayChat
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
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
          className="w-full min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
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
              className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 pl-9 pr-3 text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
          </div>
        )}
      </div>

      {/* Thread History */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        {filtered.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-400 dark:text-zinc-500">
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
                    ? 'bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100'
                    : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800/50'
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
                  className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 opacity-70 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0"
                  aria-label={`Delete ${thread.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Settings Entry */}
      <div className="p-3 pb-safe border-t border-slate-100 dark:border-zinc-800 space-y-2">
        <button
          type="button"
          onClick={() => {
            onSelectTab('settings');
            onCloseMobile();
          }}
          className={`w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === 'settings'
              ? 'bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
              : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Settings</span>
        </button>

        <div className="px-2 text-[11px] text-slate-500 dark:text-zinc-400 truncate">
          {configured ? `${settings.model} · Custom API` : 'Endpoint not configured'}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col h-full">
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-80 max-w-[85vw] h-full z-10">{sidebarBody}</div>
        </div>
      )}
    </>
  );
}
