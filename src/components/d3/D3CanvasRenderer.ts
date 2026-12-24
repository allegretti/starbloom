import type { D3LinkDatum, D3NodeDatum, D3NodeStyle } from './useD3ForceTree';
import type { ArchitectureLink } from '@/lib/architectureMesh';
import type { SurfaceMode } from '@/lib/themeSurface';
import { HALO_COLORS, getNodeDiagnosticLevel, type NodeDiagnosticSources } from '@/lib/haloColors';
import { TECH_CATALOG } from '@/config/techCatalog';

const SPROUT_DURATION_MS = 220;
const DELUXE_HALF_SIZE = 18;
const DELUXE_RADIUS = 10;
const DELUXE_ICON_SIZE = 22;

export interface D3HaloStyle {
  haloColor: string | null;
  haloOpacity: number;
}

export interface D3CanvasDrawOptions {
  width: number;
  height: number;
  dpr: number;
  transform: { x: number; y: number; k: number };
  nodes: D3NodeDatum[];
  links: D3LinkDatum[];
  architectureLinks: ArchitectureLink[];
  getNodeById: (id: string) => D3NodeDatum | undefined;
  nodeStyle: D3NodeStyle;
  accentColor: string;
  surfaceMode: SurfaceMode;
  effectiveBackground: string;
  glowColor: string;
  connectionLineColor: string;
  connectionLineWidth: number;
  connectionLineIntensity: number;
  showArchitectureMesh: boolean;
  architectureMeshIntensity: number;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  diagnosticSources: NodeDiagnosticSources;
  bornAtMap: Map<string, number>;
  now: number;
  reducedMotion: boolean;
  onImageLoaded?: () => void;
}

export interface D3CanvasDrawResult {
  hasActiveAnimations: boolean;
}

const iconImageCache = new Map<string, HTMLImageElement | 'loading' | 'error'>();

function getOrLoadIconImage(svgPath: string, onImageLoaded?: () => void): HTMLImageElement | null {
  const cached = iconImageCache.get(svgPath);
  if (cached === 'loading' || cached === 'error') return null;
  if (cached) return cached;
  if (typeof Image === 'undefined') return null;

  iconImageCache.set(svgPath, 'loading');
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    iconImageCache.set(svgPath, img);
    onImageLoaded?.();
  };
  img.onerror = () => {
    iconImageCache.set(svgPath, 'error');
  };
  img.src = svgPath;
  return null;
}

