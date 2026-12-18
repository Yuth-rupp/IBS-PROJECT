import JSZip from 'jszip';
import { NotebookDocument, PythonScriptFile } from '../types';
import {
  isJupyterNotebookJsonText,
  parseJupyterNotebookJson,
  upsertUserNotebook,
} from './notebookStorage';
import { sanitizeScriptFilename, upsertImportedScript } from './scriptStorage';
import {
  addWorkspaceFileBytes,
  buildReadSnippetForFile,
  sanitizeFilename,
} from './workspaceFiles';
import { syncWorkspaceFileToKernel } from './pythonWorker';

/**
 * Carefully crafted accept list with ZERO image/* or video/* MIME types so iOS Safari
 * skips the "Photo Library / Take Photo" menu and opens the native Files browser directly
 * while keeping .ipynb, .py, .zip, .csv, .xlsx, and .json clickable.
 */
export const IOS_DIRECT_FILES_ACCEPT =
  'application/octet-stream,application/json,text/plain,.ipynb,.py,.zip,.csv,.xlsx,.json';

const MAX_SINGLE_FILE_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_ZIP_ENTRIES = 60;
const MAX_ZIP_TOTAL_BYTES = 25 * 1024 * 1024; // 25 MB RAM guard on iPhone
const RECENT_REPOS_KEY = 'pypath_recent_github_repos_v1';

export interface SmartImportSummary {
  notebooks: NotebookDocument[];
  scripts: PythonScriptFile[];
  datasets: { name: string; size: number; snippet: string }[];
  skipped: string[];
  errors: string[];
}

export function createEmptyImportSummary(): SmartImportSummary {
  return { notebooks: [], scripts: [], datasets: [], skipped: [], errors: [] };
}

function mergeSummaries(target: SmartImportSummary, part: SmartImportSummary) {
  target.notebooks.push(...part.notebooks);
  target.scripts.push(...part.scripts);
  target.datasets.push(...part.datasets);
  target.skipped.push(...part.skipped);
  target.errors.push(...part.errors);
}

/**
 * Route a single raw file (by extension/content) into Notebooks, My Scripts (+ pyodide.FS),
 * Virtual Datasets (pyodide.FS), or unpack a .zip archive safely client-side.
 */
