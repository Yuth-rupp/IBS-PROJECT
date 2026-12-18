import React, { useEffect, useId, useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { WorkspaceFileEntry } from '../types';
import {
  buildReadSnippetForFile,
  formatFileSize,
  loadWorkspaceFiles,
  removeWorkspaceFile,
  subscribeWorkspaceFiles,
} from '../lib/workspaceFiles';
import { deleteWorkspaceFileFromKernel } from '../lib/pythonWorker';
import { importBrowserFiles, IOS_DIRECT_FILES_ACCEPT } from '../lib/smartImport';
import { IOSSheet } from './IOSSheet';

interface FilesDrawerSheetProps {
  open: boolean;
  onClose: () => void;
  onInsertSnippet?: (snippet: string) => void;
  onOpenSmartImport?: () => void;
}

export const FilesDrawerSheet: React.FC<FilesDrawerSheetProps> = ({
  open,
  onClose,
  onInsertSnippet,
  onOpenSmartImport,
}) => {
  const [files, setFiles] = useState<WorkspaceFileEntry[]>(() => loadWorkspaceFiles());
  const [copiedName, setCopiedName] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const directInputId = useId();
  const fallbackInputId = useId();

  useEffect(() => {
    return subscribeWorkspaceFiles(setFiles);
  }, []);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const summary = await importBrowserFiles(fileList);
      const parts: string[] = [];
      if (summary.datasets.length > 0) {
        parts.push(
          `${summary.datasets.length} ${summary.datasets.length === 1 ? 'file' : 'files'} mounted at /`
        );
      }
      if (summary.scripts.length > 0) {
        parts.push(
          `${summary.scripts.length} .py ${summary.scripts.length === 1 ? 'script' : 'scripts'} saved & mounted`
        );
      }
      if (summary.notebooks.length > 0) {
        parts.push(
          `${summary.notebooks.length} .ipynb ${
            summary.notebooks.length === 1 ? 'notebook' : 'notebooks'
          } added to Notebooks`
        );
      }

      if (parts.length > 0) {
        setStatusMessage(`Imported: ${parts.join(', ')}.`);
      }
      if (summary.errors.length > 0) {
        setErrorMessage(summary.errors.join(' '));
      }
    } catch {
      setErrorMessage('Could not read the selected file. Please try again.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCopySnippet = async (filename: string) => {
    const snippet = buildReadSnippetForFile(filename);
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedName(filename);
      window.setTimeout(() => setCopiedName(null), 1800);
    } catch {
      if (onInsertSnippet) {
        onInsertSnippet(snippet);
      }
    }
  };

  const handleDelete = (name: string) => {
    removeWorkspaceFile(name);
    deleteWorkspaceFileFromKernel(name);
    setStatusMessage(`Removed ${name} from workspace.`);
  };

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="Virtual Workspace Files"
      subtitle="Mounted at / in Python 3.14 (IndexedDB)"
      maxWidthClass="max-w-[520px]"
    >
      <div className="space-y-4">
        {/* Upload Box — generous horizontal padding & clean text wrapping at 375px */}
        <div className="rounded-[20px] px-4 py-4 sm:px-5 sm:py-5 bg-white dark:bg-[#242426] border-2 border-dashed border-[#007AFF]/40 text-center space-y-3 overflow-hidden">
          <div className="w-11 h-11 rounded-[14px] bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] flex items-center justify-center mx-auto">
            <Upload className="w-5 h-5" />
          </div>

          <div className="space-y-1 px-1 min-w-0">
            <p className="text-[14px] font-bold text-black dark:text-white leading-snug break-words">
              Upload CSV, Excel, JSON, TXT, .py, or .zip
            </p>
            <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed break-words">
              Immediately readable via{' '}
              <code className="font-mono text-[#007AFF] dark:text-[#64D2FF] break-all">
                pd.read_csv(&quot;file.csv&quot;)
              </code>{' '}
              or{' '}
              <code className="font-mono text-[#007AFF] dark:text-[#64D2FF]">
                open(...)
              </code>
            </p>
          </div>

          {/* Native label + sr-only input skips iOS Photo Library/Camera menu */}
          <div className="space-y-2">
            <input
              id={directInputId}
              type="file"
              multiple
              accept={IOS_DIRECT_FILES_ACCEPT}
              onChange={handleFileSelected}
              className="sr-only"
            />
            <label
              htmlFor={directInputId}
              className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[46px] rounded-[14px] bg-[#007AFF] text-white text-[13.5px] font-bold shadow-xs cursor-pointer ios-press"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">Choose Files from Device</span>
            </label>

            <div>
              <input
                id={fallbackInputId}
                type="file"
                multiple
                onChange={handleFileSelected}
                className="sr-only"
              />
              <label
                htmlFor={fallbackInputId}
                className="inline-flex items-center justify-center px-3 py-1 text-[12px] font-semibold text-[#6E6E73] dark:text-[#AEAEB2] hover:text-[#007AFF] dark:hover:text-[#64D2FF] cursor-pointer underline underline-offset-2"
              >
                File grayed out? Open All-Files Picker
              </label>
            </div>
          </div>

          {onOpenSmartImport && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSmartImport();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#5856D6]/12 text-[#5856D6] dark:text-[#A5A3FF] text-[12px] font-bold ios-press"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Import via Telegram Bot, Paste, or GitHub</span>
            </button>
          )}
        </div>

        {statusMessage && (
          <div className="rounded-[13px] px-3.5 py-2.5 bg-[#34C759]/12 border border-[#34C759]/25 text-[12.5px] font-semibold text-[#15803D] dark:text-[#30D158] break-words">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-[13px] px-3.5 py-2.5 bg-[#FF3B30]/12 border border-[#FF3B30]/25 text-[12.5px] font-semibold text-[#B42318] dark:text-[#FF6961] break-words">
            {errorMessage}
          </div>
        )}

        {/* Mounted files list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#6E6E73] dark:text-[#98989D]">
              Mounted Files ({files.length})
            </span>
            <span className="text-[11px] font-mono text-[#8E8E93]">cwd: /</span>
          </div>

          <div className="rounded-[18px] overflow-hidden bg-white dark:bg-[#242426] border border-black/[0.07] dark:border-white/[0.09] divide-y divide-black/[0.06] dark:divide-white/[0.07]">
            {files.length === 0 ? (
              <div className="p-6 text-center space-y-1.5">
                <p className="text-[13.5px] font-bold text-black dark:text-white">
                  No Files Uploaded Yet
                </p>
                <p className="text-[12px] text-[#6E6E73] dark:text-[#98989D] max-w-[280px] mx-auto leading-relaxed">
                  Upload any CSV, Excel, JSON, TXT, or <code className="font-mono">.py</code> file above to mount it at <code className="font-mono">/</code>.
                </p>
              </div>
            ) : (
              files.map((file) => {
              const isTabular = /\.(csv|xlsx|xls)$/i.test(file.name);
              const isCopied = copiedName === file.name;
              return (
                <div key={file.name} className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-[11px] bg-[#5856D6]/12 text-[#5856D6] dark:text-[#A5A3FF] flex items-center justify-center shrink-0">
                        {isTabular ? (
                          <FileSpreadsheet className="w-4 h-4" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[13.5px] font-bold font-mono text-black dark:text-white truncate">
                            {file.name}
                          </p>
                          {file.isBundled && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-[#34C759]/12 text-[#15803D] dark:text-[#30D158] shrink-0">
                              Sample
                            </span>
                          )}
                        </div>
                        <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                          {formatFileSize(file.size)} · Path: /{file.name}
                        </p>
                      </div>
                    </div>

                    {!file.isBundled && (
                      <button
                        type="button"
                        onClick={() => handleDelete(file.name)}
                        aria-label={`Delete ${file.name}`}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[#FF3B30] hover:bg-[#FF3B30]/10 ios-press shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopySnippet(file.name)}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[34px] rounded-full bg-[#007AFF]/10 text-[#007AFF] dark:text-[#64D2FF] text-[12px] font-semibold ios-press"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isCopied
                          ? 'Copied!'
                          : isTabular
                          ? 'Copy read_csv snippet'
                          : 'Copy read snippet'}
                      </span>
                    </button>

                    {onInsertSnippet && (
                      <button
                        type="button"
                        onClick={() => {
                          onInsertSnippet(buildReadSnippetForFile(file.name));
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 px-3 min-h-[34px] rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-black dark:text-white text-[12px] font-semibold ios-press"
                      >
                        <span>Insert into Editor</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            }))}
          </div>
        </div>
      </div>
    </IOSSheet>
  );
};
