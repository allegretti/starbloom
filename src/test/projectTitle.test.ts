// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractReadmeTitle, resolveProjectTitle } from '../../server/projectTitle.mjs';

describe('server/projectTitle', () => {
  describe('extractReadmeTitle', () => {
    it('extracts the first ATX H1 heading and strips markdown formatting', () => {
      const md = [
        '```md',
        '# Not a heading inside code fence',
        '```',
        '',
        '# ![logo](./logo.svg)',
        '',
        '# **StarBloom** — [Visualizer](https://example.com) &amp; Studio',
        '# Second Heading',
      ].join('\n');

      expect(extractReadmeTitle(md)).toBe('StarBloom — Visualizer & Studio');
    });

    it('extracts an HTML <h1> heading when no ATX H1 is present', () => {
      const md = '<div align="center">\n  <h1><img src="logo.png" alt="logo" /> Gource</h1>\n</div>\n';
      expect(extractReadmeTitle(md)).toBe('Gource');
    });

    it('returns null when README has no usable H1', () => {
      expect(extractReadmeTitle('Just some intro paragraph.\n## Subtitle only')).toBeNull();
      expect(extractReadmeTitle('# ![logo](./only-image.png)')).toBeNull();
    });
  });

  describe('resolveProjectTitle', () => {
    it('prefers README.md H1 over package.json name and folder name', () => {
      const dir = mkdtempSync(join(tmpdir(), 'starbloom-title-readme-'));
      try {
        writeFileSync(join(dir, 'README.md'), '# My Cool Repo\n\nDescription');
        writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'pkg-name' }));
        expect(resolveProjectTitle(dir)).toBe('My Cool Repo');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('falls back to package.json name when README has no H1', () => {
      const dir = mkdtempSync(join(tmpdir(), 'starbloom-title-pkg-'));
      try {
        writeFileSync(join(dir, 'README.md'), 'No heading here.');
        writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'my-node-pkg' }));
        expect(resolveProjectTitle(dir)).toBe('my-node-pkg');
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it('falls back to folder basename when neither README H1 nor package.json name exists', () => {
      const dir = mkdtempSync(join(tmpdir(), 'starbloom-title-folder-'));
      try {
        expect(resolveProjectTitle(dir)).toBe(basename(dir));
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
