import { ModuleId, SkillTag, StudyState } from '../types';
import { isCardMastered } from './sm2';

export const STORAGE_KEY = 'pypath_state_v2';
const LEGACY_STORAGE_KEY = 'pyprep_ibs_state_v1';
export const CURRENT_VERSION = 2;

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDefaultGoalDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 21);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultState(): StudyState {
  return {
    version: CURRENT_VERSION,
    theme: 'system',
    showKhmerHintsByDefault: false,
    soundEnabled: true,
    calmMotion: true,
    pwaBannerDismissed: false,
    onboardingCompleted: false,
    isDemoMode: false,
    midtermDate: getDefaultGoalDate(),
    streakDays: 0,
    lastStudyDay: null,
    studiedModules: [],
    quickCheckCompleted: {},
    cardStates: {},
    starredCards: [],
    completedDrills: [],
    completedPlaygroundIds: [],
    paperGrades: {},
    quizHistory: [],
    mistakeBank: {},
    skillStats: {},
    customModules: [],
    totalReviews: 0,
  };
}

/**
 * Generates realistic portfolio showcase data so visitors can immediately explore
 * mastery rings, SM-2 intervals, weakest skill diagnostics, lab history, and Mistake Bank.
 */
export function createDemoState(currentTheme: StudyState['theme'] = 'system'): StudyState {
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const today = getTodayISO();

  const masteredCards = [
    'fc-1-1', 'fc-1-2', 'fc-1-3', 'fc-1-4', 'fc-1-5', 'fc-1-6',
    'fc-2-1', 'fc-2-2', 'fc-2-3', 'fc-2-4', 'fc-2-5', 'fc-2-6',
    'fc-3-1', 'fc-3-2', 'fc-3-3', 'fc-3-4', 'fc-3-5',
    'fc-4-1', 'fc-4-2', 'fc-4-3', 'fc-4-5',
    'fc-5-1', 'fc-5-2', 'fc-5-3', 'fc-5-4',
    'fc-6-1', 'fc-6-2', 'fc-6-3',
    'fc-7-1', 'fc-7-2', 'fc-7-4',
    'fc-8-1', 'fc-8-2', 'fc-8-3',
  ];

  const dueSoonCards = [
    'fc-4-4', 'fc-4-6', 'fc-5-5', 'fc-6-4', 'fc-7-3', 'fc-8-4', 'fc-8-5',
  ];

  const cardStates: StudyState['cardStates'] = {};
  masteredCards.forEach((cardId, idx) => {
    cardStates[cardId] = {
      cardId,
      easeFactor: 2.5 + (idx % 3) * 0.1,
      intervalDays: 6 + (idx % 5) * 2,
      repetitions: 3 + (idx % 2),
      dueDate: now + (2 + (idx % 6)) * DAY,
      lastReviewed: now - DAY,
      lapses: idx % 7 === 0 ? 1 : 0,
    };
  });

  dueSoonCards.forEach((cardId, idx) => {
    cardStates[cardId] = {
      cardId,
      easeFactor: 2.15,
      intervalDays: 1,
      repetitions: 1,
      dueDate: now - (idx + 1) * 3600 * 1000, // Due now!
      lastReviewed: now - 2 * DAY,
      lapses: 1,
    };
  });

  return {
    version: CURRENT_VERSION,
    theme: currentTheme,
    showKhmerHintsByDefault: false,
    soundEnabled: true,
    calmMotion: true,
    pwaBannerDismissed: true,
    onboardingCompleted: true,
    isDemoMode: true,
    midtermDate: getDefaultGoalDate(),
    streakDays: 7,
    lastStudyDay: today,
    studiedModules: [1, 2, 3, 4, 5, 6],
    quickCheckCompleted: {
      'qc-m1-1': true,
      'qc-m1-2': true,
      'qc-m2-1': true,
      'qc-m2-2': true,
      'qc-m3-1': true,
      'qc-m3-2': true,
      'qc-m4-1': true,
      'qc-m4-2': true,
      'qc-m5-1': true,
      'qc-m5-2': true,
      'qc-m6-1': true,
      'qc-m6-2': true,
    },
    cardStates,
    starredCards: ['fc-4-4', 'fc-6-2', 'fc-7-3', 'fc-8-4'],
    completedDrills: [
      'lab-pred-1', 'lab-pred-2', 'lab-pred-3', 'lab-pred-4', 'lab-pred-5',
      'lab-bug-1', 'lab-bug-2', 'lab-bug-3',
      'lab-fill-1', 'lab-fill-2', 'lab-fill-3',
    ],
    completedPlaygroundIds: [
      'pg-1', 'pg-2', 'pg-3', 'pg-4', 'pg-5',
    ],
    paperGrades: {},
    quizHistory: [
      {
        id: 'demo-q-1',
        mode: 'quick',
        date: now - 3 * DAY,
        score: 8,
        total: 10,
        durationSec: 215,
        moduleBreakdown: {
          1: { correct: 2, total: 2 },
          2: { correct: 2, total: 2 },
          3: { correct: 2, total: 2 },
          4: { correct: 1, total: 2 },
          5: { correct: 1, total: 2 },
        },
      },
      {
        id: 'demo-q-2',
        mode: 'midterm',
        date: now - DAY,
        score: 16,
        total: 20,
        durationSec: 640,
        moduleBreakdown: {
          1: { correct: 2, total: 2 },
          2: { correct: 2, total: 2 },
          3: { correct: 3, total: 3 },
          4: { correct: 2, total: 3 },
          5: { correct: 2, total: 3 },
          6: { correct: 2, total: 3 },
          7: { correct: 2, total: 2 },
          8: { correct: 1, total: 2 },
        },
      },
    ],
    mistakeBank: {
      'q-4-3': {
        questionId: 'q-4-3',
        moduleId: 4,
        wrongCount: 2,
        consecutiveCorrect: 0,
        lastMissed: now - DAY,
      },
      'q-5-5': {
        questionId: 'q-5-5',
        moduleId: 5,
        wrongCount: 1,
        consecutiveCorrect: 1,
        lastMissed: now - 2 * DAY,
      },
      'q-6-4': {
        questionId: 'q-6-4',
        moduleId: 6,
        wrongCount: 2,
        consecutiveCorrect: 0,
        lastMissed: now - DAY,
      },
      'q-8-4': {
        questionId: 'q-8-4',
        moduleId: 8,
        wrongCount: 1,
        consecutiveCorrect: 0,
        lastMissed: now - 12 * 3600 * 1000,
      },
    },
    skillStats: {
      Precedence: { correct: 4, total: 7 },
      'Types & Casting': { correct: 8, total: 9 },
      Slicing: { correct: 6, total: 8 },
      Mutation: { correct: 5, total: 6 },
      'Logic Traps': { correct: 4, total: 7 },
      'Scope & Flow': { correct: 7, total: 8 },
      'Loops & Functions': { correct: 3, total: 5 },
    },
    customModules: [],
    totalReviews: 48,
  };
}

