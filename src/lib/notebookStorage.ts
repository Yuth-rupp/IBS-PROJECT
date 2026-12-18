import {
  DataFrameTableData,
  NotebookCell,
  NotebookCellOutputSaved,
  NotebookDocument,
} from '../types';
import { PRELOADED_NOTEBOOKS } from '../data/sampleNotebooks';
import {
  idbClearStore,
  idbDelete,
  idbGetAll,
  idbPut,
  idbReplaceStore,
} from './indexedDbStore';
import { sanitizePandasTableHtml, stripUnsafeHtmlToText } from './sanitizeHtml';

const LEGACY_NOTEBOOKS_KEY = 'pypath_notebooks_v1';
const SEEDED_NOTEBOOKS_KEY = 'pypath_seeded_notebooks_v1';
const FRESH_EMPTY_NOTEBOOKS_KEY = 'pypath_fresh_empty_notebooks_v1';
const ACTIVE_NOTEBOOK_KEY = 'pypath_active_notebook_id_v1';

const HEAVY_IMPORT_REGEX =
  /\b(pandas|matplotlib|seaborn|scipy|sklearn|scikit-learn|statsmodels|plotly|bokeh)\b/;

function joinSource(src: unknown): string {
  if (typeof src === 'string') return src;
  if (Array.isArray(src)) {
    return src.map((s) => (typeof s === 'string' ? s : '')).join('');
  }
  return '';
}

/**
 * Safely sanitize via DOMPurify and parse a saved Pandas HTML table from a Jupyter notebook
 * into structured DataFrameTableData (never renders untrusted raw HTML).
 */
function parseHtmlTableSafe(html: string): DataFrameTableData | null {
  try {
    if (!/<table[\s>]/i.test(html)) return null;
    if (typeof DOMParser === 'undefined') return null;
    const cleanHtml = sanitizePandasTableHtml(html);
    const doc = new DOMParser().parseFromString(cleanHtml, 'text/html');
    const table = doc.querySelector('table');
    if (!table) return null;

    const headerCells = Array.from(
      table.querySelectorAll('thead tr:last-child th, thead tr:last-child td')
    );
    const headers =
      headerCells.length > 0
        ? headerCells.map((el) => (el.textContent || '').trim())
        : Array.from(table.querySelectorAll('tr:first-child th, tr:first-child td')).map(
            (el) => (el.textContent || '').trim()
          );

    const bodyRows = Array.from(table.querySelectorAll('tbody tr'));
    const sourceRows =
      bodyRows.length > 0 ? bodyRows : Array.from(table.querySelectorAll('tr')).slice(1);

    const rows = sourceRows.slice(0, 60).map((tr) =>
      Array.from(tr.querySelectorAll('th, td')).map((cell) =>
        (cell.textContent || '').trim()
      )
    );

    if (headers.length === 0 && rows.length === 0) return null;
    return {
      headers: headers.length > 0 ? headers : rows[0]?.map((_, i) => `Col ${i}`) || [],
      rows,
      shape: [sourceRows.length, Math.max(0, headers.length - 1)],
      truncated: sourceRows.length > 60,
    };
  } catch {
    return null;
  }
}

function parseSavedOutputs(rawOutputs: unknown): NotebookCellOutputSaved | undefined {
  if (!Array.isArray(rawOutputs) || rawOutputs.length === 0) return undefined;

  const textParts: string[] = [];
  const images: string[] = [];
  const tables: DataFrameTableData[] = [];
  let errorText: string | undefined;

  for (const out of rawOutputs) {
    if (!out || typeof out !== 'object') continue;
    const item = out as Record<string, unknown>;
    const outType = String(item.output_type || '');

    if (outType === 'stream') {
      const text = joinSource(item.text);
      if (text) textParts.push(text.replace(/\n$/, ''));
    } else if (outType === 'execute_result' || outType === 'display_data') {
      const data = (item.data || {}) as Record<string, unknown>;
      if (typeof data['image/png'] === 'string' || Array.isArray(data['image/png'])) {
        const b64 = joinSource(data['image/png']).replace(/\s+/g, '');
        if (b64) images.push(b64);
      }
      if (data['text/html']) {
        const htmlStr = joinSource(data['text/html']);
        const parsedTable = parseHtmlTableSafe(htmlStr);
        if (parsedTable) {
          tables.push(parsedTable);
        } else {
          const fallback = stripUnsafeHtmlToText(htmlStr);
          if (fallback && !data['text/plain']) {
            textParts.push(fallback);
          }
        }
      }
      if (data['text/plain']) {
        const plain = joinSource(data['text/plain']).trim();
        if (plain && !plain.startsWith('<Figure ') && tables.length === 0) {
          textParts.push(outType === 'execute_result' ? `Out: ${plain}` : plain);
        }
      }
    } else if (outType === 'error') {
      const ename = String(item.ename || 'Error');
      const evalue = String(item.evalue || '');
      errorText = `${ename}: ${evalue}`.trim();
    }
  }

  if (textParts.length === 0 && images.length === 0 && tables.length === 0 && !errorText) {
    return undefined;
  }

  return {
    text: textParts.join('\n').trim(),
    images,
    tables,
    error: errorText,
  };
}

