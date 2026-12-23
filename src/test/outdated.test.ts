import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, beforeEach } from 'vitest';
import {
  classifyUpdate,
  parseOutdatedOutput,
  clearOutdatedCache,
  runOutdated,
  resolveInstalledVersion,
} from '../../server/outdated.mjs';

describe('server/outdated', () => {
  beforeEach(() => {
    clearOutdatedCache();
  });

  describe('classifyUpdate', () => {
    it('detects major version bumps', () => {
      expect(classifyUpdate('13.5.11', '16.4.3')).toBe('major');
      expect(classifyUpdate('8.10.1', '9.0.0')).toBe('major');
      expect(classifyUpdate('^1.0.0', '2.0.0')).toBe('major');
    });

    it('detects minor version bumps', () => {
      expect(classifyUpdate('18.0.27', '18.2.0')).toBe('minor');
      expect(classifyUpdate('3.4.0', '3.5.1')).toBe('minor');
    });

    it('detects patch version bumps', () => {
      expect(classifyUpdate('1.6.1', '1.6.2')).toBe('patch');
      expect(classifyUpdate('0.149.0', '0.149.3')).toBe('patch');
    });

    it('handles missing or malformed versions gracefully', () => {
      expect(classifyUpdate('', '1.0.0')).toBe('patch');
      expect(classifyUpdate('1.0.0', '')).toBe('patch');
    });

    it('classifies prereleases by the release they lead to', () => {
      expect(classifyUpdate('1.2.3-beta.1', '2.0.0')).toBe('major');
      expect(classifyUpdate('1.2.3-beta.1', '1.3.0-beta.1')).toBe('minor');
      expect(classifyUpdate('1.2.3-beta.1', '1.2.3')).toBe('patch');
    });

    it('does not treat a downgrade as a major upgrade', () => {
      expect(classifyUpdate('2.0.0', '1.9.0')).toBe('patch');
      expect(classifyUpdate('1.2.3', '1.2.3')).toBe('patch');
    });

    it('prioritizes deprecated updates over semantic versions', () => {
      expect(classifyUpdate('1.0.0', '2.0.0', true)).toBe('deprecated');
      expect(classifyUpdate('1.0.0', '1.0.1', true)).toBe('deprecated');
    });
  });

  describe('parseOutdatedOutput', () => {
    it('parses empty output cleanly', () => {
      const res = parseOutdatedOutput('');
      expect(res.ok).toBe(true);
      expect(res.summary.total).toBe(0);
      expect(Object.keys(res.packages).length).toBe(0);
    });

    it('handles invalid JSON gracefully', () => {
      const res = parseOutdatedOutput('not json at all');
      expect(res.ok).toBe(false);
      expect(res.summary.total).toBe(0);
    });

    it('parses npm outdated JSON format accurately', () => {
      const sample = JSON.stringify({
        next: {
          current: '13.5.11',
          wanted: '13.5.11',
          latest: '16.4.3',
          dependent: 'starbloom',
          location: '/app/node_modules/next',
        },
        react: {
          current: '18.0.0',
          wanted: '18.2.0',
          latest: '18.2.0',
          dependent: 'starbloom',
        },
        vitest: {
          current: '1.6.1',
          wanted: '1.6.5',
          latest: '1.6.5',
          dependent: 'starbloom',
        },
      });

      const res = parseOutdatedOutput(sample);
      expect(res.ok).toBe(true);
      expect(res.summary.total).toBe(3);
      expect(res.summary.major).toBe(1); // next
      expect(res.summary.minor).toBe(1); // react
      expect(res.summary.patch).toBe(1); // vitest

      expect(res.packages['next']?.updateType).toBe('major');
      expect(res.packages['next']?.latest).toBe('16.4.3');

      expect(res.packages['react']?.updateType).toBe('minor');
      expect(res.packages['vitest']?.updateType).toBe('patch');
    });
  });

  describe('runOutdated', () => {
    it('returns structured report and caches subsequent calls', async () => {
      const report1 = await runOutdated({ projectPath: process.cwd() });
      expect(report1).toBeDefined();
      expect(report1.summary).toBeDefined();
      expect(typeof report1.summary.total).toBe('number');

      // Second call uses memory cache
      const report2 = await runOutdated({ projectPath: process.cwd() });
      expect(report2.timestamp).toBe(report1.timestamp);
    }, 20000);

    it('isolates cached outdated reports per projectPath', async () => {
      const dirA = mkdtempSync(join(tmpdir(), 'starbloom-outdated-a-'));
      const dirB = mkdtempSync(join(tmpdir(), 'starbloom-outdated-b-'));
      writeFileSync(join(dirA, 'package.json'), JSON.stringify({ name: 'proj-a', dependencies: {} }));
      writeFileSync(join(dirB, 'package.json'), JSON.stringify({ name: 'proj-b', dependencies: {} }));

      try {
        const reportA = await runOutdated({ projectPath: dirA });
        const reportB = await runOutdated({ projectPath: dirB });
        expect(reportB).not.toBe(reportA);
      } finally {
        rmSync(dirA, { recursive: true, force: true });
        rmSync(dirB, { recursive: true, force: true });
      }
    });
  });

  describe('resolveInstalledVersion', () => {
    it('picks the direct version matching declaredRange over older transitive entries', () => {
      const lockGraph = {
        packages: new Map([
          ['semver@6.3.1', { name: 'semver', version: '6.3.1' }],
          ['semver@7.8.6', { name: 'semver', version: '7.8.6' }],
          ['ws@7.5.9', { name: 'ws', version: '7.5.9' }],
          ['ws@8.23.1', { name: 'ws', version: '8.23.1' }],
        ]),
      };

      expect(resolveInstalledVersion('semver', '^7.8.6', lockGraph)).toBe('7.8.6');
      expect(resolveInstalledVersion('ws', '^8.22.0', lockGraph)).toBe('8.23.1');
    });
  });
});
