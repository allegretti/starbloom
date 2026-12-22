import React from 'react';
import type { D3NodeDatum, D3NodeStyle } from './useD3ForceTree';
import type { SurfaceMode } from '@/lib/themeSurface';

const PILL_HEIGHT = 24;
const GAP_ABOVE = 8;

export interface D3LabelsOverlayProps {
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  getNodeById: (id: string) => D3NodeDatum | undefined;
  selectedX?: number;
  selectedY?: number;
  hoveredX?: number;
  hoveredY?: number;
  nodeStyle: D3NodeStyle;
  accentColor: string;
  surfaceMode?: SurfaceMode;
  transform: { x: number; y: number; k: number };
}

/**
 * Renders 2D node labels in unscaled SVG screen coordinates directly above
 * selected or hovered nodes so font size remains constant across zoom levels.
 */
export const D3LabelsOverlay = React.memo(function D3LabelsOverlay({
  selectedNodeId,
  hoveredNodeId,
  getNodeById,
  nodeStyle,
  accentColor,
  surfaceMode = 'dark',
  transform,
}: D3LabelsOverlayProps) {
  const entries: Array<{ node: D3NodeDatum; isSelected: boolean }> = [];

  if (selectedNodeId) {
    const selectedNode = getNodeById(selectedNodeId);
    if (selectedNode && selectedNode.x !== undefined && selectedNode.y !== undefined) {
      entries.push({ node: selectedNode, isSelected: true });
    }
  }

  if (hoveredNodeId && hoveredNodeId !== selectedNodeId) {
    const hoveredNode = getNodeById(hoveredNodeId);
    if (hoveredNode && hoveredNode.x !== undefined && hoveredNode.y !== undefined) {
      entries.push({ node: hoveredNode, isSelected: false });
    }
  }

  if (entries.length === 0) return null;

  return (
    <g className='starbloom-d3-labels-overlay pointer-events-none'>
      {entries.map(({ node, isSelected }) => {
        const labelText = node.config.label;
        const screenX = node.x! * transform.k + transform.x;
        const screenY = node.y! * transform.k + transform.y;
        const baseHalfH = nodeStyle === 'deluxe' ? 18 : node.radius;
        const haloRadius = node.radius + (nodeStyle === 'deluxe' ? 8 : 5);
        const topExtent = Math.max(baseHalfH, haloRadius) * transform.k;
        const pillWidth = Math.max(48, Math.round(labelText.length * 7.2 + 20));

        return (
          <g
            key={node.id}
            data-label-for={node.id}
            className='starbloom-d3-label'
            transform={`translate(${screenX}, ${screenY - topExtent - GAP_ABOVE})`}>
            <rect
              x={-pillWidth / 2}
              y={-PILL_HEIGHT}
              width={pillWidth}
              height={PILL_HEIGHT}
              rx={6}
              fill={surfaceMode === 'light' ? 'rgba(255, 255, 255, 0.94)' : 'rgba(10, 15, 28, 0.92)'}
              stroke={
                isSelected
                  ? accentColor || '#38bdf8'
                  : surfaceMode === 'light'
                    ? 'rgba(15, 23, 42, 0.18)'
                    : 'rgba(255, 255, 255, 0.18)'
              }
              strokeWidth={isSelected ? 1.5 : 1}
            />
            <text
              x={0}
              y={-PILL_HEIGHT / 2}
              textAnchor='middle'
              dominantBaseline='central'
              fill={surfaceMode === 'light' ? '#0f172a' : '#f8fafc'}
              fontSize='12'
              fontFamily='ui-monospace, SFMono-Regular, Menlo, monospace'
              fontWeight='600'>
              {labelText}
            </text>
          </g>
        );
      })}
    </g>
  );
});
