import { describe, expect, it } from 'vitest';
import { isSvgFile, normalizeSvgLogoDataUrl } from '@/lib/svgLogo';

function decodeSvgDataUrl(dataUrl: string | null): string {
  expect(dataUrl).toBeTruthy();
  const prefix = 'data:image/svg+xml;charset=utf-8,';
  expect(dataUrl!.startsWith(prefix)).toBe(true);
  return decodeURIComponent(dataUrl!.slice(prefix.length));
}

describe('svgLogo', () => {
  it('detects SVG files by MIME type or extension', () => {
    expect(isSvgFile({ name: 'logo.svg', type: '' })).toBe(true);
    expect(isSvgFile({ name: 'LOGO.SVG', type: 'text/plain' })).toBe(true);
    expect(isSvgFile({ name: 'asset', type: 'image/svg+xml' })).toBe(true);
    expect(isSvgFile({ name: 'logo.png', type: 'image/png' })).toBe(false);
    expect(isSvgFile({ name: 'logo.webp', type: '' })).toBe(false);
  });

  it('adds width and height scaled to 1024px max side when SVG only defines viewBox', () => {
    const raw = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><circle cx="50" cy="50" r="40"/></svg>';
    const svg = decodeSvgDataUrl(normalizeSvgLogoDataUrl(raw));
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('viewBox="0 0 200 100"');
    expect(svg).toContain('width="1024"');
    expect(svg).toContain('height="512"');
  });

  it('adds missing xmlns namespace via HTML parser fallback', () => {
    const raw = '<svg viewBox="0 0 64 64"><rect width="64" height="64"/></svg>';
    const svg = decodeSvgDataUrl(normalizeSvgLogoDataUrl(raw));
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="1024"');
    expect(svg).toContain('height="1024"');
  });

  it('replaces percentage width/height with pixel dimensions derived from viewBox', () => {
    const raw =
      '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 200 100"><path d="M0 0h10v10z"/></svg>';
    const svg = decodeSvgDataUrl(normalizeSvgLogoDataUrl(raw));
    expect(svg).toContain('width="1024"');
    expect(svg).toContain('height="512"');
    expect(svg).not.toContain('width="100%"');
  });

  it('strips embedded script tags for safety', () => {
    const raw =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>alert(1)</script><circle cx="50" cy="50" r="10"/></svg>';
    const svg = decodeSvgDataUrl(normalizeSvgLogoDataUrl(raw));
    expect(svg.toLowerCase()).not.toContain('<script');
    expect(svg).toContain('<circle');
  });

  it('adds xmlns:xlink when xlink:href is used without namespace declaration', () => {
    const raw =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><path id="p" d="M0 0h10"/></defs><use xlink:href="#p"/></svg>';
    const svg = decodeSvgDataUrl(normalizeSvgLogoDataUrl(raw));
    expect(svg).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"');
  });

  it('returns null for empty or non-SVG content', () => {
    expect(normalizeSvgLogoDataUrl('')).toBeNull();
    expect(normalizeSvgLogoDataUrl('   ')).toBeNull();
    expect(normalizeSvgLogoDataUrl('<div>not an svg</div>')).toBeNull();
  });
});
