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

export interface FileComplexityData {
  ok: boolean;
  filename: string;
  sloc: number;
  functionsCount: number;
  cognitiveSum: number;
  cognitiveMax: number;
  cyclomaticSum: number;
  cyclomaticMax: number;
  churn: number;
  hotspot: number;
  functions: FunctionComplexity[];
}

export interface ComplexitySummary {
  filesCount: number;
  functionsCount: number;
  overThresholdCount: number;
  avgCognitive: number;
  p90Cognitive: number;
}

export interface ComplexityReport {
  ok: boolean;
  error?: string;
  threshold: number;
  summary: ComplexitySummary;
  files: Record<string, FileComplexityData>;
  durationMs: number;
  timestamp: number;
}
