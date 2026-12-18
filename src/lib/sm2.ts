import { SM2CardState, SM2Rating } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const TEN_MIN_MS = 10 * 60 * 1000;

export function createInitialCardState(cardId: string, now = Date.now()): SM2CardState {
  return {
    cardId,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    dueDate: now,
    lapses: 0,
  };
}

/**
 * Real SM-2 spaced repetition scheduling adapted for Again / Hard / Good / Easy.
 */
export function scheduleSM2(
  prev: SM2CardState | undefined,
  cardId: string,
  rating: SM2Rating,
  now = Date.now()
): SM2CardState {
  const base = prev ? { ...prev } : createInitialCardState(cardId, now);

  let ef = base.easeFactor;
  let reps = base.repetitions;
  let interval = base.intervalDays;
  let lapses = base.lapses;
  let dueDate = now;

  if (rating === 'again') {
    reps = 0;
    interval = 0;
    lapses += 1;
    ef = Math.max(1.3, Number((ef - 0.2).toFixed(2)));
    dueDate = now + TEN_MIN_MS;
  } else if (rating === 'hard') {
    ef = Math.max(1.3, Number((ef - 0.15).toFixed(2)));
    if (reps === 0) {
      interval = 0.5; // 12 hours
      reps = 1;
    } else if (reps === 1) {
      interval = 1;
      reps = 2;
    } else {
      interval = Math.max(1, Math.round(interval * 1.2));
      reps += 1;
    }
    dueDate = now + Math.round(interval * DAY_MS);
  } else if (rating === 'good') {
    // SM-2 quality = 4 -> EF stays stable
    if (reps === 0) {
      interval = 1;
    } else if (reps === 1) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(interval * ef));
    }
    reps += 1;
    dueDate = now + interval * DAY_MS;
  } else {
    // rating === 'easy' -> quality = 5
    ef = Math.min(3.0, Number((ef + 0.15).toFixed(2)));
    if (reps === 0) {
      interval = 4;
    } else if (reps === 1) {
      interval = 8;
    } else {
      interval = Math.max(2, Math.round(interval * ef * 1.3));
    }
    reps += 1;
    dueDate = now + interval * DAY_MS;
  }

  return {
    cardId,
    easeFactor: ef,
    intervalDays: interval,
    repetitions: reps,
    dueDate,
    lastReviewed: now,
    lapses,
  };
}

export function previewIntervalLabel(
  prev: SM2CardState | undefined,
  cardId: string,
  rating: SM2Rating
): string {
  if (rating === 'again') return '< 10m';
  const next = scheduleSM2(prev, cardId, rating, 0);
  if (next.intervalDays < 1) {
    const hours = Math.max(1, Math.round(next.intervalDays * 24));
    return `${hours}h`;
  }
  if (next.intervalDays < 14) {
    return `${next.intervalDays}d`;
  }
  if (next.intervalDays < 60) {
    const weeks = Math.round(next.intervalDays / 7);
    return `${weeks}w`;
  }
  const months = Math.round(next.intervalDays / 30);
  return `${months}mo`;
}

export function isCardDue(state: SM2CardState | undefined, now = Date.now()): boolean {
  if (!state) return true;
  return state.dueDate <= now;
}

export function isCardMastered(state: SM2CardState | undefined): boolean {
  if (!state) return false;
  return state.repetitions >= 2 && state.intervalDays >= 4;
}
