import { describe, expect, it } from 'vitest';
import {
  buildVideoExportFilename,
  clampStageRect,
  computeHudTopCount,
  computeTechStackStats,
  createDefaultStageLayers,
  STAGE_SAFE_MARGIN_PCT,
} from '@/lib/videoStudioTypes';
import type { TechConfig } from '@/config/techIcons';

describe('videoStudioTypes helpers', () => {
  it('clamps stage rects strictly inside visible bounds so HUDs never drift off-screen', () => {
    const outTopLeft = clampStageRect({ x: -20, y: -15, width: 20, height: 15 });
    expect(outTopLeft.x).toBeGreaterThanOrEqual(STAGE_SAFE_MARGIN_PCT);
    expect(outTopLeft.y).toBeGreaterThanOrEqual(STAGE_SAFE_MARGIN_PCT);

    const outBottomRight = clampStageRect({ x: 95, y: 95, width: 25, height: 20 });
    expect(outBottomRight.x + outBottomRight.width).toBeLessThanOrEqual(100 - STAGE_SAFE_MARGIN_PCT + 0.01);
    expect(outBottomRight.y + outBottomRight.height).toBeLessThanOrEqual(100 - STAGE_SAFE_MARGIN_PCT + 0.01);
  });

  it('keeps every default Stage HUD strictly within safe screen bounds and hidden by default', () => {
    const layers = createDefaultStageLayers();
    expect(layers).toHaveLength(3);
    for (const layer of layers) {
      expect(layer.visible).toBe(false);
      expect(layer.x).toBeGreaterThanOrEqual(STAGE_SAFE_MARGIN_PCT);
      expect(layer.y).toBeGreaterThanOrEqual(STAGE_SAFE_MARGIN_PCT);
      expect(layer.x + layer.width).toBeLessThanOrEqual(100 - STAGE_SAFE_MARGIN_PCT + 0.01);
      expect(layer.y + layer.height).toBeLessThanOrEqual(100 - STAGE_SAFE_MARGIN_PCT + 0.01);
    }
  });

  it('maps HUD height dynamically to 1..15 visible ranked items using shared layout metrics', () => {
    expect(computeHudTopCount(62)).toBe(1);
    expect(computeHudTopCount(102)).toBe(3);
    expect(computeHudTopCount(142)).toBe(5);
    expect(computeHudTopCount(162)).toBe(6);
    expect(computeHudTopCount(242)).toBe(10);
    expect(computeHudTopCount(400)).toBe(15);
  });

  it('aggregates project scan into sorted Top Tech Stack percentages', () => {
    const scan: Record<string, TechConfig> = {
      root: { icon: null, color: '#fff', label: 'Root', kind: 'group' },
      'dep-react': { icon: 'react', color: '#61dafb', label: 'react', kind: 'dep' },
      'dep-react-dom': { icon: 'react', color: '#61dafb', label: 'react-dom', kind: 'dep' },
      'devDep-vitest': { icon: 'vitest', color: '#84cc16', label: 'vitest', kind: 'devDep' },
    };
    const stats = computeTechStackStats(scan);
    expect(stats[0]).toEqual({ name: 'React', count: 2, pct: 67, color: '#61dafb' });
    expect(stats[1]).toEqual({ name: 'Vitest', count: 1, pct: 33, color: '#84cc16' });
  });

  it('builds sanitized export filenames from the friendly project title with starbloom fallback', () => {
    expect(buildVideoExportFilename('Envisaged', 'timeline', '2026-12-24', 'mp4')).toBe(
      'envisaged-timeline-2026-12-24.mp4',
    );
    expect(buildVideoExportFilename('@acme/My App!', 'project', '2026-12-24', 'webm')).toBe(
      'acme-my-app-project-2026-12-24.webm',
    );
    expect(buildVideoExportFilename('Ação & Café', 'timeline', '2026-12-24', 'mp4')).toBe(
      'acao-cafe-timeline-2026-12-24.mp4',
    );
    expect(buildVideoExportFilename('   ', 'timeline', '2026-12-24', 'mp4')).toBe('starbloom-timeline-2026-12-24.mp4');
    expect(buildVideoExportFilename(undefined, 'project', '2026-12-24', 'mp4')).toBe(
      'starbloom-project-2026-12-24.mp4',
    );
  });
});
