import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { runComplexityAnalysis, clearComplexityCache, isAnalyzableSourceFile } from '../../server/complexity/index.mjs';

describe('Complexity Engine & Hotspots', () => {
  let tmpDir: string;

  beforeEach(() => {
    clearComplexityCache();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'starbloom-complexity-engine-test-'));
  });

  it('analyzes project files and calculates cognitive complexity and statistics', async () => {
    fs.writeFileSync(
      path.join(tmpDir, 'simple.js'),
      `export function simple(a, b) {
  return a + b;
}`,
    );

    fs.writeFileSync(
      path.join(tmpDir, 'complex.tsx'),
      `export function complex(items, flags) {
  let count = 0;
  for (const item of items) {
    if (flags.active) {
      if (item.priority > 5) {
        count++;
      }
    }
  }
  return count;
}`,
    );

    const report = await runComplexityAnalysis({ projectPath: tmpDir, threshold: 5 });
    expect(report.ok).toBe(true);
    expect(report.summary.filesCount).toBe(2);
    expect(report.summary.functionsCount).toBe(2);
    expect(report.files['complex.tsx']).toBeDefined();
    expect(report.files['complex.tsx']?.cognitiveSum).toBeGreaterThanOrEqual(6);
    expect(report.files['simple.js']?.cognitiveSum).toBe(0);
    expect(report.summary.overThresholdCount).toBe(1);
  });

  it('uses blob-SHA memory cache on repeated analysis', async () => {
    fs.writeFileSync(path.join(tmpDir, 'cached.ts'), `export const multiply = (x, y) => x * y;`);

    const first = await runComplexityAnalysis({ projectPath: tmpDir, fresh: true });
    const second = await runComplexityAnalysis({ projectPath: tmpDir, fresh: false });

    expect(first.summary.filesCount).toBe(1);
    expect(second.summary.filesCount).toBe(1);
    expect(second.files['cached.ts']).toEqual(first.files['cached.ts']);
  });

  it('excludes declaration files and test files by default, allowing includeTests override', async () => {
    fs.writeFileSync(path.join(tmpDir, 'app.ts'), `export const run = (x: number) => x + 1;`);
    fs.writeFileSync(path.join(tmpDir, 'types.d.mts'), `export declare function noop(): void;`);
    fs.writeFileSync(path.join(tmpDir, 'app.test.ts'), `export const t = () => 1;`);

    const defaultReport = await runComplexityAnalysis({ projectPath: tmpDir });
    expect(defaultReport.summary.filesCount).toBe(1);
    expect(defaultReport.files['app.ts']).toBeDefined();
    expect(defaultReport.files['types.d.mts']).toBeUndefined();
    expect(defaultReport.files['app.test.ts']).toBeUndefined();

    const withTestsReport = await runComplexityAnalysis({ projectPath: tmpDir, includeTests: true });
    expect(withTestsReport.summary.filesCount).toBe(2);
    expect(withTestsReport.files['app.test.ts']).toBeDefined();
    expect(withTestsReport.files['types.d.mts']).toBeUndefined();

    expect(isAnalyzableSourceFile('src/test/setup.ts')).toBe(false);
    expect(isAnalyzableSourceFile('src/test/setup.ts', true)).toBe(true);
  });
});
