import React from 'react';
import { Home, BookOpen, Layers, Terminal, ClipboardCheck } from 'lucide-react';
import { AppTab } from '../types';

interface LiquidGlassTabBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  dueCardsCount: number;
  mistakesCount: number;
  contained?: boolean;
}

const TABS: {
  id: AppTab;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'lessons', label: 'Lessons', Icon: BookOpen },
  { id: 'cards', label: 'Cards', Icon: Layers },
  { id: 'lab', label: 'Lab', Icon: Terminal },
  { id: 'quiz', label: 'Quiz', Icon: ClipboardCheck },
];

export const LiquidGlassTabBar: React.FC<LiquidGlassTabBarProps> = ({
  activeTab,
  onSelectTab,
  dueCardsCount,
  mistakesCount,
  contained = false,
}) => {
  return (
    <div
      className={`${
        contained ? 'absolute bottom-0 inset-x-0' : 'fixed bottom-0 inset-x-0'
      } z-40 pointer-events-none flex justify-center px-3 pb-safe pt-2`}
    >
      <nav
        aria-label="Primary navigation"
        className="pointer-events-auto liquid-glass w-full max-w-[410px] rounded-full px-1.5 py-1.5 grid grid-cols-5 items-center"
      >
        {TABS.map(({ id, label, Icon }) => {
          const isActive =
            activeTab === id || (id === 'lab' && activeTab === 'notebooks');
          const badgeCount =
            id === 'cards' ? dueCardsCount : id === 'quiz' ? mistakesCount : 0;

          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-full transition-all duration-200 ios-press ${
                isActive
                  ? 'bg-[#007AFF]/14 dark:bg-[#0A84FF]/22 text-[#007AFF] dark:text-[#0A84FF]'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-black dark:hover:text-white'
              }`}
            >
              <span className="relative">
                <Icon
                  className={`w-[21px] h-[21px] ${
                    isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'
                  }`}
                />
                {badgeCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#FF3B30] dark:bg-[#FF453A] text-white text-[9.5px] font-bold flex items-center justify-center leading-none shadow-sm">
                    {badgeCount > 99 ? '99+' : badgeCount}
                  </span>
                )}
              </span>
              <span
                className={`mt-0.5 text-[10px] leading-none tracking-[-0.01em] ${
                  isActive ? 'font-bold' : 'font-medium'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
