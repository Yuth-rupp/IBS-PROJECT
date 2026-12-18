import { PythonScriptFile } from '../types';
import {
  idbClearStore,
  idbDelete,
  idbGetAll,
  idbPut,
  idbReplaceStore,
} from './indexedDbStore';

const LEGACY_SCRIPTS_KEY = 'pypath_ide_scripts_v1';
const SEEDED_SCRIPTS_KEY = 'pypath_seeded_scripts_v1';
const FRESH_EMPTY_SCRIPTS_KEY = 'pypath_fresh_empty_scripts_v1';
const ACTIVE_SCRIPT_KEY = 'pypath_active_script_id_v1';

export interface ScriptTemplate {
  id: string;
  title: string;
  filename: string;
  tag: string;
  summary: string;
  code: string;
}

export const STARTER_TEMPLATES: ScriptTemplate[] = [
  {
    id: 'hello-khmer',
    title: 'Hello & Khmer Unicode',
    filename: 'hello_khmer.py',
    tag: 'Basics',
    summary: 'UTF-8 Khmer strings, f-strings, and clean output formatting.',
    code: `# 1. Hello & Khmer Unicode in Python 3.14
learner = "Sokha"
greeting_kh = "សួស្តី PyPath!"
course = "Python Fundamentals"

print(f"{greeting_kh} Welcome, {learner}.")
print(f"Course: {course} | Characters in greeting: {len(greeting_kh)}")

# String slicing & case methods
tag = "  pypath-2026  ".strip().upper()
print(f"Badge: [{tag}] | Reversed: {tag[::-1]}")
`,
  },
  {
    id: 'budget-tax',
    title: 'Budget & Tax :.2f Calculator',
    filename: 'budget_calculator.py',
    tag: 'Numbers',
    summary: 'Exact currency rounding, VAT tax, and Banker’s rounding.',
    code: `# 2. Budget & Tax :.2f Calculator
items = [
    ("Coffee Latte", 3.50, 2),
    ("Notebook", 4.25, 3),
    ("USB-C Cable", 8.99, 1),
]
vat_rate = 0.10

subtotal = sum(price * qty for _, price, qty in items)
tax = subtotal * vat_rate
total = subtotal + tax

print("=== Receipt Summary ===")
for name, price, qty in items:
    print(f"- {name:<14} x{qty} = \${price * qty:>6.2f}")

print("-" * 28)
print(f"Subtotal : \${subtotal:>7.2f}")
print(f"VAT 10%  : \${tax:>7.2f}")
print(f"Total    : \${total:>7.2f}")
print(f"round(2.5) -> {round(2.5)} (Banker's rounding to even!)")
`,
  },
  {
    id: 'fintech-rules',
    title: 'Fintech if/elif/else/pass Rules',
    filename: 'fintech_rules.py',
    tag: 'Control Flow',
    summary: 'Nested transaction risk classifier using if/elif/else/pass.',
    code: `# 3. Fintech Transaction Risk Engine
def evaluate_txn(amount: float, country: str, verified: bool) -> str:
    if amount <= 0:
        return "REJECTED: invalid amount"
    elif amount >= 5000 and not verified:
        return "FLAGGED: high value & unverified"
    elif country != "KH" and amount >= 1000:
        if verified:
            pass  # Verified international transfers continue to standard check
        else:
            return "REVIEW: international unverified"
    return "APPROVED"

txns = [
    (250.0, "KH", True),
    (6200.0, "KH", False),
    (1500.0, "SG", True),
    (1500.0, "SG", False),
    (-10.0, "KH", True),
]

for amt, ctry, ver in txns:
    status = evaluate_txn(amt, ctry, ver)
    print(f"\${amt:>7.2f} | {ctry} | verified={str(ver):<5} => {status}")
`,
  },
  {
    id: 'list-analytics',
    title: 'List Analytics & Comprehensions',
    filename: 'list_analytics.py',
    tag: 'Lists',
    summary: 'Slicing, list comprehensions, sorting, and frequency stats.',
    code: `# 4. List Analytics & Comprehensions
scores = [72, 95, 88, 61, 91, 84, 79, 98, 67, 88]

top_three = sorted(scores, reverse=True)[:3]
passing = [s for s in scores if s >= 75]
curved = [min(100, s + 5) for s in scores]
avg = sum(scores) / len(scores)

print(f"All scores ({len(scores)}): {scores}")
print(f"Average: {avg:.2f} | Top 3: {top_three}")
print(f"Passing (>=75): {passing} ({len(passing)}/{len(scores)})")
print(f"Curved (+5 cap 100): {curved}")

# Slice replacement demo
copy_scores = scores.copy()
copy_scores[1:3] = [100]
print(f"After copy_scores[1:3] = [100]: len={len(copy_scores)}, list={copy_scores}")
`,
  },
  {
    id: 'loops-functions',
    title: 'Loops & Functions Toolkit',
    filename: 'loops_functions.py',
    tag: 'Functions',
    summary: 'enumerate(), zip(), reusable functions, and default params.',
    code: `# 5. Loops & Functions Toolkit
def compute_grade(score: float, pass_mark: float = 60.0) -> str:
    if score >= 90:
        return "A"
    elif score >= 80:
        return "B"
    elif score >= 70:
        return "C"
    elif score >= pass_mark:
        return "D"
    return "F"

students = ["Dara", "Nita", "Vibol", "Sreyleak"]
midterm = [92, 78, 64, 85]

for idx, (name, sc) in enumerate(zip(students, midterm), start=1):
    grade = compute_grade(sc)
    print(f"{idx}. {name:<10} | Score: {sc:>3} | Grade: {grade}")

# While-loop countdown
n = 3
steps = []
while n > 0:
    steps.append(str(n))
    n -= 1
print("Launch:", " -> ".join(steps), "-> Go!")
`,
  },
  {
    id: 'matplotlib-pandas',
    title: 'Matplotlib + Pandas Chart Demo',
    filename: 'sales_chart_demo.py',
    tag: 'Data Science',
    summary: 'Reads sample_sales.csv, builds a DataFrame & live Matplotlib plot.',
    code: `# 6. Matplotlib + Pandas Chart Demo (uses bundled sample_sales.csv)
import pandas as pd
import matplotlib.pyplot as plt

df = pd.read_csv("sample_sales.csv")
df["revenue"] = df["units_sold"] * df["unit_price"]

summary = df.groupby("region", as_index=False).agg(
    orders=("orders", "sum"),
    revenue=("revenue", "sum"),
)

fig, ax = plt.subplots(figsize=(6.4, 3.8))
colors = ["#007AFF", "#34C759", "#FF9500", "#5856D6"]
bars = ax.bar(summary["region"], summary["revenue"], color=colors[:len(summary)], width=0.58)
ax.set_title("Regional Revenue from sample_sales.csv", fontsize=12, fontweight="bold", pad=10)
ax.set_ylabel("Revenue (USD)")
ax.grid(axis="y", linestyle="--", alpha=0.35)
for bar in bars:
    val = bar.get_height()
    ax.text(bar.get_x() + bar.get_width() / 2, val + 120, f"\${val:,.0f}", ha="center", fontsize=8.5)
plt.tight_layout()
plt.show()

summary
`,
  },
];