export function isJupyterNotebookJsonText(rawText: string): boolean {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('{')) return false;
  try {
    const parsed = JSON.parse(trimmed) as { cells?: unknown };
    return Boolean(parsed && typeof parsed === 'object' && Array.isArray(parsed.cells));
  } catch {
    return false;
  }
}

export function parseJupyterNotebookJson(
  rawText: string,
  filename: string
): { notebook?: NotebookDocument; error?: string } {
  if (!rawText || rawText.trim().length === 0) {
    return { error: 'The selected file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      error:
        'This file is not valid JSON. Please choose a standard Jupyter Notebook (.ipynb) file.',
    };
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !Array.isArray((parsed as { cells?: unknown }).cells)
  ) {
    return {
      error:
        'Missing "cells" array. Please upload a valid Jupyter Notebook (.ipynb, nbformat v4).',
    };
  }

  const rawCells = (parsed as { cells: unknown[] }).cells;
  const cells: NotebookCell[] = [];
  let isHeavy = false;

  rawCells.forEach((rawCell, idx) => {
    if (!rawCell || typeof rawCell !== 'object') return;
    const cellObj = rawCell as Record<string, unknown>;
    const rawType = String(cellObj.cell_type || 'code');
    const cellType: NotebookCell['cellType'] =
      rawType === 'markdown' ? 'markdown' : rawType === 'raw' ? 'raw' : 'code';
    const source = joinSource(cellObj.source);

    if (cellType === 'code' && HEAVY_IMPORT_REGEX.test(source)) {
      isHeavy = true;
    }

    const execCount =
      typeof cellObj.execution_count === 'number' ? cellObj.execution_count : null;

    cells.push({
      id: `cell-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      cellType,
      source,
      executionCount: execCount,
      savedOutput: cellType === 'code' ? parseSavedOutputs(cellObj.outputs) : undefined,
    });
  });

  if (cells.length === 0) {
    return { error: 'This notebook has no readable cells.' };
  }

  const safeFilename = filename.trim() || 'uploaded_notebook.ipynb';
  const cleanTitle = safeFilename.replace(/\.ipynb$/i, '').replace(/[_-]+/g, ' ').trim();

  return {
    notebook: {
      id: `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      filename: safeFilename.endsWith('.ipynb') ? safeFilename : `${safeFilename}.ipynb`,
      title: cleanTitle || 'Uploaded Notebook',
      isPreloaded: false,
      isHeavy,
      updatedAt: Date.now(),
      cells,
    },
  };
}

export function exportNotebookToIpynbJson(doc: NotebookDocument): string {
  const nb = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: 'Python 3.14 (PyPath)',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.14.0',
      },
    },
    cells: doc.cells.map((cell) => {
      const sourceLines = cell.source
        .split('\n')
        .map((line, idx, arr) => (idx < arr.length - 1 ? `${line}\n` : line));

      if (cell.cellType !== 'code') {
        return {
          cell_type: cell.cellType,
          metadata: {},
          source: sourceLines,
        };
      }

      const outputs: Record<string, unknown>[] = [];
      if (cell.liveResult) {
        if (cell.liveResult.stdout) {
          outputs.push({
            output_type: 'stream',
            name: 'stdout',
            text: [cell.liveResult.stdout],
          });
        }
        if (cell.liveResult.result !== null && cell.liveResult.result !== undefined) {
          outputs.push({
            output_type: 'execute_result',
            execution_count: cell.executionCount ?? 1,
            metadata: {},
            data: {
              'text/plain': [cell.liveResult.result],
            },
          });
        }
        for (const fig of cell.liveResult.figures) {
          outputs.push({
            output_type: 'display_data',
            metadata: {},
            data: {
              'image/png': fig,
              'text/plain': ['<Matplotlib Figure>'],
            },
          });
        }
        if (cell.liveResult.error) {
          outputs.push({
            output_type: 'error',
            ename: 'Error',
            evalue: cell.liveResult.error,
            traceback: cell.liveResult.error.split('\n'),
          });
        }
      } else if (cell.savedOutput) {
        if (cell.savedOutput.text) {
          outputs.push({
            output_type: 'stream',
            name: 'stdout',
            text: [cell.savedOutput.text],
          });
        }
        for (const img of cell.savedOutput.images) {
          outputs.push({
            output_type: 'display_data',
            metadata: {},
            data: {
              'image/png': img,
              'text/plain': ['<Saved Figure>'],
            },
          });
        }
      }

      return {
        cell_type: 'code',
        execution_count: cell.executionCount,
        metadata: {},
        source: sourceLines,
        outputs,
      };
    }),
  };

  return JSON.stringify(nb, null, 2);
}

