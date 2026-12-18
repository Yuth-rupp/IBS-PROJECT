import {
  BugHuntDrill,
  CodeLabDrill,
  FillOrderDrill,
  PaperPracticeDrill,
  PlaygroundExercise,
  PredictOutputDrill,
} from '../types';

export const PLAYGROUND_EXERCISES: PlaygroundExercise[] = [
  {
    id: 'pg-1',
    moduleId: 1,
    title: 'Greeting & Quote Nesting',
    difficulty: 'beginner',
    prompt:
      'Create a variable `brand` set to `"PyPath"`, a variable `quote` set to `"Python\'s syntax is clean"`, and a variable `version` set to `3`.',
    starterCode: `# Assign the 3 variables below\nbrand = ""\nquote = ""\nversion = 0\n\nprint(brand, version, "->", quote)`,
    hint: 'Wrap text containing a single apostrophe inside double quotes: "Python\'s syntax is clean".',
    khmerHint: 'ប្រើសញ្ញា "" ខាងក្រៅ ដើម្បីដាក់សញ្ញា \' ខាងក្នុងដោយមិនមាន Error។',
    solutionCode: `brand = "PyPath"\nquote = "Python's syntax is clean"\nversion = 3\n\nprint(brand, version, "->", quote)`,
    tests: [
      { label: 'brand equals "PyPath"', assertCode: 'assert brand == "PyPath"' },
      { label: 'quote holds apostrophe cleanly', assertCode: 'assert quote == "Python\'s syntax is clean"' },
      { label: 'version is int 3', assertCode: 'assert version == 3 and type(version) is int' },
    ],
  },
  {
    id: 'pg-2',
    moduleId: 2,
    title: 'Safe Type Casting & Unpacking',
    difficulty: 'beginner',
    prompt:
      'Unpack `raw_price, raw_qty = "19.5", "4"`, convert them to `float` and `int`, and compute `total = float(raw_price) * int(raw_qty)` plus `summary = f"Total: {total}"`.',
    starterCode: `raw_price, raw_qty = "19.5", "4"\n# Convert and compute total & summary below\ntotal = 0.0\nsummary = ""\nprint(summary)`,
    hint: 'Cast raw_price with float() and raw_qty with int(), then format with an f-string.',
    khmerHint: 'បំប្លែង raw_price ជា float() និង raw_qty ជា int() មុនគុណ។',
    solutionCode: `raw_price, raw_qty = "19.5", "4"\ntotal = float(raw_price) * int(raw_qty)\nsummary = f"Total: {total}"\nprint(summary)`,
    tests: [
      { label: 'total equals 78.0 (float)', assertCode: 'assert total == 78.0 and type(total) is float' },
      { label: 'summary equals "Total: 78.0"', assertCode: 'assert summary == "Total: 78.0"' },
    ],
  },
  {
    id: 'pg-3',
    moduleId: 3,
    title: 'Data Type Constructors',
    difficulty: 'beginner',
    prompt:
      'Build `user = dict(name="Maya", active=True)`, `nums = list(range(1, 6))`, and `unique_count = len(set([1, 2, 2, 3, 3, 3]))`.',
    starterCode: `# Construct user, nums, and unique_count\nuser = {}\nnums = []\nunique_count = 0\n\nprint(user, nums, unique_count)`,
    hint: 'Remember range(1, 6) generates 1..5 because stop is excluded!',
    khmerHint: 'range(1, 6) បង្កើតលេខពី 1 ដល់ 5 ហើយ set() លុបតម្លៃស្ទួនចោល។',
    solutionCode: `user = dict(name="Maya", active=True)\nnums = list(range(1, 6))\nunique_count = len(set([1, 2, 2, 3, 3, 3]))\n\nprint(user, nums, unique_count)`,
    tests: [
      { label: 'user dict has name and active', assertCode: 'assert user == {"name": "Maya", "active": True}' },
      { label: 'nums is [1, 2, 3, 4, 5]', assertCode: 'assert nums == [1, 2, 3, 4, 5]' },
      { label: 'unique_count equals 3', assertCode: 'assert unique_count == 3' },
    ],
  },
  {
    id: 'pg-4',
    moduleId: 4,
    title: 'Pricing Math & Remainder Buckets',
    difficulty: 'beginner',
    prompt:
      'You have `items = 29` and box capacity `box_size = 6`. Compute `full_boxes` using floor division (`//`), `leftover` using modulo (`%`), and `bankers_tie = round(2.5) + round(3.5)`.',
    starterCode: `items = 29\nbox_size = 6\nfull_boxes = 0\nleftover = 0\nbankers_tie = 0\n\nprint(full_boxes, leftover, bankers_tie)`,
    hint: '29 // 6 is 4 full boxes, 29 % 6 is 5 leftover, and round(2.5) + round(3.5) is 2 + 4 = 6.',
    khmerHint: 'ប្រើ // សម្រាប់ចែកយកផលគត់ និង % សម្រាប់យកសំណល់។',
    solutionCode: `items = 29\nbox_size = 6\nfull_boxes = items // box_size\nleftover = items % box_size\nbankers_tie = round(2.5) + round(3.5)\n\nprint(full_boxes, leftover, bankers_tie)`,
    tests: [
      { label: 'full_boxes is 4', assertCode: 'assert full_boxes == 4' },
      { label: 'leftover is 5', assertCode: 'assert leftover == 5' },
      { label: 'bankers_tie is 6 (2 + 4)', assertCode: 'assert bankers_tie == 6' },
    ],
  },
  {
    id: 'pg-5',
    moduleId: 5,
    title: 'Text Cleaning Pipeline',
    difficulty: 'intermediate',
    prompt:
      'Clean `raw = "  105. FinTech Core   "` by stripping leading digits/dots/spaces into `clean_title`, extract the first word into `first_word` using `.split(" ")`, and format `receipt = f"{first_word}: $59.12"` using `price = 59.12345` with `:.2f`.',
    starterCode: `raw = "  105. FinTech Core   "\nprice = 59.12345\n\nclean_title = ""\nfirst_word = ""\nreceipt = ""\n\nprint(clean_title, "|", receipt)`,
    hint: 'Use raw.strip(" .0123456789"), then clean_title.split(" ")[0], then f"{first_word}: ${price:.2f}".',
    khmerHint: 'ប្រើ .strip(" .0123456789") ដើម្បីលុបលេខ ចំណុច និងដកឃ្លានៅសងខាង។',
    solutionCode: `raw = "  105. FinTech Core   "\nprice = 59.12345\n\nclean_title = raw.strip(" .0123456789")\nfirst_word = clean_title.split(" ")[0]\nreceipt = f"{first_word}: \${price:.2f}"\n\nprint(clean_title, "|", receipt)`,
    tests: [
      { label: 'clean_title is "FinTech Core"', assertCode: 'assert clean_title == "FinTech Core"' },
      { label: 'first_word is "FinTech"', assertCode: 'assert first_word == "FinTech"' },
      { label: 'receipt formatted to 2 decimals', assertCode: 'assert receipt == "FinTech: $59.12"' },
    ],
  },
  {
    id: 'pg-6',
    moduleId: 6,
    title: 'Safe Float Check & Range Guard',
    difficulty: 'intermediate',
    prompt:
      'Write a function `is_valid_reading(temp, low=99, high=105)` that returns `True` if `low <= temp <= high`, and set `float_fixed = (round(0.1 + 0.2, 2) == 0.3)`.',
    starterCode: `def is_valid_reading(temp, low=99, high=105):\n    # Return True if temp is between low and high inclusive\n    return False\n\nfloat_fixed = (0.1 + 0.2 == 0.3)  # Fix this!\nprint(is_valid_reading(104), float_fixed)`,
    hint: 'Use chained comparison `return low <= temp <= high` and `round(0.1 + 0.2, 2) == 0.3`.',
    khmerHint: 'ដាក់ low នៅខាងឆ្វេង និង high នៅខាងស្តាំ៖ low <= temp <= high។',
    solutionCode: `def is_valid_reading(temp, low=99, high=105):\n    return low <= temp <= high\n\nfloat_fixed = (round(0.1 + 0.2, 2) == 0.3)\nprint(is_valid_reading(104), float_fixed)`,
    tests: [
      { label: 'is_valid_reading(104) is True', assertCode: 'assert is_valid_reading(104) is True' },
      { label: 'is_valid_reading(98) is False', assertCode: 'assert is_valid_reading(98) is False' },
      { label: 'is_valid_reading(105) is True (inclusive)', assertCode: 'assert is_valid_reading(105) is True' },
      { label: 'float_fixed is True', assertCode: 'assert float_fixed is True' },
    ],
  },
  {
    id: 'pg-7',
    moduleId: 7,
    title: 'Analytics List Comprehension',
    difficulty: 'intermediate',
    prompt:
      'Given `nums = [12, 0, -5, 34, -21, 333, -111, 321, 16]`, build `positives` (strictly `> 0`), `big_abs` (items with `abs(n) > 50`), and `total = sum(nums)`.',
    starterCode: `nums = [12, 0, -5, 34, -21, 333, -111, 321, 16]\n\npositives = []\nbig_abs = []\ntotal = 0\n\nprint("Pos:", len(positives), "Big:", big_abs, "Sum:", total)`,
    hint: 'Use [n for n in nums if n > 0] (so 0 is excluded!) and [n for n in nums if abs(n) > 50].',
    khmerHint: 'លេខ 0 មិនមែនជាលេខវិជ្ជមានទេ! ប្រើ n > 0 និង abs(n) > 50។',
    solutionCode: `nums = [12, 0, -5, 34, -21, 333, -111, 321, 16]\n\npositives = [n for n in nums if n > 0]\nbig_abs = [n for n in nums if abs(n) > 50]\ntotal = sum(nums)\n\nprint("Pos:", len(positives), "Big:", big_abs, "Sum:", total)`,
    tests: [
      { label: 'positives has 5 numbers (0 excluded)', assertCode: 'assert positives == [12, 34, 333, 321, 16]' },
      { label: 'big_abs includes -111', assertCode: 'assert big_abs == [333, -111, 321]' },
      { label: 'total equals 579', assertCode: 'assert total == 579' },
    ],
  },
  {
    id: 'pg-8',
    moduleId: 7,
    title: 'Fintech Transaction Rules Engine',
    difficulty: 'intermediate',
    prompt:
      'Complete `evaluate_txn(txn)`: if `txn["country"] != "kh"` return `"block_txn"`. Otherwise: `> 10_000` -> `"need_manager_approval"`, `> 5_000` -> `"need_id_verification"`, `> 1_000` -> `"OK"`, else `"pass"`.',
    starterCode: `def evaluate_txn(txn):\n    # Implement nested if/elif/else rules\n    return "pass"\n\nprint(evaluate_txn({"amount": 12_000, "country": "kh"}))\nprint(evaluate_txn({"amount": 800, "country": "kh"}))\nprint(evaluate_txn({"amount": 500, "country": "us"}))`,
    hint: 'Check highest threshold first (> 10_000), then > 5_000, then > 1_000.',
    khmerHint: 'ត្រូវពិនិត្យចំនួនធំជាងគេមុន (> 10_000) បន្ទាប់មក > 5_000 និង > 1_000។',
    solutionCode: `def evaluate_txn(txn):\n    if txn["country"] != "kh":\n        return "block_txn"\n    amount = txn["amount"]\n    if amount > 10_000:\n        return "need_manager_approval"\n    elif amount > 5_000:\n        return "need_id_verification"\n    elif amount > 1_000:\n        return "OK"\n    else:\n        return "pass"\n\nprint(evaluate_txn({"amount": 12_000, "country": "kh"}))`,
    tests: [
      { label: 'Foreign country blocked', assertCode: 'assert evaluate_txn({"amount": 500, "country": "us"}) == "block_txn"' },
      { label: '12_000 KH needs manager approval', assertCode: 'assert evaluate_txn({"amount": 12_000, "country": "kh"}) == "need_manager_approval"' },
      { label: '7_000 KH needs ID verification', assertCode: 'assert evaluate_txn({"amount": 7_000, "country": "kh"}) == "need_id_verification"' },
      { label: '3_000 KH is OK', assertCode: 'assert evaluate_txn({"amount": 3_000, "country": "kh"}) == "OK"' },
      { label: '800 KH returns pass', assertCode: 'assert evaluate_txn({"amount": 800, "country": "kh"}) == "pass"' },
    ],
  },
  {
    id: 'pg-9',
    moduleId: 8,
    title: 'Loop Accumulator & enumerate()',
    difficulty: 'challenge',
    prompt:
      'Write `format_leaderboard(names)` using `enumerate(names, start=1)` to return a list of strings like `["1. Maya", "2. Alex"]`, and `sum_evens(n)` using `range()` to return the sum of all even numbers from `1` up to `n` inclusive.',
    starterCode: `def format_leaderboard(names):\n    # Return ["1. ...", "2. ...", ...]\n    return []\n\ndef sum_evens(n):\n    # Sum even numbers from 1 to n inclusive\n    return 0\n\nprint(format_leaderboard(["Maya", "Alex"]))\nprint("Sum evens up to 10:", sum_evens(10))`,
    hint: 'Use `for i, name in enumerate(names, start=1):` and `for x in range(2, n + 1, 2):`.',
    khmerHint: 'ប្រើ enumerate(names, start=1) និង range(2, n + 1, 2) ដើម្បីរាប់លេខគូដល់ n។',
    solutionCode: `def format_leaderboard(names):\n    return [f"{i}. {name}" for i, name in enumerate(names, start=1)]\n\ndef sum_evens(n):\n    total = 0\n    for x in range(2, n + 1, 2):\n        total += x\n    return total\n\nprint(format_leaderboard(["Maya", "Alex"]))\nprint("Sum evens up to 10:", sum_evens(10))`,
    tests: [
      { label: 'format_leaderboard starts at 1', assertCode: 'assert format_leaderboard(["Maya", "Alex"]) == ["1. Maya", "2. Alex"]' },
      { label: 'sum_evens(10) equals 30', assertCode: 'assert sum_evens(10) == 30' },
      { label: 'sum_evens(5) equals 6', assertCode: 'assert sum_evens(5) == 6' },
      { label: 'sum_evens(1) equals 0', assertCode: 'assert sum_evens(1) == 0' },
    ],
  },
  {
    id: 'pg-10',
    moduleId: 8,
    title: 'Discount Calculator with Default Rate',
    difficulty: 'challenge',
    prompt:
      'Write `calc_cart(prices, discount=0.10)` that ignores any price `<= 0`, applies the discount to the remaining sum, and RETURNS the final total rounded to 2 decimals (`round(..., 2)`).',
    starterCode: `def calc_cart(prices, discount=0.10):\n    # Sum valid prices (> 0), apply discount, return rounded float\n    pass\n\nprint(calc_cart([20, -5, 80]))\nprint(calc_cart([100, 50], discount=0.25))`,
    hint: 'Filter valid prices with a loop or comprehension, multiply by (1 - discount), and remember to RETURN (not just print!).',
    khmerHint: 'កុំភ្លេចប្រើ return ដើម្បីបញ្ជូនលទ្ធផលត្រឡប់មកវិញ (មិនមែនត្រឹម print() ទេ)!',
    solutionCode: `def calc_cart(prices, discount=0.10):\n    valid_sum = sum(p for p in prices if p > 0)\n    return round(valid_sum * (1 - discount), 2)\n\nprint(calc_cart([20, -5, 80]))\nprint(calc_cart([100, 50], discount=0.25))`,
    tests: [
      { label: 'Ignores negative prices & uses default 10%', assertCode: 'assert calc_cart([20, -5, 80]) == 90.0' },
      { label: 'Supports custom discount=0.25', assertCode: 'assert calc_cart([100, 50], discount=0.25) == 112.5' },
      { label: 'Empty or invalid cart returns 0.0', assertCode: 'assert calc_cart([-10, 0]) == 0.0' },
    ],
  },
];

