import React from 'react';
import { useTreeData } from '@/hooks/useTreeData';
import { useDiagnostics } from '@/context/DiagnosticsContext';
import { D3Tree } from './D3Tree';

/**
 * Native 2D D3 Tree for the starbloom visualization (Zero WebGL, Zero Three.js).
 * Renders SVG force-directed tree with Deluxe (SVG tech icons) or Classic (D3 dots) styling.
 */
export function HomeD3Tree() {
  const { activeData, activeDiff, handleNodeClick } = useTreeData();
  const { auditReport, outdatedReport, complexityReport } = useDiagnostics();

  if (!activeData) return null;

  return (
    <D3Tree
      data={activeData}
      diff={activeDiff}
      onNodeClick={handleNodeClick}
      auditReport={auditReport}
      outdatedReport={outdatedReport}
      complexityReport={complexityReport}
    />
  );
}

export default HomeD3Tree;
