import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  output?: string;
  inLabel?: string;
  outLabel?: string;
  tapToTrace?: boolean;
  traceHint?: string;
  caption?: string;
  isError?: boolean;
  compact?: boolean;
  showLineNumbers?: boolean;
  highlightLines?: number[]; // 0-indexed
}

const PY_KEYWORDS = new Set([
  'if',
  'elif',
  'else',
  'for',
  'in',
  'not',
  'and',
  'or',
  'def',
  'return',
  'pass',
  'del',
  'import',
  'from',
  'as',
  'while',
  'break',
  'continue',
  'True',
  'False',
  'None',
  'is',
  'global',
]);

const PY_BUILTINS = new Set([
  'print',
  'type',
  'len',
  'str',
  'int',
  'float',
  'bool',
  'list',
  'tuple',
  'range',
  'dict',
  'set',
  'frozenset',
  'bytes',
  'bytearray',
  'memoryview',
  'round',
  'sum',
  'max',
  'min',
  'abs',
  'dir',
  'input',
]);

interface Token {
  type: 'comment' | 'string' | 'keyword' | 'builtin' | 'number' | 'plain';
  text: string;
}

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    if (line[i] === '#') {
      tokens.push({ type: 'comment', text: line.slice(i) });
      break;
    }

    const isPrefixedQuote =
      (line[i] === 'f' || line[i] === 'b' || line[i] === 'r') &&
      (line[i + 1] === '"' || line[i + 1] === "'");

    if (line[i] === '"' || line[i] === "'" || isPrefixedQuote) {
      const start = i;
      if (isPrefixedQuote) i += 1;
      const quoteChar = line[i];
      const isTriple = line.slice(i, i + 3) === quoteChar.repeat(3);
      if (isTriple) {
        i += 3;
        const closeIdx = line.indexOf(quoteChar.repeat(3), i);
        if (closeIdx === -1) {
          tokens.push({ type: 'string', text: line.slice(start) });
          break;
        }
        i = closeIdx + 3;
        tokens.push({ type: 'string', text: line.slice(start, i) });
        continue;
      } else {
        i += 1;
        while (i < line.length) {
          if (line[i] === '\\') {
            i += 2;
            continue;
          }
          if (line[i] === quoteChar) {
            i += 1;
            break;
          }
          i += 1;
        }
        tokens.push({ type: 'string', text: line.slice(start, i) });
        continue;
      }
    }

    if (/\d/.test(line[i]) && (i === 0 || !/[A-Za-z_]/.test(line[i - 1]))) {
      const start = i;
      while (i < line.length && /[\d._eEjJ]/.test(line[i])) {
        i += 1;
      }
      tokens.push({ type: 'number', text: line.slice(start, i) });
      continue;
    }

    if (/[A-Za-z_]/.test(line[i])) {
      const start = i;
      while (i < line.length && /[A-Za-z0-9_]/.test(line[i])) {
        i += 1;
      }
      const word = line.slice(start, i);
      if (PY_KEYWORDS.has(word)) {
        tokens.push({ type: 'keyword', text: word });
      } else if (PY_BUILTINS.has(word)) {
        tokens.push({ type: 'builtin', text: word });
      } else {
        tokens.push({ type: 'plain', text: word });
      }
      continue;
    }

    tokens.push({ type: 'plain', text: line[i] });
    i += 1;
  }

  return tokens;
}

