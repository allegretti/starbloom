import React from 'react';
import { useTreeData } from '@/hooks/useTreeData';
import { D3Tree } from './D3Tree';

/**
 * Native 2D D3 Tree for the grove visualization (Zero WebGL, Zero Three.js).
 * Renders SVG force-directed tree with Deluxe (SVG tech icons) or Classic (D3 dots) styling.
 */
export function HomeD3Tree() {
  const { activeData, activeDiff, handleNodeClick } = useTreeData();

  if (!activeData) return null;

  return <D3Tree data={activeData} diff={activeDiff} onNodeClick={handleNodeClick} />;
}

export default HomeD3Tree;
