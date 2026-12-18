export const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
export const PYODIDE_MJS_URL = `${PYODIDE_INDEX_URL}pyodide.mjs`;

export const PYTHON_BOOTSTRAP_CODE = `
import ast
import base64
import builtins
import io
import json
import os
import sys
import traceback
import types

# Persistent user namespace
_PYPATH_NS = {"__name__": "__main__"}
_PYPATH_FIGURES = []
_PYPATH_RICH = []
_PYPATH_STREAM_FN = None

class _PyPathInputRequest(BaseException):
    def __init__(self, prompt):
        self.prompt = prompt
        super().__init__(prompt)

def _pypath_extract_df_table(obj, max_rows=50, max_cols=16):
    try:
        cls_name = type(obj).__name__
        mod_name = type(obj).__module__ or ""
        if "pandas" in mod_name and cls_name in ("DataFrame", "Series"):
            if cls_name == "Series":
                df = obj.to_frame()
            else:
                df = obj
            total_rows, total_cols = int(df.shape[0]), int(df.shape[1])
            truncated = total_rows > max_rows or total_cols > max_cols
            sliced = df.iloc[:max_rows, :max_cols]
            idx_name = str(sliced.index.name) if sliced.index.name is not None else ""
            headers = [idx_name] + [str(c) for c in sliced.columns]
            rows = []
            for idx_val, row in sliced.iterrows():
                r_cells = [str(idx_val)]
                for val in row.tolist():
                    if val is None or (isinstance(val, float) and val != val):
                        r_cells.append("NaN")
                    elif isinstance(val, float):
                        r_cells.append(f"{val:.4g}" if abs(val) >= 10000 or (0 < abs(val) < 0.001) else f"{val:.4f}".rstrip("0").rstrip("."))
                    else:
                        s = str(val)
                        r_cells.append(s[:80] + ("…" if len(s) > 80 else ""))
                rows.append(r_cells)
            return {
                "kind": "table",
                "table": {
                    "headers": headers,
                    "rows": rows,
                    "shape": [total_rows, total_cols],
                    "truncated": truncated,
                }
            }
    except Exception:
        pass
    return None

def _pypath_capture_rich(obj):
    if obj is None:
        return False
    # 1. Pandas DataFrame / Series
    tbl = _pypath_extract_df_table(obj)
    if tbl is not None:
        _PYPATH_RICH.append(tbl)
        return True
    # 2. Explicit PyPath / IPython display wrappers
    if isinstance(obj, _PyPathDisplayObj):
        if obj.kind == "image-png" and obj.data:
            _PYPATH_FIGURES.append(obj.data)
            return True
        if obj.kind in ("markdown", "text") and obj.data is not None:
            _PYPATH_RICH.append({"kind": obj.kind, "data": str(obj.data)})
            return True
        if obj.kind == "html" and obj.data:
            _PYPATH_RICH.append({"kind": "text", "data": str(obj.data)})
            return True
    # 3. Objects exposing _repr_png_()
    if hasattr(obj, "_repr_png_") and callable(obj._repr_png_):
        try:
            png = obj._repr_png_()
            if isinstance(png, bytes):
                _PYPATH_FIGURES.append(base64.b64encode(png).decode("ascii"))
                return True
            if isinstance(png, str) and png:
                _PYPATH_FIGURES.append(png)
                return True
        except Exception:
            pass
    return False

class _PyPathDisplayObj:
    def __init__(self, kind, data):
        self.kind = kind
        self.data = data
    def __repr__(self):
        return str(self.data)[:120]

def _install_ipython_shim():
    if "IPython" in sys.modules and "IPython.display" in sys.modules:
        return
    ip_mod = types.ModuleType("IPython")
    disp_mod = types.ModuleType("IPython.display")

    def display(*objs, **kwargs):
        for o in objs:
            if not _pypath_capture_rich(o):
                if o is not None:
                    print(repr(o))

    def HTML(data="", **kwargs):
        return _PyPathDisplayObj("html", str(data))

    def Markdown(data="", **kwargs):
        return _PyPathDisplayObj("markdown", str(data))

    def Image(data=None, filename=None, **kwargs):
        b64 = ""
        if filename and os.path.exists(filename):
            with open(filename, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("ascii")
        elif isinstance(data, bytes):
            b64 = base64.b64encode(data).decode("ascii")
        elif isinstance(data, str):
            b64 = data
        return _PyPathDisplayObj("image-png", b64)

    def clear_output(wait=False):
        pass

    disp_mod.display = display
    disp_mod.HTML = HTML
    disp_mod.Markdown = Markdown
    disp_mod.Image = Image
    disp_mod.clear_output = clear_output
    ip_mod.display = disp_mod

    sys.modules["IPython"] = ip_mod
    sys.modules["IPython.display"] = disp_mod
    builtins.display = display

_install_ipython_shim()

def _pypath_hook_matplotlib():
    if "matplotlib" not in sys.modules:
        return
    try:
        import matplotlib
        matplotlib.use("Agg", force=True)
        import matplotlib.pyplot as plt
        if not getattr(plt, "_pypath_hooked", False):
            def _capture_and_close(*args, **kwargs):
                for num in list(plt.get_fignums()):
                    fig = plt.figure(num)
                    buf = io.BytesIO()
                    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
                    buf.seek(0)
                    _PYPATH_FIGURES.append(base64.b64encode(buf.read()).decode("ascii"))
                    buf.close()
                plt.close("all")
            plt.show = _capture_and_close
            plt._pypath_hooked = True
    except Exception:
        pass

def _pypath_flush_matplotlib():
    if "matplotlib.pyplot" not in sys.modules:
        return
    try:
        import matplotlib.pyplot as plt
        fignums = list(plt.get_fignums())
        if fignums:
            for num in fignums:
                fig = plt.figure(num)
                buf = io.BytesIO()
                fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor="white")
                buf.seek(0)
                _PYPATH_FIGURES.append(base64.b64encode(buf.read()).decode("ascii"))
                buf.close()
        # CRITICAL IPHONE RAM GUARD: always close all matplotlib figures
        plt.close("all")
    except Exception:
        pass

class _StreamWriter(io.TextIOBase):
    def __init__(self, stream_name, buf, emitter):
        self.stream_name = stream_name
        self.buf = buf
        self.emitter = emitter
    def write(self, s):
        if not s:
            return 0
        self.buf.write(s)
        if self.emitter is not None:
            try:
                self.emitter(self.stream_name, s)
            except Exception:
                pass
        return len(s)
    def flush(self):
        pass

def _pypath_reset_ns():
    global _PYPATH_NS
    _PYPATH_NS = {"__name__": "__main__"}
    _pypath_flush_matplotlib()

def _pypath_inspect_vars():
    items = []
    for k, v in _PYPATH_NS.items():
        if k.startswith("_") or isinstance(v, types.ModuleType):
            continue
        tname = type(v).__name__
        shape_str = None
        try:
            if hasattr(v, "shape") and isinstance(v.shape, tuple):
                shape_str = " × ".join(str(x) for x in v.shape)
            elif isinstance(v, (list, tuple, dict, set)):
                shape_str = f"len={len(v)}"
        except Exception:
            pass
        try:
            rep = repr(v).replace("\\n", " ")
            if len(rep) > 100:
                rep = rep[:100] + "…"
        except Exception:
            rep = f"<{tname}>"
        items.append({
            "name": k,
            "type": tname,
            "preview": rep,
            "shape": shape_str,
        })
    return json.dumps(items[:80])

def _pypath_exec(user_code, persistent=True, auto_input=False, supplied_inputs_json="[]", tests_json="[]", stream_emitter=None):
    global _PYPATH_FIGURES, _PYPATH_RICH
    _PYPATH_FIGURES = []
    _PYPATH_RICH = []

    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    old_stdout, old_stderr = sys.stdout, sys.stderr
    old_input = builtins.input

    sys.stdout = _StreamWriter("stdout", stdout_buf, stream_emitter)
    sys.stderr = _StreamWriter("stderr", stderr_buf, stream_emitter)

    supplied = json.loads(supplied_inputs_json) if supplied_inputs_json else []
    input_cursor = [0]

    def _custom_input(prompt=""):
        prompt_str = str(prompt) if prompt is not None else ""
        if input_cursor[0] < len(supplied):
            val = str(supplied[input_cursor[0]])
            input_cursor[0] += 1
            if prompt_str:
                print(f"{prompt_str}{val}")
            return val
        if auto_input:
            lower = prompt_str.lower()
            if any(w in lower for w in ("age", "num", "price", "amount", "score", "qty", "rate", "year", "count", "usd", "budget")):
                mock_val = "42"
            elif "email" in lower:
                mock_val = "learner@pypath.dev"
            elif "yes" in lower or "y/n" in lower:
                mock_val = "yes"
            else:
                mock_val = "PyPath Learner"
            print(f"{prompt_str}[Auto-input used: {mock_val}]")
            return mock_val
        raise _PyPathInputRequest(prompt_str or "Enter input:")

    builtins.input = _custom_input

    ns = _PYPATH_NS if persistent else {"__name__": "__main__"}
    if not persistent:
        ns["display"] = builtins.display

    last_val = None
    error_text = None
    error_line = None
    input_prompt = None
    test_results = []

    # Pre-hook matplotlib if already loaded
    _pypath_hook_matplotlib()

    try:
        # Ensure working directory has '/' in sys.path so uploaded .py modules import cleanly
        if "/" not in sys.path:
            sys.path.insert(0, "/")
        if os.getcwd() not in sys.path:
            sys.path.insert(0, os.getcwd())

        tree = ast.parse(user_code, filename="<pypath>", mode="exec")
        last_expr = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_expr = ast.Expression(tree.body.pop().value)
        if tree.body:
            exec(compile(tree, "<pypath>", "exec"), ns)
            _pypath_hook_matplotlib()
        if last_expr is not None:
            val = eval(compile(last_expr, "<pypath>", "eval"), ns)
            _pypath_hook_matplotlib()
            if val is not None:
                captured = _pypath_capture_rich(val)
                if not captured:
                    last_val = repr(val)
        _pypath_flush_matplotlib()
    except _PyPathInputRequest as req:
        input_prompt = req.prompt
        _pypath_flush_matplotlib()
    except SyntaxError as se:
        error_line = se.lineno
        error_text = f"SyntaxError: {se.msg} (line {se.lineno})"
        if se.text:
            error_text += f"\\n  {se.text.rstrip()}"
            if se.offset:
                error_text += f"\\n  {' ' * max(0, se.offset - 1)}^"
        _pypath_flush_matplotlib()
    except Exception:
        exc_type, exc_val, exc_tb = sys.exc_info()
        tb_entries = traceback.extract_tb(exc_tb)
        for frame in reversed(tb_entries):
            if frame.filename == "<pypath>":
                error_line = frame.lineno
                break
        tb_lines = traceback.format_exc().splitlines()
        filtered = []
        skip_next = False
        for line in tb_lines:
            if 'File "<exec>"' in line or '_pypath_exec' in line:
                skip_next = True
                continue
            if skip_next and line.startswith("    "):
                skip_next = False
                continue
            skip_next = False
            filtered.append(line)
        error_text = "\\n".join(filtered).strip() or traceback.format_exc().strip()
        _pypath_flush_matplotlib()

    tests = json.loads(tests_json) if tests_json else []
    if tests and input_prompt is None:
        for t in tests:
            label = t.get("label", "Test")
            assert_code = t.get("assertCode", "")
            if error_text is not None:
                test_results.append({
                    "label": label,
                    "passed": False,
                    "error": "Skipped due to error in your code"
                })
                continue
            try:
                exec(compile(assert_code, "<test>", "exec"), ns)
                test_results.append({"label": label, "passed": True})
            except AssertionError as ae:
                msg = str(ae).strip() or "Assertion failed — check your output or variable values."
                test_results.append({"label": label, "passed": False, "error": msg})
            except Exception as exc:
                test_results.append({
                    "label": label,
                    "passed": False,
                    "error": f"{type(exc).__name__}: {exc}"
                })

    sys.stdout, sys.stderr = old_stdout, old_stderr
    builtins.input = old_input

    return json.dumps({
        "stdout": stdout_buf.getvalue(),
        "stderr": stderr_buf.getvalue(),
        "result": last_val,
        "error": error_text,
        "errorLine": error_line,
        "richOutputs": _PYPATH_RICH,
        "figures": _PYPATH_FIGURES,
        "inputPrompt": input_prompt,
        "testResults": test_results,
    })
`;