const TOKEN_CLASSES: Record<Token['type'], string> = {
  comment: 'text-[#8E8E93] italic',
  string: 'text-[#248A3D] dark:text-[#30D158]',
  keyword: 'text-[#5856D6] dark:text-[#BF5AF2] font-semibold',
  builtin: 'text-[#007AFF] dark:text-[#64D2FF]',
  number: 'text-[#D97706] dark:text-[#FF9F0A]',
  plain: 'text-[#1C1C1E] dark:text-[#F2F2F7]',
};

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  output,
  inLabel = 'Python 3',
  outLabel = 'Output',
  tapToTrace = false,
  traceHint,
  caption,
  isError = false,
  compact = false,
  showLineNumbers = true,
  highlightLines = [],
}) => {
  const [copied, setCopied] = useState(false);
  const [revealed, setRevealed] = useState(!tapToTrace);

  const lines = code.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="rounded-[16px] border border-[rgba(60,60,67,0.14)] dark:border-[rgba(255,255,255,0.1)] bg-[#F7F7FA] dark:bg-[#141416] overflow-hidden max-w-full">
      {/* Header strip */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[rgba(60,60,67,0.12)] dark:border-[rgba(255,255,255,0.08)] bg-[#EFEFF4]/80 dark:bg-[#1C1C1E]">
        <span className="font-mono text-[11px] font-semibold text-[#5856D6] dark:text-[#9E9BFF] tabular-nums whitespace-nowrap">
          {inLabel}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy Python code"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D] active:bg-black/5 dark:active:bg-white/10 min-h-[28px] whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#34C759] dark:text-[#30D158]" />
              <span className="text-[#248A3D] dark:text-[#30D158]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code lines */}
      <div className={`code-scroll overflow-x-auto ${compact ? 'py-2 px-2.5' : 'py-2.5 px-3'}`}>
        <pre className="font-mono text-[12.5px] leading-[1.7] m-0">
          {lines.map((line, idx) => {
            const isHighlighted = highlightLines.includes(idx);
            const tokens = tokenizeLine(line);
            return (
              <div
                key={idx}
                className={`flex items-baseline gap-2.5 px-1 rounded-[6px] ${
                  isHighlighted ? 'bg-[#FF3B30]/14 dark:bg-[#FF453A]/22' : ''
                }`}
              >
                {showLineNumbers && (
                  <span className="select-none w-4 text-right text-[10.5px] text-[#AEAEB2] dark:text-[#636366] tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                )}
                <span className="whitespace-pre">
                  {tokens.length === 0
                    ? ' '
                    : tokens.map((tok, tIdx) => (
                        <span key={tIdx} className={TOKEN_CLASSES[tok.type]}>
                          {tok.text}
                        </span>
                      ))}
                </span>
              </div>
            );
          })}
        </pre>
      </div>

      {/* Output area */}
      {output !== undefined && (
        <div className="border-t border-[rgba(60,60,67,0.12)] dark:border-[rgba(255,255,255,0.08)] bg-white dark:bg-[#1C1C1E] px-3 py-2.5">
          {tapToTrace && !revealed ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                Predict output first
              </span>
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] bg-[#007AFF]/10 dark:bg-[#0A84FF]/18 min-h-[32px] whitespace-nowrap ios-press"
              >
                <Eye className="w-3.5 h-3.5" />
                Reveal Output
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[10.5px] font-bold uppercase tracking-wide ${
                    isError
                      ? 'text-[#FF3B30] dark:text-[#FF453A]'
                      : 'text-[#248A3D] dark:text-[#30D158]'
                  }`}
                >
                  {outLabel}
                </span>
                {tapToTrace && (
                  <button
                    type="button"
                    onClick={() => setRevealed(false)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6E6E73] dark:text-[#98989D]"
                  >
                    <EyeOff className="w-3 h-3" />
                    Hide
                  </button>
                )}
              </div>
              <pre
                className={`code-scroll overflow-x-auto font-mono text-[12.5px] leading-[1.65] whitespace-pre m-0 ${
                  isError
                    ? 'text-[#FF3B30] dark:text-[#FF6961]'
                    : 'text-black dark:text-white'
                }`}
              >
                {output}
              </pre>
              {traceHint && (
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] pt-1 leading-relaxed khmer-text">
                  {traceHint}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {caption && (
        <div className="px-3 py-2 border-t border-[rgba(60,60,67,0.1)] dark:border-[rgba(255,255,255,0.06)] bg-[#F2F2F7]/70 dark:bg-[#141416] text-[12px] text-[#6E6E73] dark:text-[#98989D]">
          {caption}
        </div>
      )}
    </div>
  );
};
