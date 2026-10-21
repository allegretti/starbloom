// Shared control channel between the force layout (Tree) and the camera
// controls (Scene): when the layout settles, physics freezes to save CPU;
// any user orbit interaction wakes it back up.

type UnfreezeFn = () => void;

const unfreezeFns = new Set<UnfreezeFn>();

export function registerUnfreeze(fn: UnfreezeFn): () => void {
  unfreezeFns.add(fn);
  return () => {
    unfreezeFns.delete(fn);
  };
}

export function unfreezePhysics(): void {
  unfreezeFns.forEach((fn) => fn());
}

let programmaticCamera = false;

export function setProgrammaticCamera(val: boolean): void {
  programmaticCamera = val;
}

export function isProgrammaticCameraActive(): boolean {
  return programmaticCamera;
}

