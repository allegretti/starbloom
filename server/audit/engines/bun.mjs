// Bun audit output parser.
// Parses JSON emitted by `bun audit --json`.

import { parseNpmAudit } from './npm.mjs';

/**
 * Parses JSON output from `bun audit --json`.
 * @param {string} rawOutput
 * @returns {object} structured audit report
 */
export function parseBunAudit(rawOutput) {
  return parseNpmAudit(rawOutput);
}
