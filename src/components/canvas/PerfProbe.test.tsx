import ReactThreeTestRenderer from '@react-three/test-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { PerfProbe } from './PerfProbe';

const resetUrl = () => window.history.replaceState({}, '', '/');

describe('PerfProbe', () => {
  afterEach(() => {
    resetUrl();
    delete window.__starbloomPerf;
  });

  it('stays inert without the ?perf=1 flag', async () => {
    resetUrl();
    const renderer = await ReactThreeTestRenderer.create(<PerfProbe />);
    await renderer.advanceFrames(35, 0.016);

    expect(window.__starbloomPerf).toBeUndefined();
    await renderer.unmount();
  });

  it('publishes real draw-call and mesh counts with ?perf=1', async () => {
    window.history.replaceState({}, '', '/?perf=1');
    const renderer = await ReactThreeTestRenderer.create(<PerfProbe />);
    await renderer.advanceFrames(31, 0.016);

    expect(window.__starbloomPerf).toBeDefined();
    expect(typeof window.__starbloomPerf?.calls).toBe('number');
    expect(typeof window.__starbloomPerf?.meshes).toBe('number');
    expect(typeof window.__starbloomPerf?.nodes).toBe('number');
    expect(typeof window.__starbloomPerf?.iconGroups).toBe('number');
    expect(window.__starbloomPerf?.frames).toBe(30);

    await renderer.unmount();
  });
});
