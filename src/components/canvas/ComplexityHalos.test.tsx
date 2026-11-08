import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import ComplexityHalos from './ComplexityHalos';
import type { ComplexityReport } from '@/lib/complexityTypes';

const createMockReport = (): ComplexityReport => ({
  ok: true,
  threshold: 15,
  summary: {
    filesCount: 3,
    functionsCount: 5,
    overThresholdCount: 1,
    avgCognitive: 6.2,
    p90Cognitive: 18,
  },
  files: {
    'high-risk.ts': {
      ok: true,
      filename: 'high-risk.ts',
      sloc: 120,
      functionsCount: 3,
      cognitiveSum: 22,
      cognitiveMax: 18,
      cyclomaticSum: 15,
      cyclomaticMax: 10,
      churn: 12,
      hotspot: 45,
      functions: [],
    },
    'medium-risk.ts': {
      ok: true,
      filename: 'medium-risk.ts',
      sloc: 60,
      functionsCount: 2,
      cognitiveSum: 10,
      cognitiveMax: 8,
      cyclomaticSum: 6,
      cyclomaticMax: 5,
      churn: 4,
      hotspot: 15,
      functions: [],
    },
    'low-risk.ts': {
      ok: true,
      filename: 'low-risk.ts',
      sloc: 20,
      functionsCount: 1,
      cognitiveSum: 2,
      cognitiveMax: 2,
      cyclomaticSum: 2,
      cyclomaticMax: 2,
      churn: 1,
      hotspot: 2,
      functions: [],
    },
  },
  durationMs: 45,
  timestamp: Date.now(),
});

describe('ComplexityHalos', () => {
  it('renders nothing when disabled or report is null', async () => {
    const positions = new Map<string, THREE.Vector3>();
    const scales = new Map<string, number>();

    const renderer = await ReactThreeTestRenderer.create(
      <ComplexityHalos
        complexityReport={null}
        positions={positions}
        scales={scales}
        isFrozen={() => true}
        enabled={false}
      />,
    );

    expect(renderer.scene.children).toHaveLength(0);
  });

  it('renders instanced halos for categorized complexity files', async () => {
    const report = createMockReport();
    const positions = new Map<string, THREE.Vector3>([
      ['high-risk.ts', new THREE.Vector3(1, 0, 0)],
      ['medium-risk.ts', new THREE.Vector3(2, 0, 0)],
      ['low-risk.ts', new THREE.Vector3(3, 0, 0)],
    ]);
    const scales = new Map<string, number>([
      ['high-risk.ts', 1],
      ['medium-risk.ts', 1],
      ['low-risk.ts', 1],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <ComplexityHalos
        complexityReport={report}
        positions={positions}
        scales={scales}
        isFrozen={() => true}
        enabled={true}
      />,
    );

    const halosGroup = renderer.scene.children[0];
    expect(halosGroup).toBeDefined();
  });
});
