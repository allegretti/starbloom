import ReactThreeTestRenderer from '@react-three/test-renderer';
import { describe, expect, it } from 'vitest';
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
});
