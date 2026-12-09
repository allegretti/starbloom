import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ScriptIcon } from './ScriptIcon';
import { ScriptsIcon } from './ScriptsIcon';
import { ColorTheme } from '../types';

const EMERALD_THEME: ColorTheme = {
  primary: '#10b981',
  textBackground: '#047857',
};

const AMBER_THEME: ColorTheme = {
  primary: '#f59e0b',
  textBackground: '#b45309',
};

function computeSceneBounds(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      obj.geometry.computeBoundingBox();
      if (obj.geometry.boundingBox) {
        const meshBox = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
        box.union(meshBox);
      }
    }
  });
  return box;
}

describe('ScriptIcon and ScriptsIcon', () => {
  it('centers ScriptIcon geometry bounds symmetrically around the origin', async () => {
    const renderer = await ReactThreeTestRenderer.create(<ScriptIcon theme={EMERALD_THEME} />);
    const bounds = computeSceneBounds(renderer.scene.instance);
    const center = new THREE.Vector3();
    bounds.getCenter(center);

    expect(Math.abs(center.x)).toBeLessThan(0.05);
    expect(Math.abs(center.y)).toBeLessThan(0.05);
    expect(Math.abs(center.z)).toBeLessThan(0.05);
    expect(renderer.scene.findAllByType('Mesh').length).toBeGreaterThan(2);

    await renderer.unmount();
  });

  it('centers ScriptsIcon deck bounds around the origin and avoids inner pointer handlers', async () => {
    const renderer = await ReactThreeTestRenderer.create(<ScriptsIcon theme={AMBER_THEME} />);
    const bounds = computeSceneBounds(renderer.scene.instance);
    const center = new THREE.Vector3();
    bounds.getCenter(center);

    expect(Math.abs(center.x)).toBeLessThan(0.05);
    expect(Math.abs(center.y)).toBeLessThan(0.08);
    expect(Math.abs(center.z)).toBeLessThan(0.05);

    const meshes = renderer.scene.findAllByType('Mesh');
    expect(meshes.length).toBeGreaterThan(5);
    for (const mesh of meshes) {
      expect(mesh.props['onPointerOver']).toBeUndefined();
      expect(mesh.props['onPointerOut']).toBeUndefined();
      expect(mesh.props['onClick']).toBeUndefined();
    }

    await renderer.unmount();
  });

  it('increases accent emissive intensity on hover for both ScriptIcon and ScriptsIcon', async () => {
    const scriptIdle = await ReactThreeTestRenderer.create(<ScriptIcon theme={EMERALD_THEME} hovered={false} />);
    const idleAccent = scriptIdle.scene
      .findAllByType('Mesh')
      .map((m) => (m.instance as THREE.Mesh).material as THREE.MeshStandardMaterial)
      .find((mat) => mat.color.getHexString() === '10b981');
    await scriptIdle.unmount();

    const scriptHover = await ReactThreeTestRenderer.create(<ScriptIcon theme={EMERALD_THEME} hovered={true} />);
    const hoverAccent = scriptHover.scene
      .findAllByType('Mesh')
      .map((m) => (m.instance as THREE.Mesh).material as THREE.MeshStandardMaterial)
      .find((mat) => mat.color.getHexString() === '10b981');
    await scriptHover.unmount();

    expect(idleAccent).toBeDefined();
    expect(hoverAccent).toBeDefined();
    expect(hoverAccent!.emissiveIntensity).toBeGreaterThan(idleAccent!.emissiveIntensity);

    const scriptsIdle = await ReactThreeTestRenderer.create(<ScriptsIcon theme={AMBER_THEME} hovered={false} />);
    const scriptsIdleAccent = scriptsIdle.scene
      .findAllByType('Mesh')
      .map((m) => (m.instance as THREE.Mesh).material as THREE.MeshStandardMaterial)
      .find((mat) => mat.color.getHexString() === 'f59e0b' && mat.emissiveIntensity > 0.35);
    await scriptsIdle.unmount();

    const scriptsHover = await ReactThreeTestRenderer.create(<ScriptsIcon theme={AMBER_THEME} hovered={true} />);
    const scriptsHoverAccent = scriptsHover.scene
      .findAllByType('Mesh')
      .map((m) => (m.instance as THREE.Mesh).material as THREE.MeshStandardMaterial)
      .find((mat) => mat.color.getHexString() === 'f59e0b' && mat.emissiveIntensity > 0.7);
    await scriptsHover.unmount();

    expect(scriptsIdleAccent).toBeDefined();
    expect(scriptsHoverAccent).toBeDefined();
    expect(scriptsHoverAccent!.emissiveIntensity).toBeGreaterThan(scriptsIdleAccent!.emissiveIntensity);
  });

  it('applies wireframe material mode when iconStyle is wireframe', async () => {
    for (const element of [
      <ScriptIcon key='script' theme={EMERALD_THEME} iconStyle='wireframe' />,
      <ScriptsIcon key='scripts' theme={AMBER_THEME} iconStyle='wireframe' />,
    ]) {
      const renderer = await ReactThreeTestRenderer.create(element);
      const meshes = renderer.scene.findAllByType('Mesh');
      expect(meshes.length).toBeGreaterThan(0);
      for (const mesh of meshes) {
        const mat = (mesh.instance as THREE.Mesh).material as THREE.MeshStandardMaterial;
        expect(mat.wireframe).toBe(true);
      }
      await renderer.unmount();
    }
  });
});
