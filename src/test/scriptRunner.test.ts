import { describe, expect, it } from 'vitest';
import { isSafeScriptName, runProjectScript } from '../../server/scriptRunner.mjs';
import { resolve } from 'node:path';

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

    it('executes verify:git or echo script cleanly', async () => {
      // package.json has 'verify:git' which creates temp git repos and runs checks
      // Timeout 60s to accommodate CI environments (ubuntu-latest) where git operations
      // may be slower than local dev machines
      const result = await runProjectScript(projectRoot, 'verify:git', { timeout: 60000 });
      expect(result.script).toBe('verify:git');
      expect(typeof result.durationMs).toBe('number');
      // Debug logging if test fails - uncomment to investigate CI issues
      // console.error('verify:git result:', { ok: result.ok, exitCode: result.exitCode, durationMs: result.durationMs, stdout: result.stdout?.substring(0, 200), stderr: result.stderr?.substring(0, 200) });
      expect(result.ok).toBe(true);
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('ok 1 - scp-like URL');
    }, 60000);
  });
});
