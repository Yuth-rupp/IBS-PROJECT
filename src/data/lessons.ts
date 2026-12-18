import { Lesson } from '../types';

export const LESSONS: Lesson[] = [
  // =========================================================================
  // MODULE 1: Python Syntax, Comments & Output
  // =========================================================================
  {
    moduleId: 1,
    overview:
      'Python reads almost like plain English, using indentation instead of curly braces to group code blocks. Start by mastering indentation, # comments, core literals, quote nesting, and UTF-8 multiline strings.',
    tryItLiveTitle: 'Try It Live · Indentation & Multiline Strings',
    tryItLivePrompt: 'Change `price` to 30 or uncomment the discount line, then tap Run Code to see real Python 3 output.',
    tryItLiveCode: `price = 18\nif price < 25:\n    # print("Discount unlocked!")\n    print("Standard shipping for", price)\n\nlabel = "O'Reilly Python"\nprint(label)`,
    sections: [
      {
        id: 'm1-indentation',
        heading: 'Indentation & Comments',
        summary:
          'Plain-English Intuition: Think of indentation like bullet points under a heading — every indented line belongs to the colon (:) above it. Anything after # on a line is a human note ignored by Python.',
        bullets: [
          'A colon (:) introduces an indented code block (4 spaces is the Python standard).',
          'Single-line comments start with # and can sit on their own line or after a statement.',
          'Commenting out a line like # print(2 + 3) disables it without deleting it.',
        ],
        khmerNote:
          'ការដកឃ្លា (Indentation 4 spaces) ក្រោយសញ្ញា : បង្ហាញថាបន្ទាត់នោះស្ថិតក្នុងប្លុក if។ សញ្ញា # គឺជា Comment ដែល Python មិនដំណើរការទេ។',
        examples: [
          {
            id: 'm1-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `if 2 < 3:\n    # print(2 + 3)\n    print("2 is less than 3")`,
            output: `2 is less than 3`,
            tapToTrace: true,
            traceHint: '2 < 3 is True. Line 2 starts with #, so Python skips it and only runs line 3.',
          },
        ],
        traps: [
          {
            id: 'm1-trap1',
            title: 'Missing Indentation Raises IndentationError',
            body: 'Unlike JavaScript or C, Python does not use { }. Forgetting spaces after an if header causes an immediate IndentationError before the program even starts.',
            code: `if 2 < 3:\nprint("2 is less than 3")  # IndentationError!`,
          },
        ],
      },
      {
        id: 'm1-literals',
        heading: 'Core Literals & Quote Nesting',
        summary:
          'Plain-English Intuition: Literals are raw values typed directly in code — whole numbers, decimals, and text inside quotes. Pick outer double quotes when your text contains an apostrophe.',
        bullets: [
          '123 is an int (whole number); 11.22 is a float (decimal number).',
          "'PyPath' and \"user's cart\" are both valid str literals.",
          'Wrap text containing a single quote (\') inside double quotes ("...") to avoid syntax errors.',
        ],
        examples: [
          {
            id: 'm1-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `item_id = 123           # int\nprice = 11.22           # float\nlabel = "user's cart"   # double quotes safely hold '\nprint(item_id, price, label)`,
            output: `123 11.22 user's cart`,
            caption: 'print() writes clean text without outer quotes, while REPL/Jupyter repr() shows quotes around strings.',
          },
        ],
      },
      {
        id: 'm1-multiline',
        heading: 'Triple-Quoted Multiline & UTF-8 Unicode Strings',
        summary:
          'Plain-English Intuition: Python 3 natively supports global UTF-8 scripts — including English, Khmer, emoji, and symbols — inside triple-quoted blocks that preserve line breaks verbatim.',
        khmerNote:
          'Python 3 គាំទ្រអក្សរខ្មែរ Unicode ដោយផ្ទាល់ក្នុង String៖ """បន្ទាត់ទី១ ...""" រក្សាការចុះបន្ទាត់ (\\n) ដដែល។',
        examples: [
          {
            id: 'm1-ex3',
            inLabel: 'Python 3',
            outLabel: 'repr()',
            code: `receipt = """\nOrder #104\nStatus: Paid\nសូមអរគុណ (Thank you)\n"""\nprint(repr(receipt))`,
            output: `'\\nOrder #104\\nStatus: Paid\\nសូមអរគុណ (Thank you)\\n'`,
            tapToTrace: true,
            traceHint: 'Notice the leading and trailing \\n newline characters right after opening """ and before closing """.',
          },
        ],
        traps: [
          {
            id: 'm1-trap2',
            title: 'Triple Quotes Are Strings, Not True Comments',
            body: 'Developers sometimes write standalone \'\'\'...\'\'\' blocks as notes, but Python still constructs a real string object. Only # creates a true comment.',
          },
        ],
      },
    ],
    quickChecks: [
      {
        id: 'qc-m1-1',
        moduleId: 1,
        prompt: 'What does this snippet print?',
        code: `if 2 < 3:\n    # print(2 + 3)\n    print("2 is less than 3")`,
        options: ['5\n2 is less than 3', '2 is less than 3', '2 + 3', 'Nothing prints'],
        correctIndex: 1,
        explanation:
          'Because # print(2 + 3) starts with #, Python ignores that line completely and only executes print("2 is less than 3").',
      },
      {
        id: 'qc-m1-2',
        moduleId: 1,
        prompt: 'Why does label = "user\'s cart" work without a SyntaxError?',
        options: [
          'Python ignores all single quotes',
          'Double quotes wrap the string, so the inner apostrophe does not close it',
          'Strings cannot contain apostrophes in Python',
          'The variable name automatically escapes quotes',
        ],
        correctIndex: 1,
        explanation:
          'When a string begins with double quotes ("), Python waits for the matching closing double quote and treats inner single quotes (\') as normal text.',
      },
    ],
  },

  // =========================================================================
  // MODULE 2: Variables, Casting & Scope
  // =========================================================================
  {
    moduleId: 2,
    overview:
      'Variables are labels pointing to values in memory and can freely switch types. Learn explicit casting, PEP 8 snake_case naming, multi-assignment unpacking, print() vs +, and global vs. local scope.',
    tryItLiveTitle: 'Try It Live · Dynamic Typing & Scope Shadowing',
    tryItLivePrompt: 'Run the scope experiment below, then try changing `mode` inside `preview_checkout()` and observe global `mode`.',
    tryItLiveCode: `mode = "standard"\n\ndef preview_checkout():\n    mode = "express"\n    print("Inside function:", mode)\n\npreview_checkout()\nprint("Outside function:", mode)\nprint("Casted types:", str(3), int("42"), float(3))`,
    sections: [
      {
        id: 'm2-dynamic',
        heading: 'Dynamic Typing, Casting & type()',
        summary:
          'Plain-English Intuition: A Python variable is like a sticky note attached to an object — you can peel it off an integer and stick it onto a string anytime.',
        bullets: [
          'status = 200 starts as int; re-assigning status = "OK" switches it to str.',
          'Explicit casting: str(3) -> \'3\', int("3") -> 3, float(3) -> 3.0.',
          'type(age) returns <class \'int\'>; type(country) returns <class \'str\'>.',
        ],
        khmerNote:
          'Python ប្រើ Dynamic Typing៖ អថេរអាចប្តូរប្រភេទទិន្នន័យបានដោយស្វ័យប្រវត្តិ។ ប្រើ str(), int(), float() ដើម្បីបំប្លែងប្រភេទ (Casting)។',
        examples: [
          {
            id: 'm2-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `status = 200      # int\nstatus = "OK"     # now str\nprint(status)\n\na = str(3)        # '3'\nb = int(3)        # 3\nc = float(3)      # 3.0\nprint(a, b, c)`,
            output: `OK\n3 3 3.0`,
            tapToTrace: true,
            traceHint: 'print(a, b, c) prints values separated by spaces and omits quotes around strings.',
          },
          {
            id: 'm2-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `age = 29\ncountry = "Cambodia"\nprint(type(age))\nprint(type(country))`,
            output: `<class 'int'>\n<class 'str'>`,
          },
        ],
      },
      {
        id: 'm2-naming',
        heading: 'Case-Sensitivity, Rules & Naming Styles',
        summary:
          'Plain-English Intuition: Python treats uppercase and lowercase letters as completely different symbols, so rate and Rate are two separate variables. Follow PEP 8 snake_case for clean Python.',
        bullets: [
          'Must start with a letter (A-Z, a-z) or underscore (_). Never start with a digit.',
          'Only letters, digits, and underscores allowed (no hyphens - or spaces). Cannot be a reserved keyword.',
          'Camel Case: unitPrice | Pascal Case: UnitPrice | Snake Case (Python standard): unit_price.',
        ],
        examples: [
          {
            id: 'm2-ex3',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `role = "analyst"\nRole = "admin"\na = 4\nA = "tier_a"\nprint(role, Role, a, A)`,
            output: `analyst admin 4 tier_a`,
          },
        ],
        traps: [
          {
            id: 'm2-trap1',
            title: 'Illegal Variable Names: 2nd_price, unit-price, unit price',
            body: 'Starting with a digit (2nd_price) raises SyntaxError: invalid decimal literal. Hyphens (unit-price) are parsed as subtraction, and spaces break syntax.',
            code: `2nd_price = 10   # SyntaxError: invalid decimal literal\nunit-price = 10  # SyntaxError: cannot assign to expression\nunit price = 10  # SyntaxError: invalid syntax`,
          },
        ],
      },
      {
        id: 'm2-multi-output',
        heading: 'Multi-Assignment & Output (+ vs comma)',
        summary:
          'Plain-English Intuition: Comma unpacking assigns multiple variables in one clean line, while print(a, b) safely formats mixed types unlike + which strictly expects matching types.',
        bullets: [
          'Unpacking: x, y, z = "USD", "KHR", "EUR" — counts MUST match or Python raises ValueError.',
          'Chained: x = y = z = 0 assigns the same value to all three.',
          'print(x, y) inserts spaces automatically and handles mixed types like print(5, "items").',
          'x + y joins strings WITHOUT adding spaces, adds numbers (15 + 10 -> 25), and crashes on int + str.',
        ],
        examples: [
          {
            id: 'm2-ex4',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `a = "Python "\nb = "is "\nc = "fast"\nprint(a + b + c)\nprint(5, "items")`,
            output: `Python is fast\n5 items`,
            tapToTrace: true,
            traceHint: 'Trailing spaces inside "Python " and "is " prevent "Pythonisfast".',
          },
        ],
        traps: [
          {
            id: 'm2-trap2',
            title: 'TypeError on 5 + "items"',
            body: 'Using + between an int and a str raises TypeError. Fix it with print(5, "items"), f"{5} items", or str(5) + " items".',
            code: `qty = 5\nlabel = "items"\nprint(qty + label)  # TypeError!\nprint(qty, label)   # OK -> 5 items`,
          },
        ],
      },
      {
        id: 'm2-scope',
        heading: 'Global vs. Local Scope (Shadowing)',
        summary:
          'Plain-English Intuition: Variables created outside a function live in global scope. Assigning the same name inside a function creates a temporary local variable that shadows — without overwriting — the global one.',
        khmerNote:
          'អថេរក្នុង Function ជា Local variable។ វាមិនកែប្រែ Global variable នៅខាងក្រៅទេ លុះត្រាតែប្រើ keyword `global`។',
        examples: [
          {
            id: 'm2-ex5',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `mode = "standard"  # global\n\ndef preview_checkout():\n    mode = "express"  # local shadow\n    print("Inside:", mode)\n\npreview_checkout()\nprint("Outside:", mode)`,
            output: `Inside: express\nOutside: standard`,
            tapToTrace: true,
            traceHint: 'Inside preview_checkout(), local mode is "express". Outside, global mode is still "standard"!',
          },
        ],
      },
    ],
    quickChecks: [
      {
        id: 'qc-m2-1',
        moduleId: 2,
        prompt: 'Which of the following is an ILLEGAL Python variable name?',
        options: ['_unit_price', 'price2', '2nd_price', 'MAX_PRICE'],
        correctIndex: 2,
        explanation:
          'Variable names cannot start with a digit. 2nd_price raises SyntaxError: invalid decimal literal, while _unit_price and price2 are completely valid.',
      },
      {
        id: 'qc-m2-2',
        moduleId: 2,
        prompt: 'What is printed on the SECOND line of output?',
        code: `mode = "standard"\ndef preview():\n    mode = "express"\n    print("Mode:", mode)\n\npreview()\nprint("Mode:", mode)`,
        options: [
          'Mode: express',
          'Mode: standard',
          'NameError: mode is not defined',
          'Mode: expressstandard',
        ],
        correctIndex: 1,
        explanation:
          'Assigning mode = "express" inside preview() creates a local variable. It does not overwrite the global mode = "standard".',
      },
    ],
  },

  // =========================================================================
  // MODULE 3: Built-in Data Types
  // =========================================================================
  {
    moduleId: 3,
    overview:
      'Python organizes all built-in types into 8 clean categories. Learn every category, how constructor functions convert or create values, and why Python enforces strict cross-type equality.',
    tryItLiveTitle: 'Try It Live · Inspect Types & Constructors',
    tryItLivePrompt: 'Run this snippet to inspect built-in types, constructors, and strict cross-type comparisons.',
    tryItLiveCode: `hours = [7, 9, 11, 3]\nprofile = dict(name="Maya", level=3)\nprint("hours:", type(hours))\nprint("range:", range(41))\nprint("profile:", profile)\nprint("20 == '20':", 20 == "20")\nprint("int('20') == 20:", int("20") == 20)`,
    sections: [
      {
        id: 'm3-matrix',
        heading: 'The 8 Built-in Data Type Categories',
        summary:
          'Plain-English Intuition: Just as a kitchen separates liquids, dry goods, and spices into different containers, Python organizes every value into 8 built-in type categories. Tap any category below to inspect it.',
        widget: 'data-types-matrix',
      },
      {
        id: 'm3-examples',
        heading: 'Lists, Ranges, Dicts & Constructors',
        summary:
          'Use type() to inspect any value at runtime. Constructor functions like str(), int(), float(), bool(), list(), and dict() let you explicitly build or convert types.',
        bullets: [
          'hours = [7, 9, 11, 3] -> type(hours) is <class \'list\'>.',
          'range(41) creates a lazy sequence object displayed as range(0, 41) (starts at 0, stops before 41).',
          'bool(5) evaluates to True (any non-zero number is truthy; 0 is falsy).',
          'dict(name="Maya", role="Engineer") creates {\'name\': \'Maya\', \'role\': \'Engineer\'}.',
        ],
        khmerNote:
          'ប្រើ type(x) ដើម្បីពិនិត្យប្រភេទទិន្នន័យ។ range(41) បង្កើតលំដាប់ពី 0 ដល់ 40 (មិនរាប់ 41 ទេ)។',
        examples: [
          {
            id: 'm3-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `hours = [7, 9, 11, 3]\nprint(type(hours))\nprint(range(41))\nprint(bool(5))\nprint(dict(name="Maya", age=28))`,
            output: `<class 'list'>\nrange(0, 41)\nTrue\n{'name': 'Maya', 'age': 28}`,
            tapToTrace: true,
            traceHint: 'Notice range(41) prints as range(0, 41), not a materialized list of numbers.',
          },
        ],
      },
      {
        id: 'm3-casting-equality',
        heading: 'Casting Chains & Strict Cross-Type Equality',
        summary:
          'Plain-English Intuition: Unlike JavaScript’s loose ==, Python NEVER silently converts text digits into integers during == checks. An int and a str with the same digits are strictly NOT equal.',
        examples: [
          {
            id: 'm3-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `raw = str(20)   # '20' (str)\nnum = int(raw)  # 20   (int)\nprint(num == 20)\nprint(20 == "20")\nprint(10 != '10')`,
            output: `True\nFalse\nTrue`,
            tapToTrace: true,
            traceHint: '20 (int) and "20" (str) have different types, so 20 == "20" is False and 10 != \'10\' is True.',
          },
        ],
        traps: [
          {
            id: 'm3-trap1',
            title: '20 == "20" Is Always False in Python',
            body: 'Never assume string input from a user or CSV equals a number. In Python, int == str is ALWAYS False, and 10 != \'10\' is True — cast with int() or float() first!',
          },
        ],
      },
    ],
    quickChecks: [
      {
        id: 'qc-m3-1',
        moduleId: 3,
        prompt: 'What does Python evaluate for: 10 != \'10\'',
        options: ['False', 'True', 'TypeError', 'SyntaxError'],
        correctIndex: 1,
        explanation:
          '10 is an int and \'10\' is a str. Because 10 == \'10\' is False, 10 != \'10\' is True.',
      },
      {
        id: 'qc-m3-2',
        moduleId: 3,
        prompt: 'Which category contains list, tuple, and range?',
        options: ['Mapping Type', 'Set Types', 'Sequence Types', 'Binary Types'],
        correctIndex: 2,
        explanation:
          'list, tuple, and range are Python’s three Sequence Types. dict is Mapping Type, and set/frozenset are Set Types.',
      },
    ],
  },

  // =========================================================================
  // MODULE 4: Numbers, Math, Banker's Rounding & Precedence
  // =========================================================================
  {
    moduleId: 4,
    overview:
      'Master Python 3 arithmetic for pricing calculators and analytics: true division always yields float, floor division truncates down toward -∞, Banker’s rounding rounds .5 ties to even, and precedence settles ambiguous formulas.',
    tryItLiveTitle: 'Try It Live · Pricing Math & Banker’s Rounding',
    tryItLivePrompt: 'Experiment with `/`, `//`, `%`, and `round()` on ties like 2.5, 3.5, and negative numbers like `-7 // 2`.',
    tryItLiveCode: `print("True div 8 / 2 =", 8 / 2)\nprint("Floor div -7 // 2 =", -7 // 2)\nprint("Banker's round:", round(2.5), round(3.5))\nprint("Hundreds round:", round(89251.34, -2))\nprint("Order of ops:", 8 / 2 * (2 + 2))`,
    sections: [
      {
        id: 'm4-ops',
        heading: 'True Division (/), Debug f-Strings & Exponents (**)',
        summary:
          'Plain-English Intuition: Standard division (/) ALWAYS returns a float in Python 3, even when numbers divide evenly (8 / 2 -> 4.0). Use ** for powers and f"{expr=}" to inspect expressions cleanly.',
        bullets: [
          '9 / 4 -> 2.25; 8 / 2 -> 4.0 (always float!).',
          'print(f"{9-2=}") prints 9-2=7 — the trailing = prints both the expression and its value.',
          '2 ** 10 -> 1024 (int); 100 ** (1/2) -> 10.0 (float, because 1/2 is 0.5).',
        ],
        examples: [
          {
            id: 'm4-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print(9 / 4)\nprint(f"{9-2=}")\nprint(2 ** 10)\nprint(100 ** (1/2))`,
            output: `2.25\n9-2=7\n1024\n10.0`,
            tapToTrace: true,
            traceHint: '1/2 evaluates to float 0.5, so 100 ** 0.5 returns float 10.0.',
          },
        ],
      },
      {
        id: 'm4-precedence-memes',
        heading: 'Precedence & Formula Order of Operations',
        summary:
          'Plain-English Intuition: Parentheses () run first, then right-associative **, then *, /, //, % left-to-right, then +, - left-to-right. Watch how / promotes results to float.',
        examples: [
          {
            id: 'm4-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print(2 + 2 - 2 / 2 * 2)\nprint(((2 + 2) - 2) / (2 * 2))\nprint(230 - 220 / 2)\nprint(8 / 2 * (2 + 2))`,
            output: `2.0\n0.5\n120.0\n16.0`,
            tapToTrace: true,
            traceHint: '8 / 2 * (2 + 2) -> 8 / 2 * 4 -> (8 / 2) * 4 -> 4.0 * 4 -> 16.0 (left-to-right!).',
          },
        ],
      },
      {
        id: 'm4-floor-round-mod',
        heading: 'Floor Division (//), Banker’s Rounding & Modulo (%)',
        summary:
          'Plain-English Intuition: Floor division // rounds DOWN toward negative infinity. Modulo % returns the remainder. Python’s round() uses round-half-to-even ("Banker’s rounding") to eliminate upward bias in financial sums.',
        khmerNote: 'Modulo % គឺ សំណល់ (remainder)។ round(2.5) -> 2 និង round(3.5) -> 4 ព្រោះ Python បង្គត់ចំណុច .5 ទៅរកលេខគូជិតបំផុត។',
        bullets: [
          '9.1 // 3 -> 3.0 | 8.9 // 3 -> 2.0 (a float operand yields a float result!).',
          'Negative floor trap: -7 // 2 -> -4 (floors toward -∞, not -3!).',
          'round(3.5) -> 4 | round(2.5) -> 2 | round(9.8765, 2) -> 9.88 | round(89251.34, -2) -> 89300.0.',
        ],
        examples: [
          {
            id: 'm4-ex3',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print(9.1 // 3, 8.9 // 3)\nprint(round(3.5), round(2.5))\nprint(round(9.8765, 2))\nprint(round(89251.34, -2))\nprint(8 % 2, 9 % 2)`,
            output: `3.0 2.0\n4 2\n9.88\n89300.0\n0 1`,
            tapToTrace: true,
            traceHint: 'Both 3.5 and 2.5 are exact .5 ties, so Python rounds to the nearest EVEN integer (4 and 2).',
          },
        ],
        traps: [
          {
            id: 'm4-trap1',
            title: 'Banker’s Rounding (Round-Half-to-Even)',
            body: 'In Python 3, round(3.5) is 4, and round(2.5) is 2 — NOT 3! Exact .5 halves round to the nearest even integer. Also note round(89251.34, -2) returns a float (89300.0).',
          },
        ],
      },
      {
        id: 'm4-big-aug-cast',
        heading: 'Big Numbers, Augmented Assignment & Pricing Cast Traps',
        summary:
          'Scientific notation like 7e5 always creates a float, while underscores like 100_000_000 stay an int. Remember /= converts ints into floats, and dirty currency strings crash int()/float().',
        bullets: [
          '7e5 -> 700000.0 (float) | 100_000_000 -> 100000000 (int).',
          'profit += 10, qty *= 2, balance -= 6, budget /= 5 (100 /= 5 -> 20.0 float!).',
          'int(f"{round(3476261.888)}") -> 3476262 works because round() produces an integer string with no decimal point.',
        ],
        examples: [
          {
            id: 'm4-ex4',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print(7e5, type(7e5))\nprint(type(100_000_000))\nbudget = 100\nbudget /= 5\nprint(budget)\nprint(int(f"{round(3476261.888)}"))`,
            output: `700000.0 <class 'float'>\n<class 'int'>\n20.0\n3476262`,
          },
          {
            id: 'm4-ex5',
            inLabel: 'Pricing Calculator',
            outLabel: 'Output',
            code: `bundle_price = 30 / 3                 # 10.0\nunit_cost = bundle_price / 2          # 5.0\naddon_fee = 2.0\nservice_units = 3.0\nprint(f"{unit_cost + service_units * addon_fee = }")`,
            output: `unit_cost + service_units * addon_fee = 11.0`,
            tapToTrace: true,
            traceHint: 'Multiplication runs before addition: 3.0 * 2.0 = 6.0, then 5.0 + 6.0 = 11.0 (not 16.0!).',
          },
        ],
        traps: [
          {
            id: 'm4-trap2',
            title: 'ValueError: int("$120") and float("192.168.1.0")',
            body: 'int() rejects currency symbols like "$" or commas. float() allows at most ONE decimal point — an IP address with three dots raises ValueError!',
            code: `int("$120")          # ValueError: invalid literal for int()\nfloat("192.168.1.0") # ValueError: could not convert string to float`,
          },
        ],
      },
    ],
    quickChecks: [
      {
        id: 'qc-m4-1',
        moduleId: 4,
        prompt: 'What is the exact value and type of budget after running this code?',
        code: `budget = 100\nbudget /= 5\nprint(budget)`,
        options: ['20 (int)', '20.0 (float)', '500 (int)', '0 (int)'],
        correctIndex: 1,
        explanation:
          'budget /= 5 means budget = budget / 5. Standard division / always returns a float in Python 3, so budget becomes 20.0.',
      },
      {
        id: 'qc-m4-2',
        moduleId: 4,
        prompt: 'What does 8 / 2 * (2 + 2) evaluate to in Python?',
        options: ['1.0', '16', '16.0', '8.0'],
        correctIndex: 2,
        explanation:
          'First (2 + 2) = 4. Then / and * tie in precedence and run left-to-right: 8 / 2 = 4.0, then 4.0 * 4 = 16.0.',
      },
    ],
  },

  // =========================================================================
  // MODULE 5: Strings, Indexing, Slicing, Escaping & Methods
  // =========================================================================
  {
    moduleId: 5,
    overview:
      'Strings are immutable sequences of Unicode characters. Master escape sequences, f-string modifiers (:.2f), positive/negative indexing, slicing, and real-world text cleaning pipelines.',
    tryItLiveTitle: 'Try It Live · Text Cleaning Pipeline',
    tryItLivePrompt: 'Modify the raw record or slice indices and click Run Code to test string immutability and methods live.',
    tryItLiveCode: `raw = "105. FinTech Ledger API      "\nclean = raw.strip(" .0123456789")\nprice = 59.12345\nprint(clean)\nprint("First 7 chars:", clean[:7])\nprint("Reversed:", clean[:7][::-1])\nprint(f"Invoice: \${price:.2f}")`,
    sections: [
      {
        id: 'm5-basics-escape',
        heading: 'Empty Strings, Escapes & f-String Modifiers',
        summary:
          'Plain-English Intuition: Quotes turn anything — even digits like \'598798234792\' — into text. Backslash \\ inserts special characters like tabs and quotes, while f-strings embed live formatted expressions.',
        bullets: [
          'Common escapes: \\\', \\", \\\\, \\n (newline), \\t (tab). Forward slash / never needs escaping.',
          'f-strings evaluate expressions inline: f"Total: {32 * 5} {currency}".',
          'Format modifier :.2f displays fixed-point currency decimals (59.12345 -> 59.12).',
        ],
        khmerNote:
          'f-string អាចប្រើជាមួយអក្សរខ្មែរ Unicode បានធម្មតា ហើយ :.2f បង្ហាញលេខទសភាគ 2 ខ្ទង់ក្រោយក្បៀស។',
        examples: [
          {
            id: 'm5-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `price = 59.12345\nprint(f"The price is {price:.2f} dollars")\nprint(len(""))\n\ngreeting = "សួស្តី"\nprint(f"{greeting}, PyPath!")`,
            output: `The price is 59.12 dollars\n0\nសួស្តី, PyPath!`,
            tapToTrace: true,
            traceHint: ':.2f formats 59.12345 to two decimal places: 59.12.',
          },
          {
            id: 'm5-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `msg = "Alert: User's \\n\\t\\"smart\\" wallet"\nprint(msg)`,
            output: `Alert: User's \n\t"smart" wallet`,
          },
        ],
      },
      {
        id: 'm5-indexing-slicing',
        heading: 'Indexing & Slicing ([start:stop:step])',
        summary:
          'Plain-English Intuition: Every character sits in a numbered slot starting at 0 from the left and -1 from the right. Slicing s[start:stop] includes start and EXCLUDES stop.',
        bullets: [
          'tag = "Hello, API!" -> tag[0]=\'H\', tag[7]=\'A\', tag[-1]=\'!\', tag[-4]=\'A\', tag[7:10]=\'API\'.',
          'b = "Hello, World!" -> b[:5]=\'Hello\' (starts at 0), b[2:]=\'llo, World!\' (to end), b[::-1] reverses.',
          'len("How long is this string") == 23 (spaces count as characters!).',
        ],
        examples: [
          {
            id: 'm5-ex3',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `tag = "Hello, API!"\nprint(tag[7], tag[0], tag[-1], tag[-4])\nprint(tag[7:10])\n\nb = "Hello, World!"\nprint(b[:5])\nprint(b[2:])`,
            output: `A H ! A\nAPI\nHello\nllo, World!`,
            tapToTrace: true,
            traceHint: 'In "Hello, API!", index 7 is A, 8 is P, 9 is I, and 10 is ! (excluded from [7:10]).',
          },
        ],
      },
      {
        id: 'm5-methods',
        heading: 'String Methods & Text Cleaning Pipelines',
        summary:
          'Plain-English Intuition: Strings are immutable — calling .lower() or .strip() NEVER alters the original string in place; it returns a brand-new string that you must store or print.',
        bullets: [
          '.title() ("Py Path Lab"), .upper(), .lower(), .capitalize() ("Py path lab").',
          'Case-insensitive check: currency = \'KHr\'; \'khr\' == currency.lower() -> True.',
          '.strip(\' .0123456789\') trims ANY matching char from BOTH ends: "105. FinTech Core      " -> \'FinTech Core\'.',
          '.lstrip(\'.\') trims left only; .rstrip(\'.\') trims right only; .split(" ") splits into a list of words.',
          'Unicode quote trap: straight apostrophe \' (U+0027) is different from curly apostrophe ’ (U+2019)!',
        ],
        examples: [
          {
            id: 'm5-ex4',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print("105. FinTech Core      ".strip(' .0123456789'))\nprint("Hello, World!".replace("World", "Python"))\n\nreview = "What’s the ETA? It’s fast, right?"\nprint(review.replace("?", "").replace("’", "").replace(",", "").lower())`,
            output: `FinTech Core\nHello, Python!\nwhats the eta its fast right`,
            tapToTrace: true,
            traceHint: 'strip(\' .0123456789\') removes digits, dot, and spaces from both ends, leaving inner spaces intact.',
          },
        ],
        traps: [
          {
            id: 'm5-trap-1',
            title: 'Trap: .endswith(), in, and .split(" ") Edge Cases',
            body: 'Always trace the exact string value! "track_243.mp3".endswith(".flac") is False (it ends with ".mp3"), "api" in "open api v2" is True (case-sensitive match), and "Hello World Python!".split(" ") produces 3 items (not 2!).',
            code: `"track_243.mp3".endswith(".flac")      # False\n"api" in "open api v2"                 # True\n"Hello World Python!".split(" ")       # ['Hello', 'World', 'Python!']`,
          },
          {
            id: 'm5-trap-2',
            title: 'Trap: Ignoring Return Values on Immutable Strings',
            body: 'Writing name.upper() without assigning name = name.upper() leaves name unchanged! Strings cannot be modified in place.',
          },
        ],
      },
    ],
    quickChecks: [
      {
        id: 'qc-m5-1',
        moduleId: 5,
        prompt: 'What does "track_243.mp3".endswith(".flac") return in Python 3?',
        options: ['True', 'False', '".mp3"', 'ValueError'],
        correctIndex: 1,
        explanation:
          '"track_243.mp3" ends with ".mp3", not ".flac", so .endswith(".flac") returns False.',
      },
      {
        id: 'qc-m5-2',
        moduleId: 5,
        prompt: 'What is the output of tag[7:10] when tag = "Hello, API!"?',
        options: ['"API!"', '"API"', '" AP"', '"PI!"'],
        correctIndex: 1,
        explanation:
          'Index 7 is "A", index 8 is "P", index 9 is "I". The stop index 10 ("!") is excluded, yielding "API".',
      },
    ],
  },

  // =========================================================================
  // MODULE 6: Booleans, Float Precision & Logical Operators
  // =========================================================================
  {
    moduleId: 6,
    overview:
      'Booleans power every decision your program makes (True or False). Learn binary floating-point rounding traps, chained range bounds, truthiness vs. equality, and logical operator precedence.',
    tryItLiveTitle: 'Try It Live · Float Precision & Chained Bounds',
    tryItLivePrompt: 'Run this logic check, then test changing `temp` outside 99..105 or testing `bool("0")` vs `bool("")`.',
    tryItLiveCode: `print("0.1 + 0.2 =", 0.1 + 0.2)\nprint("Direct ==:", 0.1 + 0.2 == 0.3)\nprint("Rounded ==:", round(0.1 + 0.2, 2) == 0.3)\n\ntemp, low, high = 104, 99, 105\nprint("Safe range:", low <= temp <= high)\nprint("0 == False:", 0 == False, "| [] == False:", [] == False)`,
    sections: [
      {
        id: 'm6-basics-float',
        heading: 'Comparisons & Floating-Point Precision Trap',
        summary:
          'Plain-English Intuition: Single = stores a value, while == asks "are these equal?". Because computers store decimals in binary, 0.1 + 0.2 equals 0.30000000000000004 instead of exact 0.3.',
        khmerNote: 'Boolean មានតម្លៃតែ 2 ប៉ុណ្ណោះ៖ ពិត (True) ឬ មិនពិត (False)។ ប្រយ័ត្ន 0.1 + 0.2 == 0.3 គឺ False ក្នុង binary float!',
        examples: [
          {
            id: 'm6-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print(0.1 + 0.2)\nprint(0.1 + 0.2 == 0.3)\nprint(round(0.1 + 0.2, 2) == 0.3)`,
            output: `0.30000000000000004\nFalse\nTrue`,
            tapToTrace: true,
            traceHint: '0.1 + 0.2 is 0.30000000000000004, so direct == 0.3 is False until rounded!',
          },
        ],
        traps: [
          {
            id: 'm6-trap1',
            title: '0.1 + 0.2 == 0.3 Is False!',
            body: 'Always use round(a + b, 2) == target (or math.isclose) when comparing computed floats in pricing or financial apps.',
          },
        ],
      },
      {
        id: 'm6-between-bug',
        heading: 'Chained Range Checks ("Between") Trap',
        summary:
          'Plain-English Intuition: Python lets you write math-style bounds like low <= x <= high, meaning low <= x and x <= high. Putting high on the left silently breaks the check!',
        examples: [
          {
            id: 'm6-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `temp = 104\nlow = 99\nhigh = 105\n\nprint(high <= temp <= low)   # BUG! 105 <= 104 is False\nprint(low <= temp <= high)   # CORRECT! 99 <= 104 <= 105`,
            output: `False\nTrue`,
            tapToTrace: true,
            traceHint: 'high is 105 and low is 99, so high <= temp tests 105 <= 104 which is immediately False.',
          },
        ],
        traps: [
          {
            id: 'm6-trap2',
            title: 'Reversed Bounds Bug: high <= temp <= low',
            body: 'Always place the smaller bound on the left and larger bound on the right: low <= temp <= high.',
            wrongNote: 'high <= temp <= low  -> False (105 <= 104 <= 99)',
            rightNote: 'low <= temp <= high  -> True  (99 <= 104 <= 105)',
          },
        ],
      },
      {
        id: 'm6-not-autocast',
        heading: 'not, Truthiness & Autocasting Equality Traps',
        summary:
          'Plain-English Intuition: In Python, bool is a subclass of int so True == 1 and False == 0. Other "falsy" values like [] or None fail == False even though bool([]) is False!',
        bullets: [
          'type(False) -> <class \'bool\'>.',
          'not 4 + 4 != 8 -> 4 + 4 is 8 -> 8 != 8 is False -> not False is True.',
          '0 == False -> True | 1 == True -> True | 1 == False -> False | 0 == True -> False.',
          '[] == False -> False | None == False -> False | bool("0") -> True (non-empty string!).',
        ],
        examples: [
          {
            id: 'm6-ex3',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print(not 4 + 4 != 8)\nprint(0 == False, 1 == False)\nprint([] == False, None == False)`,
            output: `True\nTrue False\nFalse False`,
            tapToTrace: true,
            traceHint: 'Only 0 equals False with ==. Empty list [] and None are falsy, NOT equal to False!',
          },
        ],
      },
      {
        id: 'm6-truth-table',
        heading: 'Interactive Truth Table & Logic Sandbox',
        summary:
          'Toggle inputs below to see how and, or, not, and bitwise & / | behave live.',
        widget: 'truth-table-sandbox',
      },
    ],
    quickChecks: [
      {
        id: 'qc-m6-1',
        moduleId: 6,
        prompt: 'Which expression evaluates to True in Python?',
        options: ['[] == False', 'None == False', '0 == False', '0.1 + 0.2 == 0.3'],
        correctIndex: 2,
        explanation:
          'Because bool subclasses int (False == 0, True == 1), 0 == False is True. [] == False, None == False, and 0.1 + 0.2 == 0.3 are all False.',
      },
      {
        id: 'qc-m6-2',
        moduleId: 6,
        prompt: 'With has_key = True, is_admin = False, is_verified = True, what is has_key and (is_admin or is_verified)?',
        options: ['True', 'False', 'TypeError', '1'],
        correctIndex: 0,
        explanation:
          'Parentheses evaluate first: False or True -> True. Then True and True -> True.',
      },
    ],
  },

  // =========================================================================
  // MODULE 7: Lists, Slice Mutation, Comprehensions & Control Flow
  // =========================================================================
  {
    moduleId: 7,
    overview:
      'Build real data workflows with mutable lists, slice replacement, list comprehensions, Python’s 13-level precedence ladder, and a nested fintech transaction decision engine.',
    tryItLiveTitle: 'Try It Live · Analytics List & Fintech Rules',
    tryItLivePrompt: 'Try changing `txn["amount"]` to 15_000 or `txn["country"]` to `"us"`, then run to verify the decision engine.',
    tryItLiveCode: `numbers = [12, 0, -5, 34, -21, 333, -111, 321, 16]\nprint("Sum:", sum(numbers))\nprint("Abs > 50:", [n for n in numbers if abs(n) > 50])\n\ntxn = {"amount": 3_000, "country": "kh"}\ndecision = "pass"\nif txn["country"] == "kh":\n    if txn["amount"] > 10_000:\n        decision = "need_manager_approval"\n    elif txn["amount"] > 1000:\n        decision = "OK"\n    else:\n        pass\nelse:\n    decision = "block_txn"\nprint("Decision:", decision)`,
    sections: [
      {
        id: 'm7-lists-mutations',
        heading: 'Lists: Indexing, Slice Replacement & Mutations',
        summary:
          'Plain-English Intuition: Unlike strings, lists are mutable containers — you can swap slices, insert items, or remove items in place. Watch out for aliasing (`b = a` shares the exact same list!).',
        bullets: [
          'Slice replacement can change list length! items[3:6] = ["dragonfruit"] replaces 3 items with 1, shrinking length from 7 to 5.',
          'Adding: .insert(2, "grape"), .append(x), .extend(other) (mutates in-place), list1 + list2 (new list).',
          'Removing: .remove(val), .pop(i) or .pop(), del items[0], del items (destroys variable -> NameError!), .clear() (leaves []).',
        ],
        khmerNote:
          'List អាចកែប្រែបាន (Mutable)។ items.clear() ធ្វើឱ្យ List ទទេ [] ប៉ុន្តែ del items លុបអថេរចោលទាំងស្រុង (NameError)។',
        examples: [
          {
            id: 'm7-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `items = ["apple", "banana", "cherry", "orange", "kiwi", "melon", "mango"]\nprint(items[2:5])\nitems[3:6] = ['dragonfruit']\nprint(len(items), items)\nitems.insert(2, "grape")\nprint(items)`,
            output: `['cherry', 'orange', 'kiwi']\n5 ['apple', 'banana', 'cherry', 'dragonfruit', 'mango']\n['apple', 'banana', 'grape', 'cherry', 'dragonfruit', 'mango']`,
            tapToTrace: true,
            traceHint: 'Indices 3, 4, 5 ("orange", "kiwi", "melon") are replaced by 1 element "dragonfruit", shrinking length 7 -> 5.',
          },
        ],
        traps: [
          {
            id: 'm7-trap1',
            title: 'del items vs items.clear() & List Aliasing',
            body: 'items.clear() leaves an empty list []. del items deletes the variable completely so accessing it raises NameError. Also: b = a points to the SAME list; use a.copy() for an independent copy.',
          },
        ],
      },
      {
        id: 'm7-comprehensions',
        heading: 'List Comprehensions & Analytics Filtering',
        summary:
          'Plain-English Intuition: A list comprehension builds a brand-new list in one readable sentence: [transform for item in data if condition].',
        bullets: [
          '[f*2 for f in fruits if len(f) > 4] doubles each long word, skipping 4-letter words like "kiwi".',
          'Analytics stats on [12, 0, -5, 34, -21, 333, -111, 321, 16]: sum = 579, 5 positives (>0), 3 negatives (<0), 0 is NEITHER! abs(n) > 50 -> [333, -111, 321].',
        ],
        examples: [
          {
            id: 'm7-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `fruits = ["apple", "banana", "cherry", "kiwi", "mango"]\nprint([f*2 for f in fruits if len(f) > 4])\nprint([x.upper() for x in fruits if 'n' in x])\n\nnumbers = [12, 0, -5, 34, -21, 333, -111, 321, 16]\nprint(sum(numbers))\nprint([n for n in numbers if abs(n) > 50])`,
            output: `['appleapple', 'bananabanana', 'cherrycherry', 'mangomango']\n['BANANA', 'MANGO']\n579\n[333, -111, 321]`,
            tapToTrace: true,
            traceHint: 'abs(-111) is 111 (> 50), so -111 IS included!',
          },
        ],
      },
      {
        id: 'm7-expr-stmt',
        heading: 'Expressions vs. Statements',
        summary:
          'An expression computes a single value (can be printed or assigned). A statement performs an action or controls flow (cannot sit on the right side of =).',
        widget: 'expressions-vs-statements',
      },
      {
        id: 'm7-precedence',
        heading: 'Operator Precedence Ladder (Levels 1 to 13)',
        summary:
          'Tap any level below to inspect its operators and examples — from Level 1 () highest down to Level 13 assignment operators.',
        widget: 'precedence-ladder',
      },
      {
        id: 'm7-control-flow',
        heading: 'Conditionals, Ternary, pass & Fintech Transaction Engine',
        summary:
          'Only the FIRST matching branch in an if / elif / else chain runs. Use pass as a legal no-op placeholder whenever an indented block must stay empty.',
        bullets: [
          'Short-hand if: if a > b: print("a is greater").',
          'Ternary expression: label = "VIP" if spend >= 1000 else "Standard".',
          'pass does nothing and prevents an IndentationError in empty branches.',
        ],
        widget: 'transaction-flowchart',
      },
    ],
    quickChecks: [
      {
        id: 'qc-m7-1',
        moduleId: 7,
        prompt: 'In numbers = [12, 0, -5, 34, -21, 333, -111, 321, 16], how many items satisfy n > 0 and n < 0?',
        options: [
          '6 positives, 3 negatives',
          '5 positives, 4 negatives',
          '5 positives, 3 negatives (0 is neither)',
          '4 positives, 3 negatives',
        ],
        correctIndex: 2,
        explanation:
          '0 is neither > 0 nor < 0! Positives are [12, 34, 333, 321, 16] (5) and negatives are [-5, -21, -111] (3).',
      },
      {
        id: 'qc-m7-2',
        moduleId: 7,
        prompt: 'In the Fintech Transaction Engine, if txn = {"amount": 800, "country": "kh"} and decision starts as "pass", what is printed?',
        options: ['OK', 'block_txn', 'pass', 'None'],
        correctIndex: 2,
        explanation:
          'country == "kh" is True, and 800 is not > 10_000, > 5_000, or > 1000. It enters the inner else: pass, leaving decision as "pass".',
      },
    ],
  },

  // =========================================================================
  // MODULE 8: Loops & Functions
  // =========================================================================
  {
    moduleId: 8,
    overview:
      'Automate repetitive work with for and while loops, track indices cleanly with range() and enumerate(), and package reusable logic into clean def functions — without falling for the return vs. print() trap.',
    tryItLiveTitle: 'Try It Live · Loops, enumerate() & Functions',
    tryItLivePrompt: 'Edit the discount rate or prices list below and tap Run Code to execute your own Python function live!',
    tryItLiveCode: `def apply_discount(prices, rate=0.10):\n    discounted = []\n    for idx, price in enumerate(prices, start=1):\n        final_p = round(price * (1 - rate), 2)\n        print(f"Item #{idx}: \${price} -> \${final_p}")\n        discounted.append(final_p)\n    return discounted\n\nresult = apply_discount([20, 50, 100], rate=0.20)\nprint("Returned list:", result)`,
    sections: [
      {
        id: 'm8-for-range',
        heading: 'for Loops & range(start, stop, step)',
        summary:
          'Plain-English Intuition: A for loop visits every item in a sequence one by one. Pair it with range(start, stop, step) when you want to count — remembering stop is ALWAYS excluded!',
        bullets: [
          'range(5) generates 0, 1, 2, 3, 4 (5 numbers starting at 0, stopping BEFORE 5).',
          'range(2, 10, 2) steps by 2 -> 2, 4, 6, 8.',
          'range(5, 0, -1) counts backward -> 5, 4, 3, 2, 1.',
          'break exits a loop immediately; continue skips the rest of the current turn and moves to the next item.',
        ],
        khmerNote:
          'range(start, stop, step) មិនរាប់បញ្ចូលតម្លៃ stop ទេ។ ឧទាហរណ៍ range(1, 5) បង្កើត 1, 2, 3, 4។ break ឈប់ Loop ភ្លាមៗ ហើយ continue រំលងទៅជុំបន្ទាប់។',
        examples: [
          {
            id: 'm8-ex1',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `print(list(range(1, 10, 3)))\n\ntotal = 0\nfor n in range(1, 6):\n    if n == 3:\n        continue\n    total += n\nprint("Total without 3:", total)`,
            output: `[1, 4, 7]\nTotal without 3: 12`,
            tapToTrace: true,
            traceHint: '1 + 2 + (skip 3) + 4 + 5 = 12. Notice range(1, 6) stops before 6!',
          },
        ],
        traps: [
          {
            id: 'm8-trap1',
            title: 'Off-by-One Trap: range(1, 5) Stops at 4',
            body: 'Just like string and list slicing, range(1, 5) excludes 5. To include 5, write range(1, 6)!',
          },
        ],
      },
      {
        id: 'm8-enumerate-while',
        heading: 'enumerate() & while Loops',
        summary:
          'Plain-English Intuition: Use enumerate(items) whenever you need BOTH the position index and the item value. Use a while loop when you repeat until a condition turns False — and always update the loop variable so it terminates!',
        bullets: [
          'enumerate(scores, start=1) yields (1, scores[0]), (2, scores[1]), ... — cleaner and safer than manual index counters.',
          'while retries > 0: keeps running as long as retries > 0 is True.',
          'Forgetting to decrement or break inside a while loop causes an infinite loop!',
        ],
        khmerNote:
          'ប្រើ enumerate() ដើម្បីទទួលបានទាំងលេខរៀង (index) និងតម្លៃ (value) ក្នុងពេលតែមួយ។ ក្នុង while loop ត្រូវតែកែប្រែលក្ខខណ្ឌកុំឱ្យជាប់ Infinite Loop!',
        examples: [
          {
            id: 'm8-ex2',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `tasks = ["parse", "clean", "save"]\nfor step, name in enumerate(tasks, start=1):\n    print(f"{step}. {name}")\n\ncountdown = 3\nwhile countdown > 0:\n    print("T-minus", countdown)\n    countdown -= 1`,
            output: `1. parse\n2. clean\n3. save\nT-minus 3\nT-minus 2\nT-minus 1`,
            tapToTrace: true,
            traceHint: 'countdown decreases 3 -> 2 -> 1 -> 0, at which point countdown > 0 is False and the loop ends.',
          },
        ],
      },
      {
        id: 'm8-def-params',
        heading: 'Defining Functions (def), Parameters & Defaults',
        summary:
          'Plain-English Intuition: A function is a named recipe you write once and call anywhere. Parameters are the recipe’s inputs, and default values let callers omit optional settings.',
        bullets: [
          'Syntax: def function_name(param1, param2=default_val): followed by an indented body.',
          'Positional arguments match by order; keyword arguments match by name (calc(price=50, tax=0.2)).',
          'Required parameters MUST come BEFORE parameters with default values.',
        ],
        examples: [
          {
            id: 'm8-ex3',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `def calc_total(price, tax=0.10):\n    return round(price * (1 + tax), 2)\n\nprint(calc_total(100))\nprint(calc_total(100, tax=0.25))`,
            output: `110.0\n125.0`,
            tapToTrace: true,
            traceHint: 'The first call uses default tax=0.10; the second overrides tax=0.25 using a keyword argument.',
          },
        ],
        traps: [
          {
            id: 'm8-trap2',
            title: 'SyntaxError: Default Parameter Before Required Parameter',
            body: 'Writing def greet(prefix="Hi", name): raises SyntaxError! Always put required parameters first: def greet(name, prefix="Hi").',
          },
        ],
      },
      {
        id: 'm8-return-vs-print',
        heading: 'The #1 Beginner Trap: return vs. print()',
        summary:
          'Plain-English Intuition: print() only displays text on the screen for humans — it gives NOTHING back to your code. return hands a real value back to the caller and immediately exits the function.',
        bullets: [
          'A function without a return statement automatically returns None!',
          'Any code placed AFTER a return inside the same branch is unreachable and never runs.',
          'Rule of thumb: return data from calculation functions; print() at the edge of your program.',
        ],
        khmerNote:
          'print() គ្រាន់តែបង្ហាញលើអេក្រង់ប៉ុណ្ណោះ (មិនបញ្ជូនតម្លៃត្រឡប់ទេ -> None)។ return បញ្ជូនតម្លៃត្រឡប់ទៅឱ្យអថេរ និងបញ្ចប់ Function ភ្លាមៗ។',
        examples: [
          {
            id: 'm8-ex4',
            inLabel: 'Python 3',
            outLabel: 'Output',
            code: `def add_return(a, b):\n    return a + b\n\ndef add_print(a, b):\n    print(a + b)\n\nx = add_return(3, 4)\ny = add_print(3, 4)\nprint("x:", x, "| y:", y)`,
            output: `7\nx: 7 | y: None`,
            tapToTrace: true,
            traceHint: 'add_print(3, 4) prints 7 as a side effect, then returns None into y!',
          },
        ],
        traps: [
          {
            id: 'm8-trap3',
            title: 'TypeError: Trying to Do Math with a print()-Only Function',
            body: 'If you write double = add_print(3, 4) * 2, Python crashes with TypeError: unsupported operand type(s) for *: \'NoneType\' and \'int\'. Always use return!',
          },
        ],
      },
    ],
    quickChecks: [
      {
        id: 'qc-m8-1',
        moduleId: 8,
        prompt: 'What does `list(range(2, 10, 3))` produce in Python 3?',
        options: ['[2, 5, 8, 10]', '[2, 5, 8]', '[2, 4, 6, 8]', '[3, 6, 9]'],
        correctIndex: 1,
        explanation:
          'Starting at 2 and stepping by 3 gives 2, 5, 8. The next number (11) is >= stop (10), so it stops at [2, 5, 8].',
      },
      {
        id: 'qc-m8-2',
        moduleId: 8,
        prompt: 'What is printed by this function snippet?',
        code: `def shout(word):\n    print(word.upper())\n\nres = shout("py")\nprint(res)`,
        options: ['PY\nPY', 'PY\nNone', 'None\nPY', 'TypeError'],
        correctIndex: 1,
        explanation:
          'shout("py") prints "PY" to stdout, but because it has no return statement, it returns None — so res is None.',
      },
    ],
  },
];

export const LESSON_MAP = Object.fromEntries(LESSONS.map((l) => [l.moduleId, l])) as Record<
  Lesson['moduleId'],
  Lesson
>;
