import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, beforeEach } from 'vitest';
import { parseAuditOutput, maxSeverity, clearAuditCache, runAudit } from '../../server/audit.mjs';

describe('server/audit', () => {
  beforeEach(() => {
    clearAuditCache();
  });

  describe('maxSeverity', () => {
    it('compares critical vs high correctly', () => {
      expect(maxSeverity('high', 'critical')).toBe('critical');
      expect(maxSeverity('critical', 'high')).toBe('critical');
    });

    it('compares moderate vs low correctly', () => {
      expect(maxSeverity('low', 'moderate')).toBe('moderate');
      expect(maxSeverity('moderate', 'info')).toBe('moderate');
    });

    it('handles equal severities', () => {
      expect(maxSeverity('high', 'high')).toBe('high');
    });
  });

  describe('parseAuditOutput', () => {
    it('parses empty or blank output cleanly', () => {
      const res = parseAuditOutput('');
      expect(res.ok).toBe(true);
      expect(res.summary.total).toBe(0);
      expect(Object.keys(res.packages).length).toBe(0);
    });

    it('parses auditSummary and auditAdvisory lines correctly', () => {
      const sampleLines = [
        JSON.stringify({
          type: 'auditAdvisory',
          data: {
            resolution: {
              id: 100,
              path: 'next>styled-components>lodash',
              dev: false,
            },
            advisory: {
              id: 100,
              title: 'Prototype Pollution in lodash',
              module_name: 'lodash',
              severity: 'high',
              cves: ['CVE-2026-9999'],
              url: 'https://example.com/cve-2026-9999',
              recommendation: 'Upgrade to 4.18.0',
              vulnerable_versions: '<4.18.0',
              patched_versions: '>=4.18.0',
              overview: 'Impact on prototype',
            },
          },
        }),
        JSON.stringify({
          type: 'auditAdvisory',
          data: {
            resolution: {
              id: 101,
              path: 'next>styled-components>lodash',
              dev: false,
            },
            advisory: {
              id: 101,
              title: 'Code Injection in lodash',
              module_name: 'lodash',
              severity: 'critical',
              cves: ['CVE-2026-8888'],
              url: 'https://example.com/cve-2026-8888',
              recommendation: 'Upgrade to 4.18.0',
              vulnerable_versions: '<4.18.0',
              patched_versions: '>=4.18.0',
              overview: 'Severe impact',
            },
          },
        }),
        JSON.stringify({
          type: 'auditSummary',
          data: {
            vulnerabilities: {
              info: 0,
              low: 0,
              moderate: 0,
              high: 1,
              critical: 1,
            },
            dependencies: 450,
          },
        }),
      ].join('\n');

      const res = parseAuditOutput(sampleLines);
      expect(res.ok).toBe(true);
      expect(res.summary.total).toBe(2);
      expect(res.summary.critical).toBe(1);
      expect(res.summary.high).toBe(1);

      // Package record
      const lodash = res.packages['lodash'];
      expect(lodash).toBeDefined();
      expect(lodash!.highestSeverity).toBe('critical');
      expect(lodash!.advisories.length).toBe(2);
      expect(lodash!.topLevelParents).toContain('next');

      // Direct dependency map
      const nextDirect = res.directDependencies['next'];
      expect(nextDirect).toBeDefined();
      expect(nextDirect!.highestSeverity).toBe('critical');
      expect(nextDirect!.count).toBe(2);
      expect(nextDirect!.vulnerablePackages).toContain('lodash');
    });

    it('ignores invalid JSON lines without throwing', () => {
      const mixed = ['not-json-line', '{"type":"other"}', ''].join('\n');
      const res = parseAuditOutput(mixed);
      expect(res.ok).toBe(true);
      expect(res.summary.total).toBe(0);
    });
  });

  describe('runAudit', () => {
    it('returns report and caches subsequent calls', async () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'starbloom-audit-cache-test-'));
      try {
        fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'audit-cache-test' }));

        const rep1 = await runAudit({ projectPath: tmpDir, fresh: true, engine: 'builtin' });
        expect(rep1.ok).toBe(true);
        expect(typeof rep1.summary.total).toBe('number');

        // Second call uses cache (fresh: false)
        const rep2 = await runAudit({ projectPath: tmpDir, fresh: false, engine: 'builtin' });
        expect(rep2.timestamp).toBe(rep1.timestamp);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    });
  });
});
