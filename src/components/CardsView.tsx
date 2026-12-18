import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  CustomModule,
  Flashcard,
  ModuleId,
  SM2Rating,
  StudyState,
  TutorContext,
} from '../types';
import { FLASHCARDS } from '../data/flashcards';
import { MODULES } from '../data/modules';
import { isCardDue, isCardMastered, previewIntervalLabel } from '../lib/sm2';
import { playCorrectChime, playFlipSound, playSoftTap } from '../lib/sounds';
import { CodeBlock } from './CodeBlock';

export type CardDeckFilter = 'due' | 'all' | 'traps' | 'starred' | ModuleId;

interface CardsViewProps {
  state: StudyState;
  customCards: Flashcard[];
  customModules: CustomModule[];
  soundEnabled: boolean;
  initialFilter?: CardDeckFilter;
  onRateCard: (cardId: string, rating: SM2Rating) => void;
  onToggleStar: (cardId: string) => void;
  onAskTutor: (ctx: TutorContext) => void;
}

export const CardsView: React.FC<CardsViewProps> = ({
  state,
  customCards,
  customModules,
  soundEnabled,
  initialFilter = 'due',
  onRateCard,
  onToggleStar,
  onAskTutor,
}) => {
  const [filter, setFilter] = useState<CardDeckFilter>(initialFilter);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [showKhmerHint, setShowKhmerHint] = useState(state.showKhmerHintsByDefault);
  const [sessionReviewed, setSessionReviewed] = useState(0);

  // Smooth touch/pointer drag-to-swipe state
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const didSwipeRef = useRef(false);

  const allCards = useMemo(() => [...FLASHCARDS, ...customCards], [customCards]);

  const filterTabs = useMemo(
    () => [
      { id: 'due' as CardDeckFilter, label: 'Due Now' },
      { id: 'traps' as CardDeckFilter, label: 'Exam Traps' },
      { id: 'starred' as CardDeckFilter, label: 'Starred' },
      { id: 'all' as CardDeckFilter, label: `All (${allCards.length})` },
      ...MODULES.map((m) => ({ id: m.id as CardDeckFilter, label: `M${m.id}` })),
      ...customModules.map((cm) => ({
        id: cm.module.id as CardDeckFilter,
        label: `M${cm.module.id}`,
      })),
    ],
    [allCards.length, customModules]
  );

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    setShowKhmerHint(state.showKhmerHintsByDefault);
  }, [state.showKhmerHintsByDefault]);

  const cardMap = useMemo(
    () => Object.fromEntries(allCards.map((c) => [c.id, c])) as Record<string, Flashcard>,
    [allCards]
  );

  // Rebuild queue whenever filter or custom card count changes
  useEffect(() => {
    const now = Date.now();
    const filtered = allCards.filter((c) => {
      if (filter === 'due') return isCardDue(state.cardStates[c.id], now);
      if (filter === 'traps') return Boolean(c.isExamTrap);
      if (filter === 'starred') return state.starredCards.includes(c.id);
      if (filter === 'all') return true;
      return c.moduleId === filter;
    });
    setQueueIds(filtered.map((c) => c.id));
    setFlipped(false);
    setSessionReviewed(0);
    setDragX(0);
  }, [filter, allCards.length]); // intentionally rebuild on filter or deck size change

  const currentCard = queueIds.length > 0 ? cardMap[queueIds[0]] : undefined;
  const currentState = currentCard ? state.cardStates[currentCard.id] : undefined;
  const isStarred = currentCard ? state.starredCards.includes(currentCard.id) : false;

  const masteredTotal = useMemo(
    () => allCards.filter((c) => isCardMastered(state.cardStates[c.id])).length,
    [allCards, state.cardStates]
  );

  const toggleFlip = () => {
    playFlipSound(soundEnabled);
    setFlipped((v) => !v);
  };

  const handleRate = (rating: SM2Rating) => {
    if (!currentCard) return;
    if (rating === 'good' || rating === 'easy') {
      playCorrectChime(soundEnabled);
    } else {
      playSoftTap(soundEnabled);
    }
    onRateCard(currentCard.id, rating);
    setSessionReviewed((n) => n + 1);
    setFlipped(false);
    setDragX(0);
    setIsDragging(false);
    setShowKhmerHint(state.showKhmerHintsByDefault);

    setQueueIds((prev) => {
      const [, ...rest] = prev;
      if (rating === 'again') {
        const insertAt = Math.min(2, rest.length);
        return [...rest.slice(0, insertAt), currentCard.id, ...rest.slice(insertAt)];
      }
      return rest;
    });
  };

  // Pointer drag handlers for Swipe Right = Good, Swipe Left = Again
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!currentCard) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, pre, .code-scroll')) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    didSwipeRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!isDragging) {
      if (Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        setIsDragging(true);
        didSwipeRef.current = true;
      } else if (Math.abs(dy) > 10) {
        pointerStartRef.current = null;
        return;
      } else {
        return;
      }
    }

    setDragX(Math.max(-150, Math.min(150, dx)));
  };

  const finishDrag = () => {
    pointerStartRef.current = null;
    if (!isDragging) return;
    const finalX = dragX;
    setIsDragging(false);
    setDragX(0);
    if (finalX >= 76) {
      handleRate('good');
    } else if (finalX <= -76) {
      handleRate('again');
    }
  };

  // Keyboard shortcuts for iPad/desktop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Space' && currentCard) {
        e.preventDefault();
        toggleFlip();
      } else if (flipped && currentCard) {
        if (e.key === '1') handleRate('again');
        if (e.key === '2') handleRate('hard');
        if (e.key === '3') handleRate('good');
        if (e.key === '4') handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipped, currentCard, soundEnabled]);

  const openTutorForCard = (card: Flashcard) => {
    onAskTutor({
      source: 'flashcard',
      moduleId: card.moduleId,
      title: `Flashcard · ${card.concept}`,
      prompt: card.front,
      code: card.frontCode,
      expectedAnswer: card.exactOutput ? `${card.back} (Output: ${card.exactOutput})` : card.back,
      explanation: card.trapNote,
    });
  };

  return (
    <div className="space-y-4">
      {/* Horizontal iOS Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-0.5">
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={String(tab.id)}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 px-3.5 py-2 rounded-full text-[13px] font-semibold transition-colors ios-press ${
                active
                  ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white shadow-sm'
                  : 'bg-white dark:bg-[#1C1C1E] text-[#6E6E73] dark:text-[#98989D] border border-black/6 dark:border-white/10'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Compact Session Progress Strip */}
      <div className="flex items-center justify-between text-[12.5px] text-[#6E6E73] dark:text-[#98989D] px-1">
        <span className="tabular-nums font-medium">
          {queueIds.length} remaining · {sessionReviewed} done
        </span>
        <span className="tabular-nums font-semibold text-[#248A3D] dark:text-[#30D158]">
          {masteredTotal}/{allCards.length} mastered
        </span>
      </div>

      {/* Active 3D Flashcard or Completion Celebration */}
      {!currentCard ? (
        <div className="ios-card p-6 text-center space-y-4 relative overflow-hidden">
          {sessionReviewed > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-around opacity-85">
              {['#007AFF', '#34C759', '#FF9500', '#5856D6', '#FF3B30'].map((color, i) => (
                <span
                  key={i}
                  className="confetti-piece w-2 h-3 rounded-sm"
                  style={{
                    backgroundColor: color,
                    animationDelay: `${i * 90}ms`,
                  }}
                />
              ))}
            </div>
          )}

          <div className="w-16 h-16 rounded-full bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#34C759] dark:text-[#30D158] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[20px] font-bold text-black dark:text-white">
              {sessionReviewed > 0 ? 'Deck Complete!' : 'All Caught Up'}
            </h3>
            <p className="text-[14px] text-[#6E6E73] dark:text-[#98989D]">
              {filter === 'starred'
                ? 'Star tricky cards while studying to build a personal review stack.'
                : 'Your SM-2 memory intervals are up to date for this filter.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="px-4 min-h-[44px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 ios-press"
            >
              <RotateCcw className="w-4 h-4" />
              Study All {allCards.length} Cards
            </button>
            <button
              type="button"
              onClick={() => setFilter('traps')}
              className="px-4 min-h-[44px] rounded-[14px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white text-[14px] font-semibold ios-press"
            >
              Exam Traps
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* 3D Spring Flip Card with Touch Drag-to-Swipe Wrapper */}
          <div
            className="perspective-1000 relative select-none"
            style={{ touchAction: 'pan-y' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
          >
            {/* Subtle Swipe Edge Tint Overlays */}
            {dragX > 24 && (
              <div
                className="pointer-events-none absolute inset-0 z-20 rounded-[28px] border-2 border-[#34C759]/60 bg-gradient-to-l from-[#34C759]/22 via-transparent to-transparent flex items-start justify-end p-4"
                style={{ opacity: Math.min(1, (dragX - 20) / 70) }}
              >
                <span className="px-3 py-1 rounded-full bg-[#34C759] text-white text-[12px] font-extrabold shadow-sm">
                  Good ✓
                </span>
              </div>
            )}
            {dragX < -24 && (
              <div
                className="pointer-events-none absolute inset-0 z-20 rounded-[28px] border-2 border-[#FF3B30]/60 bg-gradient-to-r from-[#FF3B30]/22 via-transparent to-transparent flex items-start justify-start p-4"
                style={{ opacity: Math.min(1, (-dragX - 20) / 70) }}
              >
                <span className="px-3 py-1 rounded-full bg-[#FF3B30] text-white text-[12px] font-extrabold shadow-sm">
                  Again ↺
                </span>
              </div>
            )}

            <div
              style={{
                transform: `translateX(${dragX}px) rotate(${dragX * 0.032}deg)`,
                transition: isDragging
                  ? 'none'
                  : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <div
                onClick={() => {
                  if (didSwipeRef.current) {
                    didSwipeRef.current = false;
                    return;
                  }
                  toggleFlip();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') toggleFlip();
                }}
                className={`relative w-full min-h-[340px] transform-style-3d ios-spring-flip cursor-pointer ${
                  flipped ? 'rotate-y-180' : ''
                }`}
              >
              {/* FRONT FACE */}
              <div className="backface-hidden ios-card rounded-[28px] p-5 min-h-[340px] flex flex-col justify-between shadow-[0_8px_28px_rgba(0,0,0,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] text-[11px] font-bold">
                      M{currentCard.moduleId}
                    </span>
                    {currentCard.isExamTrap && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FF9500]/15 text-[#D97706] dark:text-[#FF9F0A] text-[11px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        Trap
                      </span>
                    )}
                    <span className="text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] truncate">
                      {currentCard.concept}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openTutorForCard(currentCard);
                      }}
                      aria-label="Ask AI Tutor about this flashcard"
                      className="w-8 h-8 rounded-full bg-[#5856D6]/12 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] flex items-center justify-center ios-press"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStar(currentCard.id);
                      }}
                      aria-label={isStarred ? 'Unstar card' : 'Star card'}
                      className={`w-8 h-8 rounded-full flex items-center justify-center ios-press ${
                        isStarred
                          ? 'bg-[#FF9500]/16 text-[#FF9500]'
                          : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#8E8E93]'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${isStarred ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                <div className="my-5 space-y-3.5">
                  <p className="text-[18px] font-bold tracking-tight text-black dark:text-white leading-snug khmer-text">
                    {currentCard.front}
                  </p>
                  {currentCard.frontCode && (
                    <div onClick={(e) => e.stopPropagation()}>
                      <CodeBlock code={currentCard.frontCode} compact showLineNumbers={false} />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center pt-2 border-t border-[rgba(60,60,67,0.12)] dark:border-[rgba(84,84,88,0.4)]">
                  <span className="text-[12.5px] font-semibold text-[#007AFF] dark:text-[#0A84FF]">
                    Tap card to reveal answer
                  </span>
                </div>
              </div>

              {/* BACK FACE */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 ios-card rounded-[28px] p-5 flex flex-col justify-between shadow-[0_8px_28px_rgba(0,0,0,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] overflow-y-auto">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#248A3D] dark:text-[#30D158]">
                    Answer · M{currentCard.moduleId}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {currentCard.khmerHint && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowKhmerHint((v) => !v);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold khmer-text ${
                          showKhmerHint
                            ? 'bg-[#007AFF] text-white'
                            : 'bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#007AFF] dark:text-[#0A84FF]'
                        }`}
                      >
                        ខ្មែរ
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openTutorForCard(currentCard);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#5856D6]/14 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9E9BFF] text-[11.5px] font-semibold"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Ask AI</span>
                    </button>
                  </div>
                </div>

                <div className="my-4 space-y-3">
                  <p className="text-[15.5px] font-semibold text-black dark:text-white leading-relaxed khmer-text">
                    {currentCard.back}
                  </p>

                  {currentCard.exactOutput && (
                    <div className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 py-2 font-mono text-[13px] text-[#248A3D] dark:text-[#30D158] overflow-x-auto">
                      Out: {currentCard.exactOutput}
                    </div>
                  )}

                  {currentCard.trapNote && (
                    <div className="rounded-[12px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/15 border border-[#FF9500]/30 px-3 py-2 text-[12.5px] text-black/85 dark:text-white/90">
                      <span className="font-bold text-[#D97706] dark:text-[#FF9F0A]">Trap: </span>
                      {currentCard.trapNote}
                    </div>
                  )}

                  {currentCard.khmerHint && showKhmerHint && (
                    <div className="rounded-[12px] bg-[#007AFF]/8 dark:bg-[#0A84FF]/14 px-3 py-2 text-[13px] text-black/85 dark:text-white/90 khmer-text">
                      🇰🇭 {currentCard.khmerHint}
                    </div>
                  )}
                </div>

                <div className="text-center text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                  Swipe right for Good · left for Again · or tap below
                </div>
              </div>
              </div>
            </div>
          </div>

          {/* 4 iOS SM-2 Rating Buttons */}
          {flipped ? (
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  {
                    rating: 'again' as SM2Rating,
                    label: 'Again',
                    cls: 'bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#D70015] dark:text-[#FF6961]',
                  },
                  {
                    rating: 'hard' as SM2Rating,
                    label: 'Hard',
                    cls: 'bg-[#FF9500]/14 dark:bg-[#FF9F0A]/20 text-[#C96B00] dark:text-[#FF9F0A]',
                  },
                  {
                    rating: 'good' as SM2Rating,
                    label: 'Good',
                    cls: 'bg-[#007AFF]/12 dark:bg-[#0A84FF]/22 text-[#007AFF] dark:text-[#0A84FF]',
                  },
                  {
                    rating: 'easy' as SM2Rating,
                    label: 'Easy',
                    cls: 'bg-[#34C759]/14 dark:bg-[#30D158]/22 text-[#1D7A34] dark:text-[#30D158]',
                  },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.rating}
                  type="button"
                  onClick={() => handleRate(btn.rating)}
                  className={`min-h-[58px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 font-semibold ios-press ${btn.cls}`}
                >
                  <span className="text-[14px] font-bold">{btn.label}</span>
                  <span className="text-[11px] opacity-80 tabular-nums">
                    {previewIntervalLabel(currentState, currentCard.id, btn.rating)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <button
              type="button"
              onClick={toggleFlip}
              className="w-full min-h-[50px] rounded-[16px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15.5px] font-semibold ios-press"
            >
              Show Answer
            </button>
          )}
        </div>
      )}
    </div>
  );
};
