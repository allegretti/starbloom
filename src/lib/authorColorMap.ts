/**
 * authorColorMap.ts
 *
 * Deterministic color generation and identity helpers for git authors,
 * powering Gource-style 3D particle animations and visual replay.
 */

import { hslToHex } from './colorHarmony';

export { hslToHex };

/**
 * Generates a stable 32-bit integer hash from a string.
 */
export function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  return hash;
}

/**
 * Returns a vivid, distinct hex color for a given author name or email.
 * Always produces the exact same color for the same input.
 */
export function getAuthorColor(author: string | null | undefined): string {
  if (!author || !author.trim()) {
    return '#94a3b8'; // Neutral slate fallback
  }

  const normalized = author.trim().toLowerCase();
  const hash = hashString(normalized);

  // Distribute hue evenly across the 360-degree color wheel
  const hue = Math.abs(hash) % 360;
  // High saturation and balanced lightness for punchy neon visibility against dark space
  const saturation = 85;
  const lightness = 62;

  return hslToHex(hue, saturation, lightness);
}

/**
 * Extracts 1-2 uppercase letters representing the author's initials.
 */
export function getAuthorInitials(author: string | null | undefined): string {
  if (!author || !author.trim()) return '?';

  // Clean author name from email or angle brackets
  const cleaned = author.replace(/<[^>]+>/g, '').trim();
  const parts = cleaned.split(/[\s._-]+/).filter(Boolean);

  if (parts.length === 0) return '?';
  if (parts.length === 1) {
    const first = parts[0]!;
    return first.slice(0, 2).toUpperCase();
  }

  const first = parts[0]!;
  const second = parts[1]!;
  return `${first[0] || ''}${second[0] || ''}`.toUpperCase();
}

/**
 * Returns a GitHub avatar URL heuristic if the author email or username indicates GitHub.
 */
export function getAuthorAvatarUrl(authorEmail?: string, authorName?: string): string | null {
  if (authorEmail) {
    const emailMatch = authorEmail.match(/^(\d+\+)?([a-zA-Z0-9-]+)@users\.noreply\.github\.com$/i);
    if (emailMatch && emailMatch[2]) {
      return `https://avatars.githubusercontent.com/${emailMatch[2]}?size=64`;
    }
  }

  if (authorName) {
    // If name is a clean handle without spaces, allow avatar lookup
    const trimmed = authorName.trim();
    if (/^[a-zA-Z0-9-]+$/.test(trimmed) && trimmed.length <= 39) {
      return `https://avatars.githubusercontent.com/${trimmed}?size=64`;
    }
  }

  return null;
}
