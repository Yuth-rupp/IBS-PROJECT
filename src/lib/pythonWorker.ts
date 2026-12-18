import {
  PlaygroundTestCase,
  PythonEngineState,
  PythonExecResult,
  PythonVariableInfo,
} from '../types';
import {
  buildWorkerSourceCode,
  PYODIDE_INDEX_URL,
  PYODIDE_MJS_URL,
  PYTHON_BOOTSTRAP_CODE,
} from './pythonWorkerScript';
import {
  getAllWorkspaceFilePayloads,
  registerWorkspaceKernelSync,
} from './workspaceFiles';

export interface PythonTestResultItem {
  label: string;
  passed: boolean;
  error?: string;
}

export interface PythonRunWithTestsResult extends PythonExecResult {
  testResults: PythonTestResultItem[];
  allPassed: boolean;
}

export interface RunPythonOptions {
  persistent?: boolean;
  autoInput?: boolean;
  suppliedInputs?: string[];
  tests?: PlaygroundTestCase[];
  timeoutMs?: number;
  onStream?: (stream: 'stdout' | 'stderr', text: string) => void;
}

interface PendingRun {
  id: number;
  resolve: (res: PythonRunWithTestsResult) => void;
  onStream?: (stream: 'stdout' | 'stderr', text: string) => void;
  timeoutId: number | null;
  timeoutMs: number;
}

let engineState: PythonEngineState = {
  status: 'idle',
  message: 'Python 3.14 Idle',
  installingPackages: [],
  usingFallbackMainThread: false,
};

const stateListeners = new Set<(state: PythonEngineState) => void>();

