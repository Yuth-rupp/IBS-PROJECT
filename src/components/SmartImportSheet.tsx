import React, { useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  FileArchive,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Folder,
  Github,
  Globe,
  Link2,
  Loader2,
  Play,
  Send,
  Share2,
  Smartphone,
  Terminal,
  Upload,
} from 'lucide-react';
import { IOSSheet } from './IOSSheet';
import {
  detectAndImportPastedText,
  fetchAndImportUrl,
  fetchGitHubDirectory,
  GitHubContentItem,
  importBrowserFiles,
  IOS_DIRECT_FILES_ACCEPT,
  loadRecentGitHubRepos,
  parseGitHubRepoInput,
  saveRecentGitHubRepo,
  SmartImportSummary,
} from '../lib/smartImport';
import { isJupyterNotebookJsonText } from '../lib/notebookStorage';
import { formatFileSize } from '../lib/workspaceFiles';

export type SmartImportTab = 'telegram' | 'files' | 'paste' | 'github' | 'shortcut';

const TELEGRAM_BOT_HANDLE = '@PyPathOpenerBot';
const TELEGRAM_BOT_URL = 'https://t.me/PyPathOpenerBot';

interface SmartImportSheetProps {
  open: boolean;
  onClose: () => void;
  initialTab?: SmartImportTab;
  onOpenNotebook: (notebookId: string, autoRun?: boolean) => void;
  onOpenScript: (scriptId: string, autoRun?: boolean) => void;
}

