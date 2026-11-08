import type { ComplexityReport } from '../../src/lib/complexityTypes';

export function runComplexityAnalysis(options?: {
  projectPath?: string;
  threshold?: number;
  fresh?: boolean;
}): Promise<ComplexityReport>;

export function clearComplexityCache(): void;
