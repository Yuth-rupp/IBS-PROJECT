import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Bug,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Eye,
  FilePenLine,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  BugHuntDrill,
  FillOrderDrill,
  LabMode,
  PaperGradeRecord,
  PaperPracticeDrill,
  PlaygroundExercise,
  PredictOutputDrill,
  StudyState,
  TutorContext,
} from '../types';
import {
  BUG_HUNT_DRILLS,
  FILL_ORDER_DRILLS,
  PAPER_PRACTICE_DRILLS,
  PLAYGROUND_EXERCISES,
  PREDICT_DRILLS,
} from '../data/codeLab';
import { buildLabStepperSpec } from '../data/steppers';
import { compressImageToBase64, gradeHandwrittenPaper } from '../lib/aiServices';
import { playCorrectChime, playSoftTap } from '../lib/sounds';
import { CodeBlock } from './CodeBlock';
import { CodeStepper } from './CodeStepper';
import { PythonRunner } from './PythonRunner';
import { CodeIDEView } from './CodeIDEView';
import { WorkspaceErrorBoundary } from './WorkspaceErrorBoundary';
import { IOSSheet } from './IOSSheet';
import { IOSSwitch } from './IOSGroupedList';

interface LabViewProps {
  state: StudyState;
  soundEnabled: boolean;
  launchMode?: { mode: LabMode; nonce: number } | null;
  onCompleteDrill: (drillId: string) => void;
  onCompletePlayground: (exerciseId: string) => void;
  onSavePaperGrade: (record: PaperGradeRecord) => void;
  onAskTutor: (ctx: TutorContext) => void;
  onSendToSplitPane?: (code: string, title?: string) => void;
  onOpenNotebooks?: () => void;
  onOpenSmartImport?: () => void;
  selectedScriptRequest?: { scriptId: string; autoRun?: boolean; nonce: number } | null;
}

