import React from 'react';
import {
  BookOpen,
  Cpu,
  ExternalLink,
  FileText,
  Github,
  Layers,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { IOSSheet } from './IOSSheet';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  onOpenCramSheet: () => void;
}

const ARCHITECTURE_ITEMS = [
  {
    icon: Layers,
    label: 'React 19 + TypeScript + Tailwind CSS',
    detail: 'Dual-class responsive architecture: iPhone Liquid Glass & Desktop 60/40 Split-View',
    color: 'text-[#007AFF] bg-[#007AFF]/12',
  },
  {
    icon: Cpu,
    label: 'Pyodide WebAssembly Python 3',
    detail: 'Lazy-loaded client-side CPython runtime with auto-graded assertion suites',
    color: 'text-[#34C759] bg-[#34C759]/12',
  },
  {
    icon: BookOpen,
    label: 'SM-2 Spaced Repetition & Active Recall',
    detail: '8 beginner-to-proficient modules, 75 flashcards, 94 diagnostic questions & step visualizers',
    color: 'text-[#FF9500] bg-[#FF9500]/12',
  },
  {
    icon: Sparkles,
    label: 'Context-Aware Gemini AI Tutor',
    detail: 'Streaming bilingual (EN / EN + ខ្មែរ) explanations, Vision paper grader & graceful offline fallback',
    color: 'text-[#5856D6] bg-[#5856D6]/12',
  },
  {
    icon: WifiOff,
    label: 'Offline-First PWA',
    detail: 'Installable web app with versioned localStorage persistence & JSON backup export/import',
    color: 'text-[#AF52DE] bg-[#AF52DE]/12',
  },
];

export const AboutModal: React.FC<AboutModalProps> = ({
  open,
  onClose,
  onOpenCramSheet,
}) => {
  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="About PyPath"
      subtitle="Interactive Python 3 Mastery Platform"
      maxWidthClass="max-w-[540px]"
    >
      <div className="space-y-4">
        {/* Creator Card */}
        <div className="rounded-[20px] p-4 bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.09]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#007AFF] dark:text-[#0A84FF]">
                Built By
              </p>
              <h3 className="text-[19px] font-extrabold text-black dark:text-white tracking-tight mt-0.5">
                You Phatyuth
              </h3>
              <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-1 leading-relaxed">
                Designed as a public, portfolio-grade interactive Python learning platform combining real in-browser execution, evidence-based spaced repetition, and optional English + ខ្មែរ bilingual support.
              </p>
            </div>
          </div>

          <div className="mt-3.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center gap-2">
            <a
              href="https://github.com/Yuth-rupp"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-[12px] bg-black dark:bg-white text-white dark:text-black text-[13px] font-bold ios-press"
            >
              <Github className="w-4 h-4" />
              <span>github.com/Yuth-rupp</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-75" />
            </a>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCramSheet();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-[12px] bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF] text-[13px] font-bold ios-press"
            >
              <FileText className="w-4 h-4" />
              <span>Reference Cram Sheet</span>
            </button>
          </div>
        </div>

        {/* Core Architecture */}
        <div>
          <p className="px-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
            Core Engineering Architecture
          </p>
          <div className="rounded-[20px] bg-white dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.09] divide-y divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
            {ARCHITECTURE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="px-3.5 py-3 flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 mt-0.5 ${item.color}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold text-black dark:text-white leading-snug">
                      {item.label}
                    </p>
                    <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </IOSSheet>
  );
};
