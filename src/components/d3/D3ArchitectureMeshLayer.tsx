import React from 'react';
import type { ArchitectureLink } from '@/lib/architectureMesh';
import type { D3NodeDatum } from './useD3ForceTree';

export interface D3ArchitectureMeshLayerProps {
  links: ArchitectureLink[];
  getNodeById: (id: string) => D3NodeDatum | undefined;
  selectedNodeId: string | null;
  architectureMeshIntensity: number;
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

/** Memoized curved SVG import-graph overlay for the 2D D3 tree. */
export const D3ArchitectureMeshLayer = React.memo(function D3ArchitectureMeshLayer({
  links,
  getNodeById,
  selectedNodeId,
  architectureMeshIntensity,
}: D3ArchitectureMeshLayerProps) {
  if (links.length === 0) return null;

  return (
    <g className='starbloom-d3-architecture-mesh' fill='none'>
      {links.map((link) => {
        const src = getNodeById(link.source);
        const tgt = getNodeById(link.target);
        if (!src || !tgt || src.x === undefined || src.y === undefined || tgt.x === undefined || tgt.y === undefined) {
          return null;
        }

        const isOutbound = selectedNodeId ? link.source === selectedNodeId : false;
        const isInbound = selectedNodeId ? link.target === selectedNodeId : false;
        const isHighlighted = isOutbound || isInbound;
        const strokeColor = resolveMeshColor(selectedNodeId, isOutbound, isInbound, link.kind);
        const opacity = selectedNodeId
          ? isHighlighted
            ? 0.95
            : Math.max(0.04, architectureMeshIntensity * 0.15)
          : Math.max(0.15, architectureMeshIntensity * 0.85);
        const strokeWidth = isHighlighted ? 2.2 : 1.2;

        const dx = tgt.x - src.x;
        const dy = tgt.y - src.y;
        const dist = Math.hypot(dx, dy);
        if (dist === 0) return null;

        const nx = -dy / dist;
        const ny = dx / dist;
        const arcHeight = Math.min(100, Math.max(25, dist * 0.22));
        const cx = (src.x + tgt.x) / 2 + nx * arcHeight;
        const cy = (src.y + tgt.y) / 2 + ny * arcHeight;

        return (
          <path
            key={`mesh-${link.source}->${link.target}`}
            data-mesh-source={link.source}
            data-mesh-target={link.target}
            d={`M ${src.x} ${src.y} Q ${cx} ${cy} ${tgt.x} ${tgt.y}`}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeOpacity={opacity}
            strokeDasharray={isHighlighted ? undefined : '4 3'}
            markerEnd={
              isHighlighted ? (isOutbound ? 'url(#mesh-arrow-outbound)' : 'url(#mesh-arrow-inbound)') : undefined
            }
            className='transition-all duration-300'
          />
        );
      })}
    </g>
  );
});
