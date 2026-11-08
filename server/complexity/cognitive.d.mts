export interface LocPosition {
  line: number;
  column: number;
}

export interface FunctionComplexity {
  name: string;
  cognitive: number;
  cyclomatic: number;
  maxNesting: number;
  sloc: number;
  paramsCount: number;
  start: LocPosition;
  end: LocPosition;
}

export interface FileComplexityReport {
  ok: boolean;
  filename: string;
  error?: string;
  sloc: number;
  functionsCount: number;
  cognitiveSum: number;
  cognitiveMax: number;
  cyclomaticSum: number;
  cyclomaticMax: number;
  functions: FunctionComplexity[];
}

export function analyzeSourceComplexity(
  filename: string,
  sourceText: string,
): FileComplexityReport;
