import { exec, execFile } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';

const SAFE_SCRIPT_NAME = /^[a-zA-Z0-9_.:@/-]+$/;

const PATH_KEY = Object.keys(process.env).find((key) => key.toUpperCase() === 'PATH') ?? 'PATH';

export function isSafeScriptName(name) {
  if (typeof name !== 'string' || !name.trim()) return false;
  return SAFE_SCRIPT_NAME.test(name);
}

/**
 * Yarn Plug'n'Play projects have no `node_modules/.bin`; their scripts must run
 * through Yarn so the `.pnp.cjs` loader is injected.
 */
function usesPlugAndPlay(projectPath) {
  return (
    existsSync(join(projectPath, '.pnp.cjs')) || existsSync(join(projectPath, '.pnp.js'))
  );
}

/**
 * Builds the environment npm/yarn expose to lifecycle scripts. `node_modules/.bin`
 * is prepended to PATH so local binaries resolve without a package manager.
 */
function buildScriptEnv(projectPath, scriptName, command, pkg) {
  return {
    ...process.env,
    [PATH_KEY]: [join(projectPath, 'node_modules', '.bin'), process.env[PATH_KEY]]
      .filter(Boolean)
      .join(delimiter),
    FORCE_COLOR: '0',
    CI: 'true',
    npm_lifecycle_event: scriptName,
    npm_lifecycle_script: command,
    npm_package_name: typeof pkg.name === 'string' ? pkg.name : '',
    npm_package_version: typeof pkg.version === 'string' ? pkg.version : '',
  };
}

/**
 * Executes a package.json script directly, the way npm/yarn would: the script
 * command runs in a shell with `node_modules/.bin` on PATH. Plug'n'Play projects
 * fall back to `yarn run` because they need Yarn's module loader.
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
    const options = {
      cwd: absProjectPath,
      timeout,
      maxBuffer: 2 * 1024 * 1024,
      env: buildScriptEnv(absProjectPath, scriptName, command, pkg),
    };

    const onDone = (error, stdout, stderr) => {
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
    };

    if (usesPlugAndPlay(absProjectPath)) {
      const yarnBin = process.platform === 'win32' ? 'yarn.cmd' : 'yarn';
      execFile(yarnBin, ['run', scriptName], { ...options, shell: process.platform === 'win32' }, onDone);
    } else {
      exec(command, options, onDone);
    }
  });
}
