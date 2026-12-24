import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_HUD_BG_BLUR,
  DEFAULT_HUD_BG_OPACITY,
  HUD_HEADER_HEIGHT,
  HUD_PAD_X,
  HUD_PAD_Y,
  HUD_ROW_HEIGHT,
  STAGE_SAFE_MARGIN_PCT,
  clampStageRect,
  computeHudTopCount,
  type HudStageLayer,
  type StageRect,
  type TechStackEntry,
  type TextStageLayer,
  type VideoStageLayer,
  type VideoStudioContributor,
} from '@/lib/videoStudioTypes';

export interface StageSnapResult {
  x: number;
  y: number;
  guidesX: number[];
  guidesY: number[];
}

function snapAxis(
  pos: number,
  size: number,
  targets: number[],
  thresholdPct: number,
): { snappedPos: number; guide: number | null } {
  const anchors = [
    { offset: 0, value: pos },
    { offset: size / 2, value: pos + size / 2 },
    { offset: size, value: pos + size },
  ];

  let bestDist = thresholdPct + 1e-9;
  let bestPos = pos;
  let bestGuide: number | null = null;

  for (const target of targets) {
    for (const anchor of anchors) {
      const dist = Math.abs(anchor.value - target);
      if (dist <= thresholdPct && dist < bestDist) {
        bestDist = dist;
        bestPos = target - anchor.offset;
        bestGuide = target;
      }
    }
  }

  return { snappedPos: bestPos, guide: bestGuide };
}

/**
 * Computes magnetic alignment snapping against safe stage edges, center lines,
 * and neighboring visible elements' edges/centers within `thresholdPx`.
 */
export function computeStageSnap(
  rect: StageRect,
  otherRects: StageRect[],
  stageW: number,
  stageH: number,
  thresholdPx: number,
): StageSnapResult {
  const safeThresh = Math.max(0, Number.isFinite(thresholdPx) ? thresholdPx : 8);
  const threshXPct = (safeThresh / Math.max(1, stageW)) * 100;
  const threshYPct = (safeThresh / Math.max(1, stageH)) * 100;

  const targetsX: number[] = [STAGE_SAFE_MARGIN_PCT, 50, 100 - STAGE_SAFE_MARGIN_PCT];
  const targetsY: number[] = [STAGE_SAFE_MARGIN_PCT, 50, 100 - STAGE_SAFE_MARGIN_PCT];

  for (const o of otherRects) {
    targetsX.push(o.x, o.x + o.width / 2, o.x + o.width);
    targetsY.push(o.y, o.y + o.height / 2, o.y + o.height);
  }

  const resX = snapAxis(rect.x, rect.width, targetsX, threshXPct);
  const resY = snapAxis(rect.y, rect.height, targetsY, threshYPct);

  return {
    x: resX.snappedPos,
    y: resY.snappedPos,
    guidesX: resX.guide !== null ? [resX.guide] : [],
    guidesY: resY.guide !== null ? [resY.guide] : [],
  };
}
import { formatCommitDateTime, type ActiveCommitOverlayInfo } from '@/lib/videoOverlays';
import { useVideoStageRect } from '@/lib/videoStageLayout';
import { useTranslation } from '@/i18n/I18nContext';
import { useSettings } from '@/context/SettingsContext';
import { cn } from '@/lib/cn';

export interface StageOverlayEditorProps {
  layers: VideoStageLayer[];
  selectedId: string | null;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, patch: Partial<VideoStageLayer>) => void;
  onDeleteOrHideLayer: (layer: VideoStageLayer) => void;
  activeCommit?: ActiveCommitOverlayInfo | null;
  contributors: VideoStudioContributor[];
  techStack: TechStackEntry[];
  locked?: boolean;
  isHeadless?: boolean;
  surfaceMode?: 'dark' | 'light';
}

type ResizeDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface InteractionState {
  mode: 'drag' | 'resize';
  dir: ResizeDir | null;
  layer: VideoStageLayer;
  startX: number;
  startY: number;
  origRect: StageRect;
  origFont: number;
  nextRect: StageRect;
  nextFont: number;
  stageW: number;
  stageH: number;
  moved: boolean;
}

