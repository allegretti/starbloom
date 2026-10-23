import { describe, it, expect } from 'vitest';
import {
  stripComments,
  extractImportSpecifiers,
  normalizePath,
  resolveImportTarget,
  buildArchitectureLinks,
  getNodeArchitectureLinks,
} from './architectureMesh';
import type { TechConfig } from '@/config/techIcons';

describe('architectureMesh', () => {
  describe('stripComments', () => {
    it('removes single-line and multi-line comments', () => {
      const code = `
        // import React from 'react';
        import { useState } from 'react';
        /*
          import { Button } from './Button';
        */
        const x = 10; // inline comment
      `;
      const stripped = stripComments(code);
      expect(stripped).not.toContain('Button');
      expect(stripped).toContain("import { useState } from 'react';");
    });
  });

  describe('extractImportSpecifiers', () => {
    it('extracts ES imports, exports, require, and dynamic import', () => {
      const code = `
        import React, { useState } from 'react';
        import * as THREE from 'three';
        import './styles.css';
        export { foo } from './foo';
        const bar = require('bar-lib');
        const asyncMod = import('@/lib/asyncModule');
      `;
      const specs = extractImportSpecifiers(code);
      expect(specs).toContain('react');
      expect(specs).toContain('three');
      expect(specs).toContain('./styles.css');
      expect(specs).toContain('./foo');
      expect(specs).toContain('bar-lib');
      expect(specs).toContain('@/lib/asyncModule');
    });
  });

  describe('normalizePath', () => {
    it('normalizes relative path segments', () => {
      expect(normalizePath('src/components/../lib/gitDiff')).toBe('src/lib/gitDiff');
      expect(normalizePath('./src/./components/Button')).toBe('src/components/Button');
      expect(normalizePath('a/b/c/../../d')).toBe('a/d');
    });
  });

  describe('resolveImportTarget', () => {
    const knownNodes = new Set([
      'react',
      'three',
      '@react-three/fiber',
      'src/components/canvas/Tree.tsx',
      'src/components/canvas/NodeAtom/index.ts',
      'src/lib/gitDiff.ts',
      'src/styles.css',
    ]);

    it('resolves relative file paths with and without extension', () => {
      const res1 = resolveImportTarget('src/components/canvas/Tree.tsx', './NodeAtom', knownNodes);
      expect(res1).toEqual({ target: 'src/components/canvas/NodeAtom/index.ts', kind: 'internal' });

      const res2 = resolveImportTarget('src/components/canvas/Tree.tsx', '../../lib/gitDiff', knownNodes);
      expect(res2).toEqual({ target: 'src/lib/gitDiff.ts', kind: 'internal' });
    });

    it('resolves TypeScript path aliases with @/*', () => {
      const res = resolveImportTarget('src/components/canvas/Tree.tsx', '@/lib/gitDiff', knownNodes);
      expect(res).toEqual({ target: 'src/lib/gitDiff.ts', kind: 'internal' });
    });

    it('resolves bare external package specifiers and scoped packages', () => {
      const res1 = resolveImportTarget('src/components/canvas/Tree.tsx', 'react', knownNodes);
      expect(res1).toEqual({ target: 'react', kind: 'external' });

      const res2 = resolveImportTarget('src/components/canvas/Tree.tsx', '@react-three/fiber', knownNodes);
      expect(res2).toEqual({ target: '@react-three/fiber', kind: 'external' });

      const res3 = resolveImportTarget('src/components/canvas/Tree.tsx', 'react/jsx-runtime', knownNodes);
      expect(res3).toEqual({ target: 'react', kind: 'external' });
    });

    it('returns null for unknown specifiers', () => {
      const res = resolveImportTarget('src/components/canvas/Tree.tsx', 'unknown-package', knownNodes);
      expect(res).toBeNull();
    });
  });

  describe('buildArchitectureLinks & getNodeArchitectureLinks', () => {
    const mockScan: Record<string, TechConfig> = {
      react: { icon: 'react', color: '#1B84C4', label: 'React', kind: 'dep' },
      'src/lib/gitDiff.ts': { icon: null, color: '#fff', label: 'gitDiff.ts', kind: 'file' },
      'src/components/canvas/Tree.tsx': {
        icon: null,
        color: '#fff',
        label: 'Tree.tsx',
        kind: 'file',
        imports: ['react', 'src/lib/gitDiff.ts'],
      },
      'src/pages/index.tsx': {
        icon: null,
        color: '#fff',
        label: 'index.tsx',
        kind: 'file',
        imports: ['src/components/canvas/Tree.tsx', 'react'],
      },
    };

    it('builds unique internal and external links', () => {
      const links = buildArchitectureLinks(mockScan);
      expect(links).toHaveLength(4);
      expect(links).toContainEqual({
        source: 'src/components/canvas/Tree.tsx',
        target: 'react',
        kind: 'external',
      });
      expect(links).toContainEqual({
        source: 'src/components/canvas/Tree.tsx',
        target: 'src/lib/gitDiff.ts',
        kind: 'internal',
      });
      expect(links).toContainEqual({
        source: 'src/pages/index.tsx',
        target: 'src/components/canvas/Tree.tsx',
        kind: 'internal',
      });
    });

    it('retrieves inbound and outbound dependencies for a node', () => {
      const deps = getNodeArchitectureLinks('src/components/canvas/Tree.tsx', mockScan);
      expect(deps.imports).toEqual(['react', 'src/lib/gitDiff.ts']);
      expect(deps.dependents).toEqual(['src/pages/index.tsx']);
    });

    it('retrieves dependents for external packages', () => {
      const deps = getNodeArchitectureLinks('react', mockScan);
      expect(deps.imports).toEqual([]);
      expect(deps.dependents).toEqual(['src/components/canvas/Tree.tsx', 'src/pages/index.tsx']);
    });
  });
});
