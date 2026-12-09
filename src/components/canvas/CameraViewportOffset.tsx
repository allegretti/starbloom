import { useCallback, useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '@/lib/motion';

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Applies a frustum viewport offset to shift the projected tree center clear of right-hand studio panels.
 */
export function CameraViewportOffset({ viewMode, fov }: { viewMode: string; fov: number }) {
  const { camera, size } = useThree();
  const [offsetWidth, setOffsetWidth] = useState(0);

  const currentOffsetRef = useRef(0);
  const startOffsetRef = useRef(0);
  const targetOffsetRef = useRef(0);
  const animStartTimeRef = useRef(0);
  const isAnimatingRef = useRef(false);
  const isResizingRef = useRef(false);
  const appliedOffsetRef = useRef(-1);
  const appliedSizeRef = useRef({ width: 0, height: 0 });

  const applyCameraOffset = useCallback(
    (cam: THREE.PerspectiveCamera | THREE.OrthographicCamera, width: number, height: number, cur: number) => {
      if (cur > 0.5 && width > cur * 2 + 20 && typeof cam.setViewOffset === 'function') {
        cam.setViewOffset(width, height, cur, 0, width, height);
      } else if (typeof cam.clearViewOffset === 'function') {
        cam.clearViewOffset();
      }
      if (typeof cam.updateProjectionMatrix === 'function') {
        cam.updateProjectionMatrix();
      }
      appliedOffsetRef.current = cur;
      appliedSizeRef.current.width = width;
      appliedSizeRef.current.height = height;
    },
    [],
  );

  useEffect(() => {
    const readCssVar = () => {
      if (typeof window === 'undefined') return 0;
      const val = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--grove-settings-width'));
      return Number.isFinite(val) && val > 0 ? val : 0;
    };
    setOffsetWidth(readCssVar());

    const handleLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ width?: number }>).detail;
      if (detail && typeof detail.width === 'number') {
        setOffsetWidth(detail.width);
      } else {
        setOffsetWidth(readCssVar());
      }
    };

    const handleResizing = (e: Event) => {
      const detail = (e as CustomEvent<{ resizing?: boolean }>).detail;
      isResizingRef.current = Boolean(detail?.resizing);
    };

    window.addEventListener('grove:settingslayout', handleLayout);
    window.addEventListener('grove:panellayout', handleLayout);
    window.addEventListener('grove:panelresizing', handleResizing);
    return () => {
      window.removeEventListener('grove:settingslayout', handleLayout);
      window.removeEventListener('grove:panellayout', handleLayout);
      window.removeEventListener('grove:panelresizing', handleResizing);
    };
  }, []);

  useEffect(() => {
    const target = offsetWidth > 0 && size.width > offsetWidth + 20 ? Math.round(offsetWidth / 2) : 0;

    if (Math.abs(targetOffsetRef.current - target) > 0.5) {
      startOffsetRef.current = currentOffsetRef.current;
      targetOffsetRef.current = target;

      if (isResizingRef.current || prefersReducedMotion()) {
        currentOffsetRef.current = target;
        isAnimatingRef.current = false;
        if (camera) {
          applyCameraOffset(
            camera as THREE.PerspectiveCamera | THREE.OrthographicCamera,
            size.width,
            size.height,
            target,
          );
        }
      } else {
        animStartTimeRef.current = performance.now();
        isAnimatingRef.current = true;
      }
    }
  }, [offsetWidth, size.width, size.height, camera, applyCameraOffset]);

  useFrame(() => {
    if (!camera) return;
    const anyCam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;

    if (isResizingRef.current) {
      currentOffsetRef.current = targetOffsetRef.current;
      isAnimatingRef.current = false;
    } else if (isAnimatingRef.current) {
      const elapsed = (performance.now() - animStartTimeRef.current) / 1000;
      const duration = 0.55;

      if (elapsed >= duration) {
        currentOffsetRef.current = targetOffsetRef.current;
        isAnimatingRef.current = false;
      } else {
        const progress = Math.max(0, Math.min(1, elapsed / duration));
        const eased = easeInOutCubic(progress);
        currentOffsetRef.current = startOffsetRef.current + (targetOffsetRef.current - startOffsetRef.current) * eased;
      }
    }

    const cur = currentOffsetRef.current;
    if (
      Math.abs(appliedOffsetRef.current - cur) > 0.01 ||
      appliedSizeRef.current.width !== size.width ||
      appliedSizeRef.current.height !== size.height
    ) {
      applyCameraOffset(anyCam, size.width, size.height, cur);
    }
  });

  useEffect(() => {
    if (!camera) return;
    const anyCam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    applyCameraOffset(anyCam, size.width, size.height, currentOffsetRef.current);
  }, [camera, size.width, size.height, viewMode, fov, applyCameraOffset]);

  return null;
}
