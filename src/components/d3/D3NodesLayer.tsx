import React from 'react';
import type { D3NodeDatum, D3NodeStyle } from './useD3ForceTree';
import { D3NodeIcon } from './D3NodeIcon';
import { HALO_COLORS, getNodeDiagnosticLevel, type NodeDiagnosticSources } from '@/lib/haloColors';

export interface D3NodesLayerProps {
  nodes: D3NodeDatum[];
  nodeStyle: D3NodeStyle;
  accentColor: string;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  diagnosticSources: NodeDiagnosticSources;
  onNodeClick: (id: string, e?: React.MouseEvent) => void;
  onNodeHover: (id: string | null) => void;
}

function resolveHaloStyle(
  node: D3NodeDatum,
  isSelected: boolean,
  isHovered: boolean,
  accentColor: string,
  diagnosticSources: NodeDiagnosticSources,
): { haloColor: string | null; haloOpacity: number } {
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

function D3DeluxeNode({ node, isSelected }: { node: D3NodeDatum; isSelected: boolean }) {
  const plateWidth = 36;
  const plateHeight = 36;
  const halfW = plateWidth / 2;
  const halfH = plateHeight / 2;

  return (
    <g className='node-deluxe-group'>
      <rect
        x={-halfW}
        y={-halfH}
        width={plateWidth}
        height={plateHeight}
        rx={10}
        fill='rgba(15, 23, 42, 0.88)'
        stroke={isSelected ? '#38bdf8' : 'rgba(255, 255, 255, 0.14)'}
        strokeWidth={isSelected ? '2' : '1'}
        className='transition-all duration-200'
      />
      <line
        x1={-halfW + 10}
        y1={halfH}
        x2={halfW - 10}
        y2={halfH}
        stroke={node.config.color || '#38bdf8'}
        strokeWidth='2'
        strokeOpacity='0.7'
        strokeLinecap='round'
        className='transition-all duration-200'
      />
      <D3NodeIcon icon={node.effectiveIcon} config={node.config} size={22} x={-11} y={-11} />
    </g>
  );
}

/** Memoized SVG nodes layer supporting classic dots and deluxe icon badges (labels render in `D3LabelsOverlay`). */
export const D3NodesLayer = React.memo(function D3NodesLayer({
  nodes,
  nodeStyle,
  accentColor,
  selectedNodeId,
  hoveredNodeId,
  diagnosticSources,
  onNodeClick,
  onNodeHover,
}: D3NodesLayerProps) {
  return (
    <g className='starbloom-d3-nodes'>
      {nodes.map((node) => {
        if (node.x === undefined || node.y === undefined) return null;

        const isSelected = selectedNodeId === node.id;
        const isHovered = hoveredNodeId === node.id;
        const isDiffRemoved = node.diffState === 'removed';
        const { haloColor, haloOpacity } = resolveHaloStyle(
          node,
          isSelected,
          isHovered,
          accentColor,
          diagnosticSources,
        );

        return (
          <g
            key={node.id}
            data-node-id={node.id}
            className='starbloom-d3-node cursor-pointer'
            transform={`translate(${node.x}, ${node.y})`}
            onClick={(e) => onNodeClick(node.id, e)}
            onPointerEnter={() => onNodeHover(node.id)}
            onPointerLeave={() => onNodeHover(null)}
            role='button'
            aria-label={`Node: ${node.config.label}`}>
            <g className='starbloom-d3-node-body'>
              {haloColor && (
                <>
                  <circle
                    r={node.radius + (nodeStyle === 'deluxe' ? 8 : 5)}
                    fill='none'
                    stroke={haloColor}
                    strokeWidth='5'
                    strokeOpacity={haloOpacity * 0.25}
                  />
                  <circle
                    r={node.radius + (nodeStyle === 'deluxe' ? 8 : 5)}
                    fill='none'
                    stroke={haloColor}
                    strokeWidth='1.8'
                    strokeOpacity={haloOpacity}
                    strokeDasharray={isDiffRemoved ? '3 3' : undefined}
                  />
                </>
              )}

              {nodeStyle === 'classic' ? (
                <g className='node-classic-group'>
                  <circle
                    r={node.radius}
                    fill={node.config.color || '#38bdf8'}
                    stroke='#ffffff'
                    strokeWidth='1.5'
                    strokeOpacity='0.4'
                  />
                </g>
              ) : (
                <D3DeluxeNode node={node} isSelected={isSelected} />
              )}
            </g>
          </g>
        );
      })}
    </g>
  );
});
