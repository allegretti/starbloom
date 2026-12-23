import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const README_CANDIDATES = ['readme.md', 'readme.markdown', 'readme.mdx', 'readme.txt', 'readme'];
const MAX_README_BYTES = 16 * 1024;
const MAX_TITLE_LENGTH = 80;

function decodeHtmlEntities(input) {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function cleanHeadingText(raw) {
  const cleaned = decodeHtmlEntities(
    raw
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/(\*\*|__)(.*?)\1/g, '$2')
      .replace(/(\*|_)(.*?)\1/g, '$2')
      .replace(/\s+#+\s*$/, ''),
  )
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;
  return cleaned.length > MAX_TITLE_LENGTH ? cleaned.slice(0, MAX_TITLE_LENGTH).trim() : cleaned;
}

/**
 * Extracts the first non-empty H1 title from README markdown/HTML content,
 * skipping fenced code blocks and image-only headings.
 */
export function extractReadmeTitle(markdown) {
  if (typeof markdown !== 'string' || !markdown) return null;

  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  let fenceChar = '';

  for (const line of lines) {
    const trimmed = line.trim();
    const fenceMatch = /^(`{3,}|~{3,})/.exec(trimmed);
    if (fenceMatch && fenceMatch[1]) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      continue;
    }
    if (inFence) continue;

    const atxMatch = /^#\s+(.+)$/.exec(trimmed);
    if (atxMatch && atxMatch[1]) {
      const title = cleanHeadingText(atxMatch[1]);
      if (title) return title;
      continue;
    }

    const htmlMatch = /<h1\b[^>]*>(.*?)<\/h1>/i.exec(trimmed);
    if (htmlMatch && htmlMatch[1]) {
      const title = cleanHeadingText(htmlMatch[1]);
      if (title) return title;
    }
  }

  return null;
}

/**
 * Resolves a human-readable display title for a project directory:
 * 1. First H1 heading from root README.md (case-insensitive)
 * 2. `name` field from root package.json
 * 3. Folder basename (or 'StarBloom' as last resort)
 */
export function resolveProjectTitle(projectPath) {
  const absPath = resolve(projectPath || '.');

  try {
    const entries = readdirSync(absPath);
    const readmeEntry = README_CANDIDATES.map((candidate) =>
      entries.find((entry) => entry.toLowerCase() === candidate),
    ).find(Boolean);

    if (readmeEntry) {
      const raw = readFileSync(join(absPath, readmeEntry), 'utf8').slice(0, MAX_README_BYTES);
      const fromReadme = extractReadmeTitle(raw);
      if (fromReadme) return fromReadme;
    }
  } catch {
    // Ignore unreadable directory/README errors and fall through to package.json
  }

  try {
    const pkgPath = join(absPath, 'package.json');
    if (existsSync(pkgPath)) {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
      if (typeof pkg?.name === 'string' && pkg.name.trim()) {
        return pkg.name.trim().slice(0, MAX_TITLE_LENGTH);
      }
    }
  } catch {
    // Ignore malformed package.json and fall through to folder name
  }

  const folder = basename(absPath).trim();
  return folder || 'StarBloom';
}
