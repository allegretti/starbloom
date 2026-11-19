import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import DiffHalos from './DiffHalos';

const positions = (ids: string[]) => new Map(ids.map((id, i) => [id, new THREE.Vector3(i, 0, 0)]));

const instanced = (renderer: Awaited<ReturnType<typeof ReactThreeTestRenderer.create>>) => {
  const found: THREE.InstancedMesh[] = [];
  renderer.scene.instance.traverse((o) => {
    if ((o as THREE.InstancedMesh).isInstancedMesh) found.push(o as THREE.InstancedMesh);
  });
  return found;
};

const render = (ids: string[], known: string[] = ids) =>
  ReactThreeTestRenderer.create(
    <DiffHalos ids={ids} color='#0f0' positions={positions(known)} scales={new Map()} isFrozen={() => false} />,
  );

describe('DiffHalos', () => {
  it('draws one core + one outer InstancedMesh regardless of node count', async () => {
    const renderer = await render(['a', 'b', 'c']);
    await renderer.advanceFrames(1, 0.016);
    expect(instanced(renderer)).toHaveLength(2);
    await renderer.unmount();
  });

  it('sets the instance count to the number of highlighted nodes', async () => {
    const renderer = await render(['a', 'b', 'c']);
    await renderer.advanceFrames(1, 0.016);
    for (const mesh of instanced(renderer)) expect(mesh.count).toBe(3);
    await renderer.unmount();
  });

  it('skips ids that have no position', async () => {
    const renderer = await render(['a', 'ghost', 'b'], ['a', 'b']);
    await renderer.advanceFrames(1, 0.016);
    for (const mesh of instanced(renderer)) expect(mesh.count).toBe(2);
    await renderer.unmount();
  });

  it('caps instances at 256', async () => {
    const ids = Array.from({ length: 300 }, (_, i) => `n${i}`);
    const renderer = await render(ids);
    await renderer.advanceFrames(1, 0.016);
    for (const mesh of instanced(renderer)) expect(mesh.count).toBe(256);
    await renderer.unmount();
  });

  it('places the instances at the node positions', async () => {
    const renderer = await render(['a', 'b']);
    await renderer.advanceFrames(1, 0.016);
    const [core] = instanced(renderer) as [THREE.InstancedMesh];
    const m = new THREE.Matrix4();
    core.getMatrixAt(1, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x).toBeCloseTo(1);
    await renderer.unmount();
  });

  it('pulses scale and modulates opacity when pulse is true', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <DiffHalos
        ids={['a']}
        color='#34d399'
        positions={positions(['a'])}
        scales={new Map()}
        isFrozen={() => false}
        pulse
      />,
    );
    await renderer.advanceFrames(10, 0.016);
    const [core, outer] = instanced(renderer) as [THREE.InstancedMesh, THREE.InstancedMesh];
    expect(core).toBeDefined();
    expect(outer).toBeDefined();
    expect((core.material as THREE.MeshBasicMaterial).opacity).toBeGreaterThan(0.6);
    expect((outer.material as THREE.MeshBasicMaterial).opacity).toBeGreaterThan(0.05);
    await renderer.unmount();
  });

  it('holds timed halos for holdSeconds and fades out linearly over fadeSeconds across updates', async () => {
    const pos = positions(['a', 'b']);
    const renderer = await ReactThreeTestRenderer.create(
      <DiffHalos
        ids={['a']}
        color='#34d399'
        positions={pos}
        scales={new Map()}
        isFrozen={() => true}
        timedLifespan={{ holdSeconds: 2.8, fadeSeconds: 1.0 }}
      />,
    );

    // Advance 2.0s (< 2.8s hold): instanceOpacity stays 1.0
    await renderer.advanceFrames(40, 0.05);
    const [core] = instanced(renderer) as [THREE.InstancedMesh];
    expect(core.count).toBe(1);
    const opacityAttr = core.geometry.getAttribute('instanceOpacity') as THREE.InstancedBufferAttribute;
    expect(opacityAttr.getX(0)).toBeCloseTo(1, 3);

    // Commit 2 replaces ids with ['b'] — 'a' must continue aging & fading out independently
    await renderer.update(
      <DiffHalos
        ids={['b']}
        color='#34d399'
        positions={pos}
        scales={new Map()}
        isFrozen={() => true}
        timedLifespan={{ holdSeconds: 2.8, fadeSeconds: 1.0 }}
      />,
    );

    // Advance 1.3s more -> 'a' at 3.3s (50% through 1.0s fadeout), 'b' at 1.3s (full opacity)
    await renderer.advanceFrames(26, 0.05);
    expect(core.count).toBe(2);
    expect(opacityAttr.getX(0)).toBeCloseTo(0.5, 1);
    expect(opacityAttr.getX(1)).toBeCloseTo(1.0, 3);

    // Advance 0.6s more -> 'a' expires (> 3.8s), leaving only 'b'
    await renderer.advanceFrames(12, 0.05);
    expect(core.count).toBe(1);

    await renderer.unmount();
  });

  it('skips per-frame instance matrix uploads once frozen without pulse', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <DiffHalos ids={['a']} color='#0f0' positions={positions(['a'])} scales={new Map()} isFrozen={() => true} />,
    );
    await renderer.advanceFrames(1, 0.016);
    const [core] = instanced(renderer) as [THREE.InstancedMesh];
    const versionAfterFirst = core.instanceMatrix.version;

    await renderer.advanceFrames(5, 0.016);
    expect(core.instanceMatrix.version).toBe(versionAfterFirst);
    await renderer.unmount();
  });

  it('stops per-frame uploads once all timed halos expire even when pulse is true', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <DiffHalos
        ids={['a']}
        color='#34d399'
        positions={positions(['a'])}
        scales={new Map()}
        isFrozen={() => false}
        pulse
        timedLifespan={{ holdSeconds: 0.1, fadeSeconds: 0.1 }}
      />,
    );
    // Advance past total lifespan (0.2s)
    await renderer.advanceFrames(6, 0.05);
    const [core] = instanced(renderer) as [THREE.InstancedMesh];
    expect(core.count).toBe(0);
    const versionAfterExpire = core.instanceMatrix.version;

    // Subsequent frames must early-return without uploading matrices
    await renderer.advanceFrames(5, 0.05);
    expect(core.instanceMatrix.version).toBe(versionAfterExpire);
    await renderer.unmount();
  });
});
