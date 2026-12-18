import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  AlertTriangle,
  Calendar,
  ChevronRight,
  FileCode2,
  FileText,
  Flame,
  Info,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
  Terminal,
  Trophy,
} from 'lucide-react';
import {
  AppTab,
  CustomModule,
  ModuleId,
  SkillTag,
  StudyState,
  TutorContext,
} from '../types';
import { MODULES } from '../data/modules';
import { FLASHCARDS } from '../data/flashcards';
import { ALL_DRILLS, PLAYGROUND_EXERCISES } from '../data/codeLab';
import { BOSS_QUESTIONS, QUESTIONS } from '../data/questions';
import { isCardDue, isCardMastered } from '../lib/sm2';
import { computeModuleMastery, daysUntilDate } from '../lib/storage';
import { computeWeakestSkill, SKILL_TAG_META } from '../lib/skills';
import { IOSSegmentedControl } from './IOSSegmentedControl';
import { IOSGroupedList } from './IOSGroupedList';
import { PWAInstallBanner } from './PWAInstallBanner';

interface HomeViewProps {
  state: StudyState;
  customModules: CustomModule[];
  onNavigate: (tab: AppTab) => void;
  onOpenLesson: (moduleId: ModuleId) => void;
  onOpenCardsFilter: (filter: ModuleId | 'all' | 'due' | 'traps') => void;
  onLaunchQuizMode: (mode: 'quick' | 'midterm' | 'mistakes' | 'boss') => void;
  onLaunchSkillDrill: (skillTag: SkillTag) => void;
  onOpenIDE: () => void;
  onOpenNotebooks: () => void;
  onOpenPlayground: () => void;
  onOpenCramSheet: () => void;
  onOpenAbout: () => void;
  onResetDemoMode: () => void;
  onDismissPwaBanner: () => void;
  onOpenMidtermDate: () => void;
  onOpenSettings: () => void;
  onAskTutor: (ctx: TutorContext) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  customModules,
  onNavigate,
  onOpenLesson,
  onOpenCardsFilter,
  onLaunchQuizMode,
  onLaunchSkillDrill,
  onOpenIDE,
  onOpenNotebooks,
  onOpenPlayground,
  onOpenCramSheet,
  onOpenAbout,
  onResetDemoMode,
  onDismissPwaBanner,
  onOpenMidtermDate,
  onAskTutor,
}) => {
  const [moduleSort, setModuleSort] = useState<'order' | 'weakest'>('order');

  const allModules = useMemo(
    () => [...MODULES, ...customModules.map((cm) => cm.module)],
    [customModules]
  );
  const allCards = useMemo(
    () => [...FLASHCARDS, ...customModules.flatMap((cm) => cm.flashcards)],
    [customModules]
  );
  const allQuestions = useMemo(
    () => [...QUESTIONS, ...customModules.flatMap((cm) => cm.questions)],
    [customModules]
  );

  const now = Date.now();
  const dueCards = useMemo(
    () => allCards.filter((c) => isCardDue(state.cardStates[c.id], now)),
    [allCards, state.cardStates, now]
  );
  const masteredCardsCount = useMemo(
    () => allCards.filter((c) => isCardMastered(state.cardStates[c.id])).length,
    [allCards, state.cardStates]
  );
  const mistakeCount = Object.keys(state.mistakeBank).length;
  const daysLeft = daysUntilDate(state.midtermDate);
  const totalLabSolved =
    state.completedDrills.length + state.completedPlaygroundIds.length;
  const totalLabCount = ALL_DRILLS.length + PLAYGROUND_EXERCISES.length;

  const weakestSkill = useMemo(
    () => computeWeakestSkill(state, allQuestions),
    [state, allQuestions]
  );

  const moduleMetrics = useMemo(() => {
    return allModules.map((m) => {
      const mCards = allCards.filter((c) => c.moduleId === m.id).map((c) => c.id);
      const mDrills = ALL_DRILLS.filter((d) => d.moduleId === m.id).map((d) => d.id);
      const mPlaygrounds = PLAYGROUND_EXERCISES.filter((p) => p.moduleId === m.id).map(
        (p) => p.id
      );
      const mastery = computeModuleMastery(m.id, state, mCards, mDrills, mPlaygrounds);
      const dueInModule = mCards.filter((id) => isCardDue(state.cardStates[id], now)).length;
      const studied = state.studiedModules.includes(m.id);
      return { module: m, mastery, dueInModule, studied };
    });
  }, [allModules, allCards, state, now]);

  const readinessPct = useMemo(() => {
    const sum = moduleMetrics.reduce((acc, m) => acc + m.mastery, 0);
    return Math.round(sum / Math.max(1, moduleMetrics.length));
  }, [moduleMetrics]);

  const sortedModules = useMemo(() => {
    if (moduleSort === 'weakest') {
      return [...moduleMetrics].sort((a, b) => a.mastery - b.mastery);
    }
    return moduleMetrics;
  }, [moduleMetrics, moduleSort]);

  // Smart "Next Best Action"
  const nextAction = useMemo(() => {
    if (mistakeCount >= 3) {
      return {
        eyebrow: 'Priority Repair',
        title: `Clear ${mistakeCount} Mistake Bank items`,
        subtitle: 'Get each missed question right twice in a row to graduate it.',
        cta: 'Drill Mistakes',
        action: () => onLaunchQuizMode('mistakes'),
      };
    }
    const firstUnstudied = moduleMetrics.find((m) => !m.studied);
    if (firstUnstudied && state.studiedModules.length < 3) {
      return {
        eyebrow: `Next Lesson · Module ${firstUnstudied.module.id}`,
        title: firstUnstudied.module.shortTitle,
        subtitle: `${firstUnstudied.module.estimatedMinutes} min read with Step Visualizer & Live Python 3 Runner.`,
        cta: 'Continue Lesson',
        action: () => onOpenLesson(firstUnstudied.module.id),
      };
    }
    if (dueCards.length > 0) {
      const weakestWithDue = [...moduleMetrics]
        .filter((m) => m.dueInModule > 0)
        .sort((a, b) => a.mastery - b.mastery)[0];
      return {
        eyebrow: 'Spaced Repetition Due',
        title: `${dueCards.length} flashcards ready`,
        subtitle: weakestWithDue
          ? `Focus on Module ${weakestWithDue.module.id}: ${weakestWithDue.module.shortTitle}`
          : 'Keep your SM-2 retention intervals sharp.',
        cta: 'Review Cards',
        action: () => onOpenCardsFilter('due'),
      };
    }
    return {
      eyebrow: 'Mastery Challenge',
      title: 'Take the Boss Mode Drill',
      subtitle: `${BOSS_QUESTIONS.length} multi-concept Python questions built to beat subtle traps.`,
      cta: 'Start Boss Mode',
      action: () => onLaunchQuizMode('boss'),
    };
  }, [
    mistakeCount,
    moduleMetrics,
    state.studiedModules.length,
    dueCards.length,
    onLaunchQuizMode,
    onOpenLesson,
    onOpenCardsFilter,
  ]);

  // Apple Fitness-style readiness ring math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.max(4, readinessPct) / 100) * circumference;

  const latestQuiz = state.quizHistory[0];

  return (
    <div className="space-y-5">
      {/* Tappable Study Goal Countdown & Quick Pills */}
      <div className="flex items-center justify-between gap-2 -mt-2 flex-wrap">
        <button
          type="button"
          onClick={onOpenMidtermDate}
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-70"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>
            {daysLeft > 0
              ? `Goal in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`
              : daysLeft === 0
              ? 'Study Goal Today!'
              : 'Set Study Goal'}
          </span>
          <ChevronRight className="w-3.5 h-3.5 opacity-70" />
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAbout}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[#3A3A3C] dark:text-[#D1D1D6] text-[12px] font-semibold ios-press"
          >
            <Info className="w-3.5 h-3.5" />
            <span>About</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onAskTutor({
                source: 'general',
                title: 'PyPath Python 3 Study Coach',
                prompt: `Learner mastery is ${readinessPct}% across 8 Python modules with ${state.streakDays}-day streak.`,
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[12px] font-semibold ios-press"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Ask AI</span>
          </button>
        </div>
      </div>

      {/* Portfolio Demo Mode Banner */}
      {state.isDemoMode && (
        <div className="rounded-[16px] px-3.5 py-2.5 bg-[#5856D6]/10 dark:bg-[#5E5CE6]/18 border border-[#5856D6]/25 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#5856D6] dark:text-[#9E9BFF] shrink-0" />
            <p className="text-[12.5px] font-medium text-black/85 dark:text-white/90 truncate">
              <span className="font-bold">Demo Mode:</span> Exploring a 7-day learner profile
            </p>
          </div>
          <button
            type="button"
            onClick={onResetDemoMode}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-[#2C2C2E] text-[11.5px] font-semibold text-[#5856D6] dark:text-[#9E9BFF] border border-[#5856D6]/20 ios-press"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Start Blank</span>
          </button>
        </div>
      )}

      {/* Dismissible iOS Safari Add to Home Screen / PWA Install Banner */}
      <PWAInstallBanner
        dismissed={state.pwaBannerDismissed}
        onDismiss={onDismissPwaBanner}
      />

      {/* Hero Mastery Ring + Continue Learning Card */}
      <section className="ios-card p-4 space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative w-[92px] h-[92px] shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 92 92">
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                strokeWidth="8.5"
                className="stroke-[#E5E5EA] dark:stroke-[#2C2C2E]"
              />
              <circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                strokeWidth="8.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className={`transition-all duration-700 ${
                  readinessPct >= 75
                    ? 'stroke-[#34C759] dark:stroke-[#30D158]'
                    : readinessPct >= 40
                    ? 'stroke-[#007AFF] dark:stroke-[#0A84FF]'
                    : 'stroke-[#5856D6] dark:stroke-[#5E5CE6]'
                }`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[22px] font-bold tracking-tight text-black dark:text-white tabular-nums leading-none">
                {readinessPct}%
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                Mastery
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#007AFF] dark:text-[#0A84FF]">
              {nextAction.eyebrow}
            </span>
            <h2 className="text-[18px] font-bold tracking-tight text-black dark:text-white leading-snug">
              {nextAction.title}
            </h2>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] leading-snug line-clamp-2">
              {nextAction.subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={nextAction.action}
          className="w-full min-h-[48px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15px] font-semibold flex items-center justify-center gap-2 ios-press shadow-[0_4px_14px_rgba(0,122,255,0.28)]"
        >
          <span>{nextAction.cta}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* 2x2 iOS Widget Grid */}
      <section className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onOpenCardsFilter('due')}
          className="ios-card p-3.5 text-left space-y-2 ios-press"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-[10px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] tabular-nums">
              {masteredCardsCount}/{allCards.length}
            </span>
          </div>
          <div>
            <div className="text-[22px] font-bold tracking-tight text-black dark:text-white tabular-nums leading-tight">
              {dueCards.length}
            </div>
            <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Cards Due Now
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('lab')}
          className="ios-card p-3.5 text-left space-y-2 ios-press"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-[10px] bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#248A3D] dark:text-[#30D158] flex items-center justify-center">
              <Terminal className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] tabular-nums">
              {totalLabCount} total
            </span>
          </div>
          <div>
            <div className="text-[22px] font-bold tracking-tight text-black dark:text-white tabular-nums leading-tight">
              {totalLabSolved}
            </div>
            <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Lab &amp; Sandbox Solved
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onLaunchQuizMode(mistakeCount > 0 ? 'mistakes' : 'quick')}
          className="ios-card p-3.5 text-left space-y-2 ios-press"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-[10px] bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#FF3B30] dark:text-[#FF453A] flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] tabular-nums">
              {allQuestions.length} Qs
            </span>
          </div>
          <div>
            <div className="text-[22px] font-bold tracking-tight text-black dark:text-white tabular-nums leading-tight">
              {mistakeCount}
            </div>
            <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              Mistake Bank
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onLaunchQuizMode('midterm')}
          className="ios-card p-3.5 text-left space-y-2 ios-press"
        >
          <div className="flex items-center justify-between">
            <span className="w-8 h-8 rounded-[10px] bg-[#FF9500]/14 dark:bg-[#FF9F0A]/20 text-[#D97706] dark:text-[#FF9F0A] flex items-center justify-center">
              {latestQuiz ? <Trophy className="w-4 h-4" /> : <Flame className="w-4 h-4" />}
            </span>
            <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] tabular-nums">
              {state.streakDays}d streak
            </span>
          </div>
          <div>
            <div className="text-[22px] font-bold tracking-tight text-black dark:text-white tabular-nums leading-tight">
              {latestQuiz ? `${Math.round((latestQuiz.score / latestQuiz.total) * 100)}%` : '30 Qs'}
            </div>
            <div className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              {latestQuiz ? 'Last Quiz Score' : 'Mastery Exam'}
            </div>
          </div>
        </button>
      </section>

      {/* Weakest Skill Diagnostic Insight Pill (launches 5-question targeted repair drill) */}
      <button
        type="button"
        onClick={() => onLaunchSkillDrill(weakestSkill.tag)}
        className="w-full ios-card px-4 py-3.5 flex items-center justify-between gap-3 text-left border border-[#5856D6]/22 dark:border-[#5E5CE6]/30 ios-press"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-[12px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
                Weakest Skill
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${SKILL_TAG_META[weakestSkill.tag].colorClass}`}
              >
                {weakestSkill.tag}
              </span>
            </div>
            <p className="text-[13.5px] font-bold text-black dark:text-white leading-snug mt-0.5 truncate">
              {weakestSkill.accuracyPct !== null
                ? `${weakestSkill.accuracyPct}% accuracy · Repair 5 Qs`
                : weakestSkill.mistakeCount > 0
                ? `${weakestSkill.mistakeCount} missed · Repair 5 Qs`
                : '5-Question Targeted Repair Drill'}
            </p>
            <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D] truncate">
              {SKILL_TAG_META[weakestSkill.tag].shortDesc}
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A] shrink-0" />
      </button>

      {/* Mastery Boss Mode Highlight Card */}
      <button
        type="button"
        onClick={() => onLaunchQuizMode('boss')}
        className="w-full text-left ios-card p-4 ios-press border border-[#FF9500]/30 dark:border-[#FF9F0A]/30 bg-gradient-to-br from-[#FF9500]/10 via-white to-[#5856D6]/8 dark:from-[#FF9F0A]/14 dark:via-[#1C1C1E] dark:to-[#5E5CE6]/14"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-[14px] bg-[#FF9500] dark:bg-[#FF9F0A] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Swords className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#D97706] dark:text-[#FF9F0A]">
                Mastery Boss Mode
              </span>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#FF9500]/15 text-[#D97706] dark:text-[#FF9F0A]">
                {BOSS_QUESTIONS.length} Hard Qs
              </span>
            </div>
            <p className="text-[15px] font-bold text-black dark:text-white leading-snug mt-0.5">
              Multi-Concept Python Challenges
            </p>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] leading-snug">
              Precedence + slicing + scope + comprehensions + loops &amp; functions combined.
            </p>
          </div>
          <ChevronRight className="w-5 h-5 text-[#C7C7CC] dark:text-[#48484A] shrink-0" />
        </div>
      </button>

      {/* Python 3.14 Code IDE & Jupyter Notebooks (.ipynb) Quick Launch */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenIDE}
          className="ios-card p-3.5 text-left space-y-2 border border-[#007AFF]/20 dark:border-[#0A84FF]/25 ios-press"
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-[11px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/22 text-[#007AFF] dark:text-[#64D2FF] flex items-center justify-center">
              <Terminal className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#34C759]/14 text-[#15803D] dark:text-[#30D158]">
              Py 3.14
            </span>
          </div>
          <div>
            <div className="text-[14px] font-bold text-black dark:text-white leading-tight">
              Write Python IDE
            </div>
            <div className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Multi-file editor &amp; plots
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenNotebooks}
          className="ios-card p-3.5 text-left space-y-2 border border-[#5856D6]/20 dark:border-[#5E5CE6]/25 ios-press"
        >
          <div className="flex items-center justify-between">
            <span className="w-9 h-9 rounded-[11px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#A5A3FF] flex items-center justify-center">
              <FileCode2 className="w-4 h-4" />
            </span>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#5856D6]/12 text-[#5856D6] dark:text-[#A5A3FF]">
              .ipynb
            </span>
          </div>
          <div>
            <div className="text-[14px] font-bold text-black dark:text-white leading-tight">
              Notebooks IDE
            </div>
            <div className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
              Pandas, Matplotlib &amp; CSV
            </div>
          </div>
        </button>
      </div>

      {/* Quick Access Strip: Live Playground, Reference Sheet, Common Traps, About */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenPlayground}
          className="ios-card px-3.5 py-3 flex items-center gap-2.5 text-left ios-press"
        >
          <span className="w-8 h-8 rounded-[10px] bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#248A3D] dark:text-[#30D158] flex items-center justify-center shrink-0">
            <Play className="w-3.5 h-3.5 fill-current" />
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-black dark:text-white truncate">
              Python Sandbox
            </div>
            <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">
              10 live challenges
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenCramSheet}
          className="ios-card px-3.5 py-3 flex items-center gap-2.5 text-left ios-press"
        >
          <span className="w-8 h-8 rounded-[10px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
            <FileText className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-black dark:text-white truncate">
              Reference Sheet
            </div>
            <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">1-page PDF ref</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenCardsFilter('traps')}
          className="ios-card px-3.5 py-3 flex items-center gap-2.5 text-left ios-press"
        >
          <span className="w-8 h-8 rounded-[10px] bg-[#FF9500]/14 text-[#D97706] dark:text-[#FF9F0A] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-black dark:text-white truncate">
              Python Traps
            </div>
            <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">High-yield cards</div>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          className="ios-card px-3.5 py-3 flex items-center gap-2.5 text-left ios-press"
        >
          <span className="w-8 h-8 rounded-[10px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/20 text-[#5856D6] dark:text-[#9E9BFF] flex items-center justify-center shrink-0">
            <Info className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-black dark:text-white truncate">
              About PyPath
            </div>
            <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">By You Phatyuth</div>
          </div>
        </button>
      </div>

      {/* Module Mastery Inset Grouped List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#6E6E73] dark:text-[#98989D]">
            PyPath 8-Module Curriculum
          </h2>
          <div className="w-[178px]">
            <IOSSegmentedControl
              size="sm"
              value={moduleSort}
              onChange={setModuleSort}
              options={[
                { value: 'order', label: `All (1–${allModules.length})` },
                { value: 'weakest', label: 'Weakest' },
              ]}
            />
          </div>
        </div>

        <IOSGroupedList>
          {sortedModules.map(({ module, mastery, dueInModule, studied }) => (
            <button
              key={module.id}
              type="button"
              onClick={() => onOpenLesson(module.id)}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-black/5 dark:active:bg-white/5 transition-colors"
            >
              <div
                className={`w-9 h-9 rounded-[11px] flex items-center justify-center text-[13px] font-bold shrink-0 tabular-nums ${
                  mastery >= 75
                    ? 'bg-[#34C759]/14 text-[#248A3D] dark:text-[#30D158]'
                    : studied
                    ? 'bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF]'
                    : 'bg-[#E5E5EA] dark:bg-[#2C2C2E] text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                M{module.id}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-semibold text-black dark:text-white truncate">
                    {module.shortTitle}
                  </span>
                  <span className="text-[13px] font-bold tabular-nums text-[#6E6E73] dark:text-[#98989D] shrink-0">
                    {mastery}%
                  </span>
                </div>

                <div className="h-[5px] rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      mastery >= 75
                        ? 'bg-[#34C759] dark:bg-[#30D158]'
                        : mastery >= 40
                        ? 'bg-[#007AFF] dark:bg-[#0A84FF]'
                        : 'bg-[#FF9500] dark:bg-[#FF9F0A]'
                    }`}
                    style={{ width: `${Math.max(mastery, 3)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                  <span className="truncate">{module.notebooks[0]}</span>
                  {dueInModule > 0 && (
                    <span className="shrink-0 font-semibold text-[#007AFF] dark:text-[#0A84FF] tabular-nums">
                      {dueInModule} due
                    </span>
                  )}
                </div>
              </div>

              <ChevronRight className="w-4 h-4 text-[#C7C7CC] dark:text-[#48484A] shrink-0" />
            </button>
          ))}
        </IOSGroupedList>
      </div>
    </div>
  );
};
