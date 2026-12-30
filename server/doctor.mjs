import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import semver from 'semver';
import { getFfmpegPath } from './ffmpegWrapper.mjs';
import { findChromeBinary } from './headlessRender.mjs';
import { probeBinary } from './toolchain.mjs';

const DEV_GUIDE = 'docs/DEVELOPMENT.md';

function check(id, label, status, detail, hint) {
  return { id, label, status, detail, ...(hint ? { hint: `${hint} See ${DEV_GUIDE}.` } : {}) };
}

/** Interpret observed capabilities without installing anything or opening a browser. */
export function buildDoctorChecks({
  nodeVersion,
  nodeRange,
  git,
  ffmpegPath,
  chromePath,
  buildVersion,
  packageVersion,
}) {
  const nodeSupported = semver.satisfies(nodeVersion, nodeRange);
  return [
    check(
      'node',
      'Node.js',
      nodeSupported ? 'pass' : 'fail',
      `${nodeVersion} (required: ${nodeRange})`,
      nodeSupported ? undefined : 'Upgrade Node.js to a supported version.',
    ),
    check(
      'git',
      'Git',
      git.available ? 'pass' : 'fail',
      git.available ? git.version || 'Available' : 'Not found or not responding',
      git.available ? undefined : 'Install Git and ensure it is on PATH.',
    ),
    check(
      'ffmpeg',
      'FFmpeg',
      ffmpegPath ? 'pass' : 'warn',
      ffmpegPath || 'Not found (MP4 export unavailable)',
      ffmpegPath ? undefined : 'Run starbloom --setup-ffmpeg to enable native MP4 export.',
    ),
    check(
      'chromium',
      'Chromium',
      chromePath ? 'pass' : 'warn',
      chromePath || 'No local Chrome/Chromium binary discovered',
      chromePath
        ? undefined
        : 'Install Chrome or Chromium, or set CHROME_PATH to its executable for headless rendering.',
    ),
    check(
      'build',
      'UI build',
      buildVersion === packageVersion ? 'pass' : 'warn',
      buildVersion ? `Bundle v${buildVersion}; package v${packageVersion}` : 'out/BUILD_VERSION missing or unreadable',
      buildVersion === packageVersion
        ? undefined
        : 'Run yarn export in a source checkout, or reinstall StarBloom if using the published package.',
    ),
  ];
}

/** Probe the same local tools used by rendering. Do not start the UI or browser. */
export async function collectDoctorChecks(pkg, { chromePath } = {}) {
  const [git, ffmpegPath] = await Promise.all([probeBinary('git', { fresh: true }), getFfmpegPath()]);
  const discoveredChrome = findChromeBinary(chromePath);
  let browser = null;
  if (discoveredChrome) {
    try {
      if (statSync(discoveredChrome).isFile()) browser = discoveredChrome;
    } catch {
      // Discovery can race with an uninstall; report a warning, not an exception.
    }
  }

  // Resolve the build marker relative to the installed StarBloom package, never
  // relative to the project/cwd from which the doctor command was invoked.
  let buildVersion = null;
  try {
    buildVersion = readFileSync(fileURLToPath(new URL('../out/BUILD_VERSION', import.meta.url)), 'utf8').trim() || null;
  } catch {
    // A fresh source checkout frequently has no exported UI yet.
  }

  return buildDoctorChecks({
    nodeVersion: process.version,
    nodeRange: pkg.engines.node,
    git,
    ffmpegPath,
    chromePath: browser,
    buildVersion,
    packageVersion: pkg.version,
  });
}

export function doctorExitCode(checks) {
  return checks.some((item) => item.status === 'fail') ? 1 : 0;
}

export function formatDoctorReport(checks) {
  return [
    'StarBloom doctor',
    ...checks.flatMap(({ label, status, detail, hint }) => [
      `[${status.toUpperCase()}] ${label}: ${detail}`,
      ...(hint ? [`       ${hint}`] : []),
    ]),
    doctorExitCode(checks) === 0
      ? 'No required tool failures. Review any warnings before rendering.'
      : 'Required tool checks failed; resolve the failures above.',
  ].join('\n');
}