export const LabView: React.FC<LabViewProps> = ({
  state,
  soundEnabled,
  launchMode,
  onCompleteDrill,
  onCompletePlayground,
  onSavePaperGrade,
  onAskTutor,
  onSendToSplitPane,
  onOpenNotebooks,
  onOpenSmartImport,
  selectedScriptRequest,
}) => {
  const [mode, setMode] = useState<LabMode>(() => {
    try {
      const saved = localStorage.getItem('pypath_lab_mode_v1') as LabMode | null;
      if (
        saved &&
        ['ide', 'playground', 'predict', 'bughunt', 'fillorder', 'paper'].includes(saved)
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'ide';
  });
  const [indices, setIndices] = useState<Record<LabMode, number>>({
    ide: 0,
    playground: 0,
    predict: 0,
    bughunt: 0,
    fillorder: 0,
    paper: 0,
  });

  // Playground state (persisted across reloads)
  const [playgroundDrafts, setPlaygroundDrafts] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('pypath_playground_drafts_v1');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const draftsRef = useRef<Record<string, string>>(playgroundDrafts);
  useEffect(() => {
    draftsRef.current = playgroundDrafts;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem('pypath_playground_drafts_v1', JSON.stringify(draftsRef.current));
      } catch {
        // ignore quota errors
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [playgroundDrafts]);

  useEffect(() => {
    const flushDrafts = () => {
      try {
        localStorage.setItem('pypath_playground_drafts_v1', JSON.stringify(draftsRef.current));
      } catch {
        // ignore
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushDrafts();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', flushDrafts);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', flushDrafts);
      flushDrafts();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('pypath_lab_mode_v1', mode);
    } catch {
      // ignore
    }
  }, [mode]);

  const [showPlaygroundHint, setShowPlaygroundHint] = useState(false);
  const [showPlaygroundKhmer, setShowPlaygroundKhmer] = useState(state.showKhmerHintsByDefault);
  const [showPlaygroundSolution, setShowPlaygroundSolution] = useState(false);

  // Predict Output state
  const [predictPick, setPredictPick] = useState<number | null>(null);
  const [predictText, setPredictText] = useState('');
  const [predictTextSubmitted, setPredictTextSubmitted] = useState(false);

  // Bug Hunt state
  const [bugPickedLine, setBugPickedLine] = useState<number | null>(null);
  const [bugPickedFix, setBugPickedFix] = useState<number | null>(null);

  // Fill / Order state
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [fillSubmitted, setFillSubmitted] = useState(false);

  // Paper Practice sheet & Vision Grader state
  const [paperRubricOpen, setPaperRubricOpen] = useState(false);
  const [showPaperHint, setShowPaperHint] = useState(false);
  const [scanPhotoUrl, setScanPhotoUrl] = useState<string | null>(null);
  const [isScanningPaper, setIsScanningPaper] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const list = useMemo(() => {
    if (mode === 'playground') return PLAYGROUND_EXERCISES;
    if (mode === 'predict') return PREDICT_DRILLS;
    if (mode === 'bughunt') return BUG_HUNT_DRILLS;
    if (mode === 'fillorder') return FILL_ORDER_DRILLS;
    return PAPER_PRACTICE_DRILLS;
  }, [mode]);

  const activeIdx = Math.min(indices[mode], list.length - 1);
  const currentDrill = list[activeIdx];

  const resetLocalState = () => {
    setPredictPick(null);
    setPredictText('');
    setPredictTextSubmitted(false);
    setBugPickedLine(null);
    setBugPickedFix(null);
    setSelectedChips([]);
    setFillSubmitted(false);
    setPaperRubricOpen(false);
    setShowPaperHint(false);
    setShowPlaygroundHint(false);
    setShowPlaygroundSolution(false);
    setScanPhotoUrl(null);
    setIsScanningPaper(false);
    setScanError(null);
    if (scanInputRef.current) scanInputRef.current.value = '';
  };

  useEffect(() => {
    if (launchMode) {
      setMode(launchMode.mode);
      resetLocalState();
    }
  }, [launchMode?.nonce]);

  const goIndex = (next: number) => {
    const wrapped = (next + list.length) % list.length;
    setIndices((prev) => ({ ...prev, [mode]: wrapped }));
    resetLocalState();
  };

  const switchMode = (nextMode: LabMode) => {
    setMode(nextMode);
    resetLocalState();
  };

  const modeCompletedCount = useMemo(() => {
    if (mode === 'playground') {
      return PLAYGROUND_EXERCISES.filter((ex) =>
        state.completedPlaygroundIds.includes(ex.id)
      ).length;
    }
    return list.filter((d) => state.completedDrills.includes(d.id)).length;
  }, [mode, list, state.completedDrills, state.completedPlaygroundIds]);

  const isDone =
    mode === 'playground'
      ? state.completedPlaygroundIds.includes(currentDrill.id)
      : state.completedDrills.includes(currentDrill.id);

  // =================== LIVE PYTHON PLAYGROUND ===================
  const renderPlayground = (ex: PlaygroundExercise) => {
    const draftCode = playgroundDrafts[ex.id] ?? ex.starterCode;
    const solved = state.completedPlaygroundIds.includes(ex.id);

    return (
      <div className="space-y-3.5">
        {/* Quick Exercise Pill Selector (1–10) */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {PLAYGROUND_EXERCISES.map((item, idx) => {
            const isCurr = idx === activeIdx;
            const isItemSolved = state.completedPlaygroundIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goIndex(idx)}
                className={`shrink-0 px-2.5 h-[32px] rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 transition-colors ios-press ${
                  isCurr
                    ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                    : isItemSolved
                    ? 'bg-[#34C759]/14 text-[#1D7A34] dark:text-[#30D158]'
                    : 'bg-white dark:bg-[#1C1C1E] text-[#3A3A3C] dark:text-[#D1D1D6] border border-black/8 dark:border-white/10'
                }`}
              >
                <span>#{idx + 1}</span>
                <span className="text-[10.5px] opacity-80">M{item.moduleId}</span>
                {isItemSolved && <Check className="w-3 h-3" />}
              </button>
            );
          })}
        </div>

        {/* Exercise Brief Card */}
        <div className="ios-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#007AFF] dark:text-[#0A84FF]">
                  Module {ex.moduleId}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold capitalize ${
                    ex.difficulty === 'beginner'
                      ? 'bg-[#34C759]/14 text-[#1D7A34] dark:text-[#30D158]'
                      : ex.difficulty === 'intermediate'
                      ? 'bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF]'
                      : 'bg-[#FF9500]/16 text-[#C96B00] dark:text-[#FF9F0A]'
                  }`}
                >
                  {ex.difficulty}
                </span>
                {solved && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#34C759]/16 text-[#1D7A34] dark:text-[#30D158] text-[10.5px] font-bold">
                    <CheckCircle2 className="w-3 h-3" /> Passed
                  </span>
                )}
              </div>
              <h3 className="text-[17px] font-bold text-black dark:text-white mt-0.5">
                {ex.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskTutor({
                  source: 'lab',
                  moduleId: ex.moduleId,
                  title: `Playground · ${ex.title}`,
                  prompt: ex.prompt,
                  code: draftCode,
                  expectedAnswer: ex.solutionCode,
                  explanation: ex.hint,
                })
              }
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[12px] font-semibold ios-press"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
          </div>

          <p className="text-[14px] text-black/85 dark:text-white/88 leading-relaxed">
            {ex.prompt}
          </p>

          {/* Hint & Khmer Support Row */}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setShowPlaygroundHint((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FF9500]/12 dark:bg-[#FF9F0A]/18 text-[#C96B00] dark:text-[#FF9F0A] text-[12px] font-semibold ios-press"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{showPlaygroundHint ? 'Hide Hint' : 'Hint'}</span>
            </button>
            {ex.khmerHint && (
              <button
                type="button"
                onClick={() => setShowPlaygroundKhmer((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#007AFF]/10 dark:bg-[#0A84FF]/18 text-[#007AFF] dark:text-[#64D2FF] text-[12px] font-semibold khmer-text ios-press"
              >
                <span>🇰🇭 {showPlaygroundKhmer ? 'លាក់ខ្មែរ' : 'ពន្យល់ខ្មែរ'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPlaygroundSolution((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#98989D] text-[12px] font-semibold ios-press"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{showPlaygroundSolution ? 'Hide Solution' : 'Solution'}</span>
            </button>
          </div>

          {showPlaygroundHint && (
            <div className="rounded-[12px] bg-[#FF9500]/10 dark:bg-[#FF9F0A]/14 border border-[#FF9500]/25 px-3 py-2 text-[13px] text-black/85 dark:text-white/90">
              {ex.hint}
            </div>
          )}

          {showPlaygroundKhmer && ex.khmerHint && (
            <div className="rounded-[12px] bg-[#007AFF]/8 dark:bg-[#0A84FF]/14 px-3 py-2 text-[13px] text-black/85 dark:text-white/90 khmer-text">
              {ex.khmerHint}
            </div>
          )}

          {showPlaygroundSolution && (
            <div className="space-y-2">
              <CodeBlock code={ex.solutionCode} inLabel="Reference Solution" compact />
              <button
                type="button"
                onClick={() =>
                  setPlaygroundDrafts((prev) => ({ ...prev, [ex.id]: ex.solutionCode }))
                }
                className="text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF]"
              >
                Load reference solution into editor →
              </button>
            </div>
          )}
        </div>

        {/* Live Pyodide Runner with Auto-Graded Assertions */}
        <PythonRunner
          key={ex.id}
          title={`Challenge ${activeIdx + 1}: ${ex.title}`}
          subtitle={`${ex.tests.length} automated Python assert checks`}
          initialCode={ex.starterCode}
          code={draftCode}
          onCodeChange={(next) =>
            setPlaygroundDrafts((prev) => ({ ...prev, [ex.id]: next }))
          }
          tests={ex.tests}
          onAllTestsPass={() => {
            playCorrectChime(soundEnabled);
            onCompletePlayground(ex.id);
          }}
          onSendToSplitPane={onSendToSplitPane}
          minRows={8}
          showAskTutor={() =>
            onAskTutor({
              source: 'lab',
              moduleId: ex.moduleId,
              title: `Debug Playground · ${ex.title}`,
              prompt: ex.prompt,
              code: draftCode,
              expectedAnswer: ex.solutionCode,
            })
          }
        />
      </div>
    );
  };

  // =================== PREDICT OUTPUT ===================
  const renderPredict = (drill: PredictOutputDrill) => {
    const answered = predictPick !== null || predictTextSubmitted;
    const isMcqCorrect = predictPick === drill.correctIndex;
    const normalizedText = predictText.trim().replace(/\s+/g, ' ');
    const isTextCorrect =
      predictTextSubmitted &&
      Boolean(
        drill.acceptedTextAnswers?.some(
          (a) => a.trim().replace(/\s+/g, ' ') === normalizedText
        ) ||
          drill.options[drill.correctIndex].trim().replace(/\s+/g, ' ') === normalizedText
      );
    const isRight = isMcqCorrect || isTextCorrect;

    return (
      <div className="space-y-3.5">
        <div className="ios-card p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#007AFF] dark:text-[#0A84FF]">
                  Module {drill.moduleId}
                </span>
                {drill.isExamTrap && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FF9500]/15 text-[#D97706] dark:text-[#FF9F0A] text-[10.5px] font-bold">
                    <AlertTriangle className="w-3 h-3" /> Trap
                  </span>
                )}
              </div>
              <h3 className="text-[16.5px] font-bold text-black dark:text-white mt-0.5">
                {drill.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskTutor({
                  source: 'lab',
                  moduleId: drill.moduleId,
                  title: `Predict Output · ${drill.title}`,
                  prompt: drill.prompt,
                  code: drill.code,
                  expectedAnswer: drill.options[drill.correctIndex],
                  userWrongAnswer:
                    answered && !isRight
                      ? predictPick !== null
                        ? drill.options[predictPick]
                        : predictText
                      : undefined,
                  explanation: drill.traceSteps.join(' '),
                })
              }
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[12px] font-semibold ios-press"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
          </div>

          <p className="text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">{drill.prompt}</p>
          <CodeBlock code={drill.code} />

          {/* Optional quick type-in */}
          {!answered && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!predictText.trim()) return;
                setPredictTextSubmitted(true);
                onCompleteDrill(drill.id);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={predictText}
                onChange={(e) => setPredictText(e.target.value)}
                placeholder="Type exact output (or tap choice below)"
                className="flex-1 min-h-[42px] rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 font-mono text-[16px] sm:text-[13px] text-black dark:text-white placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
              />
              <button
                type="submit"
                disabled={!predictText.trim()}
                className="px-3.5 rounded-[12px] bg-[#007AFF] dark:bg-[#0A84FF] disabled:opacity-35 text-white text-[13px] font-semibold ios-press"
              >
                Check
              </button>
            </form>
          )}

          {/* Choice options */}
          <div className="space-y-2">
            {drill.options.map((opt, idx) => {
              const isPicked = predictPick === idx;
              const isCorrectOpt = idx === drill.correctIndex;
              let cls =
                'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white border-transparent';
              if (answered) {
                if (isCorrectOpt) {
                  cls =
                    'bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#1D7A34] dark:text-[#30D158] border-[#34C759]/50';
                } else if (isPicked) {
                  cls =
                    'bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#D70015] dark:text-[#FF6961] border-[#FF3B30]/50';
                } else {
                  cls = 'bg-[#F2F2F7]/55 dark:bg-[#2C2C2E]/55 text-[#8E8E93] border-transparent';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered}
                onClick={() => {
                    if (idx === drill.correctIndex) {
                      playCorrectChime(soundEnabled);
                    } else {
                      playSoftTap(soundEnabled);
                    }
                    setPredictPick(idx);
                    onCompleteDrill(drill.id);
                  }}
                  className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-[12px] border text-left font-mono text-[13px] font-medium flex items-center justify-between gap-2 ios-press ${cls}`}
                >
                  <span className="whitespace-pre-wrap break-words">{opt}</span>
                  {answered && isCorrectOpt && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  {answered && isPicked && !isCorrectOpt && <XCircle className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {answered && (
            <div className="space-y-3">
              <div className="rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[13px] font-bold ${
                      isRight
                        ? 'text-[#248A3D] dark:text-[#30D158]'
                        : 'text-[#FF3B30] dark:text-[#FF6961]'
                    }`}
                  >
                    {isRight ? 'Exact match!' : 'Step-by-step Python 3 Trace:'}
                  </span>
                  <button
                    type="button"
                    onClick={resetLocalState}
                    className="text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Retry
                  </button>
                </div>
                <ol className="list-decimal pl-4 space-y-1 text-[13px] text-black/85 dark:text-white/88 leading-relaxed">
                  {drill.traceSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <CodeStepper
                spec={buildLabStepperSpec(
                  drill.id,
                  drill.title,
                  drill.code,
                  drill.traceSteps,
                  drill.options[drill.correctIndex]
                )}
                soundEnabled={soundEnabled}
                compact
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  // =================== BUG HUNT ===================
  const renderBugHunt = (drill: BugHuntDrill) => {
    const lineFound =
      bugPickedLine !== null && drill.buggyLineIndices.includes(bugPickedLine);
    const fixAnswered = bugPickedFix !== null;
    const fixCorrect = bugPickedFix === drill.correctFixIndex;

    return (
      <div className="ios-card p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#FF3B30] dark:text-[#FF453A]">
              Module {drill.moduleId} · {drill.errorType}
            </span>
            <h3 className="text-[16.5px] font-bold text-black dark:text-white mt-0.5">
              {drill.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskTutor({
                source: 'lab',
                moduleId: drill.moduleId,
                title: `Bug Hunt · ${drill.title}`,
                prompt: drill.prompt,
                code: drill.lines.join('\n'),
                expectedAnswer: drill.fixOptions[drill.correctFixIndex],
                explanation: drill.explanation,
              })
            }
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[12px] font-semibold ios-press"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI</span>
          </button>
        </div>

        <p className="text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">
          Step 1: Tap the buggy line of Python code below.
        </p>

        {/* Tappable lines */}
        <div className="rounded-[16px] overflow-hidden border border-[rgba(60,60,67,0.14)] dark:border-white/10 bg-[#F7F7FA] dark:bg-[#141416] divide-y divide-black/6 dark:divide-white/8">
          {drill.lines.map((line, idx) => {
            const isBuggy = drill.buggyLineIndices.includes(idx);
            const isPicked = bugPickedLine === idx;
            let rowCls = 'hover:bg-black/4 dark:hover:bg-white/5';
            if (isPicked && isBuggy) {
              rowCls = 'bg-[#34C759]/16 dark:bg-[#30D158]/22';
            } else if (isPicked && !isBuggy) {
              rowCls = 'bg-[#FF3B30]/14 dark:bg-[#FF453A]/22';
            }

            return (
              <button
                key={idx}
                type="button"
                onClick={() => setBugPickedLine(idx)}
                className={`w-full px-3 py-2.5 text-left font-mono text-[12.5px] flex items-center gap-2.5 transition-colors ${rowCls}`}
              >
                <span className="w-4 text-right text-[11px] text-[#8E8E93] tabular-nums shrink-0">
                  {idx + 1}
                </span>
                <span className="flex-1 text-black dark:text-white overflow-x-auto whitespace-pre">
                  {line}
                </span>
                {isPicked && isBuggy && (
                  <Bug className="w-4 h-4 text-[#248A3D] dark:text-[#30D158] shrink-0" />
                )}
                {isPicked && !isBuggy && (
                  <XCircle className="w-4 h-4 text-[#FF3B30] dark:text-[#FF453A] shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {bugPickedLine !== null && !lineFound && (
          <p className="text-[12.5px] font-medium text-[#FF3B30] dark:text-[#FF6961]">
            Line {bugPickedLine + 1} is valid Python. Tap another line to catch the bug!
          </p>
        )}

        {lineFound && (
          <div className="space-y-2.5 pt-1">
            <p className="text-[13.5px] font-semibold text-[#248A3D] dark:text-[#30D158]">
              Bug found on line {bugPickedLine + 1}! Step 2: Choose the right fix:
            </p>
            <div className="space-y-2">
              {drill.fixOptions.map((opt, idx) => {
                const isPicked = bugPickedFix === idx;
                const isRight = idx === drill.correctFixIndex;
                let cls =
                  'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white border-transparent';
                if (fixAnswered) {
                  if (isRight) {
                    cls =
                      'bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#1D7A34] dark:text-[#30D158] border-[#34C759]/50';
                  } else if (isPicked) {
                    cls =
                      'bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#D70015] dark:text-[#FF6961] border-[#FF3B30]/50';
                  }
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={fixAnswered}
                    onClick={() => {
                      if (idx === drill.correctFixIndex) {
                        playCorrectChime(soundEnabled);
                      } else {
                        playSoftTap(soundEnabled);
                      }
                      setBugPickedFix(idx);
                      onCompleteDrill(drill.id);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] border text-left font-mono text-[12.5px] ios-press ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {fixAnswered && (
              <div className="rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5 space-y-1.5">
                <p
                  className={`text-[13px] font-bold ${
                    fixCorrect
                      ? 'text-[#248A3D] dark:text-[#30D158]'
                      : 'text-[#FF3B30] dark:text-[#FF6961]'
                  }`}
                >
                  {fixCorrect ? 'Bug fixed cleanly!' : 'Review the fix:'}
                </p>
                <p className="text-[13px] text-black/85 dark:text-white/88 leading-relaxed">
                  {drill.explanation}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // =================== FILL & ORDER (TAP-TO-BUILD) ===================
  const renderFillOrder = (drill: FillOrderDrill) => {
    const neededCount =
      drill.kind === 'fill'
        ? drill.blanks?.length ?? 0
        : drill.correctOrder?.length ?? 0;

    const isCorrect =
      fillSubmitted &&
      (drill.kind === 'fill'
        ? (drill.blanks ?? []).every((b, idx) => selectedChips[idx] === b.answer)
        : (drill.correctOrder ?? []).every((line, idx) => selectedChips[idx] === line));

    const renderedTemplate =
      drill.kind === 'fill' && drill.template
        ? drill.template.replace(/___(\d+)___/g, (_m, n) => {
            const idx = Number(n);
            return selectedChips[idx] ? `[ ${selectedChips[idx]} ]` : `[ ___${idx + 1}___ ]`;
          })
        : selectedChips.length > 0
        ? selectedChips.join('\n')
        : '# Tap code chips below in exact order...';

    const toggleChip = (chip: string) => {
      if (fillSubmitted) return;
      if (selectedChips.includes(chip)) {
        setSelectedChips((prev) => prev.filter((c) => c !== chip));
      } else if (selectedChips.length < neededCount) {
        setSelectedChips((prev) => [...prev, chip]);
      }
    };

    return (
      <div className="ios-card p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#5856D6] dark:text-[#9E9BFF]">
              Module {drill.moduleId} · {drill.kind === 'fill' ? 'Fill the Blanks' : 'Order Lines'}
            </span>
            <h3 className="text-[16.5px] font-bold text-black dark:text-white mt-0.5">
              {drill.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskTutor({
                source: 'lab',
                moduleId: drill.moduleId,
                title: `Tap-to-Build · ${drill.title}`,
                prompt: drill.prompt,
                code: drill.template || drill.correctOrder?.join('\n'),
                expectedAnswer: drill.expectedOutput,
                explanation: drill.explanation,
              })
            }
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[12px] font-semibold ios-press"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI</span>
          </button>
        </div>

        <p className="text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">{drill.prompt}</p>

        <CodeBlock
          code={renderedTemplate}
          inLabel={`Slots ${selectedChips.length}/${neededCount}`}
          output={fillSubmitted ? drill.expectedOutput : undefined}
        />

        {/* Selected order chips (tap to remove) */}
        {selectedChips.length > 0 && !fillSubmitted && (
          <div className="flex flex-wrap gap-1.5">
            {selectedChips.map((chip, idx) => (
              <button
                key={`${chip}-${idx}`}
                type="button"
                onClick={() =>
                  setSelectedChips((prev) => prev.filter((_, i) => i !== idx))
                }
                className="px-3 py-1.5 rounded-[10px] bg-[#007AFF] dark:bg-[#0A84FF] text-white font-mono text-[12px] font-semibold ios-press"
              >
                {idx + 1}. {chip} ×
              </button>
            ))}
          </div>
        )}

        {/* Available chip tray */}
        <div className="flex flex-wrap gap-2">
          {drill.chips.map((chip, i) => {
            const used = selectedChips.includes(chip);
            return (
              <button
                key={`${chip}-${i}`}
                type="button"
                disabled={fillSubmitted || (used && drill.kind === 'order')}
                onClick={() => toggleChip(chip)}
                className={`px-3.5 min-h-[40px] rounded-[12px] font-mono text-[12.5px] font-semibold border transition-all ios-press ${
                  used
                    ? 'opacity-35 bg-[#E5E5EA] dark:bg-[#2C2C2E] border-transparent text-[#6E6E73]'
                    : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] border-black/8 dark:border-white/10 text-black dark:text-white'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          {!fillSubmitted ? (
            <>
              <button
                type="button"
                disabled={selectedChips.length < neededCount}
                onClick={() => {
                  const builtCorrect =
                    drill.kind === 'fill'
                      ? (drill.blanks ?? []).every((b, idx) => selectedChips[idx] === b.answer)
                      : (drill.correctOrder ?? []).every((line, idx) => selectedChips[idx] === line);
                  if (builtCorrect) {
                    playCorrectChime(soundEnabled);
                  } else {
                    playSoftTap(soundEnabled);
                  }
                  setFillSubmitted(true);
                  onCompleteDrill(drill.id);
                }}
                className="flex-1 min-h-[46px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] disabled:opacity-35 text-white text-[15px] font-semibold ios-press"
              >
                Check Code
              </button>
              <button
                type="button"
                onClick={() => setSelectedChips([])}
                className="px-4 min-h-[46px] rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white text-[14px] font-semibold ios-press"
              >
                Clear
              </button>
            </>
          ) : (
            <div className="w-full rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span
                  className={`text-[13px] font-bold ${
                    isCorrect
                      ? 'text-[#248A3D] dark:text-[#30D158]'
                      : 'text-[#FF3B30] dark:text-[#FF6961]'
                  }`}
                >
                  {isCorrect ? 'Perfect build!' : 'Expected solution:'}
                </span>
                <button
                  type="button"
                  onClick={resetLocalState}
                  className="text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF]"
                >
                  Try Again
                </button>
              </div>
              {!isCorrect && (
                <div className="font-mono text-[12px] text-black dark:text-white bg-white dark:bg-[#1C1C1E] rounded-[10px] p-2.5 whitespace-pre-wrap">
                  {drill.kind === 'fill'
                    ? (drill.blanks ?? []).map((b, i) => `${i + 1}: ${b.answer}`).join('  |  ')
                    : (drill.correctOrder ?? []).join('\n')}
                </div>
              )}
              <p className="text-[13px] text-black/80 dark:text-white/85 leading-relaxed">
                {drill.explanation}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  // =================== PAPER PRACTICE ===================
  const renderPaper = (drill: PaperPracticeDrill) => {
    const saved = state.paperGrades[drill.id];
    const checkedIndices = saved?.checkedIndices ?? [];
    const notes = saved?.notes ?? '';
    const visionGrade = saved?.visionGrade;

    const toggleCriterion = (idx: number) => {
      const next = checkedIndices.includes(idx)
        ? checkedIndices.filter((i) => i !== idx)
        : [...checkedIndices, idx];
      onSavePaperGrade({
        drillId: drill.id,
        checkedIndices: next,
        totalCriteria: drill.rubric.length,
        notes,
        updatedAt: Date.now(),
        visionGrade,
      });
      if (next.length > 0) onCompleteDrill(drill.id);
    };

    const handleScanFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setScanError(null);
      setIsScanningPaper(true);

      try {
        const compressed = await compressImageToBase64(file);
        setScanPhotoUrl(compressed.previewUrl);

        const result = await gradeHandwrittenPaper({
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
          title: drill.title,
          prompt: drill.prompt,
          requirements: drill.requirements,
          referenceSolution: drill.referenceSolution,
        });

        setIsScanningPaper(false);
        if (!result.ok) {
          setScanError(result.error);
          return;
        }

        if (result.grade.score >= 7) {
          playCorrectChime(soundEnabled);
        } else {
          playSoftTap(soundEnabled);
        }

        onSavePaperGrade({
          drillId: drill.id,
          checkedIndices,
          totalCriteria: drill.rubric.length,
          notes,
          updatedAt: Date.now(),
          visionGrade: result.grade,
        });
        onCompleteDrill(drill.id);
      } catch {
        setIsScanningPaper(false);
        setScanError('Could not process that photo. You can still use the manual rubric below.');
      } finally {
        if (scanInputRef.current) scanInputRef.current.value = '';
      }
    };

    return (
      <>
        <div className="ios-card p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-[#D97706] dark:text-[#FF9F0A]">
                Module {drill.moduleId} · ~{drill.suggestedMinutes} min on Paper
              </span>
              <h3 className="text-[16.5px] font-bold text-black dark:text-white mt-0.5">
                {drill.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() =>
                onAskTutor({
                  source: 'lab',
                  moduleId: drill.moduleId,
                  title: `Paper Exam · ${drill.title}`,
                  prompt: `${drill.prompt} Requirements: ${drill.requirements.join('; ')}`,
                  code: drill.referenceSolution,
                  expectedAnswer: drill.expectedOutput,
                })
              }
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[12px] font-semibold ios-press"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </button>
          </div>

          <p className="text-[14px] text-black/85 dark:text-white/88 leading-relaxed">
            {drill.prompt}
          </p>

          <div className="rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
              Exam Requirements
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[13px] text-black/85 dark:text-white/88">
              {drill.requirements.map((req, i) => (
                <li key={i}>{req}</li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => setShowPaperHint((v) => !v)}
            className="text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF]"
          >
            {showPaperHint ? 'Hide starter hint' : 'Need a syntax hint?'}
          </button>
          {showPaperHint && (
            <div className="rounded-[12px] bg-[#007AFF]/8 dark:bg-[#0A84FF]/14 px-3.5 py-2.5 text-[13px] text-black/85 dark:text-white/90">
              {drill.starterHint}
            </div>
          )}

          {/* Hidden camera/photo input for Scan Handwritten Code */}
          <input
            ref={scanInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleScanFileChange}
            className="hidden"
          />

          {/* Scan Handwritten Code CTA (Gemini Vision) */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={isScanningPaper}
              onClick={() => scanInputRef.current?.click()}
              className="w-full min-h-[50px] rounded-[14px] bg-[#5856D6] dark:bg-[#5E5CE6] text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 ios-press"
            >
              {isScanningPaper ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Grading Your Handwritten Python…</span>
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4" />
                  <span>Scan Handwritten Code (AI Grader)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPaperRubricOpen(true)}
              className="w-full min-h-[46px] rounded-[14px] bg-[#007AFF]/10 dark:bg-[#0A84FF]/18 text-[#007AFF] dark:text-[#0A84FF] text-[14px] font-semibold flex items-center justify-center gap-2 ios-press"
            >
              <Eye className="w-4 h-4" />
              <span>Manual Self-Check Solution &amp; Rubric</span>
            </button>
          </div>

          {scanPhotoUrl && (
            <div className="rounded-[14px] overflow-hidden border border-black/10 dark:border-white/10 bg-[#F2F2F7] dark:bg-[#2C2C2E]">
              <img
                src={scanPhotoUrl}
                alt="Uploaded handwritten Python code"
                className="w-full max-h-[180px] object-cover"
              />
            </div>
          )}

          {scanError && (
            <div className="rounded-[14px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/16 border border-[#FF9500]/30 px-3.5 py-2.5 flex items-start gap-2 text-[12.5px] text-[#9A5200] dark:text-[#FF9F0A]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">{scanError}</span>
            </div>
          )}

          {saved && checkedIndices.length > 0 && (
            <div className="text-[12.5px] font-semibold text-[#248A3D] dark:text-[#30D158] flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              Manual rubric: {checkedIndices.length}/{drill.rubric.length} points checked
            </div>
          )}

          {/* Gemini Vision iOS Grading Card */}
          {visionGrade && (
            <div className="rounded-[18px] border border-[#5856D6]/25 dark:border-[#5E5CE6]/35 bg-[#F7F7FA] dark:bg-[#141416] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#5856D6] dark:text-[#9E9BFF]" />
                  <span className="text-[13px] font-bold text-black dark:text-white">
                    Handwritten Paper Grade
                  </span>
                </div>
                <span
                  className={`px-3 py-0.5 rounded-full text-[13px] font-extrabold tabular-nums ${
                    visionGrade.score >= 8
                      ? 'bg-[#34C759]/16 text-[#1D7A34] dark:text-[#30D158]'
                      : visionGrade.score >= 5
                      ? 'bg-[#FF9500]/16 text-[#C96B00] dark:text-[#FF9F0A]'
                      : 'bg-[#FF3B30]/14 text-[#D70015] dark:text-[#FF6961]'
                  }`}
                >
                  {visionGrade.score} / 10
                </span>
              </div>

              {visionGrade.transcribedCode && (
                <CodeBlock
                  code={visionGrade.transcribedCode}
                  inLabel="What We Read"
                  compact
                />
              )}

              {visionGrade.lineChecks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
                    Line-by-Line Syntax &amp; Indentation
                  </div>
                  <div className="space-y-1.5">
                    {visionGrade.lineChecks.map((lc, idx) => (
                      <div
                        key={idx}
                        className="rounded-[10px] bg-white dark:bg-[#1C1C1E] px-2.5 py-2 flex items-start gap-2 text-[12px] border border-black/5 dark:border-white/8"
                      >
                        <span
                          className={`px-1.5 py-0.5 rounded-[5px] font-mono text-[10px] font-bold shrink-0 ${
                            lc.status === 'ok'
                              ? 'bg-[#34C759]/15 text-[#1D7A34] dark:text-[#30D158]'
                              : lc.status === 'warn'
                              ? 'bg-[#FF9500]/15 text-[#C96B00] dark:text-[#FF9F0A]'
                              : 'bg-[#FF3B30]/15 text-[#D70015] dark:text-[#FF6961]'
                          }`}
                        >
                          L{lc.line}
                        </span>
                        <span className="text-black/85 dark:text-white/90 leading-snug">
                          {lc.note}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* English + Khmer Logic Feedback */}
              <div className="space-y-2">
                <div className="rounded-[12px] bg-white dark:bg-[#1C1C1E] p-3 border border-black/5 dark:border-white/8 space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#007AFF] dark:text-[#0A84FF]">
                    Logic Feedback (EN)
                  </div>
                  <p className="text-[13px] text-black/85 dark:text-white/90 leading-relaxed">
                    {visionGrade.logicFeedbackEn}
                  </p>
                </div>

                {visionGrade.logicFeedbackKh && (
                  <div className="rounded-[12px] bg-[#007AFF]/[0.07] dark:bg-[#0A84FF]/[0.12] p-3 border border-[#007AFF]/15 space-y-1">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#5856D6] dark:text-[#9E9BFF]">
                      🇰🇭 ការណែនាំ (ភាសាខ្មែរ)
                    </div>
                    <p className="text-[13px] text-black/90 dark:text-white/90 leading-relaxed khmer-text">
                      {visionGrade.logicFeedbackKh}
                    </p>
                  </div>
                )}
              </div>

              {visionGrade.correctedCode && (
                <CodeBlock
                  code={visionGrade.correctedCode}
                  inLabel="Corrected Python 3"
                  compact
                />
              )}
            </div>
          )}
        </div>

        {/* Native iOS Bottom Sheet for Solution & Self-Grading Rubric */}
        <IOSSheet
          open={paperRubricOpen}
          onClose={() => setPaperRubricOpen(false)}
          title="Solution & Self-Grading Rubric"
          subtitle={drill.title}
        >
          <div className="space-y-4">
            <CodeBlock
              code={drill.referenceSolution}
              output={drill.expectedOutput}
              inLabel="Reference Solution"
            />

            <div className="ios-card overflow-hidden divide-y divide-[rgba(60,60,67,0.14)] dark:divide-[rgba(84,84,88,0.45)]">
              <div className="px-4 py-2.5 bg-[#F2F2F7]/60 dark:bg-[#2C2C2E]/60 flex items-center justify-between">
                <span className="text-[12px] font-bold uppercase tracking-wide text-[#6E6E73] dark:text-[#98989D]">
                  Grade Your Paper Code
                </span>
                <span className="text-[13px] font-bold text-[#34C759] dark:text-[#30D158] tabular-nums">
                  {checkedIndices.length}/{drill.rubric.length}
                </span>
              </div>
              {drill.rubric.map((criterion, idx) => (
                <div
                  key={idx}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <span className="text-[13.5px] text-black dark:text-white leading-snug">
                    {criterion}
                  </span>
                  <IOSSwitch
                    checked={checkedIndices.includes(idx)}
                    onChange={() => toggleCriterion(idx)}
                    ariaLabel={`Rubric point ${idx + 1}`}
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                onCompleteDrill(drill.id);
                setPaperRubricOpen(false);
              }}
              className="w-full min-h-[48px] rounded-[14px] bg-[#34C759] dark:bg-[#30D158] text-white text-[15px] font-semibold ios-press"
            >
              Save Self-Grade &amp; Close
            </button>
          </div>
        </IOSSheet>
      </>
    );
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher + 1-tap Notebooks (.ipynb) Shortcut */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { value: 'ide', label: 'Code IDE' },
              { value: 'playground', label: 'Challenges' },
              { value: 'predict', label: 'Predict' },
              { value: 'bughunt', label: 'Bugs' },
              { value: 'fillorder', label: 'Build' },
              { value: 'paper', label: 'Paper' },
            ] as { value: LabMode; label: string }[]
          ).map((item) => {
            const active = mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => switchMode(item.value)}
                className={`px-3.5 min-h-[36px] rounded-full text-[12.5px] font-bold shrink-0 transition-colors ios-press ${
                  active
                    ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white shadow-xs'
                    : 'bg-white dark:bg-[#1C1C1E] text-[#3A3A3C] dark:text-[#D1D1D6] border border-black/[0.08] dark:border-white/[0.1]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {onOpenNotebooks && (
            <button
              type="button"
              onClick={onOpenNotebooks}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[36px] rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#A5A3FF] text-[12.5px] font-bold shrink-0 ios-press"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Notebooks (.ipynb)</span>
            </button>
          )}
        </div>
      </div>

      {mode === 'ide' ? (
        <WorkspaceErrorBoundary workspaceName="Python Code IDE">
          <CodeIDEView
            onAskTutor={onAskTutor}
            onOpenNotebooks={onOpenNotebooks}
            onOpenSmartImport={onOpenSmartImport}
            selectedScriptRequest={selectedScriptRequest}
          />
        </WorkspaceErrorBoundary>
      ) : (
        <>
          {/* Drill Navigator Header */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#6E6E73] dark:text-[#98989D] tabular-nums">
              <span>
                {mode === 'playground' ? 'Challenge' : 'Drill'} {activeIdx + 1} / {list.length}
              </span>
              {isDone && (
                <span className="inline-flex items-center gap-0.5 text-[11.5px] text-[#248A3D] dark:text-[#30D158]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Solved
                </span>
              )}
            </div>
            <span className="text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] tabular-nums">
              {modeCompletedCount}/{list.length} done
            </span>
          </div>

          {/* Render active drill */}
          {mode === 'playground' && renderPlayground(currentDrill as PlaygroundExercise)}
          {mode === 'predict' && renderPredict(currentDrill as PredictOutputDrill)}
          {mode === 'bughunt' && renderBugHunt(currentDrill as BugHuntDrill)}
          {mode === 'fillorder' && renderFillOrder(currentDrill as FillOrderDrill)}
          {mode === 'paper' && renderPaper(currentDrill as PaperPracticeDrill)}

          {/* Bottom Prev / Next Controls */}
          <div className="flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => goIndex(activeIdx - 1)}
              className="flex-1 min-h-[46px] rounded-[14px] bg-white dark:bg-[#1C1C1E] border border-black/8 dark:border-white/10 text-black dark:text-white text-[14px] font-semibold flex items-center justify-center gap-1 ios-press"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              onClick={() => goIndex(activeIdx + 1)}
              className="flex-1 min-h-[46px] rounded-[14px] bg-white dark:bg-[#1C1C1E] border border-black/8 dark:border-white/10 text-[#007AFF] dark:text-[#0A84FF] text-[14px] font-semibold flex items-center justify-center gap-1 ios-press"
            >
              <span>{mode === 'playground' ? 'Next Challenge' : 'Next Drill'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {mode === 'paper' && (
            <p className="text-center text-[12px] text-[#6E6E73] dark:text-[#98989D] flex items-center justify-center gap-1.5">
              <FilePenLine className="w-3.5 h-3.5" />
              Write your answer on paper first to build exam-grade syntax recall!
            </p>
          )}
        </>
      )}
    </div>
  );
};
