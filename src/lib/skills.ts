import { QuizQuestion, SkillTag, StudyState } from '../types';

export const ALL_SKILL_TAGS: SkillTag[] = [
  'Precedence',
  'Types & Casting',
  'Slicing',
  'Mutation',
  'Logic Traps',
  'Scope & Flow',
  'Loops & Functions',
];

export const SKILL_TAG_META: Record<
  SkillTag,
  { shortDesc: string; colorClass: string }
> = {
  Precedence: {
    shortDesc: '**, //, %, PEMDAS & Banker’s rounding',
    colorClass: 'bg-[#FF9500]/14 text-[#C96B00] dark:text-[#FF9F0A]',
  },
  'Types & Casting': {
    shortDesc: 'int vs float, str casting & constructors',
    colorClass: 'bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF]',
  },
  Slicing: {
    shortDesc: 'Indexing, [start:stop:step] & text methods',
    colorClass: 'bg-[#5856D6]/14 text-[#5856D6] dark:text-[#9E9BFF]',
  },
  Mutation: {
    shortDesc: 'Lists, slice replace, pop/del, aliasing',
    colorClass: 'bg-[#34C759]/14 text-[#1D7A34] dark:text-[#30D158]',
  },
  'Logic Traps': {
    shortDesc: '0.1+0.2, truthiness, chained bounds & and/or',
    colorClass: 'bg-[#FF3B30]/12 text-[#D70015] dark:text-[#FF6961]',
  },
  'Scope & Flow': {
    shortDesc: 'global/local shadowing, if/elif/else/pass',
    colorClass: 'bg-[#AF52DE]/14 text-[#8944AB] dark:text-[#BF5AF2]',
  },
  'Loops & Functions': {
    shortDesc: 'for, while, range, enumerate, def & return',
    colorClass: 'bg-[#00B8A9]/14 text-[#00857A] dark:text-[#32D7C8]',
  },
};

/**
 * Deterministic Skill Tag classifier for every built-in and imported quiz question.
 */
export function getQuestionSkillTag(q: QuizQuestion): SkillTag {
  if (q.skillTag && ALL_SKILL_TAGS.includes(q.skillTag)) {
    return q.skillTag;
  }

  const blob = `${q.prompt} ${q.code || ''} ${q.explanation} ${(q.combinedTopics || []).join(' ')}`.toLowerCase();

  if (
    q.moduleId === 8 ||
    /def |return |while |enumerate\(|for .* in range|parameter|default argument|infinite loop|break|continue/.test(
      blob
    )
  ) {
    return 'Loops & Functions';
  }
  if (
    /precedence|\*\*|floor division|\/\/|modulo|%|banker|round\(|pemdas|230 - 220|8 \/ 2/.test(
      blob
    )
  ) {
    return 'Precedence';
  }
  if (
    /slice|slicing|\[::|\[-\d|\[\d*:\d*|split\(|strip\(|replace\(|endswith|startswith|index|f-string|:\.2f/.test(
      blob
    )
  ) {
    return 'Slicing';
  }
  if (
    /\.pop\(|\.clear\(|del |\.copy\(|alias|mutable|mutability|append|insert|list comprehension|\[.*for .* in .*\]/.test(
      blob
    )
  ) {
    return 'Mutation';
  }
  if (
    /0\.1 \+ 0\.2|truth|bool\(|== false|== true|and | or |not |bitwise|&|\||chained|hot_tub|stale|flac|khmer.*boolean|ត្រូវ ឬ ខុស/.test(
      blob
    )
  ) {
    return 'Logic Traps';
  }
  if (
    /global|local|scope|shadow|if |elif|else|pass|ternary|transaction|txn|indentation|statement|expression/.test(
      blob
    )
  ) {
    return 'Scope & Flow';
  }
  if (
    /type\(|float|int\(|str\(|casting|complex|range\(|bytes|frozenset|nonetype|input\(|20 == "20"|constructor/.test(
      blob
    )
  ) {
    return 'Types & Casting';
  }

  switch (q.moduleId) {
    case 1:
    case 2:
      return 'Scope & Flow';
    case 3:
      return 'Types & Casting';
    case 4:
      return 'Precedence';
    case 5:
      return 'Slicing';
    case 6:
      return 'Logic Traps';
    case 8:
      return 'Loops & Functions';
    default:
      return 'Mutation';
  }
}

export interface WeakestSkillInsight {
  tag: SkillTag;
  accuracyPct: number | null;
  attempts: number;
  mistakeCount: number;
  questionCount: number;
}

export function computeWeakestSkill(
  state: StudyState,
  allQuestions: QuizQuestion[]
): WeakestSkillInsight {
  const questionMap = new Map(allQuestions.map((q) => [q.id, q]));
  const mistakeCounts: Record<SkillTag, number> = {
    Precedence: 0,
    'Types & Casting': 0,
    Slicing: 0,
    Mutation: 0,
    'Logic Traps': 0,
    'Scope & Flow': 0,
    'Loops & Functions': 0,
  };

  for (const m of Object.values(state.mistakeBank)) {
    const q = questionMap.get(m.questionId);
    if (q) {
      mistakeCounts[getQuestionSkillTag(q)] += m.wrongCount;
    }
  }

  const tagCounts: Record<SkillTag, number> = {
    Precedence: 0,
    'Types & Casting': 0,
    Slicing: 0,
    Mutation: 0,
    'Logic Traps': 0,
    'Scope & Flow': 0,
    'Loops & Functions': 0,
  };
  for (const q of allQuestions) {
    tagCounts[getQuestionSkillTag(q)] += 1;
  }

  const scored = ALL_SKILL_TAGS.map((tag) => {
    const stat = state.skillStats[tag];
    const attempts = stat?.total ?? 0;
    const accuracyPct =
      attempts > 0 ? Math.round(((stat?.correct ?? 0) / attempts) * 100) : null;
    const mistakeCount = mistakeCounts[tag];
    const priorityScore =
      accuracyPct !== null
        ? accuracyPct - mistakeCount * 8
        : mistakeCount > 0
        ? 45 - mistakeCount * 10
        : 60;
    return {
      tag,
      accuracyPct,
      attempts,
      mistakeCount,
      questionCount: tagCounts[tag],
      priorityScore,
    };
  });

  const hasAnyData = scored.some((s) => s.attempts > 0 || s.mistakeCount > 0);
  if (!hasAnyData) {
    return {
      tag: 'Precedence',
      accuracyPct: null,
      attempts: 0,
      mistakeCount: 0,
      questionCount: tagCounts['Precedence'],
    };
  }

  scored.sort((a, b) => a.priorityScore - b.priorityScore);
  const top = scored[0];
  return {
    tag: top.tag,
    accuracyPct: top.accuracyPct,
    attempts: top.attempts,
    mistakeCount: top.mistakeCount,
    questionCount: top.questionCount,
  };
}
