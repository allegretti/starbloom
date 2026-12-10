import { describe, expect, it } from 'vitest';
import { isSafeScriptName, runProjectScript } from '../../server/scriptRunner.mjs';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

describe('scriptRunner helper', () => {
  const projectRoot = resolve(process.cwd());

  describe('isSafeScriptName', () => {
    it('accepts valid npm script names', () => {
      expect(isSafeScriptName('dev')).toBe(true);
      expect(isSafeScriptName('build')).toBe(true);
      expect(isSafeScriptName('verify:git')).toBe(true);
      expect(isSafeScriptName('test.unit')).toBe(true);
    });

    it('rejects malicious shell injection or invalid script names', () => {
      expect(isSafeScriptName('test; rm -rf /')).toBe(false);
      expect(isSafeScriptName('dev && echo 1')).toBe(false);
      expect(isSafeScriptName('')).toBe(false);
      expect(isSafeScriptName(' ')).toBe(false);
    });
  });

  describe('runProjectScript', () => {
    it('rejects a script not defined in package.json', async () => {
      const result = await runProjectScript(projectRoot, 'non-existent-script-xyz');
      expect(result.ok).toBe(false);
      expect(result.error).toContain('not defined in package.json');
      expect(result.exitCode).toBe(1);
    });

    it('executes a package.json script and captures its result', async () => {
      // A throwaway project keeps this deterministic: no git, no network and no
      // dependency on scripts that only work on some CI runners.
      const dir = mkdtempSync(join(tmpdir(), 'starbloom-script-'));
      try {
        writeFileSync(
          join(dir, 'package.json'),
          JSON.stringify({
            name: 'script-fixture',
            version: '1.0.0',
            scripts: {
              ping: 'node -e "console.log(\'ok 1 - fixture\')"',
              fail: 'node -e "process.exit(3)"',
            },
          }),
        );

        const ok = await runProjectScript(dir, 'ping', { timeout: 30000 });
        expect(ok.ok).toBe(true);
        expect(ok.exitCode).toBe(0);
        expect(ok.stdout).toContain('ok 1 - fixture');

        const failed = await runProjectScript(dir, 'fail', { timeout: 30000 });
        expect(failed.ok).toBe(false);
        expect(failed.exitCode).toBe(3);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }, 60000);

    it.skipIf(process.platform === 'win32')(
      'resolves binaries from node_modules/.bin without a package manager',
      async () => {
        const dir = mkdtempSync(join(tmpdir(), 'starbloom-script-bin-'));
        try {
          const binDir = join(dir, 'node_modules', '.bin');
          mkdirSync(binDir, { recursive: true });
          const binPath = join(binDir, 'starbloom-fixture');
          writeFileSync(binPath, '#!/bin/sh\necho "local bin ok"\n');
          chmodSync(binPath, 0o755);
          writeFileSync(
            join(dir, 'package.json'),
            JSON.stringify({
              name: 'script-fixture-bin',
              version: '1.0.0',
              scripts: { hello: 'starbloom-fixture' },
            }),
          );

          const result = await runProjectScript(dir, 'hello', { timeout: 30000 });
          expect(result.ok).toBe(true);
          expect(result.stdout).toContain('local bin ok');
        } finally {
          rmSync(dir, { recursive: true, force: true });
        }
      },
      60000,
    );
  });
});