export const SmartImportSheet: React.FC<SmartImportSheetProps> = ({
  open,
  onClose,
  initialTab = 'telegram',
  onOpenNotebook,
  onOpenScript,
}) => {
  const [tab, setTab] = useState<SmartImportTab>(initialTab);
  const directInputId = useId();
  const allFilesInputId = useId();
  const [botHandleCopied, setBotHandleCopied] = useState(false);

  // Tab 1: Files & ZIP state
  const [isImportingFiles, setIsImportingFiles] = useState(false);
  const [importSummary, setImportSummary] = useState<SmartImportSummary | null>(null);
  const [copiedDataset, setCopiedDataset] = useState<string | null>(null);

  // Tab 2: Paste / Clipboard state
  const [pastedText, setPastedText] = useState('');
  const [pastedFilename, setPastedFilename] = useState('');
  const [clipboardError, setClipboardError] = useState<string | null>(null);
  const [isPastingImport, setIsPastingImport] = useState(false);

  // Tab 3: GitHub & URL state
  const [urlInput, setUrlInput] = useState('');
  const [recentRepos, setRecentRepos] = useState<string[]>(() => loadRecentGitHubRepos());
  const [isFetchingRemote, setIsFetchingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [repoBrowser, setRepoBrowser] = useState<{
    owner: string;
    repo: string;
    branch?: string;
    path: string;
    items: GitHubContentItem[];
  } | null>(null);
  const [downloadingGitHubPath, setDownloadingGitHubPath] = useState<string | null>(null);

  // Tab 4: Shortcut state
  const [shortcutCopied, setShortcutCopied] = useState(false);

  const shortcutUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://pypath.app/#import=clipboard';
    return `${window.location.origin}/#import=clipboard`;
  }, []);

  const detectedPasteType = useMemo<'notebook' | 'script' | null>(() => {
    if (!pastedText.trim()) return null;
    return isJupyterNotebookJsonText(pastedText) ? 'notebook' : 'script';
  }, [pastedText]);

  const handleClose = () => {
    setRemoteError(null);
    setClipboardError(null);
    onClose();
  };

  const handleCopyBotHandle = async () => {
    try {
      await navigator.clipboard.writeText(TELEGRAM_BOT_HANDLE);
      setBotHandleCopied(true);
      window.setTimeout(() => setBotHandleCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  // --- Tab 1 Handlers ---
  const handleFilesChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setIsImportingFiles(true);
    setImportSummary(null);

    try {
      const summary = await importBrowserFiles(fileList);
      setImportSummary(summary);

      // If user uploaded a single .ipynb with no errors, open it immediately!
      if (
        summary.notebooks.length === 1 &&
        summary.scripts.length === 0 &&
        summary.datasets.length === 0 &&
        summary.errors.length === 0
      ) {
        const nb = summary.notebooks[0];
        onOpenNotebook(nb.id);
        onClose();
      }
    } finally {
      setIsImportingFiles(false);
      e.target.value = '';
    }
  };

  const handleCopySnippet = async (name: string, snippet: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedDataset(name);
      window.setTimeout(() => setCopiedDataset(null), 1800);
    } catch {
      // ignore
    }
  };

  // --- Tab 2 Handlers ---
  const handleReadClipboard = async () => {
    setClipboardError(null);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        setClipboardError(
          'Your browser requires manual paste — tap the text box below and choose Paste.'
        );
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardError('Your clipboard is empty. Copy Python code or .ipynb JSON first.');
        return;
      }
      setPastedText(text);
      if (!pastedFilename.trim()) {
        setPastedFilename(
          isJupyterNotebookJsonText(text) ? 'shared_notebook.ipynb' : 'shared_script.py'
        );
      }
    } catch {
      setClipboardError(
        'Clipboard access was blocked by iOS Safari — tap inside the box below and select Paste.'
      );
    }
  };

  const handleOpenPasted = async () => {
    setClipboardError(null);
    setIsPastingImport(true);
    try {
      const res = await detectAndImportPastedText(pastedText, pastedFilename);
      if (res.error) {
        setClipboardError(res.error);
        return;
      }
      setPastedText('');
      setPastedFilename('');
      if (res.kind === 'notebook' && res.notebook) {
        onOpenNotebook(res.notebook.id);
        onClose();
      } else if (res.kind === 'script' && res.script) {
        onOpenScript(res.script.id, true);
        onClose();
      }
    } finally {
      setIsPastingImport(false);
    }
  };

  // --- Tab 3 Handlers ---
  const browseRepo = async (owner: string, repo: string, path = '', branch?: string) => {
    setRemoteError(null);
    setIsFetchingRemote(true);
    try {
      const res = await fetchGitHubDirectory(owner, repo, path, branch);
      if (res.error || !res.items) {
        setRemoteError(res.error || 'Could not browse repository.');
        return;
      }
      setRepoBrowser({ owner, repo, branch, path, items: res.items });
      setRecentRepos(saveRecentGitHubRepo(`${owner}/${repo}`));
    } finally {
      setIsFetchingRemote(false);
    }
  };

  const handleSubmitUrlOrRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    setRemoteError(null);
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setRemoteError('Paste a direct file URL or a GitHub repo (e.g. owner/repo).');
      return;
    }

    const repoTarget = parseGitHubRepoInput(trimmed);
    if (repoTarget) {
      await browseRepo(repoTarget.owner, repoTarget.repo, repoTarget.path, repoTarget.branch);
      return;
    }

    setIsFetchingRemote(true);
    try {
      const res = await fetchAndImportUrl(trimmed);
      if (res.error || !res.summary) {
        setRemoteError(res.error || 'Could not import from that URL.');
        return;
      }
      const s = res.summary;
      if (s.notebooks.length === 1 && s.scripts.length === 0 && s.datasets.length === 0) {
        onOpenNotebook(s.notebooks[0].id);
        onClose();
      } else if (s.scripts.length === 1 && s.notebooks.length === 0 && s.datasets.length === 0) {
        onOpenScript(s.scripts[0].id, false);
        onClose();
      } else {
        setImportSummary(s);
        setTab('files');
      }
    } finally {
      setIsFetchingRemote(false);
    }
  };

  const handleOpenGitHubFile = async (item: GitHubContentItem) => {
    if (!item.download_url) {
      setRemoteError('This GitHub file does not expose a direct download URL.');
      return;
    }
    setDownloadingGitHubPath(item.path);
    setRemoteError(null);
    try {
      const res = await fetchAndImportUrl(item.download_url, item.name);
      if (res.error || !res.summary) {
        setRemoteError(res.error || 'Could not download file from GitHub.');
        return;
      }
      const s = res.summary;
      if (s.notebooks.length > 0) {
        onOpenNotebook(s.notebooks[0].id);
        onClose();
      } else if (s.scripts.length > 0) {
        onOpenScript(s.scripts[0].id, false);
        onClose();
      } else {
        setImportSummary(s);
        setTab('files');
      }
    } finally {
      setDownloadingGitHubPath(null);
    }
  };

  // --- Tab 4 Handler ---
  const handleCopyShortcutUrl = async () => {
    try {
      await navigator.clipboard.writeText(shortcutUrl);
      setShortcutCopied(true);
      window.setTimeout(() => setShortcutCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const totalImportedCount = importSummary
    ? importSummary.notebooks.length +
      importSummary.scripts.length +
      importSummary.datasets.length
    : 0;

  return (
    <IOSSheet
      open={open}
      onClose={handleClose}
      title="Import Code & Files"
      subtitle="Smart router for .ipynb, .py, .zip & datasets"
      maxWidthClass="max-w-[540px]"
    >
      <div className="space-y-4">
        {/* 5-Tab Compact iOS Segmented Bar (fits cleanly at 375px with zero overflow) */}
        <div
          role="tablist"
          aria-label="Import method"
          className="grid grid-cols-5 p-1 rounded-[12px] bg-[#767680]/[0.12] dark:bg-[#767680]/[0.26] gap-0.5"
        >
          {(
            [
              { value: 'telegram', label: 'Telegram' },
              { value: 'files', label: 'Files' },
              { value: 'paste', label: 'Paste' },
              { value: 'github', label: 'GitHub' },
              { value: 'shortcut', label: 'Shortcut' },
            ] as { value: SmartImportTab; label: string }[]
          ).map((opt) => {
            const active = tab === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(opt.value)}
                className={`min-h-[32px] px-1 rounded-[9px] text-[11.5px] font-semibold tracking-[-0.01em] truncate transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#3A3A3C] text-black dark:text-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]'
                    : 'text-[#6E6E73] dark:text-[#AEAEB2]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* ================= TAB 1: TELEGRAM BOT (NO iCLOUD) ================= */}
        {tab === 'telegram' && (
          <div className="space-y-3.5">
            <div className="rounded-[20px] p-4 bg-white dark:bg-[#242426] border border-black/[0.08] dark:border-white/[0.1] space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-[14px] bg-[#229ED9]/14 text-[#229ED9] dark:text-[#5AC8FA] flex items-center justify-center shrink-0">
                  <Send className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="text-[15px] font-bold text-black dark:text-white leading-snug">
                      Telegram Bot (No iCloud)
                    </h4>
                    <span className="px-2 py-0.5 rounded-full bg-[#34C759]/14 text-[#15803D] dark:text-[#30D158] text-[10.5px] font-bold">
                      Fastest on iPhone
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#6E6E73] dark:text-[#AEAEB2] mt-1 leading-relaxed">
                    Forward any <code className="font-mono text-black dark:text-white">.ipynb</code> or{' '}
                    <code className="font-mono text-black dark:text-white">.py</code> file to{' '}
                    <strong className="text-black dark:text-white">{TELEGRAM_BOT_HANDLE}</strong> in Telegram and tap{' '}
                    <strong className="text-black dark:text-white">Open in PyPath</strong>—zero storage needed.
                  </p>
                </div>
              </div>

              <ol className="space-y-2.5 text-[13px] text-black/85 dark:text-white/90 pt-0.5">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#229ED9]/14 text-[#229ED9] dark:text-[#5AC8FA] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span className="leading-snug">
                    Open your class chat in Telegram and forward any{' '}
                    <code className="font-mono text-[12px]">.ipynb</code> or{' '}
                    <code className="font-mono text-[12px]">.py</code> file to{' '}
                    <strong>{TELEGRAM_BOT_HANDLE}</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#229ED9]/14 text-[#229ED9] dark:text-[#5AC8FA] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span className="leading-snug">
                    Tap the <strong>Open in PyPath</strong> button that the bot replies with.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#229ED9]/14 text-[#229ED9] dark:text-[#5AC8FA] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span className="leading-snug">
                    PyPath automatically saves it offline and launches Notebooks (with Auto-Run) or Code IDE—no{' '}
                    <em>Save to Files</em> or iCloud required.
                  </span>
                </li>
              </ol>

              <div className="space-y-2 pt-1">
                <a
                  href={TELEGRAM_BOT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] px-4 rounded-[14px] bg-[#229ED9] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-xs ios-press"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>Open {TELEGRAM_BOT_HANDLE} in Telegram</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                </a>

                <button
                  type="button"
                  onClick={handleCopyBotHandle}
                  className="w-full min-h-[42px] px-4 rounded-[13px] bg-black/[0.045] dark:bg-white/[0.08] text-black dark:text-white text-[13px] font-semibold flex items-center justify-center gap-2 ios-press cursor-pointer"
                >
                  {botHandleCopied ? (
                    <>
                      <Check className="w-4 h-4 text-[#34C759]" />
                      <span>Copied {TELEGRAM_BOT_HANDLE}!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#6E6E73] dark:text-[#AEAEB2]" />
                      <span>Copy Bot Username ({TELEGRAM_BOT_HANDLE})</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="rounded-[14px] px-3.5 py-2.5 bg-[#007AFF]/8 border border-[#007AFF]/20 flex items-start gap-2 text-[12px] text-[#0B4F9C] dark:text-[#93C5FD]">
              <Link2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">
                Direct raw links also auto-open via{' '}
                <code className="font-mono text-[11px]">?import_url=&lt;url&gt;</code>—great for class syllabi &amp; GitHub notebooks.
              </span>
            </div>
          </div>
        )}

        {/* ================= TAB 2: FILES & ZIP ================= */}
        {tab === 'files' && (
          <div className="space-y-3.5">
            {/* Primary Direct-to-Files Picker (skips iOS Photo Library / Camera menu) */}
            <div className="rounded-[20px] px-4 py-5 bg-white dark:bg-[#242426] border-2 border-dashed border-[#007AFF]/40 text-center space-y-3 overflow-hidden">
              <div className="w-12 h-12 rounded-[15px] bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] flex items-center justify-center mx-auto">
                {isImportingFiles ? (
                  <Loader2 className="w-6 h-6 animate-spin" />
                ) : (
                  <Upload className="w-6 h-6" />
                )}
              </div>

              <div className="space-y-1 px-1">
                <p className="text-[14.5px] font-bold text-black dark:text-white leading-snug break-words">
                  Auto-Route Notebooks, Scripts, ZIP &amp; Data
                </p>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed break-words">
                  Select multiple files or a class <code className="font-mono">.zip</code> folder.{' '}
                  <code className="font-mono">.ipynb</code> opens in Notebooks,{' '}
                  <code className="font-mono">.py</code> mounts for{' '}
                  <code className="font-mono">import</code> &amp; Code IDE, and{' '}
                  <code className="font-mono">.csv/.xlsx</code> mounts at{' '}
                  <code className="font-mono">/</code>.
                </p>
              </div>

              {/* Visually hidden sr-only input triggered natively by <label> (never display:none) */}
              <input
                id={directInputId}
                type="file"
                multiple
                accept={IOS_DIRECT_FILES_ACCEPT}
                onChange={handleFilesChosen}
                className="sr-only"
              />
              <label
                htmlFor={directInputId}
                className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[48px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[14px] font-bold shadow-xs cursor-pointer ios-press"
              >
                <FileArchive className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isImportingFiles
                    ? 'Importing & Unpacking...'
                    : 'Choose .ipynb, .py, .zip, or CSV'}
                </span>
              </label>

              {/* Subtle Secondary Fallback for grayed-out extensions on iOS */}
              <div className="pt-0.5">
                <input
                  id={allFilesInputId}
                  type="file"
                  multiple
                  onChange={handleFilesChosen}
                  className="sr-only"
                />
                <label
                  htmlFor={allFilesInputId}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#6E6E73] dark:text-[#AEAEB2] hover:text-[#007AFF] dark:hover:text-[#64D2FF] cursor-pointer underline underline-offset-2"
                >
                  File grayed out? Open All-Files Picker
                </label>
              </div>
            </div>

            {/* Smart Import Summary Card */}
            {importSummary && (
              <div className="rounded-[18px] p-4 bg-white dark:bg-[#242426] border border-black/[0.08] dark:border-white/[0.1] space-y-3">
                {totalImportedCount > 0 && (
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-[#34C759] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-black dark:text-white leading-snug">
                        Imported{' '}
                        {[
                          importSummary.notebooks.length > 0
                            ? `${importSummary.notebooks.length} ${
                                importSummary.notebooks.length === 1 ? 'notebook' : 'notebooks'
                              }`
                            : null,
                          importSummary.scripts.length > 0
                            ? `${importSummary.scripts.length} ${
                                importSummary.scripts.length === 1 ? 'script' : 'scripts'
                              }`
                            : null,
                          importSummary.datasets.length > 0
                            ? `${importSummary.datasets.length} ${
                                importSummary.datasets.length === 1 ? 'dataset' : 'datasets'
                              }`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                      <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                        Saved permanently in IndexedDB &amp; synced to Python 3.14.
                      </p>
                    </div>
                  </div>
                )}

                {/* Notebooks quick open */}
                {importSummary.notebooks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNotebook(importSummary.notebooks[0].id);
                      onClose();
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#5856D6] text-white text-[13.5px] font-bold flex items-center justify-center gap-2 ios-press"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span className="truncate">
                      Open {importSummary.notebooks[0].title}
                    </span>
                  </button>
                )}

                {/* Scripts quick open */}
                {importSummary.scripts.length > 0 && (
                  <div className="space-y-1.5">
                    {importSummary.scripts.slice(0, 4).map((sc) => (
                      <div
                        key={sc.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] bg-black/[0.035] dark:bg-white/[0.06]"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Terminal className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
                          <span className="font-mono text-[12px] font-semibold text-black dark:text-white truncate">
                            {sc.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenScript(sc.id, false);
                            onClose();
                          }}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#007AFF] text-white text-[11.5px] font-bold ios-press"
                        >
                          <span>Open in Code IDE</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Datasets quick copy snippet */}
                {importSummary.datasets.length > 0 && (
                  <div className="space-y-1.5">
                    {importSummary.datasets.slice(0, 5).map((ds) => {
                      const isCopied = copiedDataset === ds.name;
                      return (
                        <div
                          key={ds.name}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[12px] bg-black/[0.035] dark:bg-white/[0.06]"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <FileSpreadsheet className="w-3.5 h-3.5 text-[#34C759] shrink-0" />
                            <span className="font-mono text-[12px] font-semibold text-black dark:text-white truncate">
                              /{ds.name}
                            </span>
                            <span className="text-[10.5px] text-[#8E8E93] shrink-0">
                              {formatFileSize(ds.size)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopySnippet(ds.name, ds.snippet)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] text-[11px] font-bold ios-press"
                          >
                            {isCopied ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>
                              {isCopied
                                ? 'Copied!'
                                : /\.csv$/i.test(ds.name)
                                ? 'Copy pd.read_csv(...)'
                                : 'Copy read snippet'}
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {importSummary.errors.length > 0 && (
                  <div className="rounded-[12px] p-3 bg-[#FF3B30]/10 border border-[#FF3B30]/25 space-y-1 text-[12px] text-[#B42318] dark:text-[#FF8A80]">
                    {importSummary.errors.map((err, i) => (
                      <p key={i} className="leading-snug">
                        {err}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: PASTE / CLIPBOARD ================= */}
        {tab === 'paste' && (
          <div className="space-y-3.5">
            <button
              type="button"
              onClick={handleReadClipboard}
              className="w-full min-h-[48px] px-4 rounded-[14px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 border border-[#007AFF]/30 text-[#007AFF] dark:text-[#64D2FF] text-[14px] font-bold flex items-center justify-center gap-2 ios-press"
            >
              <ClipboardPaste className="w-4.5 h-4.5" />
              <span>Paste from Clipboard</span>
            </button>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
                  Python Code or .ipynb JSON
                </span>
                {detectedPasteType && (
                  <span
                    className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                      detectedPasteType === 'notebook'
                        ? 'bg-[#5856D6]/14 text-[#5856D6] dark:text-[#A5A3FF]'
                        : 'bg-[#34C759]/14 text-[#15803D] dark:text-[#30D158]'
                    }`}
                  >
                    Detected: {detectedPasteType === 'notebook' ? 'Jupyter .ipynb' : 'Python .py'}
                  </span>
                )}
              </div>

              <textarea
                value={pastedText}
                onChange={(e) => {
                  const val = e.target.value;
                  setPastedText(val);
                  if (!pastedFilename.trim() && val.trim()) {
                    setPastedFilename(
                      isJupyterNotebookJsonText(val)
                        ? 'pasted_notebook.ipynb'
                        : 'pasted_script.py'
                    );
                  }
                }}
                rows={7}
                placeholder={'Paste raw Python code or Jupyter .ipynb JSON here...\n(Zero Files app needed!)'}
                className="w-full rounded-[14px] p-3 bg-white dark:bg-[#242426] border border-black/10 dark:border-white/12 font-mono text-[16px] sm:text-[13px] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] px-0.5 block">
                Filename
              </label>
              <input
                type="text"
                value={pastedFilename}
                onChange={(e) => setPastedFilename(e.target.value)}
                placeholder={
                  detectedPasteType === 'notebook' ? 'notebook.ipynb' : 'script.py'
                }
                className="w-full min-h-[44px] px-3.5 rounded-[14px] bg-white dark:bg-[#242426] border border-black/10 dark:border-white/12 font-mono text-[16px] sm:text-[13.5px] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
              />
            </div>

            {clipboardError && (
              <div className="rounded-[13px] p-3 bg-[#FF9500]/12 border border-[#FF9500]/30 flex items-start gap-2 text-[12.5px] text-[#9A5200] dark:text-[#FFD60A]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-snug">{clipboardError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={!pastedText.trim() || isPastingImport}
              onClick={handleOpenPasted}
              className="w-full min-h-[48px] rounded-[14px] bg-[#34C759] dark:bg-[#30D158] text-white text-[14.5px] font-bold flex items-center justify-center gap-2 shadow-xs disabled:opacity-45 ios-press"
            >
              {isPastingImport ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>Open &amp; Run</span>
            </button>
          </div>
        )}

        {/* ================= TAB 4: GITHUB & URL ================= */}
        {tab === 'github' && (
          <div className="space-y-3.5">
            <form onSubmit={handleSubmitUrlOrRepo} className="space-y-2.5">
              <div className="space-y-1">
                <label className="text-[11.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] px-0.5 block">
                  GitHub Repo or Direct File URL
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="owner/repo or https://github.com/.../file.ipynb"
                    className="w-full min-h-[46px] pl-10 pr-3.5 rounded-[14px] bg-white dark:bg-[#242426] border border-black/10 dark:border-white/12 text-[16px] sm:text-[13.5px] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                  />
                </div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D] px-0.5">
                  Auto-converts <code className="font-mono">github.com/.../blob/...</code> to raw links, or browses public repos in 1 tap.
                </p>
              </div>

              <button
                type="submit"
                disabled={isFetchingRemote}
                className="w-full min-h-[46px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[14px] font-bold flex items-center justify-center gap-2 disabled:opacity-55 ios-press"
              >
                {isFetchingRemote ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Github className="w-4 h-4" />
                )}
                <span>{isFetchingRemote ? 'Loading...' : 'Browse Repo / Fetch File'}</span>
              </button>
            </form>

            {/* Recent Repositories */}
            {recentRepos.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#8E8E93] px-0.5">
                  Recent Public Repos
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {recentRepos.map((repoStr) => (
                    <button
                      key={repoStr}
                      type="button"
                      onClick={() => {
                        setUrlInput(repoStr);
                        const [o, r] = repoStr.split('/');
                        if (o && r) void browseRepo(o, r, '');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white dark:bg-[#242426] border border-black/[0.08] dark:border-white/[0.1] text-[12px] font-mono font-semibold text-black dark:text-white ios-press"
                    >
                      <Github className="w-3 h-3 text-[#6E6E73]" />
                      <span>{repoStr}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {remoteError && (
              <div className="rounded-[14px] p-3 bg-[#FF3B30]/10 border border-[#FF3B30]/25 flex items-start gap-2 text-[12.5px] text-[#B42318] dark:text-[#FF8A80]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-snug">{remoteError}</span>
              </div>
            )}

            {/* Built-in iOS GitHub Folder Browser */}
            {repoBrowser && (
              <div className="rounded-[18px] overflow-hidden bg-white dark:bg-[#242426] border border-black/[0.08] dark:border-white/[0.1]">
                <div className="px-3.5 py-2.5 bg-[#F8F8FA] dark:bg-[#2C2C2E] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    {repoBrowser.path && (
                      <button
                        type="button"
                        onClick={() => {
                          const parent = repoBrowser.path.split('/').slice(0, -1).join('/');
                          void browseRepo(
                            repoBrowser.owner,
                            repoBrowser.repo,
                            parent,
                            repoBrowser.branch
                          );
                        }}
                        className="w-7 h-7 rounded-full bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center text-black dark:text-white shrink-0"
                        aria-label="Up one folder"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="font-mono text-[12px] font-bold text-black dark:text-white truncate">
                      {repoBrowser.owner}/{repoBrowser.repo}
                      {repoBrowser.path ? `/${repoBrowser.path}` : ''}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#8E8E93] shrink-0">
                    {repoBrowser.items.length} items
                  </span>
                </div>

                {repoBrowser.items.length === 0 ? (
                  <div className="p-5 text-center text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                    No folders, .ipynb, .py, or CSV/JSON files in this directory.
                  </div>
                ) : (
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07] max-h-[280px] overflow-y-auto">
                    {repoBrowser.items.map((item) => {
                      const isDownloading = downloadingGitHubPath === item.path;
                      return (
                        <button
                          key={item.path}
                          type="button"
                          disabled={isDownloading}
                          onClick={() => {
                            if (item.type === 'dir') {
                              void browseRepo(
                                repoBrowser.owner,
                                repoBrowser.repo,
                                item.path,
                                repoBrowser.branch
                              );
                            } else {
                              void handleOpenGitHubFile(item);
                            }
                          }}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.type === 'dir' ? (
                              <Folder className="w-4 h-4 text-[#007AFF] shrink-0" />
                            ) : item.name.endsWith('.ipynb') ? (
                              <BookOpen className="w-4 h-4 text-[#5856D6] shrink-0" />
                            ) : item.name.endsWith('.py') ? (
                              <FileCode2 className="w-4 h-4 text-[#34C759] shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-[#FF9500] shrink-0" />
                            )}
                            <span className="font-mono text-[12.5px] font-semibold text-black dark:text-white truncate">
                              {item.name}
                            </span>
                          </div>

                          <div className="shrink-0 flex items-center gap-1.5">
                            {item.type === 'file' && item.size > 0 && (
                              <span className="text-[10.5px] text-[#8E8E93]">
                                {formatFileSize(item.size)}
                              </span>
                            )}
                            {isDownloading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#007AFF]" />
                            ) : (
                              <span className="text-[11px] font-bold text-[#007AFF] dark:text-[#64D2FF]">
                                {item.type === 'dir' ? 'Open' : 'Import'}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 4: 2-TAP iPHONE SHORTCUT ================= */}
        {tab === 'shortcut' && (
          <div className="space-y-3.5">
            <div className="rounded-[18px] p-4 bg-white dark:bg-[#242426] border border-black/[0.08] dark:border-white/[0.1] space-y-3">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-[12px] bg-[#5856D6]/14 text-[#5856D6] dark:text-[#A5A3FF] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h4 className="text-[14.5px] font-bold text-black dark:text-white">
                    Open .ipynb &amp; .py straight from Telegram, Classroom, or Mail
                  </h4>
                  <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-snug">
                    One-time 30-second Apple Shortcuts setup — never hunt inside the Files app again.
                  </p>
                </div>
              </div>

              <ol className="space-y-2.5 text-[13px] text-black/85 dark:text-white/90">
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span className="leading-snug">
                    Open Apple <strong>Shortcuts</strong> → tap <strong>+</strong> → tap the info icon and enable{' '}
                    <strong>Show in Share Sheet</strong> (allow <em>Files &amp; Text</em>).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span className="leading-snug">
                    Add action <strong>Get Text from Input</strong>, then add{' '}
                    <strong>Copy to Clipboard</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span className="leading-snug">
                    Add action <strong>Open URLs</strong> and paste your personal PyPath Shortcut URL below.
                  </span>
                </li>
              </ol>

              <div className="rounded-[12px] px-3 py-2 bg-[#F2F2F7] dark:bg-[#1C1C1E] border border-black/[0.06] dark:border-white/[0.08] font-mono text-[11.5px] text-[#3A3A3C] dark:text-[#D1D1D6] break-all">
                {shortcutUrl}
              </div>

              <button
                type="button"
                onClick={handleCopyShortcutUrl}
                className="w-full min-h-[46px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[14px] font-bold flex items-center justify-center gap-2 shadow-xs ios-press"
              >
                {shortcutCopied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Copied Shortcut URL!</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    <span>Copy My Shortcut URL</span>
                  </>
                )}
              </button>
            </div>

            <div className="rounded-[14px] px-3.5 py-2.5 bg-[#34C759]/10 border border-[#34C759]/25 flex items-start gap-2 text-[12px] text-[#14532D] dark:text-[#A7F3D0]">
              <Share2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-snug">
                Whenever you share a teacher&apos;s file to your Shortcut, PyPath opens with a 1-tap{' '}
                <strong>Shared file ready — Tap to Import &amp; Run</strong> banner.
              </span>
            </div>
          </div>
        )}
      </div>
    </IOSSheet>
  );
};
