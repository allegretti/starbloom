import React from 'react';
import type { D3LinkDatum, D3NodeDatum } from './useD3ForceTree';

export interface D3LinksLayerProps {
  links: D3LinkDatum[];
  getNodeById: (id: string) => D3NodeDatum | undefined;
  selectedNodeId: string | null;
  connectionLineWidth: number;
  connectionLineColor: string;
  connectionLineIntensity: number;
}

/** Memoized SVG parent-child edge layer for the 2D D3 tree. */
export const D3LinksLayer = React.memo(function D3LinksLayer({
  links,
  getNodeById,
  selectedNodeId,
  connectionLineWidth,
  connectionLineColor,
  connectionLineIntensity,
}: D3LinksLayerProps) {
  const baseWidth = connectionLineWidth > 0.1 ? connectionLineWidth : 1.2;

  return (
    <g className='starbloom-d3-links' stroke='rgba(255, 255, 255, 0.16)' strokeWidth='1.5'>
      {links.map((link) => {
        const src = typeof link.source === 'object' ? link.source : getNodeById(link.source);
        const tgt = typeof link.target === 'object' ? link.target : getNodeById(link.target);
        if (!src || !tgt || src.x === undefined || src.y === undefined || tgt.x === undefined || tgt.y === undefined) {
          return null;
        }

        const isGhost = src.diffState === 'removed' || tgt.diffState === 'removed';
        const isAdded = src.diffState === 'added' || tgt.diffState === 'added';
        const isParentLink = selectedNodeId ? tgt.id === selectedNodeId : false;
        const strokeWidth = isParentLink ? baseWidth * 2 : baseWidth;

        return (
          <line
            key={link.id}
            data-link-id={link.id}
            x1={src.x}
            y1={src.y}
            x2={tgt.x}
            y2={tgt.y}
            stroke={isAdded ? '#10b981' : isGhost ? '#ef4444' : connectionLineColor || '#ffffff'}
            strokeWidth={strokeWidth}
            strokeOpacity={isGhost ? 0.35 : connectionLineIntensity}
            strokeDasharray={isGhost ? '4 3' : undefined}
          />
        );
      })}
    </g>
  );
});
