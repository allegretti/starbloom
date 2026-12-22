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

export interface ProjectFramingSnapshot {
  centerX: number;
  centerY: number;
  centerZ: number;
  fitDistance: number;
  ready: boolean;
}

const latestProjectFraming: ProjectFramingSnapshot = {
  centerX: 0,
  centerY: 0,
  centerZ: 0,
  fitDistance: 25,
  ready: false,
};

/**
 * Records the latest world-space framing center and auto-fit distance computed
 * by `useTreeCamera` from active node positions (zero per-frame allocations).
 */
export function setLatestProjectFraming(centerX: number, centerY: number, centerZ: number, fitDistance: number): void {
  if (
    !Number.isFinite(centerX) ||
    !Number.isFinite(centerY) ||
    !Number.isFinite(centerZ) ||
    !Number.isFinite(fitDistance)
  ) {
    return;
  }
  latestProjectFraming.centerX = centerX;
  latestProjectFraming.centerY = centerY;
  latestProjectFraming.centerZ = centerZ;
  latestProjectFraming.fitDistance = Math.max(15, fitDistance);
  latestProjectFraming.ready = true;
}

export function getLatestProjectFraming(): Readonly<ProjectFramingSnapshot> {
  return latestProjectFraming;
}

export function resetLatestProjectFraming(): void {
  latestProjectFraming.centerX = 0;
  latestProjectFraming.centerY = 0;
  latestProjectFraming.centerZ = 0;
  latestProjectFraming.fitDistance = 25;
  latestProjectFraming.ready = false;
}

export interface VideoAssemblyHandlers {
  reset: (durationSec?: number) => void;
  step: (dtSec: number) => void;
  stop: () => void;
}

const assemblyHandlers = new Set<VideoAssemblyHandlers>();

export function registerAssemblyControl(handlers: VideoAssemblyHandlers): () => void {
  assemblyHandlers.add(handlers);
  return () => {
    assemblyHandlers.delete(handlers);
  };
}

export function startVideoProjectAssembly(durationSec?: number): void {
  assemblyHandlers.forEach((h) => h.reset(durationSec));
}

export function stepVideoProjectAssembly(dtSec: number): void {
  assemblyHandlers.forEach((h) => h.step(dtSec));
}

export function stopVideoProjectAssembly(): void {
  assemblyHandlers.forEach((h) => h.stop());
}

let projectPhysicsSettled = false;

export function setProjectPhysicsSettled(settled: boolean): void {
  projectPhysicsSettled = settled;
}

export function isProjectPhysicsSettled(): boolean {
  return projectPhysicsSettled;
}

let virtualClockActive = false;

export function setVirtualClockMode(active: boolean): void {
  virtualClockActive = active;
}

export function isVirtualClockMode(): boolean {
  return virtualClockActive;
}

export interface VirtualDiffPlaybackHandlers {
  reset: () => void;
  step: (dtSec: number) => void;
}

const diffPlaybackHandlers = new Set<VirtualDiffPlaybackHandlers>();

export function registerDiffPlaybackControl(handlers: VirtualDiffPlaybackHandlers): () => void {
  diffPlaybackHandlers.add(handlers);
  return () => {
    diffPlaybackHandlers.delete(handlers);
  };
}

export function resetVideoDiffPlayback(): void {
  diffPlaybackHandlers.forEach((h) => h.reset());
}

export function stepVideoDiffPlayback(dtSec: number): void {
  diffPlaybackHandlers.forEach((h) => h.step(dtSec));
}
