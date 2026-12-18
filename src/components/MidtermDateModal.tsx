import React, { useState, useEffect } from 'react';
import { Calendar } from 'lucide-react';
import { IOSSheet } from './IOSSheet';
import { daysUntilDate } from '../lib/storage';

interface MidtermDateModalProps {
  open: boolean;
  onClose: () => void;
  currentDate: string;
  onSave: (nextDate: string) => void;
}

export const MidtermDateModal: React.FC<MidtermDateModalProps> = ({
  open,
  onClose,
  currentDate,
  onSave,
}) => {
  const [draft, setDraft] = useState(currentDate);

  useEffect(() => {
    setDraft(currentDate);
  }, [currentDate, open]);

  const previewDays = daysUntilDate(draft);

  const setOffsetDays = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    setDraft(iso);
  };

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="Target Study Goal Date"
      subtitle="Personalize your daily Python mastery or exam countdown"
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3">
          <label className="block text-[13px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
            Select Target Date
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full min-h-[46px] pl-10 pr-3.5 rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[15px] font-semibold text-black dark:text-white border border-black/8 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {[
              { label: 'In 7 days', days: 7 },
              { label: 'In 14 days', days: 14 },
              { label: 'In 30 days', days: 30 },
              { label: 'In 60 days', days: 60 },
            ].map((preset) => (
              <button
                key={preset.days}
                type="button"
                onClick={() => setOffsetDays(preset.days)}
                className="px-3 py-1.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] ios-press"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-[rgba(60,60,67,0.12)] dark:border-[rgba(84,84,88,0.4)] text-[13px] text-[#6E6E73] dark:text-[#98989D]">
            Countdown preview:{' '}
            <span className="font-bold text-black dark:text-white tabular-nums">
              {previewDays > 0
                ? `${previewDays} ${previewDays === 1 ? 'day' : 'days'} left`
                : previewDays === 0
                ? 'Target day is today — you got this!'
                : `${Math.abs(previewDays)} days past`}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (draft) onSave(draft);
            onClose();
          }}
          className="w-full min-h-[50px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[16px] font-semibold ios-press"
        >
          Save Target Date
        </button>
      </div>
    </IOSSheet>
  );
};
