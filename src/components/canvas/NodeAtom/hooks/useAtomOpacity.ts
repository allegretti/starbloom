export function getBackPlateOpacity(yawDeg: number): number {
  const absYaw = Math.abs(yawDeg);
  
  // Back plate should be:
  // 0° (front): 0 (hidden)
  // 90° (side): 0.5
  // 180° (back): 1 (fully visible)
  if (absYaw >= 90) {
    // 90° to 180°: 0.5 to 1
    return 0.5 + (absYaw - 90) / 180;
  }
  // 0° to 90°: 0 to 0.5
  return absYaw / 180;
}

export function useAtomOpacity(yawDeg: number): number {
  const opacity = getBackPlateOpacity(yawDeg);
  return opacity;
}