import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eraser, Redo2, Undo2 } from 'lucide-react';

interface PythonCodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  onRun?: () => void;
  onSave?: () => void;
  errorLine?: number | null;
  minHeight?: number;
  maxHeight?: number;
  placeholder?: string;
  showAccessoryBar?: boolean;
  ariaLabel?: string;
}

const PY_KEYWORDS = new Set([
  'False',
  'None',
  'True',
  'and',
  'as',
  'assert',
  'async',
  'await',
  'break',
  'class',
  'continue',
  'def',
  'del',
  'elif',
  'else',
  'except',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'try',
  'while',
  'with',
  'yield',
]);

const PY_BUILTINS = new Set([
  'print',
  'len',
  'range',
  'type',
  'int',
  'float',
  'str',
  'bool',
  'list',
  'dict',
  'set',
  'tuple',
  'sum',
  'min',
  'max',
  'abs',
  'round',
  'sorted',
  'enumerate',
  'zip',
  'input',
  'open',
  'map',
  'filter',
  'isinstance',
  'help',
  'display',
]);

function highlightPythonLine(line: string): React.ReactNode {
  if (!line) return '\u00A0';

  // Fast safe tokenizer -> React nodes (zero raw HTML)
  const tokens: React.ReactNode[] = [];
  const regex =
    /(#.*$)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_][A-Za-z0-9_]*)\b|([+\-*/%=<>!&|^~]+)|([()[\]{}:,.])/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(line.slice(lastIndex, match.index));
    }

    const [full, comment, strLit, numLit, ident, op, punct] = match;
    if (comment) {
      tokens.push(
        <span key={key++} className="text-[#7C8292] italic">
          {comment}
        </span>
      );
    } else if (strLit) {
      tokens.push(
        <span key={key++} className="text-[#7CE38B]">
          {strLit}
        </span>
      );
    } else if (numLit) {
      tokens.push(
        <span key={key++} className="text-[#FFB86C]">
          {numLit}
        </span>
      );
    } else if (ident) {
      if (PY_KEYWORDS.has(ident)) {
        tokens.push(
          <span key={key++} className="text-[#C792EA] font-semibold">
            {ident}
          </span>
        );
      } else if (PY_BUILTINS.has(ident)) {
        tokens.push(
          <span key={key++} className="text-[#64D2FF]">
            {ident}
          </span>
        );
      } else {
        tokens.push(
          <span key={key++} className="text-[#F5F5F7]">
            {ident}
          </span>
        );
      }
    } else if (op) {
      tokens.push(
        <span key={key++} className="text-[#FF79C6]">
          {op}
        </span>
      );
    } else if (punct) {
      tokens.push(
        <span key={key++} className="text-[#B8BCC8]">
          {punct}
        </span>
      );
    } else {
      tokens.push(full);
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push(line.slice(lastIndex));
  }

  return tokens;
}

const ACCESSORY_SYMBOLS: { label: string; insert: string; cursorOffset?: number }[] = [
  { label: 'Tab', insert: '    ' },
  { label: ':', insert: ':' },
  { label: '()', insert: '()', cursorOffset: 1 },
  { label: '[]', insert: '[]', cursorOffset: 1 },
  { label: '{}', insert: '{}', cursorOffset: 1 },
  { label: '""', insert: '""', cursorOffset: 1 },
  { label: "''", insert: "''", cursorOffset: 1 },
  { label: '=', insert: ' = ' },
  { label: '#', insert: '# ' },
  { label: '_', insert: '_' },
];

