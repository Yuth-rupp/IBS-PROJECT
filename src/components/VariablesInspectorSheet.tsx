import React, { useCallback, useEffect, useState } from 'react';
import { Braces, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { PythonVariableInfo } from '../types';
import {
  inspectPythonVariables,
  resetPythonNamespace,
} from '../lib/pythonWorker';
import { IOSSheet } from './IOSSheet';

interface VariablesInspectorSheetProps {
  open: boolean;
  onClose: () => void;
}

export const VariablesInspectorSheet: React.FC<VariablesInspectorSheetProps> = ({
  open,
  onClose,
}) => {
  const [variables, setVariables] = useState<PythonVariableInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await inspectPythonVariables();
      setVariables(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void refresh();
    }
  }, [open, refresh]);

  const handleClear = async () => {
    setLoading(true);
    try {
      await resetPythonNamespace();
      setVariables([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <IOSSheet
      open={open}
      onClose={onClose}
      title="Variables Inspector"
      subtitle="Live Python 3.14 session namespace"
      maxWidthClass="max-w-[500px]"
      headerRight={
        <button
          type="button"
          onClick={refresh}
          aria-label="Refresh variables"
          className="w-8 h-8 rounded-full bg-[#E5E5EA] dark:bg-[#2C2C2E] flex items-center justify-center text-black dark:text-white ios-press"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
            {variables.length} active {variables.length === 1 ? 'variable' : 'variables'}
          </span>
          {variables.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FF3B30]/10 text-[#FF3B30] text-[12px] font-semibold ios-press"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Namespace</span>
            </button>
          )}
        </div>

        {loading && variables.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-[#6E6E73] dark:text-[#98989D]">
            <Loader2 className="w-5 h-5 animate-spin text-[#007AFF]" />
            <p className="text-[13px] font-medium">Inspecting session variables...</p>
          </div>
        ) : variables.length === 0 ? (
          <div className="rounded-[18px] p-6 bg-white dark:bg-[#242426] border border-black/[0.06] dark:border-white/[0.08] text-center space-y-1.5">
            <Braces className="w-6 h-6 mx-auto text-[#8E8E93]" />
            <p className="text-[14px] font-bold text-black dark:text-white">
              No variables in memory yet
            </p>
            <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
              Run a Python script or notebook cell to inspect values, types, and DataFrame shapes here.
            </p>
          </div>
        ) : (
          <div className="rounded-[18px] overflow-hidden bg-white dark:bg-[#242426] border border-black/[0.07] dark:border-white/[0.09] divide-y divide-black/[0.06] dark:divide-white/[0.07]">
            {variables.map((v) => (
              <div key={v.name} className="p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[13.5px] font-bold text-[#007AFF] dark:text-[#64D2FF] truncate">
                    {v.name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {v.shape && (
                      <span className="text-[10.5px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#34C759]/12 text-[#15803D] dark:text-[#30D158]">
                        shape {v.shape}
                      </span>
                    )}
                    <span className="text-[10.5px] font-mono font-semibold px-2 py-0.5 rounded-full bg-[#5856D6]/12 text-[#5856D6] dark:text-[#A5A3FF]">
                      {v.type}
                    </span>
                  </div>
                </div>
                <p className="font-mono text-[12px] text-black dark:text-[#E5E5EA] break-all leading-relaxed bg-black/[0.025] dark:bg-white/[0.04] rounded-[10px] px-2.5 py-1.5">
                  {v.preview}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </IOSSheet>
  );
};
