import { useCallback, useEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { prefersReducedMotion } from '@/lib/motion';
import {
  FOOTER_BAR_HEIGHT,
  HEADER_BAR_HEIGHT,
  readFooterBarHeight,
  readSettingsPanelWidth,
  readTimelineBarHeight,
} from '@/lib/panelLayout';

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Applies a frustum viewport offset to keep the projected tree centered inside the
 * unobstructed viewport area (clearing right-hand studio panels horizontally and
 * header + footer + timeline bars vertically on `/timeline`).
 */
export function CameraViewportOffset({
  viewMode,
  fov,
  disabled = false,
}: {
  viewMode: string;
  fov: number;
  disabled?: boolean;
}) {
  const { camera, size } = useThree();
  const [offsetWidth, setOffsetWidth] = useState(0);
  const [timelineHeight, setTimelineHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(FOOTER_BAR_HEIGHT);

  const currentOffsetRef = useRef(0);
  const startOffsetRef = useRef(0);
  const targetOffsetRef = useRef(0);
  const currentYRef = useRef(0);
  const startYRef = useRef(0);
  const targetYRef = useRef(0);
  const animStartTimeRef = useRef(0);
  const isAnimatingRef = useRef(false);
  const isResizingRef = useRef(false);
  const isVideoRenderRef = useRef(false);
  const [isVideoRendering, setIsVideoRendering] = useState(false);
  const appliedOffsetRef = useRef(-1);
  const appliedYRef = useRef(-1);
  const appliedSizeRef = useRef({ width: 0, height: 0 });

  const applyCameraOffset = useCallback(
    (
      cam: THREE.PerspectiveCamera | THREE.OrthographicCamera,
      width: number,
      height: number,
      curX: number,
      curY: number,
    ) => {
      if (
        (Math.abs(curX) > 0.5 || Math.abs(curY) > 0.5) &&
        width > curX * 2 + 20 &&
        height > Math.abs(curY) * 2 + 20 &&
        typeof cam.setViewOffset === 'function'
      ) {
        cam.setViewOffset(width, height, curX, curY, width, height);
      } else if (typeof cam.clearViewOffset === 'function') {
        cam.clearViewOffset();
      }
      if (typeof cam.updateProjectionMatrix === 'function') {
        cam.updateProjectionMatrix();
      }
      appliedOffsetRef.current = curX;
      appliedYRef.current = curY;
      appliedSizeRef.current.width = width;
      appliedSizeRef.current.height = height;
    },
    [],
  );

  useEffect(() => {
    setOffsetWidth(readSettingsPanelWidth());
    setTimelineHeight(readTimelineBarHeight());
    setFooterHeight(readFooterBarHeight());

    const handleLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ width?: number }>).detail;
      if (detail && typeof detail.width === 'number') {
        setOffsetWidth(detail.width);
      } else {
        setOffsetWidth(readSettingsPanelWidth());
      }
    };

    const handleTimelineLayout = (e: Event) => {
      const detail = (e as CustomEvent<{ height?: number }>).detail;
      if (detail && typeof detail.height === 'number') {
        setTimelineHeight(detail.height);
      } else {
        setTimelineHeight(readTimelineBarHeight());
      }
    };

    const handleResizing = (e: Event) => {
      const detail = (e as CustomEvent<{ resizing?: boolean }>).detail;
      isResizingRef.current = Boolean(detail?.resizing);
    };

    const handleVideoRender = (e: Event) => {
      const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
      isVideoRenderRef.current = active;
      setIsVideoRendering(active);
    };

    const handleChromeResize = (e: Event) => {
      const detail = (e as CustomEvent<{ footerHeight?: number }>).detail;
      if (detail && typeof detail.footerHeight === 'number' && Number.isFinite(detail.footerHeight)) {
        setFooterHeight(Math.max(0, detail.footerHeight));
      } else {
        setFooterHeight(readFooterBarHeight());
      }
    };

    window.addEventListener('starbloom:settingslayout', handleLayout);
    window.addEventListener('starbloom:panellayout', handleLayout);
    window.addEventListener('starbloom:timelinelayout', handleTimelineLayout);
    window.addEventListener('starbloom:chromeresize', handleChromeResize);
    window.addEventListener('starbloom:panelresizing', handleResizing);
    window.addEventListener('starbloom:videorendermode', handleVideoRender);
    return () => {
      window.removeEventListener('starbloom:settingslayout', handleLayout);
      window.removeEventListener('starbloom:panellayout', handleLayout);
      window.removeEventListener('starbloom:timelinelayout', handleTimelineLayout);
      window.removeEventListener('starbloom:chromeresize', handleChromeResize);
      window.removeEventListener('starbloom:panelresizing', handleResizing);
      window.removeEventListener('starbloom:videorendermode', handleVideoRender);
    };
  }, []);

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const effectiveDisabled = disabled || isVideoRendering;
  const targetX =
    !effectiveDisabled && offsetWidth > 0 && size.width > offsetWidth + 20 ? Math.round(offsetWidth / 2) : 0;
  const targetY =
    !effectiveDisabled && size.height > HEADER_BAR_HEIGHT + footerHeight + timelineHeight + 40
      ? Math.round((footerHeight + timelineHeight - HEADER_BAR_HEIGHT) / 2)
      : 0;

  useEffect(() => {
    if (effectiveDisabled) {
      currentOffsetRef.current = 0;
      currentYRef.current = 0;
      targetOffsetRef.current = 0;
      targetYRef.current = 0;
      isAnimatingRef.current = false;
      if (camera) {
        applyCameraOffset(camera as THREE.PerspectiveCamera | THREE.OrthographicCamera, size.width, size.height, 0, 0);
      }
      return;
    }

    if (Math.abs(targetOffsetRef.current - targetX) > 0.5 || Math.abs(targetYRef.current - targetY) > 0.5) {
      startOffsetRef.current = currentOffsetRef.current;
      targetOffsetRef.current = targetX;
      startYRef.current = currentYRef.current;
      targetYRef.current = targetY;

      if (isResizingRef.current || prefersReducedMotion()) {
        currentOffsetRef.current = targetX;
        currentYRef.current = targetY;
        isAnimatingRef.current = false;
        if (camera) {
          applyCameraOffset(
            camera as THREE.PerspectiveCamera | THREE.OrthographicCamera,
            size.width,
            size.height,
            targetX,
            targetY,
          );
        }
      } else {
        animStartTimeRef.current = performance.now();
        isAnimatingRef.current = true;
      }
    }
  }, [
    offsetWidth,
    timelineHeight,
    effectiveDisabled,
    targetX,
    targetY,
    size.width,
    size.height,
    camera,
    applyCameraOffset,
  ]);

  useFrame(() => {
    if (!camera) return;
    const anyCam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;

    if (disabledRef.current || isVideoRenderRef.current) {
      currentOffsetRef.current = 0;
      currentYRef.current = 0;
      isAnimatingRef.current = false;
      if (
        Math.abs(appliedOffsetRef.current) > 0.01 ||
        Math.abs(appliedYRef.current) > 0.01 ||
        appliedSizeRef.current.width !== size.width ||
        appliedSizeRef.current.height !== size.height
      ) {
        applyCameraOffset(anyCam, size.width, size.height, 0, 0);
      }
      return;
    }

    if (isResizingRef.current) {
      currentOffsetRef.current = targetOffsetRef.current;
      currentYRef.current = targetYRef.current;
      isAnimatingRef.current = false;
    } else if (isAnimatingRef.current) {
      const elapsed = (performance.now() - animStartTimeRef.current) / 1000;
      const duration = 0.55;

      if (elapsed >= duration) {
        currentOffsetRef.current = targetOffsetRef.current;
        currentYRef.current = targetYRef.current;
        isAnimatingRef.current = false;
      } else {
        const progress = Math.max(0, Math.min(1, elapsed / duration));
        const eased = easeInOutCubic(progress);
        currentOffsetRef.current = startOffsetRef.current + (targetOffsetRef.current - startOffsetRef.current) * eased;
        currentYRef.current = startYRef.current + (targetYRef.current - startYRef.current) * eased;
      }
    }

    const curX = currentOffsetRef.current;
    const curY = currentYRef.current;
    if (
      Math.abs(appliedOffsetRef.current - curX) > 0.01 ||
      Math.abs(appliedYRef.current - curY) > 0.01 ||
      appliedSizeRef.current.width !== size.width ||
      appliedSizeRef.current.height !== size.height
    ) {
      applyCameraOffset(anyCam, size.width, size.height, curX, curY);
    }
  });

  useEffect(() => {
    if (!camera) return;
    const anyCam = camera as THREE.PerspectiveCamera | THREE.OrthographicCamera;
    applyCameraOffset(anyCam, size.width, size.height, currentOffsetRef.current, currentYRef.current);
  }, [camera, size.width, size.height, viewMode, fov, applyCameraOffset]);

  return null;
}
