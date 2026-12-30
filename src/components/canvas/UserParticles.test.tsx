import ReactThreeTestRenderer from '@react-three/test-renderer';
import { useThree } from '@react-three/fiber';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { forwardRef, useEffect } from 'react';
import {
  AVATAR_TRAIL_LENGTH,
  UserParticles,
  clearAvatarTextureCache,
  enforceTextOverlayMaterial,
  getCachedAvatarTexture,
  setCachedAvatarTexture,
} from './UserParticles';

vi.mock('@react-three/drei', async () => {
  const actual = await vi.importActual<typeof import('@react-three/drei')>('@react-three/drei');
  const Text = forwardRef<THREE.Mesh, Record<string, unknown>>(function Text(props, ref) {
    return <mesh ref={ref} name='text-mesh' userData={props} />;
  });
  const Billboard = ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
    <group name='billboard' userData={props}>
      {children}
    </group>
  );
  return { ...actual, Text, Billboard };
});

describe('UserParticles', () => {
  it('renders nothing when no author is supplied', async () => {
    const renderer = await ReactThreeTestRenderer.create(<UserParticles author={null} />);
    await renderer.advanceFrames(2, 0.016);

    const group = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    expect(group).toBeDefined();
    expect(group?.children.length).toBe(0);

    await renderer.unmount();
  });

  it('renders author entity with core, ring, and initials when author is passed', async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles author={{ name: 'Daniel Allegretti', email: 'daniel@example.com' }} />,
    );
    await renderer.advanceFrames(3, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });

    expect(meshes.length).toBeGreaterThanOrEqual(2); // Sphere + ring + text mesh

    await renderer.unmount();
  });

  it('renders laser beam towards target node positions during commit activity', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('package.json', new THREE.Vector3(5, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles author={{ name: 'Linus Torvalds' }} targetNodeIds={['package.json']} positions={positions} />,
    );

    // Advance 5 frames to simulate swooping and beam emission
    await renderer.advanceFrames(5, 0.016);

    const meshes: THREE.Mesh[] = [];
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshes.push(obj as THREE.Mesh);
      }
    });

    // Beam geometry is a cylinder
    const cylinderMesh = meshes.find((m) => m.geometry && m.geometry.type === 'CylinderGeometry');
    expect(cylinderMesh).toBeDefined();

    await renderer.unmount();
  });

  it('preserves multiple authors across consecutive commits', async () => {
    const renderer = await ReactThreeTestRenderer.create(<UserParticles author={{ name: 'Author One' }} />);
    await renderer.advanceFrames(2, 0.016);

    await renderer.update(<UserParticles author={{ name: 'Author Two' }} />);
    await renderer.advanceFrames(2, 0.016);

    const group = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    expect(group).toBeDefined();
    // Both authors should be maintained in orbit
    expect(group?.children.length).toBe(2);

    await renderer.unmount();
  });

  it('emits green, yellow, and red laser beams simultaneously for added, modified, and removed targetActions', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('src/newFile.ts', new THREE.Vector3(4, 1, 0));
    positions.set('src/editedFile.ts', new THREE.Vector3(0, 2, 4));
    positions.set('src/deletedFile.ts', new THREE.Vector3(-4, 1, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'allegretti', email: 'dan.allegretti@gmail.com' }}
        targetActions={[
          { id: 'src/newFile.ts', type: 'added' },
          { id: 'src/editedFile.ts', type: 'modified' },
          { id: 'src/deletedFile.ts', type: 'removed' },
        ]}
        positions={positions}
      />,
    );

    await renderer.advanceFrames(4, 0.016);

    const addedBeam = renderer.scene.findByProps({ name: 'laser-added' });
    const modifiedBeam = renderer.scene.findByProps({ name: 'laser-modified' });
    const removedBeam = renderer.scene.findByProps({ name: 'laser-removed' });

    expect(addedBeam).toBeDefined();
    expect(modifiedBeam).toBeDefined();
    expect(removedBeam).toBeDefined();

    const addedMat = (addedBeam.instance as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const modifiedMat = (modifiedBeam.instance as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const removedMat = (removedBeam.instance as THREE.Mesh).material as THREE.MeshBasicMaterial;

    expect('#' + addedMat.color.getHexString()).toBe('#10b981');
    expect('#' + modifiedMat.color.getHexString()).toBe('#f59e0b');
    expect('#' + removedMat.color.getHexString()).toBe('#ef4444');

    await renderer.unmount();
  });

  it('accepts playback speed multiplier for dynamic beam timing', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('test.ts', new THREE.Vector3(2, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles author={{ name: 'Speed Tester' }} targetNodeIds={['test.ts']} positions={positions} speed={10} />,
    );

    await renderer.advanceFrames(2, 0.005);
    const beam = renderer.scene.findByProps({ name: 'laser-modified' });
    expect(beam).toBeDefined();

    await renderer.unmount();
  });

  it('keeps laser beam visible for its full real-time beamDuration regardless of high speed (100x)', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('src/app.ts', new THREE.Vector3(8, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Fast Replay' }}
        targetActions={[{ id: 'src/app.ts', type: 'added' }]}
        positions={positions}
        speed={100}
        beamDuration={1.8}
      />,
    );

    // Advance 0.5s in real wall-clock time (10 frames * 0.05s) — beam must remain visible despite 100x speed
    await renderer.advanceFrames(10, 0.05);
    const beamMid = renderer.scene.findByProps({ name: 'laser-added' });
    expect((beamMid.instance as THREE.Mesh).visible).toBe(true);

    // Advance past 1.8s total real time (30 more frames * 0.05s = 2.0s total)
    await renderer.advanceFrames(30, 0.05);
    expect((beamMid.instance as THREE.Mesh).visible).toBe(false);

    await renderer.unmount();
  });

  it('preserves commit-1 laser beam across commit-2 while spawning new commit beam', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('node-a', new THREE.Vector3(6, 0, 0));
    positions.set('node-b', new THREE.Vector3(-6, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Alice' }}
        targetActions={[{ id: 'node-a', type: 'added' }]}
        positions={positions}
        speed={20}
        beamDuration={1.8}
      />,
    );

    await renderer.advanceFrames(5, 0.06); // 0.3s
    const commit1Beam = renderer.scene.findByProps({ name: 'laser-added' });
    expect((commit1Beam.instance as THREE.Mesh).visible).toBe(true);

    // Next commit touches a different file 300ms later
    await renderer.update(
      <UserParticles
        author={{ name: 'Alice' }}
        targetActions={[{ id: 'node-b', type: 'modified' }]}
        positions={positions}
        speed={20}
        beamDuration={1.8}
      />,
    );

    await renderer.advanceFrames(5, 0.06); // commit-1 beam at 0.6s (< 1.8s), commit-2 beam at 0.3s
    const addedBeam = renderer.scene.findByProps({ name: 'laser-added' });
    const modifiedBeam = renderer.scene.findByProps({ name: 'laser-modified' });
    expect((addedBeam.instance as THREE.Mesh).visible).toBe(true);
    expect((modifiedBeam.instance as THREE.Mesh).visible).toBe(true);

    await renderer.unmount();
  });

  it('converges avatar to a lateral vantage point with >= 3.0 clearance from target nodes', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('root', new THREE.Vector3(0, 0, 0));
    positions.set('t1', new THREE.Vector3(12, 0, 0));
    positions.set('t2', new THREE.Vector3(13, 1, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Alice' }}
        targetActions={[
          { id: 't1', type: 'modified' },
          { id: 't2', type: 'added' },
        ]}
        positions={positions}
      />,
    );

    // Let camera default position and SmoothDamp settle
    await renderer.advanceFrames(60, 0.033);

    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const authorWrapper = particlesGroup?.children.find((c) => c.name === 'author-Alice');
    const entityGroup = authorWrapper?.children[0];
    expect(entityGroup).toBeDefined();

    const avatarPos = entityGroup!.position;
    expect(avatarPos.distanceTo(positions.get('t1')!)).toBeGreaterThanOrEqual(3.0);
    expect(avatarPos.distanceTo(positions.get('t2')!)).toBeGreaterThanOrEqual(3.0);

    await renderer.unmount();
  });

  it('maintains constant 2D apparent screen-space size regardless of camera distance or treeScale', async () => {
    const CameraController = ({ camPos }: { camPos: [number, number, number] }) => {
      const { camera } = useThree();
      useEffect(() => {
        camera.position.set(camPos[0], camPos[1], camPos[2]);
        camera.lookAt(0, 0, 0);
      }, [camera, camPos]);
      return null;
    };

    const positions = new Map<string, THREE.Vector3>();
    positions.set('n1', new THREE.Vector3(0, 0, 0));

    const nearCam: [number, number, number] = [0, 0, 20];
    const farCam: [number, number, number] = [0, 0, 80];

    const renderer = await ReactThreeTestRenderer.create(
      <>
        <CameraController camPos={nearCam} />
        <UserParticles
          author={{ name: 'Alice' }}
          targetActions={[{ id: 'n1', type: 'modified' }]}
          positions={positions}
        />
      </>,
    );

    await renderer.advanceFrames(10, 0.033);
    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const entityGroup = particlesGroup?.children.find((c) => c.name === 'author-Alice')?.children[0];
    expect(entityGroup).toBeDefined();

    const posNear = entityGroup!.position.clone();
    const distNear = posNear.distanceTo(new THREE.Vector3(...nearCam));
    const scaleNear = entityGroup!.scale.x;

    await renderer.update(
      <>
        <CameraController camPos={farCam} />
        <UserParticles
          author={{ name: 'Alice' }}
          targetActions={[{ id: 'n1', type: 'modified' }]}
          positions={positions}
        />
      </>,
    );
    await renderer.advanceFrames(10, 0.033);

    const posFar = entityGroup!.position.clone();
    const distFar = posFar.distanceTo(new THREE.Vector3(...farCam));
    const scaleFar = entityGroup!.scale.x;

    // Apparent screen ratio (worldScale / cameraDistance) stays constant near vs far
    expect(scaleFar).toBeGreaterThan(scaleNear * 2.0);
    expect(scaleNear / distNear).toBeCloseTo(scaleFar / distFar, 3);

    // Compensates inversely for parent treeScale so world avatar size remains unchanged
    await renderer.update(
      <>
        <CameraController camPos={farCam} />
        <UserParticles
          author={{ name: 'Alice' }}
          targetActions={[{ id: 'n1', type: 'modified' }]}
          positions={positions}
          treeScale={0.5}
        />
      </>,
    );
    await renderer.advanceFrames(2, 0.033);
    expect(entityGroup!.scale.x).toBeCloseTo(scaleFar * 2, 2);

    await renderer.unmount();
  });

  it('renders author avatar with unlit flat 2D materials (toneMapped: false, depthTest: false, depthWrite: false)', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('n1', new THREE.Vector3(6, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles author={{ name: 'Alice' }} targetActions={[{ id: 'n1', type: 'added' }]} positions={positions} />,
    );
    await renderer.advanceFrames(5, 0.033);

    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const entityGroup = particlesGroup?.children.find((c) => c.name === 'author-Alice')?.children[0];
    expect(entityGroup).toBeDefined();

    const avatarDiscMeshes: THREE.Mesh[] = [];
    const textMeshes: THREE.Mesh[] = [];
    entityGroup!.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.name === 'text-mesh') {
          textMeshes.push(m);
        } else {
          avatarDiscMeshes.push(m);
        }
      }
    });

    expect(avatarDiscMeshes.length).toBeGreaterThanOrEqual(3);
    for (const m of avatarDiscMeshes) {
      expect(m.geometry).not.toBeInstanceOf(THREE.SphereGeometry);
      const mat = m.material as THREE.MeshBasicMaterial;
      expect(mat.toneMapped).toBe(false);
      expect(mat.depthTest).toBe(false);
      expect(mat.depthWrite).toBe(false);
      expect(m.renderOrder).toBeGreaterThanOrEqual(20);
    }

    expect(textMeshes.length).toBe(2);
    for (const tm of textMeshes) {
      expect(tm.userData['material-toneMapped']).toBe(false);
      expect(tm.userData['material-depthTest']).toBe(false);
      expect(tm.userData['material-depthWrite']).toBe(false);
      expect(tm.userData['renderOrder']).toBe(23);
    }

    // Lasers and impact shockwaves stay strictly above node plates (10..12) and below avatars (20..23)
    const authorGroup = particlesGroup?.children.find((c) => c.name === 'author-Alice');
    authorGroup?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && (obj.name.startsWith('laser-') || obj.name.startsWith('laser-core-'))) {
        const mesh = obj as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        expect(mat.depthTest).toBe(false);
        expect(mat.depthWrite).toBe(false);
        expect(mesh.renderOrder).toBe(15);
      }
    });

    await renderer.unmount();
  });

  it('clamps avatar inside visible viewport bounds even when target nodes are off-screen', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('far-node', new THREE.Vector3(250, 0, 0));

    let activeCam: THREE.Camera | null = null;
    const CamSpy = () => {
      const { camera } = useThree();
      activeCam = camera;
      return null;
    };

    const renderer = await ReactThreeTestRenderer.create(
      <>
        <CamSpy />
        <UserParticles
          author={{ name: 'Alice' }}
          targetActions={[{ id: 'far-node', type: 'modified' }]}
          positions={positions}
        />
      </>,
    );

    await renderer.advanceFrames(30, 0.033);
    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const entityGroup = particlesGroup?.children.find((c) => c.name === 'author-Alice')?.children[0];
    expect(entityGroup).toBeDefined();
    expect(activeCam).not.toBeNull();

    const projected = entityGroup!.position.clone().project(activeCam!);
    expect(Math.abs(projected.x)).toBeLessThanOrEqual(0.85);
    expect(projected.y).toBeGreaterThanOrEqual(-0.76);
    expect(projected.y).toBeLessThanOrEqual(0.85);

    await renderer.unmount();
  });

  it('spawns and activates all simultaneous authors passed via authors prop', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('n1', new THREE.Vector3(4, 0, 0));
    positions.set('n2', new THREE.Vector3(6, 2, 0));
    positions.set('n3', new THREE.Vector3(2, -2, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        authors={[
          { name: 'Alice', email: 'alice@example.com' },
          { name: 'Bob', email: 'bob@example.com' },
          { name: 'Carol', email: 'carol@example.com' },
        ]}
        targetActions={[
          { id: 'n1', type: 'added' },
          { id: 'n2', type: 'modified' },
          { id: 'n3', type: 'removed' },
        ]}
        positions={positions}
      />,
    );
    await renderer.advanceFrames(3, 0.033);

    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    expect(particlesGroup).toBeDefined();
    expect(particlesGroup?.children.find((c) => c.name === 'author-Alice')).toBeDefined();
    expect(particlesGroup?.children.find((c) => c.name === 'author-Bob')).toBeDefined();
    expect(particlesGroup?.children.find((c) => c.name === 'author-Carol')).toBeDefined();

    await renderer.unmount();
  });

  it('assigns non-overlapping renderOrder bands per author so overlapping avatars do not interleave layers', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('n1', new THREE.Vector3(0, 0, 0));
    positions.set('n2', new THREE.Vector3(0, 0, -10));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        authors={[
          { name: 'Alice', email: 'alice@example.com' },
          { name: 'Bob', email: 'bob@example.com' },
        ]}
        targetActions={[
          { id: 'n1', type: 'added' },
          { id: 'n2', type: 'modified' },
        ]}
        positions={positions}
      />,
    );
    await renderer.advanceFrames(4, 0.033);

    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const getOrders = (name: string): number[] => {
      const entity = particlesGroup?.children.find((c) => c.name === `author-${name}`)?.children[0];
      const orders: number[] = [];
      entity?.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          orders.push((obj as THREE.Mesh).renderOrder);
        }
      });
      return orders;
    };

    const aliceOrders = getOrders('Alice');
    const bobOrders = getOrders('Bob');
    expect(aliceOrders.length).toBeGreaterThan(0);
    expect(bobOrders.length).toBeGreaterThan(0);

    const aliceMin = Math.min(...aliceOrders);
    const aliceMax = Math.max(...aliceOrders);
    const bobMin = Math.min(...bobOrders);
    const bobMax = Math.max(...bobOrders);

    // The two authors' renderOrder bands must never overlap
    expect(aliceMin > bobMax || bobMin > aliceMax).toBe(true);

    await renderer.unmount();
  });

  it('fades out the last commit author after idle period ends', async () => {
    const positions = new Map<string, THREE.Vector3>();
    positions.set('n1', new THREE.Vector3(4, 0, 0));

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'FinalAuthor' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
      />,
    );

    // Within active/hold window (< 4.0s idle): visible
    await renderer.advanceFrames(20, 0.05);
    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const entityGroup = particlesGroup?.children.find((c) => c.name === 'author-FinalAuthor')?.children[0];
    expect(entityGroup).toBeDefined();
    expect(entityGroup!.visible).toBe(true);

    // Advance past 4.0s idle + 2.0s fadeout = 6.5s total without new commits
    await renderer.advanceFrames(115, 0.05);
    expect(entityGroup!.visible).toBe(false);

    await renderer.unmount();
  });

  it('evicts least-recently-used avatar textures and disposes them when exceeding cache cap', () => {
    clearAvatarTextureCache();
    const t1 = new THREE.Texture();
    const t2 = new THREE.Texture();
    const t3 = new THREE.Texture();
    const d1 = vi.spyOn(t1, 'dispose');
    const d2 = vi.spyOn(t2, 'dispose');
    const d3 = vi.spyOn(t3, 'dispose');

    setCachedAvatarTexture('https://example.com/1.png', t1, 2);
    setCachedAvatarTexture('https://example.com/2.png', t2, 2);
    // Touch t1 so t2 becomes least-recently-used
    expect(getCachedAvatarTexture('https://example.com/1.png')).toBe(t1);

    setCachedAvatarTexture('https://example.com/3.png', t3, 2);
    expect(d2).toHaveBeenCalledTimes(1);
    expect(d1).not.toHaveBeenCalled();
    expect(d3).not.toHaveBeenCalled();
    expect(getCachedAvatarTexture('https://example.com/2.png')).toBeUndefined();
    expect(getCachedAvatarTexture('https://example.com/1.png')).toBe(t1);
    expect(getCachedAvatarTexture('https://example.com/3.png')).toBe(t3);

    clearAvatarTextureCache();
    expect(d1).toHaveBeenCalledTimes(1);
    expect(d3).toHaveBeenCalledTimes(1);
  });

  it('skips remote TextureLoader requests when loadRemoteAvatars is false', async () => {
    clearAvatarTextureCache();
    const loadSpy = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(() => new THREE.Texture());
    try {
      const positions = new Map<string, THREE.Vector3>([['n1', new THREE.Vector3(2, 0, 0)]]);
      const renderer = await ReactThreeTestRenderer.create(
        <UserParticles
          author={{ name: 'allegretti', email: '12345+allegretti@users.noreply.github.com' }}
          targetActions={[{ id: 'n1', type: 'added' }]}
          positions={positions}
          loadRemoteAvatars={false}
        />,
      );
      await renderer.advanceFrames(5, 0.05);
      expect(loadSpy).not.toHaveBeenCalled();
      await renderer.unmount();
    } finally {
      loadSpy.mockRestore();
    }
  });

  it('tracks active laser-linked node IDs in activeLaserNodeIdsRef across aging beams', async () => {
    const activeLaserNodeIdsRef = { current: new Set<string>() };
    const positions = new Map<string, THREE.Vector3>([
      ['src/first.ts', new THREE.Vector3(6, 0, 0)],
      ['src/second.ts', new THREE.Vector3(-8, 0, 0)],
    ]);

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Alice' }}
        targetActions={[{ id: 'src/first.ts', type: 'added' }]}
        positions={positions}
        beamDuration={1.5}
        activeLaserNodeIdsRef={activeLaserNodeIdsRef}
      />,
    );

    await renderer.advanceFrames(2, 0.05);
    expect(activeLaserNodeIdsRef.current.has('src/first.ts')).toBe(true);

    // Move to a new commit touching only src/second.ts; src/first.ts beam is still alive
    await renderer.update(
      <UserParticles
        author={{ name: 'Alice' }}
        targetActions={[{ id: 'src/second.ts', type: 'modified' }]}
        positions={positions}
        beamDuration={1.5}
        activeLaserNodeIdsRef={activeLaserNodeIdsRef}
      />,
    );
    await renderer.advanceFrames(2, 0.05);
    expect(activeLaserNodeIdsRef.current.has('src/first.ts')).toBe(true);
    expect(activeLaserNodeIdsRef.current.has('src/second.ts')).toBe(true);

    await renderer.unmount();
    expect(activeLaserNodeIdsRef.current.size).toBe(0);
  });

  it('renders an extended avatar motion trail with per-vertex color fade', async () => {
    expect(AVATAR_TRAIL_LENGTH).toBeGreaterThanOrEqual(36);
    const positions = new Map<string, THREE.Vector3>([['n1', new THREE.Vector3(6, 0, 0)]]);

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'TrailTester' }}
        targetActions={[{ id: 'n1', type: 'modified' }]}
        positions={positions}
      />,
    );

    await renderer.advanceFrames(4, 0.016);

    let trailPoints: THREE.Points | null = null;
    renderer.scene.instance.traverse((obj) => {
      if ((obj as THREE.Points).isPoints) {
        trailPoints = obj as THREE.Points;
      }
    });

    expect(trailPoints).not.toBeNull();
    const posAttr = trailPoints!.geometry.attributes['position'] as THREE.BufferAttribute;
    const colorAttr = trailPoints!.geometry.attributes['color'] as THREE.BufferAttribute;
    expect(posAttr.count).toBe(AVATAR_TRAIL_LENGTH);
    expect(colorAttr).toBeDefined();
    expect(colorAttr.count).toBe(AVATAR_TRAIL_LENGTH);
    expect((trailPoints!.material as THREE.PointsMaterial).vertexColors).toBe(true);

    await renderer.unmount();
  });

  it('keeps an author avatar visible past the idle period while present in upcomingAuthors', async () => {
    const positions = new Map<string, THREE.Vector3>([['n1', new THREE.Vector3(4, 0, 0)]]);

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Alice' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
        upcomingAuthors={['Alice']}
      />,
    );

    // Advance 10 seconds (well past 4s idle + 2s fadeout)
    await renderer.advanceFrames(200, 0.05);
    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const aliceEntity = particlesGroup?.children.find((c) => c.name === 'author-Alice')?.children[0];
    expect(aliceEntity).toBeDefined();
    expect(aliceEntity!.visible).toBe(true);

    // Once Alice has no commits left in the lookahead window (final commit / >10 gap), she fades out smoothly
    await renderer.update(
      <UserParticles
        author={{ name: 'Bob' }}
        targetActions={[{ id: 'n1', type: 'modified' }]}
        positions={positions}
        upcomingAuthors={[]}
      />,
    );
    await renderer.advanceFrames(15, 0.05);
    expect(aliceEntity!.visible).toBe(true); // Smoothly fading instead of popping out in 1 frame

    await renderer.advanceFrames(120, 0.05);
    expect(aliceEntity!.visible).toBe(false);

    await renderer.unmount();
  });

  it('fades out an author when excluded from upcomingAuthors while another upcoming author remains visible', async () => {
    const positions = new Map<string, THREE.Vector3>([['n1', new THREE.Vector3(4, 0, 0)]]);

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Alice' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
        upcomingAuthors={['Bob']}
      />,
    );

    await renderer.update(
      <UserParticles
        author={{ name: 'Bob' }}
        targetActions={[{ id: 'n1', type: 'modified' }]}
        positions={positions}
        upcomingAuthors={['Bob']}
      />,
    );

    await renderer.advanceFrames(140, 0.05);
    const particlesGroup = renderer.scene.instance.children.find((c) => c.name === 'user-particles');
    const aliceEntity = particlesGroup?.children.find((c) => c.name === 'author-Alice')?.children[0];
    const bobEntity = particlesGroup?.children.find((c) => c.name === 'author-Bob')?.children[0];
    expect(aliceEntity?.visible).toBe(false);
    expect(bobEntity?.visible).toBe(true);

    await renderer.unmount();
  });

  it('pauses beam aging while settling and respawns first-commit lasers when commitKey resets', async () => {
    const positions = new Map<string, THREE.Vector3>([['n1', new THREE.Vector3(6, 0, 0)]]);
    const activeLaserNodeIdsRef = { current: new Set<string>() };

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'Starter' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
        beamDuration={1.0}
        commitKey='sha-1:0'
        isSettling={true}
        settledVersion={0}
        activeLaserNodeIdsRef={activeLaserNodeIdsRef}
      />,
    );

    // Even after 2.5s while off-screen layout is settling, beams should not age out
    await renderer.advanceFrames(50, 0.05);

    // Reveal after settling completes
    await renderer.update(
      <UserParticles
        author={{ name: 'Starter' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
        beamDuration={1.0}
        commitKey='sha-1:0'
        isSettling={false}
        settledVersion={1}
        activeLaserNodeIdsRef={activeLaserNodeIdsRef}
      />,
    );

    await renderer.advanceFrames(2, 0.05);
    expect(activeLaserNodeIdsRef.current.has('n1')).toBe(true);

    // Wait past the 1.0s beam duration so beam expires
    await renderer.advanceFrames(25, 0.05);
    expect(activeLaserNodeIdsRef.current.has('n1')).toBe(false);

    // Restarting timeline with a new commitKey respawns lasers even for the same commit/author
    await renderer.update(
      <UserParticles
        author={{ name: 'Starter' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
        beamDuration={1.0}
        commitKey='sha-1:1'
        isSettling={false}
        settledVersion={1}
        activeLaserNodeIdsRef={activeLaserNodeIdsRef}
      />,
    );
    await renderer.advanceFrames(2, 0.05);
    expect(activeLaserNodeIdsRef.current.has('n1')).toBe(true);

    await renderer.unmount();
  });

  it('fades author name and initials opacity together with the avatar during fade-out', async () => {
    const positions = new Map<string, THREE.Vector3>([['n1', new THREE.Vector3(4, 0, 0)]]);

    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'FadeSyncAuthor' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
      />,
    );

    // Advance partway into the fade-out window (4.0s idle + 1.0s fade = 5.0s -> ~0.5 opacity)
    await renderer.advanceFrames(100, 0.05);

    const textMeshes: Array<THREE.Object3D & { fillOpacity?: number; outlineOpacity?: number }> = [];
    renderer.scene.instance.traverse((obj) => {
      if (obj.name === 'text-mesh') {
        textMeshes.push(obj as THREE.Object3D & { fillOpacity?: number; outlineOpacity?: number });
      }
    });

    expect(textMeshes.length).toBeGreaterThanOrEqual(2);
    for (const mesh of textMeshes) {
      expect(mesh.fillOpacity).toBeDefined();
      expect(mesh.fillOpacity!).toBeGreaterThan(0.1);
      expect(mesh.fillOpacity!).toBeLessThan(0.9);
      expect(mesh.outlineOpacity).toBeCloseTo(mesh.fillOpacity!, 3);
    }

    await renderer.unmount();
  });

  it('disables depthTest and depthWrite on every material when Troika uses an [outline, fill] array', async () => {
    const outlineMat = new THREE.MeshBasicMaterial({ transparent: false, depthTest: true, depthWrite: true });
    const fillMat = new THREE.MeshBasicMaterial({ transparent: false, depthTest: true, depthWrite: true });
    const fakeTroikaText: THREE.Mesh & { fillOpacity?: number; outlineOpacity?: number } = Object.assign(
      new THREE.Mesh(),
      {
        material: [outlineMat, fillMat],
        renderOrder: 0,
        frustumCulled: true,
      },
    );

    enforceTextOverlayMaterial(fakeTroikaText, 0.75);
    expect(fakeTroikaText.renderOrder).toBe(23);
    expect(fakeTroikaText.frustumCulled).toBe(false);
    expect(fakeTroikaText.fillOpacity).toBe(0.75);
    expect(fakeTroikaText.outlineOpacity).toBe(0.75);
    for (const mat of [outlineMat, fillMat]) {
      expect(mat.transparent).toBe(true);
      expect(mat.depthTest).toBe(false);
      expect(mat.depthWrite).toBe(false);
      expect(mat.opacity).toBe(0.75);
    }

    const positions = new Map<string, THREE.Vector3>([['n1', new THREE.Vector3(4, 0, 0)]]);
    const renderer = await ReactThreeTestRenderer.create(
      <UserParticles
        author={{ name: 'ArrayMatAuthor' }}
        targetActions={[{ id: 'n1', type: 'added' }]}
        positions={positions}
      />,
    );

    const injectedPairs: Array<[THREE.MeshBasicMaterial, THREE.MeshBasicMaterial]> = [];
    renderer.scene.instance.traverse((obj) => {
      if (obj.name === 'text-mesh') {
        const oMat = new THREE.MeshBasicMaterial({ transparent: false, depthTest: true, depthWrite: true });
        const fMat = new THREE.MeshBasicMaterial({ transparent: false, depthTest: true, depthWrite: true });
        (obj as THREE.Mesh).material = [oMat, fMat];
        injectedPairs.push([oMat, fMat]);
      }
    });

    await renderer.advanceFrames(2, 0.05);
    expect(injectedPairs.length).toBeGreaterThanOrEqual(2);
    for (const [oMat, fMat] of injectedPairs) {
      expect(oMat.depthTest).toBe(false);
      expect(oMat.depthWrite).toBe(false);
      expect(oMat.transparent).toBe(true);
      expect(fMat.depthTest).toBe(false);
      expect(fMat.depthWrite).toBe(false);
      expect(fMat.transparent).toBe(true);
    }

    await renderer.unmount();
  });
});
