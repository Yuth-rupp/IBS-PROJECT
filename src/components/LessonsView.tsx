import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CustomModule, Lesson, ModuleId, ModuleInfo, StudyState, TutorContext } from '../types';
import { MODULES } from '../data/modules';
import { LESSON_MAP } from '../data/lessons';
import { FLASHCARDS } from '../data/flashcards';
import { ALL_DRILLS, PLAYGROUND_EXERCISES } from '../data/codeLab';
import { LESSON_STEPPERS } from '../data/steppers';
import { computeModuleMastery } from '../lib/storage';
import { playCorrectChime, playSoftTap } from '../lib/sounds';
import { CodeBlock } from './CodeBlock';
import { CodeStepper } from './CodeStepper';
import { PythonRunner } from './PythonRunner';
import { LessonWidget } from './InteractiveWidgets';
import { IOSGroupedList } from './IOSGroupedList';
import { IOSSheet } from './IOSSheet';

interface LessonsViewProps {
  state: StudyState;
  customModules: CustomModule[];
  soundEnabled: boolean;
  activeModuleId: ModuleId | null;
  onSelectModule: (id: ModuleId | null) => void;
  onToggleStudied: (id: ModuleId) => void;
  onCompleteQuickCheck: (
    checkId: string,
    isCorrect: boolean,
    moduleId: ModuleId,
    linkedQuestionId?: string
  ) => void;
  onPracticeCards: (moduleId: ModuleId) => void;
  onJumpToQuiz: () => void;
  onAskTutor: (ctx: TutorContext) => void;
  onOpenCramSheet: () => void;
  onOpenImportNotebook: () => void;
  onDeleteCustomModule: (id: ModuleId) => void;
  onSendToSplitPane?: (code: string, title?: string) => void;
}

