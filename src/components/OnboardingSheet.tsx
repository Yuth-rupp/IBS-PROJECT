import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Play,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { ModuleId } from '../types';
import { IOSSheet } from './IOSSheet';
import { CodeBlock } from './CodeBlock';

interface PlacementQ {
  id: string;
  targetModule: ModuleId;
  prompt: string;
  code?: string;
  options: string[];
  correctIndex: number;
}

const PLACEMENT_QUESTIONS: PlacementQ[] = [
  {
    id: 'pl-1',
    targetModule: 1,
    prompt: 'What does `print(10 == "10")` output in Python 3?',
    options: ['True', 'False', 'TypeError', '10'],
    correctIndex: 1,
  },
  {
    id: 'pl-2',
    targetModule: 4,
    prompt: 'Using Python 3 Banker’s rounding, what is `round(2.5)`?',
    options: ['3', '2', '2.5', '2.0'],
    correctIndex: 1,
  },
  {
    id: 'pl-3',
    targetModule: 5,
    prompt: 'Given `s = "PyPath!"`, what does `s[:2] + s[-1]` evaluate to?',
    options: ['"Py!"', '"PyP!"', '"Py!" with space', '"y!"'],
    correctIndex: 0,
  },
  {
    id: 'pl-4',
    targetModule: 7,
    prompt: 'After `a = [1, 2, 3]; b = a; b.pop()`, what is `len(a)`?',
    options: ['3', '2', '1', 'NameError'],
    correctIndex: 1,
  },
  {
    id: 'pl-5',
    targetModule: 8,
    prompt: 'What is `res` after running this function?',
    code: `def greet(name):\n    print("Hi", name)\n\nres = greet("Maya")`,
    options: ['"Hi Maya"', 'None', 'True', 'NameError'],
    correctIndex: 1,
  },
];

interface OnboardingSheetProps {
  open: boolean;
  onClose: () => void;
  onStartModule: (moduleId: ModuleId) => void;
  onLoadDemoMode: () => void;
}