function createDefaultScripts(): PythonScriptFile[] {
  const now = Date.now();
  return [
    {
      id: 'script-main',
      name: 'main.py',
      code: STARTER_TEMPLATES[0].code,
      updatedAt: now,
      templateId: STARTER_TEMPLATES[0].id,
      lastRunOutput: null,
    },
    {
      id: 'script-analytics',
      name: 'sales_chart_demo.py',
      code: STARTER_TEMPLATES[5].code,
      updatedAt: now - 1000,
      templateId: STARTER_TEMPLATES[5].id,
      lastRunOutput: null,
    },
  ];
}

// One-time seeding + Hydration Lock state
let cachedScripts: PythonScriptFile[] = [];
let scriptsHydrated = false;
let hydrationPromise: Promise<PythonScriptFile[]> | null = null;
const scriptListeners = new Set<
  (scripts: PythonScriptFile[], isHydrated: boolean) => void
>();

function writeSeededFlag(): void {
  try {
    localStorage.setItem(SEEDED_SCRIPTS_KEY, 'true');
  } catch {
    // ignore private-mode quota issues
  }
}

function readFreshEmptyDone(): boolean {
  try {
    return localStorage.getItem(FRESH_EMPTY_SCRIPTS_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeFreshEmptyDone(): void {
  try {
    localStorage.setItem(FRESH_EMPTY_SCRIPTS_KEY, 'true');
  } catch {
    // ignore
  }
}

export function getActiveScriptId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SCRIPT_KEY);
  } catch {
    return null;
  }
}

