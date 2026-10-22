import { execFile } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SAFE_SCRIPT_NAME = /^[a-zA-Z0-9_.:@/-]+$/;

export function isSafeScriptName(name) {
  if (typeof name !== 'string' || !name.trim()) return false;
  return SAFE_SCRIPT_NAME.test(name);
}

/**
 * Executes a package.json script using `yarn run <scriptName>`.
 * Returns stdout, stderr, exitCode, durationMs.
 */
export function runProjectScript(projectPath, scriptName, { timeout = 60000 } = {}) {
  return new Promise((resolveResult) => {
    if (!isSafeScriptName(scriptName)) {
      resolveResult({
        ok: false,
        script: scriptName,
        error: `Invalid script name "${scriptName}"`,
        stdout: '',
        stderr: 'Invalid script name',
        exitCode: 1,
        durationMs: 0,
      });
      return;
    }

    const absProjectPath = resolve(projectPath);
    const pkgPath = join(absProjectPath, 'package.json');

    if (!existsSync(pkgPath)) {
      resolveResult({
        ok: false,
        script: scriptName,
        error: 'package.json not found in project directory',
        stdout: '',
        stderr: 'package.json not found',
        exitCode: 1,
        durationMs: 0,
      });
      return;
    }

    let pkg;
    try {
      pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    } catch {
      resolveResult({
        ok: false,
        script: scriptName,
        error: 'Failed to parse package.json',
        stdout: '',
        stderr: 'Invalid JSON in package.json',
        exitCode: 1,
        durationMs: 0,
      });
      return;
    }

    if (!pkg.scripts || typeof pkg.scripts[scriptName] !== 'string') {
      resolveResult({
        ok: false,
        script: scriptName,
        error: `Script "${scriptName}" is not defined in package.json`,
        stdout: '',
        stderr: `Script "${scriptName}" not found`,
        exitCode: 1,
        durationMs: 0,
      });
      return;
    }

    const command = pkg.scripts[scriptName];
    const startTime = Date.now();

    execFile(
      'yarn',
      ['run', scriptName],
      {
        cwd: absProjectPath,
        timeout,
        maxBuffer: 2 * 1024 * 1024,
        env: {
          ...process.env,
          FORCE_COLOR: '0',
          CI: 'true',
        },
      },
      (error, stdout, stderr) => {
        const durationMs = Date.now() - startTime;
        if (error) {
          resolveResult({
            ok: false,
            script: scriptName,
            command,
            error: error.message,
            stdout: stdout ? String(stdout) : '',
            stderr: stderr ? String(stderr) : error.message,
            exitCode: typeof error.code === 'number' ? error.code : 1,
            durationMs,
          });
        } else {
          resolveResult({
            ok: true,
            script: scriptName,
            command,
            stdout: stdout ? String(stdout) : '',
            stderr: stderr ? String(stderr) : '',
            exitCode: 0,
            durationMs,
          });
        }
      },
    );
  });
}
