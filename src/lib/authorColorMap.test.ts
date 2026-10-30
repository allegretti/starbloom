import { describe, expect, it } from 'vitest';
import { hashString, hslToHex, getAuthorColor, getAuthorInitials, getAuthorAvatarUrl } from './authorColorMap';

describe('authorColorMap', () => {
  describe('hashString', () => {
    it('generates consistent integers for the same string', () => {
      expect(hashString('Daniel Allegretti')).toBe(hashString('Daniel Allegretti'));
      expect(hashString('alice')).not.toBe(hashString('bob'));
    });
  });

  describe('hslToHex', () => {
    it('converts common HSL values to exact hex codes', () => {
      expect(hslToHex(0, 100, 50)).toBe('#ff0000');
      expect(hslToHex(120, 100, 50)).toBe('#00ff00');
      expect(hslToHex(240, 100, 50)).toBe('#0000ff');
      expect(hslToHex(0, 0, 0)).toBe('#000000');
      expect(hslToHex(0, 0, 100)).toBe('#ffffff');
    });

    it('handles negative or overflowing hues cleanly', () => {
      expect(hslToHex(360, 100, 50)).toBe('#ff0000');
      expect(hslToHex(-120, 100, 50)).toBe(hslToHex(240, 100, 50));
    });
  });

  describe('getAuthorColor', () => {
    it('returns consistent hex color for author name', () => {
      const color1 = getAuthorColor('Daniel Allegretti');
      const color2 = getAuthorColor('Daniel Allegretti');
      expect(color1).toBe(color2);
      expect(color1).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('returns different colors for different authors', () => {
      const colorA = getAuthorColor('alice@example.com');
      const colorB = getAuthorColor('bob@example.com');
      expect(colorA).not.toBe(colorB);
    });

    it('returns fallback color for empty or whitespace author', () => {
      expect(getAuthorColor('')).toBe('#94a3b8');
      expect(getAuthorColor(null)).toBe('#94a3b8');
      expect(getAuthorColor('   ')).toBe('#94a3b8');
    });
  });

  describe('getAuthorInitials', () => {
    it('extracts two initials from full name', () => {
      expect(getAuthorInitials('Daniel Allegretti')).toBe('DA');
      expect(getAuthorInitials('Linus Torvalds')).toBe('LT');
      expect(getAuthorInitials('John Doe <john@doe.com>')).toBe('JD');
    });

    it('extracts up to two letters for single word names', () => {
      expect(getAuthorInitials('Daniel')).toBe('DA');
      expect(getAuthorInitials('x')).toBe('X');
    });

    it('returns fallback for empty inputs', () => {
      expect(getAuthorInitials('')).toBe('?');
      expect(getAuthorInitials(null)).toBe('?');
      expect(getAuthorInitials('   ')).toBe('?');
    });
  });

  describe('getAuthorAvatarUrl', () => {
    it('detects GitHub noreply email and extracts username', () => {
      const url = getAuthorAvatarUrl('123456+allegretti@users.noreply.github.com');
      expect(url).toBe('https://avatars.githubusercontent.com/allegretti?size=64');
    });

    it('detects simple handle if valid username', () => {
      const url = getAuthorAvatarUrl(undefined, 'allegretti');
      expect(url).toBe('https://avatars.githubusercontent.com/allegretti?size=64');
    });

    it('returns null for generic names with spaces or unknown emails', () => {
      expect(getAuthorAvatarUrl('dev@corp.internal', 'John Doe')).toBeNull();
    });
  });
});
