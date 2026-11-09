import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import AuditHalos, { SEVERITY_COLORS } from './AuditHalos';
import type { AuditReport } from '@/lib/auditTypes';

const createMockReport = (): AuditReport => ({
  ok: true,
  summary: { info: 0, low: 1, moderate: 1, high: 1, critical: 1, total: 4 },
  packages: {
    'crit-pkg': {
      packageName: 'crit-pkg',
      highestSeverity: 'critical',
      advisories: [],
      topLevelParents: [],
    },
    'high-pkg': {
      packageName: 'high-pkg',
      highestSeverity: 'high',
      advisories: [],
      topLevelParents: [],
    },
    'mod-pkg': {
      packageName: 'mod-pkg',
      highestSeverity: 'moderate',
      advisories: [],
      topLevelParents: [],
    },
    'low-pkg': {
      packageName: 'low-pkg',
      highestSeverity: 'low',
      advisories: [],
      topLevelParents: [],
    },
  },
  directDependencies: {
    'transitive-parent': {
      highestSeverity: 'critical',
      count: 1,
      vulnerablePackages: ['some-nested-dep'],
    },
  },
  timestamp: Date.now(),
});

describe('AuditHalos', () => {
  it('renders nothing when disabled or audit report is null', async () => {
    const positions = new Map<string, THREE.Vector3>();
    const renderer = await ReactThreeTestRenderer.create(
      <AuditHalos auditReport={null} positions={positions} scales={new Map()} isFrozen={() => false} enabled={false} />,
    );
    expect(renderer.scene.children).toHaveLength(0);
    await renderer.unmount();
  });

  it('renders instanced meshes for matching vulnerable nodes', async () => {
    const report = createMockReport();
    const positions = new Map<string, THREE.Vector3>([
      ['crit-pkg', new THREE.Vector3(0, 0, 0)],
      ['high-pkg', new THREE.Vector3(5, 0, 0)],
      ['clean-pkg', new THREE.Vector3(10, 0, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <AuditHalos
        auditReport={report}
        positions={positions}
        scales={new Map()}
        isFrozen={() => false}
        enabled={true}
      />,
    );

    await renderer.advanceFrames(1, 0.016);

    const instancedMeshes: THREE.InstancedMesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        instancedMeshes.push(obj as THREE.InstancedMesh);
      }
    });

    // 2 meshes (core + outer) for critical group and 2 meshes for high group = 4 instanced meshes
    expect(instancedMeshes.length).toBe(4);
    await renderer.unmount();
  });

  it('correctly maps transitive parent dependencies to alert halos', async () => {
    const report = createMockReport();
    const positions = new Map<string, THREE.Vector3>([['transitive-parent', new THREE.Vector3(2, 0, 0)]]);

    const renderer = await ReactThreeTestRenderer.create(
      <AuditHalos
        auditReport={report}
        positions={positions}
        scales={new Map()}
        isFrozen={() => false}
        enabled={true}
      />,
    );

    await renderer.advanceFrames(1, 0.016);

    const instancedMeshes: THREE.InstancedMesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        instancedMeshes.push(obj as THREE.InstancedMesh);
      }
    });

    // 2 meshes for the critical transitive-parent
    expect(instancedMeshes.length).toBe(2);
    expect(instancedMeshes[0]?.count).toBe(1);
    await renderer.unmount();
  });

  it('provides the correct severity colors', () => {
    expect(SEVERITY_COLORS['critical']).toBe('#ef4444');
    expect(SEVERITY_COLORS['high']).toBe('#f97316');
    expect(SEVERITY_COLORS['moderate']).toBe('#eab308');
    expect(SEVERITY_COLORS['low']).toBe('#a855f7');
    expect(SEVERITY_COLORS['info']).toBe('#a855f7');
  });
});
