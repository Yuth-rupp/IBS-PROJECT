import { CodeStepperSpec } from '../types';

/**
 * Interactive Step-by-Step Python 3 visualizers attached to key Lesson sections across Modules 1–8.
 * Mapped by LessonSection.id so LessonsView & DesktopRightDock render <CodeStepper /> seamlessly.
 */
export const LESSON_STEPPERS: Record<string, CodeStepperSpec> = {
  'm1-indentation': {
    id: 'step-m1-syntax',
    title: 'Step Trace: Indentation, Comments & Output',
    subtitle: 'Watch Python evaluate the condition and skip the # comment line',
    code: `price = 18\nif price < 25:\n    # discount = 5\n    print("Standard shipping")`,
    steps: [
      {
        line: 0,
        explanation: 'Store integer 18 in variable price.',
        variables: [{ name: 'price', value: '18', type: 'int', changed: true }],
        output: [],
      },
      {
        line: 1,
        explanation: 'Evaluate 18 < 25 -> True! Python enters the indented block below the colon (:).',
        variables: [
          { name: 'price', value: '18', type: 'int' },
          { name: 'price < 25', value: 'True', type: 'bool', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Line starts with # — Python ignores comments completely. No variable discount is created.',
        variables: [{ name: 'price', value: '18', type: 'int' }],
        output: [],
      },
      {
        line: 3,
        explanation: 'Execute print("Standard shipping") and write to console output.',
        variables: [{ name: 'price', value: '18', type: 'int' }],
        output: ['Standard shipping'],
      },
    ],
  },

  'm2-scope': {
    id: 'step-m2-scope',
    title: 'Step Trace: Global vs. Local Scope Shadowing',
    subtitle: 'Watch local mode shadow global mode without mutating it',
    code: `mode = "standard"\n\ndef preview_checkout():\n    mode = "express"\n    print("Inside:", mode)\n\npreview_checkout()\nprint("Outside:", mode)`,
    steps: [
      {
        line: 0,
        explanation: 'Create global variable mode = "standard" in module scope.',
        variables: [{ name: 'mode', value: '"standard"', type: 'str', scope: 'global', changed: true }],
        output: [],
      },
      {
        line: 2,
        explanation: 'Define preview_checkout(). Python stores the function body without running it yet.',
        variables: [{ name: 'mode', value: '"standard"', type: 'str', scope: 'global' }],
        output: [],
      },
      {
        line: 6,
        explanation: 'Call preview_checkout() — enter a fresh local function frame.',
        variables: [{ name: 'mode', value: '"standard"', type: 'str', scope: 'global' }],
        output: [],
      },
      {
        line: 3,
        explanation: 'Assigning mode = "express" creates a NEW local variable. Global mode is untouched!',
        variables: [
          { name: 'mode', value: '"standard"', type: 'str', scope: 'global' },
          { name: 'mode', value: '"express"', type: 'str', scope: 'local', changed: true },
        ],
        output: [],
      },
      {
        line: 4,
        explanation: 'Inside preview_checkout(), Python reads local mode first and prints "Inside: express".',
        variables: [
          { name: 'mode', value: '"standard"', type: 'str', scope: 'global' },
          { name: 'mode', value: '"express"', type: 'str', scope: 'local' },
        ],
        output: ['Inside: express'],
      },
      {
        line: 7,
        explanation: 'Function returned and its local frame vanished! Outside print reads global mode = "standard".',
        variables: [{ name: 'mode', value: '"standard"', type: 'str', scope: 'global', changed: true }],
        output: ['Inside: express', 'Outside: standard'],
      },
    ],
  },

  'm3-casting-equality': {
    id: 'step-m3-casting',
    title: 'Step Trace: Casting & Strict Cross-Type Equality',
    subtitle: 'Why int 20 never equals str "20" until explicitly cast',
    code: `raw_qty = "20"\nqty = int(raw_qty)\nprint(raw_qty == qty)\nprint(qty == 20)`,
    steps: [
      {
        line: 0,
        explanation: 'raw_qty holds the text string "20" (str, just like form input).',
        variables: [{ name: 'raw_qty', value: '"20"', type: 'str', changed: true }],
        output: [],
      },
      {
        line: 1,
        explanation: 'int("20") converts the string digits into integer 20.',
        variables: [
          { name: 'raw_qty', value: '"20"', type: 'str' },
          { name: 'qty', value: '20', type: 'int', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Compare str "20" == int 20 -> Python NEVER auto-coerces types, so this is False!',
        variables: [
          { name: 'raw_qty', value: '"20"', type: 'str' },
          { name: 'qty', value: '20', type: 'int' },
        ],
        output: ['False'],
      },
      {
        line: 3,
        explanation: 'Compare int 20 == int 20 -> True.',
        variables: [
          { name: 'raw_qty', value: '"20"', type: 'str' },
          { name: 'qty', value: '20', type: 'int' },
        ],
        output: ['False', 'True'],
      },
    ],
  },

  'm4-floor-round-mod': {
    id: 'step-m4-math',
    title: 'Step Trace: Division, Floor Division & Banker’s Rounding',
    subtitle: 'Compare /, //, %, and round-half-to-even in one pricing trace',
    code: `subtotal = 25\nsplit = subtotal / 2\nbuckets = subtotal // 4\nrounded = round(2.5)\nprint(split, buckets, rounded)`,
    steps: [
      {
        line: 0,
        explanation: 'Set integer subtotal = 25.',
        variables: [{ name: 'subtotal', value: '25', type: 'int', changed: true }],
        output: [],
      },
      {
        line: 1,
        explanation: 'True division / ALWAYS produces a float: 25 / 2 -> 12.5.',
        variables: [
          { name: 'subtotal', value: '25', type: 'int' },
          { name: 'split', value: '12.5', type: 'float', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Floor division // drops the remainder: 25 // 4 -> 6 (int).',
        variables: [
          { name: 'split', value: '12.5', type: 'float' },
          { name: 'buckets', value: '6', type: 'int', changed: true },
        ],
        output: [],
      },
      {
        line: 3,
        explanation: 'Banker’s rounding: exact .5 tie rounds to the nearest EVEN integer -> round(2.5) == 2!',
        variables: [
          { name: 'split', value: '12.5', type: 'float' },
          { name: 'buckets', value: '6', type: 'int' },
          { name: 'rounded', value: '2', type: 'int', changed: true },
        ],
        output: [],
      },
      {
        line: 4,
        explanation: 'Print all three values separated by spaces.',
        variables: [
          { name: 'split', value: '12.5', type: 'float' },
          { name: 'buckets', value: '6', type: 'int' },
          { name: 'rounded', value: '2', type: 'int' },
        ],
        output: ['12.5 6 2'],
      },
    ],
  },

  'm5-methods': {
    id: 'step-m5-pipeline',
    title: 'Step Trace: Text Cleaning Pipeline',
    subtitle: 'Strings are immutable — each method returns a brand-new string',
    code: `raw = "  042. PyPath Analytics   "\nclean = raw.strip(" .0123456789")\ncode = clean[:6].upper()\nprint(clean, "|", code)`,
    steps: [
      {
        line: 0,
        explanation: 'Store messy imported label with leading digits, dot, and outer whitespace.',
        variables: [{ name: 'raw', value: '"  042. PyPath Analytics   "', type: 'str', changed: true }],
        output: [],
      },
      {
        line: 1,
        explanation: '.strip(" .0123456789") removes spaces, dots, and digits from BOTH ends (never the middle).',
        variables: [
          { name: 'raw', value: '"  042. PyPath Analytics   "', type: 'str' },
          { name: 'clean', value: '"PyPath Analytics"', type: 'str', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Slice [:6] grabs indices 0..5 ("PyPath") and .upper() turns it into "PYPATH".',
        variables: [
          { name: 'clean', value: '"PyPath Analytics"', type: 'str' },
          { name: 'code', value: '"PYPATH"', type: 'str', changed: true },
        ],
        output: [],
      },
      {
        line: 3,
        explanation: 'Print cleaned title and uppercase code tag.',
        variables: [
          { name: 'clean', value: '"PyPath Analytics"', type: 'str' },
          { name: 'code', value: '"PYPATH"', type: 'str' },
        ],
        output: ['PyPath Analytics | PYPATH'],
      },
    ],
  },

  'm6-basics-float': {
    id: 'step-m6-float',
    title: 'Step Trace: Binary Float Precision Trap',
    subtitle: 'Watch why 0.1 + 0.2 == 0.3 fails until rounded',
    code: `total = 0.1 + 0.2\nexact = (total == 0.3)\nsafe = (round(total, 2) == 0.3)\nprint(exact, safe)`,
    steps: [
      {
        line: 0,
        explanation: 'IEEE-754 binary float addition produces 0.30000000000000004.',
        variables: [{ name: 'total', value: '0.30000000000000004', type: 'float', changed: true }],
        output: [],
      },
      {
        line: 1,
        explanation: 'Direct equality 0.30000000000000004 == 0.3 evaluates to False!',
        variables: [
          { name: 'total', value: '0.30000000000000004', type: 'float' },
          { name: 'exact', value: 'False', type: 'bool', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'round(total, 2) yields 0.3, so 0.3 == 0.3 evaluates to True.',
        variables: [
          { name: 'exact', value: 'False', type: 'bool' },
          { name: 'safe', value: 'True', type: 'bool', changed: true },
        ],
        output: [],
      },
      {
        line: 3,
        explanation: 'Print both boolean results.',
        variables: [
          { name: 'exact', value: 'False', type: 'bool' },
          { name: 'safe', value: 'True', type: 'bool' },
        ],
        output: ['False True'],
      },
    ],
  },

  'm7-lists-mutations': {
    id: 'step-m7-slice',
    title: 'Step Trace: List Slice Replacement',
    subtitle: 'Replacing 3 items [3:6] with 1 item shrinks the list from 7 to 5',
    code: `items = ["apple", "banana", "cherry", "orange", "kiwi", "melon", "mango"]\nbefore = len(items)\nitems[3:6] = ["dragonfruit"]\nafter = len(items)\nprint(before, "->", after, items)`,
    steps: [
      {
        line: 0,
        explanation: 'Initialize list items with 7 strings (indices 0 through 6).',
        variables: [
          {
            name: 'items',
            value: '["apple", "banana", "cherry", "orange", "kiwi", "melon", "mango"]',
            type: 'list[7]',
            changed: true,
          },
        ],
        output: [],
      },
      {
        line: 1,
        explanation: 'Compute len(items) -> 7.',
        variables: [
          { name: 'items', value: '["apple", ..., "mango"]', type: 'list[7]' },
          { name: 'before', value: '7', type: 'int', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Slice [3:6] selects indices 3 ("orange"), 4 ("kiwi"), 5 ("melon") and replaces all 3 with ["dragonfruit"].',
        variables: [
          {
            name: 'items',
            value: '["apple", "banana", "cherry", "dragonfruit", "mango"]',
            type: 'list[5]',
            changed: true,
          },
          { name: 'before', value: '7', type: 'int' },
        ],
        output: [],
      },
      {
        line: 3,
        explanation: 'len(items) is now 5 (7 - 3 + 1 = 5).',
        variables: [
          { name: 'items', value: '["apple", "banana", "cherry", "dragonfruit", "mango"]', type: 'list[5]' },
          { name: 'before', value: '7', type: 'int' },
          { name: 'after', value: '5', type: 'int', changed: true },
        ],
        output: [],
      },
      {
        line: 4,
        explanation: 'Print the before/after length and mutated list.',
        variables: [
          { name: 'before', value: '7', type: 'int' },
          { name: 'after', value: '5', type: 'int' },
        ],
        output: ["7 -> 5 ['apple', 'banana', 'cherry', 'dragonfruit', 'mango']"],
      },
    ],
  },

  'm7-comprehensions': {
    id: 'step-m7-comp',
    title: 'Step Trace: List Comprehension Filter',
    subtitle: 'Watch each tag pass or fail strict len(tag) > 5',
    code: `tags = ["analytics", "core", "cloud", "fintech"]\nlong_tags = [t for t in tags if len(t) > 5]\nprint(long_tags)`,
    steps: [
      {
        line: 0,
        explanation: 'Create list of 4 topic tags.',
        variables: [
          { name: 'tags', value: '["analytics", "core", "cloud", "fintech"]', type: 'list[4]', changed: true },
        ],
        output: [],
      },
      {
        line: 1,
        explanation: 'Check t = "analytics": len is 9 (> 5 is True) -> KEEP!',
        variables: [
          { name: 't', value: '"analytics"', type: 'str', changed: true },
          { name: 'len(t) > 5', value: 'True (9 > 5)', type: 'bool', changed: true },
          { name: 'long_tags', value: '["analytics"]', type: 'list[1]', changed: true },
        ],
        output: [],
      },
      {
        line: 1,
        explanation: 'Check t = "core": len is 4 (> 5 is False) -> skip.',
        variables: [
          { name: 't', value: '"core"', type: 'str', changed: true },
          { name: 'len(t) > 5', value: 'False (4 > 5)', type: 'bool', changed: true },
          { name: 'long_tags', value: '["analytics"]', type: 'list[1]' },
        ],
        output: [],
      },
      {
        line: 1,
        explanation: 'Trap! Check t = "cloud": len is 5. 5 > 5 is False (strict >) -> skip!',
        variables: [
          { name: 't', value: '"cloud"', type: 'str', changed: true },
          { name: 'len(t) > 5', value: 'False (5 > 5)', type: 'bool', changed: true },
          { name: 'long_tags', value: '["analytics"]', type: 'list[1]' },
        ],
        output: [],
      },
      {
        line: 1,
        explanation: 'Check t = "fintech": len is 7 (> 5 is True) -> KEEP!',
        variables: [
          { name: 't', value: '"fintech"', type: 'str', changed: true },
          { name: 'len(t) > 5', value: 'True (7 > 5)', type: 'bool', changed: true },
          { name: 'long_tags', value: '["analytics", "fintech"]', type: 'list[2]', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Comprehension completes and prints the filtered list.',
        variables: [
          { name: 'long_tags', value: '["analytics", "fintech"]', type: 'list[2]' },
        ],
        output: ["['analytics', 'fintech']"],
      },
    ],
  },

  'm7-control-flow': {
    id: 'step-m7-txn',
    title: 'Step Trace: Fintech Transaction Rules Engine',
    subtitle: 'Trace a domestic $900 transaction through nested if / elif / else / pass',
    code: `txn = {"amount": 900, "country": "kh"}\ndecision = "pass"\nif txn["country"] == "kh":\n    if txn["amount"] > 10_000:\n        decision = "need_manager_approval"\n    elif txn["amount"] > 1000:\n        decision = "OK"\n    else:\n        pass\nelse:\n    decision = "block_txn"\nprint(decision)`,
    steps: [
      {
        line: 0,
        explanation: 'Create dict txn with amount 900 and country "kh".',
        variables: [{ name: 'txn', value: '{"amount": 900, "country": "kh"}', type: 'dict', changed: true }],
        output: [],
      },
      {
        line: 1,
        explanation: 'Initialize default decision = "pass".',
        variables: [
          { name: 'txn', value: '{"amount": 900, "country": "kh"}', type: 'dict' },
          { name: 'decision', value: '"pass"', type: 'str', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Outer if: txn["country"] == "kh" evaluates to True -> enter outer block.',
        variables: [
          { name: 'txn["country"] == "kh"', value: 'True', type: 'bool', changed: true },
          { name: 'decision', value: '"pass"', type: 'str' },
        ],
        output: [],
      },
      {
        line: 3,
        explanation: 'Inner if: 900 > 10000 is False -> skip manager approval.',
        variables: [
          { name: '900 > 10_000', value: 'False', type: 'bool', changed: true },
          { name: 'decision', value: '"pass"', type: 'str' },
        ],
        output: [],
      },
      {
        line: 5,
        explanation: 'Inner elif: 900 > 1000 is False -> jump to inner else.',
        variables: [
          { name: '900 > 1000', value: 'False', type: 'bool', changed: true },
          { name: 'decision', value: '"pass"', type: 'str' },
        ],
        output: [],
      },
      {
        line: 8,
        explanation: 'Inner else runs `pass` (do nothing) — so decision stays "pass"!',
        variables: [{ name: 'decision', value: '"pass"', type: 'str' }],
        output: [],
      },
      {
        line: 11,
        explanation: 'Outer else is skipped. Print final decision: "pass".',
        variables: [{ name: 'decision', value: '"pass"', type: 'str' }],
        output: ['pass'],
      },
    ],
  },

  'm8-enumerate-while': {
    id: 'step-m8-loops',
    title: 'Step Trace: enumerate() & Accumulator Loop',
    subtitle: 'Watch index i, item score, and running total update on every iteration',
    code: `scores = [70, 95, 85]\ntotal = 0\nfor i, score in enumerate(scores, start=1):\n    total += score\n    print(f"#{i}: {score}")\nprint("Total:", total)`,
    steps: [
      {
        line: 0,
        explanation: 'Create list of 3 quiz scores.',
        variables: [{ name: 'scores', value: '[70, 95, 85]', type: 'list[3]', changed: true }],
        output: [],
      },
      {
        line: 1,
        explanation: 'Initialize accumulator total = 0.',
        variables: [
          { name: 'scores', value: '[70, 95, 85]', type: 'list[3]' },
          { name: 'total', value: '0', type: 'int', changed: true },
        ],
        output: [],
      },
      {
        line: 2,
        explanation: 'Iteration 1: enumerate(..., start=1) unpacks i = 1, score = 70.',
        variables: [
          { name: 'i', value: '1', type: 'int', changed: true },
          { name: 'score', value: '70', type: 'int', changed: true },
          { name: 'total', value: '0', type: 'int' },
        ],
        output: [],
      },
      {
        line: 4,
        explanation: 'total becomes 70, and print outputs "#1: 70".',
        variables: [
          { name: 'i', value: '1', type: 'int' },
          { name: 'score', value: '70', type: 'int' },
          { name: 'total', value: '70', type: 'int', changed: true },
        ],
        output: ['#1: 70'],
      },
      {
        line: 4,
        explanation: 'Iteration 2: i = 2, score = 95 -> total becomes 165, prints "#2: 95".',
        variables: [
          { name: 'i', value: '2', type: 'int', changed: true },
          { name: 'score', value: '95', type: 'int', changed: true },
          { name: 'total', value: '165', type: 'int', changed: true },
        ],
        output: ['#1: 70', '#2: 95'],
      },
      {
        line: 4,
        explanation: 'Iteration 3: i = 3, score = 85 -> total becomes 250, prints "#3: 85".',
        variables: [
          { name: 'i', value: '3', type: 'int', changed: true },
          { name: 'score', value: '85', type: 'int', changed: true },
          { name: 'total', value: '250', type: 'int', changed: true },
        ],
        output: ['#1: 70', '#2: 95', '#3: 85'],
      },
      {
        line: 5,
        explanation: 'Loop finishes! Print final accumulated sum: "Total: 250".',
        variables: [{ name: 'total', value: '250', type: 'int' }],
        output: ['#1: 70', '#2: 95', '#3: 85', 'Total: 250'],
      },
    ],
  },

  'm8-return-vs-print': {
    id: 'step-m8-functions',
    title: 'Step Trace: return vs. print() (None Trap)',
    subtitle: 'See why a function without return hands back None',
    code: `def calc_total(price, tax=0.1):\n    return round(price * (1 + tax), 2)\n\ndef show_total(price):\n    print(price * 1.1)\n\na = calc_total(50)\nb = show_total(50)\nprint(a, b)`,
    steps: [
      {
        line: 0,
        explanation: 'Define calc_total(price, tax=0.1) which RETURNS a computed float.',
        variables: [{ name: 'calc_total', value: '<function>', type: 'function', changed: true }],
        output: [],
      },
      {
        line: 3,
        explanation: 'Define show_total(price) which only calls print() and has NO return statement.',
        variables: [
          { name: 'calc_total', value: '<function>', type: 'function' },
          { name: 'show_total', value: '<function>', type: 'function', changed: true },
        ],
        output: [],
      },
      {
        line: 6,
        explanation: 'Call calc_total(50): uses default tax=0.1 -> returns 55.0 -> stored in a.',
        variables: [
          { name: 'price', value: '50', type: 'int', scope: 'local' },
          { name: 'tax', value: '0.1', type: 'float', scope: 'local' },
          { name: 'a', value: '55.0', type: 'float', scope: 'global', changed: true },
        ],
        output: [],
      },
      {
        line: 7,
        explanation: 'Call show_total(50): prints 55.0 to stdout, then implicitly returns None -> b becomes None!',
        variables: [
          { name: 'a', value: '55.0', type: 'float', scope: 'global' },
          { name: 'b', value: 'None', type: 'NoneType', scope: 'global', changed: true },
        ],
        output: ['55.0'],
      },
      {
        line: 8,
        explanation: 'Print(a, b) shows "55.0 None" — only calc_total gave back a reusable value!',
        variables: [
          { name: 'a', value: '55.0', type: 'float', scope: 'global' },
          { name: 'b', value: 'None', type: 'NoneType', scope: 'global' },
        ],
        output: ['55.0', '55.0 None'],
      },
    ],
  },
};

/**
 * Generates an interactive CodeStepperSpec for any Lab PredictOutputDrill
 * so every Predict Output trace can also be stepped through line-by-line.
 */
export function buildLabStepperSpec(
  id: string,
  title: string,
  code: string,
  traceSteps: string[],
  finalOutput: string
): CodeStepperSpec {
  const lines = code.split('\n');
  const totalSteps = Math.max(1, traceSteps.length);
  const steps = traceSteps.map((explanation, idx) => {
    const mappedLine = Math.min(
      lines.length - 1,
      Math.floor((idx / totalSteps) * lines.length)
    );
    const isLast = idx === totalSteps - 1;
    return {
      line: mappedLine,
      explanation,
      variables: [
        {
          name: 'step',
          value: `${idx + 1} of ${totalSteps}`,
          type: 'trace',
          changed: true,
        },
        ...(isLast
          ? [{ name: 'result', value: finalOutput, type: 'stdout', changed: true }]
          : []),
      ],
      output: isLast ? [finalOutput] : [],
    };
  });

  return {
    id: `lab-step-${id}`,
    title: `Step Visualizer · ${title}`,
    code,
    steps,
  };
}
