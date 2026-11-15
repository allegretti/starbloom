import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { computeActionCluster, computeAvatarGoalPosition, computeGraphCenter } from './graphHull';

describe('graphHull', () => {
  it('computes graph centroid cleanly including empty maps', () => {
    expect(computeGraphCenter(new Map()).length()).toBe(0);

    const positions = new Map<string, THREE.Vector3>([
      ['a', new THREE.Vector3(10, 0, 0)],
      ['b', new THREE.Vector3(20, 4, -6)],
    ]);
    const center = computeGraphCenter(positions);
    expect(center.x).toBeCloseTo(15, 5);
    expect(center.y).toBeCloseTo(2, 5);
    expect(center.z).toBeCloseTo(-3, 5);
  });

  it('rejects distant outliers via medoid selection when computing action cluster', () => {
    const positions = new Map<string, THREE.Vector3>([
      ['cluster-1', new THREE.Vector3(10, 0, 0)],
      ['cluster-2', new THREE.Vector3(11, 1, 0)],
      ['cluster-3', new THREE.Vector3(12, 0, 1)],
      ['outlier', new THREE.Vector3(-80, 40, -50)],
    ]);

    const cluster = computeActionCluster(['cluster-1', 'cluster-2', 'cluster-3', 'outlier'], positions, 3);
    expect(cluster).not.toBeNull();
    expect(cluster?.memberIds.slice().sort()).toEqual(['cluster-1', 'cluster-2', 'cluster-3']);
    expect(cluster?.center.x).toBeCloseTo(11, 5);
    expect(cluster?.radius).toBeGreaterThanOrEqual(1.5);
  });

  it('places avatar goal at a lateral viewing angle (>= 25 deg) with safe clearance from target nodes', () => {
    const clusterCenter = new THREE.Vector3(2, 0, 0);
    const graphCenter = new THREE.Vector3(0, 0, 0);
    const cameraLocalPos = new THREE.Vector3(2, 5, 45);
    const targetPositions = [new THREE.Vector3(2, 0, 0), new THREE.Vector3(4, 1, 1), new THREE.Vector3(0, -1, 0)];

    const goal = computeAvatarGoalPosition({
      clusterCenter,
      clusterRadius: 2.5,
      graphCenter,
      cameraLocalPos,
      targetPositions,
    });

    const toGoal = goal.clone().sub(clusterCenter).normalize();
    const toCam = cameraLocalPos.clone().sub(clusterCenter).normalize();
    const angleDeg = (Math.acos(Math.max(-1, Math.min(1, toGoal.dot(toCam)))) * 180) / Math.PI;
    expect(angleDeg).toBeGreaterThanOrEqual(25);

    for (const nodePos of targetPositions) {
      expect(goal.distanceTo(nodePos)).toBeGreaterThanOrEqual(3.5);
    }

    // Should stay close to internal clusters rather than pushed to a distant edge
    expect(goal.distanceTo(clusterCenter)).toBeLessThanOrEqual(11);
  });
});
