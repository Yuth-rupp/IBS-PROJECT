import React, { useState } from 'react';
import { Check, ChevronRight, X } from 'lucide-react';
import { LessonWidgetType } from '../types';

// ============================================================================
// 1. MODULE 3: Data Types Matrix (all 8 categories)
// ============================================================================
const DATA_TYPE_CATEGORIES = [
  {
    id: 'text',
    category: 'Text Type',
    types: ['str'],
    literal: 'x = "Hello World"',
    constructor: 'str("Hello World")',
    note: 'Immutable Unicode text sequence. Supports Khmer script natively.',
  },
  {
    id: 'numeric',
    category: 'Numeric Types',
    types: ['int', 'float', 'complex'],
    literal: 'x = 20 | y = 20.5 | z = 1j',
    constructor: 'int(20), float(20.5), complex(1j)',
    note: '1j represents complex number 0 + 1i. Division / always yields float.',
  },
  {
    id: 'sequence',
    category: 'Sequence Types',
    types: ['list', 'tuple', 'range'],
    literal: '["apple", "banana"] | ("a", "b") | range(41)',
    constructor: 'list(), tuple(), range(6)',
    note: 'Ordered collections. list is mutable; tuple and range are immutable.',
  },
  {
    id: 'mapping',
    category: 'Mapping Type',
    types: ['dict'],
    literal: '{"name": "John", "age": 36}',
    constructor: 'dict(name="John", age=36)',
    note: 'Key-value pairs. Used in Transaction Analysis: txn["country"].',
  },
  {
    id: 'set',
    category: 'Set Types',
    types: ['set', 'frozenset'],
    literal: '{"apple", "banana"} | frozenset({"apple"})',
    constructor: 'set(), frozenset()',
    note: 'Unordered unique elements. frozenset cannot be modified after creation.',
  },
  {
    id: 'boolean',
    category: 'Boolean Type',
    types: ['bool'],
    literal: 'x = True | y = False',
    constructor: 'bool(5)  # -> True',
    note: 'Subclass of int (True == 1, False == 0). Khmer: ត្រូវ ឬ ខុស.',
  },
  {
    id: 'binary',
    category: 'Binary Types',
    types: ['bytes', 'bytearray', 'memoryview'],
    literal: 'b"Hello" | bytearray(5) | memoryview(bytes(5))',
    constructor: 'bytes(5), bytearray(5), memoryview(...)',
    note: 'Raw binary byte buffers used for files, networking, and encoding.',
  },
  {
    id: 'none',
    category: 'None Type',
    types: ['NoneType'],
    literal: 'x = None',
    constructor: 'type(None)  # -> <class \'NoneType\'>',
    note: 'Represents the absence of a value. None == False is False!',
  },
];