export const PREDICT_DRILLS: PredictOutputDrill[] = [
  {
    id: 'lab-pred-1',
    mode: 'predict',
    moduleId: 1,
    title: 'Commented Line Inside if Block',
    prompt: 'Trace this Module 1 snippet. What is printed to stdout?',
    code: `if 2 < 3:\n    # print(2 + 3)\n    print("2 is less than 3")`,
    options: [
      '5\n2 is less than 3',
      '2 is less than 3',
      '# print(2 + 3)\n2 is less than 3',
      'IndentationError',
    ],
    correctIndex: 1,
    acceptedTextAnswers: ['2 is less than 3'],
    traceSteps: [
      'Line 1: 2 < 3 evaluates to True, so Python enters the indented block.',
      'Line 2: Starts with # — Python ignores the entire comment line.',
      'Line 3: print("2 is less than 3") writes: 2 is less than 3.',
    ],
  },
  {
    id: 'lab-pred-2',
    mode: 'predict',
    moduleId: 2,
    title: 'Global vs. Local Variable Shadowing',
    prompt: 'What are the exact two lines printed when this runs?',
    code: `mode = "standard"\n\ndef preview():\n    mode = "express"\n    print("Mode:", mode)\n\npreview()\nprint("Mode:", mode)`,
    options: [
      'Mode: express\nMode: express',
      'Mode: standard\nMode: standard',
      'Mode: express\nMode: standard',
      'Mode: standard\nMode: express',
    ],
    correctIndex: 2,
    acceptedTextAnswers: ['Mode: express\nMode: standard'],
    traceSteps: [
      'Line 1: Global variable mode is set to "standard".',
      'Line 7: Calling preview() creates a LOCAL variable mode = "express".',
      'Line 5: Prints "Mode: express" using local mode.',
      'Line 8: Back in global scope, mode is still "standard" -> prints "Mode: standard".',
    ],
    isExamTrap: true,
  },
  {
    id: 'lab-pred-3',
    mode: 'predict',
    moduleId: 3,
    title: 'Casting Chain & Cross-Type Equality',
    prompt: 'Predict the two printed values from this type comparison.',
    code: `x = str(20)\na = int(x)\nprint(x == a)\nprint(10 != '10')`,
    options: ['True\nFalse', 'False\nTrue', 'True\nTrue', 'False\nFalse'],
    correctIndex: 1,
    acceptedTextAnswers: ['False\nTrue'],
    traceSteps: [
      'Line 1: x is \'20\' (str).',
      'Line 2: a is 20 (int).',
      'Line 3: \'20\' == 20 compares str to int -> strictly False in Python.',
      'Line 4: 10 != \'10\' is True because int 10 is not equal to str \'10\'.',
    ],
    isExamTrap: true,
  },
  {
    id: 'lab-pred-4',
    mode: 'predict',
    moduleId: 4,
    title: 'Arithmetic Precedence & Float Promotion',
    prompt: 'What exact Python 3 values are printed (watch int vs float)?',
    code: `print(2 + 2 - 2 / 2 * 2)\nprint(8 / 2 * (2 + 2))`,
    options: ['2\n16', '2.0\n1.0', '2.0\n16.0', '0.0\n16.0'],
    correctIndex: 2,
    acceptedTextAnswers: ['2.0\n16.0'],
    traceSteps: [
      'Line 1: 2 / 2 = 1.0 -> 1.0 * 2 = 2.0 -> 2 + 2 - 2.0 = 2.0.',
      'Line 2: Parentheses first: (2 + 2) = 4.',
      'Line 2: / and * tie in precedence, so go left-to-right: 8 / 2 = 4.0 -> 4.0 * 4 = 16.0.',
    ],
    isExamTrap: true,
  },
  {
    id: 'lab-pred-5',
    mode: 'predict',
    moduleId: 4,
    title: "Banker's Rounding & Negative Digits",
    prompt: 'Trace round() carefully on ties and negative precision.',
    code: `print(round(3.5), round(2.5), round(89251.34, -2))`,
    options: ['4 3 89300', '4 2 89300.0', '3 2 89200.0', '4 3 89300.0'],
    correctIndex: 1,
    acceptedTextAnswers: ['4 2 89300.0'],
    traceSteps: [
      'round(3.5) -> 4 (nearest even integer).',
      'round(2.5) -> 2 (nearest even integer — NOT 3!).',
      'round(89251.34, -2) rounds to the nearest 100 and keeps float type -> 89300.0.',
    ],
    isExamTrap: true,
  },
  {
    id: 'lab-pred-6',
    mode: 'predict',
    moduleId: 5,
    title: 'Negative Indexing & Slicing',
    prompt: 'Predict the output of these index and slice operations.',
    code: `tag = "Hello, API!"\nprint(tag[7:10], tag[-1], tag[-4])`,
    options: ['API! ! P', 'API ! A', 'AP ! A', 'API ! P'],
    correctIndex: 1,
    acceptedTextAnswers: ['API ! A'],
    traceSteps: [
      'Indices: 0:H 1:e 2:l 3:l 4:o 5:, 6:" " 7:A 8:P 9:I 10:! (length 11).',
      'tag[7:10] takes indices 7, 8, 9 -> "API" (index 10 excluded).',
      'tag[-1] is the last char "!". tag[-4] is index 11-4 = 7 -> "A".',
    ],
  },
  {
    id: 'lab-pred-7',
    mode: 'predict',
    moduleId: 5,
    title: 'Custom .strip() & .replace()',
    prompt: 'What does this text cleaning pipeline print?',
    code: `raw = "105. FinTech Core      "\nprint(raw.strip(' .0123456789'))\nprint("Hello, World!".replace("World", "Python"))`,
    options: [
      'FinTech Core\nHello, Python!',
      '105. FinTech Core\nHello, Python!',
      'FinTechCore\nHello, Python!',
      'FinTech Core\nHello, World!',
    ],
    correctIndex: 0,
    acceptedTextAnswers: ['FinTech Core\nHello, Python!'],
    traceSteps: [
      ".strip(' .0123456789') removes any space, dot, or digit from the START and END only (inner spaces stay).",
      'Result 1: "FinTech Core".',
      '"Hello, World!".replace("World", "Python") swaps "World" -> "Hello, Python!".',
    ],
  },
  {
    id: 'lab-pred-8',
    mode: 'predict',
    moduleId: 6,
    title: 'Float Precision, not & Autocasting',
    prompt: 'Trace all three boolean expressions carefully!',
    code: `print(0.1 + 0.2 == 0.3)\nprint(not 4 + 4 != 8)\nprint([] == False, 0 == False)`,
    options: [
      'True\nTrue\nTrue True',
      'False\nTrue\nFalse True',
      'False\nFalse\nFalse True',
      'False\nTrue\nTrue True',
    ],
    correctIndex: 1,
    acceptedTextAnswers: ['False\nTrue\nFalse True'],
    traceSteps: [
      '0.1 + 0.2 is 0.30000000000000004 != 0.3 -> False.',
      '4 + 4 is 8 -> 8 != 8 is False -> not False is True.',
      '[] == False is False (empty list is falsy, not equal to False). 0 == False is True (int/bool subclass).',
    ],
    isExamTrap: true,
  },
  {
    id: 'lab-pred-9',
    mode: 'predict',
    moduleId: 7,
    title: 'List Slice Replacement & Comprehension',
    prompt: 'Trace the list length after slice replacement and filtering.',
    code: `items = ["apple", "banana", "cherry", "orange", "kiwi", "melon", "mango"]\nitems[3:6] = ['dragonfruit']\nprint(len(items))\nprint([x.upper() for x in items if 'n' in x])`,
    options: [
      "5\n['BANANA', 'DRAGONFRUIT', 'MANGO']",
      "7\n['BANANA', 'ORANGE', 'MELON', 'MANGO']",
      "5\n['BANANA', 'MANGO']",
      "6\n['BANANA', 'DRAGONFRUIT', 'MANGO']",
    ],
    correctIndex: 0,
    acceptedTextAnswers: ["5\n['BANANA', 'DRAGONFRUIT', 'MANGO']"],
    traceSteps: [
      'items starts with 7 elements. items[3:6] selects "orange", "kiwi", "melon" (3 items).',
      'Replacing 3 items with 1 item [\'dragonfruit\'] leaves ["apple", "banana", "cherry", "dragonfruit", "mango"] -> len 5.',
      'Filtering for \'n\' in x matches "banana", "dragonfruit", and "mango" -> [\'BANANA\', \'DRAGONFRUIT\', \'MANGO\'].',
    ],
    isExamTrap: true,
  },
  {
    id: 'lab-pred-10',
    mode: 'predict',
    moduleId: 7,
    title: 'Fintech Transaction Decision',
    prompt: 'Trace the nested if/elif/else/pass logic carefully.',
    code: `txn = {'amount': 3_000, 'country': 'kh'}\ndecision = 'pass'\nif txn['country'] == 'kh':\n    amount = txn['amount']\n    if amount > 10_000:\n        decision = 'need_manager_approval'\n    elif amount > 5_000:\n        decision = 'need_id_verification'\n    elif amount > 1000:\n        decision = 'OK'\n    else:\n        pass\nelse:\n    decision = 'block_txn'\nprint(decision)`,
    options: ['pass', 'need_id_verification', 'OK', 'block_txn'],
    correctIndex: 2,
    acceptedTextAnswers: ['OK'],
    traceSteps: [
      "txn['country'] is 'kh' -> enters the outer if block.",
      'amount is 3000. 3000 > 10000 is False. 3000 > 5000 is False.',
      "3000 > 1000 is True -> decision becomes 'OK'.",
      'Prints: OK.',
    ],
  },
  {
    id: 'lab-pred-11',
    mode: 'predict',
    moduleId: 8,
    title: 'return vs. print() Inside a Function',
    prompt: 'Trace what prints inside the function AND what gets stored in `out`.',
    code: `def show_double(n):\n    print(n * 2)\n\nout = show_double(7)\nprint("Result:", out)`,
    options: [
      '14\nResult: 14',
      '14\nResult: None',
      'Result: 14',
      'None\nResult: 14',
    ],
    correctIndex: 1,
    acceptedTextAnswers: ['14\nResult: None'],
    traceSteps: [
      'Line 4 calls show_double(7).',
      'Line 2 prints 14 to stdout.',
      'show_double has no return statement, so it implicitly returns None into out.',
      'Line 5 prints "Result: None".',
    ],
    isExamTrap: true,
  },
  {
    id: 'lab-pred-12',
    mode: 'predict',
    moduleId: 8,
    title: 'enumerate() with continue & break',
    prompt: 'Trace index filtering and early loop exit.',
    code: `total = 0\nfor i, n in enumerate([10, 20, 30, 40]):\n    if i == 1:\n        continue\n    if n > 30:\n        break\n    total += n\nprint(total)`,
    options: ['100', '80', '40', '60'],
    correctIndex: 2,
    acceptedTextAnswers: ['40'],
    traceSteps: [
      'i=0, n=10 -> total becomes 10.',
      'i=1, n=20 -> hits continue (skips 20).',
      'i=2, n=30 -> total becomes 40.',
      'i=3, n=40 -> 40 > 30 hits break! Final output: 40.',
    ],
    isExamTrap: true,
  },
];

