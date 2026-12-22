import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import OutdatedHalos, { OUTDATED_COLORS } from './OutdatedHalos';
import type { OutdatedReport } from '@/lib/outdatedTypes';
import type { AuditReport } from '@/lib/auditTypes';

const createMockOutdatedReport = (): OutdatedReport => ({
  ok: true,
  summary: { major: 1, minor: 1, patch: 1, deprecated: 0, total: 3 },
  packages: {
    'major-pkg': {
      packageName: 'major-pkg',
      current: '1.0.0',
      wanted: '1.0.0',
      latest: '2.0.0',
      updateType: 'major',
    },
    'minor-pkg': {
      packageName: 'minor-pkg',
      current: '1.1.0',
      wanted: '1.2.0',
      latest: '1.2.0',
      updateType: 'minor',
    },
    'patch-pkg': {
      packageName: 'patch-pkg',
      current: '1.0.1',
      wanted: '1.0.2',
      latest: '1.0.2',
      updateType: 'patch',
    },
  },
  timestamp: Date.now(),
});

describe('OutdatedHalos', () => {
  it('renders nothing when disabled or outdated report is null', async () => {
    const positions = new Map<string, THREE.Vector3>();
    const renderer = await ReactThreeTestRenderer.create(
      <OutdatedHalos
        outdatedReport={null}
        positions={positions}
        scales={new Map()}
        isFrozen={() => false}
        enabled={false}
      />,
    );
    expect(renderer.scene.children).toHaveLength(0);
    await renderer.unmount();
  });

  it('renders instanced halos for outdated dependencies', async () => {
    const report = createMockOutdatedReport();
    const positions = new Map<string, THREE.Vector3>([
      ['major-pkg', new THREE.Vector3(0, 0, 0)],
      ['minor-pkg', new THREE.Vector3(5, 0, 0)],
      ['patch-pkg', new THREE.Vector3(10, 0, 0)],
    ]);
    const scales = new Map<string, number>([
      ['major-pkg', 1],
      ['minor-pkg', 1],
      ['patch-pkg', 1],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <OutdatedHalos
        outdatedReport={report}
        positions={positions}
        scales={scales}
        isFrozen={() => false}
        enabled={true}
      />,
    );

    const group = renderer.scene.children[0];
    expect(group).toBeDefined();
    expect(group?.props['name']).toBe('outdated-halos');
    expect(OUTDATED_COLORS.major).toBe('#f59e0b');
    expect(group?.children.length).toBeGreaterThan(0);
    await renderer.unmount();
  });

  it('skips nodes that already have critical or high security vulnerabilities', async () => {
    const report = createMockOutdatedReport();
    const auditReport: AuditReport = {
      ok: true,
      summary: { info: 0, low: 0, moderate: 0, high: 0, critical: 1, total: 1 },
      packages: {
        'major-pkg': {
          packageName: 'major-pkg',
          highestSeverity: 'critical',
          advisories: [],
          topLevelParents: [],
        },
      },
      directDependencies: {},
      timestamp: Date.now(),
    };

    const positions = new Map<string, THREE.Vector3>([['major-pkg', new THREE.Vector3(0, 0, 0)]]);

    const renderer = await ReactThreeTestRenderer.create(
      <OutdatedHalos
        outdatedReport={report}
        auditReport={auditReport}
        positions={positions}
        scales={new Map([['major-pkg', 1]])}
        isFrozen={() => false}
        enabled={true}
      />,
    );

    expect(renderer.scene.children[0]?.children).toHaveLength(0);
    await renderer.unmount();
  });

  it('renders instanced halos for deprecated packages', async () => {
    const report: OutdatedReport = {
      ok: true,
      summary: { major: 0, minor: 0, patch: 0, deprecated: 1, total: 1 },
      packages: {
        'old-pkg': {
          packageName: 'old-pkg',
          current: '1.0.0',
          wanted: '1.0.0',
          latest: '1.0.0',
          updateType: 'deprecated',
          isDeprecated: true,
        },
      },
      timestamp: Date.now(),
    };

    const renderer = await ReactThreeTestRenderer.create(
      <OutdatedHalos
        outdatedReport={report}
        positions={new Map([['old-pkg', new THREE.Vector3(0, 0, 0)]])}
        scales={new Map([['old-pkg', 1]])}
        isFrozen={() => false}
        enabled={true}
      />,
    );

    const group = renderer.scene.children[0];
    expect(group?.children.length).toBeGreaterThan(0);
    await renderer.unmount();
  });
});