function easeOutCubic(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

export function resolveD3HaloStyle(
  node: D3NodeDatum,
  isSelected: boolean,
  isHovered: boolean,
  accentColor: string,
  diagnosticSources: NodeDiagnosticSources,
): D3HaloStyle {
  const diag = getNodeDiagnosticLevel(node.id, diagnosticSources);

  if (isSelected || isHovered) {
    const color =
      diag === 'error'
        ? HALO_COLORS.selectedError
        : diag === 'warning'
          ? HALO_COLORS.selectedWarning
          : accentColor || '#38bdf8';
    const opacity = isSelected ? 0.85 : diag !== 'none' ? 0.85 : 0.42;
    return { haloColor: color, haloOpacity: opacity };
  }
  if (node.diffState === 'added') return { haloColor: '#10b981', haloOpacity: 0.85 };
  if (node.diffState === 'removed') return { haloColor: '#ef4444', haloOpacity: 0.85 };
  if (node.diffState === 'modified') return { haloColor: '#f59e0b', haloOpacity: 0.85 };
  if (diag === 'error') return { haloColor: '#f43f5e', haloOpacity: 0.85 };
  if (diag === 'warning') return { haloColor: '#f59e0b', haloOpacity: 0.72 };
  return { haloColor: null, haloOpacity: 0 };
}

/**
 * Topmost-first hit-test in world coordinates for Canvas 2D hover, click, and drag.
 */
export function findD3NodeAt(
  nodes: D3NodeDatum[],
  worldX: number,
  worldY: number,
  nodeStyle: D3NodeStyle,
  hitPad = 4,
): D3NodeDatum | undefined {
  for (let i = nodes.length - 1; i >= 0; i -= 1) {
    const node = nodes[i];
    if (!node || node.x === undefined || node.y === undefined) continue;
    const dx = worldX - node.x;
    const dy = worldY - node.y;
    if (nodeStyle === 'deluxe') {
      const half = DELUXE_HALF_SIZE + hitPad;
      if (Math.abs(dx) <= half && Math.abs(dy) <= half) return node;
    } else {
      const r = node.radius + hitPad;
      if (dx * dx + dy * dy <= r * r) return node;
    }
  }
  return undefined;
}

function traceRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, rad);
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawVectorFallbackIcon(
  ctx: CanvasRenderingContext2D,
  iconKey: string,
  color: string,
  x: number,
  y: number,
  size: number,
) {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const s = size / 24;

  ctx.save();
  if (iconKey === 'react') {
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#61dafb';
    ctx.lineWidth = 1.5 * s;
    for (let i = 0; i < 3; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.ellipse(0, 0, 10 * s, 3.8 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#61dafb';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (iconKey === 'package.json') {
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.lineTo(3, 7);
    ctx.lineTo(3, 17);
    ctx.lineTo(12, 22);
    ctx.lineTo(21, 17);
    ctx.lineTo(21, 7);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, 22);
    ctx.lineTo(12, 12);
    ctx.lineTo(21, 7);
    ctx.moveTo(12, 12);
    ctx.lineTo(3, 7);
    ctx.stroke();
  } else if (iconKey === 'deps' || iconKey === 'devdeps') {
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha *= 0.35;
    ctx.fillRect(3, 4, 18, 6);
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.35) * 0.5;
    ctx.fillRect(3, 13, 18, 6);
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.5);
    ctx.strokeRect(3, 4, 18, 6);
    ctx.strokeRect(3, 13, 18, 6);
  } else if (iconKey === 'npm-scripts' || iconKey === 'scripts') {
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeRect(2, 7, 17, 13);
    ctx.beginPath();
    ctx.moveTo(6, 14);
    ctx.lineTo(9, 16.2);
    ctx.lineTo(6, 18.4);
    ctx.stroke();
  } else if (iconKey === 'folder') {
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(3, 7);
    ctx.lineTo(9, 7);
    ctx.lineTo(11, 9.5);
    ctx.lineTo(21, 9.5);
    ctx.lineTo(21, 19);
    ctx.lineTo(3, 19);
    ctx.closePath();
    ctx.globalAlpha *= 0.25;
    ctx.fill();
    ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.25);
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, size * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  color: string,
) {
  const angle = Math.atan2(tipY - fromY, tipX - fromX);
  const len = 7;
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(tipX, tipY);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-len, -len * 0.5);
  ctx.lineTo(-len, len * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function resolveMeshColor(
  selectedNodeId: string | null,
  isOutbound: boolean,
  isInbound: boolean,
  kind: ArchitectureLink['kind'],
): string {
  if (selectedNodeId) {
    if (isOutbound) return '#38bdf8';
    if (isInbound) return '#fbbf24';
  }
  return kind === 'internal' ? '#c084fc' : '#2dd4bf';
}

/**
 * Renders the full 2D D3 tree (links, architecture mesh, halos, classic/deluxe nodes)
 * onto an HTML5 Canvas 2D context at 60fps with zero per-node DOM elements.
 */
export function drawD3Canvas(ctx: CanvasRenderingContext2D, opts: D3CanvasDrawOptions): D3CanvasDrawResult {
  const {
    width,
    height,
    dpr,
    transform,
    nodes,
    links,
    architectureLinks,
    getNodeById,
    nodeStyle,
    accentColor,
    surfaceMode,
    effectiveBackground,
    glowColor,
    connectionLineColor,
    connectionLineWidth,
    connectionLineIntensity,
    showArchitectureMesh,
    architectureMeshIntensity,
    selectedNodeId,
    hoveredNodeId,
    diagnosticSources,
    bornAtMap,
    now,
    reducedMotion,
    onImageLoaded,
  } = opts;

  let hasActiveAnimations = false;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Subtle theme backdrop
  if (effectiveBackground) {
    ctx.fillStyle = effectiveBackground;
    ctx.fillRect(0, 0, width, height);
  }
  if (surfaceMode !== 'light' && typeof ctx.createRadialGradient === 'function') {
    const grad = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) / 2);
    grad.addColorStop(0, glowColor || 'rgba(56, 189, 248, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  ctx.translate(transform.x, transform.y);
  ctx.scale(transform.k, transform.k);

  // Pass 1: Parent-child links (normal links batched into one stroke call)
  const baseWidth = connectionLineWidth > 0.1 ? connectionLineWidth : 1.2;
  const specialLinks: Array<{
    sx: number;
    sy: number;
    tx: number;
    ty: number;
    stroke: string;
    width: number;
    alpha: number;
    dashed: boolean;
  }> = [];

  ctx.beginPath();
  let normalCount = 0;
  for (let i = 0; i < links.length; i += 1) {
    const link = links[i];
    if (!link) continue;
    const src = typeof link.source === 'object' ? link.source : getNodeById(link.source);
    const tgt = typeof link.target === 'object' ? link.target : getNodeById(link.target);
    if (!src || !tgt || src.x === undefined || src.y === undefined || tgt.x === undefined || tgt.y === undefined) {
      continue;
    }
    const isGhost = src.diffState === 'removed' || tgt.diffState === 'removed';
    const isAdded = src.diffState === 'added' || tgt.diffState === 'added';
    const isParentLink = selectedNodeId !== null && tgt.id === selectedNodeId;
    if (isGhost || isAdded || isParentLink) {
      specialLinks.push({
        sx: src.x,
        sy: src.y,
        tx: tgt.x,
        ty: tgt.y,
        stroke: isAdded ? '#10b981' : isGhost ? '#ef4444' : connectionLineColor || '#ffffff',
        width: isParentLink ? baseWidth * 2 : baseWidth,
        alpha: isGhost ? 0.35 : connectionLineIntensity,
        dashed: isGhost,
      });
    } else {
      ctx.moveTo(src.x, src.y);
      ctx.lineTo(tgt.x, tgt.y);
      normalCount += 1;
    }
  }
  if (normalCount > 0) {
    ctx.strokeStyle = connectionLineColor || '#ffffff';
    ctx.lineWidth = baseWidth;
    ctx.globalAlpha = connectionLineIntensity;
    ctx.setLineDash([]);
    ctx.stroke();
  }
  for (let i = 0; i < specialLinks.length; i += 1) {
    const s = specialLinks[i]!;
    ctx.beginPath();
    ctx.moveTo(s.sx, s.sy);
    ctx.lineTo(s.tx, s.ty);
    ctx.strokeStyle = s.stroke;
    ctx.lineWidth = s.width;
    ctx.globalAlpha = s.alpha;
    ctx.setLineDash(s.dashed ? [4, 3] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Pass 2: Architecture mesh curved arcs
  if (showArchitectureMesh && architectureLinks.length > 0) {
    for (let i = 0; i < architectureLinks.length; i += 1) {
      const link = architectureLinks[i];
      if (!link) continue;
      const src = getNodeById(link.source);
      const tgt = getNodeById(link.target);
      if (!src || !tgt || src.x === undefined || src.y === undefined || tgt.x === undefined || tgt.y === undefined) {
        continue;
      }
      const dx = tgt.x - src.x;
      const dy = tgt.y - src.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;

      const isOutbound = selectedNodeId !== null && link.source === selectedNodeId;
      const isInbound = selectedNodeId !== null && link.target === selectedNodeId;
      const isHighlighted = isOutbound || isInbound;
      const strokeColor = resolveMeshColor(selectedNodeId, isOutbound, isInbound, link.kind);
      const opacity = selectedNodeId
        ? isHighlighted
          ? 0.95
          : Math.max(0.04, architectureMeshIntensity * 0.15)
        : Math.max(0.15, architectureMeshIntensity * 0.85);
      const strokeWidth = isHighlighted ? 2.2 : 1.2;

      const nx = -dy / dist;
      const ny = dx / dist;
      const arcHeight = Math.min(100, Math.max(25, dist * 0.22));
      const cx = (src.x + tgt.x) / 2 + nx * arcHeight;
      const cy = (src.y + tgt.y) / 2 + ny * arcHeight;

      ctx.beginPath();
      ctx.moveTo(src.x, src.y);
      ctx.quadraticCurveTo(cx, cy, tgt.x, tgt.y);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.globalAlpha = opacity;
      ctx.setLineDash(isHighlighted ? [] : [4, 3]);
      ctx.stroke();

      if (isHighlighted) {
        ctx.setLineDash([]);
        drawArrowHead(ctx, tgt.x, tgt.y, cx, cy, isOutbound ? '#38bdf8' : '#fbbf24');
      }
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Pass 3: Nodes + filterless double-ring halos
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!node || node.x === undefined || node.y === undefined) continue;

    let sproutScale = 1;
    let sproutAlpha = 1;
    if (!reducedMotion) {
      let bornAt = bornAtMap.get(node.id);
      if (bornAt === undefined) {
        bornAt = now;
        bornAtMap.set(node.id, bornAt);
      }
      const elapsed = now - bornAt;
      if (elapsed < SPROUT_DURATION_MS) {
        const progress = Math.max(0, Math.min(1, elapsed / SPROUT_DURATION_MS));
        const eased = easeOutCubic(progress);
        sproutScale = 0.25 + 0.75 * eased;
        sproutAlpha = eased;
        hasActiveAnimations = true;
      }
    }

    const isSelected = selectedNodeId === node.id;
    const isHovered = hoveredNodeId === node.id;
    const isDiffRemoved = node.diffState === 'removed';
    const { haloColor, haloOpacity } = resolveD3HaloStyle(node, isSelected, isHovered, accentColor, diagnosticSources);

    ctx.save();
    ctx.translate(node.x, node.y);
    if (sproutScale !== 1) ctx.scale(sproutScale, sproutScale);

    if (haloColor) {
      const haloR = node.radius + (nodeStyle === 'deluxe' ? 8 : 5);
      // Outer soft ring (replaces expensive SVG feGaussianBlur)
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.strokeStyle = haloColor;
      ctx.lineWidth = 5;
      ctx.globalAlpha = haloOpacity * 0.25 * sproutAlpha;
      ctx.setLineDash([]);
      ctx.stroke();

      // Crisp inner ring
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.strokeStyle = haloColor;
      ctx.lineWidth = 1.8;
      ctx.globalAlpha = haloOpacity * sproutAlpha;
      ctx.setLineDash(isDiffRemoved ? [3, 3] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (nodeStyle === 'classic') {
      ctx.beginPath();
      ctx.arc(0, 0, node.radius, 0, Math.PI * 2);
      ctx.fillStyle = node.config.color || '#38bdf8';
      ctx.globalAlpha = sproutAlpha;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.4 * sproutAlpha;
      ctx.stroke();
    } else {
      const half = DELUXE_HALF_SIZE;
      traceRoundedRect(ctx, -half, -half, half * 2, half * 2, DELUXE_RADIUS);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.globalAlpha = sproutAlpha;
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#38bdf8' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = isSelected ? 2 : 1;
      ctx.stroke();

      // Colored accent bar along bottom edge
      ctx.beginPath();
      ctx.moveTo(-half + 10, half);
      ctx.lineTo(half - 10, half);
      ctx.strokeStyle = node.config.color || '#38bdf8';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.7 * sproutAlpha;
      ctx.stroke();
      ctx.globalAlpha = sproutAlpha;

      const iconKey = (node.effectiveIcon || node.config.icon || '').toLowerCase();
      const techDef = TECH_CATALOG[iconKey];
      const img = techDef?.svgPath ? getOrLoadIconImage(techDef.svgPath, onImageLoaded) : null;
      const iconPos = -DELUXE_ICON_SIZE / 2;
      if (img) {
        ctx.drawImage(img, iconPos, iconPos, DELUXE_ICON_SIZE, DELUXE_ICON_SIZE);
      } else {
        drawVectorFallbackIcon(ctx, iconKey, node.config.color || '#38bdf8', iconPos, iconPos, DELUXE_ICON_SIZE);
      }
    }

    ctx.restore();
  }

  ctx.restore();
  return { hasActiveAnimations };
}
