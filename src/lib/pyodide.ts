import { PlaygroundTestCase, PythonExecResult } from '../types';
import {
  isPythonReady,
  PythonTestResultItem,
  runPython,
  stopExecution,
} from './pythonWorker';

export type PythonRunResult = PythonExecResult;
export type PythonTestResult = PythonTestResultItem;

export interface PythonGradedResult extends PythonExecResult {
  testResults: PythonTestResult[];
  allPassed: boolean;
}

export function isPyodideLoaded(): boolean {
  return isPythonReady();
}

export function stopPythonRun(): void {
  stopExecution('Execution stopped');
}

export async function runPythonCode(
  code: string,
  options?: {
    persistent?: boolean;
    autoInput?: boolean;
    suppliedInputs?: string[];
    onStream?: (stream: 'stdout' | 'stderr', text: string) => void;
  }
): Promise<PythonRunResult> {
  return runPython(code, {
    persistent: options?.persistent ?? false,
    autoInput: options?.autoInput ?? false,
    suppliedInputs: options?.suppliedInputs,
    onStream: options?.onStream,
  });
}

export async function runPythonWithTests(
  code: string,
  tests: PlaygroundTestCase[],
  options?: {
    onStream?: (stream: 'stdout' | 'stderr', text: string) => void;
    suppliedInputs?: string[];
  }
): Promise<PythonGradedResult> {
  return runPython(code, {
    persistent: false,
    tests,
    suppliedInputs: options?.suppliedInputs,
    onStream: options?.onStream,
  });
}