/**
 * Preprocess Jupyter magics and detect native-only packages unavailable in WASM.
 * Shared between Web Worker and Main-Thread Fallback!
 */
export const PREPROCESS_HELPER_JS = `
const PIP_ALIASES = {
  sklearn: 'scikit-learn',
  pil: 'pillow',
  pillow: 'pillow',
  bs4: 'beautifulsoup4',
  yaml: 'pyyaml',
  dateutil: 'python-dateutil',
};

const UNSUPPORTED_WASM_PKGS = new Set([
  'torch',
  'torchvision',
  'torchaudio',
  'tensorflow',
  'tf',
  'keras',
  'lightgbm',
  'xgboost',
  'catboost',
  'cv2',
  'opencv',
  'opencv-python',
  'pyspark',
  'cuda',
  'cupy',
]);

const KNOWN_PYODIDE_IMPORTS = {
  numpy: 'numpy',
  np: 'numpy',
  pandas: 'pandas',
  pd: 'pandas',
  matplotlib: 'matplotlib',
  plt: 'matplotlib',
  seaborn: 'seaborn',
  sns: 'seaborn',
  scipy: 'scipy',
  sklearn: 'scikit-learn',
  statsmodels: 'statsmodels',
  sympy: 'sympy',
  PIL: 'pillow',
  networkx: 'networkx',
  openpyxl: 'openpyxl',
  bs4: 'beautifulsoup4',
};

function preprocessCellCode(rawCode) {
  const lines = rawCode.split('\\n');
  const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() || '';
  if (/^%%script\\s+false\\b/i.test(firstNonEmpty)) {
    return { skippedBadge: 'Skipped (%%script false)', cleanedCode: '', pipPackages: [], wasmBlocked: [] };
  }

  const pipPackages = [];
  const wasmBlocked = new Set();
  const keptLines = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // Ignore %matplotlib inline / widget / notebook / qt
    if (/^%matplotlib\\b/i.test(trimmed)) {
      keptLines.push('# ' + trimmed);
      continue;
    }

    // Intercept !pip install ... or %pip install ...
    const pipMatch = trimmed.match(/^(?:!|%)(?:pip3?|uv\\s+pip)\\s+install\\s+(.+)$/i);
    if (pipMatch) {
      const tokens = pipMatch[1]
        .split(/\\s+/)
        .filter((tok) => tok && !tok.startsWith('-') && !tok.startsWith('http'));
      for (const rawTok of tokens) {
        const cleanName = rawTok.replace(/[<>=!~].*$/, '').replace(/^["']|["']$/g, '').trim();
        if (!cleanName) continue;
        const lower = cleanName.toLowerCase();
        if (UNSUPPORTED_WASM_PKGS.has(lower)) {
          wasmBlocked.add(cleanName);
        } else {
          pipPackages.push(PIP_ALIASES[lower] || cleanName);
        }
      }
      keptLines.push('# handled via micropip: ' + trimmed);
      continue;
    }

    // Ignore other single-line shell/magic commands safely
    if (/^(?:%timeit|%time|%load_ext|%config|%%time|!ls|!pwd)\\b/i.test(trimmed)) {
      keptLines.push('# ' + trimmed);
      continue;
    }

    // Check imports for unsupported native C++/GPU packages
    const importMatch = trimmed.match(/^(?:import|from)\\s+([a-zA-Z0-9_]+)/);
    if (importMatch) {
      const mod = importMatch[1];
      if (UNSUPPORTED_WASM_PKGS.has(mod.toLowerCase())) {
        wasmBlocked.add(mod);
      }
    }

    keptLines.push(line);
  }

  const cleanedCode = keptLines.join('\\n');

  // Detect likely scientific packages for live status pill
  const detectedImports = new Set();
  const importRegex = /^\\s*(?:import|from)\\s+([a-zA-Z0-9_]+)/gm;
  let m;
  while ((m = importRegex.exec(cleanedCode)) !== null) {
    const pkg = KNOWN_PYODIDE_IMPORTS[m[1]];
    if (pkg) detectedImports.add(pkg);
  }

  return {
    skippedBadge: null,
    cleanedCode,
    pipPackages: Array.from(new Set(pipPackages)),
    detectedImports: Array.from(detectedImports),
    wasmBlocked: Array.from(wasmBlocked),
  };
}
`;