export const LessonsView: React.FC<LessonsViewProps> = ({
  state,
  customModules,
  soundEnabled,
  activeModuleId,
  onSelectModule,
  onToggleStudied,
  onCompleteQuickCheck,
  onPracticeCards,
  onJumpToQuiz,
  onAskTutor,
  onOpenCramSheet,
  onOpenImportNotebook,
  onDeleteCustomModule,
  onSendToSplitPane,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [expandedKhmerSections, setExpandedKhmerSections] = useState<Record<string, boolean>>({});
  const [deleteTargetId, setDeleteTargetId] = useState<ModuleId | null>(null);

  const allModules: ModuleInfo[] = useMemo(
    () => [...MODULES, ...customModules.map((cm) => cm.module)],
    [customModules]
  );

  const allLessonsMap: Record<ModuleId, Lesson> = useMemo(() => {
    const map: Record<ModuleId, Lesson> = { ...LESSON_MAP };
    for (const cm of customModules) {
      map[cm.module.id] = cm.lesson;
    }
    return map;
  }, [customModules]);

  const allCards = useMemo(
    () => [...FLASHCARDS, ...customModules.flatMap((cm) => cm.flashcards)],
    [customModules]
  );

  const moduleCardsMap = useMemo(() => {
    const map: Record<number, string[]> = {};
    for (const m of allModules) {
      map[m.id] = allCards.filter((c) => c.moduleId === m.id).map((c) => c.id);
    }
    return map;
  }, [allModules, allCards]);

  const moduleDrillsMap = useMemo(() => {
    const map: Record<number, string[]> = {};
    for (const m of allModules) {
      map[m.id] = ALL_DRILLS.filter((d) => d.moduleId === m.id).map((d) => d.id);
    }
    return map;
  }, [allModules]);

  const modulePlaygroundMap = useMemo(() => {
    const map: Record<number, string[]> = {};
    for (const m of allModules) {
      map[m.id] = PLAYGROUND_EXERCISES.filter((p) => p.moduleId === m.id).map((p) => p.id);
    }
    return map;
  }, [allModules]);

  // =================== MODULE DIRECTORY LIST ===================
  if (activeModuleId === null) {
    const deleteTargetMod = deleteTargetId
      ? allModules.find((m) => m.id === deleteTargetId)
      : undefined;

    return (
      <div className="space-y-4">
        <div className="ios-card p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#007AFF] dark:text-[#0A84FF]">
                PyPath Python 3 Curriculum
              </p>
              <p className="text-[15px] font-bold text-black dark:text-white mt-0.5">
                {state.studiedModules.length} of {allModules.length} Modules Studied
              </p>
            </div>
            <div className="text-[12px] font-semibold px-2.5 py-1 rounded-full bg-[#34C759]/14 text-[#248A3D] dark:text-[#30D158] tabular-nums shrink-0">
              {allModules.length} Modules
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenImportNotebook}
              className="min-h-[40px] px-3 rounded-[12px] bg-[#007AFF]/10 dark:bg-[#0A84FF]/18 text-[#007AFF] dark:text-[#0A84FF] text-[12.5px] font-semibold flex items-center justify-center gap-1.5 ios-press"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Import .ipynb</span>
            </button>
            <button
              type="button"
              onClick={onOpenCramSheet}
              className="min-h-[40px] px-3 rounded-[12px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/18 text-[#C96B00] dark:text-[#FF9F0A] text-[12.5px] font-semibold flex items-center justify-center gap-1.5 ios-press"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Reference Sheet</span>
            </button>
          </div>
        </div>

        <IOSGroupedList header="Tap a Module to Learn, Trace & Run Live">
          {allModules.map((m) => {
            const studied = state.studiedModules.includes(m.id);
            const mastery = computeModuleMastery(
              m.id,
              state,
              moduleCardsMap[m.id] || [],
              moduleDrillsMap[m.id] || [],
              modulePlaygroundMap[m.id] || []
            );

            return (
              <div
                key={m.id}
                className="flex items-stretch active:bg-black/5 dark:active:bg-white/5 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectModule(m.id)}
                  className="flex-1 min-w-0 px-4 py-3.5 text-left flex items-start gap-3"
                >
                  <div
                    className={`w-10 h-10 rounded-[12px] flex items-center justify-center text-[13px] font-bold shrink-0 mt-0.5 ${
                      studied
                        ? 'bg-[#34C759]/16 text-[#248A3D] dark:text-[#30D158]'
                        : m.isCustom
                        ? 'bg-[#5856D6]/14 text-[#5856D6] dark:text-[#9E9BFF]'
                        : 'bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF]'
                    }`}
                  >
                    {studied ? <Check className="w-5 h-5 stroke-[2.5]" /> : `M${m.id}`}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-[15.5px] font-semibold text-black dark:text-white leading-snug">
                        {m.title}
                      </h3>
                      {m.isCustom && (
                        <span className="px-1.5 py-0.5 rounded-[5px] bg-[#5856D6]/14 text-[#5856D6] dark:text-[#9E9BFF] text-[10px] font-bold uppercase tracking-wide">
                          Imported
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] leading-snug line-clamp-2">
                      {m.subtitle}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {m.estimatedMinutes} min
                      </span>
                      <span>·</span>
                      <span className="font-semibold text-[#007AFF] dark:text-[#0A84FF] tabular-nums">
                        {mastery}% mastery
                      </span>
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A] shrink-0 self-center" />
                </button>

                {m.isCustom && (
                  <button
                    type="button"
                    aria-label={`Delete imported module ${m.title}`}
                    onClick={() => setDeleteTargetId(m.id)}
                    className="px-3 flex items-center justify-center text-[#FF3B30] dark:text-[#FF453A] hover:bg-[#FF3B30]/8 border-l border-[rgba(60,60,67,0.1)] dark:border-white/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </IOSGroupedList>

        <IOSSheet
          open={deleteTargetId !== null}
          onClose={() => setDeleteTargetId(null)}
          variant="action"
          title={`Remove "${deleteTargetMod?.shortTitle || 'Imported Module'}"?`}
          subtitle="This deletes the imported lesson, flashcards, and quiz questions from this device."
        >
          <button
            type="button"
            onClick={() => {
              if (deleteTargetId !== null) {
                onDeleteCustomModule(deleteTargetId);
              }
              setDeleteTargetId(null);
            }}
            className="w-full min-h-[54px] text-[17px] font-semibold text-[#FF3B30] dark:text-[#FF453A] active:bg-black/5 dark:active:bg-white/10"
          >
            Delete Imported Module
          </button>
        </IOSSheet>
      </div>
    );
  }

  // =================== LESSON READER VIEW ===================
  const mod = allModules.find((m) => m.id === activeModuleId) || MODULES[0];
  const lesson = allLessonsMap[mod.id] || LESSON_MAP[1];
  const isStudied = state.studiedModules.includes(mod.id);

  return (
    <div className="space-y-4">
      {/* iOS Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectModule(null)}
          className="inline-flex items-center gap-1 -ml-1 px-2 py-1.5 rounded-full text-[15px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-65"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>All Lessons</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onAskTutor({
              source: 'lesson',
              moduleId: mod.id,
              title: `Module ${mod.id}: ${mod.title}`,
              prompt: lesson.overview,
            })
          }
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[12.5px] font-semibold ios-press"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask AI Tutor</span>
        </button>
      </div>

      {/* Lesson Hero Header */}
      <div className="ios-card p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#007AFF] dark:text-[#0A84FF]">
            Module {mod.id} · {mod.estimatedMinutes} min
          </span>
          {isStudied && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#34C759]/14 text-[#248A3D] dark:text-[#30D158] text-[11px] font-bold">
              <Check className="w-3 h-3" /> Studied
            </span>
          )}
        </div>
        <h2 className="text-[22px] font-bold tracking-tight text-black dark:text-white leading-tight">
          {mod.title}
        </h2>
        <p className="text-[14px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
          {lesson.overview}
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {mod.notebooks.map((nb) => (
            <span
              key={nb}
              className="px-2.5 py-1 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] font-mono text-[11px] text-[#6E6E73] dark:text-[#98989D]"
            >
              {nb}
            </span>
          ))}
        </div>
      </div>

      {/* Lesson Sections */}
      {lesson.sections.map((section) => {
        const showKhmer =
          expandedKhmerSections[section.id] !== undefined
            ? expandedKhmerSections[section.id]
            : state.showKhmerHintsByDefault;

        return (
          <article key={section.id} className="ios-card p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[17px] font-bold tracking-tight text-black dark:text-white leading-snug">
                {section.heading}
              </h3>
              <button
                type="button"
                onClick={() =>
                  onAskTutor({
                    source: 'lesson',
                    moduleId: mod.id,
                    title: `${mod.shortTitle}: ${section.heading}`,
                    prompt: section.summary,
                    code: section.examples?.[0]?.code,
                  })
                }
                aria-label="Ask AI Tutor about this section"
                className="shrink-0 w-7 h-7 rounded-full bg-[#5856D6]/10 dark:bg-[#5E5CE6]/20 text-[#5856D6] dark:text-[#9E9BFF] flex items-center justify-center ios-press"
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-[14.5px] text-black/85 dark:text-white/88 leading-relaxed">
              {section.summary}
            </p>

            {section.bullets && section.bullets.length > 0 && (
              <ul className="space-y-1.5 pl-4 list-disc text-[13.5px] text-[#3A3A3C] dark:text-[#D1D1D6] leading-relaxed">
                {section.bullets.map((b, i) => (
                  <li key={i} className="khmer-text">
                    {b}
                  </li>
                ))}
              </ul>
            )}

            {/* Khmer Hint Pill & Note */}
            {section.khmerNote && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedKhmerSections((prev) => ({
                      ...prev,
                      [section.id]: !showKhmer,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#007AFF]/10 dark:bg-[#0A84FF]/18 text-[#007AFF] dark:text-[#0A84FF] text-[12px] font-semibold khmer-text ios-press"
                >
                  <span>🇰🇭 {showKhmer ? 'លាក់ពន្យល់ខ្មែរ' : 'ពន្យល់ខ្មែរ (Khmer Note)'}</span>
                </button>
                {showKhmer && (
                  <div className="rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3.5 py-2.5 text-[13.5px] text-black/85 dark:text-white/90 khmer-text border border-black/5 dark:border-white/8">
                    {section.khmerNote}
                  </div>
                )}
              </div>
            )}

            {/* Code Examples */}
            {section.examples && section.examples.length > 0 && (
              <div className="space-y-3">
                {section.examples.map((ex) => (
                  <CodeBlock
                    key={ex.id}
                    code={ex.code}
                    output={ex.output}
                    inLabel={ex.inLabel}
                    outLabel={ex.outLabel}
                    tapToTrace={ex.tapToTrace}
                    traceHint={ex.traceHint}
                    caption={ex.caption}
                    isError={ex.isError}
                  />
                ))}
              </div>
            )}

            {/* Interactive Step-by-Step Code Visualizer */}
            {LESSON_STEPPERS[section.id] && (
              <CodeStepper
                spec={LESSON_STEPPERS[section.id]}
                soundEnabled={soundEnabled}
              />
            )}

            {/* Interactive Widget */}
            {section.widget && <LessonWidget type={section.widget} />}

            {/* iOS Orange Exam Trap Callouts */}
            {section.traps && section.traps.length > 0 && (
              <div className="space-y-2.5">
                {section.traps.map((trap) => (
                  <div
                    key={trap.id}
                    className="rounded-[16px] bg-[#FF9500]/10 dark:bg-[#FF9F0A]/14 border border-[#FF9500]/30 p-3.5 space-y-2"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-[#FF9F0A] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#D97706] dark:text-[#FF9F0A]">
                          {trap.isStaleNotebookWarning ? 'Stale Notebook Output Alert' : 'Exam Trap'}
                        </div>
                        <h4 className="text-[14px] font-bold text-black dark:text-white leading-snug">
                          {trap.title}
                        </h4>
                      </div>
                    </div>
                    <p className="text-[13px] text-black/80 dark:text-white/85 leading-relaxed khmer-text">
                      {trap.body}
                    </p>
                    {trap.code && <CodeBlock code={trap.code} compact showLineNumbers={false} />}
                    {(trap.wrongNote || trap.rightNote) && (
                      <div className="space-y-1 text-[12.5px] pt-0.5">
                        {trap.wrongNote && (
                          <p className="text-[#FF3B30] dark:text-[#FF6961] font-medium">
                            ✕ {trap.wrongNote}
                          </p>
                        )}
                        {trap.rightNote && (
                          <p className="text-[#248A3D] dark:text-[#30D158] font-medium">
                            ✓ {trap.rightNote}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </article>
        );
      })}

      {/* Try It Live Editable Python 3 Sandbox */}
      {lesson.tryItLiveCode && (
        <section className="space-y-2.5">
          <div className="px-1">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#34C759] dark:text-[#30D158]">
              Try It Live · Interactive Python 3
            </h3>
            {lesson.tryItLivePrompt && (
              <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-snug">
                {lesson.tryItLivePrompt}
              </p>
            )}
          </div>
          <PythonRunner
            key={`live-m${mod.id}`}
            title={lesson.tryItLiveTitle || `Try Module ${mod.id} Live`}
            subtitle="Edit & run real Python 3 right in your browser"
            initialCode={lesson.tryItLiveCode}
            compact
            minRows={6}
            onSendToSplitPane={onSendToSplitPane}
            showAskTutor={() =>
              onAskTutor({
                source: 'lesson',
                moduleId: mod.id,
                title: lesson.tryItLiveTitle || `Module ${mod.id} Live Sandbox`,
                prompt: lesson.tryItLivePrompt || lesson.overview,
                code: lesson.tryItLiveCode,
              })
            }
          />
        </section>
      )}

      {/* Quick Checks */}
      {lesson.quickChecks.length > 0 && (
        <section className="space-y-3">
          <h3 className="px-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6E6E73] dark:text-[#98989D]">
            Quick Check ({lesson.quickChecks.length})
          </h3>
          {lesson.quickChecks.map((qc) => {
            const picked = selectedAnswers[qc.id];
            const answered = picked !== undefined;
            const isCorrect = picked === qc.correctIndex;

            return (
              <div key={qc.id} className="ios-card p-4 space-y-3">
                <p className="text-[14.5px] font-semibold text-black dark:text-white leading-snug">
                  {qc.prompt}
                </p>
                {qc.code && <CodeBlock code={qc.code} compact />}

                <div className="space-y-2">
                  {qc.options.map((opt, idx) => {
                    const isPicked = picked === idx;
                    const isRight = idx === qc.correctIndex;
                    let cls =
                      'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white border-transparent';
                    if (answered) {
                      if (isRight) {
                        cls =
                          'bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#1D7A34] dark:text-[#30D158] border-[#34C759]/50';
                      } else if (isPicked) {
                        cls =
                          'bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#D70015] dark:text-[#FF6961] border-[#FF3B30]/50';
                      } else {
                        cls = 'bg-[#F2F2F7]/60 dark:bg-[#2C2C2E]/60 text-[#6E6E73] border-transparent';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={answered}
                        onClick={() => {
                          const right = idx === qc.correctIndex;
                          if (right) {
                            playCorrectChime(soundEnabled);
                          } else {
                            playSoftTap(soundEnabled);
                          }
                          setSelectedAnswers((prev) => ({ ...prev, [qc.id]: idx }));
                          onCompleteQuickCheck(
                            qc.id,
                            right,
                            qc.moduleId,
                            qc.linkedQuestionId
                          );
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] border text-left text-[13.5px] font-medium flex items-center justify-between gap-2 ios-press ${cls}`}
                      >
                        <span className="font-mono break-words">{opt}</span>
                        {answered && isRight && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        {answered && isPicked && !isRight && <XCircle className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <div className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3 space-y-2">
                    <p
                      className={`text-[12.5px] font-semibold ${
                        isCorrect
                          ? 'text-[#248A3D] dark:text-[#30D158]'
                          : 'text-[#FF3B30] dark:text-[#FF6961]'
                      }`}
                    >
                      {isCorrect ? 'Spot on!' : 'Added to Mistake Bank — review carefully:'}
                    </p>
                    <p className="text-[13px] text-black/80 dark:text-white/85 leading-relaxed">
                      {qc.explanation}
                    </p>
                    {!isCorrect && (
                      <button
                        type="button"
                        onClick={() =>
                          onAskTutor({
                            source: 'lesson',
                            moduleId: mod.id,
                            title: `Quick Check · Module ${mod.id}`,
                            prompt: qc.prompt,
                            code: qc.code,
                            userWrongAnswer: qc.options[picked],
                            expectedAnswer: qc.options[qc.correctIndex],
                            explanation: qc.explanation,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#5856D6] dark:text-[#9E9BFF]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Ask AI Tutor Why</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Bottom Lesson Actions */}
      <div className="ios-card p-4 space-y-2.5">
        <button
          type="button"
          onClick={() => onToggleStudied(mod.id)}
          className={`w-full min-h-[48px] rounded-[14px] font-semibold text-[15px] flex items-center justify-center gap-2 ios-press ${
            isStudied
              ? 'bg-[#34C759]/16 text-[#248A3D] dark:text-[#30D158]'
              : 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{isStudied ? 'Marked as Studied (Tap to Undo)' : 'Mark Lesson as Studied'}</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onPracticeCards(mod.id)}
            className="min-h-[44px] rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5 ios-press"
          >
            <Layers className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
            <span>M{mod.id} Cards</span>
          </button>
          <button
            type="button"
            onClick={onJumpToQuiz}
            className="min-h-[44px] rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white text-[13.5px] font-semibold flex items-center justify-center gap-1.5 ios-press"
          >
            <BookOpen className="w-4 h-4 text-[#5856D6] dark:text-[#9E9BFF]" />
            <span>Quiz Mode</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onAskTutor({
              source: 'lesson',
              moduleId: mod.id,
              title: `Module ${mod.id}: ${mod.title}`,
              prompt: `Topics: ${mod.keyTopics.join(', ')}. ${lesson.overview}`,
            })
          }
          className="w-full min-h-[44px] rounded-[12px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/20 text-[#5856D6] dark:text-[#9E9BFF] text-[13.5px] font-semibold flex items-center justify-center gap-1.5 ios-press"
        >
          <Sparkles className="w-4 h-4" />
          <span>Ask AI Tutor about this lesson</span>
        </button>
      </div>
    </div>
  );
};
