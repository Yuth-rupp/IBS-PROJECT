import React from 'react';
import { AlertTriangle, BookOpen, Code2, Printer, Sparkles } from 'lucide-react';
import { IOSSheet } from './IOSSheet';

interface CramSheetModalProps {
  open: boolean;
  onClose: () => void;
}

const PRECEDENCE_LADDER = [
  { rank: 1, ops: '()', note: 'Parentheses (always first)' },
  { rank: 2, ops: '**', note: 'Exponentiation (right-to-left: 2**3**2 = 512)' },
  { rank: 3, ops: '+x  -x  ~x', note: 'Unary plus, minus, bitwise NOT' },
  { rank: 4, ops: '*  /  //  %', note: 'Multiply, float div (/), floor div (//), modulo (%)' },
  { rank: 5, ops: '+  -', note: 'Addition & subtraction' },
  { rank: 6, ops: '<<  >>', note: 'Bitwise shifts' },
  { rank: 7, ops: '&', note: 'Bitwise AND' },
  { rank: 8, ops: '^', note: 'Bitwise XOR' },
  { rank: 9, ops: '|', note: 'Bitwise OR' },
  { rank: 10, ops: '==  !=  >  >=  <  <=  is  in', note: 'Comparisons, identity, membership (chained!)' },
  { rank: 11, ops: 'not', note: 'Logical NOT' },
  { rank: 12, ops: 'and', note: 'Logical AND (higher than or!)' },
  { rank: 13, ops: 'or', note: 'Logical OR (lowest)' },
];

const TOP_TRAPS = [
  {
    title: '0.1 + 0.2 == 0.3 is False',
    detail: 'IEEE-754 binary float gives 0.30000000000000004. Use round(0.1+0.2, 1) == 0.3 or abs(a-b) < 1e-9.',
  },
  {
    title: '8 / 2 is 4.0 (float), NOT 4 (int)',
    detail: 'Single slash / ALWAYS returns float. Floor // rounds DOWN toward -∞ (-7 // 2 == -4).',
  },
  {
    title: 'Banker’s Rounding: round(2.5) == 2',
    detail: 'Python rounds exact .5 ties to the nearest EVEN integer (round(3.5) == 4).',
  },
  {
    title: 'Global vs Local Shadowing',
    detail: 'Assigning x = "local" inside def creates a NEW local x. Use global x to mutate outer x.',
  },
  {
    title: 'Strings Are Immutable',
    detail: 's.replace("a", "b") or s.strip() returns a NEW string—reassign s = s.strip() to keep changes.',
  },
  {
    title: 'List Aliasing vs Copying',
    detail: 'b = a shares the SAME list in memory! Use b = a.copy() or b = a[:] to clone independently.',
  },
  {
    title: 'L.append(x) & L.sort() Return None',
    detail: 'In-place list methods mutate L and return None. Never write L = L.append(5)!',
  },
  {
    title: 'return vs print() in Functions',
    detail: 'print() displays text and leaves the function returning None. Use return to hand back a usable value.',
  },
];

const METHODS_TABLE = [
  { group: 'str', call: 's.strip()', returns: 'Removes leading/trailing whitespace (new str)' },
  { group: 'str', call: 's.split(",")', returns: 'Splits string into a list of substrings' },
  { group: 'str', call: 's.replace(a, b)', returns: 'Returns new str (does NOT mutate s)' },
  { group: 'str', call: 's.lower() / .upper()', returns: 'Case-converted copy of s' },
  { group: 'str', call: 's[::-1]', returns: 'Reversed string slice' },
  { group: 'list', call: 'L.append(x)', returns: 'Adds x to end IN-PLACE (returns None!)' },
  { group: 'list', call: 'L.insert(i, x)', returns: 'Inserts x at index i IN-PLACE (returns None!)' },
  { group: 'list', call: 'L.pop(i)', returns: 'Removes & RETURNS item at index i (default last)' },
  { group: 'list', call: 'L.remove(val)', returns: 'Removes first matching value (ValueError if missing)' },
  { group: 'list', call: 'L.sort() vs sorted(L)', returns: '.sort() mutates & returns None; sorted() returns new list' },
  { group: 'list', call: 'L[1:4] = ["x"]', returns: 'Replaces 3 items with 1 item (shrinks len by 2)' },
  { group: 'loop', call: 'range(start, stop, step)', returns: 'Generates ints up to stop - 1 (stop is exclusive)' },
  { group: 'loop', call: 'enumerate(L, start=1)', returns: 'Yields (index, item) pairs cleanly in a for loop' },
  { group: 'def', call: 'def f(x, rate=0.1):', returns: 'Defines function with default parameter; returns None unless return used' },
];

