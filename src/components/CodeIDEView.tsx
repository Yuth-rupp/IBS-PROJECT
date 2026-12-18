import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Braces,
  Check,
  Copy,
  Download,
  Edit3,
  FileCode2,
  FolderOpen,
  LayoutTemplate,
  Loader2,
  Play,
  Plus,
  Square,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { PythonExecResult, PythonScriptFile, TutorContext } from '../types';
import {
  createScriptFromTemplate,
  deleteScriptById,
  downloadTextFile,
  getActiveScriptId,
  isScriptsHydrated,
  loadScripts,
  sanitizeScriptFilename,
  saveScriptsImmediate,
  setActiveScriptId,
  STARTER_TEMPLATES,
  subscribeScripts,
} from '../lib/scriptStorage';
import {
  prewarmPython,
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
import { FilesDrawerSheet } from './FilesDrawerSheet';
import { VariablesInspectorSheet } from './VariablesInspectorSheet';
import { IOSSheet } from './IOSSheet';

interface CodeIDEViewProps {
  onAskTutor: (ctx: TutorContext) => void;
  onOpenNotebooks?: () => void;
  onOpenSmartImport?: () => void;
  selectedScriptRequest?: { scriptId: string; autoRun?: boolean; nonce: number } | null;
}

export const CodeIDEView: React.FC<CodeIDEViewProps> = ({
  onAskTutor,
  onOpenNotebooks,
  onOpenSmartImport,
  selectedScriptRequest,
}) => {
  const [scripts, setScripts] = useState<PythonScriptFile[]>(() => loadScripts());
  const [isHydrated, setIsHydrated] = useState<boolean>(() => isScriptsHydrated());
  const [activeId, setActiveId] = useState<string | null>(() => getActiveScriptId());
  const [mobilePane, setMobilePane] = useState<'editor' | 'output'>('editor');

  const [isRunning, setIsRunning] = useState(false);
  const [streamedStdout, setStreamedStdout] = useState('');
  const [runResult, setRunResult] = useState<PythonExecResult | null>(null);
  const [pendingInputPrompt, setPendingInputPrompt] = useState<string | null>(null);
  const suppliedInputsRef = useRef<string[]>([]);
  const [savedIndicator, setSavedIndicator] = useState<'idle' | 'saved'>('idle');

  // Refs for Safari-safe immediate flush on visibilitychange / pagehide / tab switch
  const latestScriptsRef = useRef<PythonScriptFile[]>(scripts);
  const isDirtyRef = useRef<boolean>(false);
  const hydratedRef = useRef<boolean>(isHydrated);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    latestScriptsRef.current = scripts;
  }, [scripts]);

  useEffect(() => {
    hydratedRef.current = isHydrated;
  }, [isHydrated]);

  // Sheets
  const [filesOpen, setFilesOpen] = useState(false);
  const [varsOpen, setVarsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileDraft, setNewFileDraft] = useState('');

  useEffect(() => {
    prewarmPython();
  }, []);

  const flushImmediate = useCallback((overrideScripts?: PythonScriptFile[]) => {
    if (!hydratedRef.current) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const toSave = overrideScripts ?? latestScriptsRef.current;
    latestScriptsRef.current = toSave;
    isDirtyRef.current = false;
    void saveScriptsImmediate(toSave);
  }, []);

  // Subscribe to IndexedDB hydration & external Smart Import / Settings restore updates
  useEffect(() => {
    return subscribeScripts((nextScripts, hydrated) => {
      setIsHydrated(hydrated);
      hydratedRef.current = hydrated;

      // Avoid clobbering active typing buffer if local edits are pending
      if (!isDirtyRef.current) {
        setScripts(nextScripts);
        latestScriptsRef.current = nextScripts;
      }

      if (hydrated) {
        setActiveId((prev) => {
          const savedId = prev ?? getActiveScriptId();
          if (savedId && nextScripts.some((s) => s.id === savedId)) {
            return savedId;
          }
          const fallback = nextScripts[0]?.id ?? null;
          setActiveScriptId(fallback);
          return fallback;
        });
      }
    });
  }, []);

  const activeScript = useMemo(() => {
    if (!activeId) return scripts[0] ?? null;
    return scripts.find((s) => s.id === activeId) ?? scripts[0] ?? null;
  }, [scripts, activeId]);

  // Persist activeScriptId whenever active script resolves after hydration
  useEffect(() => {
    if (!isHydrated) return;
    setActiveScriptId(activeScript?.id ?? null);
  }, [activeScript?.id, isHydrated]);

  // Restore lastRunOutput whenever active script switches or finishes hydrating
  const lastRestoredScriptIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isHydrated) return;
    const currentId = activeScript?.id ?? null;
    if (lastRestoredScriptIdRef.current !== currentId) {
      lastRestoredScriptIdRef.current = currentId;
      setRunResult(activeScript?.lastRunOutput ?? null);
      setStreamedStdout('');
    }
  }, [activeScript?.id, activeScript?.lastRunOutput, isHydrated]);

  // iPhone Safari-safe immediate flush on visibilitychange, pagehide, and unmount
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden' && isDirtyRef.current) {
        flushImmediate();
      }
    };
    const onPageHide = () => {
      if (isDirtyRef.current) {
        flushImmediate();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      if (isDirtyRef.current) {
        flushImmediate();
      }
    };
  }, [flushImmediate]);

  // Handle external Smart Import / Clipboard handoff script selection + optional auto-run
  const handledScriptNonceRef = useRef<number>(0);
  useEffect(() => {
    if (
      !isHydrated ||
      !selectedScriptRequest ||
      selectedScriptRequest.nonce === handledScriptNonceRef.current
    ) {
      return;
    }
    const target = scripts.find((s) => s.id === selectedScriptRequest.scriptId);
    if (!target) return;
    handledScriptNonceRef.current = selectedScriptRequest.nonce;
    setActiveId(target.id);
    setActiveScriptId(target.id);
    lastRestoredScriptIdRef.current = target.id;
    setRunResult(target.lastRunOutput ?? null);
    setStreamedStdout('');

    if (selectedScriptRequest.autoRun) {
      window.setTimeout(() => {
        void (async () => {
          setIsRunning(true);
          setMobilePane('output');
          try {
            const res = await runPython(target.code, {
              persistent: true,
              suppliedInputs: [],
              onStream: (stream, text) => {
                if (stream === 'stdout') {
                  setStreamedStdout((prev) => prev + text);
                }
              },
            });
            if (res.inputPrompt) {
              setPendingInputPrompt(res.inputPrompt);
            }
            setRunResult(res);
            const updated = latestScriptsRef.current.map((s) =>
              s.id === target.id ? { ...s, lastRunOutput: res, updatedAt: Date.now() } : s
            );
            setScripts(updated);
            flushImmediate(updated);
          } finally {
            setIsRunning(false);
          }
        })();
      }, 120);
    }
  }, [selectedScriptRequest, scripts, isHydrated, flushImmediate]);

  const scheduleDebouncedSave = useCallback((nextScripts: PythonScriptFile[]) => {
    if (!hydratedRef.current) return;
    latestScriptsRef.current = nextScripts;
    isDirtyRef.current = true;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      if (hydratedRef.current) {
        isDirtyRef.current = false;
        void saveScriptsImmediate(latestScriptsRef.current);
      }
    }, 250);
  }, []);

  const updateActiveCode = (nextCode: string) => {
    if (!activeScript || !isHydrated) return;
    const next = scripts.map((s) =>
      s.id === activeScript.id ? { ...s, code: nextCode, updatedAt: Date.now() } : s
    );
    setScripts(next);
    scheduleDebouncedSave(next);
  };

  const handleManualSave = () => {
    if (!isHydrated) return;
    flushImmediate(scripts);
    setSavedIndicator('saved');
    window.setTimeout(() => setSavedIndicator('idle'), 1500);
  };

  const execute = async (inputs: string[]) => {
    if (!activeScript || !isHydrated) return;
    const targetId = activeScript.id;
    const codeToRun = activeScript.code;

    // Immediate non-debounced save BEFORE running
    flushImmediate(latestScriptsRef.current);

    setIsRunning(true);
    setStreamedStdout('');
    setMobilePane('output');

    try {
      const res = await runPython(codeToRun, {
        persistent: true,
        suppliedInputs: inputs,
        onStream: (stream, text) => {
          if (stream === 'stdout') {
            setStreamedStdout((prev) => prev + text);
          }
        },
      });
      if (res.inputPrompt) {
        setPendingInputPrompt(res.inputPrompt);
      }
      setRunResult(res);

      // Immediate non-debounced save AFTER execution completes (with stdout, DataFrames, base64 figures)
      const withOutput = latestScriptsRef.current.map((s) =>
        s.id === targetId ? { ...s, lastRunOutput: res, updatedAt: Date.now() } : s
      );
      setScripts(withOutput);
      flushImmediate(withOutput);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRun = async () => {
    if (isRunning || !activeScript) return;
    suppliedInputsRef.current = [];
    await execute([]);
  };

  const handleStop = () => {
    stopExecution('Execution stopped by user');
    setIsRunning(false);
  };

  const handleSubmitInput = async (val: string) => {
    setPendingInputPrompt(null);
    suppliedInputsRef.current = [...suppliedInputsRef.current, val];
    await execute(suppliedInputsRef.current);
  };

  const handleSwitchScript = (script: PythonScriptFile) => {
    if (isDirtyRef.current) {
      flushImmediate();
    }
    setActiveId(script.id);
    setActiveScriptId(script.id);
    lastRestoredScriptIdRef.current = script.id;
    setRunResult(script.lastRunOutput ?? null);
    setStreamedStdout('');
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isHydrated) return;
    const safeName = sanitizeScriptFilename(newFileDraft || `script_${scripts.length + 1}.py`);
    const created: PythonScriptFile = {
      id: `script-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: safeName,
      code: `# ${safeName}\nprint("Hello from ${safeName}!")\n`,
      updatedAt: Date.now(),
      lastRunOutput: null,
    };
    const next = [created, ...scripts];
    setScripts(next);
    setActiveId(created.id);
    setActiveScriptId(created.id);
    lastRestoredScriptIdRef.current = created.id;
    setRunResult(null);
    setStreamedStdout('');
    flushImmediate(next);
    setNewFileDraft('');
    setNewFileOpen(false);
    setMobilePane('editor');
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScript || !isHydrated) return;
    const safeName = sanitizeScriptFilename(renameDraft);
    const next = scripts.map((s) =>
      s.id === activeScript.id ? { ...s, name: safeName, updatedAt: Date.now() } : s
    );
    setScripts(next);
    flushImmediate(next);
    setRenameOpen(false);
  };

  const handleDuplicate = () => {
    if (!activeScript || !isHydrated) return;
    const base = activeScript.name.replace(/\.py$/i, '');
    const dup: PythonScriptFile = {
      id: `script-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${base}_copy.py`,
      code: activeScript.code,
      updatedAt: Date.now(),
      lastRunOutput: null,
    };
    const next = [dup, ...scripts];
    setScripts(next);
    setActiveId(dup.id);
    setActiveScriptId(dup.id);
    lastRestoredScriptIdRef.current = dup.id;
    setRunResult(null);
    flushImmediate(next);
  };

  const handleDeleteActive = () => {
    if (!activeScript || !isHydrated) return;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    isDirtyRef.current = false;
    const deletedId = activeScript.id;
    const remaining = scripts.filter((s) => s.id !== deletedId);
    const nextActive = remaining[0] ?? null;

    setScripts(remaining);
    latestScriptsRef.current = remaining;
    setActiveId(nextActive?.id ?? null);
    setActiveScriptId(nextActive?.id ?? null);
    lastRestoredScriptIdRef.current = nextActive?.id ?? null;
    setRunResult(nextActive?.lastRunOutput ?? null);
    setStreamedStdout('');

    void deleteScriptById(deletedId);
  };

  const handleAddTemplate = (templateId: string) => {
    if (!isHydrated) return;
    const tpl = STARTER_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const created = createScriptFromTemplate(tpl, scripts);
    const next = [created, ...scripts];
    setScripts(next);
    setActiveId(created.id);
    setActiveScriptId(created.id);
    lastRestoredScriptIdRef.current = created.id;
    setRunResult(null);
    setStreamedStdout('');
    flushImmediate(next);
    setTemplatesOpen(false);
    setMobilePane('editor');
  };

  const handleInsertSnippet = (snippet: string) => {
    if (!activeScript) return;
    const prefix = activeScript.code.trim().length > 0 ? `${activeScript.code.trimEnd()}\n\n` : '';
    updateActiveCode(`${prefix}${snippet}\n`);
    setMobilePane('editor');
  };

  const handleClearOutput = () => {
    setRunResult(null);
    setStreamedStdout('');
    if (!activeScript || !isHydrated) return;
    const next = scripts.map((s) =>
      s.id === activeScript.id ? { ...s, lastRunOutput: null, updatedAt: Date.now() } : s
    );
    setScripts(next);
    flushImmediate(next);
  };

  const displayStdout = isRunning ? streamedStdout : runResult?.stdout ?? '';
  const outputBadgeCount =
    (runResult?.figures.length ?? 0) +
    (runResult?.richOutputs.filter((o) => o.kind === 'table').length ?? 0) +
    (runResult?.error ? 1 : 0);

  const outputPanel = (
    <div className="rounded-[20px] bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.09] shadow-xs overflow-hidden flex flex-col min-h-[340px] lg:min-h-[540px]">
      <div className="px-3.5 py-2.5 bg-[#F8F8FA] dark:bg-[#242426] border-b border-black/[0.07] dark:border-white/[0.08] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-4 h-4 text-[#007AFF] dark:text-[#64D2FF] shrink-0" />
          <span className="text-[13px] font-bold text-black dark:text-white truncate">
            Console &amp; Visual Output
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {runResult && !isRunning && (
            <span className="text-[11px] font-mono text-[#8E8E93]">
              {(runResult.durationMs / 1000).toFixed(2)}s
            </span>
          )}
          {runResult && (
            <button
              type="button"
              onClick={handleClearOutput}
              className="text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D] hover:text-black dark:hover:text-white"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 p-3.5 space-y-3 overflow-y-auto">
        {isRunning && !displayStdout && (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-[#6E6E73] dark:text-[#98989D]">
            <Loader2 className="w-5 h-5 animate-spin text-[#007AFF]" />
            <p className="text-[13px] font-semibold">Running Python 3.14...</p>
          </div>
        )}

        {!isRunning && !runResult && (
          <div className="py-10 px-4 text-center space-y-2">
            <div className="w-11 h-11 rounded-[14px] bg-[#007AFF]/10 text-[#007AFF] dark:text-[#64D2FF] flex items-center justify-center mx-auto">
              <Play className="w-5 h-5" />
            </div>
            <p className="text-[14px] font-bold text-black dark:text-white">
              Ready to run {activeScript?.name}
            </p>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] max-w-[300px] mx-auto leading-relaxed">
              Tap <strong>Run</strong> (or press <code className="font-mono">⌘/Ctrl+Enter</code>). Prints, Pandas DataFrames, and Matplotlib plots appear live here and stay saved.
            </p>
          </div>
        )}

        {runResult?.skippedBadge && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF9500]/15 text-[#9A5200] dark:text-[#FFD60A] text-[11px] font-semibold">
            {runResult.skippedBadge}
          </div>
        )}

        {runResult?.wasmNotice && <WasmNoticeCard message={runResult.wasmNotice} />}

        {displayStdout && (
          <pre className="rounded-[14px] p-3 bg-[#111217] text-[#F2F2F7] font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-words border border-white/[0.06]">
            {displayStdout.replace(/\n$/, '')}
          </pre>
        )}

        {runResult?.result !== null && runResult?.result !== undefined && (
          <div className="font-mono text-[12px] text-[#0051A8] dark:text-[#64D2FF] bg-[#007AFF]/[0.08] dark:bg-[#0A84FF]/12 rounded-[14px] px-3.5 py-2.5 border border-[#007AFF]/20 whitespace-pre-wrap break-words">
            <span className="text-[#8E8E93] mr-2 select-none">Out:</span>
            {runResult.result}
          </div>
        )}

        {runResult?.richOutputs
          .filter((item) => item.kind === 'table' && item.table)
          .map((item, idx) => (
            <DataFrameCard
              key={`ide-df-${idx}`}
              table={item.table!}
              caption={item.caption}
            />
          ))}

        {runResult?.figures.map((b64, idx) => (
          <MatplotlibPlotCard key={`ide-fig-${idx}`} base64Png={b64} index={idx} />
        ))}

        {!isRunning &&
          runResult &&
          !displayStdout &&
          runResult.result === null &&
          !runResult.error &&
          runResult.figures.length === 0 &&
          runResult.richOutputs.length === 0 &&
          !runResult.skippedBadge && (
            <p className="font-mono text-[12px] text-[#8E8E93] italic">
              (Script finished cleanly with no printed output)
            </p>
          )}

        {runResult?.error && (
          <TracebackErrorCard
            error={runResult.error}
            errorLine={runResult.errorLine}
            stopped={runResult.stopped}
            onExplainWithTutor={() =>
              onAskTutor({
                source: 'lab',
                title: `Debug ${activeScript?.name ?? 'Python Script'}`,
                code: activeScript?.code,
                userWrongAnswer: runResult.error || undefined,
                prompt: `Explain why this Python 3.14 error happened${
                  runResult.errorLine ? ` on line ${runResult.errorLine}` : ''
                } and provide the corrected code in English + Khmer (ភាសាខ្មែរ).`,
              })
            }
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-3.5 max-w-full">
      {/* Top IDE Command Bar */}
      <div className="rounded-[20px] p-3 bg-white dark:bg-[#1C1C1E] border border-black/[0.07] dark:border-white/[0.09] shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <PythonStatusPill showRestart />
            {savedIndicator === 'saved' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D] dark:text-[#30D158]">
                <Check className="w-3 h-3" />
                Saved
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenSmartImport && (
              <button
                type="button"
                onClick={onOpenSmartImport}
                className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full bg-[#007AFF] text-white text-[12px] font-bold shadow-xs ios-press"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTemplatesOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full bg-[#5856D6]/10 text-[#5856D6] dark:text-[#A5A3FF] text-[12px] font-semibold ios-press"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>Templates</span>
            </button>
            <button
              type="button"
              onClick={() => setFilesOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-black dark:text-white text-[12px] font-semibold ios-press"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#007AFF] dark:text-[#64D2FF]" />
              <span>Files</span>
            </button>
            <button
              type="button"
              onClick={() => setVarsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-black dark:text-white text-[12px] font-semibold ios-press"
            >
              <Braces className="w-3.5 h-3.5 text-[#34C759]" />
              <span>Vars</span>
            </button>
            {onOpenNotebooks && (
              <button
                type="button"
                onClick={onOpenNotebooks}
                className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full bg-[#FF9500]/12 text-[#B85D00] dark:text-[#FFB340] text-[12px] font-semibold ios-press"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>.ipynb</span>
              </button>
            )}
          </div>
        </div>

        {/* Multi-file Script Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar h-scroll-contain pt-0.5">
          {scripts.map((s) => {
            const isActive = s.id === activeScript?.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSwitchScript(s)}
                className={`inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full text-[12px] font-mono font-semibold shrink-0 transition-colors ${
                  isActive
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'bg-black/[0.045] dark:bg-white/[0.07] text-[#3A3A3C] dark:text-[#D1D1D6]'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                <span>{s.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setNewFileDraft(`script_${scripts.length + 1}.py`);
              setNewFileOpen(true);
            }}
            aria-label="New Python script"
            className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-[#007AFF] dark:text-[#64D2FF] text-[12px] font-bold shrink-0 ios-press"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        {/* Active Script Actions + Primary Run / Stop */}
        {activeScript && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/[0.06] dark:border-white/[0.07]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setRenameDraft(activeScript.name);
                  setRenameOpen(true);
                }}
                title="Rename file"
                className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-full text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Rename</span>
              </button>
              <button
                type="button"
                onClick={handleDuplicate}
                title="Duplicate file"
                className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-full text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Duplicate</span>
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile(activeScript.name, activeScript.code)}
                title="Export .py file"
                className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-full text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export .py</span>
              </button>
              <button
                type="button"
                onClick={handleDeleteActive}
                title="Delete file permanently"
                aria-label={`Delete ${activeScript.name}`}
                className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-full text-[11.5px] font-semibold text-[#FF3B30] hover:bg-[#FF3B30]/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {isRunning ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-full bg-[#FF3B30] text-white text-[13px] font-bold shadow-xs ios-press"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRun}
                className="inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-full bg-[#34C759] dark:bg-[#30D158] text-white text-[13px] font-bold shadow-xs hover:brightness-105 ios-press"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Python</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Hydration Loading State */}
      {!isHydrated ? (
        <div className="ios-card p-8 flex flex-col items-center justify-center gap-2 text-[#6E6E73] dark:text-[#98989D]">
          <Loader2 className="w-5 h-5 animate-spin text-[#007AFF]" />
          <p className="text-[13px] font-semibold">Loading your saved workspace...</p>
        </div>
      ) : !activeScript ? (
        /* Clean Fresh-Start Empty State until the user uploads or creates a script */
        <div className="ios-card p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-[16px] bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] flex items-center justify-center mx-auto">
            <FileCode2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[17px] font-bold text-black dark:text-white">
              Your Code Workspace is Empty
            </h3>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] max-w-[330px] mx-auto leading-relaxed">
              Upload a <code className="font-mono">.py</code> file, forward one to{' '}
              <strong className="text-black dark:text-white">@PyPathOpenerBot</strong> in Telegram, or create a new blank script to start coding.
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
                <span>Upload / Import .py</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setNewFileDraft('main.py');
                setNewFileOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-black dark:text-white text-[13.5px] font-semibold ios-press"
            >
              <Plus className="w-4 h-4" />
              <span>New Blank Script</span>
            </button>
            <button
              type="button"
              onClick={() => setTemplatesOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-full bg-[#5856D6]/12 text-[#5856D6] dark:text-[#A5A3FF] text-[13.5px] font-semibold ios-press"
            >
              <LayoutTemplate className="w-4 h-4" />
              <span>Templates</span>
            </button>
          </div>
          <p className="text-[11.5px] text-[#8E8E93]">
            Want example files to test with? Tap <strong>Load Optional Sample Files</strong> in Settings.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Segmented Switcher (< 1024px) */}
          <div className="lg:hidden grid grid-cols-2 p-1 rounded-[14px] bg-[#E5E5EA]/85 dark:bg-[#2C2C2E] gap-1">
            <button
              type="button"
              onClick={() => setMobilePane('editor')}
              className={`min-h-[36px] rounded-[11px] text-[13px] font-bold transition-colors truncate px-2 ${
                mobilePane === 'editor'
                  ? 'bg-white dark:bg-[#3A3A3C] text-black dark:text-white shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              Editor ({activeScript.name})
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('output')}
              className={`min-h-[36px] rounded-[11px] text-[13px] font-bold transition-colors inline-flex items-center justify-center gap-1.5 ${
                mobilePane === 'output'
                  ? 'bg-white dark:bg-[#3A3A3C] text-black dark:text-white shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#98989D]'
              }`}
            >
              <span>Output</span>
              {outputBadgeCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#007AFF] text-white">
                  {outputBadgeCount}
                </span>
              )}
            </button>
          </div>

          {/* Responsive Split-Pane Workspace: Stacked/Switched on Mobile, Side-by-Side on Desktop >= 1024px */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div
              className={`lg:col-span-7 min-w-0 ${
                mobilePane === 'editor' ? 'block' : 'hidden lg:block'
              }`}
            >
              <PythonCodeEditor
                value={activeScript.code}
                onChange={updateActiveCode}
                onRun={handleRun}
                onSave={handleManualSave}
                errorLine={runResult?.errorLine}
                minHeight={320}
                maxHeight={560}
                ariaLabel={`Editing ${activeScript.name}`}
              />
            </div>

            <div
              className={`lg:col-span-5 min-w-0 ${
                mobilePane === 'output' ? 'block' : 'hidden lg:block'
              }`}
            >
              {outputPanel}
            </div>
          </div>
        </>
      )}

      {/* Sheets */}
      <FilesDrawerSheet
        open={filesOpen}
        onClose={() => setFilesOpen(false)}
        onInsertSnippet={handleInsertSnippet}
        onOpenSmartImport={onOpenSmartImport}
      />

      <VariablesInspectorSheet
        open={varsOpen}
        onClose={() => setVarsOpen(false)}
      />

      <PythonInputSheet
        open={pendingInputPrompt !== null}
        promptText={pendingInputPrompt || ''}
        onSubmit={handleSubmitInput}
        onCancel={() => setPendingInputPrompt(null)}
      />

      {/* 6 Starter Templates Picker Sheet */}
      <IOSSheet
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        title="1-Tap Starter Templates"
        subtitle="Create a ready-to-run Python 3.14 script"
        maxWidthClass="max-w-[520px]"
      >
        <div className="space-y-2.5">
          {STARTER_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleAddTemplate(tpl.id)}
              className="w-full text-left rounded-[16px] p-3.5 bg-white dark:bg-[#242426] border border-black/[0.07] dark:border-white/[0.09] hover:border-[#007AFF]/40 transition-colors ios-press"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-bold text-black dark:text-white">
                  {tpl.title}
                </p>
                <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#007AFF]/10 text-[#007AFF] dark:text-[#64D2FF] shrink-0">
                  {tpl.tag}
                </span>
              </div>
              <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] mt-1 leading-snug">
                {tpl.summary}
              </p>
              <p className="text-[11px] font-mono text-[#8E8E93] mt-1.5">
                {tpl.filename}
              </p>
            </button>
          ))}
        </div>
      </IOSSheet>

      {/* New File Sheet */}
      <IOSSheet
        open={newFileOpen}
        onClose={() => setNewFileOpen(false)}
        title="New Python Script"
        subtitle="Saved automatically in your browser workspace"
      >
        <form onSubmit={handleCreateFile} className="space-y-3.5">
          <input
            type="text"
            value={newFileDraft}
            onChange={(e) => setNewFileDraft(e.target.value)}
            placeholder="e.g. practice.py"
            autoFocus
            className="w-full min-h-[46px] px-3.5 rounded-[14px] bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/15 font-mono text-[16px] sm:text-[14px] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
          />
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-[14px] bg-[#007AFF] text-white text-[15px] font-bold ios-press"
          >
            Create Script
          </button>
        </form>
      </IOSSheet>

      {/* Rename File Sheet */}
      <IOSSheet
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename Script"
        subtitle={activeScript?.name}
      >
        <form onSubmit={handleRenameSubmit} className="space-y-3.5">
          <input
            type="text"
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            placeholder="filename.py"
            autoFocus
            className="w-full min-h-[46px] px-3.5 rounded-[14px] bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/15 font-mono text-[16px] sm:text-[14px] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
          />
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-[14px] bg-[#007AFF] text-white text-[15px] font-bold ios-press"
          >
            Save Name
          </button>
        </form>
      </IOSSheet>
    </div>
  );
};
