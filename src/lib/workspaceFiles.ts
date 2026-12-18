import { WorkspaceFileEntry } from '../types';
import { idbClearStore, idbDelete, idbGetAll, idbPut } from './indexedDbStore';

const LEGACY_STORAGE_KEY = 'pypath_workspace_files_v1';

interface StoredWorkspaceFileRecord extends WorkspaceFileEntry {
  bytes?: Uint8Array;
}

export const BUNDLED_SAMPLE_SALES_CSV = `month,region,units_sold,unit_price,revenue,orders,ad_spend,customers
Jan,Phnom Penh,184,100.0,18400,312,2100,260
Feb,Phnom Penh,212,100.2,21250,355,2350,295
Mar,Siem Reap,169,100.0,16900,280,1900,240
Apr,Phnom Penh,248,100.0,24800,410,2750,342
May,Battambang,154,100.0,15400,254,1750,218
Jun,Phnom Penh,279,100.0,27900,462,3050,388
Jul,Siem Reap,231,100.0,23100,385,2600,320
Aug,Phnom Penh,312,100.0,31200,510,3400,430
Sep,Battambang,198,100.0,19800,328,2200,276
Oct,Phnom Penh,346,100.0,34600,564,3700,472
Nov,Siem Reap,295,100.0,29500,488,3200,405
Dec,Phnom Penh,412,100.0,41200,670,4350,560
`;

// Session memory store backed by IndexedDB (supports large CSV, binary .xlsx, and .py imports)
const memoryBytesMap = new Map<string, Uint8Array>();
let cachedEntries: WorkspaceFileEntry[] | null = null;
let hydrationStarted = false;
const listeners = new Set<(files: WorkspaceFileEntry[]) => void>();
const kernelSyncCallbacks = new Set<(name: string, bytes: Uint8Array) => void>();

function notifyListeners(files: WorkspaceFileEntry[]) {
  listeners.forEach((cb) => {
    try {
      cb(files);
    } catch {
      // Ignore subscriber errors
    }
  });
}

function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() || 'uploaded_file.txt';
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, '_').trim();
  return cleaned || 'uploaded_file.txt';
}

export function getEntryBytes(entry: WorkspaceFileEntry): Uint8Array {
  const mem = memoryBytesMap.get(entry.name);
  if (mem) return mem;
  if (!entry.isBinary && typeof entry.textContent === 'string') {
    const encoded = new TextEncoder().encode(entry.textContent);
    memoryBytesMap.set(entry.name, encoded);
    return encoded;
  }
  if (entry.base64Content) {
    const decoded = base64ToUint8(entry.base64Content);
    memoryBytesMap.set(entry.name, decoded);
    return decoded;
  }
  return new Uint8Array();
}

export function registerWorkspaceKernelSync(
  cb: (name: string, bytes: Uint8Array) => void
): () => void {
  kernelSyncCallbacks.add(cb);
  return () => kernelSyncCallbacks.delete(cb);
}

function loadLegacyLocalStorageFiles(): WorkspaceFileEntry[] {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WorkspaceFileEntry =>
        Boolean(item && typeof item.name === 'string' && !item.isBundled)
    );
  } catch {
    return [];
  }
}

export function loadWorkspaceFiles(): WorkspaceFileEntry[] {
  if (!cachedEntries) {
    const byName = new Map<string, WorkspaceFileEntry>();
    // Synchronously seed legacy user-uploaded files on very first render before async IDB hydration finishes
    for (const u of loadLegacyLocalStorageFiles()) {
      byName.set(u.name, u);
      getEntryBytes(u);
    }
    cachedEntries = Array.from(byName.values());
  }

  if (!hydrationStarted) {
    hydrationStarted = true;
    void hydrateWorkspaceFilesFromIndexedDb();
  }

  return cachedEntries;
}

