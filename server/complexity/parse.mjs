// oxc-parser AST wrapper for JS, TS, JSX, and TSX files.

let parseSyncFn = null;
try {
  ({ parseSync: parseSyncFn } = await import('oxc-parser'));
} catch {
  parseSyncFn = null;
}

/**
 * Parses source code into ESTree-compatible AST using oxc-parser.
 * @param {string} filename
 * @param {string} sourceText
 * @returns {{ ok: boolean, program?: any, errors?: string[] }}
 */
export function parseSource(filename, sourceText) {
  if (typeof parseSyncFn !== 'function') {
    return {
      ok: false,
      errors: ['oxc-parser unavailable'],
    };
  }
  try {
    const result = parseSyncFn(filename, sourceText);
    const errors = Array.isArray(result.errors) && result.errors.length > 0
      ? result.errors.map((e) => typeof e === 'string' ? e : e.message || String(e))
      : [];

    return {
      ok: errors.length === 0,
      program: result.program,
      errors: errors.length > 0 ? errors : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      errors: [err.message],
    };
  }
}
