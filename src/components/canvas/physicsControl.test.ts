import { describe, expect, it, vi } from 'vitest';
import {
  registerUnfreeze,
  unfreezePhysics,
  setProgrammaticCamera,
  isProgrammaticCameraActive,
} from './physicsControl';

describe('physicsControl', () => {
  it('registers and unregisters unfreeze callbacks', () => {
    const fn1 = vi.fn();
    const fn2 = vi.fn();

    const unreg1 = registerUnfreeze(fn1);
    const unreg2 = registerUnfreeze(fn2);

    unfreezePhysics();
    expect(fn1).toHaveBeenCalledTimes(1);
    expect(fn2).toHaveBeenCalledTimes(1);

    unreg1();
    unfreezePhysics();
    expect(fn1).toHaveBeenCalledTimes(1);
    expect(fn2).toHaveBeenCalledTimes(2);

    unreg2();
  });

  it('manages programmatic camera flag', () => {
    expect(isProgrammaticCameraActive()).toBe(false);

    setProgrammaticCamera(true);
    expect(isProgrammaticCameraActive()).toBe(true);

    setProgrammaticCamera(false);
    expect(isProgrammaticCameraActive()).toBe(false);
  });
});
