import React, { useState } from 'react';
import { ClipboardCheck, Loader2, Sparkles, X } from 'lucide-react';
import { detectAndImportPastedText } from '../lib/smartImport';

interface ClipboardHandoffBannerProps {
  visible: boolean;
  onDismiss: () => void;
  onOpenNotebook: (notebookId: string) => void;
  onOpenScript: (scriptId: string, autoRun?: boolean) => void;
  onFallbackToPasteSheet: () => void;
}

export const ClipboardHandoffBanner: React.FC<ClipboardHandoffBannerProps> = ({
  visible,
  onDismiss,
  onOpenNotebook,
  onOpenScript,
  onFallbackToPasteSheet,
}) => {
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!visible) return null;

  const handleTapImport = async () => {
    setImporting(true);
    setErrorMsg(null);
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
        onDismiss();
        onFallbackToPasteSheet();
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setErrorMsg('Clipboard is empty — tap to open Paste tab instead.');
        setImporting(false);
        return;
      }
      const res = await detectAndImportPastedText(text);
      if (res.error) {
        setErrorMsg(res.error);
        setImporting(false);
        return;
      }
      onDismiss();
      if (res.kind === 'notebook' && res.notebook) {
        onOpenNotebook(res.notebook.id);
      } else if (res.kind === 'script' && res.script) {
        onOpenScript(res.script.id, true);
      }
    } catch {
      onDismiss();
      onFallbackToPasteSheet();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed top-3 inset-x-0 z-[70] flex justify-center px-3 pt-safe pointer-events-none">
      <div className="pointer-events-auto liquid-glass w-full max-w-[440px] rounded-[20px] p-3 border border-[#007AFF]/35 shadow-xl space-y-2 animate-ios-sheet">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-[12px] bg-gradient-to-br from-[#007AFF] to-[#5856D6] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>

          <button
            type="button"
            disabled={importing}
            onClick={handleTapImport}
            className="flex-1 min-w-0 text-left ios-press"
          >
            <div className="text-[13.5px] font-bold text-black dark:text-white leading-snug flex items-center gap-1.5">
              {importing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#007AFF] shrink-0" />
              ) : (
                <ClipboardCheck className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
              )}
              <span className="truncate">Shared file ready — Tap to Import &amp; Run</span>
            </div>
            <p className="text-[11.5px] text-[#6E6E73] dark:text-[#AEAEB2] truncate">
              Auto-detects .ipynb notebook or .py script from your clipboard
            </p>
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss shared file banner"
            className="w-8 h-8 rounded-full bg-black/[0.06] dark:bg-white/[0.1] flex items-center justify-center text-[#6E6E73] dark:text-[#AEAEB2] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <button
            type="button"
            onClick={() => {
              onDismiss();
              onFallbackToPasteSheet();
            }}
            className="w-full text-left text-[11.5px] font-semibold text-[#C96B00] dark:text-[#FFD60A] bg-[#FF9500]/12 px-2.5 py-1.5 rounded-[10px]"
          >
            {errorMsg}
          </button>
        )}
      </div>
    </div>
  );
};