function migrateLegacySkillStats(
  rawStats: Record<string, { correct: number; total: number }> | undefined
): Partial<Record<SkillTag, { correct: number; total: number }>> {
  if (!rawStats || typeof rawStats !== 'object') return {};
  const next: Partial<Record<SkillTag, { correct: number; total: number }>> = {};
  const renameMap: Record<string, SkillTag> = {
    'Return Types': 'Types & Casting',
    'Boolean Traps': 'Logic Traps',
    Precedence: 'Precedence',
    'Types & Casting': 'Types & Casting',
    Slicing: 'Slicing',
    Mutation: 'Mutation',
    'Logic Traps': 'Logic Traps',
    'Scope & Flow': 'Scope & Flow',
    'Loops & Functions': 'Loops & Functions',
  };

  for (const [key, val] of Object.entries(rawStats)) {
    const mapped = renameMap[key];
    if (!mapped || !val || typeof val.total !== 'number') continue;
    const prev = next[mapped] || { correct: 0, total: 0 };
    next[mapped] = {
      correct: prev.correct + (Number(val.correct) || 0),
      total: prev.total + (Number(val.total) || 0),
    };
  }
  return next;
}

export function hasSavedStudyState(): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(STORAGE_KEY) ||
        window.localStorage.getItem(LEGACY_STORAGE_KEY)
    );
  } catch {
    return false;
  }
}

