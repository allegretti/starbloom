import Tree from '@/components/canvas/Tree';
import { useTreeData } from '@/hooks/useTreeData';
import { useDiagnostics } from '@/context/DiagnosticsContext';

/**
 * Canvas-side tree for the starbloom visualization (3D and Isometric views).
 *
 * Lives inside the persistent R3F <Scene>, rendering 3D content.
 * Reads project scan data and diffs via `useTreeData()`.
 */
export function HomeTree() {
  const { activeData, activeDiff, handleNodeClick } = useTreeData();
  const { auditReport, outdatedReport, complexityReport, isInitialComplete } = useDiagnostics();

  if (!activeData || !isInitialComplete) return null;

  return (
    <Tree
      scale={0.5}
      positionY={-4}
      data={activeData}
      onNodeClick={handleNodeClick}
      diff={activeDiff}
      author={null}
      auditReport={auditReport}
      outdatedReport={outdatedReport}
      complexityReport={complexityReport}
    />
  );
}

export default HomeTree;