export const BUG_HUNT_DRILLS: BugHuntDrill[] = [
  {
    id: 'lab-bug-1',
    mode: 'bughunt',
    moduleId: 2,
    title: 'Illegal Variable Name',
    prompt: 'Tap the line that causes a SyntaxError: invalid decimal literal, then pick the fix.',
    lines: [
      'unit_price = 10',
      '2nd_price = 15',
      'price2 = 20',
      'print(unit_price, price2)',
    ],
    buggyLineIndices: [1],
    errorType: 'SyntaxError: invalid decimal literal',
    fixOptions: [
      'Rename `2nd_price` to `second_price` or `_2nd_price`',
      'Put quotes around `2nd_price` on the left of `=`',
      'Change `15` to `"15"`',
      'Add `let` in front of `2nd_price`',
    ],
    correctFixIndex: 0,
    explanation:
      'Python variable names must start with a letter or underscore (_), never a digit. Digits are allowed anywhere after the first character (e.g., price2 or _2nd_price).',
  },
  {
    id: 'lab-bug-2',
    mode: 'bughunt',
    moduleId: 2,
    title: 'Adding int and str',
    prompt: 'Tap the line that crashes with TypeError, then choose the best fix.',
    lines: [
      'qty = 5',
      'label = "items"',
      'print(qty + label)',
    ],
    buggyLineIndices: [2],
    errorType: "TypeError: unsupported operand type(s) for +: 'int' and 'str'",
    fixOptions: [
      'Use `print(qty, label)` or `print(f"{qty} {label}")` or `print(str(qty) + " " + label)`',
      'Change `qty = 5` to `qty = 5.0`',
      'Use `print(label + qty)` instead',
      'Put parentheses: `print((qty) + (label))`',
    ],
    correctFixIndex: 0,
    explanation:
      'Python refuses to use + between int and str. Passing separate arguments print(qty, label) or using f-strings fixes the TypeError cleanly.',
  },
  {
    id: 'lab-bug-3',
    mode: 'bughunt',
    moduleId: 2,
    title: 'Mismatched Multi-Assignment',
    prompt: 'Tap the line that raises ValueError: too many values to unpack.',
    lines: [
      'a = b = "USD"',
      'x, y = "USD", "KHR", "EUR"',
      'print(a, x, y)',
    ],
    buggyLineIndices: [1],
    errorType: 'ValueError: too many values to unpack (expected 2)',
    fixOptions: [
      'Match variable count to values: `x, y, z = "USD", "KHR", "EUR"`',
      'Replace commas with `=` signs',
      'Wrap the right side in double quotes',
      'Delete line 1',
    ],
    correctFixIndex: 0,
    explanation:
      'Unpacking requires the exact same number of variables on the left as values on the right.',
  },
  {
    id: 'lab-bug-4',
    mode: 'bughunt',
    moduleId: 4,
    title: 'Currency Symbol in int()',
    prompt: 'Tap the line that raises ValueError when casting a price string.',
    lines: [
      'price_text = "$120"',
      'amount = int(price_text)',
      'print(amount + 10)',
    ],
    buggyLineIndices: [1],
    errorType: "ValueError: invalid literal for int() with base 10: '$120'",
    fixOptions: [
      'Strip the `$` first: `amount = int(price_text.strip("$"))`',
      'Use `float(price_text)` instead of `int()`',
      'Wrap `$120` in single quotes `\'$120\'`',
      'Use `round(price_text)` first',
    ],
    correctFixIndex: 0,
    explanation:
      'int() only accepts optional +/- signs and digits. Remove "$" with .strip("$") or .replace("$", "") before converting to int.',
  },
  {
    id: 'lab-bug-5',
    mode: 'bughunt',
    moduleId: 4,
    title: 'IP Address Passed to float()',
    prompt: 'Tap the line that crashes with ValueError.',
    lines: [
      'ip = "192.168.1.0"',
      'host_num = float(ip)',
      'print(host_num)',
    ],
    buggyLineIndices: [1],
    errorType: "ValueError: could not convert string to float: '192.168.1.0'",
    fixOptions: [
      'Keep IP addresses as `str` (or split octets with `ip.split(".")`)',
      'Cast using `int(ip)` instead',
      'Use `round(ip, 2)` first',
      'Add `.0` to the end of the string',
    ],
    correctFixIndex: 0,
    explanation:
      'A valid float can have at most ONE decimal point. An IPv4 address has three dots and is an identifier string, not a floating-point number.',
  },
  {
    id: 'lab-bug-6',
    mode: 'bughunt',
    moduleId: 5,
    title: 'Unescaped Inner Double Quotes',
    prompt: 'Tap the line with a SyntaxError from conflicting double quotes.',
    lines: [
      'region = "north"',
      'txt = "Status: "Verified" account"',
      'print(txt)',
    ],
    buggyLineIndices: [1],
    errorType: 'SyntaxError: invalid syntax',
    fixOptions: [
      'Escape inner quotes with `\\"Verified\\"` or wrap outer string in single quotes',
      'Replace `"` with `/` forward slashes',
      'Add `f` before the string',
      'Remove the colon',
    ],
    correctFixIndex: 0,
    explanation:
      'Python ends the string right before Verified! Escape inner double quotes as \\"Verified\\" or wrap the outer string in single quotes.',
  },
  {
    id: 'lab-bug-7',
    mode: 'bughunt',
    moduleId: 6,
    title: 'Reversed "Between" Comparison Bug',
    prompt: 'Tap the line with the logic bug (returns False for 104 between 99 and 105!).',
    lines: [
      'temp = 104',
      'low = 99',
      'high = 105',
      'is_safe = high <= temp <= low',
      'print(is_safe)',
    ],
    buggyLineIndices: [3],
    errorType: 'Logic Bug: evaluates to False instead of True',
    fixOptions: [
      'Put the smaller bound on the left: `is_safe = low <= temp <= high`',
      'Change `<=` to `==`',
      'Wrap `temp` in `str()`',
      'Swap `low = 99` and `high = 105`',
    ],
    correctFixIndex: 0,
    explanation:
      'high <= temp <= low tests 105 <= 104 <= 99, which is False! Chained range checks must go from low to high: low <= temp <= high.',
  },
  {
    id: 'lab-bug-8',
    mode: 'bughunt',
    moduleId: 6,
    title: 'Floating-Point Equality Trap',
    prompt: 'Tap the line that unexpectedly prints False due to IEEE-754 binary floats.',
    lines: [
      'total = 0.1 + 0.2',
      'target = 0.3',
      'print(total == target)',
    ],
    buggyLineIndices: [2],
    errorType: 'Logic Bug: 0.30000000000000004 != 0.3',
    fixOptions: [
      'Round before comparing: `print(round(total, 2) == target)`',
      'Use `print(total = target)`',
      'Convert both with `int(total) == int(target)`',
      'Use `total != target` instead',
    ],
    correctFixIndex: 0,
    explanation:
      '0.1 + 0.2 is 0.30000000000000004 in binary floating-point. Rounding with round(total, 2) == 0.3 cleanly evaluates to True.',
  },
  {
    id: 'lab-bug-9',
    mode: 'bughunt',
    moduleId: 7,
    title: 'Accessing List After del items',
    prompt: 'Tap the line that raises NameError after deleting the entire list variable.',
    lines: [
      'items = ["apple", "banana", "cherry"]',
      'del items',
      'print(items)',
    ],
    buggyLineIndices: [2],
    errorType: "NameError: name 'items' is not defined",
    fixOptions: [
      'Use `items.clear()` instead of `del items` if you want an empty list `[]`',
      'Use `del items[0:3]` and expect `NameError`',
      'Call `items.pop()` after `del items`',
      'Add `global items` before line 3',
    ],
    correctFixIndex: 0,
    explanation:
      'del items destroys the variable binding completely, so line 3 raises NameError. Use items.clear() to empty the list while keeping the variable alive as [].',
  },
  {
    id: 'lab-bug-10',
    mode: 'bughunt',
    moduleId: 8,
    title: 'Default Parameter Before Required Parameter',
    prompt: 'Tap the line that raises SyntaxError in this function definition.',
    lines: [
      'def format_price(currency="USD", amount):',
      '    return f"{currency} {amount:.2f}"',
      'print(format_price("KHR", 4000))',
    ],
    buggyLineIndices: [0],
    errorType: 'SyntaxError: parameter without a default follows parameter with a default',
    fixOptions: [
      'Put required `amount` first: `def format_price(amount, currency="USD"):`',
      'Change `return` to `print`',
      'Remove the colon at the end of line 1',
      'Wrap `"USD"` in single quotes',
    ],
    correctFixIndex: 0,
    explanation:
      'Python requires all non-default parameters to appear before any parameters with default values.',
  },
];