const DATA_TYPES_SUMMARY = [
  { cat: 'Text', types: 'str ("hello")', mut: 'Immutable' },
  { cat: 'Numeric', types: 'int, float, complex (3+4j)', mut: 'Immutable' },
  { cat: 'Sequence', types: 'list [], tuple (), range()', mut: 'list Mutable · tuple/range Imm.' },
  { cat: 'Mapping', types: 'dict {"k": "v"}', mut: 'Mutable' },
  { cat: 'Set', types: 'set {1, 2}, frozenset', mut: 'set Mutable · frozenset Imm.' },
  { cat: 'Boolean & None', types: 'bool (True/False), NoneType', mut: 'Immutable' },
];

const KHMER_TERMS = [
  { en: 'Modulo (%)', kh: 'សំណល់ (Remainder)' },
  { en: 'Boolean', kh: 'ត្រូវ ឬ ខុស (True / False)' },
  { en: 'Variable', kh: 'អថេរ (Container for data)' },
  { en: 'Immutable', kh: 'មិនអាចកែប្រែបាន (str, tuple)' },
  { en: 'Mutable', kh: 'អាចកែប្រែបាន (list, dict, set)' },
  { en: 'Function (def)', kh: 'អនុគមន៍ (Reusable logic)' },
  { en: 'Loop (for/while)', kh: 'រង្វិលជុំ (Repeated execution)' },
  { en: 'Indentation', kh: 'ការចូលបន្ទាត់ (4 spaces)' },
];

