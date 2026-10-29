import React, { useEffect, useRef, useState, useCallback } from 'react';
import type {
  MinimapNodeData,
  MinimapNodesDetail,
  CameraUpdateDetail,
  CameraPanDetail,
  MinimapToggleDetail,
} from './types';
import { useTranslation } from '@/i18n/I18nContext';
import { emit, useGroveEvent } from '@/lib/groveEvents';

const CANVAS_WIDTH = 260;
const CANVAS_HEIGHT = 240;
const RADAR_RADIUS = 105;
const CENTER_X = CANVAS_WIDTH / 2;
const CENTER_Y = CANVAS_HEIGHT / 2;

function getNodeColor(kind: string): string {
  switch (kind) {
    case 'root':
      return '#fbbf24';
    case 'dep':
      return '#34d399';
    case 'devDep':
      return '#a78bfa';
    case 'config':
    case 'file':
      return '#38bdf8';
    case 'group':
    case 'folder':
      return '#f472b6';
    default:
      return '#94a3b8';
  }
}

function LegendDot({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className='inline-flex items-center gap-[3px] text-[0.58rem] text-slate-300'>
      <span
        className='inline-block h-[5px] w-[5px] rounded-full'
        style={{ backgroundColor: color, boxShadow: `0 0 3px ${color}` }}
      />
      {children}
    </span>
  );
}