export async function importRawBytes(
  rawFilename: string,
  bytes: Uint8Array,
  mimeType = '',
  allowZip = true
): Promise<SmartImportSummary> {
  const summary = createEmptyImportSummary();
  const safeName = sanitizeFilename(rawFilename);
  const lower = safeName.toLowerCase();

  if (bytes.length > MAX_SINGLE_FILE_BYTES) {
    summary.errors.push(`${safeName} exceeds the 12 MB mobile memory limit.`);
    return summary;
  }

  // 1. Batch .zip unpacking with path-traversal & RAM guards
  if (lower.endsWith('.zip')) {
    if (!allowZip) {
      summary.skipped.push(`${safeName} (nested zip skipped)`);
      return summary;
    }
    try {
      const zip = await JSZip.loadAsync(bytes);
      const entries = Object.values(zip.files).filter((entry) => {
        if (entry.dir) return false;
        const normalized = entry.name.replace(/\\/g, '/');
        if (normalized.includes('..') || normalized.startsWith('/')) return false;
        if (normalized.startsWith('__MACOSX/') || normalized.split('/').pop()?.startsWith('.')) {
          return false;
        }
        return true;
      });

      let processedCount = 0;
      let totalBytes = 0;

      for (const entry of entries) {
        if (processedCount >= MAX_ZIP_ENTRIES) {
          summary.skipped.push(`Reached ${MAX_ZIP_ENTRIES}-file ZIP limit`);
          break;
        }
        const entryName = entry.name.split('/').pop() || entry.name;
        const entryExt = entryName.split('.').pop()?.toLowerCase() || '';
        if (
          !['ipynb', 'py', 'csv', 'tsv', 'xlsx', 'xls', 'json', 'txt', 'md'].includes(
            entryExt
          )
        ) {
          continue;
        }
        const content = await entry.async('uint8array');
        totalBytes += content.length;
        if (totalBytes > MAX_ZIP_TOTAL_BYTES) {
          summary.errors.push('ZIP archive exceeded 25 MB unpacked limit.');
          break;
        }
        processedCount += 1;
        const sub = await importRawBytes(entryName, content, '', false);
        mergeSummaries(summary, sub);
      }

      if (
        summary.notebooks.length === 0 &&
        summary.scripts.length === 0 &&
        summary.datasets.length === 0 &&
        summary.errors.length === 0
      ) {
        summary.errors.push(
          `No .ipynb, .py, CSV, Excel, JSON, or TXT files were found inside ${safeName}.`
        );
      }
      return summary;
    } catch {
      summary.errors.push(`Could not unpack ${safeName}. Make sure it is a valid .zip file.`);
      return summary;
    }
  }

  const textDecoder = new TextDecoder('utf-8', { fatal: false });

  // 2. Jupyter Notebook (.ipynb or JSON containing `cells`, even if extensionless)
  const hasKnownNonNotebookExt = /\.(py|csv|tsv|xlsx|xls|png|jpg|jpeg|webp|gif|pdf|parquet|sqlite|db)$/i.test(
    lower
  );
  if (!hasKnownNonNotebookExt) {
    const decoded = textDecoder.decode(bytes);
    if (lower.endsWith('.ipynb') || isJupyterNotebookJsonText(decoded)) {
      const nbFilename = lower.endsWith('.ipynb')
        ? safeName
        : `${safeName.replace(/\.(json|txt)$/i, '')}.ipynb`;
      const parsed = parseJupyterNotebookJson(decoded, nbFilename);
      if (parsed.notebook) {
        const saved = await upsertUserNotebook(parsed.notebook);
        summary.notebooks.push(saved);
        return summary;
      }
      if (lower.endsWith('.ipynb')) {
        summary.errors.push(parsed.error || `${safeName} is not a valid Jupyter notebook.`);
        return summary;
      }
    }
  }

  // 3. Python Script (.py) -> save to My Scripts AND mount at /filename.py in pyodide.FS
  if (lower.endsWith('.py')) {
    const decoded = textDecoder.decode(bytes);
    const scriptName = sanitizeScriptFilename(safeName);
    const savedScript = upsertImportedScript(scriptName, decoded);
    const { entry, bytes: storedBytes } = await addWorkspaceFileBytes(
      scriptName,
      bytes,
      'text/x-python'
    );
    syncWorkspaceFileToKernel(entry.name, storedBytes);
    summary.scripts.push(savedScript);
    return summary;
  }

  // 4. Datasets & Workspace Files (.csv, .xlsx, .json, .txt, etc.) -> pyodide.FS + IndexedDB
  const { entry, bytes: storedBytes } = await addWorkspaceFileBytes(
    safeName,
    bytes,
    mimeType
  );
  syncWorkspaceFileToKernel(entry.name, storedBytes);
  summary.datasets.push({
    name: entry.name,
    size: entry.size,
    snippet: buildReadSnippetForFile(entry.name),
  });
  return summary;
}

export async function importBrowserFiles(files: FileList | File[]): Promise<SmartImportSummary> {
  const aggregate = createEmptyImportSummary();
  for (const file of Array.from(files)) {
    const buf = await file.arrayBuffer();
    const res = await importRawBytes(file.name, new Uint8Array(buf), file.type, true);
    mergeSummaries(aggregate, res);
  }
  return aggregate;
}

export interface PastedImportResult {
  kind: 'notebook' | 'script';
  filename: string;
  notebook?: NotebookDocument;
  script?: PythonScriptFile;
  error?: string;
}

export async function detectAndImportPastedText(
  rawText: string,
  customFilename?: string
): Promise<PastedImportResult> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { kind: 'script', filename: 'pasted.py', error: 'Paste Python code or .ipynb JSON first.' };
  }

  if (isJupyterNotebookJsonText(trimmed)) {
    const baseName = customFilename?.trim() || 'clipboard_notebook.ipynb';
    const name = baseName.endsWith('.ipynb') ? baseName : `${baseName.replace(/\.py$/i, '')}.ipynb`;
    const parsed = parseJupyterNotebookJson(trimmed, name);
    if (!parsed.notebook) {
      return {
        kind: 'notebook',
        filename: name,
        error: parsed.error || 'Could not parse the pasted Jupyter notebook JSON.',
      };
    }
    const saved = await upsertUserNotebook(parsed.notebook);
    return { kind: 'notebook', filename: saved.filename, notebook: saved };
  }

  const baseName = customFilename?.trim() || 'clipboard_script.py';
  const scriptName = sanitizeScriptFilename(baseName.replace(/\.ipynb$/i, ''));
  const savedScript = upsertImportedScript(scriptName, rawText);
  const bytes = new TextEncoder().encode(rawText);
  const { entry } = await addWorkspaceFileBytes(scriptName, bytes, 'text/x-python');
  syncWorkspaceFileToKernel(entry.name, bytes);

  return { kind: 'script', filename: savedScript.name, script: savedScript };
}

