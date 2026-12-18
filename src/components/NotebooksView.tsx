import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Braces,
  Check,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Edit3,
  Eraser,
  Eye,
  FileCode2,
  FolderOpen,
  ListTree,
  Loader2,
  Play,
  PlayCircle,
  Plus,
  RotateCcw,
  RotateCw,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CustomModule,
  ModuleId,
  NotebookCell,
  NotebookDocument,
  TutorContext,
} from '../types';
import {
  buildNotebookTextSummary,
  computeLiveVsSavedDiff,
  createBlankNotebook,
  deleteUserNotebookById,
  exportNotebookToIpynbJson,
  getActiveNotebookId,
  getAllNotebooks,
  isNotebooksHydrated,
  saveNotebookImmediate,
  setActiveNotebookId,
  subscribeNotebooks,
} from '../lib/notebookStorage';
import { downloadTextFile } from '../lib/scriptStorage';
import { generateCustomModuleFromNotebook } from '../lib/aiServices';
import {
  prewarmPython,
  resetPythonNamespace,
  restartKernel,
  runPython,
  stopExecution,
} from '../lib/pythonWorker';
import { PythonStatusPill } from './PythonStatusPill';
import { PythonCodeEditor } from './PythonCodeEditor';
import {
  DataFrameCard,
  MatplotlibPlotCard,
  PythonInputSheet,
  TracebackErrorCard,
  WasmNoticeCard,
} from './RichOutputCards';
import {
  extractNotebookHeadings,
  MarkdownCellRenderer,
} from './MarkdownCellRenderer';
import { FilesDrawerSheet } from './FilesDrawerSheet';
import { VariablesInspectorSheet } from './VariablesInspectorSheet';

interface NotebooksViewProps {
  nextCustomModuleId: ModuleId;
  onImportCustomModule: (customModule: CustomModule) => void;
  onAskTutor: (ctx: TutorContext) => void;
  onOpenCodeIDE?: () => void;
  onOpenSmartImport?: () => void;
  selectedNotebookRequest?: { notebookId: string; autoRun?: boolean; nonce: number } | null;
}

const AUTO_RUN_PREF_KEY = 'pypath_nb_autorun_v1';

