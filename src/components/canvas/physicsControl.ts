// Shared control channel between the force layout (Tree) and the camera
// controls (Scene): when the layout settles, physics freezes to save CPU;
// any user orbit interaction wakes it back up.

type UnfreezeFn = () => void;
type PulseFn = (intensity?: number) => void;
type SproutFn = () => void;

const unfreezeFns = new Set<UnfreezeFn>();
const pulseFns = new Set<PulseFn>();
const sproutFns = new Set<SproutFn>();

export function registerUnfreeze(fn: UnfreezeFn): () => void {
  unfreezeFns.add(fn);
  return () => {
    unfreezeFns.delete(fn);
  };
}

export function unfreezePhysics(): void {
  unfreezeFns.forEach((fn) => fn());
}

export function registerPulse(fn: PulseFn): () => void {
  pulseFns.add(fn);
  return () => {
    pulseFns.delete(fn);
  };
}

export function pulsePhysics(intensity = 0.85): void {
  unfreezePhysics();
  pulseFns.forEach((fn) => fn(intensity));
}

export function registerSprout(fn: SproutFn): () => void {
  sproutFns.add(fn);
  return () => {
    sproutFns.delete(fn);
  };
}

export function replaySprout(): void {
  unfreezePhysics();
  sproutFns.forEach((fn) => fn());
}

let programmaticCamera = false;

export function setProgrammaticCamera(val: boolean): void {
  programmaticCamera = val;
}

export function isProgrammaticCameraActive(): boolean {
  return programmaticCamera;
}
