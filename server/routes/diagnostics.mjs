import { runAudit } from '../audit.mjs';
import { runComplexityAnalysis } from '../complexity/index.mjs';
import { runOutdated } from '../outdated.mjs';
import { detectToolchain } from '../toolchain.mjs';

function registerLimitedDiagnosticRoute(app, { path, lane, fallbackMessage, withConcurrencyLimit, handler }) {
  app.get(path, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const fresh = req.query.fresh === 'true';
    try {
      const report = await withConcurrencyLimit(lane, () => handler(req, fresh));
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : fallbackMessage });
    }
  });
}

/** Registers audit, outdated, toolchain and complexity diagnostics routes. */
export function registerDiagnosticsRoutes(app, { absProjectPath, withConcurrencyLimit }) {
  registerLimitedDiagnosticRoute(app, {
    path: '/api/audit/report',
    lane: 'audit',
    fallbackMessage: 'Audit execution failed',
    withConcurrencyLimit,
    handler: (req, fresh) => {
      const engine = typeof req.query.engine === 'string' ? req.query.engine : 'auto';
      return runAudit({ projectPath: absProjectPath, fresh, engine });
    },
  });

  registerLimitedDiagnosticRoute(app, {
    path: '/api/package/outdated',
    lane: 'outdated',
    fallbackMessage: 'Outdated check failed',
    withConcurrencyLimit,
    handler: (_req, fresh) => runOutdated({ projectPath: absProjectPath, fresh }),
  });

  registerLimitedDiagnosticRoute(app, {
    path: '/api/env/toolchain',
    lane: 'toolchain',
    fallbackMessage: 'Toolchain detection failed',
    withConcurrencyLimit,
    handler: (_req, fresh) => detectToolchain(absProjectPath, { fresh }),
  });

  registerLimitedDiagnosticRoute(app, {
    path: '/api/analysis/complexity',
    lane: 'complexity',
    fallbackMessage: 'Complexity analysis failed',
    withConcurrencyLimit,
    handler: (req, fresh) => {
      const threshold = parseInt(String(req.query.threshold || '15'), 10) || 15;
      return runComplexityAnalysis({ projectPath: absProjectPath, threshold, fresh });
    },
  });
}