const DataTypesMatrix: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>('sequence');
  const active =
    DATA_TYPE_CATEGORIES.find((c) => c.id === selectedId) ?? DATA_TYPE_CATEGORIES[0];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
          Interactive Data Types Matrix
        </h4>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Tap any of the 8 categories to inspect
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {DATA_TYPE_CATEGORIES.map((item) => {
          const isSelected = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`text-left p-2.5 rounded-xl border transition-all min-h-[56px] cursor-pointer ${
                isSelected
                  ? 'border-indigo-500 dark:border-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div
                className={`text-xs font-semibold ${
                  isSelected
                    ? 'text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                {item.category}
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {item.types.join(', ')}
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            {active.category}
          </span>
          <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            {active.types.join(' · ')}
          </span>
        </div>
        <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Literal Example
            </div>
            <code className="font-mono text-slate-800 dark:text-slate-100 break-all">
              {active.literal}
            </code>
          </div>
          <div className="rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Constructor Function
            </div>
            <code className="font-mono text-emerald-700 dark:text-emerald-400 break-all">
              {active.constructor}
            </code>
          </div>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{active.note}</p>
      </div>
    </div>
  );
};

// ============================================================================
// 2. MODULE 6: Truth Table Interactive Sandbox
// ============================================================================
const TruthTableSandbox: React.FC = () => {
  const [a, setA] = useState(true);
  const [b, setB] = useState(false);

  const [volleyball, setVolleyball] = useState(true);
  const [sushi, setSushi] = useState(false);
  const [indianFood, setIndianFood] = useState(true);

  const comboResult = Boolean(Number(volleyball) & (Number(sushi) | Number(indianFood)));

  const rows: [boolean, boolean][] = [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ];

  const BoolPill: React.FC<{ val: boolean }> = ({ val }) => (
    <span
      className={`font-mono text-xs font-semibold ${
        val ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
      }`}
    >
      {val ? 'True' : 'False'}
    </span>
  );

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
          Interactive Truth Table Sandbox
        </h4>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Toggle A & B to trace live results
        </span>
      </div>

      {/* A & B switches */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setA((v) => !v)}
          className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-colors min-h-[44px] cursor-pointer ${
            a
              ? 'border-emerald-400/70 bg-emerald-50/70 dark:bg-emerald-950/40'
              : 'border-rose-300/80 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/30'
          }`}
        >
          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
            A
          </span>
          <BoolPill val={a} />
        </button>
        <button
          type="button"
          onClick={() => setB((v) => !v)}
          className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-colors min-h-[44px] cursor-pointer ${
            b
              ? 'border-emerald-400/70 bg-emerald-50/70 dark:bg-emerald-950/40'
              : 'border-rose-300/80 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/30'
          }`}
        >
          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100">
            B
          </span>
          <BoolPill val={b} />
        </button>
      </div>

      {/* Live expression readouts */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
        {[
          { expr: 'A and B', val: a && b },
          { expr: 'A or B', val: a || b },
          { expr: 'not A', val: !a },
          { expr: 'A & B', val: Boolean(Number(a) & Number(b)) },
          { expr: 'A | B', val: Boolean(Number(a) | Number(b)) },
        ].map((item) => (
          <div
            key={item.expr}
            className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 py-2.5 px-2"
          >
            <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {item.expr}
            </div>
            <div className="mt-1">
              <BoolPill val={item.val} />
            </div>
          </div>
        ))}
      </div>

      {/* Full Truth Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs font-mono">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <th className="py-2 pr-3 font-medium">A</th>
              <th className="py-2 pr-3 font-medium">B</th>
              <th className="py-2 pr-3 font-medium">A and B</th>
              <th className="py-2 pr-3 font-medium">A or B</th>
              <th className="py-2 font-medium">not A</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([ra, rb], i) => {
              const active = ra === a && rb === b;
              return (
                <tr
                  key={i}
                  onClick={() => {
                    setA(ra);
                    setB(rb);
                  }}
                  className={`border-b border-slate-100 dark:border-slate-800/70 cursor-pointer transition-colors ${
                    active
                      ? 'bg-indigo-50/90 dark:bg-indigo-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/40'
                  }`}
                >
                  <td className="py-2 pr-3">
                    <BoolPill val={ra} />
                  </td>
                  <td className="py-2 pr-3">
                    <BoolPill val={rb} />
                  </td>
                  <td className="py-2 pr-3">
                    <BoolPill val={ra && rb} />
                  </td>
                  <td className="py-2 pr-3">
                    <BoolPill val={ra || rb} />
                  </td>
                  <td className="py-2">
                    <BoolPill val={!ra} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Notebook Combo Example */}
      <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
          Notebook Combo: <code className="font-mono text-indigo-600 dark:text-indigo-400">volleyball &amp; (sushi | indian_food)</code>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'volleyball', val: volleyball, toggle: () => setVolleyball((v) => !v) },
            { label: 'sushi', val: sushi, toggle: () => setSushi((v) => !v) },
            { label: 'indian_food', val: indianFood, toggle: () => setIndianFood((v) => !v) },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.toggle}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono min-h-[36px] cursor-pointer"
            >
              <span className="text-slate-700 dark:text-slate-300">{item.label} =</span>
              <BoolPill val={item.val} />
            </button>
          ))}
        </div>
        <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
          Result: <BoolPill val={comboResult} />{' '}
          <span className="text-slate-500 dark:text-slate-400 font-sans">
            ({String(volleyball)} &amp; ({String(sushi)} | {String(indianFood)}))
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. MODULE 7: Operator Precedence Ladder (Levels 1 to 13)
// ============================================================================
const PRECEDENCE_LEVELS = [
  {
    level: 1,
    ops: '()',
    name: 'Parentheses (Grouping)',
    example: '((2 + 2) - 2) / (2 * 2)  # -> 0.5',
    note: 'Always evaluated first from innermost to outermost.',
  },
  {
    level: 2,
    ops: '**',
    name: 'Exponentiation (Power)',
    example: '2 ** 10  # -> 1024 | 100 ** (1/2)  # -> 10.0',
    note: 'Evaluates right-to-left (2 ** 3 ** 2 == 512).',
  },
  {
    level: 3,
    ops: '+x, -x, ~x',
    name: 'Unary Plus, Unary Minus, Bitwise NOT',
    example: '-5 ** 2  # -> -25 (power beats unary minus!)',
    note: 'Applies to a single operand right after **.',
  },
  {
    level: 4,
    ops: '*, /, //, %',
    name: 'Multiplication, Division, Floor Div, Modulo',
    example: '8 / 2 * (2 + 2)  # -> 4.0 * 4 -> 16.0',
    note: 'Equal priority: evaluated strictly left-to-right.',
  },
  {
    level: 5,
    ops: '+, -',
    name: 'Addition, Subtraction',
    example: '230 - 220 / 2  # -> 230 - 110.0 -> 120.0',
    note: 'Runs after all multiplication/division operators.',
  },
  {
    level: 6,
    ops: '<<, >>',
    name: 'Bitwise Shifts',
    example: '1 << 3  # -> 8',
    note: 'Shifts binary bits left or right.',
  },
  {
    level: 7,
    ops: '&',
    name: 'Bitwise AND',
    example: 'volleyball & (sushi | indian_food)  # -> True',
    note: 'Higher precedence than | (so parentheses matter!).',
  },
  {
    level: 8,
    ops: '^',
    name: 'Bitwise XOR',
    example: 'True ^ False  # -> True',
    note: 'True when operands differ (exclusive OR).',
  },
  {
    level: 9,
    ops: '==, !=, >, >=, <, <=, is, is not, in, not in',
    name: 'Comparisons, Identity & Membership',
    example: 'low <= hot_tub <= high  # -> True',
    note: 'All run BEFORE boolean not / and / or.',
  },
  {
    level: 10,
    ops: 'not',
    name: 'Boolean NOT',
    example: 'not 4 + 4 != 8  # -> not (8 != 8) -> True',
    note: 'Negates the comparison result.',
  },
  {
    level: 11,
    ops: 'and',
    name: 'Boolean AND',
    example: 'low <= hot_tub and hot_tub <= high',
    note: 'Higher precedence than `or`.',
  },
  {
    level: 12,
    ops: 'or',
    name: 'Boolean OR',
    example: 'snowboarding or skiing  # -> False',
    note: 'Lowest among Boolean logic operators.',
  },
  {
    level: 13,
    ops: '=, +=, -=, /=, *=, ...',
    name: 'Assignment Operators (Lowest)',
    example: 'z /= 5  # runs after entire right-hand expression',
    note: 'Always evaluated last to store the computed result.',
  },
];