// =========================================================================
// IndexedDB-backed Notebooks Store with One-Time Seeding & Hydration Lock
// =========================================================================

let cachedNotebooks: NotebookDocument[] = [];
let notebooksHydrated = false;
let hydrationPromise: Promise<NotebookDocument[]> | null = null;
const notebookListeners = new Set<
  (notebooks: NotebookDocument[], isHydrated: boolean) => void
>();

function writeSeededFlag(): void {
  try {
    localStorage.setItem(SEEDED_NOTEBOOKS_KEY, 'true');
  } catch {
    // ignore
  }
}

function readFreshEmptyDone(): boolean {
  try {
    return localStorage.getItem(FRESH_EMPTY_NOTEBOOKS_KEY) === 'true';
  } catch {
    return false;
  }
}

function writeFreshEmptyDone(): void {
  try {
    localStorage.setItem(FRESH_EMPTY_NOTEBOOKS_KEY, 'true');
  } catch {
    // ignore
  }
}

export function getActiveNotebookId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_NOTEBOOK_KEY);
  } catch {
    return null;
  }
}

export function setActiveNotebookId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_NOTEBOOK_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_NOTEBOOK_KEY);
    }
  } catch {
    // ignore
  }
}

function notifyNotebookListeners() {
  notebookListeners.forEach((cb) => {
    try {
      cb(cachedNotebooks, notebooksHydrated);
    } catch {
      // ignore
    }
  });
}

function loadLegacyUserNotebooks(): NotebookDocument[] {
  try {
    const raw = localStorage.getItem(LEGACY_NOTEBOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is NotebookDocument =>
        n && typeof n.id === 'string' && typeof n.filename === 'string' && Array.isArray(n.cells)
    );
  } catch {
    return [];
  }
}

function stripTransientRunFlags(nb: NotebookDocument): NotebookDocument {
  // Keep cell.liveResult intact (stdout, stderr, DataFrames, base64 figures) so outputs restore on reload!
  return {
    ...nb,
    isPreloaded: false,
    cells: nb.cells.map((c) => ({
      ...c,
      isRunning: false,
    })),
  };
}

function cloneSampleNotebooks(): NotebookDocument[] {
  const now = Date.now();
  return PRELOADED_NOTEBOOKS.map((nb, idx) =>
    stripTransientRunFlags({
      ...nb,
      updatedAt: now - idx * 1000,
      cells: nb.cells.map((c) => ({ ...c })),
    })
  );
}

export function isNotebooksHydrated(): boolean {
  return notebooksHydrated;
}

export function loadUserNotebooks(): NotebookDocument[] {
  if (!hydrationPromise && !notebooksHydrated) {
    void hydrateUserNotebooksFromIndexedDb();
  }
  return cachedNotebooks;
}

/**
 * Hydrates user notebooks strictly once from IndexedDB.
 * - Fresh Start: Starts 100% empty until the user uploads, imports, or creates a notebook.
 * - Sample notebooks are strictly opt-in via Settings -> Load Optional Sample Files.
 */
