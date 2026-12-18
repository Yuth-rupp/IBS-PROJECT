import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  badge?: string | number;
}

interface IOSSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}

export function IOSSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className = '',
}: IOSSegmentedControlProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const count = Math.max(1, options.length);

  return (
    <div
      className={`relative grid p-[3px] rounded-[12px] bg-[#E5E5EA]/90 dark:bg-[#2C2C2E] select-none ${className}`}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      role="tablist"
    >
      {/* Sliding iOS thumb */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[3px] bottom-[3px] rounded-[9.5px] bg-white dark:bg-[#3A3A3C] shadow-[0_2px_6px_rgba(0,0,0,0.12),0_0.5px_1px_rgba(0,0,0,0.08)] transition-transform duration-200 ease-out"
        style={{
          width: `calc((100% - 6px) / ${count})`,
          transform: `translateX(calc(${activeIndex * 100}%))`,
          left: '3px',
        }}
      />

      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(option.value)}
            className={`relative z-10 flex items-center justify-center gap-1 rounded-[9.5px] font-semibold transition-colors whitespace-nowrap px-1.5 ${
              size === 'sm' ? 'min-h-[32px] text-[12px]' : 'min-h-[36px] text-[13px]'
            } ${
              isActive
                ? 'text-black dark:text-white'
                : 'text-[#6E6E73] dark:text-[#98989D] hover:text-black dark:hover:text-white'
            }`}
          >
            <span className="truncate">{option.label}</span>
            {option.badge !== undefined && (
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                  isActive
                    ? 'bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]'
                    : 'bg-black/8 dark:bg-white/10 text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                {option.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
