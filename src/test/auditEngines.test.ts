import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  parseYarnClassicAudit,
  parseNpmAudit,
  parseYarnBerryAudit,
  parsePnpmAudit,
  parseBunAudit,
  parseOsvAudit,
} from '../../server/audit/engines.mjs';
import { runAudit, clearAuditCache } from '../../server/audit.mjs';

describe('audit engines', () => {
  let tmpDir: string;

  beforeEach(() => {
    clearAuditCache();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grove-audit-engine-test-'));
  });

  describe('npm audit engine (v7+)', () => {
    it('parses npm audit v7+ JSON output with node_modules paths and via advisories', () => {
      const mockOutput = JSON.stringify({
        auditReportVersion: 2,
        vulnerabilities: {
          semver: {
            name: 'semver',
            severity: 'high',
            isDirect: false,
            via: [
              {
                source: 1095094,
                name: 'semver',
                dependency: 'semver',
                title: 'semver vulnerable to ReDoS',
                url: 'https://github.com/advisories/GHSA-c2qf-rxjj-qqgw',
                severity: 'high',
                cwe: ['CWE-1333'],
                range: '<5.7.2 || >=6.0.0 <6.3.1 || >=7.0.0 <7.5.2',
              },
            ],
            effects: ['nodemon'],
            range: '<5.7.2 || >=6.0.0 <6.3.1 || >=7.0.0 <7.5.2',
            nodes: ['node_modules/nodemon/node_modules/semver'],
            fixAvailable: true,
          },
        },
        metadata: {
          vulnerabilities: {
            info: 0,
            low: 0,
            moderate: 0,
            high: 1,
            critical: 0,
            total: 1,
          },
        },
      });

      const report = parseNpmAudit(mockOutput);
      expect(report.ok).toBe(true);
      expect(report.summary.high).toBe(1);
      expect(report.summary.total).toBe(1);
      expect(report.packages['semver']).toBeDefined();
      expect(report.packages['semver']?.highestSeverity).toBe('high');
      expect(report.packages['semver']?.topLevelParents).toContain('nodemon');
      expect(report.directDependencies['nodemon']).toBeDefined();
      expect(report.directDependencies['nodemon']?.highestSeverity).toBe('high');
    });
  });

  describe('yarn classic engine', () => {
    it('parses yarn classic newline-delimited JSON stream', () => {
      const mockOutput = [
        JSON.stringify({
          type: 'auditAdvisory',
          data: {
            resolution: { id: 1095094, path: 'nodemon>semver', dev: true },
            advisory: {
              id: 1095094,
              title: 'semver vulnerable to Regular Expression Denial of Service',
              module_name: 'semver',
              severity: 'high',
              overview: 'Regular expression denial of service',
              recommendation: 'Upgrade to version 7.5.2 or later',
              vulnerable_versions: '<5.7.2',
              patched_versions: '>=5.7.2',
              cves: ['CVE-2022-25883'],
              url: 'https://github.com/advisories/GHSA-c2qf-rxjj-qqgw',
            },
          },
        }),
        JSON.stringify({
          type: 'auditSummary',
          data: {
            vulnerabilities: { info: 0, low: 0, moderate: 0, high: 1, critical: 0 },
            dependencies: 100,
            devDependencies: 20,
            optionalDependencies: 0,
            totalDependencies: 120,
          },
        }),
      ].join('\n');

      const report = parseYarnClassicAudit(mockOutput);
      expect(report.ok).toBe(true);
      expect(report.summary.high).toBe(1);
      expect(report.packages['semver']?.highestSeverity).toBe('high');
      expect(report.packages['semver']?.topLevelParents).toContain('nodemon');
    });
  });

  describe('yarn berry engine', () => {
    it('parses yarn berry json audit output', () => {
      const mockOutput = JSON.stringify({
        advisories: {
          '100': {
            id: 100,
            title: 'Mock Vulnerability',
            module_name: 'minimist',
            severity: 'critical',
            findings: [{ paths: ['mkdirp>minimist'] }],
          },
        },
      });

      const report = parseYarnBerryAudit(mockOutput);
      expect(report.ok).toBe(true);
      expect(report.summary.critical).toBe(1);
      expect(report.packages['minimist']?.topLevelParents).toContain('mkdirp');
    });
  });

  describe('pnpm and bun engines', () => {
    it('delegates to compatible audit parsers', () => {
      const mockOutput = JSON.stringify({
        metadata: { vulnerabilities: { total: 0 } },
      });
      expect(parsePnpmAudit(mockOutput).ok).toBe(true);
      expect(parseBunAudit(mockOutput).ok).toBe(true);
    });
  });

  describe('osv-scanner engine', () => {
    it('parses osv-scanner json output and maps parent relationships', () => {
      const mockOutput = JSON.stringify({
        results: [
          {
            source: { path: 'package-lock.json', type: 'lockfile' },
            packages: [
              {
                package: { name: 'axios', version: '0.21.1', ecosystem: 'npm' },
                vulnerabilities: [
                  {
                    id: 'GHSA-42xw-2xvc-qx8m',
                    summary: 'Server-Side Request Forgery in axios',
                    details: 'SSRF vulnerability details',
                    aliases: ['CVE-2021-3749'],
                    database_specific: { severity: 'HIGH' },
                  },
                ],
              },
            ],
          },
        ],
      });

      const parents = new Map([['axios', new Set(['app-service'])]]);
      const report = parseOsvAudit(mockOutput, { topLevelParents: parents });
      expect(report.ok).toBe(true);
      expect(report.summary.high).toBe(1);
      expect(report.packages['axios']?.highestSeverity).toBe('high');
      expect(report.packages['axios']?.topLevelParents).toContain('app-service');
      expect(report.directDependencies['app-service']?.highestSeverity).toBe('high');
    });
  });

  describe('runAudit automatic fallback', () => {
    it('falls back to builtin engine when no external binary is available', async () => {
      fs.writeFileSync(
        path.join(tmpDir, 'package.json'),
        JSON.stringify({ name: 'empty-test-app' }),
      );
      const report = await runAudit({ projectPath: tmpDir, fresh: true });
      expect(report.ok).toBe(true);
      expect(report.engine).toBeDefined();
      expect(report.engine?.name).toBe('builtin');
    });
  });
});