const HANDLES: { dir: ResizeDir; cls: string }[] = [
  { dir: 'nw', cls: '-left-[4px] -top-[4px] cursor-nwse-resize' },
  { dir: 'n', cls: 'left-1/2 -top-[4px] -translate-x-1/2 cursor-ns-resize' },
  { dir: 'ne', cls: '-right-[4px] -top-[4px] cursor-nesw-resize' },
  { dir: 'e', cls: '-right-[4px] top-1/2 -translate-y-1/2 cursor-ew-resize' },
  { dir: 'se', cls: '-right-[4px] -bottom-[4px] cursor-nwse-resize' },
  { dir: 's', cls: 'left-1/2 -bottom-[4px] -translate-x-1/2 cursor-ns-resize' },
  { dir: 'sw', cls: '-left-[4px] -bottom-[4px] cursor-nesw-resize' },
  { dir: 'w', cls: '-left-[4px] top-1/2 -translate-y-1/2 cursor-ew-resize' },
];

/**
 * Interactive WYSIWYG overlay editor locked to the exact centered 16:9 video stage
 * (`useVideoStageRect`) so overlays and Stage HUDs match exported framing 1:1.
 */
export function StageOverlayEditor({
  layers,
  selectedId,
  onSelectLayer,
  onUpdateLayer,
  onDeleteOrHideLayer,
  activeCommit,
  contributors,
  techStack,
  locked = false,
  isHeadless = false,
  surfaceMode = 'dark',
}: StageOverlayEditorProps) {
  const { t, locale } = useTranslation();
  const { settings } = useSettings();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const textInputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const editingStateRef = useRef<{ id: string; original: string; draft: string } | null>(null);
  const interactionRef = useRef<InteractionState | null>(null);

  const stageRect = useVideoStageRect(true, isHeadless);
  const [stageSize, setStageSize] = useState({ width: stageRect.width, height: stageRect.height });
  const [ghostRect, setGhostRect] = useState<StageRect | null>(null);
  const [ghostText, setGhostText] = useState('');
  const [snapGuides, setSnapGuides] = useState<{ x: number[]; y: number[] }>({ x: [], y: [] });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextDraft, setEditingTextDraft] = useState('');
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const snapConfigRef = useRef({
    enabled: settings.videoStageSnap,
    thresholdPx: settings.videoStageSnapThresholdPx,
  });
  snapConfigRef.current = {
    enabled: settings.videoStageSnap,
    thresholdPx: settings.videoStageSnapThresholdPx,
  };

  const startTextEdit = useCallback((layer: TextStageLayer) => {
    editingStateRef.current = { id: layer.id, original: layer.text, draft: layer.text };
    setEditingTextDraft(layer.text);
    setEditingTextId(layer.id);
  }, []);

  const commitTextEdit = useCallback(() => {
    const activeEdit = editingStateRef.current;
    if (!activeEdit) return;
    editingStateRef.current = null;
    setEditingTextId(null);
    const nextText = activeEdit.draft.trim() || 'Text';
    if (nextText !== activeEdit.original) {
      onUpdateLayer(activeEdit.id, { text: nextText });
    }
  }, [onUpdateLayer]);

  useEffect(() => {
    if (locked && editingStateRef.current) {
      commitTextEdit();
    }
  }, [locked, commitTextEdit]);

  useEffect(() => {
    setStageSize({ width: stageRect.width, height: stageRect.height });
  }, [stageRect.width, stageRect.height]);

  // Auto-focus and select text when entering inline text editing mode
  useEffect(() => {
    if (!editingTextId) return;
    const node = textInputRefs.current[editingTextId];
    if (!node) return;
    node.focus();
    try {
      node.select();
    } catch {
      // Ignore selection errors in mocked/jsdom environments
    }
  }, [editingTextId]);

  // Delete / Backspace removes selected overlay or hides selected Stage HUD; Enter edits selected text
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (locked) return;
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName))) {
        if (e.key === 'Escape') {
          commitTextEdit();
          active.blur();
        }
        return;
      }
      if (!selectedId) return;
      const sel = layers.find((l) => l.id === selectedId && l.visible);
      if (!sel) return;
      if (e.key === 'Enter' && sel.kind === 'text') {
        e.preventDefault();
        startTextEdit(sel);
        return;
      }
      if (e.key !== 'Backspace' && e.key !== 'Delete') return;
      e.preventDefault();
      onDeleteOrHideLayer(sel);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [layers, selectedId, locked, onDeleteOrHideLayer, startTextEdit, commitTextEdit]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const op = interactionRef.current;
      if (!op) return;
      const dxPx = e.clientX - op.startX;
      const dyPx = e.clientY - op.startY;
      if (!op.moved && Math.hypot(dxPx, dyPx) < 3) return;
      op.moved = true;

      const dxPct = (dxPx / Math.max(1, op.stageW)) * 100;
      const dyPct = (dyPx / Math.max(1, op.stageH)) * 100;

      if (op.mode === 'drag') {
        const rawX = op.origRect.x + dxPct;
        const rawY = op.origRect.y + dyPct;
        let nextX = rawX;
        let nextY = rawY;
        if (snapConfigRef.current.enabled) {
          const otherRects = layersRef.current
            .filter((l) => l.visible && l.id !== op.layer.id)
            .map((l) => clampStageRect(l, 4, 4));
          const snapped = computeStageSnap(
            { x: rawX, y: rawY, width: op.origRect.width, height: op.origRect.height },
            otherRects,
            op.stageW,
            op.stageH,
            snapConfigRef.current.thresholdPx,
          );
          nextX = snapped.x;
          nextY = snapped.y;
          setSnapGuides({ x: snapped.guidesX, y: snapped.guidesY });
        } else {
          setSnapGuides({ x: [], y: [] });
        }

        const clamped = clampStageRect({
          x: nextX,
          y: nextY,
          width: op.origRect.width,
          height: op.origRect.height,
        });
        op.nextRect = clamped;
        setGhostRect(clamped);
        setGhostText(`${Math.round(clamped.x)}%, ${Math.round(clamped.y)}%`);
      } else if (op.dir) {
        const minW = op.layer.kind === 'logo' ? 5 : 10;
        const minH = op.layer.kind === 'logo' ? 4 : 8;
        let { x, y, width, height } = op.origRect;

        if (op.dir.includes('e')) {
          width = op.origRect.width + dxPct;
        }
        if (op.dir.includes('w')) {
          const nextW = Math.max(minW, op.origRect.width - dxPct);
          x = op.origRect.x + (op.origRect.width - nextW);
          width = nextW;
        }
        if (op.dir.includes('s')) {
          height = op.origRect.height + dyPct;
        }
        if (op.dir.includes('n')) {
          const nextH = Math.max(minH, op.origRect.height - dyPct);
          y = op.origRect.y + (op.origRect.height - nextH);
          height = nextH;
        }

        const clamped = clampStageRect({ x, y, width, height }, minW, minH);
        op.nextRect = clamped;

        if (op.layer.kind === 'text' && (op.dir.includes('n') || op.dir.includes('s'))) {
          const ratio = clamped.height / Math.max(4, op.origRect.height);
          op.nextFont = Math.max(10, Math.min(84, Math.round(op.origFont * ratio)));
        }

        setGhostRect(clamped);
        const pxW = Math.round((clamped.width / 100) * op.stageW);
        const pxH = Math.round((clamped.height / 100) * op.stageH);
        if (op.layer.kind === 'hud' && op.layer.hudType !== 'date') {
          setGhostText(`${pxW}×${pxH} · Top ${computeHudTopCount((clamped.height / 100) * 720)}`);
        } else if (op.layer.kind === 'text' && (op.dir.includes('n') || op.dir.includes('s'))) {
          setGhostText(`${pxW}px · ${op.nextFont}pt`);
        } else {
          setGhostText(`${pxW}×${pxH}`);
        }
      }
    };

    const handleMouseUp = () => {
      const op = interactionRef.current;
      if (!op) return;
      if (op.moved) {
        const patch: Partial<VideoStageLayer> = { ...op.nextRect };
        if (
          op.mode === 'resize' &&
          op.layer.kind === 'text' &&
          op.dir &&
          (op.dir.includes('n') || op.dir.includes('s'))
        ) {
          patch.fontSize = op.nextFont;
        }
        onUpdateLayer(op.layer.id, patch);
      }
      interactionRef.current = null;
      setGhostRect(null);
      setSnapGuides({ x: [], y: [] });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [onUpdateLayer]);

  const startLayerInteraction = (e: React.MouseEvent, layer: VideoStageLayer, dir: ResizeDir | null) => {
    if (locked) return;
    if (!dir && editingTextId === layer.id) {
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    if (editingStateRef.current && editingStateRef.current.id !== layer.id) {
      commitTextEdit();
    } else if (dir && editingStateRef.current) {
      commitTextEdit();
    }
    onSelectLayer(layer.id);

    const rect = stageRef.current?.getBoundingClientRect();
    const stageW = rect?.width || stageSize.width || 1280;
    const stageH = rect?.height || stageSize.height || 720;
    const clampedOrig = clampStageRect(layer, 4, 4);

    interactionRef.current = {
      mode: dir ? 'resize' : 'drag',
      dir,
      layer,
      startX: e.clientX,
      startY: e.clientY,
      origRect: clampedOrig,
      origFont: layer.fontSize,
      nextRect: clampedOrig,
      nextFont: layer.fontSize,
      stageW,
      stageH,
      moved: false,
    };
  };

  const isLight = surfaceMode === 'light';
  const hudCardCls = isLight ? 'text-slate-900 shadow-lg' : 'text-slate-100 shadow-xl';
  const hudSubCls = isLight ? 'text-slate-600' : 'text-slate-400';

  const getHudSurfaceStyle = (layer: HudStageLayer): React.CSSProperties => {
    const bgAlpha = Math.max(0, Math.min(100, layer.bgOpacity ?? DEFAULT_HUD_BG_OPACITY)) / 100;
    const blurPx = Math.max(0, Math.min(24, layer.bgBlur ?? DEFAULT_HUD_BG_BLUR));
    const borderAlpha =
      bgAlpha > 0 || blurPx > 0 ? Math.max(0.06, Math.min(0.18, bgAlpha * 0.18 + (blurPx > 0 ? 0.08 : 0))) : 0;
    return {
      backgroundColor: isLight ? `rgba(255, 255, 255, ${bgAlpha})` : `rgba(10, 14, 26, ${bgAlpha})`,
      borderColor: isLight ? `rgba(15, 23, 42, ${borderAlpha})` : `rgba(255, 255, 255, ${borderAlpha})`,
      backdropFilter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
      WebkitBackdropFilter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
      boxShadow: bgAlpha === 0 && blurPx === 0 ? 'none' : undefined,
    };
  };

  return (
    <div
      ref={stageRef}
      data-testid='video-stage-editor'
      onMouseDown={() => {
        if (locked) return;
        commitTextEdit();
        onSelectLayer(null);
      }}
      style={{
        left: `${stageRect.left}px`,
        top: `${stageRect.top}px`,
        width: `${stageRect.width}px`,
        height: `${stageRect.height}px`,
      }}
      className={cn(
        'fixed z-[30] overflow-hidden',
        !isHeadless && (isLight ? 'ring-1 ring-slate-900/15 shadow-2xl' : 'ring-1 ring-white/15 shadow-2xl'),
        locked ? 'pointer-events-none' : 'pointer-events-auto',
      )}>
      {/* Magnetic Alignment Snap Guides */}
      {snapGuides.x.map((gx) => (
        <div
          key={`gx-${gx}`}
          data-testid='stage-snap-guide-x'
          style={{ left: `${gx}%` }}
          className='pointer-events-none absolute top-0 bottom-0 z-[45] border-l border-dashed border-pink-400/80'
        />
      ))}
      {snapGuides.y.map((gy) => (
        <div
          key={`gy-${gy}`}
          data-testid='stage-snap-guide-y'
          style={{ top: `${gy}%` }}
          className='pointer-events-none absolute left-0 right-0 z-[45] border-t border-dashed border-pink-400/80'
        />
      ))}

      {/* Classic Sharp Ghost Wireframe during drag/resize */}
      {ghostRect && (
        <div
          data-testid='ghost-wireframe'
          style={{
            left: `${ghostRect.x}%`,
            top: `${ghostRect.y}%`,
            width: `${ghostRect.width}%`,
            height: `${ghostRect.height}%`,
          }}
          className='pointer-events-none absolute z-[55] border border-dashed border-pink-500 bg-pink-500/[0.08]'>
          <span className='absolute -top-[22px] -left-px border border-pink-500/50 bg-slate-950 px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap text-pink-200'>
            {ghostText}
          </span>
        </div>
      )}

      {/* Stage Layers */}
      {layers.map((layer) => {
        if (!layer.visible) return null;
        const clamped = clampStageRect(layer, 4, 4);
        const isSelected = !locked && layer.id === selectedId;
        const topCount = computeHudTopCount((clamped.height / 100) * 720);
        const textScale = Math.max(0.4, stageSize.height / 720);
        const hudScale = Math.max(0.25, stageSize.height / 720);
        const scaledFontSize = Math.max(8, Math.round(layer.fontSize * textScale));
        const hudDateFontSize = Math.max(9, Math.round(Math.max(11, layer.fontSize) * textScale));
        const hudRowFontSize = Math.max(8, Math.round(Math.max(10.5, layer.fontSize * 0.92) * hudScale));
        const hudPadStyle = `${HUD_PAD_Y * hudScale}px ${HUD_PAD_X * hudScale}px`;
        const hudHeaderHeightPx = `${HUD_HEADER_HEIGHT * hudScale}px`;
        const hudHeaderFontSize = `${Math.max(7, Math.round(10 * hudScale))}px`;
        const hudRowHeightPx = `${HUD_ROW_HEIGHT * hudScale}px`;
        const hudDotSizePx = `${Math.max(4, Math.round(7 * hudScale))}px`;

        return (
          <div
            key={layer.id}
            data-testid={`stage-layer-${layer.id}`}
            onMouseDown={(e) => startLayerInteraction(e, layer, null)}
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${clamped.x}%`,
              top: `${clamped.y}%`,
              width: `${clamped.width}%`,
              height: layer.kind === 'text' ? undefined : `${clamped.height}%`,
              minHeight: layer.kind === 'text' ? `${Math.max(24, scaledFontSize * 1.4)}px` : undefined,
              opacity: Math.max(0.1, Math.min(1, layer.opacity / 100)),
            }}
            className={cn(
              'absolute',
              editingTextId === layer.id ? 'select-text' : 'select-none',
              locked
                ? 'pointer-events-none cursor-default'
                : editingTextId === layer.id
                  ? 'pointer-events-auto cursor-text'
                  : 'pointer-events-auto cursor-move',
              isSelected && 'outline outline-1 outline-pink-500',
            )}>
            {/* 1. Freeform Text Block */}
            {layer.kind === 'text' &&
              (!locked && editingTextId === layer.id ? (
                <textarea
                  ref={(el) => {
                    textInputRefs.current[layer.id] = el;
                  }}
                  data-testid={`stage-text-input-${layer.id}`}
                  aria-label='Edit text overlay'
                  value={editingTextDraft}
                  rows={Math.max(1, editingTextDraft.split('\n').length)}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingTextDraft(val);
                    if (editingStateRef.current && editingStateRef.current.id === layer.id) {
                      editingStateRef.current.draft = val;
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      commitTextEdit();
                    }
                  }}
                  onBlur={commitTextEdit}
                  style={{
                    fontSize: `${scaledFontSize}px`,
                    fontFamily: layer.fontFamily,
                    fontWeight: layer.bold ? 700 : 400,
                    fontStyle: layer.italic ? 'italic' : 'normal',
                    textDecoration: layer.underline ? 'underline' : 'none',
                    textAlign: layer.textAlign,
                    color: layer.color,
                  }}
                  className='block w-full resize-none overflow-hidden bg-black/25 px-1.5 py-0.5 leading-snug break-words outline-none'
                />
              ) : (
                <div
                  onDoubleClick={(e) => {
                    if (locked) return;
                    e.stopPropagation();
                    onSelectLayer(layer.id);
                    startTextEdit(layer);
                  }}
                  style={{
                    fontSize: `${scaledFontSize}px`,
                    fontFamily: layer.fontFamily,
                    fontWeight: layer.bold ? 700 : 400,
                    fontStyle: layer.italic ? 'italic' : 'normal',
                    textDecoration: layer.underline ? 'underline' : 'none',
                    textAlign: layer.textAlign,
                    color: layer.color,
                  }}
                  className='w-full px-1.5 py-0.5 leading-snug whitespace-pre-wrap break-words outline-none'>
                  {layer.text}
                </div>
              ))}

            {/* 2. Boxless Scalable Logo Image */}
            {layer.kind === 'logo' &&
              (layer.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={layer.src}
                  alt={layer.label}
                  draggable={false}
                  className='pointer-events-none block h-full w-full object-contain'
                />
              ) : (
                <svg
                  className='pointer-events-none block h-full w-full'
                  viewBox='0 0 180 48'
                  preserveAspectRatio='xMidYMid meet'
                  aria-label={layer.label}>
                  <g transform='translate(24, 24)'>
                    <ellipse
                      rx='16'
                      ry='6.5'
                      fill='none'
                      stroke={layer.color}
                      strokeWidth='2.2'
                      transform='rotate(28)'
                    />
                    <ellipse
                      rx='16'
                      ry='6.5'
                      fill='none'
                      stroke={layer.color}
                      strokeWidth='2.2'
                      transform='rotate(-28)'
                    />
                    <ellipse
                      rx='16'
                      ry='6.5'
                      fill='none'
                      stroke={layer.color}
                      strokeWidth='2.2'
                      transform='rotate(90)'
                      opacity='0.8'
                    />
                    <circle r='3.4' fill={layer.color} />
                  </g>
                  <text
                    x='52'
                    y='31'
                    fill={isLight ? '#0f172a' : '#f8fafc'}
                    fontFamily='-apple-system, BlinkMacSystemFont, Inter, sans-serif'
                    fontSize='22'
                    fontWeight='700'
                    letterSpacing='-0.4'>
                    {layer.label}
                  </text>
                </svg>
              ))}

            {/* 3. WYSIWYG Stage HUD Widgets (bounded & zero scrollbars) */}
            {layer.kind === 'hud' && layer.hudType === 'date' && (
              <div
                style={getHudSurfaceStyle(layer)}
                className={cn(
                  'flex h-full w-full flex-col justify-center overflow-hidden rounded-lg border px-3 py-2',
                  hudCardCls,
                )}>
                <div className='mb-0.5 flex items-center justify-between gap-2'>
                  <span
                    className='font-mono text-[10px] font-semibold uppercase tracking-wider'
                    style={{ color: layer.color }}>
                    {t('video.hud.dateCommit')}
                  </span>
                  <span className={cn('font-mono text-[11px]', hudSubCls)}>{activeCommit?.shortSha || 'HEAD'}</span>
                </div>
                <div className='truncate font-medium' style={{ fontSize: `${hudDateFontSize}px` }}>
                  {activeCommit?.message || activeCommit?.authorName || t('video.hud.timelineReplay')}
                </div>
                <div className={cn('flex items-center justify-between gap-2 text-[11px]', hudSubCls)}>
                  <span className='truncate'>
                    {[formatCommitDateTime(activeCommit?.date, locale, settings.timeFormat), activeCommit?.authorName]
                      .filter(Boolean)
                      .join(' · ') || t('video.hud.liveStage')}
                  </span>
                  {activeCommit?.actionTotals &&
                    activeCommit.actionTotals.added +
                      activeCommit.actionTotals.modified +
                      activeCommit.actionTotals.removed >
                      0 && (
                      <span
                        data-testid='hud-action-totals'
                        className='flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold'>
                        <span className={isLight ? 'text-emerald-600' : 'text-emerald-400'}>
                          +{activeCommit.actionTotals.added}
                        </span>
                        <span className={isLight ? 'text-amber-600' : 'text-amber-400'}>
                          ~{activeCommit.actionTotals.modified}
                        </span>
                        <span className={isLight ? 'text-rose-600' : 'text-rose-400'}>
                          −{activeCommit.actionTotals.removed}
                        </span>
                      </span>
                    )}
                </div>
              </div>
            )}

            {layer.kind === 'hud' && layer.hudType === 'contrib' && (
              <div
                style={{ ...getHudSurfaceStyle(layer), padding: hudPadStyle }}
                className={cn('flex h-full w-full flex-col overflow-hidden rounded-lg border', hudCardCls)}>
                <div
                  style={{ height: hudHeaderHeightPx, fontSize: hudHeaderFontSize }}
                  className='flex shrink-0 items-start justify-between'>
                  <span
                    className='font-mono font-semibold uppercase tracking-wider leading-none'
                    style={{ color: layer.color }}>
                    {t('video.hud.topContributors')}
                  </span>
                  <span className={cn('font-mono leading-none', hudSubCls)}>
                    {t('video.hud.topCount', { count: topCount })}
                  </span>
                </div>
                <div className='flex-1 overflow-hidden'>
                  {contributors.slice(0, topCount).map((c) => (
                    <div
                      key={c.name}
                      style={{ fontSize: `${hudRowFontSize}px`, height: hudRowHeightPx, lineHeight: hudRowHeightPx }}
                      className='flex items-center justify-between gap-2'>
                      <span className='truncate'>{c.name}</span>
                      <span className='shrink-0 font-mono font-semibold' style={{ color: layer.color }}>
                        {c.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {layer.kind === 'hud' && layer.hudType === 'tech' && (
              <div
                style={{ ...getHudSurfaceStyle(layer), padding: hudPadStyle }}
                className={cn('flex h-full w-full flex-col overflow-hidden rounded-lg border', hudCardCls)}>
                <div
                  style={{ height: hudHeaderHeightPx, fontSize: hudHeaderFontSize }}
                  className='flex shrink-0 items-start justify-between'>
                  <span
                    className='font-mono font-semibold uppercase tracking-wider leading-none'
                    style={{ color: layer.color }}>
                    {t('video.hud.topTechStack')}
                  </span>
                  <span className={cn('font-mono leading-none', hudSubCls)}>
                    {t('video.hud.topCount', { count: topCount })}
                  </span>
                </div>
                <div className='flex-1 overflow-hidden'>
                  {techStack.slice(0, topCount).map((tech) => (
                    <div
                      key={tech.name}
                      style={{ fontSize: `${hudRowFontSize}px`, height: hudRowHeightPx, lineHeight: hudRowHeightPx }}
                      className='flex items-center justify-between gap-2'>
                      <span className='flex items-center gap-1.5 truncate'>
                        <span
                          className='shrink-0 rounded-full'
                          style={{ background: tech.color, width: hudDotSizePx, height: hudDotSizePx }}
                        />
                        <span className='truncate'>{tech.name}</span>
                      </span>
                      <span className={cn('shrink-0 font-mono', hudSubCls)}>{tech.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Classic Photoshop 8-Point Sharp Square Handles */}
            {isSelected &&
              HANDLES.map((h) => (
                <div
                  key={h.dir}
                  data-testid={`resize-handle-${h.dir}`}
                  onMouseDown={(e) => startLayerInteraction(e, layer, h.dir)}
                  className={cn(
                    'absolute z-20 h-[7px] w-[7px] rounded-none border-[1.5px] border-pink-500 bg-white',
                    h.cls,
                  )}
                />
              ))}
          </div>
        );
      })}
    </div>
  );
}

export default StageOverlayEditor;