function setEngineState(patch: Partial<PythonEngineState>) {
  engineState = { ...engineState, ...patch };
  stateListeners.forEach((cb) => {
    try {
      cb(engineState);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function getPythonEngineState(): PythonEngineState {
  return engineState;
}

export function subscribePythonEngine(
  listener: (state: PythonEngineState) => void
): () => void {
  stateListeners.add(listener);
  listener(engineState);
  return () => {
    stateListeners.delete(listener);
  };
}

// Worker management
let worker: Worker | null = null;
let workerBlobUrl: string | null = null;
let useMainThreadFallback = false;
let nextMsgId = 1;

let activeRun: PendingRun | null = null;
const pendingAcks = new Map<number, (val: unknown) => void>();
let workerSynced = false;

// Fallback main-thread Pyodide instance (ONLY used if browser CSP blocks Worker)
interface MainThreadPyodide {
  runPythonAsync: (code: string) => Promise<unknown>;
  loadPackagesFromImports: (code: string) => Promise<void>;
  loadPackage: (pkg: string) => Promise<void>;
  pyimport: (name: string) => { install: (pkg: string) => Promise<void>; destroy?: () => void };
  globals: { set: (k: string, v: unknown) => void };
  FS: { writeFile: (path: string, data: Uint8Array) => void; unlink: (path: string) => void; chdir: (dir: string) => void };
}
let mainPyodide: MainThreadPyodide | null = null;
let mainPyodidePromise: Promise<MainThreadPyodide> | null = null;

function clearActiveRunTimer() {
  if (activeRun?.timeoutId !== null && activeRun?.timeoutId !== undefined) {
    window.clearTimeout(activeRun.timeoutId);
    activeRun.timeoutId = null;
  }
}

function handleWorkerMessage(event: MessageEvent) {
  const msg = event.data;
  if (!msg || !msg.type) return;

  if (msg.type === 'status') {
    setEngineState({
      status: msg.status,
      message: msg.message || '',
      installingPackages: Array.isArray(msg.installingPackages)
        ? msg.installingPackages
        : [],
    });
    return;
  }

  if (msg.type === 'inited' || msg.type === 'ack') {
    const resolver = pendingAcks.get(msg.id);
    if (resolver) {
      pendingAcks.delete(msg.id);
      resolver(true);
    }
    return;
  }

  if (msg.type === 'variables') {
    const resolver = pendingAcks.get(msg.id);
    if (resolver) {
      pendingAcks.delete(msg.id);
      resolver(msg.variables ?? []);
    }
    return;
  }

  if (msg.type === 'execStarted') {
    if (activeRun && activeRun.id === msg.id) {
      clearActiveRunTimer();
      activeRun.timeoutId = window.setTimeout(() => {
        stopExecution(
          'Execution stopped (15s timeout — possible infinite loop). A fresh Python 3.14 kernel is starting.'
        );
      }, activeRun.timeoutMs);
    }
    return;
  }

  if (msg.type === 'stream') {
    if (activeRun && activeRun.id === msg.id && activeRun.onStream) {
      activeRun.onStream(msg.stream, msg.text);
    }
    return;
  }

  if (msg.type === 'result') {
    if (activeRun && activeRun.id === msg.id) {
      clearActiveRunTimer();
      const finished = activeRun;
      activeRun = null;
      const raw = msg.result as PythonExecResult & { testResults?: PythonTestResultItem[] };
      const testResults = Array.isArray(raw.testResults) ? raw.testResults : [];
      const allPassed =
        !raw.error &&
        !raw.stopped &&
        !raw.inputPrompt &&
        testResults.length > 0 &&
        testResults.every((t) => t.passed);
      finished.resolve({
        ...raw,
        testResults,
        allPassed,
      });
    }
  }
}

function spawnWorker(): Worker | null {
  if (useMainThreadFallback) return null;
  if (worker) return worker;

  try {
    if (typeof Worker === 'undefined') {
      throw new Error('Web Workers not supported');
    }
    if (!workerBlobUrl) {
      const source = buildWorkerSourceCode();
      const blob = new Blob([source], { type: 'text/javascript' });
      workerBlobUrl = URL.createObjectURL(blob);
    }
    const w = new Worker(workerBlobUrl, { type: 'module' });
    w.onmessage = handleWorkerMessage;
    w.onerror = () => {
      // Fallback to main thread if worker module import fails due to CSP
      if (engineState.status === 'idle' || engineState.status === 'loading') {
        try {
          w.terminate();
        } catch {
          // ignore
        }
        worker = null;
        useMainThreadFallback = true;
        setEngineState({
          usingFallbackMainThread: true,
          status: 'idle',
          message: 'Using main-thread Python fallback',
        });
      }
    };
    worker = w;
    workerSynced = false;
    return w;
  } catch {
    useMainThreadFallback = true;
    setEngineState({
      usingFallbackMainThread: true,
    });
    return null;
  }
}

async function ensureMainThreadPyodide(): Promise<MainThreadPyodide> {
  if (mainPyodide) return mainPyodide;
  if (!mainPyodidePromise) {
    mainPyodidePromise = (async () => {
      setEngineState({
        status: 'loading',
        message: 'Loading Python 3.14...',
        usingFallbackMainThread: true,
      });
      const mod = (await import(/* @vite-ignore */ PYODIDE_MJS_URL)) as {
        loadPyodide: (cfg: { indexURL: string }) => Promise<MainThreadPyodide>;
      };
      const instance = await mod.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
      try {
        instance.FS.chdir('/');
      } catch {
        // ignore
      }
      await instance.runPythonAsync(PYTHON_BOOTSTRAP_CODE);
      for (const f of getAllWorkspaceFilePayloads()) {
        instance.FS.writeFile('/' + f.name, f.bytes);
      }
      mainPyodide = instance;
      setEngineState({ status: 'ready', message: 'Python 3.14 Ready' });
      return instance;
    })().catch((err) => {
      mainPyodidePromise = null;
      setEngineState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Python load failed',
      });
      throw err;
    });
  }
  return mainPyodidePromise;
}

export function isPythonReady(): boolean {
  return engineState.status === 'ready' || engineState.status === 'running';
}

/**
 * Background pre-warm when user navigates into Code IDE, Lab, or Notebooks.
 */
export function prewarmPython(): void {
  if (engineState.status === 'ready' || engineState.status === 'loading' || engineState.status === 'running') {
    return;
  }
  const w = spawnWorker();
  if (w) {
    const id = nextMsgId++;
    workerSynced = true;
    w.postMessage({
      type: 'init',
      id,
      files: getAllWorkspaceFilePayloads(),
    });
  } else {
    void ensureMainThreadPyodide().catch(() => {
      // Errors surfaced via engineState
    });
  }
}

export function syncWorkspaceFileToKernel(name: string, bytes: Uint8Array): void {
  if (useMainThreadFallback) {
    if (mainPyodide) {
      mainPyodide.FS.writeFile('/' + name, bytes);
    }
    return;
  }
  if (!worker) return;
  const id = nextMsgId++;
  worker.postMessage({
    type: 'syncFiles',
    id,
    files: [{ name, bytes }],
  });
}

registerWorkspaceKernelSync((name, bytes) => {
  syncWorkspaceFileToKernel(name, bytes);
});

export function deleteWorkspaceFileFromKernel(name: string): void {
  if (useMainThreadFallback) {
    if (mainPyodide) {
      try {
        mainPyodide.FS.unlink('/' + name);
      } catch {
        // ignore
      }
    }
    return;
  }
  if (!worker) return;
  const id = nextMsgId++;
  worker.postMessage({ type: 'deleteFile', id, name });
}

export async function resetPythonNamespace(): Promise<void> {
  if (useMainThreadFallback) {
    if (mainPyodide) {
      await mainPyodide.runPythonAsync('_pypath_reset_ns()');
    }
    return;
  }
  if (!worker) return;
  const id = nextMsgId++;
  await new Promise<void>((resolve) => {
    pendingAcks.set(id, () => resolve());
    worker?.postMessage({ type: 'resetNamespace', id });
    window.setTimeout(() => {
      if (pendingAcks.has(id)) {
        pendingAcks.delete(id);
        resolve();
      }
    }, 3000);
  });
}

/**
 * Terminate active worker immediately (free RAM or abort runaway loop) and spawn fresh worker silently.
 */
export function stopExecution(reason = 'Execution stopped'): void {
  clearActiveRunTimer();
  const running = activeRun;
  activeRun = null;

  if (worker) {
    try {
      worker.terminate();
    } catch {
      // ignore
    }
    worker = null;
    workerSynced = false;
  }

  pendingAcks.forEach((fn) => fn([]));
  pendingAcks.clear();

  if (running) {
    running.resolve({
      stdout: '',
      stderr: '',
      result: null,
      error: reason,
      richOutputs: [],
      figures: [],
      stopped: true,
      durationMs: 0,
      testResults: [],
      allPassed: false,
    });
  }

  setEngineState({
    status: 'loading',
    message: 'Restarting Python 3.14...',
    installingPackages: [],
  });

  // Silently spin up a fresh worker so next Run is instant
  const fresh = spawnWorker();
  if (fresh) {
    workerSynced = true;
    fresh.postMessage({
      type: 'init',
      id: nextMsgId++,
      files: getAllWorkspaceFilePayloads(),
    });
  } else {
    setEngineState({ status: 'ready', message: 'Python 3.14 Ready' });
  }
}

export async function restartKernel(): Promise<void> {
  stopExecution('Kernel restarted (RAM freed)');
}

export async function inspectPythonVariables(): Promise<PythonVariableInfo[]> {
  if (useMainThreadFallback) {
    if (!mainPyodide) return [];
    const raw = String(await mainPyodide.runPythonAsync('_pypath_inspect_vars()'));
    return JSON.parse(raw) as PythonVariableInfo[];
  }
  const w = spawnWorker();
  if (!w) return [];
  if (!workerSynced) {
    workerSynced = true;
    w.postMessage({
      type: 'init',
      id: nextMsgId++,
      files: getAllWorkspaceFilePayloads(),
    });
  }
  const id = nextMsgId++;
  return new Promise<PythonVariableInfo[]>((resolve) => {
    pendingAcks.set(id, (vars) =>
      resolve(Array.isArray(vars) ? (vars as PythonVariableInfo[]) : [])
    );
    w.postMessage({ type: 'inspectVariables', id });
    window.setTimeout(() => {
      if (pendingAcks.has(id)) {
        pendingAcks.delete(id);
        resolve([]);
      }
    }, 5000);
  });
}

export async function runPython(
  code: string,
  options: RunPythonOptions = {}
): Promise<PythonRunWithTestsResult> {
  const {
    persistent = true,
    autoInput = false,
    suppliedInputs = [],
    tests = [],
    timeoutMs = 15000,
    onStream,
  } = options;

  // Main-thread fallback path (only when browser CSP blocks Worker creation)
  if (useMainThreadFallback) {
    const start = performance.now();
    try {
      const instance = await ensureMainThreadPyodide();
      setEngineState({ status: 'running', message: 'Running Python...' });
      await instance.loadPackagesFromImports(code);
      const streamEmitter = (stream: 'stdout' | 'stderr', text: string) => {
        if (onStream) onStream(stream, String(text));
      };
      instance.globals.set('_pypath_arg_code', code);
      instance.globals.set('_pypath_arg_persistent', persistent);
      instance.globals.set('_pypath_arg_auto_input', autoInput);
      instance.globals.set('_pypath_arg_inputs', JSON.stringify(suppliedInputs));
      instance.globals.set('_pypath_arg_tests', JSON.stringify(tests));
      instance.globals.set('_pypath_arg_emitter', streamEmitter);
      const rawJson = String(
        await instance.runPythonAsync(
          '_pypath_exec(_pypath_arg_code, _pypath_arg_persistent, _pypath_arg_auto_input, _pypath_arg_inputs, _pypath_arg_tests, _pypath_arg_emitter)'
        )
      );
      const parsed = JSON.parse(rawJson);
      setEngineState({ status: 'ready', message: 'Python 3.14 Ready' });
      const testResults = Array.isArray(parsed.testResults) ? parsed.testResults : [];
      return {
        stdout: parsed.stdout || '',
        stderr: parsed.stderr || '',
        result: parsed.result ?? null,
        error: parsed.error ?? null,
        errorLine: parsed.errorLine ?? null,
        richOutputs: Array.isArray(parsed.richOutputs) ? parsed.richOutputs : [],
        figures: Array.isArray(parsed.figures) ? parsed.figures : [],
        inputPrompt: parsed.inputPrompt ?? null,
        testResults,
        allPassed:
          !parsed.error &&
          !parsed.inputPrompt &&
          testResults.length > 0 &&
          testResults.every((t: PythonTestResultItem) => t.passed),
        durationMs: Math.max(1, Math.round(performance.now() - start)),
      };
    } catch (err) {
      setEngineState({ status: 'ready', message: 'Python 3.14 Ready' });
      return {
        stdout: '',
        stderr: '',
        result: null,
        error: err instanceof Error ? err.message : 'Python execution failed.',
        richOutputs: [],
        figures: [],
        testResults: [],
        allPassed: false,
        durationMs: Math.max(1, Math.round(performance.now() - start)),
      };
    }
  }

  // Abort any stale running execution cleanly
  if (activeRun) {
    stopExecution('Interrupted by a new run');
  }

  const w = spawnWorker();
  if (!w) {
    return runPython(code, options);
  }

  if (!workerSynced) {
    workerSynced = true;
    w.postMessage({
      type: 'init',
      id: nextMsgId++,
      files: getAllWorkspaceFilePayloads(),
    });
  }

  const id = nextMsgId++;
  return new Promise<PythonRunWithTestsResult>((resolve) => {
    activeRun = {
      id,
      resolve,
      onStream,
      timeoutId: null,
      timeoutMs,
    };

    w.postMessage({
      type: 'run',
      id,
      code,
      persistent,
      autoInput,
      suppliedInputs,
      tests,
    });
  });
}
