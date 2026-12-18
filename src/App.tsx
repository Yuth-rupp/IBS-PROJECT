import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  Loader2,
  Maximize2,
  PanelRightOpen,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AppTab,
  CodeStepperSpec,
  CustomModule,
  LabMode,
  ModuleId,
  PaperGradeRecord,
  PomodoroState,
  QuizAttempt,
  RightDockTab,
  SkillTag,
  SM2Rating,
  StudyState,
  ThemeMode,
  TutorContext,
  ViewportPreviewMode,
} from './types';
import { FLASHCARDS } from './data/flashcards';
import { LESSON_MAP } from './data/lessons';
import { LESSON_STEPPERS } from './data/steppers';
import { isCardDue, scheduleSM2 } from './lib/sm2';
import {
  bumpStreak,
  createDefaultState,
  createDemoState,
  hasSavedStudyState,
  loadStudyState,
  saveStudyState,
} from './lib/storage';
import { playTimerChime } from './lib/sounds';
import { LiquidGlassTabBar } from './components/LiquidGlassTabBar';
import { DesktopRail } from './components/DesktopRail';
import { DesktopRightDock } from './components/DesktopRightDock';
import { PomodoroModal, PomodoroTrigger } from './components/PomodoroPill';
import { BackupModal } from './components/BackupModal';
import { MidtermDateModal } from './components/MidtermDateModal';
import { AITutorSheet } from './components/AITutorSheet';
import { CramSheetModal } from './components/CramSheetModal';
import { NotebookImportSheet } from './components/NotebookImportSheet';
import { OnboardingSheet } from './components/OnboardingSheet';
import { AboutModal } from './components/AboutModal';
import { HomeView } from './components/HomeView';
import { LessonsView } from './components/LessonsView';
import { CardDeckFilter, CardsView } from './components/CardsView';
import { LabView } from './components/LabView';
import { NotebooksView } from './components/NotebooksView';
import { QuizLaunchRequest, QuizView } from './components/QuizView';
import { SmartImportSheet, SmartImportTab } from './components/SmartImportSheet';
import { ClipboardHandoffBanner } from './components/ClipboardHandoffBanner';
import { WorkspaceErrorBoundary } from './components/WorkspaceErrorBoundary';
import {
  clearAllWorkspaceFiles,
  hydrateWorkspaceFilesFromIndexedDb,
  restoreSampleWorkspaceFiles,
} from './lib/workspaceFiles';
import {
  clearAllScripts,
  hydrateScriptsFromIndexedDb,
  restoreSampleScripts,
} from './lib/scriptStorage';
import {
  clearAllNotebooks,
  hydrateUserNotebooksFromIndexedDb,
  restoreSampleNotebooks,
} from './lib/notebookStorage';
import {
  buildCleanUrlAfterImport,
  fetchAndImportTelegramFile,
  fetchAndImportUrl,
  parseImportLinkParams,
} from './lib/smartImport';

const ACTIVE_TAB_KEY = 'pypath_active_tab_v1';
const VALID_TABS: AppTab[] = ['home', 'lessons', 'cards', 'lab', 'notebooks', 'quiz'];

const TAB_TITLES: Record<AppTab, string> = {
  home: 'PyPath',
  lessons: 'Lessons',
  cards: 'Flashcards',
  lab: 'Code Lab',
  notebooks: 'Notebooks',
  quiz: 'Quiz & Exam',
};

const DEFAULT_TUTOR_CONTEXT: TutorContext = {
  source: 'general',
  title: 'PyPath Python 3 AI Coach',
  prompt:
    'Ask anything about Modules 1–8, code traces, Python 3 edge cases, loops & functions, or bilingual Khmer explanations.',
};

const DEFAULT_DOCK_CODE = `# Python 3.14 Scratchpad
# Write code here and press Run (or Cmd/Ctrl + Enter).
`;

const DEFAULT_STEPPER: CodeStepperSpec =
  LESSON_STEPPERS['m2-scope'] || Object.values(LESSON_STEPPERS)[0];

function findStepperForModule(moduleId: ModuleId): CodeStepperSpec | undefined {
  const prefix = `m${moduleId}-`;
  const entry = Object.entries(LESSON_STEPPERS).find(([key]) =>
    key.startsWith(prefix)
  );
  return entry?.[1];
}

