import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { GridMode } from '@/context/SettingsContext';
import type { SurfaceMode } from '@/lib/themeSurface';

export interface ReferenceGridProps {
  mode: GridMode;
  surfaceMode: SurfaceMode;
}

const VERTEX_SHADER = `
  varying vec2 vLocalPos;
  void main() {
    vLocalPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uCellSize;
  uniform float uSectionSize;
  uniform float uFadeRadius;
  uniform float uOpacity;
  uniform vec3 uCellColor;
  uniform vec3 uSectionColor;

  varying vec2 vLocalPos;

  float gridFactor(vec2 coord, float size) {
    vec2 scaled = coord / size;
    vec2 deriv = max(fwidth(scaled), vec2(0.0001));
    vec2 grid = abs(fract(scaled - 0.5) - 0.5) / deriv;
    float line = min(grid.x, grid.y);
    return 1.0 - min(line, 1.0);
  }

  void main() {
    float cell = gridFactor(vLocalPos, uCellSize);
    float section = gridFactor(vLocalPos, uSectionSize);
    float fade = smoothstep(uFadeRadius, uFadeRadius * 0.18, length(vLocalPos));

    vec3 color = mix(uCellColor, uSectionColor, section);
    float alpha = max(cell * 0.48, section) * fade * uOpacity;
    if (alpha <= 0.002) discard;

    gl_FragColor = vec4(color, alpha);
  }
`;

const noopRaycast = () => {};

function createGridMaterial(fadeRadius: number, surfaceMode: SurfaceMode): THREE.ShaderMaterial {
  const isLight = surfaceMode === 'light';
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    extensions: { derivatives: true },
    uniforms: {
      uCellSize: { value: 6 },
      uSectionSize: { value: 30 },
      uFadeRadius: { value: fadeRadius },
      uOpacity: { value: isLight ? 0.55 : 0.45 },
      uCellColor: { value: new THREE.Color(isLight ? '#94a3b8' : '#334155') },
      uSectionColor: { value: new THREE.Color(isLight ? '#64748b' : '#475569') },
    },
  });
}

function updateGridMaterialSurface(material: THREE.ShaderMaterial, surfaceMode: SurfaceMode): void {
  const isLight = surfaceMode === 'light';
  const uniforms = material.uniforms as {
    uOpacity: { value: number };
    uCellColor: { value: THREE.Color };
    uSectionColor: { value: THREE.Color };
  };
  uniforms.uOpacity.value = isLight ? 0.55 : 0.45;
  uniforms.uCellColor.value.set(isLight ? '#94a3b8' : '#334155');
  uniforms.uSectionColor.value.set(isLight ? '#64748b' : '#475569');
}

/**
 * Optional 3D spatial reference grid (`floor` or surrounding `room` walls)
 * rendered with screen-space derivative antialiasing and smooth radial edge fade.
 */
export function ReferenceGrid({ mode, surfaceMode }: ReferenceGridProps) {
  const floorGeometry = useMemo(() => new THREE.PlaneGeometry(800, 800), []);
  const wallGeometry = useMemo(() => new THREE.PlaneGeometry(440, 336), []);
  const floorMaterial = useMemo(() => createGridMaterial(380, surfaceMode), []); // eslint-disable-line react-hooks/exhaustive-deps
  const wallMaterial = useMemo(() => createGridMaterial(220, surfaceMode), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    updateGridMaterialSurface(floorMaterial, surfaceMode);
    updateGridMaterialSurface(wallMaterial, surfaceMode);
  }, [floorMaterial, wallMaterial, surfaceMode]);

  useEffect(
    () => () => {
      floorGeometry.dispose();
      wallGeometry.dispose();
      floorMaterial.dispose();
      wallMaterial.dispose();
    },
    [floorGeometry, wallGeometry, floorMaterial, wallMaterial],
  );

  if (mode === 'off') return null;

  return (
    <group name='reference-grid'>
      <mesh
        name='reference-grid-floor'
        geometry={floorGeometry}
        material={floorMaterial}
        position={[0, -28, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        raycast={noopRaycast}
      />
      {mode === 'room' && (
        <>
          <mesh
            name='reference-grid-wall-back'
            geometry={wallGeometry}
            material={wallMaterial}
            position={[0, 140, -220]}
            raycast={noopRaycast}
          />
          <mesh
            name='reference-grid-wall-front'
            geometry={wallGeometry}
            material={wallMaterial}
            position={[0, 140, 220]}
            rotation={[0, Math.PI, 0]}
            raycast={noopRaycast}
          />
          <mesh
            name='reference-grid-wall-left'
            geometry={wallGeometry}
            material={wallMaterial}
            position={[-220, 140, 0]}
            rotation={[0, Math.PI / 2, 0]}
            raycast={noopRaycast}
          />
          <mesh
            name='reference-grid-wall-right'
            geometry={wallGeometry}
            material={wallMaterial}
            position={[220, 140, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            raycast={noopRaycast}
          />
        </>
      )}
    </group>
  );
}

export default ReferenceGrid;
