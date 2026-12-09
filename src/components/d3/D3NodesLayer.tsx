import React from 'react';
import type { LabelMode } from '@/context/SettingsContext';
import type { D3NodeDatum, D3NodeStyle } from './useD3ForceTree';
import { D3NodeIcon } from './D3NodeIcon';
import { HALO_COLORS, getNodeDiagnosticLevel, type NodeDiagnosticSources } from '@/lib/haloColors';

export interface D3NodesLayerProps {
  nodes: D3NodeDatum[];
  nodeStyle: D3NodeStyle;
  labelMode: LabelMode;
  accentColor: string;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  zoomK: number;
  fitScale: number;
  diagnosticSources: NodeDiagnosticSources;
  onNodeClick: (id: string, e?: React.MouseEvent) => void;
  onNodeHover: (id: string | null) => void;
}

function shouldShowNodeLabel(
  isSelected: boolean,
  isHovered: boolean,
  isDiff: boolean,
  labelMode: LabelMode,
  isZoomedIn: boolean,
): boolean {
  if (isSelected) return true;
  if (labelMode === 'hidden') return false;
  if (isDiff || labelMode === 'always') return true;
  return isHovered || isZoomedIn;
}

function resolveHaloStyle(
  node: D3NodeDatum,
  isSelected: boolean,
  isHovered: boolean,
  accentColor: string,
  diagnosticSources: NodeDiagnosticSources,
): { haloColor: string | null; haloOpacity: number } {
  if (isSelected || isHovered) {
    const diag = getNodeDiagnosticLevel(node.id, diagnosticSources);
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
  return { haloColor: null, haloOpacity: 0 };
}

function D3DeluxeNode({
  node,
  isSelected,
  shouldShowLabel,
}: {
  node: D3NodeDatum;
  isSelected: boolean;
  shouldShowLabel: boolean;
}) {
  const labelText = node.config.label;
  const plateWidth = shouldShowLabel ? Math.max(68, labelText.length * 7.5 + 44) : 36;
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
      <D3NodeIcon
        icon={node.effectiveIcon}
        config={node.config}
        size={22}
        x={shouldShowLabel ? -halfW + 8 : -11}
        y={-11}
      />
      {shouldShowLabel && (
        <text
          x={-halfW + 36}
          y={4}
          fill='#f8fafc'
          fontSize='11.5'
          fontFamily='ui-monospace, SFMono-Regular, Menlo, monospace'
          fontWeight='600'
          className='pointer-events-none'>
          {labelText}
        </text>
      )}
    </g>
  );
}

/** Memoized SVG nodes layer supporting classic dots and deluxe plates. */
export const D3NodesLayer = React.memo(function D3NodesLayer({
  nodes,
  nodeStyle,
  labelMode,
  accentColor,
  selectedNodeId,
  hoveredNodeId,
  zoomK,
  fitScale,
  diagnosticSources,
  onNodeClick,
  onNodeHover,
}: D3NodesLayerProps) {
  const isZoomedIn = fitScale > 0 ? zoomK >= fitScale * 1.35 : zoomK >= 1.25;

  return (
    <g className='grove-d3-nodes'>
      {nodes.map((node) => {
        if (node.x === undefined || node.y === undefined) return null;

        const isSelected = selectedNodeId === node.id;
        const isHovered = hoveredNodeId === node.id;
        const isDiffRemoved = node.diffState === 'removed';
        const isDiff = node.diffState !== 'normal';
        const shouldShowLabel = shouldShowNodeLabel(isSelected, isHovered, isDiff, labelMode, isZoomedIn);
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
            className='grove-d3-node cursor-pointer'
            transform={`translate(${node.x}, ${node.y})`}
            onClick={(e) => onNodeClick(node.id, e)}
            onPointerEnter={() => onNodeHover(node.id)}
            onPointerLeave={() => onNodeHover(null)}
            role='button'
            aria-label={`Node: ${node.config.label}`}>
            {haloColor && (
              <circle
                r={node.radius + (nodeStyle === 'deluxe' ? 8 : 5)}
                fill='none'
                stroke={haloColor}
                strokeWidth='2'
                strokeOpacity={haloOpacity}
                strokeDasharray={isDiffRemoved ? '3 3' : undefined}
                filter='url(#node-glow)'
              />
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
                {shouldShowLabel && (
                  <text
                    x={node.radius + 6}
                    y={4}
                    fill='#e2e8f0'
                    fontSize='11'
                    fontFamily='system-ui, -apple-system, sans-serif'
                    fontWeight='500'
                    className='pointer-events-none drop-shadow-sm'>
                    {node.config.label}
                  </text>
                )}
              </g>
            ) : (
              <D3DeluxeNode node={node} isSelected={isSelected} shouldShowLabel={shouldShowLabel} />
            )}
          </g>
        );
      })}
    </g>
  );
});
