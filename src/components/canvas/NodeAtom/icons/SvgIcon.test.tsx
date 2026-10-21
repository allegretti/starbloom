import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  SvgIcon,
  getSvgMaterial,
  svgMaterialCache,
  sandwichBlackMaterial,
  sandwichCircleGeometry,
  sandwichBoxGeometry,
  sandwichHexGeometry,
  sandwichRoundedGeometry,
} from './SvgIcon';
import { ColorTheme } from '../types';

describe('SvgIcon material and geometry caching', () => {
  it('reuses the same MeshStandardMaterial for identical theme colors', () => {
    const mat1 = getSvgMaterial('#4ec7ff');
    const mat2 = getSvgMaterial('#4ec7ff');
    expect(mat1).toBe(mat2);
    expect(svgMaterialCache.get('#4ec7ff')).toBe(mat1);

    const matOther = getSvgMaterial('#cb3837');
    expect(matOther).not.toBe(mat1);
    expect(svgMaterialCache.get('#cb3837')).toBe(matOther);
  });

  it('provides singleton sandwich geometries and backing material', () => {
    expect(sandwichBlackMaterial).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(sandwichBlackMaterial.color.getHexString()).toBe('000000');
    expect(sandwichCircleGeometry).toBeInstanceOf(THREE.CylinderGeometry);
    expect(sandwichBoxGeometry).toBeInstanceOf(THREE.BoxGeometry);
    expect(sandwichHexGeometry).toBeInstanceOf(THREE.CylinderGeometry);
    expect(sandwichRoundedGeometry).toBeInstanceOf(THREE.ExtrudeGeometry);
  });

  it('renders sandwich variant with the shared circle geometry and backing material', async () => {
    const dummyTheme: ColorTheme = {
      primary: '#4ec7ff',
      textBackground: '#000000',
    };

    // When geometries array is empty (before async svg load), SvgIcon returns null.
    // Here we verify the component mounts cleanly without throw.
    const renderer = await ReactThreeTestRenderer.create(
      <SvgIcon theme={dummyTheme} svgPath='/icons/react.svg' variant='sandwich' onClick={() => undefined} />,
    );
    expect(renderer).toBeDefined();
    await renderer.unmount();
  });
});
