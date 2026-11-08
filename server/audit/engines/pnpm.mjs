// pnpm audit output parser.
// Parses JSON emitted by `pnpm audit --json`.

import { parseNpmAudit } from './npm.mjs';

/**
 * Parses JSON output from `pnpm audit --json`.
 * @param {string} rawOutput
 * @returns {object} structured audit report
 */
export function parsePnpmAudit(rawOutput) {
  return parseNpmAudit(rawOutput);
}