export const FILL_ORDER_DRILLS: FillOrderDrill[] = [
  {
    id: 'lab-fill-1',
    mode: 'fillorder',
    moduleId: 5,
    title: 'Format Price to 2 Decimals',
    kind: 'fill',
    prompt: 'Tap chips to complete the f-string so it prints `The price is 59.12 dollars`.',
    template: `price = 59.12345\ntxt = ___0___"The price is {___1___} dollars"\nprint(txt)`,
    blanks: [
      { id: 0, answer: 'f' },
      { id: 1, answer: 'price:.2f' },
    ],
    chips: ['f', 'price:.2f', 'price:2f', 'str', 'round(price)'],
    expectedOutput: 'The price is 59.12 dollars',
    explanation:
      'Prefix the string with f and add the format modifier :.2f inside curly braces to show fixed-point 2 decimal places.',
  },
  {
    id: 'lab-fill-2',
    mode: 'fillorder',
    moduleId: 7,
    title: 'Build a List Comprehension',
    kind: 'fill',
    prompt: 'Fill the blanks to uppercase only fruits containing the letter "n".',
    template: `fruits = ["apple", "banana", "cherry", "kiwi", "mango"]\nresult = [___0___ for x in ___1___ if ___2___]\nprint(result)`,
    blanks: [
      { id: 0, answer: 'x.upper()' },
      { id: 1, answer: 'fruits' },
      { id: 2, answer: "'n' in x" },
    ],
    chips: ['x.upper()', 'fruits', "'n' in x", 'x.lower()', 'len(x) > 5', 'range(5)'],
    expectedOutput: "['BANANA', 'MANGO']",
    explanation:
      'Syntax: [expression for item in iterable if condition]. Here expression is x.upper(), iterable is fruits, condition is \'n\' in x.',
  },
  {
    id: 'lab-fill-3',
    mode: 'fillorder',
    moduleId: 6,
    title: 'Fix the Safe Temperature Check',
    kind: 'fill',
    prompt: 'Complete the valid Python chained comparison checking if temp is between low and high inclusive.',
    template: `temp = 104\nlow = 99\nhigh = 105\nprint(___0___ <= ___1___ <= ___2___)`,
    blanks: [
      { id: 0, answer: 'low' },
      { id: 1, answer: 'temp' },
      { id: 2, answer: 'high' },
    ],
    chips: ['low', 'temp', 'high', '105', 'False'],
    expectedOutput: 'True',
    explanation:
      'Put the minimum bound (low) on the left, the tested value (temp) in the middle, and the maximum bound (high) on the right.',
  },
  {
    id: 'lab-fill-4',
    mode: 'fillorder',
    moduleId: 5,
    title: 'Clean Numbered Ledger Title',
    kind: 'fill',
    prompt: 'Strip leading number, dot, and trailing whitespace in a single method call.',
    template: `raw = "105. FinTech Core      "\nclean = raw.___0___(___1___)\nprint(clean)`,
    blanks: [
      { id: 0, answer: 'strip' },
      { id: 1, answer: "' .0123456789'" },
    ],
    chips: ['strip', "' .0123456789'", 'split', 'replace', "'Core'"],
    expectedOutput: 'FinTech Core',
    explanation:
      "strip(' .0123456789') removes any spaces, dots, or digits from both ends of the string while preserving the inner title.",
  },
  {
    id: 'lab-fill-5',
    mode: 'fillorder',
    moduleId: 7,
    title: 'Order Fintech Nested if/elif/else',
    kind: 'order',
    prompt: 'Tap the lines in exact execution order so high-value KH transactions check > 10_000 before > 5_000.',
    chips: [
      "    elif amount > 5_000:",
      "if txn['country'] == 'kh':",
      "        decision = 'need_manager_approval'",
      "    if amount > 10_000:",
      "        decision = 'need_id_verification'",
      "    amount = txn['amount']",
    ],
    correctOrder: [
      "if txn['country'] == 'kh':",
      "    amount = txn['amount']",
      "    if amount > 10_000:",
      "        decision = 'need_manager_approval'",
      "    elif amount > 5_000:",
      "        decision = 'need_id_verification'",
    ],
    expectedOutput: "decision = 'need_manager_approval' for 12_000, 'need_id_verification' for 7_000",
    explanation:
      'Always check the strictest (highest) threshold first (> 10_000) before > 5_000; otherwise 12_000 would match > 5_000 first!',
  },
  {
    id: 'lab-fill-6',
    mode: 'fillorder',
    moduleId: 8,
    title: 'Build an enumerate() Discount Function',
    kind: 'fill',
    prompt: 'Fill the blanks so `def` returns the summed discounted total cleanly.',
    template: `___0___ sum_discounted(prices, rate=0.1):\n    total = 0\n    for p in prices:\n        total += p * (1 - rate)\n    ___1___ round(total, 2)`,
    blanks: [
      { id: 0, answer: 'def' },
      { id: 1, answer: 'return' },
    ],
    chips: ['def', 'return', 'print', 'function', 'pass'],
    expectedOutput: '90.0 for sum_discounted([40, 60])',
    explanation:
      'Functions start with the `def` keyword and use `return` (not `print`) to hand back the computed float.',
  },
  {
    id: 'lab-fill-7',
    mode: 'fillorder',
    moduleId: 2,
    title: 'Order Global vs. Local Scope Demo',
    kind: 'order',
    prompt: 'Arrange the lines so preview() shadows global mode and prints "express" first, then "standard".',
    chips: [
      'print("Mode:", mode)',
      'def preview():',
      'mode = "standard"',
      '    mode = "express"',
      'preview()',
      '    print("Mode:", mode)',
    ],
    correctOrder: [
      'mode = "standard"',
      'def preview():',
      '    mode = "express"',
      '    print("Mode:", mode)',
      'preview()',
      'print("Mode:", mode)',
    ],
    expectedOutput: 'Mode: express\nMode: standard',
    explanation:
      'Set global mode, define preview() with local mode and print, call preview(), and finally print global mode.',
  },
  {
    id: 'lab-fill-8',
    mode: 'fillorder',
    moduleId: 3,
    title: 'Constructor & Type Chain',
    kind: 'fill',
    prompt: 'Complete the built-in type constructors below.',
    template: `person = ___0___(name="Maya", age=28)\nflag = ___1___(5)\ntext_num = ___2___(20)\nprint(person['age'], flag, text_num)`,
    blanks: [
      { id: 0, answer: 'dict' },
      { id: 1, answer: 'bool' },
      { id: 2, answer: 'str' },
    ],
    chips: ['dict', 'bool', 'str', 'list', 'set', 'int'],
    expectedOutput: '28 True 20',
    explanation:
      'dict(name="Maya", age=28) creates a dictionary, bool(5) returns True, and str(20) converts int 20 to \'20\'.',
  },
];