export async function hydrateUserNotebooksFromIndexedDb(): Promise<NotebookDocument[]> {
  if (notebooksHydrated) return cachedNotebooks;
  if (hydrationPromise) return hydrationPromise;

  hydrationPromise = (async () => {
    const fromIdb = await idbGetAll<NotebookDocument>('notebooks');
    const legacy = loadLegacyUserNotebooks();
    const sampleIds = new Set(PRELOADED_NOTEBOOKS.map((n) => n.id));
    const needsFreshCleanup = !readFreshEmptyDone();

    const byId = new Map<string, NotebookDocument>();
    if (fromIdb && fromIdb.length > 0) {
      for (const nb of fromIdb) {
        if (nb && typeof nb.id === 'string' && Array.isArray(nb.cells)) {
          // One-time cleanup of previously auto-seeded starter samples; never touches user uploads
          if (needsFreshCleanup && sampleIds.has(nb.id)) {
            await idbDelete('notebooks', nb.id);
            continue;
          }
          byId.set(nb.id, stripTransientRunFlags(nb));
        }
      }
    }

    // Preserve any notebooks added in-memory before hydration finished (e.g. Smart Import / Telegram)
    for (const nb of cachedNotebooks) {
      if (!byId.has(nb.id)) {
        byId.set(nb.id, stripTransientRunFlags(nb));
      }
    }

    // 1-time migration from legacy localStorage -> IndexedDB
    if (legacy.length > 0) {
      for (const nb of legacy) {
        if (needsFreshCleanup && sampleIds.has(nb.id)) continue;
        const clean = stripTransientRunFlags(nb);
        if (!byId.has(clean.id)) {
          byId.set(clean.id, clean);
        }
        await idbPut('notebooks', clean);
      }
      try {
        localStorage.removeItem(LEGACY_NOTEBOOKS_KEY);
      } catch {
        // ignore
      }
    }

    writeSeededFlag();
    writeFreshEmptyDone();

    cachedNotebooks = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    const active = getActiveNotebookId();
    if (active && !cachedNotebooks.some((n) => n.id === active)) {
      setActiveNotebookId(cachedNotebooks[0]?.id ?? null);
    }
    notebooksHydrated = true;
    notifyNotebookListeners();
    return cachedNotebooks;
  })();

  return hydrationPromise;
}

/**
 * Immediate, non-debounced persistence of a single notebook (including its live cell outputs).
 * Guarded by Hydration Lock so initial mount never overwrites saved data.
 */
export async function saveNotebookImmediate(doc: NotebookDocument): Promise<void> {
  if (!notebooksHydrated) return;
  const clean = stripTransientRunFlags(doc);
  const exists = cachedNotebooks.some((n) => n.id === clean.id);
  cachedNotebooks = exists
    ? cachedNotebooks.map((n) => (n.id === clean.id ? clean : n))
    : [clean, ...cachedNotebooks];
  writeSeededFlag();
  notifyNotebookListeners();
  await idbPut('notebooks', clean);
}

export async function saveAllNotebooksImmediate(notebooks: NotebookDocument[]): Promise<void> {
  if (!notebooksHydrated) return;
  const cleaned = notebooks.map(stripTransientRunFlags);
  cachedNotebooks = cleaned;
  writeSeededFlag();
  notifyNotebookListeners();
  await idbReplaceStore('notebooks', cleaned);
}

export function saveUserNotebooks(notebooks: NotebookDocument[]): boolean {
  if (!notebooksHydrated) return false;
  void saveAllNotebooksImmediate(notebooks);
  return true;
}

export async function upsertUserNotebook(doc: NotebookDocument): Promise<NotebookDocument> {
  if (!notebooksHydrated) {
    await hydrateUserNotebooksFromIndexedDb();
  }
  const clean = stripTransientRunFlags(doc);
  const existing = cachedNotebooks.filter((n) => n.id !== clean.id);
  cachedNotebooks = [clean, ...existing];
  writeSeededFlag();
  setActiveNotebookId(clean.id);
  notifyNotebookListeners();
  await idbPut('notebooks', clean);
  return clean;
}