export const OnboardingSheet: React.FC<OnboardingSheetProps> = ({
  open,
  onClose,
  onStartModule,
  onLoadDemoMode,
}) => {
  const [step, setStep] = useState<'welcome' | 'placement' | 'result'>('welcome');
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  const handlePickOption = (optIdx: number) => {
    const next = [...answers, optIdx];
    setAnswers(next);
    if (qIdx + 1 < PLACEMENT_QUESTIONS.length) {
      setQIdx(qIdx + 1);
    } else {
      setStep('result');
    }
  };

  const resetPlacement = () => {
    setQIdx(0);
    setAnswers([]);
    setStep('placement');
  };

  const score = answers.reduce(
    (acc, ans, i) => acc + (ans === PLACEMENT_QUESTIONS[i]?.correctIndex ? 1 : 0),
    0
  );

  const recommendedModule: ModuleId =
    score <= 1 ? 1 : score === 2 ? 4 : score === 3 ? 5 : score === 4 ? 7 : 8;

  const recommendedLabel: Record<ModuleId, string> = {
    1: 'Module 1 · Syntax, Comments & Output',
    4: 'Module 4 · Numbers, Rounding & Precedence',
    5: 'Module 5 · Strings, Slicing & Methods',
    7: 'Module 7 · Lists, Comprehensions & Control Flow',
    8: 'Module 8 · Loops & Functions',
  };

  const currentQ = PLACEMENT_QUESTIONS[qIdx];

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title={step === 'welcome' ? 'Welcome to PyPath' : step === 'placement' ? '5-Question Placement Check' : 'Your Recommended Path'}
      subtitle={
        step === 'welcome'
          ? 'Interactive Python 3 Mastery · Learn from zero or jump straight in'
          : step === 'placement'
          ? `Question ${qIdx + 1} of ${PLACEMENT_QUESTIONS.length}`
          : 'Based on your quick diagnostic check'
      }
      maxWidthClass="max-w-[520px]"
    >
      {step === 'welcome' && (
        <div className="space-y-4">
          <div className="rounded-[20px] p-4 bg-gradient-to-br from-[#007AFF]/10 via-[#5856D6]/8 to-transparent border border-[#007AFF]/20">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[14px] bg-[#007AFF] text-white flex items-center justify-center shadow-sm shrink-0">
                <Terminal className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-[16px] font-extrabold text-black dark:text-white tracking-tight">
                  Run real Python 3 right in your browser
                </h3>
                <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-relaxed">
                  8 progressive modules, live WebAssembly execution, step-by-step variable visualizers, SM-2 flashcards, and optional English + ខ្មែរ notes.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {/* Option 1 */}
            <button
              type="button"
              onClick={() => onStartModule(1)}
              className="w-full text-left rounded-[18px] p-4 bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:border-[#007AFF]/50 transition-colors ios-press flex items-center gap-3.5"
            >
              <div className="w-10 h-10 rounded-[12px] bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] font-bold text-black dark:text-white">
                  Start Learning from Module 1
                </p>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                  Beginner guided path — zero prior coding experience needed
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#8E8E93] shrink-0" />
            </button>

            {/* Option 2 */}
            <button
              type="button"
              onClick={resetPlacement}
              className="w-full text-left rounded-[18px] p-4 bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:border-[#5856D6]/50 transition-colors ios-press flex items-center gap-3.5"
            >
              <div className="w-10 h-10 rounded-[12px] bg-[#5856D6]/12 text-[#5856D6] dark:text-[#9E9BFF] flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] font-bold text-black dark:text-white">
                  Take a 5-Question Placement Check
                </p>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                  Find your exact starting module in under 60 seconds
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#8E8E93] shrink-0" />
            </button>

            {/* Option 3 */}
            <button
              type="button"
              onClick={onLoadDemoMode}
              className="w-full text-left rounded-[18px] p-4 bg-[#34C759]/10 border border-[#34C759]/30 hover:bg-[#34C759]/15 transition-colors ios-press flex items-center gap-3.5"
            >
              <div className="w-10 h-10 rounded-[12px] bg-[#34C759] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14.5px] font-bold text-black dark:text-white">
                  Preview with Demo Progress
                </p>
                <p className="text-[12px] text-[#1D7A34] dark:text-[#A7F3D0] mt-0.5">
                  Instant 7-day streak, SM-2 intervals, skill diagnostics & Mistake Bank
                </p>
              </div>
              <Play className="w-4 h-4 text-[#34C759] fill-current shrink-0" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 text-[13px] font-semibold text-[#6E6E73] dark:text-[#98989D] hover:text-black dark:hover:text-white"
          >
            Skip for now and explore dashboard
          </button>
        </div>
      )}

      {step === 'placement' && currentQ && (
        <div className="space-y-4">
          <div className="h-1.5 rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#5856D6] transition-all duration-300"
              style={{ width: `${((qIdx + 1) / PLACEMENT_QUESTIONS.length) * 100}%` }}
            />
          </div>

          <p className="text-[15px] font-bold text-black dark:text-white leading-snug">
            {currentQ.prompt}
          </p>

          {currentQ.code && <CodeBlock code={currentQ.code} compact />}

          <div className="space-y-2">
            {currentQ.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePickOption(idx)}
                className="w-full text-left px-4 py-3 min-h-[46px] rounded-[14px] bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.1] hover:border-[#007AFF] text-[13.5px] font-medium font-mono text-black dark:text-white ios-press flex items-center gap-3"
              >
                <span className="w-6 h-6 rounded-full bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center text-[11px] font-sans font-bold text-[#6E6E73] dark:text-[#D1D1D6] shrink-0">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span>{opt}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'result' && (
        <div className="space-y-4 text-center py-2">
          <div className="w-14 h-14 rounded-full bg-[#34C759]/15 text-[#34C759] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-[12px] font-bold uppercase tracking-wider text-[#5856D6] dark:text-[#9E9BFF]">
              Placement Score · {score}/{PLACEMENT_QUESTIONS.length}
            </p>
            <h3 className="text-[20px] font-extrabold text-black dark:text-white mt-1">
              {recommendedLabel[recommendedModule]}
            </h3>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1.5 max-w-[380px] mx-auto leading-relaxed">
              {score === 5
                ? 'Strong Python fundamentals! Jump straight into Module 8 (Loops & Functions) and test yourself in the Pyodide Coding Lab.'
                : score >= 3
                ? 'Great baseline! You know core syntax and types — sharpen your edge cases starting here.'
                : 'Starting from the ground up is the fastest way to build rock-solid intuition. Every lesson includes interactive live Python snippets.'}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => onStartModule(recommendedModule)}
              className="w-full py-3.5 rounded-[14px] bg-[#007AFF] text-white text-[15px] font-bold ios-press"
            >
              Launch Module {recommendedModule}
            </button>
            <button
              type="button"
              onClick={onLoadDemoMode}
              className="w-full py-2.5 rounded-[14px] bg-[#E5E5EA] dark:bg-[#2C2C2E] text-black dark:text-white text-[13.5px] font-semibold ios-press"
            >
              Or preview with Demo Progress
            </button>
          </div>
        </div>
      )}
    </IOSSheet>
  );
};
