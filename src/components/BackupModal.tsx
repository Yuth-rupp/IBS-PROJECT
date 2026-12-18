import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Compass,
  Download,
  FolderSync,
  Info,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { StudyState, ThemeMode, ViewportPreviewMode } from '../types';
import { validateImportedState } from '../lib/storage';
import { playFlipSound } from '../lib/sounds';
import { IOSSheet } from './IOSSheet';
import { IOSSegmentedControl } from './IOSSegmentedControl';
import { IOSGroupedList, IOSSwitch } from './IOSGroupedList';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  state: StudyState;
  onImportState: (next: StudyState) => void;
  onResetAll: () => void;
  onToggleDemoMode: (enabled: boolean) => void;
  onOpenOnboarding: () => void;
  onOpenAbout: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onToggleKhmerHints: (enabled: boolean) => void;
  onToggleSound: (enabled: boolean) => void;
  onToggleCalmMotion: (enabled: boolean) => void;
  onRestoreSamples: () => Promise<void>;
  previewMode: ViewportPreviewMode;
  onChangePreviewMode: (mode: ViewportPreviewMode) => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  open,
  onClose,
  state,
  onImportState,
  onResetAll,
  onToggleDemoMode,
  onOpenOnboarding,
  onOpenAbout,
  onChangeTheme,
  onToggleKhmerHints,
  onToggleSound,
  onToggleCalmMotion,
  onRestoreSamples,
  previewMode,
  onChangePreviewMode,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [restoringSamples, setRestoringSamples] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [resetSheetStep, setResetSheetStep] = useState<0 | 1 | 2>(0);

  const handleExport = () => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pypath-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setFeedback({ kind: 'ok', msg: 'PyPath backup JSON downloaded to your device.' });
  };

  const applyImport = (raw: string) => {
    const res = validateImportedState(raw);
    if (!res.ok) {
      setFeedback({ kind: 'err', msg: res.error });
      return;
    }
    onImportState(res.state);
    setPasteText('');
    setShowPasteBox(false);
    setFeedback({ kind: 'ok', msg: 'Study progress restored successfully!' });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyImport(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <>
      <IOSSheet
        open={open}
        onClose={() => {
          setFeedback(null);
          onClose();
        }}
        title="Settings & Backup"
        subtitle="Appearance, Demo Mode, Khmer helper & local progress"
      >
        <div className="space-y-5">
          {feedback && (
            <div
              className={`rounded-[14px] px-3.5 py-2.5 text-[13px] flex items-start gap-2 ${
                feedback.kind === 'ok'
                  ? 'bg-[#34C759]/14 text-[#1D7A34] dark:text-[#30D158]'
                  : 'bg-[#FF3B30]/14 text-[#D70015] dark:text-[#FF6961]'
              }`}
            >
              {feedback.kind === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.msg}</span>
            </div>
          )}

          {/* Appearance */}
          <IOSGroupedList header="Appearance">
            <div className="p-3.5 space-y-2.5">
              <div className="text-[14px] font-medium text-black dark:text-white">Theme</div>
              <IOSSegmentedControl
                value={state.theme}
                onChange={onChangeTheme}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'OLED Dark' },
                ]}
              />
            </div>

            {/* Desktop viewport preview switcher */}
            <div className="hidden md:flex items-center justify-between gap-3 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-black dark:text-white flex items-center gap-1.5">
                  {previewMode === 'iphone' ? (
                    <Smartphone className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
                  ) : (
                    <Maximize2 className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
                  )}
                  iPhone Frame Preview
                </div>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                  Simulate 402px iPhone viewport on desktop
                </p>
              </div>
              <IOSSwitch
                checked={previewMode === 'iphone'}
                onChange={(v) => onChangePreviewMode(v ? 'iphone' : 'responsive')}
                ariaLabel="Toggle iPhone Frame Preview"
              />
            </div>
          </IOSGroupedList>

          {/* Language & Tactile Feedback */}
          <IOSGroupedList
            header="Language & Tactile Feedback"
            footer="Khmer hints expand automatically on flashcards & lessons. Tactile sounds play subtle chimes on flips, answers, and timer completion."
          >
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-black dark:text-white">
                  Show Khmer hints by default
                </div>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] khmer-text">
                  បង្ហាញពន្យល់ភាសាខ្មែរដោយស្វ័យប្រវត្តិ
                </p>
              </div>
              <IOSSwitch
                checked={state.showKhmerHintsByDefault}
                onChange={onToggleKhmerHints}
                ariaLabel="Show Khmer hints by default"
              />
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-black dark:text-white flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
                  Tactile Study Sounds
                </div>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                  Subtle card flip, correct chime &amp; Pomodoro bell
                </p>
              </div>
              <IOSSwitch
                checked={state.soundEnabled}
                onChange={(enabled) => {
                  onToggleSound(enabled);
                  if (enabled) playFlipSound(true);
                }}
                ariaLabel="Toggle tactile study sounds"
              />
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-black dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#34C759] dark:text-[#30D158]" />
                  Calm / Reduced Motion
                </div>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                  Steady scrolling &amp; crisp 150ms transitions (recommended on iPhone)
                </p>
              </div>
              <IOSSwitch
                checked={state.calmMotion !== false}
                onChange={onToggleCalmMotion}
                ariaLabel="Toggle Calm Reduced Motion"
              />
            </div>
          </IOSGroupedList>

          {/* Workspace Files Recovery */}
          <IOSGroupedList
            header="Code IDE &amp; Notebooks Workspace"
            footer="Your workspace starts completely empty until you upload or create files. Tap above only if you want to load optional starter scripts, notebooks, and sample_sales.csv."
          >
            <button
              type="button"
              disabled={restoringSamples}
              onClick={async () => {
                setRestoringSamples(true);
                try {
                  await onRestoreSamples();
                  setFeedback({
                    kind: 'ok',
                    msg: 'Optional sample notebooks, scripts, and sample_sales.csv have been loaded.',
                  });
                } finally {
                  setRestoringSamples(false);
                }
              }}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 text-left active:bg-black/5 dark:active:bg-white/5 disabled:opacity-50"
            >
              <span className="flex items-center gap-2.5 text-[15px] font-medium text-[#007AFF] dark:text-[#0A84FF]">
                <FolderSync className="w-4 h-4" />
                {restoringSamples ? 'Loading Sample Files…' : 'Load Optional Sample Files'}
              </span>
            </button>
          </IOSGroupedList>

          {/* Demo Mode, Placement & About */}
          <IOSGroupedList
            header="Demo Mode & Platform"
            footer="Toggle Demo Mode to preview a populated 7-day learner dashboard with SM-2 intervals, mastery scores, and skill diagnostics—or turn it off for a clean slate."
          >
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div className="min-w-0">
                <div className="text-[14px] font-medium text-black dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#5856D6] dark:text-[#9E9BFF]" />
                  Demo Mode (Portfolio Preview)
                </div>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                  {state.isDemoMode
                    ? 'Active — turn off to reset to blank progress'
                    : 'Load realistic 7-day progress across Modules 1–8'}
                </p>
              </div>
              <IOSSwitch
                checked={state.isDemoMode}
                onChange={(enabled) => {
                  onToggleDemoMode(enabled);
                  setFeedback({
                    kind: 'ok',
                    msg: enabled
                      ? 'Demo Mode loaded with 7-day streak & realistic mastery.'
                      : 'Demo Mode cleared — fresh slate ready.',
                  });
                }}
                ariaLabel="Toggle Demo Mode"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOnboarding();
              }}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left active:bg-black/5 dark:active:bg-white/5"
            >
              <span className="flex items-center gap-2.5 text-[14.5px] font-medium text-black dark:text-white">
                <Compass className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
                Placement Check &amp; Welcome Guide
              </span>
              <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A]" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAbout();
              }}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left active:bg-black/5 dark:active:bg-white/5"
            >
              <span className="flex items-center gap-2.5 text-[14.5px] font-medium text-black dark:text-white">
                <Info className="w-4 h-4 text-[#5856D6] dark:text-[#9E9BFF]" />
                About PyPath &amp; Creator
              </span>
              <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A]" />
            </button>
          </IOSGroupedList>

          {/* Backup & Restore */}
          <IOSGroupedList
            header="Progress Backup (JSON)"
            footer={`Saved locally · ${state.totalReviews} SM-2 reviews · ${state.completedPlaygroundIds.length} playground challenges · ${state.quizHistory.length} quizzes · ${state.customModules.length} imported notebooks.`}
          >
            <button
              type="button"
              onClick={handleExport}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 text-left active:bg-black/5 dark:active:bg-white/5"
            >
              <span className="flex items-center gap-2.5 text-[15px] font-medium text-[#007AFF] dark:text-[#0A84FF]">
                <Download className="w-4 h-4" />
                Export Progress JSON
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-3.5 text-left active:bg-black/5 dark:active:bg-white/5"
            >
              <span className="flex items-center gap-2.5 text-[15px] font-medium text-[#007AFF] dark:text-[#0A84FF]">
                <Upload className="w-4 h-4" />
                Import Backup File
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="px-3.5 py-3">
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]"
              >
                {showPasteBox ? 'Hide JSON paste box' : 'Or paste JSON text manually'}
              </button>
              {showPasteBox && (
                <div className="mt-2.5 space-y-2">
                  <textarea
                    rows={3}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder='{"version": 2, ...}'
                    className="w-full rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] border border-black/8 dark:border-white/10 p-2.5 font-mono text-[16px] sm:text-[12px] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
                  />
                  <button
                    type="button"
                    disabled={!pasteText.trim()}
                    onClick={() => applyImport(pasteText)}
                    className="w-full min-h-[42px] rounded-[12px] bg-[#007AFF] dark:bg-[#0A84FF] disabled:opacity-40 text-white text-[14px] font-semibold ios-press"
                  >
                    Restore from Pasted JSON
                  </button>
                </div>
              )}
            </div>
          </IOSGroupedList>

          {/* Danger Zone */}
          <IOSGroupedList>
            <button
              type="button"
              onClick={() => setResetSheetStep(1)}
              className="w-full flex items-center justify-center gap-2 px-4 py-3.5 text-[15px] font-semibold text-[#FF3B30] dark:text-[#FF453A] active:bg-[#FF3B30]/10"
            >
              <RotateCcw className="w-4 h-4" />
              Reset All Study Progress
            </button>
          </IOSGroupedList>
        </div>
      </IOSSheet>

      {/* 2-Step Native iOS Action Sheet Reset Confirmation */}
      <IOSSheet
        open={resetSheetStep === 1}
        onClose={() => setResetSheetStep(0)}
        variant="action"
        title="Reset All Study Progress?"
        subtitle="This will clear your streak, SM-2 flashcard history, Playground & Lab drills, and quiz scores. Export a JSON backup first if you want a copy."
      >
        <button
          type="button"
          onClick={() => setResetSheetStep(2)}
          className="w-full min-h-[54px] text-[17px] font-semibold text-[#FF3B30] dark:text-[#FF453A] active:bg-black/5 dark:active:bg-white/5"
        >
          Continue to Reset
        </button>
      </IOSSheet>

      <IOSSheet
        open={resetSheetStep === 2}
        onClose={() => setResetSheetStep(0)}
        variant="action"
        title="Final Confirmation"
        subtitle="Are you sure? All local PyPath progress will be permanently erased."
      >
        <button
          type="button"
          onClick={() => {
            onResetAll();
            setResetSheetStep(0);
            setFeedback({ kind: 'ok', msg: 'All progress has been reset cleanly.' });
          }}
          className="w-full min-h-[54px] text-[17px] font-bold text-[#FF3B30] dark:text-[#FF453A] active:bg-black/5 dark:active:bg-white/5"
        >
          Erase All Progress Now
        </button>
      </IOSSheet>
    </>
  );
};
