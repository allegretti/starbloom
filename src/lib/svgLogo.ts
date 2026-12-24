const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';
const TARGET_MAX_SIDE = 1024;
const DEFAULT_FALLBACK_SIZE = 512;

export function isSvgFile(file: { name?: string; type?: string }): boolean {
  const mime = (file.type ?? '').trim().toLowerCase();
  if (mime === 'image/svg+xml') return true;
  return /\.svg$/i.test((file.name ?? '').trim());
}

function parsePositivePx(raw: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith('%')) return null;
  const match = trimmed.match(/^([0-9]*\.?[0-9]+)(?:px)?$/i);
  if (!match || !match[1]) return null;
  const value = Number.parseFloat(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function parseViewBox(raw: string | null): { width: number; height: number } | null {
  if (!raw) return null;
  const parts = raw
    .trim()
    .split(/[\s,]+/)
    .map((part) => Number.parseFloat(part));
  if (parts.length !== 4 || !parts.every((n) => Number.isFinite(n))) return null;
  const width = parts[2]!;
  const height = parts[3]!;
  if (width <= 0 || height <= 0) return null;
  return { width, height };
}

function formatDimension(value: number): string {
  return `${Math.round(value)}`;
}

/**
 * Parses and normalizes an uploaded SVG string into a self-contained data URL
 * with explicit `xmlns`, `viewBox`, and pixel `width`/`height` scaled so the
 * longer side is 1024px (ensuring crisp 4K canvas export and non-zero
 * intrinsic dimensions in `<img>`).
 */
export function normalizeSvgLogoDataUrl(svgText: string): string | null {
  if (typeof svgText !== 'string') return null;
  const cleaned = svgText
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trim();
  if (!cleaned) return null;

  const parser = new DOMParser();
  let svgEl: Element | null = null;

  const xmlDoc = parser.parseFromString(cleaned, 'image/svg+xml');
  const hasParserError = Boolean(xmlDoc.querySelector('parsererror'));
  if (!hasParserError && xmlDoc.documentElement && xmlDoc.documentElement.localName.toLowerCase() === 'svg') {
    svgEl = xmlDoc.documentElement;
  } else {
    const htmlDoc = parser.parseFromString(cleaned, 'text/html');
    svgEl = htmlDoc.querySelector('svg');
  }

  if (!svgEl) return null;

  // Strip executable script tags for safety before serializing to data URL.
  svgEl.querySelectorAll('script').forEach((el) => el.remove());

  if (!svgEl.getAttribute('xmlns')) {
    svgEl.setAttribute('xmlns', SVG_NS);
  }

  const rawViewBox = svgEl.getAttribute('viewBox') ?? svgEl.getAttribute('viewbox');
  const viewBox = parseViewBox(rawViewBox);
  const attrW = parsePositivePx(svgEl.getAttribute('width'));
  const attrH = parsePositivePx(svgEl.getAttribute('height'));

  let intrinsicW: number;
  let intrinsicH: number;
  if (viewBox) {
    intrinsicW = viewBox.width;
    intrinsicH = viewBox.height;
  } else if (attrW && attrH) {
    intrinsicW = attrW;
    intrinsicH = attrH;
    svgEl.setAttribute('viewBox', `0 0 ${intrinsicW} ${intrinsicH}`);
  } else {
    intrinsicW = DEFAULT_FALLBACK_SIZE;
    intrinsicH = DEFAULT_FALLBACK_SIZE;
    svgEl.setAttribute('viewBox', `0 0 ${DEFAULT_FALLBACK_SIZE} ${DEFAULT_FALLBACK_SIZE}`);
  }

  const maxSide = Math.max(intrinsicW, intrinsicH);
  const scale = TARGET_MAX_SIDE / maxSide;
  svgEl.setAttribute('width', formatDimension(intrinsicW * scale));
  svgEl.setAttribute('height', formatDimension(intrinsicH * scale));

  // Ensure xlink namespace is declared if any element references xlink:href.
  const hasXlinkHref =
    svgEl.hasAttribute('xlink:href') ||
    Array.from(svgEl.querySelectorAll('*')).some((el) => el.hasAttribute('xlink:href'));
  if (hasXlinkHref && !svgEl.getAttribute('xmlns:xlink')) {
    svgEl.setAttribute('xmlns:xlink', XLINK_NS);
  }

  const serialized = new XMLSerializer().serializeToString(svgEl);
  if (!serialized) return null;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
}
