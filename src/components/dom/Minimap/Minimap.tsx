import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  MinimapContainer,
  MinimapCard,
  MinimapHeader,
  HeaderTitleRow,
  LiveIndicator,
  TitleText,
  NodeCountBadge,
  HeaderControls,
  IconButton,
  CanvasWrapper,
  RadarCanvas,
  MinimapTooltip,
  MinimapFooter,
  LegendRow,
  LegendDot,
  HotkeyHint,
  RadarPill,
  KeyBadge,
} from './Minimap.style';
import type {
  MinimapNodeData,
  MinimapNodesDetail,
  CameraUpdateDetail,
  CameraPanDetail,
  MinimapToggleDetail,
} from './types';
import { useTranslation } from '@/i18n/I18nContext';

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
  useEffect(() => {
    const handleMinimapNodes = (e: Event) => {
      const detail = (e as CustomEvent<MinimapNodesDetail>).detail;
      if (detail?.nodes) {
        nodesRef.current = detail.nodes;
        setNodeCount(detail.nodes.length);
      }
    };

    const handleCameraUpdate = (e: Event) => {
      const detail = (e as CustomEvent<CameraUpdateDetail>).detail;
      if (detail) {
        cameraRef.current = detail;
      }
    };

    const handleSelectNode = (e: Event) => {
      const detail = (e as CustomEvent<{ nodeId: string | null }>).detail;
      if (detail) {
        selectedIdRef.current = detail.nodeId;
      }
    };

    const handleToggle = (e: Event) => {
      const detail = (e as CustomEvent<MinimapToggleDetail>).detail;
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
    };

    window.addEventListener('grove:minimapnodes', handleMinimapNodes);
    window.addEventListener('grove:cameraupdate', handleCameraUpdate);
    window.addEventListener('grove:selectnode', handleSelectNode);
    window.addEventListener('grove:minimaptoggle', handleToggle);

    return () => {
      window.removeEventListener('grove:minimapnodes', handleMinimapNodes);
      window.removeEventListener('grove:cameraupdate', handleCameraUpdate);
      window.removeEventListener('grove:selectnode', handleSelectNode);
      window.removeEventListener('grove:minimaptoggle', handleToggle);
    };
  }, []);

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
      window.dispatchEvent(
        new CustomEvent('grove:selectnode', {
          detail: { nodeId: closestNode.id, source: 'minimap' },
        }),
      );
      return;
    }

    // Pan camera to clicked world coordinate
    isDraggingRef.current = true;
    const world = canvasToWorld(u, v);
    window.dispatchEvent(
      new CustomEvent<CameraPanDetail>('grove:camerapan', {
        detail: { x: world.x, z: world.z },
      }),
    );
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const u = e.clientX - rect.left;
    const v = e.clientY - rect.top;

    if (isDraggingRef.current) {
      const world = canvasToWorld(u, v);
      window.dispatchEvent(
        new CustomEvent<CameraPanDetail>('grove:camerapan', {
          detail: { x: world.x, z: world.z },
        }),
      );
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
      <MinimapContainer $collapsed data-testid='minimap-container'>
        <RadarPill
          type='button'
          onClick={() => setIsCollapsed(false)}
          title={t('minimap.expandTitle')}
          aria-label={t('minimap.expand')}
          data-testid='minimap-pill'
        >
          <LiveIndicator />
          <span>{t('minimap.radar')}</span>
          <NodeCountBadge>{nodeCount}n</NodeCountBadge>
          <KeyBadge>M</KeyBadge>
        </RadarPill>
      </MinimapContainer>
    );
  }

  return (
    <MinimapContainer data-testid='minimap-container'>
      <MinimapCard data-testid='minimap-card'>
        <MinimapHeader>
          <HeaderTitleRow>
            <LiveIndicator />
            <TitleText>{t('minimap.title')}</TitleText>
            <NodeCountBadge>{t('minimap.nodes', { count: nodeCount })}</NodeCountBadge>
          </HeaderTitleRow>

          <HeaderControls>
            <IconButton
              type='button'
              onClick={() => setZoom((z) => Math.min(3.0, z * 1.25))}
              title={t('minimap.zoomInTitle')}
              aria-label={t('minimap.zoomIn')}
            >
              +
            </IconButton>
            <IconButton
              type='button'
              onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))}
              title={t('minimap.zoomOutTitle')}
              aria-label={t('minimap.zoomOut')}
            >
              -
            </IconButton>
            <IconButton
              type='button'
              onClick={() => setZoom(1.0)}
              title={t('minimap.recenterTitle')}
              aria-label={t('minimap.recenter')}
            >
              ⊙
            </IconButton>
            <IconButton
              type='button'
              onClick={() => setIsCollapsed(true)}
              title={t('minimap.minimizeTitle')}
              aria-label={t('minimap.minimize')}
              data-testid='minimap-minimize-button'
            >
              _
            </IconButton>
            <IconButton
              type='button'
              onClick={() => setIsOpen(false)}
              title={t('minimap.closeTitle')}
              aria-label={t('minimap.close')}
              data-testid='minimap-close-button'
            >
              ✕
            </IconButton>
          </HeaderControls>
        </MinimapHeader>

        <CanvasWrapper>
          <RadarCanvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseLeave}
            data-testid='radar-canvas'
          />
          {hoveredNode && (
            <MinimapTooltip $x={tooltipPos.x} $y={tooltipPos.y} data-testid='minimap-tooltip'>
              <span>{hoveredNode.label}</span>
              <span style={{ color: getNodeColor(hoveredNode.kind), fontSize: '0.55rem' }}>({hoveredNode.kind})</span>
            </MinimapTooltip>
          )}
        </CanvasWrapper>

        <MinimapFooter>
          <LegendRow>
            <LegendDot $color='#fbbf24'>{t('minimap.root')}</LegendDot>
            <LegendDot $color='#34d399'>{t('minimap.deps')}</LegendDot>
            <LegendDot $color='#a78bfa'>{t('minimap.dev')}</LegendDot>
            <LegendDot $color='#38bdf8'>{t('minimap.config')}</LegendDot>
          </LegendRow>
          <HotkeyHint>{t('minimap.hotkey')}</HotkeyHint>
        </MinimapFooter>
      </MinimapCard>
    </MinimapContainer>
  );
}