const OperatorPrecedenceLadder: React.FC = () => {
  const [selectedLevel, setSelectedLevel] = useState<number>(4);
  const active =
    PRECEDENCE_LEVELS.find((l) => l.level === selectedLevel) ?? PRECEDENCE_LEVELS[0];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
          Operator Precedence Ladder (1 Highest → 13 Lowest)
        </h4>
        <span className="text-xs text-slate-500 dark:text-slate-400">Tap any rank to inspect</span>
      </div>

      {/* Selected inspector */}
      <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/70 p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
            Level {active.level} · {active.name}
          </span>
          <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
            {active.ops}
          </span>
        </div>
        <div className="font-mono text-xs text-slate-800 dark:text-slate-200 bg-white/90 dark:bg-slate-900/90 rounded-lg px-3 py-2 border border-indigo-100 dark:border-slate-800 overflow-x-auto">
          {active.example}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">{active.note}</p>
      </div>

      {/* Ladder rows */}
      <div className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {PRECEDENCE_LEVELS.map((item) => {
          const isSelected = item.level === selectedLevel;
          return (
            <button
              key={item.level}
              type="button"
              onClick={() => setSelectedLevel(item.level)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors min-h-[42px] cursor-pointer ${
                isSelected
                  ? 'bg-indigo-50 dark:bg-indigo-950/60'
                  : 'bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-900/60'
              }`}
            >
              <span
                className={`w-6 text-center font-mono text-xs font-bold tabular-nums shrink-0 ${
                  isSelected
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {item.level}
              </span>
              <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 min-w-[84px] sm:min-w-[140px] truncate">
                {item.ops}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400 flex-1 truncate">
                {item.name}
              </span>
              <ChevronRight
                className={`w-3.5 h-3.5 shrink-0 ${
                  isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-300 dark:text-slate-600'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 4. MODULE 7: Expressions vs. Statements Comparison Toggle
// ============================================================================
const CLASSIFY_SAMPLES: { code: string; kind: 'expression' | 'statement'; reason: string }[] = [
  { code: '5 + 3', kind: 'expression', reason: 'Evaluates to 8 — can be printed or assigned.' },
  { code: 'x = 10', kind: 'statement', reason: 'Assignment action — binds variable x, returns no value.' },
  { code: 'len([1, 2, 3])', kind: 'expression', reason: 'Function call that evaluates to 3.' },
  { code: 'if x > 5:', kind: 'statement', reason: 'Control-flow decision header (contains expression x > 5).' },
  { code: '"Hello " + "World"', kind: 'expression', reason: 'Evaluates to "Hello World".' },
  { code: 'for i in range(3):', kind: 'statement', reason: 'Loop instruction — cannot be assigned to a variable.' },
];

const ExpressionsVsStatementsToggle: React.FC = () => {
  const [tab, setTab] = useState<'compare' | 'drill'>('compare');
  const [picks, setPicks] = useState<Record<number, 'expression' | 'statement'>>({});

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
          Expressions vs. Statements
        </h4>
        <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('compare')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'compare'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Side-by-Side
          </button>
          <button
            type="button"
            onClick={() => setTab('drill')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'drill'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Quick Classify
          </button>
        </div>
      </div>

      {tab === 'compare' ? (
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 space-y-2">
            <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              Expression (Produces a Value)
            </div>
            <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 list-disc pl-4">
              <li>Always computes a single result.</li>
              <li>Can be passed into <code className="font-mono">print(...)</code> or assigned to a variable.</li>
              <li>Does not alter program state on its own.</li>
            </ul>
            <pre className="font-mono text-[11px] bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-emerald-200/60 dark:border-slate-800 text-slate-800 dark:text-slate-200 overflow-x-auto">
{`5 + 3              # -> 8
"Hello " + "World" # -> "Hello World"
len([1, 2, 3])     # -> 3
point == 10        # -> True / False`}
            </pre>
          </div>
          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/40 dark:bg-indigo-950/20 p-3.5 space-y-2">
            <div className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
              Statement (Performs an Action)
            </div>
            <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 list-disc pl-4">
              <li>Executes a command or changes state.</li>
              <li>Does NOT return a value (cannot be assigned).</li>
              <li>Often contains expressions inside it.</li>
            </ul>
            <pre className="font-mono text-[11px] bg-white dark:bg-slate-900 rounded-lg p-2.5 border border-indigo-200/60 dark:border-slate-800 text-slate-800 dark:text-slate-200 overflow-x-auto">
{`x = 10             # assignment
if x > 5: ...      # conditional
for i in range(3): # loop
import math        # import`}
            </pre>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {CLASSIFY_SAMPLES.map((sample, idx) => {
            const pick = picks[idx];
            const isCorrect = pick === sample.kind;
            return (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div>
                  <code className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {sample.code}
                  </code>
                  {pick && (
                    <p
                      className={`text-[11px] mt-1 ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isCorrect ? 'Correct — ' : `Actually a ${sample.kind} — `}
                      {sample.reason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {(['expression', 'statement'] as const).map((choice) => {
                    const selected = pick === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => setPicks((prev) => ({ ...prev, [idx]: choice }))}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border min-h-[34px] capitalize cursor-pointer transition-colors ${
                          selected
                            ? choice === sample.kind
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 5. MODULE 7: Transaction Analysis Flowchart Simulator
// ============================================================================
const TransactionFlowchart: React.FC = () => {
  const [country, setCountry] = useState<'kh' | 'us'>('kh');
  const [amount, setAmount] = useState<number>(3000);

  let decision = 'pass';
  let activeBranch: 'block' | 'manager' | 'id' | 'ok' | 'pass' = 'pass';

  if (country !== 'kh') {
    decision = 'block_txn';
    activeBranch = 'block';
  } else if (amount > 10000) {
    decision = 'need_manager_approval';
    activeBranch = 'manager';
  } else if (amount > 5000) {
    decision = 'need_id_verification';
    activeBranch = 'id';
  } else if (amount > 1000) {
    decision = 'OK';
    activeBranch = 'ok';
  } else {
    decision = 'pass';
    activeBranch = 'pass';
  }

  const branches = [
    {
      id: 'manager' as const,
      cond: "country == 'kh' and amount > 10_000",
      out: "decision = 'need_manager_approval'",
    },
    {
      id: 'id' as const,
      cond: "elif amount > 5_000",
      out: "decision = 'need_id_verification'",
    },
    {
      id: 'ok' as const,
      cond: "elif amount > 1000",
      out: "decision = 'OK'",
    },
    {
      id: 'pass' as const,
      cond: "else: (amount <= 1000)",
      out: "pass  # decision stays 'pass'",
    },
    {
      id: 'block' as const,
      cond: "outer else: (country != 'kh')",
      out: "decision = 'block_txn'",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-50">
          Transaction Analysis Flowchart (g.if_else.ipynb)
        </h4>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
          Initial: decision = &apos;pass&apos;
        </span>
      </div>

      {/* Controls */}
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3 space-y-2">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            txn[&apos;country&apos;]
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['kh', 'us'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCountry(c)}
                className={`py-2 px-3 rounded-lg font-mono text-xs font-semibold border min-h-[40px] cursor-pointer transition-colors ${
                  country === c
                    ? 'border-indigo-500 bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                &apos;{c}&apos;
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              txn[&apos;amount&apos;]
            </span>
            <span className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {amount.toLocaleString()}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[500, 3000, 7500, 12000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setAmount(val)}
                className={`px-2.5 py-1.5 rounded-lg font-mono text-xs font-semibold border min-h-[34px] tabular-nums cursor-pointer transition-colors ${
                  amount === val
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                {val.toLocaleString()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Flowchart Branches */}
      <div className="space-y-2">
        {branches.map((br) => {
          const hit = br.id === activeBranch;
          return (
            <div
              key={br.id}
              className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-colors ${
                hit
                  ? br.id === 'block'
                    ? 'border-rose-400 dark:border-rose-600 bg-rose-50/80 dark:bg-rose-950/40'
                    : 'border-emerald-400 dark:border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40'
                  : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30 opacity-65'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {hit ? (
                  br.id === 'block' ? (
                    <X className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  ) : (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )
                ) : (
                  <span className="w-4 h-4 inline-block shrink-0" />
                )}
                <code className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate">
                  {br.cond}
                </code>
              </div>
              <code
                className={`font-mono text-xs font-semibold ${
                  hit
                    ? br.id === 'block'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {br.out}
              </code>
            </div>
          );
        })}
      </div>

      {/* Live Output */}
      <div className="rounded-xl bg-slate-900 dark:bg-slate-950 text-slate-100 px-4 py-3 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
        <span>Country: {country}</span>
        <span className="font-bold text-emerald-400">Decision: {decision}</span>
      </div>
    </div>
  );
};

export const LessonWidget: React.FC<{ type: LessonWidgetType }> = ({ type }) => {
  switch (type) {
    case 'data-types-matrix':
      return <DataTypesMatrix />;
    case 'truth-table-sandbox':
      return <TruthTableSandbox />;
    case 'precedence-ladder':
      return <OperatorPrecedenceLadder />;
    case 'expressions-vs-statements':
      return <ExpressionsVsStatementsToggle />;
    case 'transaction-flowchart':
      return <TransactionFlowchart />;
  }
};
