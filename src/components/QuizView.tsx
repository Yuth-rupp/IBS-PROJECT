import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Grid,
  Pause,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CustomModule,
  ModuleId,
  ModuleInfo,
  QuizAttempt,
  QuizQuestion,
  SkillTag,
  StudyState,
  TutorContext,
} from '../types';
import { BOSS_QUESTIONS, QUESTIONS } from '../data/questions';
import { MODULES } from '../data/modules';
import {
  ALL_SKILL_TAGS,
  getQuestionSkillTag,
  SKILL_TAG_META,
} from '../lib/skills';
import { playCorrectChime, playSoftTap } from '../lib/sounds';
import { CodeBlock } from './CodeBlock';
import { IOSSheet } from './IOSSheet';
import { IOSSegmentedControl } from './IOSSegmentedControl';
import { IOSGroupedList } from './IOSGroupedList';

export type QuizLaunchMode = 'quick' | 'midterm' | 'mistakes' | 'boss' | 'skill';

export interface QuizLaunchRequest {
  mode: QuizLaunchMode;
  skillTag?: SkillTag;
  nonce: number;
}

interface QuizViewProps {
  state: StudyState;
  customQuestions: QuizQuestion[];
  customModules: CustomModule[];
  soundEnabled: boolean;
  launchRequest?: QuizLaunchRequest | null;
  onFinishAttempt: (
    attempt: QuizAttempt,
    results: { questionId: string; moduleId: ModuleId; skillTag: SkillTag; isCorrect: boolean }[]
  ) => void;
  onJumpToLesson: (moduleId: ModuleId) => void;
  onAskTutor: (ctx: TutorContext) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildMidtermQuestions(poolAll: QuizQuestion[]): QuizQuestion[] {
  const coreByModule = new Map<ModuleId, QuizQuestion[]>();
  for (const q of poolAll) {
    if (q.isBoss) continue;
    const list = coreByModule.get(q.moduleId) ?? [];
    list.push(q);
    coreByModule.set(q.moduleId, list);
  }
  const picked: QuizQuestion[] = [];
  for (const m of MODULES) {
    const pool = shuffle(coreByModule.get(m.id) ?? []);
    picked.push(...pool.slice(0, 3));
  }
  picked.push(...shuffle(BOSS_QUESTIONS).slice(0, 6));
  const usedIds = new Set(picked.map((q) => q.id));
  const rest = shuffle(poolAll.filter((q) => !usedIds.has(q.id)));
  picked.push(...rest.slice(0, Math.max(0, 30 - picked.length)));
  return shuffle(picked);
}

function formatClock(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const QuizView: React.FC<QuizViewProps> = ({
  state,
  customQuestions,
  customModules,
  soundEnabled,
  launchRequest,
  onFinishAttempt,
  onJumpToLesson,
  onAskTutor,
}) => {
  const [phase, setPhase] = useState<'lobby' | 'active' | 'results'>('lobby');
  const [quizMode, setQuizMode] = useState<QuizLaunchMode>('quick');
  const [activeSkillTag, setActiveSkillTag] = useState<SkillTag | undefined>(undefined);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'missed' | 'flagged'>('all');
  const [lastAttempt, setLastAttempt] = useState<QuizAttempt | null>(null);

  const allQuestions = useMemo(
    () => [...QUESTIONS, ...customQuestions],
    [customQuestions]
  );

  const allQuestionMap = useMemo(
    () => Object.fromEntries(allQuestions.map((q) => [q.id, q])) as Record<string, QuizQuestion>,
    [allQuestions]
  );

  const allModules: ModuleInfo[] = useMemo(
    () => [...MODULES, ...customModules.map((cm) => cm.module)],
    [customModules]
  );

  const allModulesMap = useMemo(
    () => Object.fromEntries(allModules.map((m) => [m.id, m])) as Record<ModuleId, ModuleInfo>,
    [allModules]
  );

  const mistakeQuestions = useMemo(() => {
    return Object.keys(state.mistakeBank)
      .map((id) => allQuestionMap[id])
      .filter((q): q is QuizQuestion => Boolean(q));
  }, [state.mistakeBank, allQuestionMap]);

  const startQuiz = (mode: QuizLaunchMode, skillTag?: SkillTag) => {
    let qs: QuizQuestion[] = [];
    let timeLimit: number | null = null;

    if (mode === 'quick') {
      qs = shuffle(allQuestions).slice(0, 10);
    } else if (mode === 'boss') {
      qs = shuffle(BOSS_QUESTIONS);
    } else if (mode === 'midterm') {
      qs = buildMidtermQuestions(allQuestions);
      timeLimit = 40 * 60;
    } else if (mode === 'skill' && skillTag) {
      const matching = allQuestions.filter((q) => getQuestionSkillTag(q) === skillTag);
      const missedFirst = shuffle(matching.filter((q) => Boolean(state.mistakeBank[q.id])));
      const restMatching = shuffle(matching.filter((q) => !state.mistakeBank[q.id]));
      qs = [...missedFirst, ...restMatching].slice(0, 5);
      if (qs.length < 5) {
        const extra = shuffle(allQuestions.filter((q) => !qs.some((x) => x.id === q.id)));
        qs = [...qs, ...extra.slice(0, 5 - qs.length)];
      }
    } else {
      qs =
        mistakeQuestions.length > 0
          ? shuffle(mistakeQuestions)
          : shuffle(allQuestions.filter((q) => q.isExamTrap)).slice(0, 10);
    }

    setQuizMode(mode);
    setActiveSkillTag(mode === 'skill' ? skillTag : undefined);
    setQuestions(qs);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setSecondsLeft(timeLimit);
    setElapsedSec(0);
    setIsPaused(false);
    setGridOpen(false);
    setReviewFilter('all');
    setPhase('active');
  };

  useEffect(() => {
    if (launchRequest) {
      startQuiz(launchRequest.mode, launchRequest.skillTag);
    }
  }, [launchRequest?.nonce]);

  const submitQuiz = () => {
    const breakdown: Record<ModuleId, { correct: number; total: number }> = {};

    let score = 0;
    const results: {
      questionId: string;
      moduleId: ModuleId;
      skillTag: SkillTag;
      isCorrect: boolean;
    }[] = [];

    for (const q of questions) {
      const picked = answers[q.id];
      const isCorrect = picked === q.correctIndex;
      if (isCorrect) score += 1;
      if (!breakdown[q.moduleId]) {
        breakdown[q.moduleId] = { correct: 0, total: 0 };
      }
      breakdown[q.moduleId].total += 1;
      if (isCorrect) breakdown[q.moduleId].correct += 1;
      results.push({
        questionId: q.id,
        moduleId: q.moduleId,
        skillTag: getQuestionSkillTag(q),
        isCorrect,
      });
    }

    const pctScore = Math.round((score / Math.max(1, questions.length)) * 100);
    if (pctScore >= 60) {
      playCorrectChime(soundEnabled);
    } else {
      playSoftTap(soundEnabled);
    }

    const attempt: QuizAttempt = {
      id: `quiz-${Date.now()}`,
      mode: quizMode,
      date: Date.now(),
      score,
      total: questions.length,
      durationSec: elapsedSec,
      moduleBreakdown: breakdown,
      skillTag: activeSkillTag,
    };

    setLastAttempt(attempt);
    setPhase('results');
    setIsPaused(false);
    setGridOpen(false);
    onFinishAttempt(attempt, results);
  };

  // Timer tick
  useEffect(() => {
    if (phase !== 'active' || isPaused) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, isPaused]);

  useEffect(() => {
    if (phase === 'active' && secondsLeft === 0) {
      submitQuiz();
    }
  }, [secondsLeft, phase]);

  // =================== LOBBY ===================
  if (phase === 'lobby') {
    const recent = state.quizHistory.slice(0, 4);

    return (
      <div className="space-y-5">
        <IOSGroupedList header="Choose Exam Mode">
          {/* Quick Drill */}
          <button
            type="button"
            onClick={() => startQuiz('quick')}
            className="w-full px-4 py-4 flex items-center gap-3.5 text-left active:bg-black/5 dark:active:bg-white/5"
          >
            <div className="w-11 h-11 rounded-[13px] bg-[#007AFF]/14 dark:bg-[#0A84FF]/22 text-[#007AFF] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[15.5px] font-bold text-black dark:text-white">
                  Quick Drill
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF]">
                  10 Qs
                </span>
              </div>
              <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                Interleaved mix across all 8 Python modules · untimed.
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A] shrink-0" />
          </button>

          {/* Mastery Boss Mode */}
          <button
            type="button"
            onClick={() => startQuiz('boss')}
            className="w-full px-4 py-4 flex items-center gap-3.5 text-left active:bg-black/5 dark:active:bg-white/5"
          >
            <div className="w-11 h-11 rounded-[13px] bg-[#FF9500]/16 dark:bg-[#FF9F0A]/22 text-[#D97706] dark:text-[#FF9F0A] flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[15.5px] font-bold text-black dark:text-white">
                  Mastery Boss Mode
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FF9500]/16 text-[#D97706] dark:text-[#FF9F0A]">
                  {BOSS_QUESTIONS.length} Qs
                </span>
              </div>
              <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                Combined multi-concept challenges (precedence + slicing + scope + loops &amp; functions).
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A] shrink-0" />
          </button>

          {/* Full Mastery Exam Simulator */}
          <button
            type="button"
            onClick={() => startQuiz('midterm')}
            className="w-full px-4 py-4 flex items-center gap-3.5 text-left active:bg-black/5 dark:active:bg-white/5"
          >
            <div className="w-11 h-11 rounded-[13px] bg-[#5856D6]/14 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[15.5px] font-bold text-black dark:text-white">
                  Full Mastery Exam Simulator
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#5856D6]/14 text-[#5856D6] dark:text-[#9E9BFF]">
                  30 Qs · 40m
                </span>
              </div>
              <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                Timed exam covering all 8 modules + 6 Boss questions.
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A] shrink-0" />
          </button>