// ==================================================
// GitHub & Direct URL Helpers (with strict URL validation)
// ==================================================

export interface GitHubRepoTarget {
  owner: string;
  repo: string;
  branch?: string;
  path: string;
}

export interface GitHubContentItem {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size: number;
  download_url: string | null;
}

function isBlockedPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.endsWith('.local') ||
    h.startsWith('127.') ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    h.startsWith('169.254.')
  ) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

export function parseGitHubRepoInput(rawInput: string): GitHubRepoTarget | null {
  const trimmed = rawInput.trim().replace(/\/+$/, '');
  if (!trimmed) return null;

  // Shorthand "owner/repo" or "owner/repo/subpath"
  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/(.*))?$/);
  if (shortMatch && !trimmed.includes('://') && !shortMatch[1].includes('.')) {
    return {
      owner: shortMatch[1],
      repo: shortMatch[2].replace(/\.git$/i, ''),
      path: shortMatch[3] || '',
    };
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (url.hostname.toLowerCase() !== 'github.com') return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    // Blob links are direct files, not repo folders
    if (parts[2] === 'blob') return null;

    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, '');
    if (parts[2] === 'tree' && parts.length >= 4) {
      return {
        owner,
        repo,
        branch: parts[3],
        path: parts.slice(4).join('/'),
      };
    }
    if (parts.length === 2) {
      return { owner, repo, path: '' };
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeDirectFileUrl(rawInput: string): {
  url?: string;
  filename?: string;
  error?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) return { error: 'Enter a GitHub repository or direct file URL.' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      error: 'Enter a valid https:// file URL or a GitHub repo like owner/repo.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { error: 'Only http:// and https:// URLs are allowed.' };
  }

  if (isBlockedPrivateHost(parsed.hostname)) {
    return { error: 'Local or private network URLs cannot be fetched.' };
  }

  // Auto-convert github.com/{owner}/{repo}/blob/{branch}/{path} -> raw.githubusercontent.com
  if (parsed.hostname.toLowerCase() === 'github.com') {
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 5 && parts[2] === 'blob') {
      const owner = parts[0];
      const repo = parts[1];
      const branch = parts[3];
      const filePath = parts.slice(4).join('/');
      const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
      const filename = decodeURIComponent(parts[parts.length - 1] || 'imported_file');
      return { url: rawUrl, filename };
    }
  }

  const pathSegs = parsed.pathname.split('/').filter(Boolean);
  const filename = decodeURIComponent(pathSegs[pathSegs.length - 1] || 'imported_file.txt');
  return { url: parsed.toString(), filename };
}

