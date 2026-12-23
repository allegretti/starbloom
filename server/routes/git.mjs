import { readFileSync, realpathSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { getScanDiagnostics, scanProject } from '../../scripts/scanProject.mjs';
import { resolveProjectTitle } from '../projectTitle.mjs';
import {
  FETCH_MESSAGES,
  GitError,
  fetchRemoteOnce,
  isGitRepo,
  isSafePath,
  isSafeRef,
  isSafeTimelineDate,
  listBranches,
  readStatus,
  readTimeline,
  runGit,
  runGitBuffer,
} from '../git.mjs';

const IMAGE_MIMES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  bmp: 'image/bmp',
  avif: 'image/avif',
};

function readWorktreeShowPayload({ absProjectPath, path, ref, ext, mime }) {
  const fullPath = resolve(absProjectPath, path);
  if (fullPath !== absProjectPath && !fullPath.startsWith(absProjectPath + sep)) {
    return { status: 400, body: { error: 'invalid path', code: 'INVALID_INPUT' } };
  }
  const realProjectPath = realpathSync(absProjectPath);
  const realFullPath = realpathSync(fullPath);
  if (realFullPath !== realProjectPath && !realFullPath.startsWith(realProjectPath + sep)) {
    return { status: 400, body: { error: 'invalid path', code: 'INVALID_INPUT' } };
  }
  const stat = statSync(realFullPath);
  if (!stat.isFile()) {
    return { status: 400, body: { error: 'invalid path', code: 'INVALID_INPUT' } };
  }

  if (mime) {
    if (ext === 'svg') {
      const content = readFileSync(realFullPath, 'utf8');
      return {
        status: 200,
        body: {
          content,
          path,
          ref,
          isImage: true,
          dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(content)}`,
          sizeBytes: stat.size,
          linesCount: content.split('\n').length,
        },
      };
    }
    const buf = readFileSync(realFullPath);
    return {
      status: 200,
      body: {
        content: '',
        path,
        ref,
        isImage: true,
        dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
        sizeBytes: stat.size,
        linesCount: 0,
      },
    };
  }

  const content = readFileSync(realFullPath, 'utf8');
  return {
    status: 200,
    body: {
      content,
      path,
      ref,
      isImage: false,
      sizeBytes: stat.size,
      linesCount: content.split('\n').length,
    },
  };
}

async function readGitShowPayload({ absProjectPath, path, ref, ext, mime }) {
  if (mime) {
    if (ext === 'svg') {
      const content = await runGit(absProjectPath, ['show', `${ref}:${path}`]);
      return {
        content,
        path,
        ref,
        isImage: true,
        dataUrl: `data:image/svg+xml;utf8,${encodeURIComponent(content)}`,
        sizeBytes: Buffer.byteLength(content, 'utf8'),
        linesCount: content.split('\n').length,
      };
    }
    const buf = await runGitBuffer(absProjectPath, ['show', `${ref}:${path}`]);
    return {
      content: '',
      path,
      ref,
      isImage: true,
      dataUrl: `data:${mime};base64,${buf.toString('base64')}`,
      sizeBytes: buf.length,
      linesCount: 0,
    };
  }

  const content = await runGit(absProjectPath, ['show', `${ref}:${path}`]);
  return {
    content,
    path,
    ref,
    isImage: false,
    sizeBytes: Buffer.byteLength(content, 'utf8'),
    linesCount: content.split('\n').length,
  };
}

/** Registers `/api/git/*` routes on the Express app. */
export function registerGitRoutes(
  app,
  { absProjectPath, scanDelta, withConcurrencyLimit, isJsonRequest, isSameOriginRequest },
) {
  app.get('/api/git/branches', async (_req, res) => {
    try {
      res.json(await listBranches(absProjectPath));
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      if (code === 'NOT_A_REPO') {
        res.json({ isGit: false, local: [], remote: [] });
      } else {
        res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to get branches', code });
      }
    }
  });

  app.get('/api/git/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      res.json(await readStatus(absProjectPath));
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      if (code === 'NOT_A_REPO') {
        res.json({ isGit: false, remote: null, ahead: 0, behind: 0, available: false, user: null });
      } else {
        res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read repo status', code });
      }
    }
  });

  app.post('/api/git/fetch', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');

    if (!isJsonRequest(req.headers) || !isSameOriginRequest(req.headers)) {
      return res.status(403).json({ ok: false, code: 'FORBIDDEN', message: FETCH_MESSAGES.FORBIDDEN });
    }

    const remote = typeof req.query.remote === 'string' ? req.query.remote : '';
    try {
      const result = await fetchRemoteOnce(absProjectPath, { remote: remote || undefined });
      res.json({ ok: true, ...result });
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      const status =
        code === 'BUSY'
          ? 409
          : code === 'INVALID_REMOTE' || code === 'NOT_A_REPO'
            ? 400
            : code === 'NO_GIT'
              ? 503
              : 200;
      res.status(status).json({ ok: false, code, message: FETCH_MESSAGES[code] ?? 'fetch failed' });
    }
  });

  app.get('/api/git/scan', async (req, res) => {
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    // scanProject passes the ref to `git ls-tree`/`git cat-file`, so a ref starting
    // with '-' would be read as an option (e.g. --output=<path> writes a file).
    if (!isSafeRef(ref)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    try {
      const effectiveRef = ref === 'WORKTREE' || !(await isGitRepo(absProjectPath)) ? 'WORKTREE' : ref;
      const data = await withConcurrencyLimit('scan', () => scanProject(absProjectPath, effectiveRef));
      scanDelta.remember(effectiveRef, data);
      res.json({
        scan: data,
        ref: effectiveRef,
        projectPath: absProjectPath,
        projectTitle: resolveProjectTitle(absProjectPath),
        diagnostics: getScanDiagnostics(data),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'scan failed' });
    }
  });

  // Full scans are expensive to transfer (~2.7 MB for a 10k-node starbloom), so the
  // timeline asks for the delta between two commits and merges it client-side.
  app.get('/api/git/scan-diff', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    const base = typeof req.query.base === 'string' ? req.query.base : '';

    if (!isSafeRef(ref) || !isSafeRef(base)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    try {
      const effectiveRef = ref === 'WORKTREE' || !(await isGitRepo(absProjectPath)) ? 'WORKTREE' : ref;
      const data = await withConcurrencyLimit('scan', () => scanProject(absProjectPath, effectiveRef));
      const delta = scanDelta.delta(base, effectiveRef, data);
      if (delta.full) {
        return res.json({
          full: true,
          ref: effectiveRef,
          base,
          scan: data,
          projectPath: absProjectPath,
          diagnostics: getScanDiagnostics(data),
        });
      }
      res.json({
        full: false,
        ref: effectiveRef,
        base,
        nodes: delta.nodes,
        removed: delta.removed,
        diagnostics: getScanDiagnostics(data),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'scan-diff failed' });
    }
  });

  app.get('/api/git/log', async (req, res) => {
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    if (!isSafeRef(ref)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    try {
      if (!(await isGitRepo(absProjectPath))) {
        return res.json([]);
      }
      const log = await runGit(absProjectPath, ['log', ref, '--oneline', '--format=%H|%an|%ad|%s', '-50']);
      const entries = log
        .split('\n')
        .filter((line) => line.trim())
        .map((entry) => {
          const [hash = '', author = '', date = '', ...rest] = entry.split('|');
          return { hash, shortHash: hash.substring(0, 7), author, date, message: rest.join('|') };
        });
      res.json(entries);
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to get log', code });
    }
  });

  app.get('/api/git/timeline', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const rawRef = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';
    const ref = rawRef === 'WORKTREE' ? 'HEAD' : rawRef;
    if (!isSafeRef(ref)) {
      return res.status(400).json({ error: 'invalid ref', code: 'INVALID_INPUT' });
    }

    const rawLimit = req.query.limit !== undefined ? Number(req.query.limit) : 0;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : 0;
    const since = typeof req.query.since === 'string' && req.query.since.trim() ? req.query.since.trim() : undefined;
    const until = typeof req.query.until === 'string' && req.query.until.trim() ? req.query.until.trim() : undefined;

    if ((since && !isSafeTimelineDate(since)) || (until && !isSafeTimelineDate(until))) {
      return res.status(400).json({ error: 'invalid date range', code: 'INVALID_INPUT' });
    }

    try {
      res.json(await readTimeline(absProjectPath, { ref, limit, since, until }));
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      if (code === 'NOT_A_REPO') {
        res.json({ isGit: false, commits: [], hasMore: false });
      } else {
        res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read timeline', code });
      }
    }
  });

  app.get('/api/git/show', async (req, res) => {
    const path = typeof req.query.path === 'string' ? req.query.path : '';
    const ref = typeof req.query.ref === 'string' && req.query.ref ? req.query.ref : 'HEAD';

    if (!isSafeRef(ref) || !isSafePath(path)) {
      return res.status(400).json({ error: 'invalid ref or path', code: 'INVALID_INPUT' });
    }

    const ext = path.split('.').pop()?.toLowerCase() ?? '';
    const mime = IMAGE_MIMES[ext];

    try {
      if (ref === 'WORKTREE' || !(await isGitRepo(absProjectPath))) {
        const result = readWorktreeShowPayload({ absProjectPath, path, ref, ext, mime });
        return res.status(result.status).json(result.body);
      }

      const body = await readGitShowPayload({ absProjectPath, path, ref, ext, mime });
      res.json(body);
    } catch (err) {
      const code = err instanceof GitError ? err.code : 'GIT';
      res.status(code === 'NO_GIT' ? 503 : 500).json({ error: 'failed to read file', code });
    }
  });
}
