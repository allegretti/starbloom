import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildDoctorChecks, doctorExitCode, formatDoctorReport } from '../../server/doctor.mjs';
import type { DoctorObservations } from '../../server/doctor.mjs';

const healthy: DoctorObservations = {
  nodeVersion: 'v24.1.0',
  nodeRange: '^20.19.0 || >=22.12.0',
  git: { available: true, version: '2.48.0' },
  ffmpegPath: 'ffmpeg',
  chromePath: '/mock/chromium',
  buildVersion: '0.5.5',
  packageVersion: '0.5.5',
};

describe('StarBloom doctor', () => {
  it('reports all five healthy capabilities and no hints', () => {
    const checks = buildDoctorChecks(healthy);
    expect(checks.map((c) => c.id)).toEqual(['node', 'git', 'ffmpeg', 'chromium', 'build']);
    expect(checks.every((c) => c.status === 'pass' && !c.hint)).toBe(true);
    expect(checks.find((c) => c.id === 'git')?.detail).toBe('2.48.0');
    expect(doctorExitCode(checks)).toBe(0);
  });

  it.each([
    ['v20.18.9', 'fail'],
    ['v20.19.0', 'pass'],
    ['v21.9.0', 'fail'],
    ['v22.11.9', 'fail'],
    ['v22.12.0', 'pass'],
    ['v24.0.0', 'pass'],
  ])('checks Node %s against the actual semver range', (nodeVersion, expected) => {
    expect(buildDoctorChecks({ ...healthy, nodeVersion })[0]?.status).toBe(expected);
  });

  it('fails missing Git, but does not treat optional tools or stale assets as required failures', () => {
    const warnings = buildDoctorChecks({ ...healthy, ffmpegPath: null, chromePath: null, buildVersion: '0.5.4' });
    expect(warnings.map((c) => c.status)).toEqual(['pass', 'pass', 'warn', 'warn', 'warn']);
    expect(doctorExitCode(warnings)).toBe(0);
    const failures = buildDoctorChecks({
      ...healthy,
      git: { available: false, version: null },
      nodeVersion: 'v18.0.0',
    });
    expect(doctorExitCode(failures)).toBe(1);
    expect(failures.filter((c) => c.status === 'fail').map((c) => c.id)).toEqual(['node', 'git']);
    expect(failures.filter((c) => c.status === 'fail').every((c) => c.hint?.includes('docs/DEVELOPMENT.md'))).toBe(
      true,
    );
  });

  it('formats missing build markers, hints, and all three statuses without ANSI color', () => {
    const checks = buildDoctorChecks({ ...healthy, nodeVersion: 'v18.0.0', buildVersion: null });
    const report = formatDoctorReport(checks);
    expect(report).toContain('[FAIL] Node.js');
    expect(report).toContain('[PASS] Git');
    expect(report).toContain('[WARN] UI build: out/BUILD_VERSION missing or unreadable');
    expect(report).toContain('docs/DEVELOPMENT.md');
    expect(report).toContain('Required tool checks failed');
    expect(report).not.toContain('\u001b');
  });

  it('actually runs the CLI from an unrelated working directory with machine-readable output', () => {
    const cwd = mkdtempSync(path.join(os.tmpdir(), 'starbloom-doctor-'));
    try {
      // A file in the caller's cwd must not be confused with the package marker.
      mkdirSync(path.join(cwd, 'out'));
      writeFileSync(path.join(cwd, 'out', 'BUILD_VERSION'), 'wrong-cwd-version');
      const cli = path.resolve('bin/starbloom.mjs');
      const result = spawnSync(process.execPath, [cli, 'doctor', '--json'], {
        cwd,
        encoding: 'utf8',
        timeout: 25000,
      });
      expect(result.error).toBeUndefined();
      const body = JSON.parse(result.stdout);
      expect(body.checks.map((c: { id: string }) => c.id)).toEqual(['node', 'git', 'ffmpeg', 'chromium', 'build']);
      expect(body.checks[4].detail).not.toContain('wrong-cwd-version');
      expect(result.status).toBe(body.ok ? 0 : 1);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  }, 30000);
});
