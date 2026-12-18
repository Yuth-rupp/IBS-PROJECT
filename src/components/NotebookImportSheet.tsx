import React, { useId, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileCode2,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CustomModule, ModuleId } from '../types';
import {
  generateCustomModuleFromNotebook,
  ParsedNotebookPreview,
  parseIpynbFile,
} from '../lib/aiServices';
import { IOS_DIRECT_FILES_ACCEPT } from '../lib/smartImport';
import { IOSSheet } from './IOSSheet';

interface NotebookImportSheetProps {
  open: boolean;
  onClose: () => void;
  nextModuleId: ModuleId;
  onImported: (customModule: CustomModule) => void;
}

export const NotebookImportSheet: React.FC<NotebookImportSheetProps> = ({
  open,
  onClose,
  nextModuleId,
  onImported,
}) => {
  const directInputId = useId();
  const fallbackInputId = useId();
  const [preview, setPreview] = useState<ParsedNotebookPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const resetLocal = () => {
    setPreview(null);
    setError(null);
    setIsGenerating(false);
  };

  const handleClose = () => {
    if (isGenerating) return;
    resetLocal();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseIpynbFile(file.name, text);
      if (!parsed.ok) {
        setPreview(null);
        setError(parsed.error);
        return;
      }
      setPreview(parsed.preview);
    } catch {
      setPreview(null);
      setError('Could not read the selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleGenerate = async () => {
    if (!preview || isGenerating) return;
    setIsGenerating(true);
    setError(null);

    const res = await generateCustomModuleFromNotebook(preview, nextModuleId);
    setIsGenerating(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    onImported(res.customModule);
    resetLocal();
    onClose();
  };

  return (
    <IOSSheet
      open={open}
      onClose={handleClose}
      title="Import .ipynb Notebook"
      subtitle={`Generate Module ${nextModuleId} with Lesson, Flashcards & Quiz`}
      maxWidthClass="max-w-[460px]"
    >
      <div className="space-y-4">
        <div className="ios-card p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#5856D6]/14 dark:bg-[#5E5CE6]/22 flex items-center justify-center shrink-0">
              <FileCode2 className="w-5 h-5 text-[#5856D6] dark:text-[#9E9BFF]" />
            </div>
            <div className="min-w-0">
              <h4 className="text-[14.5px] font-bold text-black dark:text-white">
                Turn any lecture notebook into a study module
              </h4>
              <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D] mt-0.5 leading-snug">
                Markdown and Python code cells are parsed locally, then transformed into a structured lesson, 8 SM-2 flashcards, and 8 exam questions saved on your device.
              </p>
            </div>
          </div>

          <div className="space-y-2 text-center">
            <input
              id={directInputId}
              type="file"
              accept={IOS_DIRECT_FILES_ACCEPT}
              onChange={handleFileChange}
              disabled={isGenerating}
              className="sr-only"
            />
            <label
              htmlFor={directInputId}
              className={`w-full min-h-[52px] px-4 rounded-[14px] border-2 border-dashed border-[#007AFF]/40 dark:border-[#0A84FF]/45 bg-[#007AFF]/[0.05] dark:bg-[#0A84FF]/[0.1] flex items-center justify-center gap-2 text-[14px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-80 cursor-pointer ios-press ${
                isGenerating ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {preview ? 'Choose a Different .ipynb File' : 'Select .ipynb File'}
              </span>
            </label>

            <div>
              <input
                id={fallbackInputId}
                type="file"
                onChange={handleFileChange}
                disabled={isGenerating}
                className="sr-only"
              />
              <label
                htmlFor={fallbackInputId}
                className="inline-flex items-center justify-center px-2 py-1 text-[12px] font-semibold text-[#6E6E73] dark:text-[#AEAEB2] hover:text-[#007AFF] cursor-pointer underline underline-offset-2"
              >
                File grayed out? Open All-Files Picker
              </label>
            </div>
          </div>
        </div>

        {preview && (
          <div className="ios-card p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-[#248A3D] dark:text-[#30D158]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="text-[13px] font-bold truncate">{preview.filename}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 py-2">
                <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">Markdown Cells</div>
                <div className="text-[18px] font-bold text-black dark:text-white tabular-nums">
                  {preview.markdownCount}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] px-3 py-2">
                <div className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">Python Code Cells</div>
                <div className="text-[18px] font-bold text-black dark:text-white tabular-nums">
                  {preview.codeCount}
                </div>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-[14px] bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 border border-[#FF3B30]/25 px-3.5 py-3 flex items-start gap-2.5 text-[12.5px] text-[#D70015] dark:text-[#FF6961]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-snug">{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!preview || isGenerating}
          onClick={handleGenerate}
          className="w-full min-h-[50px] rounded-[16px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15px] font-semibold flex items-center justify-center gap-2 shadow-sm disabled:opacity-40 ios-press"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Building Lesson, Cards & Quiz…
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Generate Module {nextModuleId}
            </>
          )}
        </button>
      </div>
    </IOSSheet>
  );
};
