import React from 'react';

interface IOSGroupedListProps {
  header?: string;
  headerRight?: React.ReactNode;
  footer?: string;
  children: React.ReactNode;
  className?: string;
}

export const IOSGroupedList: React.FC<IOSGroupedListProps> = ({
  header,
  headerRight,
  footer,
  children,
  className = '',
}) => {
  return (
    <section className={className}>
      {(header || headerRight) && (
        <div className="flex items-center justify-between gap-2 px-4 mb-1.5">
          {header && (
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6E6E73] dark:text-[#98989D]">
              {header}
            </h2>
          )}
          {headerRight}
        </div>
      )}
      <div className="ios-card overflow-hidden divide-y divide-[rgba(60,60,67,0.14)] dark:divide-[rgba(84,84,88,0.45)]">
        {children}
      </div>
      {footer && (
        <p className="px-4 mt-1.5 text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-snug">
          {footer}
        </p>
      )}
    </section>
  );
};

interface IOSSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel: string;
}

export const IOSSwitch: React.FC<IOSSwitchProps> = ({ checked, onChange, ariaLabel }) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[31px] w-[51px] shrink-0 cursor-pointer items-center rounded-full p-[2px] transition-colors duration-200 ease-out focus:outline-none ${
        checked
          ? 'bg-[#34C759] dark:bg-[#30D158]'
          : 'bg-[#E5E5EA] dark:bg-[#39393D]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform duration-200 ease-out ${
          checked ? 'translate-x-[20px]' : 'translate-x-0'
        }`}
      />
    </button>
  );
};
