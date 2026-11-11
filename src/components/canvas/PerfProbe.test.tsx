import ReactThreeTestRenderer from '@react-three/test-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { PerfProbe } from './PerfProbe';

const resetUrl = () => window.history.replaceState({}, '', '/');

describe('PerfProbe', () => {
  afterEach(() => {
    resetUrl();
    delete window.__grovePerf;
  });

  it('stays inert without the ?perf=1 flag', async () => {
    resetUrl();
    const renderer = await ReactThreeTestRenderer.create(<PerfProbe />);
    await renderer.advanceFrames(35, 0.016);

    expect(window.__grovePerf).toBeUndefined();
    await renderer.unmount();
  });

  it('publishes real draw-call and mesh counts with ?perf=1', async () => {
    window.history.replaceState({}, '', '/?perf=1');
    const renderer = await ReactThreeTestRenderer.create(<PerfProbe />);
    await renderer.advanceFrames(31, 0.016);

    expect(window.__grovePerf).toBeDefined();
    expect(typeof window.__grovePerf?.calls).toBe('number');
    expect(typeof window.__grovePerf?.meshes).toBe('number');
    expect(typeof window.__grovePerf?.nodes).toBe('number');
    expect(typeof window.__grovePerf?.iconGroups).toBe('number');
    expect(window.__grovePerf?.frames).toBe(30);

    await renderer.unmount();
  });
});
