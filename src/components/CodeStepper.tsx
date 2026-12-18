import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Terminal,
  Variable,
} from 'lucide-react';
import { CodeStepperSpec } from '../types';
import { playSoftTap } from '../lib/sounds';

interface CodeStepperProps {
  spec: CodeStepperSpec;
  soundEnabled?: boolean;
  compact?: boolean;
}

export const CodeStepper: React.FC<CodeStepperProps> = ({
  spec,
  soundEnabled = false,
  compact = false,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Reset when spec changes
  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [spec.id]);

  // Auto-advance timer when playing
  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= spec.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(spec.steps.length - 1, prev + 1));
    }, 1350);
    return () => window.clearTimeout(id);
  }, [isPlaying, stepIndex, spec.steps.length]);

  const totalSteps = spec.steps.length;
  const activeStep = spec.steps[Math.min(stepIndex, totalSteps - 1)];
  const lines = spec.code.split('\n');

  const handlePrev = () => {
    setIsPlaying(false);
    if (stepIndex > 0) {
      playSoftTap(soundEnabled);
      setStepIndex((s) => s - 1);
    }
  };

  const handleNext = () => {
    setIsPlaying(false);
    if (stepIndex < totalSteps - 1) {
      playSoftTap(soundEnabled);
      setStepIndex((s) => s + 1);
    }
  };

  const handleTogglePlay = () => {
    playSoftTap(soundEnabled);
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (stepIndex >= totalSteps - 1) {
        setStepIndex(0);
      }
      setIsPlaying(true);
    }
  };

  const handleReset = () => {
    playSoftTap(soundEnabled);
    setIsPlaying(false);
    setStepIndex(0);
  };

  return (
    <div className="rounded-[18px] border border-[#007AFF]/22 dark:border-[#0A84FF]/28 bg-white dark:bg-[#1C1C1E] overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
      {/* Header */}
      <div className="px-3.5 py-2.5 bg-[#007AFF]/[0.06] dark:bg-[#0A84FF]/[0.11] border-b border-[rgba(60,60,67,0.12)] dark:border-[rgba(255,255,255,0.08)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#007AFF] dark:bg-[#0A84FF] shrink-0" />
            <h4 className="text-[13px] font-bold text-black dark:text-white truncate">
              {spec.title}
            </h4>
          </div>
          {spec.subtitle && !compact && (
            <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D] truncate mt-0.5">
              {spec.subtitle}
            </p>
          )}
        </div>
        <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums px-2.5 py-0.5 rounded-full bg-white/90 dark:bg-[#2C2C2E] text-[#007AFF] dark:text-[#0A84FF] border border-[#007AFF]/15">
          Step {stepIndex + 1}/{totalSteps}
        </span>
      </div>

      {/* Code viewport with active line indicator */}
      <div className="code-scroll overflow-x-auto bg-[#F7F7FA] dark:bg-[#141416] py-2.5 px-2.5 border-b border-[rgba(60,60,67,0.1)] dark:border-[rgba(255,255,255,0.07)]">
        <pre className="font-mono text-[12px] leading-[1.75] m-0">
          {lines.map((lineText, idx) => {
            const isActive = activeStep?.line === idx;
            return (
              <div
                key={idx}
                className={`flex items-baseline gap-2 px-1.5 rounded-[7px] transition-colors duration-200 ${
                  isActive
                    ? 'bg-[#007AFF]/16 dark:bg-[#0A84FF]/24 text-black dark:text-white font-semibold'
                    : 'text-[#3A3A3C] dark:text-[#D1D1D6]'
                }`}
              >
                <span className="select-none w-4 text-center text-[11px] font-bold shrink-0">
                  {isActive ? (
                    <span className="text-[#007AFF] dark:text-[#0A84FF]">→</span>
                  ) : (
                    <span className="text-[#AEAEB2] dark:text-[#636366] font-normal tabular-nums">
                      {idx + 1}
                    </span>
                  )}
                </span>
                <span className="whitespace-pre">{lineText || ' '}</span>
              </div>
            );
          })}
        </pre>
      </div>

      {/* Step explanation bar */}
      <div className="px-3.5 py-2.5 bg-[#007AFF]/[0.05] dark:bg-[#0A84FF]/[0.08] border-b border-[rgba(60,60,67,0.1)] dark:border-[rgba(255,255,255,0.07)]">
        <p className="text-[12.5px] leading-[1.45] text-[#1C1C1E] dark:text-[#F2F2F7] font-medium">
          {activeStep?.explanation}
        </p>
      </div>

      {/* Live Variables & Output Inspector */}
      <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white dark:bg-[#1C1C1E]">
        {/* Variables box */}
        <div className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E]/70 p-2.5 border border-[rgba(60,60,67,0.08)] dark:border-white/5">
          <div className="flex items-center gap-1.5 mb-2">
            <Variable className="w-3.5 h-3.5 text-[#5856D6] dark:text-[#9E9BFF]" />
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
              Variables
            </span>
          </div>
          {activeStep && activeStep.variables.length > 0 ? (
            <div className="space-y-1.5">
              {activeStep.variables.map((v, idx) => (
                <div
                  key={`${v.name}-${v.scope || 'any'}-${idx}`}
                  className={`flex items-start justify-between gap-2 rounded-[9px] px-2 py-1.5 transition-colors ${
                    v.changed
                      ? 'bg-[#34C759]/14 dark:bg-[#30D158]/20 ring-1 ring-[#34C759]/30'
                      : 'bg-white dark:bg-[#1C1C1E]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[11.5px] font-bold text-black dark:text-white break-all">
                      {v.name}
                    </span>
                    {v.scope && (
                      <span
                        className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded-[5px] ${
                          v.scope === 'local'
                            ? 'bg-[#AF52DE]/15 text-[#8944AB] dark:text-[#BF5AF2]'
                            : 'bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF]'
                        }`}
                      >
                        {v.scope}
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0 max-w-[60%]">
                    <div className="font-mono text-[11.5px] font-semibold text-[#1C1C1E] dark:text-[#F2F2F7] break-all">
                      {v.value}
                    </div>
                    <div className="font-mono text-[9.5px] text-[#6E6E73] dark:text-[#98989D]">
                      {v.type}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11.5px] text-[#8E8E93] italic">No variables yet</p>
          )}
        </div>

        {/* Stdout box */}
        <div className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E]/70 p-2.5 border border-[rgba(60,60,67,0.08)] dark:border-white/5 flex flex-col">
          <div className="flex items-center gap-1.5 mb-2">
            <Terminal className="w-3.5 h-3.5 text-[#248A3D] dark:text-[#30D158]" />
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
              Output (stdout)
            </span>
          </div>
          <div className="flex-1 rounded-[9px] bg-[#1C1C1E] dark:bg-black/70 px-2.5 py-2 font-mono text-[11.5px] min-h-[54px] code-scroll overflow-x-auto">
            {activeStep && activeStep.output.length > 0 ? (
              activeStep.output.map((outLine, oIdx) => (
                <div
                  key={oIdx}
                  className="text-[#30D158] whitespace-pre leading-[1.55]"
                >
                  {outLine}
                </div>
              ))
            ) : (
              <span className="text-[#636366] italic">…waiting for print()</span>
            )}
          </div>
        </div>
      </div>

      {/* Transport Controls */}
      <div className="px-3 py-2.5 border-t border-[rgba(60,60,67,0.12)] dark:border-[rgba(255,255,255,0.08)] bg-[#F7F7FA] dark:bg-[#141416] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset trace"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white dark:bg-[#2C2C2E] border border-[rgba(60,60,67,0.12)] dark:border-white/10 text-[#6E6E73] dark:text-[#98989D] ios-press shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-full bg-white dark:bg-[#2C2C2E] border border-[rgba(60,60,67,0.12)] dark:border-white/10 text-[12.5px] font-semibold text-black dark:text-white disabled:opacity-35 ios-press"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-full bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[12.5px] font-semibold shadow-sm ios-press"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={stepIndex >= totalSteps - 1}
            className="inline-flex items-center gap-1 px-3 min-h-[38px] rounded-full bg-white dark:bg-[#2C2C2E] border border-[rgba(60,60,67,0.12)] dark:border-white/10 text-[12.5px] font-semibold text-black dark:text-white disabled:opacity-35 ios-press"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