export const PythonCodeEditor: React.FC<PythonCodeEditorProps> = ({
  value,
  onChange,
  onRun,
  onSave,
  errorLine = null,
  minHeight = 200,
  maxHeight = 520,
  placeholder = '# Write Python 3.14 code here...',
  showAccessoryBar = true,
  ariaLabel = 'Python Code Editor',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLDivElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const [activeLine, setActiveLine] = useState(1);
  const [accessoryExpanded, setAccessoryExpanded] = useState(true);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  const lines = useMemo(() => value.split('\n'), [value]);

  const commitChange = (next: string) => {
    if (next === value) return;
    setUndoStack((prev) => [...prev.slice(-49), value]);
    setRedoStack([]);
    onChange(next);
  };

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const updateActiveLine = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const pos = ta.selectionStart ?? 0;
    const lineNum = value.slice(0, pos).split('\n').length;
    setActiveLine(lineNum);
  };

  const insertSnippet = (insert: string, cursorOffset?: number) => {
    const ta = textareaRef.current;
    if (!ta) {
      commitChange(value + insert);
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = value.slice(start, end);

    let next: string;
    let nextPos: number;
    if (selected && cursorOffset === 1 && insert.length === 2) {
      // Wrap selected text in matching pair
      next = `${value.slice(0, start)}${insert[0]}${selected}${insert[1]}${value.slice(end)}`;
      nextPos = end + 2;
    } else {
      next = `${value.slice(0, start)}${insert}${value.slice(end)}`;
      nextPos = start + (cursorOffset ?? insert.length);
    }

    commitChange(next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.selectionStart = ta.selectionEnd = nextPos;
      updateActiveLine();
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev.slice(-49), value]);
    onChange(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev.slice(-49), value]);
    onChange(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;

    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (onRun) onRun();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (onSave) onSave();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      if (undoStack.length > 0) {
        e.preventDefault();
        handleUndo();
      }
      return;
    }

    if (
      (e.metaKey || e.ctrlKey) &&
      ((e.shiftKey && e.key.toLowerCase() === 'z') || e.key.toLowerCase() === 'y')
    ) {
      if (redoStack.length > 0) {
        e.preventDefault();
        handleRedo();
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;

      if (e.shiftKey) {
        // Outdent current line(s)
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const selectedBlock = value.slice(lineStart, end);
        const outdented = selectedBlock.replace(/^ {1,4}/gm, '');
        const removedTotal = selectedBlock.length - outdented.length;
        const next = value.slice(0, lineStart) + outdented + value.slice(end);
        commitChange(next);
        requestAnimationFrame(() => {
          ta.selectionStart = Math.max(lineStart, start - Math.min(4, removedTotal));
          ta.selectionEnd = Math.max(lineStart, end - removedTotal);
        });
      } else {
        const next = `${value.slice(0, start)}    ${value.slice(end)}`;
        commitChange(next);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = start + 4;
        });
      }
      return;
    }

    if (e.key === 'Enter') {
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const currentLineBeforeCursor = value.slice(lineStart, start);
      const indentMatch = currentLineBeforeCursor.match(/^(\s*)/);
      const baseIndent = indentMatch ? indentMatch[1] : '';
      const trimmed = currentLineBeforeCursor.trimEnd();
      const extraIndent = trimmed.endsWith(':') ? '    ' : '';
      e.preventDefault();
      const insertion = `\n${baseIndent}${extraIndent}`;
      const next = `${value.slice(0, start)}${insertion}${value.slice(end)}`;
      commitChange(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + insertion.length;
        updateActiveLine();
      });
    }
  };

  const computedHeight = Math.min(
    maxHeight,
    Math.max(minHeight, lines.length * 24 + 28)
  );

  return (
    <div className="rounded-[18px] overflow-hidden border border-white/[0.08] bg-[#111217] shadow-xs max-w-full">
      {/* Main synchronized gutter + highlighted overlay + transparent textarea */}
      <div
        className="relative flex overflow-hidden"
        style={{ height: `${computedHeight}px` }}
      >
        {/* Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 py-3 pr-2.5 pl-1.5 text-right font-mono text-[13px] leading-[24px] md:text-[12px] md:leading-[21px] select-none overflow-hidden bg-[#0C0D11] border-r border-white/[0.06]"
        >
          {lines.map((_, i) => {
            const lineNum = i + 1;
            const isErr = errorLine === lineNum;
            const isActive = activeLine === lineNum;
            return (
              <div
                key={lineNum}
                className={`${
                  isErr
                    ? 'text-[#FF6961] font-bold bg-[#FF453A]/20 -mx-1.5 px-1.5 rounded-r'
                    : isActive
                    ? 'text-[#E5E5EA] font-semibold'
                    : 'text-[#5A5D6A]'
                }`}
              >
                {lineNum}
              </div>
            );
          })}
        </div>

        {/* Highlighted Layer + Native Editable Textarea */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <div
            ref={preRef}
            aria-hidden="true"
            className="absolute inset-0 py-3 px-3 font-mono text-[16px] leading-[24px] md:text-[13px] md:leading-[21px] whitespace-pre overflow-hidden pointer-events-none"
          >
            {lines.map((line, i) => {
              const lineNum = i + 1;
              const isErr = errorLine === lineNum;
              const isActive = activeLine === lineNum;
              return (
                <div
                  key={lineNum}
                  className={`min-h-[24px] md:min-h-[21px] ${
                    isErr
                      ? 'bg-[#FF453A]/20 -mx-3 px-3'
                      : isActive
                      ? 'bg-white/[0.045] -mx-3 px-3'
                      : ''
                  }`}
                >
                  {highlightPythonLine(line)}
                </div>
              );
            })}
          </div>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => commitChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onScroll={syncScroll}
            onClick={updateActiveLine}
            onKeyUp={updateActiveLine}
            placeholder={placeholder}
            aria-label={ariaLabel}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            wrap="off"
            className="absolute inset-0 w-full h-full py-3 px-3 bg-transparent text-transparent caret-[#64D2FF] placeholder:text-[#5A5D6A] font-mono text-[16px] leading-[24px] md:text-[13px] md:leading-[21px] resize-none focus:outline-none overflow-auto code-scroll selection:bg-[#007AFF]/35"
          />
        </div>
      </div>

      {/* Collapsible iPhone Quick-Symbol Accessory Bar */}
      {showAccessoryBar && (
        <div className="bg-[#181920] border-t border-white/[0.08]">
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-white/[0.05]">
            <button
              type="button"
              onClick={() => setAccessoryExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#98989D] hover:text-white"
            >
              {accessoryExpanded ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronUp className="w-3 h-3" />
              )}
              <span>Quick Symbols</span>
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                aria-label="Undo"
                title="Undo"
                className="px-2 py-1 rounded-[8px] text-[11px] font-semibold text-[#D1D1D6] hover:bg-white/10 disabled:opacity-35 inline-flex items-center gap-1"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                aria-label="Redo"
                title="Redo"
                className="px-2 py-1 rounded-[8px] text-[11px] font-semibold text-[#D1D1D6] hover:bg-white/10 disabled:opacity-35 inline-flex items-center gap-1"
              >
                <Redo2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Redo</span>
              </button>
              <button
                type="button"
                onClick={() => commitChange('')}
                aria-label="Clear editor"
                title="Clear"
                className="px-2 py-1 rounded-[8px] text-[11px] font-semibold text-[#FF8A80] hover:bg-[#FF453A]/15 inline-flex items-center gap-1"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            </div>
          </div>

          {accessoryExpanded && (
            <div className="px-2 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {ACCESSORY_SYMBOLS.map((sym) => (
                <button
                  key={sym.label}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertSnippet(sym.insert, sym.cursorOffset)}
                  className="min-w-[38px] min-h-[34px] px-2.5 rounded-[10px] bg-[#262833] active:bg-[#3A3D4D] text-[#F5F5F7] font-mono text-[12.5px] font-semibold border border-white/[0.08] shrink-0 ios-press"
                >
                  {sym.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
