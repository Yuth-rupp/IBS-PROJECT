import React from 'react';
import { Coffee, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { PomodoroState } from '../types';
import { IOSSheet } from './IOSSheet';
import { IOSSegmentedControl } from './IOSSegmentedControl';

interface PomodoroModalProps {
  open: boolean;
  onClose: () => void;
  state: PomodoroState;
  onToggleRun: () => void;
  onReset: () => void;
  onSwitchPhase: (phase: 'focus' | 'break') => void;
  onDismissComplete: () => void;
}

export function formatTimer(totalSec: number): string {
  const m = Math.floor(Math.max(0, totalSec) / 60);
  const s = Math.max(0, totalSec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PomodoroTrigger: React.FC<{
  state: PomodoroState;
  onClick: () => void;
}> = ({ state, onClick }) => {
  const isBreak = state.phase === 'break';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Pomodoro Study Timer"
      className={`inline-flex items-center gap-1 rounded-full min-h-[34px] px-2.5 text-[12px] font-semibold tabular-nums whitespace-nowrap shrink-0 ios-press ${
        state.justCompleted
          ? 'bg-[#34C759]/18 text-[#248A3D] dark:text-[#30D158]'
          : state.isRunning
          ? isBreak
            ? 'bg-[#34C759]/16 text-[#248A3D] dark:text-[#30D158]'
            : 'bg-[#007AFF]/14 text-[#007AFF] dark:bg-[#0A84FF]/22 dark:text-[#0A84FF]'
          : 'bg-black/6 dark:bg-white/10 text-black dark:text-white'
      }`}
    >
      {isBreak ? <Coffee className="w-3.5 h-3.5" /> : <Timer className="w-3.5 h-3.5" />}
      <span>{formatTimer(state.secondsLeft)}</span>
    </button>
  );
};

export const PomodoroModal: React.FC<PomodoroModalProps> = ({
  open,
  onClose,
  state,
  onToggleRun,
  onReset,
  onSwitchPhase,
  onDismissComplete,
}) => {
  const totalDuration = state.phase === 'focus' ? 25 * 60 : 5 * 60;
  const pct = Math.max(
    0,
    Math.min(100, ((totalDuration - state.secondsLeft) / totalDuration) * 100)
  );

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="Focus Timer"
      subtitle="25 min Pomodoro · stays active while you study"
    >
      <div className="space-y-4">
        <IOSSegmentedControl
          value={state.phase}
          onChange={onSwitchPhase}
          options={[
            { value: 'focus', label: 'Focus · 25m' },
            { value: 'break', label: 'Break · 5m' },
          ]}
        />

        {state.justCompleted && (
          <div className="rounded-[16px] bg-[#34C759]/14 dark:bg-[#30D158]/18 border border-[#34C759]/30 px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-[13px] font-medium text-[#1D7A34] dark:text-[#30D158]">
              {state.phase === 'break'
                ? 'Focus sprint complete! Enjoy a 5-minute break.'
                : 'Break done! Ready for the next Python sprint.'}
            </p>
            <button
              type="button"
              onClick={onDismissComplete}
              className="text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF] shrink-0"
            >
              Done
            </button>
          </div>
        )}

        <div className="ios-card px-5 py-6 text-center">
          <div className="font-mono text-[52px] font-bold tracking-tight text-black dark:text-white tabular-nums leading-none">
            {formatTimer(state.secondsLeft)}
          </div>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-2.5">
            {state.phase === 'focus' ? 'Active recall session' : 'Rest eyes & stretch'} ·{' '}
            <span className="tabular-nums font-semibold">{state.completedSessions}</span>{' '}
            completed today
          </p>
          <div className="mt-5 h-2 rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                state.phase === 'focus'
                  ? 'bg-[#007AFF] dark:bg-[#0A84FF]'
                  : 'bg-[#34C759] dark:bg-[#30D158]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleRun}
            className="flex-1 min-h-[50px] inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white font-semibold text-[16px] ios-press"
          >
            {state.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{state.isRunning ? 'Pause' : 'Start Focus'}</span>
          </button>
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset timer"
            className="min-h-[50px] px-4 inline-flex items-center justify-center gap-1.5 rounded-[14px] bg-white dark:bg-[#2C2C2E] text-black dark:text-white font-semibold text-[15px] border border-black/8 dark:border-white/10 ios-press"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </IOSSheet>
  );
};