export function setActiveScriptId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_SCRIPT_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_SCRIPT_KEY);
    }
  } catch {
    // ignore
  }
}

function notifyScriptListeners() {
  scriptListeners.forEach((cb) => {
    try {
      cb(cachedScripts, scriptsHydrated);
    } catch {
      // ignore
    }
  });
}

function loadLegacyScripts(): PythonScriptFile[] {
  try {
    const raw = localStorage.getItem(LEGACY_SCRIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PythonScriptFile =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.code === 'string'
    );
  } catch {
    return [];
  }
}

export function isScriptsHydrated(): boolean {
  return scriptsHydrated;
}

export function loadScripts(): PythonScriptFile[] {
  if (!hydrationPromise && !scriptsHydrated) {
    void hydrateScriptsFromIndexedDb();
  }
  return cachedScripts;
}

/**
 * Hydrates user scripts strictly once from IndexedDB.
 * - Fresh Start: Starts 100% empty until the user uploads, imports, or creates a script.
 * - Sample starter scripts are strictly opt-in via Settings -> Load Optional Sample Files.
 */
export async function hydrateScriptsFromIndexedDb(): Promise<PythonScriptFile[]> {
  if (scriptsHydrated) return cachedScripts;
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    const fromIdb = await idbGetAll<PythonScriptFile>('scripts');
    const legacy = loadLegacyScripts();
    const defaultStarterIds = new Set(['script-main', 'script-analytics']);
    const needsFreshCleanup = !readFreshEmptyDone();

    const byId = new Map<string, PythonScriptFile>();
    if (fromIdb && fromIdb.length > 0) {
      for (const s of fromIdb) {
        if (s && typeof s.id === 'string' && typeof s.name === 'string') {
          // One-time cleanup of previously auto-seeded starter scripts; never touches user uploads
          if (needsFreshCleanup && defaultStarterIds.has(s.id)) {
            await idbDelete('scripts', s.id);
            continue;
          }
          byId.set(s.id, s);
        }
      }
    }

    // Merge any scripts added during this session before hydration resolved
    for (const mem of cachedScripts) {
      if (!byId.has(mem.id)) {
        byId.set(mem.id, mem);
      }
    }

    if (legacy.length > 0) {
      for (const item of legacy) {
        if (needsFreshCleanup && defaultStarterIds.has(item.id)) continue;
        if (!byId.has(item.id)) {
          byId.set(item.id, item);
          await idbPut('scripts', item);
        }
      }
      try {
        localStorage.removeItem(LEGACY_SCRIPTS_KEY);
      } catch {
        // ignore
      }
    }

    writeSeededFlag();
    writeFreshEmptyDone();

    cachedScripts = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    const active = getActiveScriptId();
    if (active && !cachedScripts.some((s) => s.id === active)) {
      setActiveScriptId(cachedScripts[0]?.id ?? null);
    }
    scriptsHydrated = true;
    notifyScriptListeners();
    return cachedScripts;
  })();

  return hydrationPromise;
}

export function subscribeScripts(
  listener: (scripts: PythonScriptFile[], isHydrated: boolean) => void
): () => void {
  scriptListeners.add(listener);
  listener(loadScripts(), scriptsHydrated);
  return () => {
    scriptListeners.delete(listener);
  };
}

/**
 * Immediate, non-debounced write to IndexedDB.
 * Guarded by Hydration Lock so initial React mount can NEVER overwrite saved user data.
 */
export async function saveScriptsImmediate(scripts: PythonScriptFile[]): Promise<void> {
  if (!scriptsHydrated) return;
  cachedScripts = scripts;
  writeSeededFlag();
  notifyScriptListeners();
  await idbReplaceStore('scripts', scripts);
}

