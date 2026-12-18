import React from 'react';
import { PanelRightClose, Sparkles, Terminal, Layers } from 'lucide-react';
import { CodeStepperSpec, RightDockTab, TutorContext } from '../types';
import { LESSON_STEPPERS } from '../data/steppers';
import { IOSSegmentedControl } from './IOSSegmentedControl';
import { PythonRunner } from './PythonRunner';
import { CodeStepper } from './CodeStepper';
import { AITutorSheet } from './AITutorSheet';

interface DesktopRightDockProps {
  open: boolean;
  activeTab: RightDockTab;
  onChangeTab: (tab: RightDockTab) => void;
  onClose: () => void;
  runnerCode: string;
  runnerTitle: string;
  onRunnerCodeChange: (next: string) => void;
  activeStepperSpec: CodeStepperSpec;
  onSelectStepperSpec: (spec: CodeStepperSpec) => void;
  tutorContext: TutorContext;
  onAskTutorWithCode: (code: string, title: string) => void;
  soundEnabled: boolean;
}

const ALL_BUILT_IN_STEPPERS: CodeStepperSpec[] = Object.values(LESSON_STEPPERS);

export const DesktopRightDock: React.FC<DesktopRightDockProps> = ({
  open,
  activeTab,
  onChangeTab,
  onClose,
  runnerCode,
  runnerTitle,
  onRunnerCodeChange,
  activeStepperSpec,
  onSelectStepperSpec,
  tutorContext,
  onAskTutorWithCode,
  soundEnabled,
}) => {
  if (!open) return null;

  return (
    <aside
      aria-label="PyPath Split Workspace Panel"
      className="w-[40%] max-w-[500px] min-w-[380px] shrink-0 h-full border-l border-black/[0.08] dark:border-white/[0.09] bg-[#F2F2F7] dark:bg-[#141416] flex flex-col overflow-hidden z-30 shadow-[-4px_0_24px_rgba(0,0,0,0.04)]"
    >
      {/* Top Dock Switcher Bar */}
      <div className="px-3.5 py-3 border-b border-black/[0.08] dark:border-white/[0.08] bg-white/85 dark:bg-[#1C1C1E]/90 backdrop-blur-lg flex items-center gap-2 shrink-0">
        <div className="flex-1 min-w-0">
          <IOSSegmentedControl
            size="sm"
            value={activeTab}
            onChange={onChangeTab}
            options={[
              { value: 'runner', label: 'Runner' },
              { value: 'visualizer', label: 'Visualizer' },
              { value: 'tutor', label: 'AI Tutor' },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse split panel"
          title="Hide Split Panel"
          className="w-8 h-8 rounded-full bg-[#E5E5EA]/80 dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#98989D] flex items-center justify-center hover:bg-[#D1D1D6] dark:hover:bg-[#3A3A3C] shrink-0 cursor-pointer"
        >
          <PanelRightClose className="w-4 h-4" />
        </button>
      </div>

      {/* Tab 1: Live Python 3 Runner */}
      {activeTab === 'runner' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-black dark:text-white">
              <Terminal className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#0A84FF]" />
              <span>Side-by-Side Python 3 Sandbox</span>
            </div>
            <button
              type="button"
              onClick={() => onAskTutorWithCode(runnerCode, runnerTitle)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[11px] font-semibold ios-press cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Explain Code</span>
            </button>
          </div>

          <PythonRunner
            title={runnerTitle}
            subtitle="Edit & run real Python 3 in WebAssembly"
            initialCode={runnerCode}
            code={runnerCode}
            onCodeChange={onRunnerCodeChange}
            minRows={10}
            showAskTutor={() => onAskTutorWithCode(runnerCode, runnerTitle)}
          />

          <div className="rounded-[14px] bg-white dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] p-3 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
              Quick Snippets
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: 'Float Trap',
                  code: 'print(0.1 + 0.2 == 0.3)\nprint(round(0.1 + 0.2, 1) == 0.3)\nprint(round(2.5), round(3.5))',
                },
                {
                  label: 'List Slice',
                  code: 'scores = [10, 20, 30, 40, 50]\nprint("Reversed:", scores[::-1])\nscores[1:3] = [99]\nprint("Mutated:", scores)',
                },
                {
                  label: 'Loops & def',
                  code: 'def apply_discount(prices, pct=10):\n    return [round(p * (1 - pct/100), 2) for p in prices]\n\nfor i, p in enumerate(apply_discount([25, 40, 80]), 1):\n    print(f"Item {i}: ${p}")',
                },
              ].map((snip) => (
                <button
                  key={snip.label}
                  type="button"
                  onClick={() => onRunnerCodeChange(snip.code)}
                  className="px-2.5 py-1 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[11.5px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/12 ios-press cursor-pointer"
                >
                  {snip.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Interactive Step-by-Step Visualizer */}
      {activeTab === 'visualizer' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-1.5 text-[12px] font-bold text-black dark:text-white">
              <Layers className="w-3.5 h-3.5 text-[#5856D6] dark:text-[#9E9BFF]" />
              <span>Memory &amp; Execution Visualizer</span>
            </div>
          </div>

          {/* Stepper Quick Picker */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {ALL_BUILT_IN_STEPPERS.map((spec) => {
              const selected = spec.id === activeStepperSpec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => onSelectStepperSpec(spec)}
                  className={`shrink-0 px-2.5 py-1 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                      : 'bg-white dark:bg-[#2C2C2E] text-[#3A3A3C] dark:text-[#D1D1D6] border border-black/8 dark:border-white/10'
                  }`}
                >
                  {spec.title.replace(/^Trace:\s*/i, '')}
                </button>
              );
            })}
          </div>

          <CodeStepper spec={activeStepperSpec} soundEnabled={soundEnabled} />

          <button
            type="button"
            onClick={() => {
              onRunnerCodeChange(activeStepperSpec.code);
              onChangeTab('runner');
            }}
            className="w-full min-h-[40px] rounded-[12px] bg-[#007AFF]/10 dark:bg-[#0A84FF]/18 text-[#007AFF] dark:text-[#64D2FF] text-[12.5px] font-semibold flex items-center justify-center gap-1.5 ios-press cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Open This Code in Live Python Runner</span>
          </button>
        </div>
      )}

      {/* Tab 3: Embedded Streaming AI Tutor */}
      {activeTab === 'tutor' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <AITutorSheet
            open={true}
            onClose={onClose}
            context={tutorContext}
            embedded
          />
        </div>
      )}
    </aside>
  );
};
