import { useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { ColorTheme } from '../types';
import { useFrame } from '@react-three/fiber';
import { ReactNode } from 'react';

interface IconAnimationConfig {
  hoverScale?: number;
  clickScale?: number;
  duration?: number;
}

interface IconBaseProps {
  theme: ColorTheme;
  position?: [number, number, number];
  scale?: number;
  onClick?: () => void;
  animation?: IconAnimationConfig;
  children?: ReactNode;
}

export default function IconBase({
  theme,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  animation = {},
  children,
}: IconBaseProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [, setClicked] = useState(false);

  const hoverScaleRef = useRef(1);
  const targetHoverScaleRef = useRef(animation.hoverScale ?? 1.05);
  const targetClickScaleRef = useRef(animation.clickScale ?? 1.1);

  // Animation loop - smooth lerp every frame (matching PackageJsonIcon pattern)
  useFrame(({ clock }) => {
    // Hover scale - lerp towards target when hovered, back to 1 when not
    const targetScale = hovered ? targetHoverScaleRef.current : 1;
    hoverScaleRef.current = THREE.MathUtils.lerp(hoverScaleRef.current, targetScale, 0.1);

    if (groupRef.current) {
      groupRef.current.scale.setScalar(hoverScaleRef.current * scale);
    }
  });

  // Click animation - quick pop
  const handlePointerOver = () => {
    setHovered(true);
    if (onClick) setClicked(true);
  };

  const handlePointerOut = () => {
    setHovered(false);
    setClicked(false);
  };

  // Reset click scale after brief delay
  useEffect(() => {
    if (setClicked) {
      const timeout = setTimeout(() => {
        setClicked(false);
      }, animation.duration ?? 150);
      return () => clearTimeout(timeout);
    }
  }, [setClicked, animation.duration]);

  const handleClick = () => {
    if (onClick) {
      onClick();
      if (targetClickScaleRef.current) {
        groupRef.current?.scale.setScalar(targetClickScaleRef.current * scale);
        setTimeout(() => {
          // Scale will naturally lerp back via useFrame
        }, 100);
      }
    }
  };

  return (
    <group
      ref={groupRef}
      position={position}
      scale={scale}
      {...(onClick
        ? {
            onPointerOver: handlePointerOver,
            onPointerOut: handlePointerOut,
            onClick: handleClick,
          }
        : undefined)}>
      {children}
    </group>
  );
}

export { IconBase };
