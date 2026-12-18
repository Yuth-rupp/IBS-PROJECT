import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface IOSSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  variant?: 'sheet' | 'action';
  headerRight?: React.ReactNode;
  noPadding?: boolean;
}

let openSheetCount = 0;

export const IOSSheet: React.FC<IOSSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-[440px]',
  variant = 'sheet',
  headerRight,
  noPadding = false,
}) => {
  useEffect(() => {
    if (!open) return;
    openSheetCount += 1;
    document.body.classList.add('sheet-scroll-locked');

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      openSheetCount = Math.max(0, openSheetCount - 1);
      if (openSheetCount === 0) {
        document.body.classList.remove('sheet-scroll-locked');
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  if (variant === 'action') {
    return (
      <div
        className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 p-3 pb-safe backdrop-blur-[3px]"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className={`w-full ${maxWidthClass} animate-ios-sheet space-y-2.5`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="overflow-hidden rounded-[20px] bg-white/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl shadow-2xl border border-black/5 dark:border-white/10">
            {(title || subtitle) && (
              <div className="px-5 py-3.5 text-center border-b border-[rgba(60,60,67,0.16)] dark:border-[rgba(84,84,88,0.45)]">
                {title && (
                  <p className="text-[13px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                    {title}
                  </p>
                )}
                {subtitle && (
                  <p className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-snug">
                    {subtitle}
                  </p>
                )}
              </div>
            )}
            {children}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[54px] rounded-[16px] bg-white dark:bg-[#1C1C1E] text-[17px] font-semibold text-[#007AFF] dark:text-[#0A84FF] shadow-lg active:bg-[#E5E5EA] dark:active:bg-[#2C2C2E] ios-press"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[3px] sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} animate-ios-sheet rounded-t-[28px] sm:rounded-[28px] bg-[#F2F2F7] dark:bg-[#1C1C1E] border-t sm:border border-black/10 dark:border-white/12 shadow-2xl ${
          noPadding ? 'h-[86vh] max-h-[700px]' : 'max-h-[90vh]'
        } flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag-handle grabber pill */}
        <div className="flex justify-center pt-2.5 pb-1 shrink-0 bg-[#F2F2F7] dark:bg-[#1C1C1E]">
          <div className="w-9 h-1 rounded-full bg-black/20 dark:bg-white/25" />
        </div>

        {(title || headerRight) && (
          <div className="flex items-center justify-between gap-3 px-4 pt-1 pb-3 border-b border-[rgba(60,60,67,0.14)] dark:border-[rgba(84,84,88,0.4)] shrink-0">
            <div className="min-w-0">
              {title && (
                <h3 className="text-[17px] font-bold tracking-tight text-black dark:text-white truncate">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] active:opacity-70"
              >
                <X className="w-4 h-4 stroke-[2.2]" />
              </button>
            </div>
          </div>
        )}

        <div
          className={`flex-1 min-h-0 ${
            noPadding
              ? 'flex flex-col overflow-hidden'
              : 'overflow-y-auto overscroll-contain px-4 py-4 pb-safe'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
