import { describe, expect, it, vi } from 'vitest';
import { drawD3Canvas, findD3NodeAt, resolveD3HaloStyle } from '@/components/d3/D3CanvasRenderer';
import type { D3NodeDatum } from '@/components/d3/useD3ForceTree';
import type { NodeDiagnosticSources } from '@/lib/haloColors';

function createMock2dContext() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    rotate: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    drawImage: vi.fn(),
    roundRect: vi.fn(),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

const emptyDiagnostics: NodeDiagnosticSources = {
  auditReport: null,
  outdatedReport: null,
  complexityReport: null,
  removedIds: new Set(),
  modifiedIds: new Set(),
  treatHighComplexityAsError: true,
};

function makeNode(id: string, x: number, y: number, radius = 10, diffState: D3NodeDatum['diffState'] = 'normal') {
  return {
    id,
    x,
    y,
    radius,
    kind: 'dep' as const,
    depth: 1,
    childrenCount: 0,
    diffState,
    config: { label: id, kind: 'dep' as const, color: '#38bdf8', icon: 'react' },
  } as D3NodeDatum;
}

describe('D3CanvasRenderer', () => {
  it('hit-tests classic circles and deluxe rounded badges in reverse draw order', () => {
    const a = makeNode('a', 0, 0, 10);
    const b = makeNode('b', 4, 0, 10);
    const nodes = [a, b];

    // Overlapping point returns topmost (last) node
    expect(findD3NodeAt(nodes, 2, 0, 'classic')?.id).toBe('b');
    expect(findD3NodeAt(nodes, -12, 0, 'classic')?.id).toBe('a');
    expect(findD3NodeAt(nodes, 100, 100, 'classic')).toBeUndefined();

    // Deluxe badge hit box is 18 + hitPad(4) = 22
    expect(findD3NodeAt([a], 20, 20, 'deluxe')?.id).toBe('a');
    expect(findD3NodeAt([a], 25, 0, 'deluxe')).toBeUndefined();
  });

  it('resolves halo styles with selection, diff, and diagnostic priority', () => {
    const normal = makeNode('n', 0, 0);
    const added = makeNode('a', 0, 0, 10, 'added');
    const removed = makeNode('r', 0, 0, 10, 'removed');
    const modified = makeNode('m', 0, 0, 10, 'modified');

    expect(resolveD3HaloStyle(normal, false, false, '#38bdf8', emptyDiagnostics).haloColor).toBeNull();
    expect(resolveD3HaloStyle(normal, true, false, '#38bdf8', emptyDiagnostics)).toEqual({
      haloColor: '#38bdf8',
      haloOpacity: 0.85,
    });
    expect(resolveD3HaloStyle(added, false, false, '#38bdf8', emptyDiagnostics).haloColor).toBe('#10b981');
    expect(resolveD3HaloStyle(removed, false, false, '#38bdf8', emptyDiagnostics).haloColor).toBe('#ef4444');
    expect(resolveD3HaloStyle(modified, false, false, '#38bdf8', emptyDiagnostics).haloColor).toBe('#f59e0b');
  });

  it('draws batched links, architecture mesh, halos, and tracks sprout animations', () => {
    const ctx = createMock2dContext();
    const root = makeNode('root', 0, 0, 16);
    const react = makeNode('react', 60, 0, 10, 'added');
    const map = new Map<string, D3NodeDatum>([
      ['root', root],
      ['react', react],
    ]);
    const bornAtMap = new Map<string, number>();

    const first = drawD3Canvas(ctx, {
      width: 800,
      height: 600,
      dpr: 1,
      transform: { x: 400, y: 300, k: 1 },
      nodes: [root, react],
      links: [{ id: 'root->react', source: root, target: react }],
      architectureLinks: [{ source: 'root', target: 'react', kind: 'internal' }],
      getNodeById: (id) => map.get(id),
      nodeStyle: 'deluxe',
      accentColor: '#38bdf8',
      surfaceMode: 'dark',
      effectiveBackground: '#0a0e17',
      glowColor: '#38bdf8',
      connectionLineColor: '#ffffff',
      connectionLineWidth: 1.2,
      connectionLineIntensity: 0.35,
      showArchitectureMesh: true,
      architectureMeshIntensity: 0.25,
      selectedNodeId: 'root',
      hoveredNodeId: null,
      diagnosticSources: emptyDiagnostics,
      bornAtMap,
      now: 1000,
      reducedMotion: false,
    });

    expect(first.hasActiveAnimations).toBe(true);
    expect(ctx.quadraticCurveTo).toHaveBeenCalled();
    expect(ctx.roundRect).toHaveBeenCalled();
    expect(ctx.arc).toHaveBeenCalled();

    // After sprout duration elapses, no active animation remains
    const settled = drawD3Canvas(ctx, {
      width: 800,
      height: 600,
      dpr: 1,
      transform: { x: 400, y: 300, k: 1 },
      nodes: [root, react],
      links: [{ id: 'root->react', source: root, target: react }],
      architectureLinks: [],
      getNodeById: (id) => map.get(id),
      nodeStyle: 'classic',
      accentColor: '#38bdf8',
      surfaceMode: 'dark',
      effectiveBackground: '#0a0e17',
      glowColor: '#38bdf8',
      connectionLineColor: '#ffffff',
      connectionLineWidth: 1.2,
      connectionLineIntensity: 0.35,
      showArchitectureMesh: false,
      architectureMeshIntensity: 0.1,
      selectedNodeId: null,
      hoveredNodeId: null,
      diagnosticSources: emptyDiagnostics,
      bornAtMap,
      now: 1500,
      reducedMotion: false,
    });
    expect(settled.hasActiveAnimations).toBe(false);
  });
});
