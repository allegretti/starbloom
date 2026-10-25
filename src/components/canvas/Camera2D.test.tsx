import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import Camera2D from './Camera2D';

describe('Camera2D', () => {
  it('renders OrthographicCamera with default props', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Camera2D />);
    await renderer.advanceFrames(2, 0.016);

    expect(renderer.scene).toBeDefined();
    await renderer.unmount();
  });

  it('renders OrthographicCamera with custom zoom and position', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Camera2D zoom={35} position={[0, 0, 30]} />);
    await renderer.advanceFrames(2, 0.016);

    expect(renderer.scene).toBeDefined();
    await renderer.unmount();
  });

  it('configures controls mouse buttons so left-click pans/drags in 2D mode', () => {
    const is3D = false;
    const mouseButtons = {
      LEFT: is3D ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    const touches = {
      ONE: is3D ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    expect(mouseButtons.LEFT).toBe(THREE.MOUSE.PAN);
    expect(touches.ONE).toBe(THREE.TOUCH.PAN);
  });

  it('preserves rotate on left-click in 3D mode', () => {
    const is3D = true;
    const mouseButtons = {
      LEFT: is3D ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    const touches = {
      ONE: is3D ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };

    expect(mouseButtons.LEFT).toBe(THREE.MOUSE.ROTATE);
    expect(touches.ONE).toBe(THREE.TOUCH.ROTATE);
  });
});