export function buildWorkerSourceCode(): string {
  const escapedBootstrap = JSON.stringify(PYTHON_BOOTSTRAP_CODE);
  return `
import { loadPyodide } from '${PYODIDE_MJS_URL}';

${PREPROCESS_HELPER_JS}

const BOOTSTRAP_CODE = ${escapedBootstrap};
let pyodide = null;
let initPromise = null;
const installedSet = new Set();

async function ensureReady() {
  if (pyodide) return pyodide;
  if (!initPromise) {
    initPromise = (async () => {
      self.postMessage({ type: 'status', status: 'loading', message: 'Loading Python 3.14...' });
      const instance = await loadPyodide({
        indexURL: '${PYODIDE_INDEX_URL}',
      });
      // Ensure working directory is '/' so uploaded files resolve immediately
      try {
        instance.FS.chdir('/');
      } catch {}
      await instance.runPythonAsync(BOOTSTRAP_CODE);
      pyodide = instance;
      self.postMessage({ type: 'status', status: 'ready', message: 'Python 3.14 Ready' });
      return instance;
    })().catch((err) => {
      initPromise = null;
      const msg = err && err.message ? err.message : 'Failed to initialize Python 3.14';
      self.postMessage({ type: 'status', status: 'error', message: msg });
      throw err;
    });
  }
  return initPromise;
}

function writeFileToFS(instance, name, bytes) {
  const safePath = name.startsWith('/') ? name : '/' + name;
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  instance.FS.writeFile(safePath, data);
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg || !msg.type) return;

  try {
    if (msg.type === 'init') {
      const instance = await ensureReady();
      if (Array.isArray(msg.files)) {
        for (const f of msg.files) {
          writeFileToFS(instance, f.name, f.bytes);
        }
      }
      self.postMessage({ type: 'inited', id: msg.id });
      return;
    }

    if (msg.type === 'syncFiles') {
      const instance = await ensureReady();
      if (Array.isArray(msg.files)) {
        for (const f of msg.files) {
          writeFileToFS(instance, f.name, f.bytes);
        }
      }
      self.postMessage({ type: 'ack', id: msg.id });
      return;
    }

    if (msg.type === 'deleteFile') {
      const instance = await ensureReady();
      const safePath = msg.name.startsWith('/') ? msg.name : '/' + msg.name;
      try {
        instance.FS.unlink(safePath);
      } catch {}
      self.postMessage({ type: 'ack', id: msg.id });
      return;
    }

    if (msg.type === 'resetNamespace') {
      const instance = await ensureReady();
      await instance.runPythonAsync('_pypath_reset_ns()');
      self.postMessage({ type: 'ack', id: msg.id });
      return;
    }

    if (msg.type === 'inspectVariables') {
      const instance = await ensureReady();
      const raw = String(await instance.runPythonAsync('_pypath_inspect_vars()'));
      self.postMessage({ type: 'variables', id: msg.id, variables: JSON.parse(raw) });
      return;
    }

    if (msg.type === 'run') {
      const startTime = performance.now();
      const pre = preprocessCellCode(msg.code || '');

      if (pre.skippedBadge) {
        self.postMessage({
          type: 'result',
          id: msg.id,
          result: {
            stdout: '',
            stderr: '',
            result: null,
            error: null,
            richOutputs: [],
            figures: [],
            skippedBadge: pre.skippedBadge,
            durationMs: 1,
          },
        });
        return;
      }

      if (pre.wasmBlocked.length > 0) {
        self.postMessage({
          type: 'result',
          id: msg.id,
          result: {
            stdout: '',
            stderr: '',
            result: null,
            error: null,
            richOutputs: [],
            figures: [],
            wasmNotice:
              'Browser WebAssembly notice: ' +
              pre.wasmBlocked.join(', ') +
              ' requires native C++/GPU binaries unavailable in browser Pyodide WASM. Other cells in your notebook will continue normally.',
            durationMs: 1,
          },
        });
        return;
      }

      const instance = await ensureReady();

      // Auto-install imports & pip magics
      const toInstall = [];
      for (const p of [...pre.detectedImports, ...pre.pipPackages]) {
        if (!installedSet.has(p)) toInstall.push(p);
      }
      if (toInstall.length > 0) {
        self.postMessage({
          type: 'status',
          status: 'installing',
          installingPackages: toInstall,
          message: 'Installing ' + toInstall.slice(0, 3).join(', ') + '...',
        });
      }

      try {
        if (pre.cleanedCode.trim()) {
          await instance.loadPackagesFromImports(pre.cleanedCode);
          for (const p of pre.detectedImports) installedSet.add(p);
        }
        if (pre.pipPackages.length > 0) {
          await instance.loadPackage('micropip');
          const micropip = instance.pyimport('micropip');
          for (const pkg of pre.pipPackages) {
            if (!installedSet.has(pkg)) {
              await micropip.install(pkg);
              installedSet.add(pkg);
            }
          }
          if (typeof micropip.destroy === 'function') micropip.destroy();
        }
      } catch (pkgErr) {
        self.postMessage({
          type: 'status',
          status: 'ready',
          message: 'Python 3.14 Ready',
        });
        self.postMessage({
          type: 'result',
          id: msg.id,
          result: {
            stdout: '',
            stderr: '',
            result: null,
            error:
              'Package install error: ' +
              (pkgErr && pkgErr.message ? pkgErr.message : String(pkgErr)),
            richOutputs: [],
            figures: [],
            durationMs: Math.max(1, Math.round(performance.now() - startTime)),
          },
        });
        return;
      }

      // Notify main thread that packages are ready and actual Python execution begins (starts 15s runaway timer)
      self.postMessage({
        type: 'execStarted',
        id: msg.id,
      });
      self.postMessage({
        type: 'status',
        status: 'running',
        message: 'Running Python...',
      });

      const streamEmitter = (streamName, text) => {
        self.postMessage({
          type: 'stream',
          id: msg.id,
          stream: streamName,
          text: String(text),
        });
      };

      instance.globals.set('_pypath_arg_code', pre.cleanedCode);
      instance.globals.set('_pypath_arg_persistent', Boolean(msg.persistent));
      instance.globals.set('_pypath_arg_auto_input', Boolean(msg.autoInput));
      instance.globals.set(
        '_pypath_arg_inputs',
        JSON.stringify(Array.isArray(msg.suppliedInputs) ? msg.suppliedInputs : [])
      );
      instance.globals.set(
        '_pypath_arg_tests',
        JSON.stringify(Array.isArray(msg.tests) ? msg.tests : [])
      );
      instance.globals.set('_pypath_arg_emitter', streamEmitter);

      const rawJson = String(
        await instance.runPythonAsync(
          '_pypath_exec(_pypath_arg_code, _pypath_arg_persistent, _pypath_arg_auto_input, _pypath_arg_inputs, _pypath_arg_tests, _pypath_arg_emitter)'
        )
      );

      const parsed = JSON.parse(rawJson);
      self.postMessage({
        type: 'status',
        status: 'ready',
        message: 'Python 3.14 Ready',
      });
      self.postMessage({
        type: 'result',
        id: msg.id,
        result: {
          stdout: parsed.stdout || '',
          stderr: parsed.stderr || '',
          result: parsed.result ?? null,
          error: parsed.error ?? null,
          errorLine: parsed.errorLine ?? null,
          richOutputs: Array.isArray(parsed.richOutputs) ? parsed.richOutputs : [],
          figures: Array.isArray(parsed.figures) ? parsed.figures : [],
          inputPrompt: parsed.inputPrompt ?? null,
          testResults: Array.isArray(parsed.testResults) ? parsed.testResults : [],
          durationMs: Math.max(1, Math.round(performance.now() - startTime)),
        },
      });
    }
  } catch (err) {
    self.postMessage({
      type: 'status',
      status: 'ready',
      message: 'Python 3.14 Ready',
    });
    self.postMessage({
      type: 'result',
      id: msg.id,
      result: {
        stdout: '',
        stderr: '',
        result: null,
        error: err && err.message ? err.message : 'Python execution failed.',
        richOutputs: [],
        figures: [],
        durationMs: 1,
      },
    });
  }
};
`;
}