export const NotebooksView: React.FC<NotebooksViewProps> = ({
  nextCustomModuleId,
  onImportCustomModule,
  onAskTutor,
  onOpenCodeIDE,
  onOpenSmartImport,
  selectedNotebookRequest,
}) => {
  const [notebooks, setNotebooks] = useState<NotebookDocument[]>(() => getAllNotebooks());
  const [isHydrated, setIsHydrated] = useState<boolean>(() => isNotebooksHydrated());
  const [activeId, setActiveId] = useState<string | null>(() => getActiveNotebookId());

  // Refs for immediate Safari-safe persistence (visibilitychange / pagehide / before & after Run)
  const latestNotebooksRef = useRef<NotebookDocument[]>(notebooks);
  const activeIdRef = useRef<string | null>(activeId);
  const hydratedRef = useRef<boolean>(isHydrated);
  const dirtyNbIdRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    latestNotebooksRef.current = notebooks;
  }, [notebooks]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    hydratedRef.current = isHydrated;
  }, [isHydrated]);

  // Original sources map for per-cell "Reset"
  const originalSourcesRef = useRef<Record<string, string>>({});
  useEffect(() => {
    for (const nb of notebooks) {
      for (const c of nb.cells) {
        if (originalSourcesRef.current[c.id] === undefined) {
          originalSourcesRef.current[c.id] = c.source;
        }
      }
    }
  }, [notebooks]);

  // Toolbar toggles & run-all state
  const [autoRunOnOpen, setAutoRunOnOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTO_RUN_PREF_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [continueOnError, setContinueOnError] = useState(true);
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [runProgress, setRunProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const [runningCellId, setRunningCellId] = useState<string | null>(null);
  const [streamedCellStdout, setStreamedCellStdout] = useState<Record<string, string>>({});
  const [editingMarkdownIds, setEditingMarkdownIds] = useState<Record<string, boolean>>({});
  const [expandedDiffIds, setExpandedDiffIds] = useState<Record<string, boolean>>({});
  const [copiedCellId, setCopiedCellId] = useState<string | null>(null);
  const [tocOpen, setTocOpen] = useState(true);

  // Interactive input() sheet state (for single manual cell runs)
  const [pendingInput, setPendingInput] = useState<{
    cellId: string;
    prompt: string;
    inputs: string[];
  } | null>(null);

  // Drawers & alerts
  const [filesOpen, setFilesOpen] = useState(false);
  const [varsOpen, setVarsOpen] = useState(false);

  // AI Study Pack generation
  const [isGeneratingPack, setIsGeneratingPack] = useState(false);
  const [packError, setPackError] = useState<string | null>(null);

  const cancelRunAllRef = useRef(false);
  const autoRanNotebookIdsRef = useRef<Set<string>>(new Set());
  const execCounterRef = useRef(1);

  useEffect(() => {
    prewarmPython();
  }, []);

  const flushNotebookImmediate = useCallback((overrideDoc?: NotebookDocument) => {
    if (!hydratedRef.current) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const targetId = overrideDoc?.id ?? dirtyNbIdRef.current ?? activeIdRef.current;
    dirtyNbIdRef.current = null;
    const doc =
      overrideDoc ??
      (targetId ? latestNotebooksRef.current.find((n) => n.id === targetId) : undefined);
    if (doc) {
      void saveNotebookImmediate(doc);
    }
  }, []);

  // Live subscription to IndexedDB notebooks (hydration + Smart Import + Settings restore)
  useEffect(() => {
    return subscribeNotebooks((nextList, hydrated) => {
      setIsHydrated(hydrated);
      hydratedRef.current = hydrated;

      if (!dirtyNbIdRef.current) {
        setNotebooks(nextList);
        latestNotebooksRef.current = nextList;
      }

      if (hydrated) {
        setActiveId((prev) => {
          const preferred = prev ?? getActiveNotebookId();
          if (preferred && nextList.some((n) => n.id === preferred)) {
            return preferred;
          }
          const fallback = nextList[0]?.id ?? null;
          setActiveNotebookId(fallback);
          return fallback;
        });
      }
    });
  }, []);

  // iPhone Safari-safe immediate flush on visibilitychange, pagehide, and unmount
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && dirtyNbIdRef.current) {
        flushNotebookImmediate();
      }
    };
    const onPageHide = () => {
      if (dirtyNbIdRef.current) {
        flushNotebookImmediate();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      if (dirtyNbIdRef.current) {
        flushNotebookImmediate();
      }
    };
  }, [flushNotebookImmediate]);

  // Select newly imported notebook immediately when requested from Smart Import / Telegram / URL
  const handledNbNonceRef = useRef<number>(0);
  const [pendingAutoRunNbId, setPendingAutoRunNbId] = useState<string | null>(null);
  useEffect(() => {
    if (
      !isHydrated ||
      !selectedNotebookRequest ||
      selectedNotebookRequest.nonce === handledNbNonceRef.current
    ) {
      return;
    }
    const found = notebooks.find((n) => n.id === selectedNotebookRequest.notebookId);
    if (found) {
      handledNbNonceRef.current = selectedNotebookRequest.nonce;
      setActiveId(found.id);
      setActiveNotebookId(found.id);
      setPackError(null);
      if (selectedNotebookRequest.autoRun) {
        autoRanNotebookIdsRef.current.add(found.id);
        setPendingAutoRunNbId(found.id);
      }
    }
  }, [selectedNotebookRequest, notebooks, isHydrated]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_RUN_PREF_KEY, String(autoRunOnOpen));
    } catch {
      // ignore
    }
  }, [autoRunOnOpen]);

  const activeNotebook = useMemo(() => {
    if (!activeId) return notebooks[0] ?? null;
    return notebooks.find((n) => n.id === activeId) ?? notebooks[0] ?? null;
  }, [notebooks, activeId]);

  useEffect(() => {
    if (!isHydrated) return;
    setActiveNotebookId(activeNotebook?.id ?? null);
  }, [activeNotebook?.id, isHydrated]);

  const headings = useMemo(
    () => (activeNotebook ? extractNotebookHeadings(activeNotebook.cells) : []),
    [activeNotebook]
  );

  const scheduleNotebookDebouncedSave = useCallback((doc: NotebookDocument) => {
    if (!hydratedRef.current) return;
    dirtyNbIdRef.current = doc.id;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      const latest = latestNotebooksRef.current.find((n) => n.id === doc.id);
      dirtyNbIdRef.current = null;
      if (latest && hydratedRef.current) {
        void saveNotebookImmediate(latest);
      }
    }, 250);
  }, []);

  const updateActiveNotebookImmediate = useCallback(
    (updater: (nb: NotebookDocument) => NotebookDocument) => {
      if (!hydratedRef.current) return;
      const targetId = activeIdRef.current;
      if (!targetId) return;
      let updatedDoc: NotebookDocument | undefined;
      const next = latestNotebooksRef.current.map((nb) => {
        if (nb.id !== targetId) return nb;
        updatedDoc = updater(nb);
        return updatedDoc;
      });
      latestNotebooksRef.current = next;
      setNotebooks(next);
      if (updatedDoc) {
        flushNotebookImmediate(updatedDoc);
      }
    },
    [flushNotebookImmediate]
  );

  const updateCell = useCallback(
    (cellId: string, patch: Partial<NotebookCell>, immediate = false, targetNbId?: string) => {
      if (!hydratedRef.current) return;
      const nbId = targetNbId ?? activeIdRef.current;
      if (!nbId) return;

      let updatedDoc: NotebookDocument | undefined;
      const next = latestNotebooksRef.current.map((nb) => {
        if (nb.id !== nbId) return nb;
        updatedDoc = {
          ...nb,
          updatedAt: Date.now(),
          cells: nb.cells.map((c) => (c.id === cellId ? { ...c, ...patch } : c)),
        };
        return updatedDoc;
      });
      latestNotebooksRef.current = next;
      setNotebooks(next);

      if (updatedDoc) {
        if (immediate) {
          flushNotebookImmediate(updatedDoc);
        } else {
          scheduleNotebookDebouncedSave(updatedDoc);
        }
      }
    },
    [flushNotebookImmediate, scheduleNotebookDebouncedSave]
  );

  const runSingleCell = useCallback(
    async (
      cell: NotebookCell,
      opts?: { autoInput?: boolean; suppliedInputs?: string[]; notebookId?: string }
    ): Promise<{ hadError: boolean; stopped: boolean }> => {
      if (cell.cellType !== 'code') return { hadError: false, stopped: false };
      const targetNbId = opts?.notebookId ?? activeIdRef.current ?? undefined;

      // Flush latest source code immediately BEFORE executing
      if (dirtyNbIdRef.current) {
        flushNotebookImmediate();
      }

      // Always read freshest cell source from latestNotebooksRef
      const latestNb = targetNbId
        ? latestNotebooksRef.current.find((n) => n.id === targetNbId)
        : undefined;
      const latestCell = latestNb?.cells.find((c) => c.id === cell.id) ?? cell;

      setRunningCellId(latestCell.id);
      setStreamedCellStdout((prev) => ({ ...prev, [latestCell.id]: '' }));

      const res = await runPython(latestCell.source, {
        persistent: true,
        autoInput: Boolean(opts?.autoInput),
        suppliedInputs: opts?.suppliedInputs ?? [],
        onStream: (stream, text) => {
          if (stream === 'stdout') {
            setStreamedCellStdout((prev) => ({
              ...prev,
              [latestCell.id]: (prev[latestCell.id] || '') + text,
            }));
          }
        },
      });

      setRunningCellId(null);

      if (res.inputPrompt && !opts?.autoInput) {
        setPendingInput({
          cellId: latestCell.id,
          prompt: res.inputPrompt,
          inputs: opts?.suppliedInputs ?? [],
        });
        updateCell(latestCell.id, { liveResult: res }, true, targetNbId);
        return { hadError: false, stopped: false };
      }

      const nextCount = execCounterRef.current++;
      // Immediately persist executionCount + liveResult (stdout, DataFrames, base64 figures) to IndexedDB!
      updateCell(
        latestCell.id,
        {
          executionCount: nextCount,
          liveResult: res,
        },
        true,
        targetNbId
      );

      return {
        hadError: Boolean(res.error && !res.stopped),
        stopped: Boolean(res.stopped),
      };
    },
    [flushNotebookImmediate, updateCell]
  );

  const runAllCells = useCallback(
    async (targetNb: NotebookDocument, resetFirst = false) => {
      const codeCells = targetNb.cells.filter((c) => c.cellType === 'code');
      if (codeCells.length === 0) return;

      cancelRunAllRef.current = false;
      setIsRunningAll(true);
      setRunProgress({ current: 0, total: codeCells.length });

      if (resetFirst) {
        execCounterRef.current = 1;
        await resetPythonNamespace();
        let clearedDoc: NotebookDocument | undefined;
        const next = latestNotebooksRef.current.map((nb) => {
          if (nb.id !== targetNb.id) return nb;
          clearedDoc = {
            ...nb,
            updatedAt: Date.now(),
            cells: nb.cells.map((c) => ({
              ...c,
              liveResult: undefined,
              executionCount: null,
            })),
          };
          return clearedDoc;
        });
        latestNotebooksRef.current = next;
        setNotebooks(next);
        if (clearedDoc) flushNotebookImmediate(clearedDoc);
      }

      for (let i = 0; i < codeCells.length; i++) {
        if (cancelRunAllRef.current) break;
        setRunProgress({ current: i + 1, total: codeCells.length });
        const { hadError, stopped } = await runSingleCell(codeCells[i], {
          autoInput: true,
          notebookId: targetNb.id,
        });
        if (stopped || (hadError && !continueOnError)) {
          break;
        }
      }

      setIsRunningAll(false);
      setRunProgress(null);
    },
    [continueOnError, flushNotebookImmediate, runSingleCell]
  );

  // Explicit auto-run for notebooks opened via Telegram Bot or ?import_url links
  useEffect(() => {
    if (!isHydrated || !pendingAutoRunNbId) return;
    const target = notebooks.find((n) => n.id === pendingAutoRunNbId);
    if (!target) return;
    setPendingAutoRunNbId(null);
    void runAllCells(target, false);
  }, [isHydrated, pendingAutoRunNbId, notebooks, runAllCells]);

  // Auto-run lightweight notebooks on open ONLY if they don't already have restored live outputs
  useEffect(() => {
    if (!isHydrated || !activeNotebook || !autoRunOnOpen || activeNotebook.isHeavy) return;
    if (autoRanNotebookIdsRef.current.has(activeNotebook.id)) return;
    const alreadyHasLiveOutput = activeNotebook.cells.some(
      (c) => c.cellType === 'code' && Boolean(c.liveResult)
    );
    autoRanNotebookIdsRef.current.add(activeNotebook.id);
    if (alreadyHasLiveOutput) return;

    const timer = window.setTimeout(() => {
      void runAllCells(activeNotebook, false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isHydrated, activeNotebook, autoRunOnOpen, runAllCells]);

  const handleStopAll = () => {
    cancelRunAllRef.current = true;
    stopExecution('Execution stopped by user');
    setIsRunningAll(false);
    setRunningCellId(null);
    setRunProgress(null);
  };

  const handleClearOutputs = () => {
    setStreamedCellStdout({});
    updateActiveNotebookImmediate((nb) => ({
      ...nb,
      updatedAt: Date.now(),
      cells: nb.cells.map((c) => ({
        ...c,
        liveResult: undefined,
        executionCount: null,
      })),
    }));
  };

  const handleSelectNotebook = (nbId: string) => {
    if (dirtyNbIdRef.current) {
      flushNotebookImmediate();
    }
    setActiveId(nbId);
    setActiveNotebookId(nbId);
    setPackError(null);
  };

  const handleDeleteNotebook = (id: string) => {
    if (!isHydrated) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (dirtyNbIdRef.current === id) {
      dirtyNbIdRef.current = null;
    }

    const remaining = notebooks.filter((n) => n.id !== id);
    const nextActiveId = activeId === id ? remaining[0]?.id ?? null : activeId;
    setNotebooks(remaining);
    latestNotebooksRef.current = remaining;
    setActiveId(nextActiveId);
    setActiveNotebookId(nextActiveId);
    void deleteUserNotebookById(id);
  };

  const handleCreateNewNotebook = async () => {
    if (!isHydrated) return;
    if (dirtyNbIdRef.current) {
      flushNotebookImmediate();
    }
    const created = await createBlankNotebook(`Notebook ${notebooks.length + 1}`);
    setActiveId(created.id);
    setActiveNotebookId(created.id);
    setPackError(null);
  };

  const handleAddCell = (cellType: 'code' | 'markdown') => {
    const newCell: NotebookCell = {
      id: `cell-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      cellType,
      source:
        cellType === 'code'
          ? '# New Python 3.14 cell\nprint("Ready!")'
          : '## New Note\nWrite markdown notes or formulas here.',
      executionCount: null,
    };
    originalSourcesRef.current[newCell.id] = newCell.source;
    updateActiveNotebookImmediate((nb) => ({
      ...nb,
      updatedAt: Date.now(),
      cells: [...nb.cells, newCell],
    }));
    if (cellType === 'markdown') {
      setEditingMarkdownIds((prev) => ({ ...prev, [newCell.id]: true }));
    }
  };

  const handleDeleteCell = (cellId: string) => {
    updateActiveNotebookImmediate((nb) => ({
      ...nb,
      updatedAt: Date.now(),
      cells: nb.cells.filter((c) => c.id !== cellId),
    }));
  };

  const handleDownloadNotebook = () => {
    if (!activeNotebook) return;
    const json = exportNotebookToIpynbJson(activeNotebook);
    downloadTextFile(activeNotebook.filename, json, 'application/x-ipynb+json');
  };

  const handleGenerateStudyPack = async () => {
    if (!activeNotebook || isGeneratingPack) return;
    setPackError(null);
    setIsGeneratingPack(true);

    try {
      const markdownCount = activeNotebook.cells.filter(
        (c) => c.cellType === 'markdown'
      ).length;
      const codeCount = activeNotebook.cells.filter((c) => c.cellType === 'code').length;
      const res = await generateCustomModuleFromNotebook(
        {
          filename: activeNotebook.filename,
          markdownCount,
          codeCount,
          cellsSummary: buildNotebookTextSummary(activeNotebook),
        },
        nextCustomModuleId
      );

      if (!res.ok) {
        setPackError(res.error);
        return;
      }

      onImportCustomModule(res.customModule);
    } catch {
      setPackError(
        'AI Study Pack Builder is unavailable right now. You can still run all cells locally.'
      );
    } finally {
      setIsGeneratingPack(false);
    }
  };

  const handleCopyCode = async (cellId: string, source: string) => {
    try {
      await navigator.clipboard.writeText(source);
      setCopiedCellId(cellId);
      window.setTimeout(() => setCopiedCellId(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleInputSubmit = async (val: string) => {
    if (!pendingInput || !activeNotebook) return;
    const cell = activeNotebook.cells.find((c) => c.id === pendingInput.cellId);
    const nextInputs = [...pendingInput.inputs, val];
    setPendingInput(null);
    if (cell) {
      await runSingleCell(cell, {
        autoInput: false,
        suppliedInputs: nextInputs,
        notebookId: activeNotebook.id,
      });
    }
  };

  const hasAnyLiveResult = Boolean(
    activeNotebook?.cells.some((c) => c.cellType === 'code' && c.liveResult)
  );

  return (
    <div className="space-y-4 max-w-full">
      {/* Notebook Library Bar */}
      <div className="rounded-[20px] p-3 bg-white dark:bg-[#1C1C1E] border border-black/[0.07] dark:border-white/[0.09] shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PythonStatusPill
            showRestart
            onRestarted={() => {
              execCounterRef.current = 1;
            }}
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenCodeIDE && (
              <button
                type="button"
                onClick={onOpenCodeIDE}
                className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-black dark:text-white text-[12px] font-semibold ios-press"
              >
                <Terminal className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#64D2FF]" />
                <span>Code IDE</span>
              </button>
            )}

            {onOpenSmartImport && (
              <button
                type="button"
                onClick={onOpenSmartImport}
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[34px] rounded-full bg-[#007AFF] text-white text-[12px] font-bold shadow-xs ios-press"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Notebook Selector Pills (only shown once user uploads or creates a notebook) */}
        {notebooks.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar h-scroll-contain pt-0.5">
            {notebooks.map((nb) => {
              const isActive = nb.id === activeNotebook?.id;
              return (
                <div
                  key={nb.id}
                  className={`inline-flex items-center rounded-full shrink-0 border transition-colors ${
                    isActive
                      ? 'bg-[#5856D6] text-white border-transparent shadow-xs'
                      : 'bg-black/[0.04] dark:bg-white/[0.07] text-[#3A3A3C] dark:text-[#E5E5EA] border-black/[0.05] dark:border-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectNotebook(nb.id)}
                    className="inline-flex items-center gap-1.5 pl-3 pr-2 min-h-[34px] text-[12px] font-semibold"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span className="max-w-[180px] truncate">{nb.title}</span>
                    {nb.isHeavy && (
                      <span
                        className={`text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#FF9500]/15 text-[#B85D00] dark:text-[#FFB340]'
                        }`}
                      >
                        DS
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteNotebook(nb.id)}
                    aria-label={`Delete ${nb.title}`}
                    title={`Delete ${nb.title} permanently`}
                    className={`pr-2.5 pl-1 min-h-[34px] flex items-center ${
                      isActive ? 'text-white/80 hover:text-white' : 'text-[#FF3B30]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => void handleCreateNewNotebook()}
              aria-label="New blank notebook"
              className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-[#5856D6] dark:text-[#A5A3FF] text-[12px] font-bold shrink-0 ios-press"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>
        )}
      </div>

      {!isHydrated ? (
        <div className="ios-card p-8 flex flex-col items-center justify-center gap-2 text-[#6E6E73] dark:text-[#98989D]">
          <Loader2 className="w-5 h-5 animate-spin text-[#5856D6]" />
          <p className="text-[13px] font-semibold">Loading your saved notebooks...</p>
        </div>
      ) : !activeNotebook ? (
        /* Clean Fresh-Start Empty State until the user uploads or creates a notebook */
        <div className="ios-card p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-[16px] bg-[#5856D6]/12 text-[#5856D6] dark:text-[#A5A3FF] flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[17px] font-bold text-black dark:text-white">
              Your Notebooks Workspace is Empty
            </h3>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] max-w-[330px] mx-auto leading-relaxed">
              Upload a <code className="font-mono">.ipynb</code> file, forward one to{' '}
              <strong className="text-black dark:text-white">@PyPathOpenerBot</strong> in Telegram, or create a blank notebook to get started.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {onOpenSmartImport && (
              <button
                type="button"
                onClick={onOpenSmartImport}
                className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full bg-[#007AFF] text-white text-[13.5px] font-bold shadow-xs ios-press"
              >
                <Upload className="w-4 h-4" />
                <span>Upload / Import .ipynb</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCreateNewNotebook()}
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full bg-[#5856D6] text-white text-[13.5px] font-bold shadow-xs ios-press"
            >
              <Plus className="w-4 h-4" />
              <span>New Blank Notebook</span>
            </button>
          </div>
          <p className="text-[11.5px] text-[#8E8E93]">
            Want example files to test with? Tap <strong>Load Optional Sample Files</strong> in Settings.
          </p>
        </div>
      ) : (
        <>
          {/* Sticky iOS Notebook Toolbar (sticks cleanly to top of inner scroll container) */}
          <div className="sticky top-0 z-20 rounded-[18px] p-2.5 liquid-glass border border-black/[0.08] dark:border-white/[0.12] shadow-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {isRunningAll || runningCellId ? (
                  <button
                    type="button"
                    onClick={handleStopAll}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[34px] rounded-full bg-[#FF3B30] text-white text-[12px] font-bold shadow-xs ios-press"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void runAllCells(activeNotebook, false)}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[34px] rounded-full bg-[#34C759] dark:bg-[#30D158] text-white text-[12px] font-bold shadow-xs ios-press"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>Run All</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isRunningAll}
                  onClick={async () => {
                    await restartKernel();
                    window.setTimeout(() => {
                      void runAllCells(activeNotebook, true);
                    }, 120);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-black dark:text-white text-[11.5px] font-semibold disabled:opacity-50 ios-press"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#64D2FF]" />
                  <span>Restart &amp; Run</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearOutputs}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-black dark:text-white text-[11.5px] font-semibold ios-press"
                >
                  <Eraser className="w-3.5 h-3.5 text-[#8E8E93]" />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilesOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-black dark:text-white text-[11.5px] font-semibold ios-press"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#64D2FF]" />
                  <span>Files</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVarsOpen(true)}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-black dark:text-white text-[11.5px] font-semibold ios-press"
                >
                  <Braces className="w-3.5 h-3.5 text-[#34C759]" />
                  <span>Vars</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadNotebook}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-black dark:text-white text-[11.5px] font-semibold ios-press"
                  title="Download .ipynb with updated live outputs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">.ipynb</span>
                </button>
                <button
                  type="button"
                  disabled={isGeneratingPack}
                  onClick={handleGenerateStudyPack}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-full bg-[#5856D6]/14 text-[#5856D6] dark:text-[#B8B6FF] text-[11.5px] font-bold disabled:opacity-60 ios-press"
                >
                  {isGeneratingPack ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Study Pack</span>
                </button>
              </div>
            </div>

            {/* Second compact row: Auto-Run on Open + Continue on Error toggles + TOC */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/[0.06] dark:border-white/[0.08] text-[11px]">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[#3A3A3C] dark:text-[#D1D1D6]">
                  <input
                    type="checkbox"
                    checked={autoRunOnOpen}
                    onChange={(e) => setAutoRunOnOpen(e.target.checked)}
                    className="accent-[#007AFF] rounded"
                  />
                  <span>Auto-Run on Open</span>
                </label>

                <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[#3A3A3C] dark:text-[#D1D1D6]">
                  <input
                    type="checkbox"
                    checked={continueOnError}
                    onChange={(e) => setContinueOnError(e.target.checked)}
                    className="accent-[#007AFF] rounded"
                  />
                  <span>Continue on Error</span>
                </label>
              </div>

              {headings.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTocOpen((v) => !v)}
                  className="hidden lg:inline-flex items-center gap-1 font-semibold text-[#007AFF] dark:text-[#64D2FF]"
                >
                  <ListTree className="w-3.5 h-3.5" />
                  <span>{tocOpen ? 'Hide Outline' : 'Outline'}</span>
                </button>
              )}
            </div>

            {/* Live Run-All Progress Bar */}
            {runProgress && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#007AFF] dark:text-[#64D2FF]">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Running cell {runProgress.current} of {runProgress.total}...
                  </span>
                  <span className="font-mono">
                    {Math.round((runProgress.current / runProgress.total) * 100)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-black/[0.08] dark:bg-white/[0.12] overflow-hidden">
                  <div
                    className="h-full bg-[#007AFF] dark:bg-[#64D2FF] transition-all duration-150"
                    style={{
                      width: `${Math.round((runProgress.current / runProgress.total) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {packError && (
            <div className="rounded-[14px] px-3.5 py-2.5 bg-[#FF3B30]/12 border border-[#FF3B30]/25 text-[12.5px] font-semibold text-[#B42318] dark:text-[#FF8A80]">
              {packError}
            </div>
          )}

          {/* Heavy ML / Data Science 1-Tap Consent Banner */}
          {activeNotebook.isHeavy && !hasAnyLiveResult && !isRunningAll && (
            <div className="rounded-[18px] p-3.5 bg-gradient-to-r from-[#007AFF]/10 via-[#5856D6]/10 to-[#34C759]/10 border border-[#007AFF]/25 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[13.5px] font-bold text-black dark:text-white">
                  Data Science &amp; Plotting Notebook Ready
                </p>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-snug">
                  Auto-installs Pandas, Matplotlib, NumPy, or scikit-learn in Python 3.14 WebAssembly when you tap Run.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void runAllCells(activeNotebook, false)}
                className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-full bg-[#007AFF] text-white text-[12.5px] font-bold shadow-xs ios-press shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run All &amp; Load Packages</span>
              </button>
            </div>
          )}

          {/* Main Notebook Grid: Cells + Collapsible Desktop TOC */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Cells Column */}
            <div
              className={`${
                tocOpen && headings.length > 0 ? 'lg:col-span-9' : 'lg:col-span-12'
              } space-y-3.5 min-w-0`}
            >
              {activeNotebook.cells.map((cell, idx) => {
                const isCellRunning = runningCellId === cell.id;
                const isEditingMd = Boolean(editingMarkdownIds[cell.id]);
                const diffInfo =
                  cell.cellType === 'code'
                    ? computeLiveVsSavedDiff(cell)
                    : { differs: false, savedPreview: '', livePreview: '' };
                const showDiffCompare = Boolean(expandedDiffIds[cell.id]);

                if (cell.cellType === 'markdown') {
                  return (
                    <article
                      key={cell.id}
                      id={`nb-cell-${cell.id}`}
                      className="rounded-[20px] p-4 bg-white dark:bg-[#1C1C1E] border border-black/[0.07] dark:border-white/[0.09] shadow-xs space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8E8E93]">
                          Markdown · Cell {idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditingMd && dirtyNbIdRef.current) {
                                flushNotebookImmediate();
                              }
                              setEditingMarkdownIds((prev) => ({
                                ...prev,
                                [cell.id]: !prev[cell.id],
                              }));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.045] dark:bg-white/[0.08] text-[11px] font-semibold text-black dark:text-white"
                          >
                            {isEditingMd ? (
                              <>
                                <Eye className="w-3 h-3" />
                                <span>Preview</span>
                              </>
                            ) : (
                              <>
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </>
                            )}
                          </button>
                          {activeNotebook.cells.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCell(cell.id)}
                              aria-label="Delete markdown cell"
                              className="w-7 h-7 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FF3B30]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditingMd ? (
                        <textarea
                          value={cell.source}
                          onChange={(e) => updateCell(cell.id, { source: e.target.value })}
                          rows={Math.max(4, cell.source.split('\n').length + 1)}
                          className="w-full rounded-[14px] p-3 bg-[#F2F2F7] dark:bg-[#2C2C2E] font-mono text-[16px] sm:text-[13px] leading-relaxed text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
                        />
                      ) : (
                        <MarkdownCellRenderer source={cell.source} />
                      )}
                    </article>
                  );
                }

                if (cell.cellType === 'raw') {
                  return (
                    <article
                      key={cell.id}
                      id={`nb-cell-${cell.id}`}
                      className="rounded-[18px] p-3.5 bg-[#F8F8FA] dark:bg-[#1C1C1E] border border-dashed border-black/15 dark:border-white/15 space-y-2"
                    >
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8E8E93]">
                        Raw Cell · #{idx + 1}
                      </span>
                      <pre className="font-mono text-[12px] text-[#3A3A3C] dark:text-[#D1D1D6] whitespace-pre-wrap break-words">
                        {cell.source}
                      </pre>
                    </article>
                  );
                }

                // Editable Code Cell
                const live = cell.liveResult;
                const liveStdout = isCellRunning
                  ? streamedCellStdout[cell.id] || ''
                  : live?.stdout || '';
                const showSavedFallback = !isCellRunning && !live && Boolean(cell.savedOutput);

                return (
                  <article
                    key={cell.id}
                    id={`nb-cell-${cell.id}`}
                    className="rounded-[20px] overflow-hidden bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.1] shadow-xs"
                  >
                    {/* Cell Header */}
                    <div className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 bg-[#F8F8FA] dark:bg-[#242426] border-b border-black/[0.06] dark:border-white/[0.08]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[12px] font-bold text-[#007AFF] dark:text-[#64D2FF]">
                          In [{isCellRunning ? '*' : cell.executionCount ?? ' '}]:
                        </span>
                        {live && !isCellRunning && (
                          <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]">
                            {(live.durationMs / 1000).toFixed(2)}s
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(cell.id, cell.source)}
                          title="Copy cell code"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:bg-black/5 dark:hover:bg-white/10"
                        >
                          {copiedCellId === cell.id ? (
                            <Check className="w-3.5 h-3.5 text-[#34C759]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAskTutor({
                              source: 'lab',
                              title: `${activeNotebook.title} · Cell ${idx + 1}`,
                              code: cell.source,
                              userWrongAnswer: live?.error || undefined,
                              prompt: live?.error
                                ? 'Explain this notebook cell error and show the fixed code in English + Khmer.'
                                : 'Explain how this notebook cell works step-by-step in English + Khmer.',
                            })
                          }
                          title="Ask AI Tutor about this cell"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[#5856D6] dark:text-[#A5A3FF] hover:bg-[#5856D6]/10"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const orig = originalSourcesRef.current[cell.id];
                            if (orig !== undefined) {
                              updateCell(cell.id, { source: orig, liveResult: undefined }, true);
                            }
                          }}
                          title="Reset cell"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:bg-black/5 dark:hover:bg-white/10"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        {activeNotebook.cells.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCell(cell.id)}
                            title="Delete cell"
                            className="w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E93] hover:text-[#FF3B30]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {isCellRunning ? (
                          <button
                            type="button"
                            onClick={handleStopAll}
                            className="inline-flex items-center gap-1 px-3 min-h-[32px] rounded-full bg-[#FF3B30] text-white text-[12px] font-bold ios-press"
                          >
                            <Square className="w-3 h-3 fill-current" />
                            <span>Stop</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isRunningAll}
                            onClick={() =>
                              void runSingleCell(cell, {
                                autoInput: false,
                                notebookId: activeNotebook.id,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 min-h-[32px] rounded-full bg-[#34C759] dark:bg-[#30D158] text-white text-[12px] font-bold disabled:opacity-50 ios-press"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Run</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Code Editor Surface */}
                    <div className="p-2.5 bg-[#0D0E12]">
                      <PythonCodeEditor
                        value={cell.source}
                        onChange={(next) => updateCell(cell.id, { source: next })}
                        onRun={() =>
                          void runSingleCell(cell, {
                            autoInput: false,
                            notebookId: activeNotebook.id,
                          })
                        }
                        onSave={() => flushNotebookImmediate()}
                        errorLine={live?.errorLine}
                        minHeight={96}
                        maxHeight={360}
                        showAccessoryBar={false}
                        ariaLabel={`Notebook code cell ${idx + 1}`}
                      />
                    </div>

                    {/* Cell Output Area */}
                    {(isCellRunning || live || showSavedFallback) && (
                      <div className="px-3.5 py-3 bg-[#F8F8FA] dark:bg-[#16171E] border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
                        {/* Live vs. Saved Output Diff Badge */}
                        {diffInfo.differs && (
                          <div className="rounded-[13px] bg-[#FF9500]/12 border border-[#FF9500]/30 px-3 py-2 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#9A5200] dark:text-[#FFD60A]">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                Live output differs from saved notebook
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedDiffIds((prev) => ({
                                    ...prev,
                                    [cell.id]: !prev[cell.id],
                                  }))
                                }
                                className="text-[11px] font-bold text-[#007AFF] dark:text-[#64D2FF]"
                              >
                                {showDiffCompare ? 'Hide Compare' : 'Compare'}
                              </button>
                            </div>

                            {showDiffCompare && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                <div className="rounded-[10px] p-2 bg-white/80 dark:bg-black/40 border border-black/10 dark:border-white/10">
                                  <div className="text-[10px] font-bold uppercase text-[#8E8E93] mb-1">
                                    Saved in .ipynb
                                  </div>
                                  <pre className="font-mono text-[11px] text-[#6E6E73] dark:text-[#AEAEB2] whitespace-pre-wrap break-words">
                                    {diffInfo.savedPreview}
                                  </pre>
                                </div>
                                <div className="rounded-[10px] p-2 bg-white/95 dark:bg-black/60 border border-[#34C759]/30">
                                  <div className="text-[10px] font-bold uppercase text-[#15803D] dark:text-[#30D158] mb-1">
                                    Live Python 3.14
                                  </div>
                                  <pre className="font-mono text-[11px] text-black dark:text-white whitespace-pre-wrap break-words">
                                    {diffInfo.livePreview}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {live?.skippedBadge && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF9500]/15 text-[#9A5200] dark:text-[#FFD60A] text-[11px] font-semibold">
                            {live.skippedBadge}
                          </div>
                        )}

                        {live?.wasmNotice && <WasmNoticeCard message={live.wasmNotice} />}

                        {liveStdout && (
                          <pre className="rounded-[12px] p-2.5 bg-[#121318] text-[#F2F2F7] font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-words">
                            {liveStdout.replace(/\n$/, '')}
                          </pre>
                        )}

                        {live?.result !== null && live?.result !== undefined && (
                          <div className="font-mono text-[12px] text-[#0051A8] dark:text-[#64D2FF] bg-[#007AFF]/[0.08] dark:bg-white/[0.05] rounded-[12px] px-3 py-2 border border-[#007AFF]/15 dark:border-white/[0.08] whitespace-pre-wrap break-words">
                            <span className="text-[#8E8E93] mr-1.5 select-none">
                              Out [{cell.executionCount ?? 1}]:
                            </span>
                            {live.result}
                          </div>
                        )}

                        {live?.richOutputs
                          .filter((o) => o.kind === 'table' && o.table)
                          .map((o, tIdx) => (
                            <DataFrameCard
                              key={`nb-df-${tIdx}`}
                              table={o.table!}
                              caption={o.caption}
                            />
                          ))}

                        {live?.figures.map((b64, fIdx) => (
                          <MatplotlibPlotCard
                            key={`nb-fig-${fIdx}`}
                            base64Png={b64}
                            index={fIdx}
                          />
                        ))}

                        {live?.error && (
                          <TracebackErrorCard
                            error={live.error}
                            errorLine={live.errorLine}
                            stopped={live.stopped}
                            onExplainWithTutor={() =>
                              onAskTutor({
                                source: 'lab',
                                title: `Debug ${activeNotebook.title} · Cell ${idx + 1}`,
                                code: cell.source,
                                userWrongAnswer: live.error || undefined,
                                prompt: `Explain this notebook cell error${
                                  live.errorLine ? ` on line ${live.errorLine}` : ''
                                } and show the fix in English + Khmer (ភាសាខ្មែរ).`,
                              })
                            }
                          />
                        )}

                        {/* Saved output preview (before first live run) */}
                        {showSavedFallback && cell.savedOutput && (
                          <div className="space-y-2 opacity-90">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8E8E93]">
                              Saved Notebook Output (tap Run for live Python 3.14)
                            </span>
                            {cell.savedOutput.text && (
                              <pre className="rounded-[12px] p-2.5 bg-black/[0.04] dark:bg-white/[0.05] text-[#3A3A3C] dark:text-[#D1D1D6] font-mono text-[11.5px] whitespace-pre-wrap break-words">
                                {cell.savedOutput.text}
                              </pre>
                            )}
                            {cell.savedOutput.tables.map((t, tIdx) => (
                              <DataFrameCard
                                key={`saved-tbl-${tIdx}`}
                                table={t}
                                caption="Saved DataFrame"
                              />
                            ))}
                            {cell.savedOutput.images.map((b64, iIdx) => (
                              <MatplotlibPlotCard
                                key={`saved-img-${iIdx}`}
                                base64Png={b64}
                                index={iIdx}
                                caption="Saved Figure"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {/* Add Cell Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddCell('code')}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.09] dark:border-white/[0.12] text-[13px] font-bold text-[#007AFF] dark:text-[#64D2FF] shadow-xs ios-press"
                >
                  <Plus className="w-4 h-4" />
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Add Code Cell</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddCell('markdown')}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full bg-white dark:bg-[#1C1C1E] border border-black/[0.09] dark:border-white/[0.12] text-[13px] font-bold text-black dark:text-white shadow-xs ios-press"
                >
                  <Plus className="w-4 h-4" />
                  <FileCode2 className="w-3.5 h-3.5" />
                  <span>Add Markdown Cell</span>
                </button>
              </div>
            </div>

            {/* Collapsible Desktop / iPad Markdown Table of Contents (>= 1024px) */}
            {tocOpen && headings.length > 0 && (
              <aside className="hidden lg:block lg:col-span-3 sticky top-[104px]">
                <div className="rounded-[18px] p-3.5 bg-white dark:bg-[#1C1C1E] border border-black/[0.07] dark:border-white/[0.09] shadow-xs space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
                    <ListTree className="w-3.5 h-3.5" />
                    <span>Notebook Outline</span>
                  </div>
                  <nav className="space-y-1">
                    {headings.map((h, i) => (
                      <button
                        key={`${h.cellId}-${i}`}
                        type="button"
                        onClick={() => {
                          const el = document.getElementById(`nb-cell-${h.cellId}`);
                          el?.scrollIntoView({ behavior: 'auto', block: 'start' });
                        }}
                        className={`w-full text-left py-1.5 px-2 rounded-[10px] hover:bg-black/[0.04] dark:hover:bg-white/[0.07] text-[12px] flex items-center gap-1.5 transition-colors ${
                          h.level === 1
                            ? 'font-bold text-black dark:text-white'
                            : 'pl-4 font-medium text-[#6E6E73] dark:text-[#AEAEB2]'
                        }`}
                      >
                        <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />
                        <span className="truncate">{h.text}</span>
                      </button>
                    ))}
                  </nav>
                </div>
              </aside>
            )}
          </div>
        </>
      )}

      {/* Drawers & Custom iOS Modals (Zero window.alert / window.prompt) */}
      <FilesDrawerSheet
        open={filesOpen}
        onClose={() => setFilesOpen(false)}
        onOpenSmartImport={onOpenSmartImport}
      />

      <VariablesInspectorSheet open={varsOpen} onClose={() => setVarsOpen(false)} />

      <PythonInputSheet
        open={pendingInput !== null}
        promptText={pendingInput?.prompt || ''}
        onSubmit={handleInputSubmit}
        onCancel={() => setPendingInput(null)}
      />
    </div>
  );
};
