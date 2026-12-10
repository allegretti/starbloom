import { describe, expect, it } from 'vitest';
import { isSafePackageName, formatBytes, getPackageInfo } from '../../server/packageInfo.mjs';
import { resolve } from 'node:path';

describe('packageInfo helper', () => {
  const projectRoot = resolve(process.cwd());

  describe('isSafePackageName', () => {
    it('accepts valid standard and scoped npm package names', () => {
      expect(isSafePackageName('three')).toBe(true);
      expect(isSafePackageName('styled-components')).toBe(true);
      expect(isSafePackageName('@react-three/fiber')).toBe(true);
      expect(isSafePackageName('@types/node')).toBe(true);
      expect(isSafePackageName('lodash.debounce')).toBe(true);
    });

    it('rejects path traversal, empty or malicious names', () => {
      expect(isSafePackageName('../etc/passwd')).toBe(false);
      expect(isSafePackageName('/three')).toBe(false);
      expect(isSafePackageName('three/../../bad')).toBe(false);
      expect(isSafePackageName('')).toBe(false);
      expect(isSafePackageName('   ')).toBe(false);
      expect(isSafePackageName('bad\\backslash')).toBe(false);
    });
  });

  describe('formatBytes', () => {
    it('formats numbers into readable units', () => {
      expect(formatBytes(0)).toBe('0 B');
      expect(formatBytes(1024)).toBe('1.0 KB');
      expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.5 MB');
    });
  });

  describe('getPackageInfo', () => {
    it('reads installed package info for three', () => {
      const info = getPackageInfo(projectRoot, 'three');
      expect(info.installed).toBe(true);
      expect(info.name).toBe('three');
      expect(info.license).toBe('MIT');
      expect(info.npmUrl).toBe('https://www.npmjs.com/package/three');
      expect(typeof info.version).toBe('string');
    });

    it('reads installed scoped package info for @react-three/fiber', () => {
      const info = getPackageInfo(projectRoot, '@react-three/fiber');
      expect(info.installed).toBe(true);
      expect(info.name).toBe('@react-three/fiber');
      expect(info.license).toBe('MIT');
      expect(info.npmUrl).toBe('https://www.npmjs.com/package/@react-three/fiber');
    });

    it('returns installed=false for a non-existent package', () => {
      const info = getPackageInfo(projectRoot, 'non-existent-starbloom-pkg');
      expect(info.installed).toBe(false);
      expect(info.name).toBe('non-existent-starbloom-pkg');
    });

    it('throws on path traversal attempt', () => {
      expect(() => getPackageInfo(projectRoot, '../secret')).toThrow();
    });
  });
});
