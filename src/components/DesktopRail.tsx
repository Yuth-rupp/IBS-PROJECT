import React from 'react';
import {
  BookOpen,
  CheckSquare,
  FileCode2,
  FileText,
  Flame,
  Home,
  Info,
  Layers,
  PanelRightClose,
  PanelRightOpen,
  Settings,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { AppTab } from '../types';

interface DesktopRailProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  dueCardsCount: number;
  mistakesCount: number;
  streakDays: number;
  isDemoMode: boolean;
  dockOpen: boolean;
  onToggleDock: () => void;
  onOpenCramSheet: () => void;
  onOpenAbout: () => void;
  onOpenSettings: () => void;
  onEnableIphonePreview: () => void;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'lessons', label: 'Lessons (1–8)', icon: BookOpen },
  { id: 'cards', label: 'Flashcards', icon: Layers },
  { id: 'lab', label: 'Code Lab & IDE', icon: Terminal },
  { id: 'notebooks', label: 'Notebooks (.ipynb)', icon: FileCode2 },
  { id: 'quiz', label: 'Quiz & Exam', icon: CheckSquare },
];

export const DesktopRail: React.FC<DesktopRailProps> = ({
  activeTab,
  onSelectTab,
  dueCardsCount,
  mistakesCount,
  streakDays,
  isDemoMode,
  dockOpen,
  onToggleDock,
  onOpenCramSheet,
  onOpenAbout,
  onOpenSettings,
  onEnableIphonePreview,
}) => {
  return (
    <aside
      aria-label="PyPath Navigation"
      className="w-[232px] shrink-0 h-full overflow-y-auto overscroll-none border-r border-black/[0.08] dark:border-white/[0.09] bg-white/85 dark:bg-[#141416]/90 backdrop-blur-xl flex flex-col justify-between p-3.5 select-none z-30"
    >
      <div className="space-y-5">
        {/* Brand Header */}
        <div className="px-2 pt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2.5 text-left min-w-0 group"
          >
            <div className="w-9 h-9 rounded-[11px] bg-gradient-to-br from-[#007AFF] via-[#3B6AF6] to-[#5856D6] text-white flex items-center justify-center shadow-sm shrink-0 group-hover:scale-[1.03] transition-transform">
              <Terminal className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-[17px] font-extrabold tracking-tight text-black dark:text-white leading-none">
                PyPath
              </div>
              <div className="text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D] mt-0.5 truncate">
                Python 3 Mastery
              </div>
            </div>
          </button>

          <span
            title={`${streakDays}-day study streak`}
            className="inline-flex items-center gap-1 px-2 h-[26px] rounded-full bg-[#FF9500]/14 dark:bg-[#FF9F0A]/20 text-[#C96B00] dark:text-[#FF9F0A] text-[11.5px] font-bold tabular-nums shrink-0"
          >
            <Flame className="w-3 h-3 fill-current" />
            {streakDays}
          </span>
        </div>

        {isDemoMode && (
          <div className="mx-1 px-2.5 py-1.5 rounded-[11px] bg-[#5856D6]/10 dark:bg-[#5E5CE6]/18 border border-[#5856D6]/20 flex items-center gap-1.5 text-[11px] font-semibold text-[#5856D6] dark:text-[#9E9BFF]">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="truncate">Portfolio Demo Mode</span>
          </div>
        )}

        {/* Primary Navigation */}
        <nav className="space-y-1">
          <div className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#8E8E93]">
            Learn
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge =
              item.id === 'cards' && dueCardsCount > 0
                ? dueCardsCount
                : item.id === 'quiz' && mistakesCount > 0
                ? mistakesCount
                : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full min-h-[40px] px-3 rounded-[12px] flex items-center justify-between gap-2 text-[13.5px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#007AFF]/12 dark:bg-[#0A84FF]/22 text-[#007AFF] dark:text-[#64D2FF]'
                    : 'text-[#3A3A3C] dark:text-[#D1D1D6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badge > 0 && (
                  <span
                    className={`min-w-[20px] h-[20px] px-1.5 rounded-full text-[10.5px] font-bold flex items-center justify-center tabular-nums ${
                      item.id === 'quiz'
                        ? 'bg-[#FF3B30]/15 text-[#D70015] dark:text-[#FF6961]'
                        : isActive
                        ? 'bg-[#007AFF] text-white'
                        : 'bg-black/[0.07] dark:bg-white/[0.12] text-[#6E6E73] dark:text-[#D1D1D6]'
                    }`}
                  >
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Workspace Tools */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#8E8E93]">
            Workspace
          </div>
          <button
            type="button"
            onClick={onToggleDock}
            className="w-full min-h-[38px] px-3 rounded-[12px] flex items-center gap-2.5 text-[13px] font-medium text-[#3A3A3C] dark:text-[#D1D1D6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {dockOpen ? (
              <PanelRightClose className="w-4 h-4 text-[#5856D6] dark:text-[#9E9BFF] shrink-0" />
            ) : (
              <PanelRightOpen className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF] shrink-0" />
            )}
            <span className="truncate">{dockOpen ? 'Hide Split Panel' : 'Open Split Panel'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCramSheet}
            className="w-full min-h-[38px] px-3 rounded-[12px] flex items-center gap-2.5 text-[13px] font-medium text-[#3A3A3C] dark:text-[#D1D1D6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#FF9500] dark:text-[#FF9F0A] shrink-0" />
            <span className="truncate">Reference Sheet</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full min-h-[38px] px-3 rounded-[12px] flex items-center gap-2.5 text-[13px] font-medium text-[#3A3A3C] dark:text-[#D1D1D6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#6E6E73] dark:text-[#98989D] shrink-0" />
            <span className="truncate">Settings &amp; Backup</span>
          </button>

          <button
            type="button"
            onClick={onEnableIphonePreview}
            className="w-full min-h-[38px] px-3 rounded-[12px] flex items-center gap-2.5 text-[13px] font-medium text-[#3A3A3C] dark:text-[#D1D1D6] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF] shrink-0" />
            <span className="truncate">iPhone Preview</span>
          </button>
        </div>
      </div>

      {/* Creator / About Footer */}
      <button
        type="button"
        onClick={onOpenAbout}
        className="w-full px-3 py-2.5 rounded-[14px] bg-[#F2F2F7] dark:bg-[#242426] hover:bg-[#E5E5EA] dark:hover:bg-[#2C2C2E] transition-colors flex items-center gap-2.5 text-left cursor-pointer"
      >
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
          YP
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold text-black dark:text-white truncate">
            About PyPath
          </div>
          <div className="text-[10.5px] text-[#6E6E73] dark:text-[#98989D] truncate">
            Built by You Phatyuth
          </div>
        </div>
        <Info className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" />
      </button>
    </aside>
  );
};
