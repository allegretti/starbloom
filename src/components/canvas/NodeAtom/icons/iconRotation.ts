/**
 * Rotation state shared between the per-node `SvgIcon` and the instanced
 * renderer.
 *
 * Repeated icons start on the per-node path while the tree assembles and switch
 * to `InstancedIconMesh` once everything is settled. Without carrying the
 * accumulated angles across that hand-off every icon would snap back to its
 * initial rotation. `SvgIcon` writes the angles of the nodes it owns and the
 * instanced mesh seeds itself from the same entry.
 */
export interface IconRotation {
  x: number;
  y: number;
}

const rotations = new Map<string, IconRotation>();

export function getIconRotation(key: string): IconRotation | null {
  return rotations.get(key) ?? null;
}

export function setIconRotation(key: string, x: number, y: number): void {
  const current = rotations.get(key);
  if (current) {
    current.x = x;
    current.y = y;
    return;
  }
  rotations.set(key, { x, y });
}