          {/* Mistake Bank */}
          <button
            type="button"
            onClick={() => startQuiz('mistakes')}
            className="w-full px-4 py-4 flex items-center gap-3.5 text-left active:bg-black/5 dark:active:bg-white/5"
          >
            <div className="w-11 h-11 rounded-[13px] bg-[#FF3B30]/14 dark:bg-[#FF453A]/22 text-[#FF3B30] dark:text-[#FF453A] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[15.5px] font-bold text-black dark:text-white">
                  Mistake Bank Drill
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FF3B30]/14 text-[#FF3B30] dark:text-[#FF453A] tabular-nums">
                  {mistakeQuestions.length > 0 ? `${mistakeQuestions.length} due` : 'Traps'}
                </span>
              </div>
              <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                {mistakeQuestions.length > 0
                  ? 'Answer missed questions right 2x in a row to graduate them.'
                  : 'Empty! Practice high-yield exam traps instead.'}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A] shrink-0" />
          </button>
        </IOSGroupedList>

        {/* Targeted 5-Question Skill Repair Drills */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 px-1">
            <Target className="w-3.5 h-3.5 text-[#5856D6] dark:text-[#9E9BFF]" />
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6E6E73] dark:text-[#98989D]">
              5-Question Skill Repair Drills
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {ALL_SKILL_TAGS.map((tag) => {
              const stat = state.skillStats[tag];
              const acc =
                stat && stat.total > 0
                  ? `${Math.round((stat.correct / stat.total) * 100)}%`
                  : '5 Qs';
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => startQuiz('skill', tag)}
                  className="ios-card px-3 py-2.5 text-left space-y-1 ios-press"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold truncate ${SKILL_TAG_META[tag].colorClass}`}
                    >
                      {tag}
                    </span>
                    <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] tabular-nums shrink-0">
                      {acc}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">
                    {SKILL_TAG_META[tag].shortDesc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {recent.length > 0 && (
          <IOSGroupedList header="Recent Attempts">
            {recent.map((att) => {
              const pct = Math.round((att.score / Math.max(1, att.total)) * 100);
              const modeLabel =
                att.mode === 'midterm'
                  ? 'Mastery Exam'
                  : att.mode === 'boss'
                  ? 'Boss Mode'
                  : att.mode === 'mistakes'
                  ? 'Mistake Bank'
                  : att.mode === 'skill'
                  ? `Skill: ${att.skillTag || 'Repair'}`
                  : 'Quick Drill';
              return (
                <div
                  key={att.id}
                  className="px-4 py-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-[14.5px] font-semibold text-black dark:text-white">
                      {modeLabel}
                    </div>
                    <div className="text-[12px] text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                      {new Date(att.date).toLocaleDateString()} · {formatClock(att.durationSec)}
                    </div>
                  </div>
                  <span
                    className={`text-[15px] font-bold tabular-nums ${
                      pct >= 80
                        ? 'text-[#248A3D] dark:text-[#30D158]'
                        : pct >= 60
                        ? 'text-[#D97706] dark:text-[#FF9F0A]'
                        : 'text-[#FF3B30] dark:text-[#FF453A]'
                    }`}
                  >
                    {att.score}/{att.total} ({pct}%)
                  </span>
                </div>
              );
            })}
          </IOSGroupedList>
        )}
      </div>
    );
  }

  // =================== ACTIVE EXAM / DRILL ===================
  if (phase === 'active' && questions[currentIdx]) {
    const q = questions[currentIdx];
    const picked = answers[q.id];
    const isFlagged = Boolean(flagged[q.id]);
    const answeredCount = Object.keys(answers).length;
    const isLowTime = secondsLeft !== null && secondsLeft <= 5 * 60;

    return (
      <div className="space-y-3.5">
        {/* Top Quiz Utility Bar */}
        <div className="ios-card px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setIsPaused(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[12.5px] font-semibold text-black dark:text-white ios-press"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>

          <div className="flex items-center gap-2">
            {secondsLeft !== null && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[12.5px] font-bold tabular-nums ${
                  isLowTime
                    ? 'bg-[#FF9500]/18 text-[#C96B00] dark:text-[#FF9F0A]'
                    : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatClock(secondsLeft)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setGridOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] text-[12.5px] font-bold tabular-nums ios-press"
            >
              <Grid className="w-3.5 h-3.5" />
              <span>
                {currentIdx + 1}/{questions.length}
              </span>
            </button>
          </div>
        </div>

        {/* Question Card */}
        <div className="ios-card p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] text-[11px] font-bold">
                M{q.moduleId}
              </span>
              {(() => {
                const tag = getQuestionSkillTag(q);
                return (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${SKILL_TAG_META[tag].colorClass}`}
                  >
                    {tag}
                  </span>
                );
              })()}
              {q.isBoss && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF9500]/16 text-[#D97706] dark:text-[#FF9F0A] text-[11px] font-bold">
                  <Swords className="w-3 h-3" /> Boss
                </span>
              )}
              {q.isExamTrap && !q.isBoss && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF9500]/14 text-[#D97706] dark:text-[#FF9F0A] text-[11px] font-bold">
                  <AlertTriangle className="w-3 h-3" /> Trap
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
              }
              aria-label="Flag question for review"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-semibold ios-press ${
                isFlagged
                  ? 'bg-[#FF9500]/18 text-[#D97706] dark:text-[#FF9F0A]'
                  : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              <Flag className={`w-3.5 h-3.5 ${isFlagged ? 'fill-current' : ''}`} />
              <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
            </button>
          </div>

          {q.combinedTopics && q.combinedTopics.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {q.combinedTopics.map((topic) => (
                <span
                  key={topic}
                  className="px-2 py-0.5 rounded-[8px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[10.5px] font-medium text-[#6E6E73] dark:text-[#98989D]"
                >
                  {topic}
                </span>
              ))}
            </div>
          )}

          <p className="text-[15.5px] font-semibold text-black dark:text-white leading-snug khmer-text">
            {q.prompt}
          </p>

          {q.code && <CodeBlock code={q.code} compact />}

          {/* Options */}
          <div className="space-y-2 pt-1">
            {q.options.map((opt, idx) => {
              const isSelected = picked === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-[14px] border text-left text-[13.5px] font-medium flex items-center gap-3 transition-colors ios-press ${
                    isSelected
                      ? 'bg-[#007AFF]/12 dark:bg-[#0A84FF]/22 border-[#007AFF] dark:border-[#0A84FF] text-black dark:text-white'
                      : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] border-transparent text-black dark:text-white'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-[12px] font-bold flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                        : 'bg-white dark:bg-[#3A3A3C] text-[#6E6E73] dark:text-[#98989D]'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="font-mono break-words">{opt}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Prev / Next / Submit */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="min-h-[48px] px-4 rounded-[14px] bg-white dark:bg-[#1C1C1E] disabled:opacity-35 border border-black/8 dark:border-white/10 text-black dark:text-white font-semibold text-[14.5px] flex items-center gap-1 ios-press"
          >
            <ChevronLeft className="w-4 h-4" />
            Prev
          </button>

          {currentIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              className="flex-1 min-h-[48px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white font-semibold text-[15px] flex items-center justify-center gap-1 ios-press"
            >
              Next Question
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submitQuiz}
              className="flex-1 min-h-[48px] rounded-[14px] bg-[#34C759] dark:bg-[#30D158] text-white font-semibold text-[15px] ios-press"
            >
              Submit ({answeredCount}/{questions.length})
            </button>
          )}
        </div>

        {/* Pause iOS Action Sheet */}
        <IOSSheet
          open={isPaused}
          onClose={() => setIsPaused(false)}
          variant="action"
          title="Quiz Paused"
          subtitle={`${answeredCount} of ${questions.length} questions answered`}
        >
          <button
            type="button"
            onClick={() => setIsPaused(false)}
            className="w-full min-h-[54px] text-[17px] font-semibold text-[#007AFF] dark:text-[#0A84FF] border-b border-[rgba(60,60,67,0.14)] dark:border-[rgba(84,84,88,0.45)]"
          >
            Resume Quiz
          </button>
          <button
            type="button"
            onClick={submitQuiz}
            className="w-full min-h-[54px] text-[17px] font-semibold text-[#248A3D] dark:text-[#30D158] border-b border-[rgba(60,60,67,0.14)] dark:border-[rgba(84,84,88,0.45)]"
          >
            Submit Now
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPaused(false);
              setPhase('lobby');
            }}
            className="w-full min-h-[54px] text-[17px] font-semibold text-[#FF3B30] dark:text-[#FF453A]"
          >
            Quit to Quiz Lobby
          </button>
        </IOSSheet>

        {/* Navigator Grid iOS Sheet */}
        <IOSSheet
          open={gridOpen}
          onClose={() => setGridOpen(false)}
          title="Question Navigator"
          subtitle={`${answeredCount}/${questions.length} answered · Tap any number to jump`}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-5 gap-2">
              {questions.map((item, idx) => {
                const isAns = answers[item.id] !== undefined;
                const isFlg = Boolean(flagged[item.id]);
                const isCurr = idx === currentIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setGridOpen(false);
                    }}
                    className={`relative min-h-[44px] rounded-[12px] font-bold text-[14px] tabular-nums ios-press ${
                      isCurr
                        ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                        : isAns
                        ? 'bg-[#34C759]/16 text-[#1D7A34] dark:text-[#30D158]'
                        : 'bg-white dark:bg-[#2C2C2E] text-black dark:text-white'
                    }`}
                  >
                    {idx + 1}
                    {isFlg && (
                      <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#FF9500]" />
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={submitQuiz}
              className="w-full min-h-[48px] rounded-[14px] bg-[#34C759] dark:bg-[#30D158] text-white text-[15px] font-semibold ios-press"
            >
              Finish &amp; Grade Exam
            </button>
          </div>
        </IOSSheet>
      </div>
    );
  }

  // =================== RESULTS & AI REVIEW ===================
  const score = lastAttempt?.score ?? 0;
  const total = Math.max(1, lastAttempt?.total ?? questions.length);
  const pct = Math.round((score / total) * 100);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.max(4, pct) / 100) * circumference;

  const filteredReview = questions.filter((q) => {
    const isCorrect = answers[q.id] === q.correctIndex;
    if (reviewFilter === 'missed') return !isCorrect;
    if (reviewFilter === 'flagged') return Boolean(flagged[q.id]);
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Animated Score Ring Card */}
      <div className="ios-card p-5 text-center space-y-4">
        <div className="relative w-[108px] h-[108px] mx-auto">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 108 108">
            <circle
              cx="54"
              cy="54"
              r={radius}
              fill="none"
              strokeWidth="9"
              className="stroke-[#E5E5EA] dark:stroke-[#2C2C2E]"
            />
            <circle
              cx="54"
              cy="54"
              r={radius}
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className={`transition-all duration-700 ${
                pct >= 80
                  ? 'stroke-[#34C759] dark:stroke-[#30D158]'
                  : pct >= 60
                  ? 'stroke-[#FF9500] dark:stroke-[#FF9F0A]'
                  : 'stroke-[#FF3B30] dark:stroke-[#FF453A]'
              }`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[26px] font-bold text-black dark:text-white tabular-nums leading-none">
              {pct}%
            </span>
            <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] tabular-nums mt-0.5">
              {score}/{total}
            </span>
          </div>
        </div>

        <div>
          <h2 className="text-[20px] font-bold text-black dark:text-white flex items-center justify-center gap-1.5">
            <Trophy className="w-5 h-5 text-[#FF9500]" />
            {pct >= 85
              ? 'Python Ready!'
              : pct >= 65
              ? 'Strong Progress'
              : 'Great Diagnostic Run'}
          </h2>
          <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 tabular-nums">
            Completed in {formatClock(lastAttempt?.durationSec ?? elapsedSec)} · Missed items saved to Mistake Bank
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => startQuiz(quizMode, activeSkillTag)}
            className="flex-1 min-h-[46px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-1.5 ios-press"
          >
            <RotateCcw className="w-4 h-4" />
            Retake
          </button>
          <button
            type="button"
            onClick={() => setPhase('lobby')}
            className="flex-1 min-h-[46px] rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white text-[14.5px] font-semibold ios-press"
          >
            All Modes
          </button>
        </div>
      </div>

      {/* Module Breakdown */}
      {lastAttempt && (
        <IOSGroupedList header="Module Breakdown">
          {allModules.filter((m) => (lastAttempt.moduleBreakdown[m.id]?.total ?? 0) > 0).map((m) => {
            const b = lastAttempt.moduleBreakdown[m.id];
            const mPct = Math.round((b.correct / b.total) * 100);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onJumpToLesson(m.id)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left active:bg-black/5 dark:active:bg-white/5"
              >
                <span className="text-[14px] font-semibold text-black dark:text-white truncate">
                  M{m.id}: {m.shortTitle}
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[13px] font-bold tabular-nums ${
                      mPct >= 80
                        ? 'text-[#248A3D] dark:text-[#30D158]'
                        : mPct >= 50
                        ? 'text-[#D97706] dark:text-[#FF9F0A]'
                        : 'text-[#FF3B30] dark:text-[#FF453A]'
                    }`}
                  >
                    {b.correct}/{b.total}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[#C7C7CC]" />
                </span>
              </button>
            );
          })}
        </IOSGroupedList>
      )}

      {/* Segmented Review Filter */}
      <div className="space-y-3">
        <IOSSegmentedControl
          value={reviewFilter}
          onChange={setReviewFilter}
          options={[
            { value: 'all', label: `All (${questions.length})` },
            {
              value: 'missed',
              label: `Missed (${questions.filter((q) => answers[q.id] !== q.correctIndex).length})`,
            },
            {
              value: 'flagged',
              label: `Flagged (${questions.filter((q) => flagged[q.id]).length})`,
            },
          ]}
        />

        {filteredReview.map((q) => {
          const pickedIdx = answers[q.id];
          const isCorrect = pickedIdx === q.correctIndex;
          const userAnswerLabel =
            pickedIdx !== undefined ? q.options[pickedIdx] : 'Unanswered';

          return (
            <div key={q.id} className="ios-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {isCorrect ? (
                    <CheckCircle2 className="w-4 h-4 text-[#34C759] dark:text-[#30D158]" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#FF3B30] dark:text-[#FF453A]" />
                  )}
                  <span className="text-[12px] font-bold text-[#6E6E73] dark:text-[#98989D]">
                    M{q.moduleId} · {allModulesMap[q.moduleId]?.shortTitle || `Module ${q.moduleId}`}
                  </span>
                  {(() => {
                    const tag = getQuestionSkillTag(q);
                    return (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${SKILL_TAG_META[tag].colorClass}`}
                      >
                        {tag}
                      </span>
                    );
                  })()}
                  {q.isBoss && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#FF9500]/16 text-[#D97706] dark:text-[#FF9F0A] text-[10px] font-bold">
                      BOSS
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToLesson(q.moduleId)}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF]"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Lesson
                </button>
              </div>

              <p className="text-[14px] font-semibold text-black dark:text-white leading-snug">
                {q.prompt}
              </p>

              {q.code && <CodeBlock code={q.code} compact showLineNumbers={false} />}

              <div className="text-[12.5px] space-y-1 font-mono">
                {!isCorrect && (
                  <div className="text-[#FF3B30] dark:text-[#FF6961]">
                    Your pick: {userAnswerLabel}
                  </div>
                )}
                <div className="text-[#248A3D] dark:text-[#30D158] font-semibold">
                  Correct: {q.options[q.correctIndex]}
                </div>
              </div>

              <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                {q.explanation}
              </p>

              {/* Context-aware Ask AI Tutor Why button */}
              <button
                type="button"
                onClick={() =>
                  onAskTutor({
                    source: 'quiz',
                    moduleId: q.moduleId,
                    title: `${q.isBoss ? 'Boss Question' : `Module ${q.moduleId} Question`}`,
                    prompt: q.prompt,
                    code: q.code,
                    expectedAnswer: q.options[q.correctIndex],
                    userWrongAnswer: !isCorrect ? userAnswerLabel : undefined,
                    explanation: q.explanation,
                  })
                }
                className="w-full min-h-[40px] rounded-[12px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 ios-press"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isCorrect ? 'Ask AI Tutor for a harder variant' : 'Ask AI Tutor Why'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