export async function hydrateWorkspaceFilesFromIndexedDb(): Promise<WorkspaceFileEntry[]> {
  const idbRecords = await idbGetAll<StoredWorkspaceFileRecord>('files');
  const legacyEntries = loadLegacyLocalStorageFiles();

  const byName = new Map<string, WorkspaceFileEntry>();

  // Keep any in-memory files added during this session before hydration finished
  if (cachedEntries) {
    for (const existing of cachedEntries) {
      if (!existing.isBundled) {
        byName.set(existing.name, existing);
      }
    }
  }

  if (idbRecords && idbRecords.length > 0) {
    for (const rec of idbRecords) {
      if (!rec || typeof rec.name !== 'string' || rec.isBundled) continue;
      if (rec.bytes instanceof Uint8Array) {
        memoryBytesMap.set(rec.name, rec.bytes);
      }
      const { bytes: _omit, ...entry } = rec;
      byName.set(entry.name, entry);
      const rawBytes = getEntryBytes(entry);
      kernelSyncCallbacks.forEach((cb) => cb(entry.name, rawBytes));
    }
  }

  // Automatic 1-time migration from legacy localStorage -> IndexedDB
  if (legacyEntries.length > 0) {
    for (const u of legacyEntries) {
      if (!byName.has(u.name)) {
        byName.set(u.name, u);
      }
      const bytes = getEntryBytes(u);
      await idbPut<StoredWorkspaceFileRecord>('files', { ...u, bytes });
      kernelSyncCallbacks.forEach((cb) => cb(u.name, bytes));
    }
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  cachedEntries = Array.from(byName.values());
  notifyListeners(cachedEntries);
  return cachedEntries;
}

export function subscribeWorkspaceFiles(
  listener: (files: WorkspaceFileEntry[]) => void
): () => void {
  listeners.add(listener);
  listener(loadWorkspaceFiles());
  return () => {
    listeners.delete(listener);
  };
}

export async function addWorkspaceFileBytes(
  rawName: string,
  bytes: Uint8Array,
  mimeType = ''
): Promise<{ entry: WorkspaceFileEntry; bytes: Uint8Array }> {
  const safeName = sanitizeFilename(rawName);
  const ext = safeName.split('.').pop()?.toLowerCase() || '';
  const isText = [
    'csv',
    'tsv',
    'json',
    'txt',
    'py',
    'md',
    'ipynb',
    'xml',
    'yaml',
    'yml',
  ].includes(ext);

  const textContent = isText
    ? new TextDecoder('utf-8', { fatal: false }).decode(bytes)
    : undefined;

  const entry: WorkspaceFileEntry = {
    name: safeName,
    size: bytes.length,
    mimeType: mimeType || (isText ? 'text/plain' : 'application/octet-stream'),
    updatedAt: Date.now(),
    isBundled: false,
    isBinary: !isText,
    textContent,
  };

  memoryBytesMap.set(safeName, bytes);
  const current = loadWorkspaceFiles().filter((f) => f.name !== safeName);
  const next = [...current, entry];
  cachedEntries = next;
  notifyListeners(next);

  await idbPut<StoredWorkspaceFileRecord>('files', { ...entry, bytes });
  return { entry, bytes };
}

export async function addWorkspaceFile(
  file: File
): Promise<{ entry: WorkspaceFileEntry; bytes: Uint8Array }> {
  const buffer = await file.arrayBuffer();
  return addWorkspaceFileBytes(file.name, new Uint8Array(buffer), file.type);
}

export function removeWorkspaceFile(name: string): boolean {
  const current = loadWorkspaceFiles();
  const target = current.find((f) => f.name === name);
  if (!target) return false;

  memoryBytesMap.delete(name);
  const next = current.filter((f) => f.name !== name);
  cachedEntries = next;
  notifyListeners(next);
  void idbDelete('files', name);
  return true;
}

/**
 * Manual opt-in helper called from Settings -> Load Optional Sample Files.
 * Adds sample_sales.csv as a normal, deletable workspace file and syncs it to Python 3.14.
 */
export async function restoreSampleWorkspaceFiles(): Promise<void> {
  const bytes = new TextEncoder().encode(BUNDLED_SAMPLE_SALES_CSV);
  const { entry } = await addWorkspaceFileBytes('sample_sales.csv', bytes, 'text/csv');
  kernelSyncCallbacks.forEach((cb) => cb(entry.name, bytes));
}

export async function clearAllWorkspaceFiles(): Promise<void> {
  memoryBytesMap.clear();
  cachedEntries = [];
  notifyListeners([]);
  await idbClearStore('files');
}

export function getAllWorkspaceFilePayloads(): { name: string; bytes: Uint8Array }[] {
  return loadWorkspaceFiles().map((entry) => ({
    name: entry.name,
    bytes: getEntryBytes(entry),
  }));
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildReadSnippetForFile(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv')) {
    return `import pandas as pd\ndf = pd.read_csv("${filename}")\ndf.head()`;
  }
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    return `import pandas as pd\ndf = pd.read_excel("${filename}")\ndf.head()`;
  }
  if (lower.endsWith('.json')) {
    return `import json\nwith open("${filename}", "r", encoding="utf-8") as f:\n    data = json.load(f)\nprint(type(data))`;
  }
  if (lower.endsWith('.py')) {
    const mod = filename.replace(/\.py$/i, '');
    return `import ${mod}\nprint(dir(${mod}))`;
  }
  return `with open("${filename}", "r", encoding="utf-8") as f:\n    text = f.read()\nprint(text[:300])`;
}