export const PAPER_PRACTICE_DRILLS: PaperPracticeDrill[] = [
  {
    id: 'lab-paper-1',
    mode: 'paper',
    moduleId: 4,
    title: 'Pricing Bundle Precedence Solver',
    prompt:
      'Write a clean Python script on paper: 3 bundle packs cost 30; 1 bundle pack + 2 full kits = 20; 1 full kit + 2 pairs of add-ons = 13. Compute and print `unit + kit_only * addon` using a debug f-string.',
    requirements: [
      'Use descriptive snake_case variable names.',
      'Remember that `/` returns floats, and multiply before adding.',
      'Print the final answer using a debug f-string: f"{unit + kit_only * addon = }".',
    ],
    starterHint: 'bundle = 30 / 3, then subtract bundle from 20 and divide by 2 for full_kit.',
    suggestedMinutes: 4,
    referenceSolution: `bundle = 30 / 3
full_kit = (20 - bundle) / 2
pair_addon = (13 - full_kit) / 2

unit = bundle / 2
addon = pair_addon / 2
kit_only = full_kit - addon

print(f"{unit + kit_only * addon = }")`,
    expectedOutput: 'unit + kit_only * addon = 11.0',
    rubric: [
      'Used snake_case variable names with no illegal digits/hyphens',
      'Correctly separated unit (5.0), addon (2.0), and kit_only (3.0)',
      'Applied multiplication before addition (5.0 + 3.0 * 2.0 = 11.0, not 16.0)',
      'Valid Python 3 syntax with matching quotes and parentheses',
    ],
  },
  {
    id: 'lab-paper-2',
    mode: 'paper',
    moduleId: 5,
    title: 'Profile Banner with Escaped Quotes',
    prompt:
      'Write a Python program on paper that stores a user’s name, level, and favorite book in snake_case variables, then prints: Hi, I\'m Maya, Level 5, and I love "Fluent Python".',
    requirements: [
      'Use snake_case (NOT camelCase like userName).',
      'Use an f-string to interpolate all three variables.',
      'Properly escape the double quotes around the book title.',
    ],
    starterHint: 'Inside a double-quoted f-string, write \\"{fav_book}\\" to print literal double quotes.',
    suggestedMinutes: 3,
    referenceSolution: `user_name = "Maya"
user_level = 5
fav_book = "Fluent Python"

print(f"Hi, I'm {user_name}, Level {user_level}, and I love \\"{fav_book}\\".")`,
    expectedOutput: 'Hi, I\'m Maya, Level 5, and I love "Fluent Python".',
    rubric: [
      'Used snake_case variable names (avoided camelCase)',
      'Included f prefix before the string literal',
      'Escaped inner double quotes with \\" so there is no SyntaxError',
      'Exact punctuation and spacing matches the target sentence',
    ],
  },
  {
    id: 'lab-paper-3',
    mode: 'paper',
    moduleId: 5,
    title: 'Text Cleaning Pipeline (Straight & Curly Quotes)',
    prompt:
      'Write Python code to lowercase and strip all punctuation from `note_1 = "Great speed, I\'m impressed!"` and `note_2 = "What’s the ETA? It’s fast, right?"`.',
    requirements: [
      'Remove comma, exclamation mark, and straight apostrophe from note_1.',
      'Remove question mark, comma, and curly apostrophe `’` from note_2.',
      'Convert both results to lowercase.',
    ],
    starterHint: 'Chain .lower() and .replace(old, "") calls — remember note_2 has curly ’ not straight \'.',
    suggestedMinutes: 4,
    referenceSolution: `note_1 = "Great speed, I'm impressed!"
clean_1 = note_1.lower().replace(",", "").replace("!", "").replace("'", "")

note_2 = "What’s the ETA? It’s fast, right?"
clean_2 = note_2.replace("?", "").replace("’", "").replace(",", "").lower()

print(clean_1)
print(clean_2)`,
    expectedOutput: 'great speed im impressed\nwhats the eta its fast right',
    rubric: [
      'Stored the return value (remembering strings are immutable)',
      'Handled straight apostrophe \' in note_1',
      'Handled curly apostrophe ’ in note_2',
      'Converted both cleaned strings to lowercase with .lower()',
    ],
  },
  {
    id: 'lab-paper-4',
    mode: 'paper',
    moduleId: 7,
    title: 'Analytics List Summary Script',
    prompt:
      'Given `numbers = [12, 0, -5, 34, -21, 333, -111, 321, 16]`, write Python code using list comprehensions and built-in functions to print: (1) total sum, (2) count of positives and negatives, (3) numbers > 100, (4) max positive & min negative, and (5) numbers with abs(n) > 50.',
    requirements: [
      'Exclude 0 from both positive (> 0) and negative (< 0) counts.',
      'Use sum(), len(), max(), min(), and abs().',
      'Write clean list comprehensions [n for n in numbers if ...].',
    ],
    starterHint: 'big_nums = [n for n in numbers if abs(n) > 50] catches 333, -111, and 321.',
    suggestedMinutes: 6,
    referenceSolution: `numbers = [12, 0, -5, 34, -21, 333, -111, 321, 16]

print("Total sum:", sum(numbers))

positives = [n for n in numbers if n > 0]
negatives = [n for n in numbers if n < 0]
print("Positives:", len(positives), "Negatives:", len(negatives))

print("Over 100:", [n for n in numbers if n > 100])
print("Largest positive:", max(positives))
print("Smallest negative:", min(negatives))
print("Abs > 50:", [n for n in numbers if abs(n) > 50])`,
    expectedOutput:
      'Total sum: 579\nPositives: 5 Negatives: 3\nOver 100: [333, 321]\nLargest positive: 333\nSmallest negative: -111\nAbs > 50: [333, -111, 321]',
    rubric: [
      'Used strict n > 0 and n < 0 so 0 is not counted in either group',
      'Correctly used sum(), max(), and min() on the right lists',
      'Used abs(n) > 50 so -111 is included alongside 333 and 321',
      'Valid list comprehension syntax [expr for var in iterable if cond]',
    ],
  },
  {
    id: 'lab-paper-5',
    mode: 'paper',
    moduleId: 7,
    title: 'Fintech Transaction Decision Tree',
    prompt:
      'Write the full nested if/elif/else/pass block for `txn = {"amount": 3_000, "country": "kh"}` starting with `decision = "pass"`. Rules: if country is "kh": >10_000 -> "need_manager_approval", >5_000 -> "need_id_verification", >1000 -> "OK", else pass. Non-"kh" countries -> "block_txn".',
    requirements: [
      'Check thresholds from highest (> 10_000) down to lowest (> 1000).',
      'Include `else: pass` inside the "kh" branch so amounts <= 1000 keep "pass".',
      'Include outer `else:` setting `decision = "block_txn"`.',
    ],
    starterHint: 'Indent the inner if/elif/else 4 spaces inside `if txn["country"] == "kh":`.',
    suggestedMinutes: 5,
    referenceSolution: `txn = {'amount': 3_000, 'country': 'kh'}
decision = 'pass'

if txn['country'] == 'kh':
    amount = txn['amount']
    if amount > 10_000:
        decision = 'need_manager_approval'
    elif amount > 5_000:
        decision = 'need_id_verification'
    elif amount > 1000:
        decision = 'OK'
    else:
        pass
else:
    decision = 'block_txn'

print(f"Decision: {decision}")`,
    expectedOutput: 'Decision: OK',
    rubric: [
      'Checked outer country == "kh" and matched outer else: decision = "block_txn"',
      'Ordered inner checks strictly descending (> 10_000, > 5_000, > 1000)',
      'Included inner else: pass with proper 4-space indentation',
      'Included colons (:) on every if, elif, and else header',
    ],
  },
  {
    id: 'lab-paper-6',
    mode: 'paper',
    moduleId: 8,
    title: 'Invoice Discount Function with enumerate()',
    prompt:
      'Write a Python function `summarize_order(prices, rate=0.10)` that loops over `prices` using `enumerate(prices, start=1)`, prints each numbered item with its discounted price to 2 decimals, and RETURNS the total discounted sum rounded to 2 decimals.',
    requirements: [
      'Define `def summarize_order(prices, rate=0.10):` with required param before default.',
      'Use `enumerate(prices, start=1)` to number items from 1.',
      'Use `return round(total, 2)` — do NOT forget `return`!',
    ],
    starterHint: 'Accumulate `total += discounted` inside the loop, then `return round(total, 2)` after the loop.',
    suggestedMinutes: 5,
    referenceSolution: `def summarize_order(prices, rate=0.10):
    total = 0.0
    for idx, p in enumerate(prices, start=1):
        net = round(p * (1 - rate), 2)
        print(f"#{idx}: \${net:.2f}")
        total += net
    return round(total, 2)

final = summarize_order([20, 50, 30])
print("Total:", final)`,
    expectedOutput: '#1: $18.00\n#2: $45.00\n#3: $27.00\nTotal: 90.0',
    rubric: [
      'Placed required `prices` before default `rate=0.10`',
      'Used `enumerate(prices, start=1)` cleanly',
      'Accumulated total inside the loop and returned `round(total, 2)` outside the loop',
      'Proper 4-space indentation for both function and loop blocks',
    ],
  },
];

export const ALL_DRILLS: CodeLabDrill[] = [
  ...PREDICT_DRILLS,
  ...BUG_HUNT_DRILLS,
  ...FILL_ORDER_DRILLS,
  ...PAPER_PRACTICE_DRILLS,
];