export async function createBlankNotebook(title = 'Untitled Notebook'): Promise<NotebookDocument> {
  if (!notebooksHydrated) {
    await hydrateUserNotebooksFromIndexedDb();
  }
  const now = Date.now();
  const baseSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'untitled_notebook';
  const doc: NotebookDocument = {
    id: `nb-${now}-${Math.random().toString(36).slice(2, 6)}`,
    filename: `${baseSlug}.ipynb`,
    title,
    isPreloaded: false,
    isHeavy: false,
    updatedAt: now,
    cells: [
      {
        id: `cell-${now}-1`,
        cellType: 'code',
        source: '',
        executionCount: null,
      },
    ],
  };
  return upsertUserNotebook(doc);
}

export async function deleteUserNotebookById(id: string): Promise<NotebookDocument[]> {
  if (!notebooksHydrated) {
    await hydrateUserNotebooksFromIndexedDb();
  }
  const remaining = cachedNotebooks.filter((n) => n.id !== id);
  cachedNotebooks = remaining;
  writeSeededFlag();
  if (getActiveNotebookId() === id) {
    setActiveNotebookId(remaining[0]?.id ?? null);
  }
  notifyNotebookListeners();
  await idbDelete('notebooks', id);
  return remaining;
}

export async function clearAllNotebooks(): Promise<void> {
  await hydrateUserNotebooksFromIndexedDb();
  cachedNotebooks = [];
  setActiveNotebookId(null);
  writeSeededFlag();
  writeFreshEmptyDone();
  notifyNotebookListeners();
  await idbClearStore('notebooks');
}

/**
 * Manual opt-in recovery inside Settings -> restores missing starter sample notebooks
 * without touching any user-created or uploaded notebooks.
 */
export async function restoreSampleNotebooks(): Promise<NotebookDocument[]> {
  await hydrateUserNotebooksFromIndexedDb();
  const samples = cloneSampleNotebooks();
  const existingIds = new Set(cachedNotebooks.map((n) => n.id));
  const missing = samples.filter((s) => !existingIds.has(s.id));

  if (missing.length > 0) {
    cachedNotebooks = [...missing, ...cachedNotebooks];
    for (const item of missing) {
      await idbPut('notebooks', item);
    }
    if (!getActiveNotebookId() && cachedNotebooks[0]) {
      setActiveNotebookId(cachedNotebooks[0].id);
    }
  }
  writeSeededFlag();
  notifyNotebookListeners();
  return cachedNotebooks;
}

export function getAllNotebooks(): NotebookDocument[] {
  return loadUserNotebooks();
}

export function subscribeNotebooks(
  listener: (notebooks: NotebookDocument[], isHydrated: boolean) => void
): () => void {
  notebookListeners.add(listener);
  listener(getAllNotebooks(), notebooksHydrated);
  return () => {
    notebookListeners.delete(listener);
  };
}

export function buildNotebookTextSummary(doc: NotebookDocument): string {
  return doc.cells
    .map((c, idx) => `--- Cell ${idx + 1} (${c.cellType}) ---\n${c.source}`)
    .join('\n\n');
}

export function computeLiveVsSavedDiff(cell: NotebookCell): {
  differs: boolean;
  savedPreview: string;
  livePreview: string;
} {
  if (!cell.savedOutput || !cell.liveResult || cell.liveResult.stopped) {
    return { differs: false, savedPreview: '', livePreview: '' };
  }

  const savedNorm = cell.savedOutput.text.replace(/\r\n/g, '\n').trim();
  const liveParts: string[] = [];
  if (cell.liveResult.stdout.trim()) {
    liveParts.push(cell.liveResult.stdout.replace(/\r\n/g, '\n').trim());
  }
  if (cell.liveResult.result !== null && cell.liveResult.result !== undefined) {
    liveParts.push(`Out: ${cell.liveResult.result.trim()}`);
  }
  if (cell.liveResult.error) {
    liveParts.push(cell.liveResult.error.trim());
  }
  const liveNorm = liveParts.join('\n').trim();

  if (!savedNorm) {
    return { differs: false, savedPreview: '', livePreview: liveNorm };
  }

  const clean = (s: string) =>
    s
      .split('\n')
      .map((l) => l.trimEnd())
      .join('\n')
      .trim();

  const differs = clean(savedNorm) !== clean(liveNorm);
  return { differs, savedPreview: savedNorm, livePreview: liveNorm };
}