export function loadStudyState(): StudyState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    if (!parsed || typeof parsed !== 'object') return createDefaultState();

    const defaults = createDefaultState();
    const hasProgress =
      (Array.isArray(parsed.studiedModules) && parsed.studiedModules.length > 0) ||
      (Array.isArray(parsed.quizHistory) && parsed.quizHistory.length > 0) ||
      Boolean(parsed.totalReviews && parsed.totalReviews > 0);

    return {
      ...defaults,
      ...parsed,
      version: CURRENT_VERSION,
      showKhmerHintsByDefault: Boolean(parsed.showKhmerHintsByDefault),
      soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
      calmMotion: parsed.calmMotion !== undefined ? Boolean(parsed.calmMotion) : true,
      pwaBannerDismissed: Boolean(parsed.pwaBannerDismissed),
      onboardingCompleted:
        parsed.onboardingCompleted !== undefined
          ? Boolean(parsed.onboardingCompleted)
          : hasProgress,
      isDemoMode: Boolean(parsed.isDemoMode),
      studiedModules: Array.isArray(parsed.studiedModules) ? parsed.studiedModules : [],
      quickCheckCompleted:
        parsed.quickCheckCompleted && typeof parsed.quickCheckCompleted === 'object'
          ? parsed.quickCheckCompleted
          : {},
      cardStates:
        parsed.cardStates && typeof parsed.cardStates === 'object' ? parsed.cardStates : {},
      starredCards: Array.isArray(parsed.starredCards) ? parsed.starredCards : [],
      completedDrills: Array.isArray(parsed.completedDrills) ? parsed.completedDrills : [],
      completedPlaygroundIds: Array.isArray(parsed.completedPlaygroundIds)
        ? parsed.completedPlaygroundIds
        : [],
      paperGrades:
        parsed.paperGrades && typeof parsed.paperGrades === 'object' ? parsed.paperGrades : {},
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      mistakeBank:
        parsed.mistakeBank && typeof parsed.mistakeBank === 'object' ? parsed.mistakeBank : {},
      skillStats: migrateLegacySkillStats(
        parsed.skillStats as Record<string, { correct: number; total: number }> | undefined
      ),
      customModules: Array.isArray(parsed.customModules) ? parsed.customModules : [],
    };
  } catch {
    return createDefaultState();
  }
}

export function saveStudyState(state: StudyState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private mode errors gracefully
  }
}

export function bumpStreak(state: StudyState): StudyState {
  const today = getTodayISO();
  if (state.lastStudyDay === today) {
    return state;
  }

  let nextStreak = 1;
  if (state.lastStudyDay) {
    const prev = new Date(`${state.lastStudyDay}T00:00:00`);
    const curr = new Date(`${today}T00:00:00`);
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / (24 * 60 * 60 * 1000));
    if (diffDays === 1) {
      nextStreak = state.streakDays + 1;
    } else if (diffDays <= 0) {
      nextStreak = Math.max(1, state.streakDays);
    }
  }

  return {
    ...state,
    streakDays: nextStreak,
    lastStudyDay: today,
  };
}

