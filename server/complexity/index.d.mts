import type { ComplexityReport } from '../../src/lib/complexityTypes';

export function isAnalyzableSourceFile(relPath: string, includeTests?: boolean): boolean;

export function runComplexityAnalysis(options?: {
  projectPath?: string;
  threshold?: number;
  fresh?: boolean;
  includeTests?: boolean;
}): Promise<ComplexityReport>;

export function clearComplexityCache(): void;
