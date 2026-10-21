import ReactThreeTestRenderer from '@react-three/test-renderer';
import { expect, it } from 'vitest';

it('creates a mesh and advances frames', async () => {
  const renderer = await ReactThreeTestRenderer.create(
    <mesh>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial />
    </mesh>,
  );
  await renderer.advanceFrames(2, 0.016);
  expect(renderer.scene.children.length).toBe(1);
  await renderer.unmount();
});
