import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SVGLoader } from 'three-stdlib';
import {
  SvgIcon,
  getSvgMaterial,
  geometryCache,
  svgMaterialCache,
  sandwichBlackMaterial,
  sandwichCircleGeometry,
  sandwichBoxGeometry,
  sandwichHexGeometry,
  sandwichRoundedGeometry,
  processSvgData,
} from './SvgIcon';
import { getIconRotation, setIconRotation } from './iconRotation';
import JavaScriptIcon from './JavaScriptIcon';
import PrettierIcon from './PrettierIcon';
import JestIcon from './JestIcon';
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

  it('parses multi-color SVG and separates layers with distinct colors and z-offsets (e.g. SAS logo)', () => {
    const sasSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
      <path fill="#002bb5" d="M16.018 30A14 14 0 1 1 30 16.2 14 14 0 0 1 16.018 30"/>
      <path fill="#fff" d="M9.17 22.63c.026.061.046.124.077.183 2.215 4.206 7.738 4.616 10.756 2.454a6.017 6.017 0 0 0 1.731-8.583 16 16 0 0 0-1.318-1.731c-.881-1.067-1.755-2.14-2.636-3.207-.366-.443-.767-.835-1.416-.683a1.393 1.393 0 0 0-.816 2.311c.888 1.106 1.819 2.177 2.7 3.286a3.87 3.87 0 0 1 .589 4.4 5.42 5.42 0 0 1-5 3.134A6.6 6.6 0 0 1 9.17 22.63"/>
      <path fill="#fff" d="M22.494 9.609c.08-.248-.066-.37-.141-.509A7.477 7.477 0 0 0 12.6 6.237c-3.3 1.63-5.1 5.352-2.637 9.147a57 57 0 0 0 4.135 5.12 1 1 0 0 0 .709.345 1.38 1.38 0 0 0 1.428-.765 1.25 1.25 0 0 0-.173-1.507c-.876-1.051-1.769-2.088-2.615-3.162a4.13 4.13 0 0 1 .323-5.771 6.05 6.05 0 0 1 6.214-1.514 5.2 5.2 0 0 1 2.51 1.479"/>
    </svg>`;
    const loader = new SVGLoader();
    const data = loader.parse(sasSvg);
    const layers = processSvgData(data);

    expect(layers.length).toBe(2);
    // Background layer: blue disc
    expect(layers[0]!.colorHex).toBe('#002bb5');
    expect(layers[0]!.zOffset).toBe(0);

    // Foreground layer: white letters on top of disc
    expect(layers[1]!.colorHex).toBe('#ffffff');
    expect(layers[1]!.zOffset).toBe(0.04);
  });

  it('parses monochrome SVG and falls back to null colorHex for theme.primary inheritance', () => {
    const monoSvg = `<svg viewBox="0 0 10 10"><path fill="#000" d="M 0 0 L 10 0 L 10 10 L 0 10 Z"/></svg>`;
    const loader = new SVGLoader();
    const data = loader.parse(monoSvg);
    const layers = processSvgData(data);

    expect(layers.length).toBe(1);
    expect(layers[0]!.colorHex).toBeNull();
    expect(layers[0]!.zOffset).toBe(0);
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

  it('renders JavaScriptIcon, PrettierIcon and JestIcon with their configured sandwich variants', async () => {
    const dummyTheme: ColorTheme = {
      primary: '#f7df1e',
      textBackground: '#000000',
    };

    const jsRenderer = await ReactThreeTestRenderer.create(
      <JavaScriptIcon theme={dummyTheme} onClick={() => undefined} />,
    );
    expect(jsRenderer).toBeDefined();
    await jsRenderer.unmount();

    const prettierRenderer = await ReactThreeTestRenderer.create(
      <PrettierIcon theme={dummyTheme} onClick={() => undefined} />,
    );
    expect(prettierRenderer).toBeDefined();
    await prettierRenderer.unmount();

    const jestRenderer = await ReactThreeTestRenderer.create(<JestIcon theme={dummyTheme} onClick={() => undefined} />);
    expect(jestRenderer).toBeDefined();
    await jestRenderer.unmount();
  });

  it('resumes the shared icon rotation when returning from the instanced path', async () => {
    const svgPath = '/logos/rotation-handoff-test.svg';
    geometryCache.set(`${svgPath}|0`, [{ geometry: new THREE.BoxGeometry(1, 1, 1), colorHex: null, zOffset: 0 }]);
    setIconRotation('handoff-node', 0.5, 1.25);

    const dummyTheme: ColorTheme = { primary: '#4ec7ff', textBackground: '#000000' };
    const renderer = await ReactThreeTestRenderer.create(
      <SvgIcon
        theme={dummyTheme}
        svgPath={svgPath}
        variant='default'
        rotationKey='handoff-node'
        onClick={() => undefined}
      />,
    );
    await renderer.advanceFrames(1, 0);

    const group = renderer.scene.children[0]!.instance as THREE.Group;
    expect(group.rotation.x).toBeCloseTo(0.5, 5);
    expect(group.rotation.y).toBeCloseTo(1.25, 5);

    // The per-node path must keep the shared state fresh for the next hand-off.
    await renderer.advanceFrames(1, 0.5);
    const shared = getIconRotation('handoff-node');
    expect(shared?.x).toBeGreaterThan(0.5);
    expect(shared?.y).toBeGreaterThan(1.25);

    await renderer.unmount();
  });
});
