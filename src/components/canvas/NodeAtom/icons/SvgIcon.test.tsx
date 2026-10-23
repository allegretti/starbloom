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

  it('provides high quality PBR material with emissive luminescence and specular sheen', () => {
    const mat = getSvgMaterial('#38bdf8', true);
    expect(mat.roughness).toBeCloseTo(0.28);
    expect(mat.metalness).toBeCloseTo(0.32);
    expect(mat.emissive.getHexString()).toBe('38bdf8');
    expect(mat.emissiveIntensity).toBeCloseTo(0.16);
    expect(mat.side).toBe(THREE.DoubleSide);
  });

  it('provides singleton sandwich geometries and backing material with specular sheen', () => {
    expect(sandwichBlackMaterial).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(sandwichBlackMaterial.color.getHexString()).toBe('000000');
    expect(sandwichBlackMaterial.metalness).toBeCloseTo(0.55);
    expect(sandwichBlackMaterial.roughness).toBeCloseTo(0.35);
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

    const renderer = await ReactThreeTestRenderer.create(
      <SvgIcon theme={dummyTheme} svgPath='/icons/react.svg' variant='sandwich' onClick={() => undefined} />,
    );
    expect(renderer).toBeDefined();
    await renderer.unmount();
  });

  it('renders sandwichRounded and sandwichHex variants without throw', async () => {
    const dummyTheme: ColorTheme = {
      primary: '#10b981',
      textBackground: '#000000',
    };

    const rendererRounded = await ReactThreeTestRenderer.create(
      <SvgIcon
        theme={dummyTheme}
        svgPath='/logos/nodejs.svg'
        variant='sandwichRounded'
        hovered
        onClick={() => undefined}
      />,
    );
    expect(rendererRounded).toBeDefined();
    await rendererRounded.unmount();

    const rendererHex = await ReactThreeTestRenderer.create(
      <SvgIcon
        theme={dummyTheme}
        svgPath='/logos/docker.svg'
        variant='sandwichHex'
        selected
        onClick={() => undefined}
      />,
    );
    expect(rendererHex).toBeDefined();
    await rendererHex.unmount();
  });
});
