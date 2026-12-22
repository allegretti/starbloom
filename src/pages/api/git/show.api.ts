import type { NextApiRequest, NextApiResponse } from 'next';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { isSafeRef, runGit, runGitBuffer, isGitRepo } from '../../../../server/git.mjs';
import { ApiError, isSafePath, queryString, toApiError } from '@/lib/apiError';

const IMAGE_MIMES: Record<string, string> = {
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

export type ShowResponse =
  | {
      content: string;
      isImage?: boolean;
      dataUrl?: string;
      sizeBytes?: number;
      linesCount?: number;
    }
  | ApiError;

export default async function handler(req: NextApiRequest, res: NextApiResponse<ShowResponse>) {
  const ref = queryString(req.query['ref'], 'HEAD');
  const path = queryString(req.query['path'], '');

  if (!isSafeRef(ref) || !isSafePath(path)) {
    return res.status(400).json({ error: 'invalid ref or path', code: 'INVALID_INPUT' });
  }

  const ext = path.split('.').pop()?.toLowerCase() ?? '';
  const mime = IMAGE_MIMES[ext];
  const isImage = Boolean(mime);

  try {
    if (ref === 'WORKTREE' || !(await isGitRepo(process.cwd()))) {
      const projectPath = process.cwd();
      const fullPath = resolve(projectPath, path);
      if (fullPath !== projectPath && !fullPath.startsWith(projectPath + sep)) {
        return res.status(400).json({ error: 'invalid path', code: 'INVALID_INPUT' });
      }
      const realProjectPath = realpathSync(projectPath);
      const realFullPath = realpathSync(fullPath);
      if (realFullPath !== realProjectPath && !realFullPath.startsWith(realProjectPath + sep)) {
        return res.status(400).json({ error: 'invalid path', code: 'INVALID_INPUT' });
      }

      const stat = statSync(realFullPath);
      if (!stat.isFile()) {
        return res.status(400).json({ error: 'invalid path', code: 'INVALID_INPUT' });
      }

      if (isImage) {
        if (ext === 'svg') {
          const content = readFileSync(realFullPath, 'utf8');
          const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(content)}`;
          return res.status(200).json({
            content,
            isImage: true,
            dataUrl,
            sizeBytes: stat.size,
            linesCount: content.split('\n').length,
          });
        }
        const buf = readFileSync(realFullPath);
        const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
        return res.status(200).json({
          content: '',
          isImage: true,
          dataUrl,
          sizeBytes: stat.size,
          linesCount: 0,
        });
      }

      const content = readFileSync(realFullPath, 'utf8');
      return res.status(200).json({
        content,
        isImage: false,
        sizeBytes: stat.size,
        linesCount: content.split('\n').length,
      });
    }

    if (isImage) {
      if (ext === 'svg') {
        const content = await runGit(process.cwd(), ['show', `${ref}:${path}`]);
        const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(content)}`;
        return res.status(200).json({
          content,
          isImage: true,
          dataUrl,
          sizeBytes: Buffer.byteLength(content, 'utf8'),
          linesCount: content.split('\n').length,
        });
      }
      const buf = await runGitBuffer(process.cwd(), ['show', `${ref}:${path}`]);
      const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
      return res.status(200).json({
        content: '',
        isImage: true,
        dataUrl,
        sizeBytes: buf.length,
        linesCount: 0,
      });
    }

    const content = await runGit(process.cwd(), ['show', `${ref}:${path}`]);
    res.status(200).json({
      content,
      isImage: false,
      sizeBytes: Buffer.byteLength(content, 'utf8'),
      linesCount: content.split('\n').length,
    });
  } catch (err) {
    const { status, body } = toApiError(err, 'failed to read file');
    res.status(status).json(body);
  }
}