export const CramSheetModal: React.FC<CramSheetModalProps> = ({ open, onClose }) => {
  const handlePrint = () => {
    document.body.classList.add('printing-cram-sheet');
    const cleanup = () => {
      document.body.classList.remove('printing-cram-sheet');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(cleanup, 1200);
    }, 60);
  };

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="Python 3 Reference Sheet"
      subtitle="PyPath · High-Yield 1-Page Study & Exam Guide"
      maxWidthClass="max-w-[620px]"
      headerRight={
        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[12px] font-semibold ios-press"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / PDF
        </button>
      }
    >
      <div className="cram-print-surface space-y-4 pb-2">
        {/* Print-only title header */}
        <div className="hidden print:block border-b border-black/20 pb-2 mb-3">
          <h1 className="text-[20px] font-extrabold text-black">
            PyPath · Python 3 Reference &amp; Cram Sheet
          </h1>
          <p className="text-[12px] text-black/70">
            Modules 1–8 · Precedence, Data Types, Traps, Methods, Loops &amp; Functions
          </p>
        </div>

        {/* 1. 13-Level Precedence Ladder */}
        <section className="ios-card overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#007AFF]/[0.07] dark:bg-[#0A84FF]/[0.12] border-b border-[rgba(60,60,67,0.12)] dark:border-white/10 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#007AFF] dark:text-[#0A84FF]" />
            <h3 className="text-[13.5px] font-bold text-black dark:text-white">
              1. Operator Precedence Ladder (Highest → Lowest)
            </h3>
          </div>
          <div className="divide-y divide-[rgba(60,60,67,0.1)] dark:divide-white/10">
            {PRECEDENCE_LADDER.map((row) => (
              <div
                key={row.rank}
                className="px-3.5 py-1.5 flex items-baseline gap-2.5 text-[12px]"
              >
                <span className="w-5 font-mono text-[11px] font-bold text-[#6E6E73] dark:text-[#98989D] tabular-nums shrink-0">
                  {row.rank}.
                </span>
                <code className="font-mono font-bold text-[#5856D6] dark:text-[#9E9BFF] min-w-[96px] shrink-0">
                  {row.ops}
                </code>
                <span className="text-[#3A3A3C] dark:text-[#D1D1D6] leading-snug">
                  {row.note}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Top Python 3 Traps */}
        <section className="ios-card overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#FF9500]/12 dark:bg-[#FF9F0A]/16 border-b border-[rgba(60,60,67,0.12)] dark:border-white/10 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#C96B00] dark:text-[#FF9F0A]" />
            <h3 className="text-[13.5px] font-bold text-black dark:text-white">
              2. Top 8 Python 3 Pitfalls &amp; Exam Traps
            </h3>
          </div>
          <div className="divide-y divide-[rgba(60,60,67,0.1)] dark:divide-white/10">
            {TOP_TRAPS.map((trap, idx) => (
              <div key={idx} className="px-3.5 py-2.5">
                <div className="text-[12.5px] font-bold text-black dark:text-white">
                  {trap.title}
                </div>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-snug">
                  {trap.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Built-in Data Types Matrix */}
        <section className="ios-card overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#5856D6]/10 dark:bg-[#5E5CE6]/16 border-b border-[rgba(60,60,67,0.12)] dark:border-white/10 flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#5856D6] dark:text-[#9E9BFF]" />
            <h3 className="text-[13.5px] font-bold text-black dark:text-white">
              3. Core Data Types &amp; Mutability
            </h3>
          </div>
          <div className="divide-y divide-[rgba(60,60,67,0.1)] dark:divide-white/10">
            {DATA_TYPES_SUMMARY.map((row) => (
              <div
                key={row.cat}
                className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[12px]"
              >
                <div className="flex items-baseline gap-2">
                  <span className="font-bold text-black dark:text-white w-[108px] shrink-0">
                    {row.cat}
                  </span>
                  <code className="font-mono text-[#007AFF] dark:text-[#64D2FF]">
                    {row.types}
                  </code>
                </div>
                <span className="text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                  {row.mut}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Essential String, List, Loop & Function Reference */}
        <section className="ios-card overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#34C759]/12 dark:bg-[#30D158]/16 border-b border-[rgba(60,60,67,0.12)] dark:border-white/10 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#248A3D] dark:text-[#30D158]" />
            <h3 className="text-[13.5px] font-bold text-black dark:text-white">
              4. Essential Strings, Lists, Loops &amp; Functions
            </h3>
          </div>
          <div className="divide-y divide-[rgba(60,60,67,0.1)] dark:divide-white/10">
            {METHODS_TABLE.map((item, idx) => (
              <div
                key={idx}
                className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-[12px]"
              >
                <div className="flex items-center gap-1.5 sm:w-[192px] shrink-0">
                  <span
                    className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded-[5px] ${
                      item.group === 'str'
                        ? 'bg-[#5856D6]/14 text-[#5856D6] dark:text-[#9E9BFF]'
                        : item.group === 'list'
                        ? 'bg-[#34C759]/14 text-[#1D7A34] dark:text-[#30D158]'
                        : item.group === 'loop'
                        ? 'bg-[#007AFF]/14 text-[#007AFF] dark:text-[#64D2FF]'
                        : 'bg-[#FF9500]/16 text-[#C96B00] dark:text-[#FF9F0A]'
                    }`}
                  >
                    {item.group}
                  </span>
                  <code className="font-mono font-semibold text-black dark:text-white">
                    {item.call}
                  </code>
                </div>
                <span className="text-[#6E6E73] dark:text-[#98989D] leading-snug">
                  {item.returns}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Quick Khmer Key Terms */}
        <section className="ios-card p-3.5">
          <h3 className="text-[12.5px] font-bold uppercase tracking-wide text-[#6E6E73] dark:text-[#98989D] mb-2.5">
            5. Optional Bilingual Terms (EN + ភាសាខ្មែរ)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {KHMER_TERMS.map((term, idx) => (
              <div
                key={idx}
                className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 py-2 flex items-center justify-between gap-2"
              >
                <span className="text-[12px] font-semibold text-black dark:text-white">
                  {term.en}
                </span>
                <span className="text-[12px] text-[#5856D6] dark:text-[#9E9BFF] khmer-text text-right">
                  {term.kh}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </IOSSheet>
  );
};
