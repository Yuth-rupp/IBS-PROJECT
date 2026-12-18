import React, { useEffect, useState } from 'react';
import { Loader2, RotateCw, AlertCircle } from 'lucide-react';
import { PythonEngineState } from '../types';
import {
  getPythonEngineState,
  restartKernel,
  subscribePythonEngine,
} from '../lib/pythonWorker';

interface PythonStatusPillProps {
  compact?: boolean;
  showRestart?: boolean;
  onRestarted?: () => void;
}

export const PythonStatusPill: React.FC<PythonStatusPillProps> = ({
  compact = false,
  showRestart = false,
  onRestarted,
}) => {
  const [engine, setEngine] = useState<PythonEngineState>(() =>
    getPythonEngineState()
  );

  useEffect(() => {
    return subscribePythonEngine(setEngine);
  }, []);

  const isBusy =
    engine.status === 'loading' ||
    engine.status === 'installing' ||
    engine.status === 'running';

  const pillColors =
    engine.status === 'ready'
      ? 'bg-[#34C759]/12 text-[#15803D] dark:text-[#30D158] border-[#34C759]/25'
      : engine.status === 'error'
      ? 'bg-[#FF3B30]/12 text-[#C62828] dark:text-[#FF6961] border-[#FF3B30]/25'
      : engine.status === 'installing'
      ? 'bg-[#5856D6]/12 text-[#4B49C8] dark:text-[#A5A3FF] border-[#5856D6]/25'
      : engine.status === 'loading' || engine.status === 'running'
      ? 'bg-[#007AFF]/12 text-[#007AFF] dark:text-[#64D2FF] border-[#007AFF]/25'
      : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D] border-black/[0.07] dark:border-white/[0.09]';

  const label =
    engine.status === 'idle'
      ? compact
        ? 'Py 3.14'
        : 'Python 3.14'
      : engine.status === 'ready'
      ? compact
        ? 'Py 3.14 Ready'
        : 'Python 3.14 Ready'
      : engine.status === 'installing' && engine.installingPackages.length > 0
      ? `Installing ${engine.installingPackages.slice(0, 2).join(', ')}...`
      : engine.message || 'Loading Python 3.14...';

  const handleRestart = async () => {
    await restartKernel();
    if (onRestarted) onRestarted();
  };

  return (
    <div className="inline-flex items-center gap-1.5 min-w-0">
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold tracking-tight max-w-full ${pillColors}`}
        title={engine.message}
      >
        {isBusy ? (
          <Loader2 className="w-3 h-3 animate-spin shrink-0" />
        ) : engine.status === 'error' ? (
          <AlertCircle className="w-3 h-3 shrink-0" />
        ) : (
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              engine.status === 'ready'
                ? 'bg-[#34C759] dark:bg-[#30D158]'
                : 'bg-[#8E8E93]'
            }`}
          />
        )}
        <span className="truncate">{label}</span>
      </div>

      {showRestart && (
        <button
          type="button"
          onClick={handleRestart}
          title="Restart Kernel (Free RAM)"
          aria-label="Restart Kernel (Free RAM)"
          className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded-full text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D] bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] ios-press shrink-0"
        >
          <RotateCw className="w-3 h-3" />
          {!compact && <span className="hidden sm:inline">Restart</span>}
        </button>
      )}
    </div>
  );
};
