import React, { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Expand,
  Info,
  Sparkles,
  Table2,
  Terminal,
  X,
  Send,
} from 'lucide-react';
import { DataFrameTableData } from '../types';
import { IOSSheet } from './IOSSheet';

function saveBase64Png(base64: string, filename: string) {
  const link = document.createElement('a');
  link.href = `data:image/png;base64,${base64}`;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

interface MatplotlibPlotCardProps {
  base64Png: string;
  index?: number;
  caption?: string;
}

export const MatplotlibPlotCard: React.FC<MatplotlibPlotCardProps> = ({
  base64Png,
  index = 0,
  caption,
}) => {
  const [expanded, setExpanded] = useState(false);
  const src = `data:image/png;base64,${base64Png}`;

  return (
    <>
      <div className="rounded-[18px] overflow-hidden border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#1C1C1E] shadow-xs">
        <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#F8F8FA] dark:bg-[#242426] border-b border-black/[0.06] dark:border-white/[0.08]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] truncate">
            {caption || `Figure ${index + 1} · 150 DPI`}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.09] text-[11px] font-semibold text-black dark:text-white ios-press"
            >
              <Expand className="w-3 h-3" />
              <span>Expand</span>
            </button>
            <button
              type="button"
              onClick={() => saveBase64Png(base64Png, `pypath_plot_${index + 1}.png`)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] text-[11px] font-semibold ios-press"
            >
              <Download className="w-3 h-3" />
              <span>Save PNG</span>
            </button>
          </div>
        </div>

        {/* Always render charts on a crisp light canvas for legibility in OLED Dark Mode */}
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full block bg-white p-2.5 sm:p-3 text-left cursor-zoom-in"
          aria-label="Tap to expand figure"
        >
          <img
            src={src}
            alt={caption || `Matplotlib chart ${index + 1}`}
            className="w-full h-auto max-h-[380px] object-contain mx-auto rounded-[8px]"
          />
        </button>
      </div>

      {/* Fullscreen Lightbox */}
      {expanded && (
        <div
          className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onClick={() => setExpanded(false)}
        >
          <div
            className="w-full max-w-[960px] rounded-[24px] overflow-hidden bg-white shadow-2xl border border-white/20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-[#F8F8FA] border-b border-black/10 flex items-center justify-between gap-3">
              <span className="text-[13px] font-bold text-black truncate">
                {caption || `Matplotlib Figure ${index + 1}`}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    saveBase64Png(base64Png, `pypath_plot_${index + 1}.png`)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#007AFF] text-white text-[12px] font-bold ios-press"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  aria-label="Close figure"
                  className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center text-black"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-3 sm:p-5 bg-white max-h-[82vh] overflow-auto">
              <img
                src={src}
                alt={caption || `Matplotlib chart ${index + 1}`}
                className="w-full h-auto object-contain mx-auto"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

interface DataFrameCardProps {
  table: DataFrameTableData;
  caption?: string;
}

export const DataFrameCard: React.FC<DataFrameCardProps> = ({ table, caption }) => {
  const rowCount = table.shape ? table.shape[0] : table.rows.length;
  const colCount = table.shape ? table.shape[1] : Math.max(0, table.headers.length - 1);

  return (
    <div className="rounded-[18px] overflow-hidden border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#1C1C1E] shadow-xs">
      <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#F8F8FA] dark:bg-[#242426] border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Table2 className="w-3.5 h-3.5 text-[#5856D6] dark:text-[#A5A3FF] shrink-0" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D] truncate">
            {caption || 'DataFrame'}
          </span>
        </div>
        <span className="text-[10.5px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#5856D6]/12 text-[#5856D6] dark:text-[#A5A3FF] shrink-0">
          {rowCount} × {colCount}
        </span>
      </div>

      <div className="overflow-x-auto max-h-[320px] overscroll-contain">
        <table className="w-full text-left border-collapse font-mono text-[11.5px]">
          <thead className="sticky top-0 z-10 bg-[#F2F2F7] dark:bg-[#2C2C2E] text-black dark:text-white">
            <tr>
              {table.headers.map((h, idx) => (
                <th
                  key={idx}
                  className={`px-3 py-2 font-bold border-b border-black/[0.08] dark:border-white/[0.1] whitespace-nowrap ${
                    idx === 0
                      ? 'text-[#6E6E73] dark:text-[#98989D] bg-[#EBEBF0] dark:bg-[#262629]'
                      : ''
                  }`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className={
                  rIdx % 2 === 1
                    ? 'bg-black/[0.02] dark:bg-white/[0.03]'
                    : 'bg-white dark:bg-[#1C1C1E]'
                }
              >
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className={`px-3 py-1.5 border-b border-black/[0.05] dark:border-white/[0.06] whitespace-nowrap ${
                      cIdx === 0
                        ? 'font-semibold text-[#6E6E73] dark:text-[#98989D]'
                        : 'text-black dark:text-[#F2F2F7]'
                    }`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {table.truncated && (
        <div className="px-3 py-1.5 bg-[#F8F8FA] dark:bg-[#242426] border-t border-black/[0.06] dark:border-white/[0.08] text-[10.5px] text-[#6E6E73] dark:text-[#98989D]">
          Showing preview rows ({table.rows.length} of {rowCount} rows) for smooth mobile scrolling.
        </div>
      )}
    </div>
  );
};

interface TracebackErrorCardProps {
  error: string;
  errorLine?: number | null;
  stopped?: boolean;
  onExplainWithTutor?: () => void;
}

export const TracebackErrorCard: React.FC<TracebackErrorCardProps> = ({
  error,
  errorLine,
  stopped = false,
  onExplainWithTutor,
}) => {
  return (
    <div
      className={`rounded-[16px] overflow-hidden border ${
        stopped
          ? 'border-[#FF9500]/35 bg-[#FF9500]/10'
          : 'border-[#FF3B30]/30 bg-[#FF3B30]/[0.08] dark:bg-[#FF453A]/12'
      }`}
    >
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="flex items-center gap-1.5">
          <AlertTriangle
            className={`w-3.5 h-3.5 shrink-0 ${
              stopped
                ? 'text-[#C96B00] dark:text-[#FF9F0A]'
                : 'text-[#D70015] dark:text-[#FF6961]'
            }`}
          />
          <span
            className={`text-[11.5px] font-bold ${
              stopped
                ? 'text-[#9A5200] dark:text-[#FFD60A]'
                : 'text-[#B42318] dark:text-[#FF8A80]'
            }`}
          >
            {stopped
              ? 'Execution Stopped'
              : errorLine
              ? `Python Error · Line ${errorLine}`
              : 'Python Traceback'}
          </span>
        </div>

        {!stopped && onExplainWithTutor && (
          <button
            type="button"
            onClick={onExplainWithTutor}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5856D6] text-white text-[11px] font-bold shadow-xs hover:brightness-110 ios-press"
          >
            <Sparkles className="w-3 h-3" />
            <span>Explain &amp; Fix with AI Tutor (EN + ខ្មែរ)</span>
          </button>
        )}
      </div>

      <pre
        className={`p-3 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap break-words ${
          stopped
            ? 'text-[#7C3F00] dark:text-[#FFE082]'
            : 'text-[#991B1B] dark:text-[#FF9494]'
        }`}
      >
        {error}
      </pre>
    </div>
  );
};

export const WasmNoticeCard: React.FC<{ message: string }> = ({ message }) => (
  <div className="rounded-[15px] px-3.5 py-2.5 bg-[#007AFF]/10 dark:bg-[#0A84FF]/15 border border-[#007AFF]/25 flex items-start gap-2.5 text-[12px] text-[#004E9E] dark:text-[#99D6FF]">
    <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#007AFF] dark:text-[#64D2FF]" />
    <p className="leading-snug font-medium">{message}</p>
  </div>
);

interface PythonInputSheetProps {
  open: boolean;
  promptText: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}

export const PythonInputSheet: React.FC<PythonInputSheetProps> = ({
  open,
  promptText,
  onSubmit,
  onCancel,
}) => {
  const [value, setValue] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const submitted = value;
    setValue('');
    onSubmit(submitted);
  };

  return (
    <IOSSheet
      open={open}
      onClose={onCancel}
      title="Python input() Requested"
      subtitle="Provide text for your running script"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="rounded-[14px] px-3.5 py-2.5 bg-white dark:bg-[#2C2C2E] border border-black/[0.07] dark:border-white/[0.08] flex items-start gap-2">
          <Terminal className="w-4 h-4 text-[#007AFF] shrink-0 mt-0.5" />
          <p className="text-[13.5px] font-mono text-black dark:text-white break-words">
            {promptText || 'Enter value:'}
          </p>
        </div>

        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Type your input value..."
          autoFocus
          className="w-full min-h-[46px] px-3.5 rounded-[14px] bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/15 text-[15px] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-[#007AFF]"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] rounded-[14px] bg-black/[0.06] dark:bg-white/[0.1] text-[14px] font-semibold text-black dark:text-white ios-press"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[44px] rounded-[14px] bg-[#007AFF] text-white text-[14px] font-bold inline-flex items-center justify-center gap-1.5 ios-press"
          >
            <Send className="w-4 h-4" />
            <span>Submit Input</span>
          </button>
        </div>
      </form>
    </IOSSheet>
  );
};