export function Minimap({ initialOpen = false }: { initialOpen?: boolean } = {}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [zoom, setZoom] = useState(1.0);
  const [hoveredNode, setHoveredNode] = useState<MinimapNodeData | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [nodeCount, setNodeCount] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodesRef = useRef<MinimapNodeData[]>([]);
  const cameraRef = useRef<CameraUpdateDetail>({
    camX: 0,
    camY: 15,
    camZ: 30,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 45,
    aspect: 1.6,
  });
  const selectedIdRef = useRef<string | null>(null);
  const isDraggingRef = useRef(false);
  const sweepAngleRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);

  // Synchronize state and custom events
  useGroveEvent<MinimapNodesDetail>('grove:minimapnodes', (detail) => {
    if (detail?.nodes) {
      nodesRef.current = detail.nodes;
      setNodeCount(detail.nodes.length);
    }
  });

  useGroveEvent<CameraUpdateDetail>('grove:cameraupdate', (detail) => {
    if (detail) {
      cameraRef.current = detail;
    }
  });

  useGroveEvent<{ nodeId: string | null }>('grove:selectnode', (detail) => {
    if (detail) {
      selectedIdRef.current = detail.nodeId;
    }
  });

  useGroveEvent<MinimapToggleDetail>('grove:minimaptoggle', (detail) => {
    if (detail?.open !== undefined) {
      setIsOpen(detail.open);
      if (detail.open) setIsCollapsed(false);
    } else {
      // Toggle collapsed state if open, or open if closed
      setIsOpen((prev) => {
        if (!prev) {
          setIsCollapsed(false);
          return true;
        }
        setIsCollapsed((c) => !c);
        return true;
      });
    }
  });

  // Compute world bounds and coordinate transformation factors
  const getTransform = useCallback(() => {
    const nodes = nodesRef.current;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n) continue;
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.z < minZ) minZ = n.z;
      if (n.z > maxZ) maxZ = n.z;
    }

    if (minX === Infinity) {
      minX = -15;
      maxX = 15;
      minZ = -15;
      maxZ = 15;
    }

    const centerX = (minX + maxX) / 2;
    const centerZ = (minZ + maxZ) / 2;
    const span = Math.max(maxX - minX, maxZ - minZ, 25) * 1.35;
    const k = (RADAR_RADIUS / (span / 2)) * zoom;

    return { centerX, centerZ, span, k };
  }, [zoom]);

  // Convert canvas coordinates to world coordinates
  const canvasToWorld = useCallback(
    (u: number, v: number) => {
      const { centerX, centerZ, k } = getTransform();
      const wx = centerX + (u - CENTER_X) / k;
      const wz = centerZ + (v - CENTER_Y) / k;
      return { x: wx, z: wz };
    },
    [getTransform],
  );

  // Render loop
  useEffect(() => {
    if (!isOpen || isCollapsed) return;

    let isRunning = true;

    const render = () => {
      if (!isRunning) return;

      const canvas = canvasRef.current;
      if (!canvas) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      if (canvas.width !== CANVAS_WIDTH * dpr || canvas.height !== CANVAS_HEIGHT * dpr) {
        canvas.width = CANVAS_WIDTH * dpr;
        canvas.height = CANVAS_HEIGHT * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const { centerX, centerZ, span, k } = getTransform();
      const nodes = nodesRef.current;
      const cam = cameraRef.current;

      // 1. Clip to circular radar
      ctx.save();
      ctx.beginPath();
      ctx.arc(CENTER_X, CENTER_Y, RADAR_RADIUS, 0, Math.PI * 2);
      ctx.clip();

      // Background radial gradient
      const bgGrad = ctx.createRadialGradient(CENTER_X, CENTER_Y, 10, CENTER_X, CENTER_Y, RADAR_RADIUS);
      bgGrad.addColorStop(0, '#0a1224');
      bgGrad.addColorStop(1, '#030712');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      // 2. Concentric range rings
      const rings = [0.33, 0.66, 1.0];
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      for (let i = 0; i < rings.length; i++) {
        const rFrac = rings[i]!;
        const r = RADAR_RADIUS * rFrac;
        ctx.beginPath();
        ctx.arc(CENTER_X, CENTER_Y, r, 0, Math.PI * 2);
        ctx.stroke();

        // Distance text tag on range ring
        const distM = Math.round(((span / 2) * rFrac) / zoom);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
        ctx.font = '8px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${distM}m`, CENTER_X, CENTER_Y - r + 8);
      }

      // 3. Crosshairs
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.moveTo(CENTER_X - RADAR_RADIUS, CENTER_Y);
      ctx.lineTo(CENTER_X + RADAR_RADIUS, CENTER_Y);
      ctx.moveTo(CENTER_X, CENTER_Y - RADAR_RADIUS);
      ctx.lineTo(CENTER_X, CENTER_Y + RADAR_RADIUS);
      ctx.stroke();

      // 4. Rotating holographic radar sweep beam
      sweepAngleRef.current = (sweepAngleRef.current + 0.02) % (Math.PI * 2);
      const sweepAngle = sweepAngleRef.current;
      const sweepGrad = ctx.createRadialGradient(CENTER_X, CENTER_Y, 0, CENTER_X, CENTER_Y, RADAR_RADIUS);
      sweepGrad.addColorStop(0, 'rgba(56, 189, 248, 0.25)');
      sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(CENTER_X, CENTER_Y);
      ctx.arc(CENTER_X, CENTER_Y, RADAR_RADIUS, sweepAngle - 0.45, sweepAngle, false);
      ctx.closePath();
      ctx.fillStyle = sweepGrad;
      ctx.fill();

      // Leading beam ray
      ctx.beginPath();
      ctx.moveTo(CENTER_X, CENTER_Y);
      ctx.lineTo(CENTER_X + Math.cos(sweepAngle) * RADAR_RADIUS, CENTER_Y + Math.sin(sweepAngle) * RADAR_RADIUS);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // 5. Camera Frustum cone and Orbit Target vector
      const uCam = CENTER_X + (cam.camX - centerX) * k;
      const vCam = CENTER_Y + (cam.camZ - centerZ) * k;
      const uTgt = CENTER_X + (cam.targetX - centerX) * k;
      const vTgt = CENTER_Y + (cam.targetZ - centerZ) * k;

      const fovVRad = (cam.fov * Math.PI) / 180;
      const fovHRad = 2 * Math.atan(Math.tan(fovVRad / 2) * cam.aspect);
      const halfFov = fovHRad / 2;

      const fwdX = cam.targetX - cam.camX;
      const fwdZ = cam.targetZ - cam.camZ;
      const targetDist = Math.sqrt(fwdX * fwdX + fwdZ * fwdZ);
      const fwdAngle = Math.atan2(fwdZ, fwdX);

      // Frustum length scaled by distance
      const frustumWorldLen = Math.max(targetDist * 1.6, 20);
      const frustumCanvasLen = frustumWorldLen * k;

      const uLeft = uCam + Math.cos(fwdAngle - halfFov) * frustumCanvasLen;
      const vLeft = vCam + Math.sin(fwdAngle - halfFov) * frustumCanvasLen;
      const uRight = uCam + Math.cos(fwdAngle + halfFov) * frustumCanvasLen;
      const vRight = vCam + Math.sin(fwdAngle + halfFov) * frustumCanvasLen;

      // Frustum polygon
      ctx.beginPath();
      ctx.moveTo(uCam, vCam);
      ctx.lineTo(uLeft, vLeft);
      ctx.lineTo(uRight, vRight);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Dashed line of sight to target
      ctx.beginPath();
      ctx.setLineDash([3, 3]);
      ctx.moveTo(uCam, vCam);
      ctx.lineTo(uTgt, vTgt);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbit target reticle
      ctx.beginPath();
      ctx.arc(uTgt, vTgt, 4, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(uTgt - 6, vTgt);
      ctx.lineTo(uTgt + 6, vTgt);
      ctx.moveTo(uTgt, vTgt - 6);
      ctx.lineTo(uTgt, vTgt + 6);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Camera eye position dot
      ctx.beginPath();
      ctx.arc(uCam, vCam, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 6. Node blips
      const selectedId = selectedIdRef.current;
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n) continue;

        const u = CENTER_X + (n.x - centerX) * k;
        const v = CENTER_Y + (n.z - centerZ) * k;

        // Clip blips within circular radar
        const distFromCenter = Math.hypot(u - CENTER_X, v - CENTER_Y);
        if (distFromCenter > RADAR_RADIUS - 3) continue;

        const color = getNodeColor(n.kind);
        const isRoot = n.kind === 'root';
        const isSelected = n.id === selectedId;
        const radius = isRoot ? 4.5 : n.kind === 'group' || n.kind === 'folder' ? 3.5 : 2.5;

        // Outer glow
        ctx.beginPath();
        ctx.arc(u, v, radius + (isRoot ? 3 : 1.5), 0, Math.PI * 2);
        ctx.fillStyle = isRoot ? 'rgba(251, 191, 36, 0.25)' : 'rgba(56, 189, 248, 0.15)';
        ctx.fill();

        // Core dot
        ctx.beginPath();
        ctx.arc(u, v, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Selected indicator
        if (isSelected) {
          ctx.beginPath();
          ctx.arc(u, v, radius + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // 7. North Compass indicator
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 9px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', CENTER_X, CENTER_Y - RADAR_RADIUS + 13);
      ctx.beginPath();
      ctx.moveTo(CENTER_X, CENTER_Y - RADAR_RADIUS + 3);
      ctx.lineTo(CENTER_X - 3, CENTER_Y - RADAR_RADIUS + 8);
      ctx.lineTo(CENTER_X + 3, CENTER_Y - RADAR_RADIUS + 8);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();

      ctx.restore(); // Restore circular clip

      // Outer glowing bezel
      ctx.beginPath();
      ctx.arc(CENTER_X, CENTER_Y, RADAR_RADIUS, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore(); // Restore DPR scale

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isOpen, isCollapsed, getTransform, zoom]);

  // Handle click on canvas: pan camera or select node
  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const u = e.clientX - rect.left;
    const v = e.clientY - rect.top;

    const { centerX, centerZ, k } = getTransform();
    const nodes = nodesRef.current;

    // Check if clicked close to a node blip
    let closestNode: MinimapNodeData | null = null;
    let minNodeDist = 8; // 8px threshold

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n) continue;
      const nu = CENTER_X + (n.x - centerX) * k;
      const nv = CENTER_Y + (n.z - centerZ) * k;
      const d = Math.hypot(u - nu, v - nv);
      if (d < minNodeDist) {
        minNodeDist = d;
        closestNode = n;
      }
    }

    if (closestNode) {
      emit('grove:selectnode', { nodeId: closestNode.id, source: 'minimap' });
      return;
    }

    // Pan camera to clicked world coordinate
    isDraggingRef.current = true;
    const world = canvasToWorld(u, v);
    emit<CameraPanDetail>('grove:camerapan', { x: world.x, z: world.z });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const u = e.clientX - rect.left;
    const v = e.clientY - rect.top;

    if (isDraggingRef.current) {
      const world = canvasToWorld(u, v);
      emit<CameraPanDetail>('grove:camerapan', { x: world.x, z: world.z });
    }

    // Find hovered node
    const { centerX, centerZ, k } = getTransform();
    const nodes = nodesRef.current;
    let hovered: MinimapNodeData | null = null;
    let minDist = 9;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (!n) continue;
      const nu = CENTER_X + (n.x - centerX) * k;
      const nv = CENTER_Y + (n.z - centerZ) * k;
      const d = Math.hypot(u - nu, v - nv);
      if (d < minDist) {
        minDist = d;
        hovered = n;
      }
    }

    if (hovered) {
      setHoveredNode(hovered);
      setTooltipPos({ x: u, y: v });
    } else {
      setHoveredNode(null);
    }
  };

  const handleCanvasMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleCanvasMouseLeave = () => {
    isDraggingRef.current = false;
    setHoveredNode(null);
  };

  if (!isOpen) return null;

  if (isCollapsed) {
    return (
      <aside
        data-testid='minimap-container'
        className='fixed bottom-[48px] right-4 z-[85] select-none font-sans animate-fade-in'
      >
        <button
          type='button'
          onClick={() => setIsCollapsed(false)}
          title={t('minimap.expandTitle')}
          aria-label={t('minimap.expand')}
          data-testid='minimap-pill'
          className='inline-flex cursor-pointer items-center gap-1.5 rounded-[20px] border border-sky-400/35 bg-[rgba(10,14,24,0.9)] px-2.5 py-[5px] text-[0.68rem] font-semibold tracking-wider text-slate-200 shadow-[0_6px_20px_rgba(0,0,0,0.55)] backdrop-blur-[12px] transition-all duration-200 hover:-translate-y-px hover:border-sky-400 hover:bg-slate-900/95 hover:shadow-[0_8px_24px_rgba(56,189,248,0.3)] active:scale-[0.96]'
        >
          <span className='h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse' />
          <span>{t('minimap.radar')}</span>
          <span className='rounded border border-sky-400/20 bg-sky-400/[0.12] px-[5px] py-px text-[0.62rem] font-semibold text-sky-300'>
            {nodeCount}n
          </span>
          <kbd className='rounded-[3px] border border-white/15 bg-white/10 px-1 py-px font-mono text-[0.58rem] text-sky-300'>
            M
          </kbd>
        </button>
      </aside>
    );
  }

  return (
    <aside
      data-testid='minimap-container'
      className='fixed bottom-[48px] right-4 z-[85] select-none font-sans animate-fade-in'
    >
      <div
        data-testid='minimap-card'
        className='flex w-[260px] flex-col overflow-hidden rounded-xl border border-sky-400/25 bg-[rgba(10,14,24,0.88)] shadow-[0_12px_36px_rgba(0,0,0,0.65),0_0_1px_rgba(56,189,248,0.4)] backdrop-blur-[16px] transition-all duration-200 hover:border-sky-400/45 hover:shadow-[0_16px_40px_rgba(0,0,0,0.75),0_0_12px_rgba(56,189,248,0.25)]'
      >
        <div className='flex items-center justify-between border-b border-sky-400/15 bg-slate-900/65 px-2.5 py-2'>
          <div className='flex items-center gap-1.5'>
            <span className='h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse' />
            <span className='text-[0.68rem] font-bold uppercase tracking-[0.08em] text-sky-400'>
              {t('minimap.title')}
            </span>
            <span className='rounded border border-sky-400/20 bg-sky-400/[0.12] px-[5px] py-px text-[0.62rem] font-semibold text-sky-300'>
              {t('minimap.nodes', { count: nodeCount })}
            </span>
          </div>

          <div className='flex items-center gap-[3px]'>
            <button
              type='button'
              onClick={() => setZoom((z) => Math.min(3.0, z * 1.25))}
              title={t('minimap.zoomInTitle')}
              aria-label={t('minimap.zoomIn')}
              className='inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-slate-100 active:scale-[0.92]'
            >
              +
            </button>
            <button
              type='button'
              onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))}
              title={t('minimap.zoomOutTitle')}
              aria-label={t('minimap.zoomOut')}
              className='inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-slate-100 active:scale-[0.92]'
            >
              -
            </button>
            <button
              type='button'
              onClick={() => setZoom(1.0)}
              title={t('minimap.recenterTitle')}
              aria-label={t('minimap.recenter')}
              className='inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-slate-100 active:scale-[0.92]'
            >
              ⊙
            </button>
            <button
              type='button'
              onClick={() => setIsCollapsed(true)}
              title={t('minimap.minimizeTitle')}
              aria-label={t('minimap.minimize')}
              data-testid='minimap-minimize-button'
              className='inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-slate-100 active:scale-[0.92]'
            >
              _
            </button>
            <button
              type='button'
              onClick={() => setIsOpen(false)}
              title={t('minimap.closeTitle')}
              aria-label={t('minimap.close')}
              data-testid='minimap-close-button'
              className='inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-slate-400 transition-all duration-150 hover:bg-white/10 hover:text-slate-100 active:scale-[0.92]'
            >
              ✕
            </button>
          </div>
        </div>

        <div className='relative h-[240px] w-[260px] cursor-crosshair overflow-hidden bg-[radial-gradient(circle_at_center,#070d19_0%,#030712_100%)]'>
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseLeave}
            data-testid='radar-canvas'
            className='absolute left-0 top-0 block h-[240px] w-[260px]'
          />
          {hoveredNode && (
            <div
              style={{ top: `${tooltipPos.y}px`, left: `${tooltipPos.x}px` }}
              data-testid='minimap-tooltip'
              className='pointer-events-none absolute z-10 flex -translate-x-1/2 -translate-y-[130%] items-center gap-1 whitespace-nowrap rounded border border-sky-400/40 bg-slate-900/95 px-1.5 py-[3px] text-[0.62rem] font-semibold text-slate-50 shadow-[0_4px_12px_rgba(0,0,0,0.5)] backdrop-blur-[8px]'
            >
              <span>{hoveredNode.label}</span>
              <span style={{ color: getNodeColor(hoveredNode.kind), fontSize: '0.55rem' }}>({hoveredNode.kind})</span>
            </div>
          )}
        </div>

        <div className='flex items-center justify-between border-t border-sky-400/10 bg-slate-900/50 px-2.5 py-1.5 text-[0.62rem] text-slate-400'>
          <div className='flex items-center gap-2'>
            <LegendDot color='#fbbf24'>{t('minimap.root')}</LegendDot>
            <LegendDot color='#34d399'>{t('minimap.deps')}</LegendDot>
            <LegendDot color='#a78bfa'>{t('minimap.dev')}</LegendDot>
            <LegendDot color='#38bdf8'>{t('minimap.config')}</LegendDot>
          </div>
          <span className='font-mono text-[0.58rem] text-slate-500'>{t('minimap.hotkey')}</span>
        </div>
      </div>
    </aside>
  );
}
