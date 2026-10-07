import { useState, useEffect } from 'react';

export function getBackPlateOpacity(yawDeg: number): number {
  const absYaw = Math.abs(yawDeg);
  
  if (absYaw >= 90) {
    const t = (absYaw - 90) / 90;
    const eased = t * (2 - t);
    return 1 - eased;
  }
  
  const t = absYaw / 90;
  return t * (2 - t);
}

export function useAtomOpacity(yawDeg: number): number {
  const [opacity, setOpacity] = useState(1);
  
  useEffect(() => {
    setOpacity(getBackPlateOpacity(yawDeg));
  }, [yawDeg]);
  
  return opacity;
}