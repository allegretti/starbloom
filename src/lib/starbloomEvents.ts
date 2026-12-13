import { useEffect, useRef } from 'react';

export interface FlyToNodeDetail {
  nodeId: string;
  nodeIds?: string[];
}

export type ViewportControlMode = 'rotate' | 'pan' | 'zoom';

export interface ViewportModeDetail {
  mode: ViewportControlMode;
}

/**
 * Typed wrapper around `window.dispatchEvent(new CustomEvent(...))`.
 *
 * Components talk to the canvas through `starbloom:*` events; this keeps the
 * dispatch boilerplate (and the SSR guard) in one place.
 */
export function emit<T = undefined>(name: string, detail?: T): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(detail === undefined ? new CustomEvent(name) : new CustomEvent<T>(name, { detail }));
}

/**
 * Subscribe to a `starbloom:*` event for the lifetime of the component.
 *
 * The handler always sees the latest props/state (it is read through a ref),
 * so callers do not need to re-subscribe on every render.
 */
export function useStarBloomEvent<T = unknown>(name: string, handler: (detail: T) => void): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    const listener = (event: Event) => handlerRef.current((event as CustomEvent<T>).detail);
    window.addEventListener(name, listener);
    return () => window.removeEventListener(name, listener);
  }, [name]);
}