export function daysUntilDate(isoDate: string): number {
  if (!isoDate) return 21;
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 21;
  const diff = Math.ceil((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  return diff;
}

export function validateImportedState(
  rawJson: string
): { ok: true; state: StudyState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<StudyState>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Backup file must contain a valid JSON object.' };
    }
    if (typeof parsed.version !== 'number') {
      return { ok: false, error: 'Missing PyPath backup version field.' };
    }
    const defaults = createDefaultState();
    const merged: StudyState = {
      ...defaults,
      ...parsed,
      version: CURRENT_VERSION,
      soundEnabled: parsed.soundEnabled !== undefined ? Boolean(parsed.soundEnabled) : true,
      calmMotion: parsed.calmMotion !== undefined ? Boolean(parsed.calmMotion) : true,
      pwaBannerDismissed: Boolean(parsed.pwaBannerDismissed),
      onboardingCompleted: true,
      isDemoMode: Boolean(parsed.isDemoMode),
      studiedModules: Array.isArray(parsed.studiedModules)
        ? parsed.studiedModules.filter((m): m is ModuleId => typeof m === 'number' && m >= 1)
        : [],
      starredCards: Array.isArray(parsed.starredCards) ? parsed.starredCards : [],
      completedDrills: Array.isArray(parsed.completedDrills) ? parsed.completedDrills : [],
      completedPlaygroundIds: Array.isArray(parsed.completedPlaygroundIds)
        ? parsed.completedPlaygroundIds
        : [],
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      cardStates:
        parsed.cardStates && typeof parsed.cardStates === 'object' ? parsed.cardStates : {},
      mistakeBank:
        parsed.mistakeBank && typeof parsed.mistakeBank === 'object' ? parsed.mistakeBank : {},
      paperGrades:
        parsed.paperGrades && typeof parsed.paperGrades === 'object' ? parsed.paperGrades : {},
      quickCheckCompleted:
        parsed.quickCheckCompleted && typeof parsed.quickCheckCompleted === 'object'
          ? parsed.quickCheckCompleted
          : {},
      skillStats: migrateLegacySkillStats(
        parsed.skillStats as Record<string, { correct: number; total: number }> | undefined
      ),
      customModules: Array.isArray(parsed.customModules) ? parsed.customModules : [],
    };
    return { ok: true, state: merged };
  } catch {
    return { ok: false, error: 'Could not parse JSON. Check that you pasted or selected a valid backup file.' };
  }
}

export function computeModuleMastery(
  moduleId: ModuleId,
  state: StudyState,
  moduleCardIds: string[],
  moduleDrillIds: string[],
  modulePlaygroundIds: string[] = []
): number {
  const lessonScore = state.studiedModules.includes(moduleId) ? 1 : 0;

  const masteredCards = moduleCardIds.filter((id) => isCardMastered(state.cardStates[id])).length;
  const reviewedCards = moduleCardIds.filter((id) => Boolean(state.cardStates[id])).length;
  const cardScore =
    moduleCardIds.length > 0
      ? Math.min(1, (masteredCards + reviewedCards * 0.35) / moduleCardIds.length)
      : 0;

  const allLabIds = [...moduleDrillIds, ...modulePlaygroundIds];
  const doneLab =
    moduleDrillIds.filter((id) => state.completedDrills.includes(id)).length +
    modulePlaygroundIds.filter((id) => state.completedPlaygroundIds.includes(id)).length;
  const drillScore = allLabIds.length > 0 ? doneLab / allLabIds.length : 0;

  let quizCorrect = 0;
  let quizTotal = 0;
  for (const attempt of state.quizHistory) {
    const b = attempt.moduleBreakdown[moduleId];
    if (b && b.total > 0) {
      quizCorrect += b.correct;
      quizTotal += b.total;
    }
  }
  const quizScore = quizTotal > 0 ? quizCorrect / quizTotal : 0;

  // Weighted composite: Lesson 25%, Cards 30%, Lab 20%, Quiz 25%
  const raw = lessonScore * 25 + cardScore * 30 + drillScore * 20 + quizScore * 25;
  return Math.round(Math.min(100, raw));
}