export function saveScripts(scripts: PythonScriptFile[]): void {
  if (!scriptsHydrated) return;
  void saveScriptsImmediate(scripts);
}

export async function saveSingleScriptImmediate(script: PythonScriptFile): Promise<void> {
  if (!scriptsHydrated) return;
  const exists = cachedScripts.some((s) => s.id === script.id);
  cachedScripts = exists
    ? cachedScripts.map((s) => (s.id === script.id ? script : s))
    : [script, ...cachedScripts];
  writeSeededFlag();
  notifyScriptListeners();
  await idbPut('scripts', script);
}

export async function deleteScriptById(id: string): Promise<PythonScriptFile[]> {
  if (!scriptsHydrated) {
    await hydrateScriptsFromIndexedDb();
  }
  const remaining = cachedScripts.filter((s) => s.id !== id);
  cachedScripts = remaining;
  writeSeededFlag();
  if (getActiveScriptId() === id) {
    setActiveScriptId(remaining[0]?.id ?? null);
  }
  notifyScriptListeners();
  await idbDelete('scripts', id);
  return remaining;
}

export async function clearAllScripts(): Promise<void> {
  await hydrateScriptsFromIndexedDb();
  cachedScripts = [];
  setActiveScriptId(null);
  writeSeededFlag();
  writeFreshEmptyDone();
  notifyScriptListeners();
  await idbClearStore('scripts');
}

export function upsertImportedScript(filename: string, code: string): PythonScriptFile {
  const safeName = sanitizeScriptFilename(filename);
  const current = cachedScripts;
  const existing = current.find(
    (s) => s.name.toLowerCase() === safeName.toLowerCase()
  );

  let saved: PythonScriptFile;
  let next: PythonScriptFile[];
  if (existing) {
    saved = {
      ...existing,
      name: safeName,
      code,
      updatedAt: Date.now(),
      lastRunOutput: null,
    };
    next = [saved, ...current.filter((s) => s.id !== existing.id)];
  } else {
    saved = {
      id: `script-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: safeName,
      code,
      updatedAt: Date.now(),
      lastRunOutput: null,
    };
    next = [saved, ...current];
  }

  cachedScripts = next;
  writeSeededFlag();
  setActiveScriptId(saved.id);
  notifyScriptListeners();
  void idbPut('scripts', saved);
  return saved;
}

/**
 * Manual opt-in recovery inside Settings -> restores missing default starter scripts
 * without deleting or overwriting any user-authored scripts.
 */
export async function restoreSampleScripts(): Promise<PythonScriptFile[]> {
  await hydrateScriptsFromIndexedDb();
  const defaults = createDefaultScripts();
  const existingIds = new Set(cachedScripts.map((s) => s.id));
  const missing = defaults.filter((d) => !existingIds.has(d.id));

  if (missing.length > 0) {
    cachedScripts = [...missing, ...cachedScripts];
    for (const item of missing) {
      await idbPut('scripts', item);
    }
    if (!getActiveScriptId() && cachedScripts[0]) {
      setActiveScriptId(cachedScripts[0].id);
    }
  }
  writeSeededFlag();
  notifyScriptListeners();
  return cachedScripts;
}

export function sanitizeScriptFilename(raw: string): string {
  const trimmed = raw.trim().replace(/[\\/:*?"<>|]+/g, '_');
  if (!trimmed) return 'untitled.py';
  return trimmed.endsWith('.py') ? trimmed : `${trimmed}.py`;
}

export function createScriptFromTemplate(
  template: ScriptTemplate,
  existing: PythonScriptFile[]
): PythonScriptFile {
  const baseName = template.filename.replace(/\.py$/i, '');
  let candidate = `${baseName}.py`;
  let suffix = 2;
  const taken = new Set(existing.map((s) => s.name.toLowerCase()));
  while (taken.has(candidate.toLowerCase())) {
    candidate = `${baseName}_${suffix}.py`;
    suffix += 1;
  }
  return {
    id: `script-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: candidate,
    code: template.code,
    updatedAt: Date.now(),
    templateId: template.id,
    lastRunOutput: null,
  };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/x-python'): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
