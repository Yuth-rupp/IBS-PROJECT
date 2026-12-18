import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
  Square,
  Terminal,
  XCircle,
} from 'lucide-react';
import { PlaygroundTestCase } from '../types';
import {
  prewarmPython,
  PythonRunWithTestsResult,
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

interface PythonRunnerProps {
  title?: string;
  subtitle?: string;
  initialCode: string;
  code?: string;
  onCodeChange?: (next: string) => void;
  tests?: PlaygroundTestCase[];
  onAllTestsPass?: () => void;
  onSendToSplitPane?: (code: string, title?: string) => void;
  compact?: boolean;
  minRows?: number;
  showAskTutor?: (errorMessage?: string) => void;
}

export const PythonRunner: React.FC<PythonRunnerProps> = ({
  title = 'Live Python 3.14 Runner',
  subtitle,
  initialCode,
  code: controlledCode,
  onCodeChange,
  tests,
  onAllTestsPass,
  onSendToSplitPane,
  compact = false,
  minRows = 6,
  showAskTutor,
}) => {
  const [internalCode, setInternalCode] = useState(initialCode);
  const [isRunning, setIsRunning] = useState(false);
  const [streamedStdout, setStreamedStdout] = useState('');
  const [runResult, setRunResult] = useState<PythonRunWithTestsResult | null>(null);
  const [pendingInputPrompt, setPendingInputPrompt] = useState<string | null>(null);
  const suppliedInputsRef = useRef<string[]>([]);

  const activeCode = controlledCode !== undefined ? controlledCode : internalCode;

  useEffect(() => {
    prewarmPython();
  }, []);

  useEffect(() => {
    if (controlledCode === undefined) {
      setInternalCode(initialCode);
      setRunResult(null);
      setStreamedStdout('');
    }
  }, [initialCode, controlledCode]);

  const setCode = (next: string) => {
    if (onCodeChange) {
      onCodeChange(next);
    } else {
      setInternalCode(next);
    }
  };

  const execute = async (inputs: string[]) => {
    setIsRunning(true);
    setStreamedStdout('');
    try {
      const res = await runPython(activeCode, {
        persistent: !tests || tests.length === 0,
        suppliedInputs: inputs,
        tests: tests && tests.length > 0 ? tests : undefined,
        onStream: (stream, text) => {
          if (stream === 'stdout') {
            setStreamedStdout((prev) => prev + text);
          }
        },
      });

      if (res.inputPrompt) {
        setPendingInputPrompt(res.inputPrompt);
        setRunResult(res);
      } else {
        setRunResult(res);
        if (res.allPassed && onAllTestsPass) {
          onAllTestsPass();
        }
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleRun = async () => {
    if (isRunning) return;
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

  const handleReset = () => {
    setCode(initialCode);
    setRunResult(null);
    setStreamedStdout('');
    suppliedInputsRef.current = [];
  };

  const displayStdout = isRunning ? streamedStdout : runResult?.stdout ?? '';

  return (
    <div className="rounded-[20px] overflow-hidden bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.09] shadow-xs">
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-[#F8F8FA] dark:bg-[#242426] border-b border-black/[0.07] dark:border-white/[0.08]">
        <div className="min-w-0 flex items-center gap-2">
          <span className="w-7 h-7 rounded-[9px] bg-[#007AFF]/12 text-[#007AFF] dark:text-[#0A84FF] flex items-center justify-center shrink-0">
            <Terminal className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-black dark:text-white truncate">
              {title}
            </p>
            {subtitle && (
              <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PythonStatusPill compact />
          {onSendToSplitPane && (
            <button
              type="button"
              onClick={() => onSendToSplitPane(activeCode, title)}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-[#5856D6] dark:text-[#9E9BFF] bg-[#5856D6]/10 hover:bg-[#5856D6]/15 ios-press"
              title="Open in side-by-side Live Runner"
            >
              <span>Split Pane</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset code"
            title="Reset snippet"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#6E6E73] dark:text-[#98989D] hover:bg-black/5 dark:hover:bg-white/10 ios-press"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {isRunning ? (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full bg-[#FF3B30] text-white text-[12.5px] font-bold shadow-xs hover:brightness-105 ios-press"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRun}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-full bg-[#34C759] dark:bg-[#30D158] text-white text-[12.5px] font-bold shadow-xs hover:brightness-105 ios-press"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{tests && tests.length > 0 ? 'Run Tests' : 'Run'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Reusable Syntax-Highlighted Python Editor */}
      <div className="p-2.5 bg-[#0D0E12]">
        <PythonCodeEditor
          value={activeCode}
          onChange={setCode}
          onRun={handleRun}
          errorLine={runResult?.errorLine}
          minHeight={Math.max(130, minRows * 22)}
          maxHeight={compact ? 260 : 380}
          showAccessoryBar={!compact}
          ariaLabel={title}
        />
      </div>

      {/* Streaming & Final Output Panel */}
      {(isRunning || runResult) && (
        <div className="border-t border-black/[0.08] dark:border-white/[0.09] bg-[#F8F8FA] dark:bg-[#16171E] px-3.5 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] inline-flex items-center gap-1.5">
              {isRunning && <Loader2 className="w-3 h-3 animate-spin text-[#007AFF]" />}
              {isRunning
                ? 'Running Python 3.14...'
                : runResult?.error
                ? 'Error Output'
                : 'Output'}
            </span>
            {runResult && !isRunning && (
              <span className="text-[10.5px] font-mono text-[#8E8E93]">
                {(runResult.durationMs / 1000).toFixed(2)}s
              </span>
            )}
          </div>

          {runResult?.skippedBadge && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FF9500]/15 text-[#9A5200] dark:text-[#FFD60A] text-[11px] font-semibold">
              {runResult.skippedBadge}
            </div>
          )}

          {runResult?.wasmNotice && <WasmNoticeCard message={runResult.wasmNotice} />}

          {displayStdout && (
            <pre className="rounded-[12px] p-2.5 bg-[#121318] text-[#F2F2F7] font-mono text-[12px] leading-relaxed whitespace-pre-wrap break-words">
              {displayStdout.replace(/\n$/, '')}
            </pre>
          )}

          {runResult?.result !== null && runResult?.result !== undefined && (
            <div className="font-mono text-[12px] text-[#0051A8] dark:text-[#64D2FF] bg-[#007AFF]/[0.08] dark:bg-white/[0.05] rounded-[12px] px-3 py-2 border border-[#007AFF]/15 dark:border-white/[0.08] whitespace-pre-wrap break-words">
              <span className="text-[#8E8E93] mr-1.5 select-none">Out:</span>
              {runResult.result}
            </div>
          )}

          {/* Rich DataFrames */}
          {runResult?.richOutputs
            .filter((item) => item.kind === 'table' && item.table)
            .map((item, idx) => (
              <DataFrameCard
                key={`df-${idx}`}
                table={item.table!}
                caption={item.caption}
              />
            ))}

          {/* Live Matplotlib Figures */}
          {runResult?.figures.map((b64, idx) => (
            <MatplotlibPlotCard key={`fig-${idx}`} base64Png={b64} index={idx} />
          ))}

          {!isRunning &&
            runResult &&
            !displayStdout &&
            runResult.result === null &&
            !runResult.error &&
            runResult.figures.length === 0 &&
            runResult.richOutputs.length === 0 &&
            !runResult.skippedBadge && (
              <p className="font-mono text-[11.5px] text-[#8E8E93] italic">
                (Ran cleanly with no printed output)
              </p>
            )}

          {runResult?.error && (
            <TracebackErrorCard
              error={runResult.error}
              errorLine={runResult.errorLine}
              stopped={runResult.stopped}
              onExplainWithTutor={
                showAskTutor ? () => showAskTutor(runResult.error || undefined) : undefined
              }
            />
          )}
        </div>
      )}

      {/* Auto-Graded Test Assertions */}
      {runResult && runResult.testResults.length > 0 && (
        <div className="px-3.5 py-3 bg-[#F8F8FA] dark:bg-[#1C1C1E] border-t border-black/[0.07] dark:border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
              Auto-Graded Checks
            </span>
            <span
              className={`text-[12px] font-bold ${
                runResult.allPassed
                  ? 'text-[#1D7A34] dark:text-[#30D158]'
                  : 'text-[#C96B00] dark:text-[#FF9F0A]'
              }`}
            >
              {runResult.testResults.filter((t) => t.passed).length}/
              {runResult.testResults.length} Passed
            </span>
          </div>

          <div className="space-y-1.5">
            {runResult.testResults.map((tr, i) => (
              <div
                key={i}
                className={`flex items-start gap-2 rounded-[12px] px-3 py-2 text-[12.5px] border ${
                  tr.passed
                    ? 'bg-[#34C759]/10 border-[#34C759]/25 text-[#14532D] dark:text-[#A7F3D0]'
                    : 'bg-[#FF3B30]/10 border-[#FF3B30]/25 text-[#7F1D1D] dark:text-[#FCA5A5]'
                }`}
              >
                {tr.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#34C759] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-[#FF3B30] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{tr.label}</p>
                  {tr.error && (
                    <p className="text-[11px] font-mono opacity-85 mt-0.5 break-words">
                      {tr.error}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <PythonInputSheet
        open={pendingInputPrompt !== null}
        promptText={pendingInputPrompt || ''}
        onSubmit={handleSubmitInput}
        onCancel={() => setPendingInputPrompt(null)}
      />
    </div>
  );
};