export async function fetchGitHubDirectory(
  owner: string,
  repo: string,
  path = '',
  branch?: string
): Promise<{ items?: GitHubContentItem[]; error?: string }> {
  const cleanPath = path.replace(/^\/+|\/+$/g, '');
  const encodedPath = cleanPath
    ? '/' + cleanPath.split('/').map(encodeURIComponent).join('/')
    : '';
  const refQuery = branch ? `?ref=${encodeURIComponent(branch)}` : '';
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo
  )}/contents${encodedPath}${refQuery}`;

  try {
    const res = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.status === 404) {
      return { error: `Repository or folder "${owner}/${repo}" was not found (must be public).` };
    }
    if (res.status === 403) {
      return { error: 'GitHub API rate limit reached. Try pasting a direct raw file URL instead.' };
    }
    if (!res.ok) {
      return { error: `GitHub returned status ${res.status}.` };
    }
    const data = await res.json();
    if (!Array.isArray(data)) {
      return { error: 'Expected a folder listing from GitHub.' };
    }

    const supportedExt = /\.(ipynb|py|csv|tsv|json|txt|xlsx|zip)$/i;
    const items: GitHubContentItem[] = data
      .filter(
        (item: { type?: string; name?: string }) =>
          item.type === 'dir' || (item.type === 'file' && supportedExt.test(item.name || ''))
      )
      .map(
        (item: Record<string, unknown>): GitHubContentItem => ({
          name: String(item.name || ''),
          path: String(item.path || ''),
          type: item.type === 'dir' ? 'dir' : 'file',
          size: Number(item.size || 0),
          download_url: typeof item.download_url === 'string' ? item.download_url : null,
        })
      )
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return { items };
  } catch {
    return { error: 'Network error while contacting GitHub API.' };
  }
}

export async function fetchAndImportUrl(
  rawUrlInput: string,
  overrideFilename?: string
): Promise<{ summary?: SmartImportSummary; error?: string }> {
  const norm = normalizeDirectFileUrl(rawUrlInput);
  if (norm.error || !norm.url) {
    return { error: norm.error || 'Invalid URL.' };
  }

  try {
    const res = await fetch(norm.url);
    if (!res.ok) {
      return { error: `Could not download file (HTTP ${res.status}). Check that the file is public.` };
    }
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const filename = overrideFilename || norm.filename || 'imported_file.txt';
    const summary = await importRawBytes(filename, bytes, res.headers.get('content-type') || '', true);
    if (summary.errors.length > 0 && summary.notebooks.length === 0 && summary.scripts.length === 0 && summary.datasets.length === 0) {
      return { error: summary.errors[0] };
    }
    return { summary };
  } catch {
    return {
      error:
        'Could not fetch this URL due to browser CORS or network restrictions. Tip: GitHub raw links work directly, or use Paste / Clipboard.',
    };
  }
}

export function loadRecentGitHubRepos(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_REPOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((r): r is string => typeof r === 'string').slice(0, 6)
      : [];
  } catch {
    return [];
  }
}

export function saveRecentGitHubRepo(ownerRepo: string): string[] {
  const cleaned = ownerRepo.trim();
  if (!cleaned) return loadRecentGitHubRepos();
  const next = [cleaned, ...loadRecentGitHubRepos().filter((r) => r.toLowerCase() !== cleaned.toLowerCase())].slice(0, 6);
  try {
    localStorage.setItem(RECENT_REPOS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

// ==================================================
// Automatic Link & Telegram Bot Auto-Import Helpers
// ==================================================

export type IncomingLinkImportRequest =
  | { kind: 'telegram'; fileId: string; filename?: string; rawKey: string }
  | { kind: 'url'; url: string; filename?: string; rawKey: string };

const TG_FILE_ID_CLIENT_REGEX = /^[A-Za-z0-9_-]{8,256}$/;

function parseHashQueryParams(hash: string): URLSearchParams {
  if (!hash) return new URLSearchParams();
  const stripped = hash.startsWith('#') ? hash.slice(1) : hash;
  const qIndex = stripped.indexOf('?');
  const candidate = qIndex >= 0 ? stripped.slice(qIndex + 1) : stripped.replace(/^\/+/, '');
  if (!candidate.includes('=')) return new URLSearchParams();
  return new URLSearchParams(candidate);
}

/**
 * Inspect both window.location.search and window.location.hash for:
 * - ?tg_file=<file_id>&name=<filename> (or #tg_file=... / #?tg_file=...)
 * - ?import_url=<encoded_url> (or #import_url=... / #?import_url=...)
 */
export function parseImportLinkParams(
  search: string,
  hash: string
): IncomingLinkImportRequest | null {
  const searchParams = new URLSearchParams(search);
  const hashParams = parseHashQueryParams(hash);

  const tgFile = (searchParams.get('tg_file') || hashParams.get('tg_file') || '').trim();
  const rawName = (searchParams.get('name') || hashParams.get('name') || '').trim() || undefined;

  if (tgFile) {
    return {
      kind: 'telegram',
      fileId: tgFile,
      filename: rawName,
      rawKey: `tg:${tgFile}:${rawName || ''}`,
    };
  }

  const importUrl = (searchParams.get('import_url') || hashParams.get('import_url') || '').trim();
  if (importUrl) {
    return {
      kind: 'url',
      url: importUrl,
      filename: rawName,
      rawKey: `url:${importUrl}:${rawName || ''}`,
    };
  }

  return null;
}

/**
 * Remove only import_url, tg_file, and name from search and hash so history.replaceState
 * leaves a clean URL without breaking unrelated params.
 */
export function buildCleanUrlAfterImport(
  pathname: string,
  search: string,
  hash: string
): string {
  const searchParams = new URLSearchParams(search);
  searchParams.delete('import_url');
  searchParams.delete('tg_file');
  searchParams.delete('name');
  const nextSearch = searchParams.toString();

  let nextHash = hash;
  if (hash) {
    const stripped = hash.startsWith('#') ? hash.slice(1) : hash;
    const qIndex = stripped.indexOf('?');
    if (qIndex >= 0) {
      const prefix = stripped.slice(0, qIndex);
      const hp = new URLSearchParams(stripped.slice(qIndex + 1));
      hp.delete('import_url');
      hp.delete('tg_file');
      hp.delete('name');
      const rem = hp.toString();
      nextHash = rem ? `#${prefix}?${rem}` : prefix ? `#${prefix}` : '';
    } else if (/(^|&)(import_url|tg_file|name)=/i.test(stripped)) {
      const hp = new URLSearchParams(stripped);
      hp.delete('import_url');
      hp.delete('tg_file');
      hp.delete('name');
      const rem = hp.toString();
      nextHash = rem ? `#${rem}` : '';
    }
  }

  return `${pathname}${nextSearch ? `?${nextSearch}` : ''}${nextHash}`;
}