export default function App() {
  const initialStateRef = useRef<StudyState | null>(null);
  if (initialStateRef.current === null) {
    initialStateRef.current = loadStudyState();
  }
  const [state, setState] = useState<StudyState>(() => initialStateRef.current!);
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_TAB_KEY) as AppTab | null;
      if (saved && VALID_TABS.includes(saved)) return saved;
    } catch {
      // ignore
    }
    return 'home';
  });
  const [activeLessonId, setActiveLessonId] = useState<ModuleId | null>(null);
  const [cardsFilter, setCardsFilter] = useState<CardDeckFilter>('due');
  const [quizLaunch, setQuizLaunch] = useState<QuizLaunchRequest | null>(null);
  const [labLaunch, setLabLaunch] = useState<{ mode: LabMode; nonce: number } | null>(null);

  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(
    () => !initialStateRef.current!.onboardingCompleted && !hasSavedStudyState()
  );
  const [aboutOpen, setAboutOpen] = useState(false);
  const [pomodoroOpen, setPomodoroOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [midtermModalOpen, setMidtermModalOpen] = useState(false);
  const [cramSheetOpen, setCramSheetOpen] = useState(false);
  const [importSheetOpen, setImportSheetOpen] = useState(false);

  // Unified Smart Import sheet, #import=clipboard handoff, and ?tg_file / ?import_url auto-import
  const [smartImportOpen, setSmartImportOpen] = useState(false);
  const [smartImportTab, setSmartImportTab] = useState<SmartImportTab>('telegram');
  const [clipboardBannerVisible, setClipboardBannerVisible] = useState(false);
  const [linkImportBanner, setLinkImportBanner] = useState<{
    status: 'loading' | 'success' | 'error';
    message: string;
  } | null>(null);
  const handledLinkImportKeyRef = useRef<string | null>(null);
  const linkImportDismissTimerRef = useRef<number | null>(null);
  const [selectedNotebookReq, setSelectedNotebookReq] = useState<{
    notebookId: string;
    autoRun?: boolean;
    nonce: number;
  } | null>(null);
  const [selectedScriptReq, setSelectedScriptReq] = useState<{
    scriptId: string;
    autoRun?: boolean;
    nonce: number;
  } | null>(null);

  // Mobile/iPhone bottom sheet tutor state
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorContext, setTutorContext] = useState<TutorContext>(DEFAULT_TUTOR_CONTEXT);

  // Desktop (>= 1024px) split-view right dock state
  const [desktopDockOpen, setDesktopDockOpen] = useState(true);
  const [desktopDockTab, setDesktopDockTab] = useState<RightDockTab>('runner');
  const [dockRunnerCode, setDockRunnerCode] = useState<string>(DEFAULT_DOCK_CODE);
  const [dockRunnerTitle, setDockRunnerTitle] = useState<string>('Python 3 Scratchpad');
  const [dockStepperSpec, setDockStepperSpec] = useState<CodeStepperSpec>(DEFAULT_STEPPER);

  const [previewMode, setPreviewMode] = useState<ViewportPreviewMode>('responsive');
  const [isDesktopViewport, setIsDesktopViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false
  );

  const mobileScrollRef = useRef<HTMLElement | null>(null);
  const desktopScrollRef = useRef<HTMLElement | null>(null);

  const [pomodoro, setPomodoro] = useState<PomodoroState>({
    phase: 'focus',
    secondsLeft: 25 * 60,
    isRunning: false,
    completedSessions: 0,
    justCompleted: false,
  });

  // Track desktop >= 1024px viewport for dual-class layout
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktopViewport(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Hydrate IndexedDB workspace stores (auto-migrating any legacy localStorage items)
  useEffect(() => {
    void hydrateWorkspaceFilesFromIndexedDb();
    void hydrateScriptsFromIndexedDb();
    void hydrateUserNotebooksFromIndexedDb();
  }, []);

  // Listen for iPhone Share Sheet Shortcut handoff (#import=clipboard)
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.toLowerCase().includes('import=clipboard')) {
        setClipboardBannerVisible(true);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Persist StudyState cleanly
  useEffect(() => {
    saveStudyState(state);
  }, [state]);

  // Persist active tab so closing & reopening lands on the user's exact workspace
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_TAB_KEY, activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  // Apply Calm / Reduced Motion class on document root (ON by default)
  useEffect(() => {
    document.documentElement.classList.toggle('calm-motion', state.calmMotion !== false);
  }, [state.calmMotion]);

  // Apply Light / Dark / System OLED theme
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const dark =
        state.theme === 'dark' || (state.theme === 'system' && media.matches);
      root.classList.toggle('dark', dark);
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [state.theme]);

  // Global Pomodoro tick
  useEffect(() => {
    if (!pomodoro.isRunning) return;
    const id = window.setInterval(() => {
      setPomodoro((prev) => {
        if (prev.secondsLeft > 1) {
          return { ...prev, secondsLeft: prev.secondsLeft - 1 };
        }
        const nextPhase = prev.phase === 'focus' ? 'break' : 'focus';
        return {
          phase: nextPhase,
          secondsLeft: nextPhase === 'focus' ? 25 * 60 : 5 * 60,
          isRunning: false,
          completedSessions:
            prev.phase === 'focus' ? prev.completedSessions + 1 : prev.completedSessions,
          justCompleted: true,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomodoro.isRunning]);

  // Play calm completion chime when Pomodoro phase finishes
  useEffect(() => {
    if (pomodoro.justCompleted) {
      playTimerChime(state.soundEnabled);
    }
  }, [pomodoro.justCompleted, state.soundEnabled]);

  const isIphoneFrame = previewMode === 'iphone';
  const useDesktopSplitLayout = isDesktopViewport && !isIphoneFrame;

  const scrollToTop = () => {
    mobileScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    desktopScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'lessons' && activeTab === 'lessons') {
      setActiveLessonId(null);
    }
    setActiveTab(tab);
    scrollToTop();
  };

  const syncLessonToDesktopDock = useCallback((moduleId: ModuleId | null) => {
    if (moduleId === null) return;
    const lesson = LESSON_MAP[moduleId];
    if (lesson?.tryItLiveCode) {
      setDockRunnerCode(lesson.tryItLiveCode);
      setDockRunnerTitle(lesson.tryItLiveTitle || `Module ${moduleId} Sandbox`);
    }
    const matchingStepper = findStepperForModule(moduleId);
    if (matchingStepper) {
      setDockStepperSpec(matchingStepper);
    }
  }, []);

  const handleOpenLesson = useCallback(
    (moduleId: ModuleId) => {
      setActiveLessonId(moduleId);
      setActiveTab('lessons');
      syncLessonToDesktopDock(moduleId);
      scrollToTop();
    },
    [syncLessonToDesktopDock]
  );

  const openTutor = useCallback(
    (ctx?: TutorContext) => {
      setTutorContext(ctx ?? DEFAULT_TUTOR_CONTEXT);
      if (isDesktopViewport && previewMode !== 'iphone') {
        setDesktopDockOpen(true);
        setDesktopDockTab('tutor');
      } else {
        setTutorOpen(true);
      }
    },
    [isDesktopViewport, previewMode]
  );

  const handleSendToSplitPane = useCallback((code: string, title?: string) => {
    setDockRunnerCode(code);
    if (title) setDockRunnerTitle(title);
    setDesktopDockOpen(true);
    setDesktopDockTab('runner');
  }, []);

  const clearImportHash = useCallback(() => {
    if (window.location.hash.toLowerCase().includes('import=clipboard')) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, []);

  const handleOpenSmartImport = useCallback((tab: SmartImportTab = 'telegram') => {
    setSmartImportTab(tab);
    setSmartImportOpen(true);
  }, []);

  const handleOpenImportedNotebook = useCallback((notebookId: string, autoRun = false) => {
    setSelectedNotebookReq({ notebookId, autoRun, nonce: Date.now() });
    setActiveTab('notebooks');
    scrollToTop();
  }, []);

  const handleOpenImportedScript = useCallback((scriptId: string, autoRun = false) => {
    setLabLaunch({ mode: 'ide', nonce: Date.now() });
    setSelectedScriptReq({ scriptId, autoRun, nonce: Date.now() });
    setActiveTab('lab');
    scrollToTop();
  }, []);

  // Auto-import notebooks & scripts from ?tg_file=<id>&name=<filename> or ?import_url=<url> (search or hash)
  useEffect(() => {
    const processIncomingLink = async () => {
      const req = parseImportLinkParams(window.location.search, window.location.hash);
      if (!req) return;
      if (handledLinkImportKeyRef.current === req.rawKey) return;
      handledLinkImportKeyRef.current = req.rawKey;

      // Clear URL parameters immediately so reload doesn't re-import
      const cleanUrl = buildCleanUrlAfterImport(
        window.location.pathname,
        window.location.search,
        window.location.hash
      );
      window.history.replaceState(null, '', cleanUrl);

      if (linkImportDismissTimerRef.current !== null) {
        window.clearTimeout(linkImportDismissTimerRef.current);
        linkImportDismissTimerRef.current = null;
      }

      // Skip onboarding sheet if the user landed directly from a Telegram or file link
      setOnboardingOpen(false);
      setState((prev) =>
        prev.onboardingCompleted ? prev : { ...prev, onboardingCompleted: true }
      );

      const isScriptHint = req.filename?.toLowerCase().endsWith('.py');
      const loadingMessage =
        req.kind === 'telegram'
          ? isScriptHint
            ? 'Opening script from Telegram...'
            : 'Opening notebook from Telegram...'
          : req.filename
          ? `Opening ${req.filename}...`
          : 'Opening notebook from link...';

      setLinkImportBanner({ status: 'loading', message: loadingMessage });

      try {
        // Ensure IndexedDB stores finish hydrating before saving the imported file
        await Promise.all([
          hydrateUserNotebooksFromIndexedDb(),
          hydrateScriptsFromIndexedDb(),
          hydrateWorkspaceFilesFromIndexedDb(),
        ]);

        const result =
          req.kind === 'telegram'
            ? await fetchAndImportTelegramFile(req.fileId, req.filename)
            : await fetchAndImportUrl(req.url, req.filename);

        if (result.error || !result.summary) {
          setLinkImportBanner({
            status: 'error',
            message: result.error || 'Could not import the linked file.',
          });
          return;
        }

        const s = result.summary;
        if (s.notebooks.length > 0) {
          const nb = s.notebooks[0];
          handleOpenImportedNotebook(nb.id, true);
          setLinkImportBanner({
            status: 'success',
            message: `Opened ${nb.filename || nb.title}`,
          });
        } else if (s.scripts.length > 0) {
          const sc = s.scripts[0];
          handleOpenImportedScript(sc.id, false);
          setLinkImportBanner({
            status: 'success',
            message: `Opened ${sc.name} in Code IDE`,
          });
        } else if (s.datasets.length > 0) {
          setActiveTab('notebooks');
          setLinkImportBanner({
            status: 'success',
            message: `Mounted /${s.datasets[0].name} in Python 3.14`,
          });
        } else {
          setLinkImportBanner({
            status: 'error',
            message: 'No runnable .ipynb or .py file was found at that link.',
          });
          return;
        }

        linkImportDismissTimerRef.current = window.setTimeout(() => {
          setLinkImportBanner(null);
          linkImportDismissTimerRef.current = null;
        }, 2800);
      } catch {
        setLinkImportBanner({
          status: 'error',
          message: 'Could not import the linked file right now.',
        });
      }
    };

    void processIncomingLink();
    const onHashChange = () => {
      void processIncomingLink();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [handleOpenImportedNotebook, handleOpenImportedScript]);

  // Derived custom module content
  const customCards = useMemo(
    () => state.customModules.flatMap((cm) => cm.flashcards),
    [state.customModules]
  );
  const customQuestions = useMemo(
    () => state.customModules.flatMap((cm) => cm.questions),
    [state.customModules]
  );
  const nextCustomModuleId = useMemo(() => {
    const maxCustom = state.customModules.reduce(
      (max, cm) => Math.max(max, cm.module.id),
      8
    );
    return maxCustom + 1;
  }, [state.customModules]);

  // Study state mutations
  const handleToggleStudied = (moduleId: ModuleId) => {
    setState((prev) => {
      const exists = prev.studiedModules.includes(moduleId);
      const nextModules = exists
        ? prev.studiedModules.filter((m) => m !== moduleId)
        : [...prev.studiedModules, moduleId];
      return bumpStreak({ ...prev, studiedModules: nextModules });
    });
  };

  const handleCompleteQuickCheck = (
    checkId: string,
    isCorrect: boolean,
    moduleId: ModuleId,
    linkedQuestionId?: string
  ) => {
    setState((prev) => {
      const nextMistakes = { ...prev.mistakeBank };
      if (!isCorrect && linkedQuestionId) {
        const existing = nextMistakes[linkedQuestionId];
        nextMistakes[linkedQuestionId] = {
          questionId: linkedQuestionId,
          moduleId,
          wrongCount: (existing?.wrongCount ?? 0) + 1,
          consecutiveCorrect: 0,
          lastMissed: Date.now(),
        };
      }
      return bumpStreak({
        ...prev,
        quickCheckCompleted: { ...prev.quickCheckCompleted, [checkId]: true },
        mistakeBank: nextMistakes,
      });
    });
  };

  const handleRateCard = (cardId: string, rating: SM2Rating) => {
    setState((prev) => {
      const updated = scheduleSM2(prev.cardStates[cardId], cardId, rating);
      return bumpStreak({
        ...prev,
        cardStates: { ...prev.cardStates, [cardId]: updated },
        totalReviews: prev.totalReviews + 1,
      });
    });
  };

  const handleToggleStar = (cardId: string) => {
    setState((prev) => {
      const exists = prev.starredCards.includes(cardId);
      return {
        ...prev,
        starredCards: exists
          ? prev.starredCards.filter((id) => id !== cardId)
          : [...prev.starredCards, cardId],
      };
    });
  };

  const handleCompleteDrill = (drillId: string) => {
    setState((prev) => {
      if (prev.completedDrills.includes(drillId)) return bumpStreak(prev);
      return bumpStreak({
        ...prev,
        completedDrills: [...prev.completedDrills, drillId],
      });
    });
  };

  const handleCompletePlayground = (exerciseId: string) => {
    setState((prev) => {
      if (prev.completedPlaygroundIds.includes(exerciseId)) return bumpStreak(prev);
      return bumpStreak({
        ...prev,
        completedPlaygroundIds: [...prev.completedPlaygroundIds, exerciseId],
      });
    });
  };

  const handleSavePaperGrade = (record: PaperGradeRecord) => {
    setState((prev) =>
      bumpStreak({
        ...prev,
        paperGrades: { ...prev.paperGrades, [record.drillId]: record },
      })
    );
  };

  const handleFinishQuiz = (
    attempt: QuizAttempt,
    results: { questionId: string; moduleId: ModuleId; skillTag: SkillTag; isCorrect: boolean }[]
  ) => {
    setState((prev) => {
      const nextMistakes = { ...prev.mistakeBank };
      const nextSkillStats = { ...prev.skillStats };

      for (const r of results) {
        const curSkill = nextSkillStats[r.skillTag] ?? { correct: 0, total: 0 };
        nextSkillStats[r.skillTag] = {
          correct: curSkill.correct + (r.isCorrect ? 1 : 0),
          total: curSkill.total + 1,
        };

        const existing = nextMistakes[r.questionId];
        if (!r.isCorrect) {
          nextMistakes[r.questionId] = {
            questionId: r.questionId,
            moduleId: r.moduleId,
            wrongCount: (existing?.wrongCount ?? 0) + 1,
            consecutiveCorrect: 0,
            lastMissed: Date.now(),
          };
        } else if (existing) {
          const nextStreak = existing.consecutiveCorrect + 1;
          if (nextStreak >= 2) {
            delete nextMistakes[r.questionId];
          } else {
            nextMistakes[r.questionId] = {
              ...existing,
              consecutiveCorrect: nextStreak,
            };
          }
        }
      }
      return bumpStreak({
        ...prev,
        quizHistory: [attempt, ...prev.quizHistory].slice(0, 30),
        mistakeBank: nextMistakes,
        skillStats: nextSkillStats,
      });
    });
  };

  const handleImportCustomModule = (customModule: CustomModule) => {
    setState((prev) =>
      bumpStreak({
        ...prev,
        customModules: [...prev.customModules, customModule],
      })
    );
    setActiveLessonId(customModule.module.id);
    setActiveTab('lessons');
    scrollToTop();
  };

  const handleDeleteCustomModule = (moduleId: ModuleId) => {
    setState((prev) => ({
      ...prev,
      customModules: prev.customModules.filter((cm) => cm.module.id !== moduleId),
      studiedModules: prev.studiedModules.filter((id) => id !== moduleId),
    }));
    if (activeLessonId === moduleId) {
      setActiveLessonId(null);
    }
  };

  const handleToggleDemoMode = (enabled: boolean) => {
    if (enabled) {
      setState((prev) => createDemoState(prev.theme));
    } else {
      setState((prev) => ({
        ...createDefaultState(),
        theme: prev.theme,
        onboardingCompleted: true,
      }));
    }
  };

  const dueCardsCount = useMemo(() => {
    const now = Date.now();
    const allCards = [...FLASHCARDS, ...customCards];
    return allCards.filter((c) => isCardDue(state.cardStates[c.id], now)).length;
  }, [state.cardStates, customCards]);

  const mistakesCount = Object.keys(state.mistakeBank).length;
  const showLargeTitle = !(activeTab === 'lessons' && activeLessonId !== null);

  const mainViews = (
    <>
      {showLargeTitle && (
        <div className="mb-3.5">
          <h1 className="text-[32px] sm:text-[34px] font-bold tracking-[-0.025em] leading-[1.12] text-black dark:text-white">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>
      )}

      {activeTab === 'home' && (
        <HomeView
          state={state}
          customModules={state.customModules}
          onNavigate={handleSelectTab}
          onOpenLesson={handleOpenLesson}
          onOpenCardsFilter={(f) => {
            setCardsFilter(f);
            setActiveTab('cards');
            scrollToTop();
          }}
          onLaunchQuizMode={(mode) => {
            setQuizLaunch({ mode, nonce: Date.now() });
            setActiveTab('quiz');
            scrollToTop();
          }}
          onLaunchSkillDrill={(skillTag) => {
            setQuizLaunch({ mode: 'skill', skillTag, nonce: Date.now() });
            setActiveTab('quiz');
            scrollToTop();
          }}
          onOpenIDE={() => {
            setLabLaunch({ mode: 'ide', nonce: Date.now() });
            setActiveTab('lab');
            scrollToTop();
          }}
          onOpenNotebooks={() => {
            setActiveTab('notebooks');
            scrollToTop();
          }}
          onOpenPlayground={() => {
            setLabLaunch({ mode: 'playground', nonce: Date.now() });
            setActiveTab('lab');
            scrollToTop();
          }}
          onOpenCramSheet={() => setCramSheetOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          onResetDemoMode={() => handleToggleDemoMode(false)}
          onDismissPwaBanner={() =>
            setState((prev) => ({ ...prev, pwaBannerDismissed: true }))
          }
          onOpenMidtermDate={() => setMidtermModalOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onAskTutor={openTutor}
        />
      )}

      {activeTab === 'lessons' && (
        <LessonsView
          state={state}
          customModules={state.customModules}
          soundEnabled={state.soundEnabled}
          activeModuleId={activeLessonId}
          onSelectModule={(id) => {
            setActiveLessonId(id);
            syncLessonToDesktopDock(id);
            scrollToTop();
          }}
          onToggleStudied={handleToggleStudied}
          onCompleteQuickCheck={handleCompleteQuickCheck}
          onPracticeCards={(moduleId) => {
            setCardsFilter(moduleId);
            setActiveTab('cards');
            scrollToTop();
          }}
          onJumpToQuiz={() => {
            setActiveTab('quiz');
            scrollToTop();
          }}
          onAskTutor={openTutor}
          onOpenCramSheet={() => setCramSheetOpen(true)}
          onOpenImportNotebook={() => setImportSheetOpen(true)}
          onDeleteCustomModule={handleDeleteCustomModule}
          onSendToSplitPane={useDesktopSplitLayout ? handleSendToSplitPane : undefined}
        />
      )}

      {activeTab === 'cards' && (
        <CardsView
          state={state}
          customCards={customCards}
          customModules={state.customModules}
          soundEnabled={state.soundEnabled}
          initialFilter={cardsFilter}
          onRateCard={handleRateCard}
          onToggleStar={handleToggleStar}
          onAskTutor={openTutor}
        />
      )}

      {activeTab === 'lab' && (
        <LabView
          state={state}
          soundEnabled={state.soundEnabled}
          launchMode={labLaunch}
          onCompleteDrill={handleCompleteDrill}
          onCompletePlayground={handleCompletePlayground}
          onSavePaperGrade={handleSavePaperGrade}
          onAskTutor={openTutor}
          onSendToSplitPane={useDesktopSplitLayout ? handleSendToSplitPane : undefined}
          onOpenNotebooks={() => {
            setActiveTab('notebooks');
            scrollToTop();
          }}
          onOpenSmartImport={() => handleOpenSmartImport('telegram')}
          selectedScriptRequest={selectedScriptReq}
        />
      )}

      {activeTab === 'notebooks' && (
        <WorkspaceErrorBoundary workspaceName="Jupyter Notebooks">
          <NotebooksView
            nextCustomModuleId={nextCustomModuleId}
            onImportCustomModule={handleImportCustomModule}
            onAskTutor={openTutor}
            onOpenCodeIDE={() => {
              setLabLaunch({ mode: 'ide', nonce: Date.now() });
              setActiveTab('lab');
              scrollToTop();
            }}
            onOpenSmartImport={() => handleOpenSmartImport('telegram')}
            selectedNotebookRequest={selectedNotebookReq}
          />
        </WorkspaceErrorBoundary>
      )}

      {activeTab === 'quiz' && (
        <QuizView
          state={state}
          customQuestions={customQuestions}
          customModules={state.customModules}
          soundEnabled={state.soundEnabled}
          launchRequest={quizLaunch}
          onFinishAttempt={handleFinishQuiz}
          onJumpToLesson={handleOpenLesson}
          onAskTutor={openTutor}
        />
      )}
    </>
  );

  // Mobile / Narrow / iPhone Frame Fixed App-Shell (zero wobble, non-scrolling header & tab bar)
  const mobileSurface = (
    <div className="h-full w-full flex flex-col overflow-hidden relative bg-[#F2F2F7] dark:bg-black text-black dark:text-white">
      {/* Steady non-scrolling iOS Top Navigation Bar mounted OUTSIDE <main> */}
      <header className="shrink-0 z-30 pt-safe liquid-glass-header">
        <div
          className={`mx-auto px-4 h-[52px] flex items-center justify-between gap-2 ${
            isIphoneFrame ? 'w-full' : 'max-w-[680px]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2.5 h-[32px] rounded-full bg-[#FF9500]/14 dark:bg-[#FF9F0A]/20 text-[#C96B00] dark:text-[#FF9F0A] text-[12px] font-bold tabular-nums shrink-0">
              <Flame className="w-3.5 h-3.5 fill-current" />
              {state.streakDays}
            </span>

            <span className="text-[15px] font-bold tracking-tight text-black dark:text-white truncate">
              {TAB_TITLES[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PomodoroTrigger state={pomodoro} onClick={() => setPomodoroOpen(true)} />

            <button
              type="button"
              onClick={() => (tutorOpen ? setTutorOpen(false) : openTutor())}
              aria-label="Toggle Bilingual AI Python Tutor"
              className="inline-flex items-center gap-1 h-[34px] px-3 rounded-full bg-gradient-to-r from-[#007AFF] to-[#5856D6] text-white text-[12px] font-semibold shadow-sm ios-press cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Tutor</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open Settings and Backup"
              className="w-[34px] h-[34px] rounded-full bg-black/6 dark:bg-white/10 text-black dark:text-white flex items-center justify-center ios-press"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Single dedicated inner vertical scroll container */}
      <main ref={mobileScrollRef} className="app-scroll-main flex-1 min-h-0">
        <div
          className={`mx-auto w-full px-4 pt-4 pb-safe-tabbar ${
            isIphoneFrame ? '' : 'max-w-[680px]'
          }`}
        >
          {mainViews}
        </div>
      </main>

      {/* Floating Liquid Glass bottom tab bar mounted OUTSIDE <main> */}
      <LiquidGlassTabBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        dueCardsCount={dueCardsCount}
        mistakesCount={mistakesCount}
        contained
      />
    </div>
  );

  // Flagship Desktop Split-Screen Layout (>= 1024px) inside fixed viewport shell
  const desktopSurface = (
    <div className="h-full w-full flex overflow-hidden bg-[#F2F2F7] dark:bg-black text-black dark:text-white">
      <DesktopRail
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        dueCardsCount={dueCardsCount}
        mistakesCount={mistakesCount}
        streakDays={state.streakDays}
        isDemoMode={state.isDemoMode}
        dockOpen={desktopDockOpen}
        onToggleDock={() => setDesktopDockOpen((v) => !v)}
        onOpenCramSheet={() => setCramSheetOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onEnableIphonePreview={() => setPreviewMode('iphone')}
      />

      {/* Center Learning Workspace (~60%) */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <header className="shrink-0 z-20 liquid-glass-header">
          <div className="max-w-[780px] mx-auto px-6 h-[54px] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[14px] font-bold text-black dark:text-white truncate">
                {TAB_TITLES[activeTab]}
              </span>
              {activeTab === 'lessons' && activeLessonId !== null && (
                <span className="text-[12px] font-semibold text-[#6E6E73] dark:text-[#98989D] truncate">
                  · Module {activeLessonId}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PomodoroTrigger state={pomodoro} onClick={() => setPomodoroOpen(true)} />

              <button
                type="button"
                onClick={() => openTutor()}
                className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-full bg-gradient-to-r from-[#007AFF] to-[#5856D6] text-white text-[12px] font-semibold shadow-xs ios-press cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Tutor</span>
              </button>

              {!desktopDockOpen && (
                <button
                  type="button"
                  onClick={() => setDesktopDockOpen(true)}
                  className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-full bg-white dark:bg-[#1C1C1E] border border-black/10 dark:border-white/12 text-[12px] font-semibold text-black dark:text-white ios-press cursor-pointer"
                >
                  <PanelRightOpen className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#0A84FF]" />
                  <span>Split Panel</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main ref={desktopScrollRef} className="app-scroll-main flex-1 min-h-0">
          <div
            className={`w-full mx-auto px-6 pt-5 pb-16 ${
              activeTab === 'notebooks' || activeTab === 'lab'
                ? 'max-w-[1160px]'
                : 'max-w-[780px]'
            }`}
          >
            {mainViews}
          </div>
        </main>
      </div>

      {/* Right Docked Split Panel (~40%) */}
      <DesktopRightDock
        open={desktopDockOpen}
        activeTab={desktopDockTab}
        onChangeTab={setDesktopDockTab}
        onClose={() => setDesktopDockOpen(false)}
        runnerCode={dockRunnerCode}
        runnerTitle={dockRunnerTitle}
        onRunnerCodeChange={setDockRunnerCode}
        activeStepperSpec={dockStepperSpec}
        onSelectStepperSpec={setDockStepperSpec}
        tutorContext={tutorContext}
        onAskTutorWithCode={(code, title) =>
          openTutor({
            source: 'lab',
            title: `Runner · ${title}`,
            prompt: 'Explain what this Python 3 snippet does, trace its output, or help debug any error.',
            code,
          })
        }
        soundEnabled={state.soundEnabled}
      />
    </div>
  );

  return (
    <>
      <div className="h-full w-full overflow-hidden bg-[#F2F2F7] dark:bg-black no-print">
        {/* Floating Exit iPhone Preview Pill when simulating iPhone on desktop */}
        {isIphoneFrame && (
          <div className="hidden lg:flex fixed bottom-5 right-5 z-30">
            <button
              type="button"
              onClick={() => setPreviewMode('responsive')}
              className="liquid-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12.5px] font-semibold text-black dark:text-white ios-press cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#0A84FF]" />
              <span>Exit iPhone Preview</span>
            </button>
          </div>
        )}

        {isIphoneFrame ? (
          <div className="h-full w-full flex items-center justify-center py-6 px-4 bg-[#E5E5EA] dark:bg-[#0A0A0C] overflow-hidden">
            <div className="relative w-[402px] h-[844px] max-h-[92vh] rounded-[50px] border-[10px] border-[#1C1C1E] dark:border-[#2C2C2E] bg-[#F2F2F7] dark:bg-black shadow-[0_28px_80px_rgba(0,0,0,0.35)] overflow-hidden flex flex-col">
              <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-50 w-[108px] h-[26px] rounded-full bg-black" />
              <div className="flex-1 min-h-0 overflow-hidden pt-9">
                {mobileSurface}
              </div>
            </div>
          </div>
        ) : useDesktopSplitLayout ? (
          desktopSurface
        ) : (
          mobileSurface
        )}

        {/* Mobile / Narrow / iPhone Frame AI Tutor Sheet */}
        {!useDesktopSplitLayout && (
          <AITutorSheet
            open={tutorOpen}
            onClose={() => setTutorOpen(false)}
            context={tutorContext}
          />
        )}

        {/* First-Visit Welcome, Placement Check & Demo Mode Sheet */}
        <OnboardingSheet
          open={onboardingOpen}
          onClose={() => {
            setOnboardingOpen(false);
            setState((prev) => ({ ...prev, onboardingCompleted: true }));
          }}
          onStartModule={(moduleId) => {
            setOnboardingOpen(false);
            setState((prev) => ({ ...prev, onboardingCompleted: true }));
            handleOpenLesson(moduleId);
          }}
          onLoadDemoMode={() => {
            setOnboardingOpen(false);
            setState((prev) => createDemoState(prev.theme));
            setActiveTab('home');
            scrollToTop();
          }}
        />

        {/* About PyPath & Creator Portfolio Sheet */}
        <AboutModal
          open={aboutOpen}
          onClose={() => setAboutOpen(false)}
          onOpenCramSheet={() => setCramSheetOpen(true)}
        />

        <NotebookImportSheet
          open={importSheetOpen}
          onClose={() => setImportSheetOpen(false)}
          nextModuleId={nextCustomModuleId}
          onImported={handleImportCustomModule}
        />

        {/* Unified 5-Tab Smart Import Bottom Sheet */}
        <SmartImportSheet
          key={`${smartImportOpen ? 'open' : 'closed'}-${smartImportTab}`}
          open={smartImportOpen}
          onClose={() => setSmartImportOpen(false)}
          initialTab={smartImportTab}
          onOpenNotebook={handleOpenImportedNotebook}
          onOpenScript={handleOpenImportedScript}
        />

        {/* Floating iOS Auto-Import Status Pill (?tg_file / ?import_url) */}
        {linkImportBanner && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-[calc(env(safe-area-inset-top)+58px)] left-1/2 -translate-x-1/2 z-50 max-w-[min(92vw,380px)] px-3.5 py-2.5 rounded-full liquid-glass shadow-[0_10px_30px_rgba(0,0,0,0.16)] border border-black/[0.08] dark:border-white/[0.14] flex items-center gap-2.5"
          >
            {linkImportBanner.status === 'loading' ? (
              <Loader2 className="w-4 h-4 text-[#007AFF] dark:text-[#64D2FF] animate-spin shrink-0" />
            ) : linkImportBanner.status === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#FF3B30] shrink-0" />
            )}
            <span className="text-[12.5px] font-semibold text-black dark:text-white leading-snug line-clamp-2">
              {linkImportBanner.message}
            </span>
            {linkImportBanner.status !== 'loading' && (
              <button
                type="button"
                onClick={() => setLinkImportBanner(null)}
                aria-label="Dismiss import notification"
                className="w-6 h-6 rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[#6E6E73] dark:text-[#AEAEB2] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Instant Share-Sheet Clipboard Handoff Banner (#import=clipboard) */}
        <ClipboardHandoffBanner
          visible={clipboardBannerVisible}
          onDismiss={() => {
            setClipboardBannerVisible(false);
            clearImportHash();
          }}
          onOpenNotebook={(notebookId) => {
            clearImportHash();
            handleOpenImportedNotebook(notebookId);
          }}
          onOpenScript={(scriptId, autoRun) => {
            clearImportHash();
            handleOpenImportedScript(scriptId, autoRun);
          }}
          onFallbackToPasteSheet={() => {
            clearImportHash();
            handleOpenSmartImport('paste');
          }}
        />

        <PomodoroModal
          open={pomodoroOpen}
          onClose={() => setPomodoroOpen(false)}
          state={pomodoro}
          onToggleRun={() =>
            setPomodoro((p) => ({ ...p, isRunning: !p.isRunning, justCompleted: false }))
          }
          onReset={() =>
            setPomodoro((p) => ({
              ...p,
              isRunning: false,
              secondsLeft: p.phase === 'focus' ? 25 * 60 : 5 * 60,
              justCompleted: false,
            }))
          }
          onSwitchPhase={(phase) =>
            setPomodoro((p) => ({
              ...p,
              phase,
              isRunning: false,
              secondsLeft: phase === 'focus' ? 25 * 60 : 5 * 60,
              justCompleted: false,
            }))
          }
          onDismissComplete={() => setPomodoro((p) => ({ ...p, justCompleted: false }))}
        />

        <BackupModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          state={state}
          onImportState={(next) => setState(next)}
          onResetAll={() => {
            setState((prev) => ({
              ...createDefaultState(),
              theme: prev.theme,
              onboardingCompleted: true,
            }));
            void Promise.all([
              clearAllNotebooks(),
              clearAllScripts(),
              clearAllWorkspaceFiles(),
            ]);
          }}
          onToggleDemoMode={handleToggleDemoMode}
          onOpenOnboarding={() => setOnboardingOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          onChangeTheme={(theme: ThemeMode) => setState((prev) => ({ ...prev, theme }))}
          onToggleKhmerHints={(enabled) =>
            setState((prev) => ({ ...prev, showKhmerHintsByDefault: enabled }))
          }
          onToggleSound={(enabled) =>
            setState((prev) => ({ ...prev, soundEnabled: enabled }))
          }
          onToggleCalmMotion={(enabled) =>
            setState((prev) => ({ ...prev, calmMotion: enabled }))
          }
          onRestoreSamples={async () => {
            await Promise.all([
              restoreSampleScripts(),
              restoreSampleNotebooks(),
              restoreSampleWorkspaceFiles(),
            ]);
          }}
          previewMode={previewMode}
          onChangePreviewMode={setPreviewMode}
        />

        <MidtermDateModal
          open={midtermModalOpen}
          onClose={() => setMidtermModalOpen(false)}
          currentDate={state.midtermDate}
          onSave={(midtermDate) => setState((prev) => ({ ...prev, midtermDate }))}
        />
      </div>

      {/* CramSheetModal lives outside .no-print so window.print() cleanly exports only the Reference Sheet */}
      <CramSheetModal open={cramSheetOpen} onClose={() => setCramSheetOpen(false)} />
    </>
  );
}
