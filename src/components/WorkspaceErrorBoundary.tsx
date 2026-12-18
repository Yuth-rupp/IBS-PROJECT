import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { restartKernel } from '../lib/pythonWorker';

interface WorkspaceErrorBoundaryProps {
  workspaceName: string;
  children: React.ReactNode;
}

interface WorkspaceErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class WorkspaceErrorBoundary extends React.Component<
  WorkspaceErrorBoundaryProps,
  WorkspaceErrorBoundaryState
> {
  constructor(props: WorkspaceErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): WorkspaceErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected workspace rendering error.',
    };
  }

  componentDidCatch() {
    // Error state is surfaced via the iOS recovery card below
  }

  handleRecover = async () => {
    try {
      await restartKernel();
    } catch {
      // ignore
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-[22px] p-5 bg-white dark:bg-[#1C1C1E] border border-[#FF3B30]/30 shadow-xs space-y-4 text-center max-w-[520px] mx-auto my-4">
          <div className="w-12 h-12 rounded-[16px] bg-[#FF3B30]/12 text-[#FF3B30] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-[16px] font-bold text-black dark:text-white">
              {this.props.workspaceName} encountered an error
            </h3>
            <p className="text-[13px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed break-words">
              {this.state.errorMessage ||
                'A malformed notebook cell or script caused a rendering issue. Your other study progress is completely safe.'}
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleRecover}
            className="w-full min-h-[46px] rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-2 shadow-xs ios-press"
          >
            <RotateCw className="w-4 h-4" />
            <span>Reset Kernel &amp; Reload</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