function extractFilenameFromContentDisposition(headerValue: string | null): string | undefined {
  if (!headerValue) return undefined;
  const utf8Match = headerValue.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const basicMatch = headerValue.match(/filename\s*=\s*"?([^";]+)"?/i);
  return basicMatch?.[1]?.trim() || undefined;
}

export async function fetchAndImportTelegramFile(
  fileId: string,
  overrideFilename?: string
): Promise<{ summary?: SmartImportSummary; resolvedName?: string; error?: string }> {
  const cleanId = fileId.trim();
  if (!TG_FILE_ID_CLIENT_REGEX.test(cleanId)) {
    return { error: 'This Telegram file link is invalid or incomplete.' };
  }

  try {
    const res = await fetch(`/api/get-tg-file?id=${encodeURIComponent(cleanId)}`);
    if (!res.ok) {
      let serverMsg: string | undefined;
      try {
        const errJson = (await res.json()) as { error?: string };
        if (typeof errJson?.error === 'string' && errJson.error.trim()) {
          serverMsg = errJson.error.trim();
        }
      } catch {
        // ignore non-JSON error body
      }
      return {
        error:
          serverMsg ||
          `Could not download file from Telegram (HTTP ${res.status}). Forward it to @PyPathOpenerBot again to get a fresh link.`,
      };
    }

    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length === 0) {
      return { error: 'The Telegram file appears to be empty.' };
    }
    if (bytes.length > MAX_SINGLE_FILE_BYTES) {
      return { error: 'This file exceeds the 12 MB mobile memory limit.' };
    }

    const headerName = extractFilenameFromContentDisposition(
      res.headers.get('content-disposition')
    );
    let candidateName = (overrideFilename?.trim() || headerName || '').trim();

    // If missing or extensionless, inspect the file bytes to classify .ipynb vs .py
    const hasExtension = /\.[A-Za-z0-9]{1,8}$/.test(candidateName);
    if (!candidateName || !hasExtension) {
      const sampleText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      const inferredExt = isJupyterNotebookJsonText(sampleText) ? '.ipynb' : '.py';
      candidateName = candidateName
        ? `${candidateName}${inferredExt}`
        : inferredExt === '.ipynb'
        ? 'telegram_notebook.ipynb'
        : 'telegram_script.py';
    }

    const summary = await importRawBytes(
      candidateName,
      bytes,
      res.headers.get('content-type') || '',
      true
    );
    if (
      summary.errors.length > 0 &&
      summary.notebooks.length === 0 &&
      summary.scripts.length === 0 &&
      summary.datasets.length === 0
    ) {
      return { error: summary.errors[0] };
    }

    return { summary, resolvedName: candidateName };
  } catch {
    return {
      error:
        'Could not reach the Telegram file service right now. Check your connection and try again.',
    };
  }
}

