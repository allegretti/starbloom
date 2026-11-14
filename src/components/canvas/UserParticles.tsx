import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Billboard, Text } from '@react-three/drei';
import { getAuthorColor, getAuthorInitials, getAuthorAvatarUrl } from '@/lib/authorColorMap';
import { prefersReducedMotion } from '@/lib/motion';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';

export type ActionType = 'added' | 'modified' | 'removed';

export interface TargetAction {
  id: string;
  type: ActionType;
}

export interface AuthorInfo {
  name: string;
  email?: string;
}

export interface UserParticlesProps {
  author?: AuthorInfo | null;
  targetNodeIds?: string[];
  targetActions?: TargetAction[];
  positions?: Map<string, THREE.Vector3>;
  /** Optional fallback action type when only targetNodeIds is provided ('added' | 'modified' | 'removed') */
  actionType?: ActionType;
  /** Playback speed factor to scale laser and shockwave timings */
  speed?: number;
}

export function getActionLaserColors(type: ActionType): { outer: string; inner: string } {
  if (type === 'added') {
    return { outer: '#10b981', inner: '#6ee7b7' }; // Gource Green (created file)
  }
  if (type === 'removed') {
    return { outer: '#ef4444', inner: '#fca5a5' }; // Gource Red (deleted file)
  }
  return { outer: '#f59e0b', inner: '#fde047' }; // Gource Yellow/Amber (modified file)
}

// Scratch objects for per-frame physics to guarantee ZERO allocations in useFrame
const scratchDir = new THREE.Vector3();
const scratchForce = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
const scratchMid = new THREE.Vector3();
const scratchCamDir = new THREE.Vector3();
const scratchDesired = new THREE.Vector3();
const upVector = new THREE.Vector3(0, 1, 0);

// Gource tuning parameters adapted to Node Grove scale
const GOURCE_ACTION_DIST = 5.5; // Sweet spot distance where author stops repelling
const GOURCE_PERSONAL_SPACE = 3.2; // Repulsion between authors
const GOURCE_MIN_TREE_RADIUS = 12.0; // Minimum distance from tree origin to prevent wandering inside graph
const GOURCE_MAX_INFLUENCE = 4; // Number of files influencing author flight simultaneously
const GOURCE_MAX_SPEED = 12.0;
const GOURCE_FRICTION = 2.4;
const GOURCE_IDLE_FADE_START = 4.0; // Seconds of idle before non-current authors fade
const GOURCE_IDLE_FADE_DURATION = 2.0; // Seconds to fade to 0 opacity

// Pre-allocated trail points count
const TRAIL_LENGTH = 14;

interface AuthorSlot {
  name: string;
  email?: string;
  color: string;
  initials: string;
  avatarUrl: string | null;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  accel: THREE.Vector3;
  activeActions: TargetAction[];
  isCurrentAuthor: boolean;
  idleTime: number;
  opacity: number;
  trailHistory: THREE.Vector3[];
  trailHead: number;
}

// Shared geometry singletons across all authors & frames
const sphereGeo = new THREE.SphereGeometry(0.55, 20, 20);
const coreGeo = new THREE.SphereGeometry(0.28, 12, 12);
const avatarBackdropGeo = new THREE.CircleGeometry(0.66, 32);
const avatarPhotoGeo = new THREE.CircleGeometry(0.6, 32);
const avatarRingGeo = new THREE.RingGeometry(0.62, 0.72, 32);
const shockwaveRingGeo = new THREE.RingGeometry(0.35, 0.95, 32);

// Laser beam geometries: outer glow cone + inner bright core cylinder
const taperedBeamGeo = new THREE.CylinderGeometry(0.035, 0.14, 1, 8, 1, true);
const coreBeamGeo = new THREE.CylinderGeometry(0.014, 0.045, 1, 6, 1, true);

// Shared avatar texture cache to prevent duplicate network downloads
const avatarTextureCache = new Map<string, THREE.Texture | null>();

function useAvatarTexture(url: string | null): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(() => {
    if (!url) return null;
    return avatarTextureCache.get(url) ?? null;
  });

  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }
    if (avatarTextureCache.has(url)) {
      setTexture(avatarTextureCache.get(url) ?? null);
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    let active = true;

    loader.load(
      url,
      (loaded) => {
        loaded.generateMipmaps = true;
        loaded.minFilter = THREE.LinearMipmapLinearFilter;
        avatarTextureCache.set(url, loaded);
        if (active) setTexture(loaded);
      },
      undefined,
      () => {
        // Fallback gracefully on 404 or CORS errors
        avatarTextureCache.set(url, null);
        if (active) setTexture(null);
      },
    );

    return () => {
      active = false;
    };
  }, [url]);

  return texture;
}

const EMPTY_TARGETS: string[] = [];
const EMPTY_ACTIONS: TargetAction[] = [];

export function UserParticles({
  author,
  targetNodeIds = EMPTY_TARGETS,
  targetActions = EMPTY_ACTIONS,
  positions,
  actionType = 'modified',
  speed = 1,
}: UserParticlesProps) {
  const authorsMapRef = useRef<Map<string, AuthorSlot>>(new Map());
  const [authorsList, setAuthorsList] = useState<AuthorSlot[]>([]);
  const [, setCommitTick] = useState(0);
  const reducedMotion = prefersReducedMotion();

  const authorName = author?.name?.trim() ?? '';
  const authorEmail = author?.email?.trim();

  const resolvedActions = useMemo<TargetAction[]>(() => {
    if (targetActions && targetActions.length > 0) {
      return targetActions.slice(0, 10);
    }
    if (targetNodeIds && targetNodeIds.length > 0) {
      return targetNodeIds.slice(0, 10).map((id) => ({ id, type: actionType }));
    }
    return EMPTY_ACTIONS;
  }, [targetActions, targetNodeIds, actionType]);

  const actionsKey = useMemo(() => resolvedActions.map((a) => `${a.id}:${a.type}`).join(','), [resolvedActions]);

  // Register / update author state when a commit arrives
  useEffect(() => {
    if (!authorName) return;

    // Mark all existing authors as non-current
    authorsMapRef.current.forEach((existing) => {
      existing.isCurrentAuthor = false;
    });

    // Compute target cluster centroid if positions are available so author spawns nearby in frame
    const computeSpawnNearCluster = (count: number): THREE.Vector3 => {
      const angle = (count * 137.5 * Math.PI) / 180;
      if (positions && resolvedActions.length > 0) {
        const centroid = new THREE.Vector3();
        let found = 0;
        for (let i = 0; i < Math.min(resolvedActions.length, 5); i++) {
          const p = positions.get(resolvedActions[i]!.id);
          if (p) {
            centroid.add(p);
            found++;
          }
        }
        if (found > 0) {
          centroid.divideScalar(found);
          return new THREE.Vector3(
            centroid.x + Math.cos(angle) * 5.0,
            centroid.y + 3.0,
            centroid.z + Math.sin(angle) * 5.0 + 3.5,
          );
        }
      }
      const radius = 8 + (count % 3) * 2.5;
      return new THREE.Vector3(Math.cos(angle) * radius, 3.0 + (count % 2) * 1.5, Math.sin(angle) * radius + 4.0);
    };

    let slot = authorsMapRef.current.get(authorName);
    if (!slot) {
      const count = authorsMapRef.current.size;
      const initialPos = computeSpawnNearCluster(count);

      // Pre-allocate trail history
      const trailHistory: THREE.Vector3[] = [];
      for (let i = 0; i < TRAIL_LENGTH; i++) {
        trailHistory.push(initialPos.clone());
      }

      slot = {
        name: authorName,
        email: authorEmail,
        color: getAuthorColor(authorName),
        initials: getAuthorInitials(authorName),
        avatarUrl: getAuthorAvatarUrl(authorEmail, authorName),
        pos: initialPos,
        vel: new THREE.Vector3(),
        accel: new THREE.Vector3(),
        activeActions: [],
        isCurrentAuthor: true,
        idleTime: 0,
        opacity: 1.0,
        trailHistory,
        trailHead: 0,
      };
      authorsMapRef.current.set(authorName, slot);
    } else {
      // Update email / avatarUrl if newly provided
      if (authorEmail && !slot.email) {
        slot.email = authorEmail;
      }
      if (!slot.avatarUrl) {
        slot.avatarUrl = getAuthorAvatarUrl(authorEmail ?? slot.email, authorName);
      }
    }

    // Reset idle timer and set current targets
    slot.isCurrentAuthor = true;
    slot.idleTime = 0;
    slot.opacity = 1.0;
    slot.activeActions = resolvedActions;

    setAuthorsList(Array.from(authorsMapRef.current.values()));
    setCommitTick((t) => t + 1);
  }, [authorName, authorEmail, actionsKey, resolvedActions, positions]);

  // Gource C++ Physics Loop (ActionDist, BeamDist, PersonalSpace, Friction & Idle Fade)
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const slots = authorsMapRef.current;
    if (slots.size === 0) return;

    const slotsArray = Array.from(slots.values());
    const camPos = state.camera.position;

    slots.forEach((slot) => {
      slot.idleTime += dt;

      // Keep the active commit's author always visible; fade out inactive historical authors
      if (!slot.isCurrentAuthor && slot.idleTime > GOURCE_IDLE_FADE_START) {
        const fadeElapsed = slot.idleTime - GOURCE_IDLE_FADE_START;
        slot.opacity = Math.max(0, 1.0 - fadeElapsed / GOURCE_IDLE_FADE_DURATION);
      } else {
        slot.opacity = 1.0;
      }

      if (reducedMotion || slot.opacity <= 0) return;

      slot.accel.set(0, 0, 0);

      // 1. Attraction and Repulsion to Active Targets (stays outside graph, biased towards camera)
      if (slot.activeActions.length > 0 && positions) {
        let influenceCount = 0;

        for (const action of slot.activeActions) {
          const targetPos = positions.get(action.id);
          if (!targetPos) continue;

          // Compute ideal vantage point: in front of target node facing the camera
          scratchCamDir.subVectors(camPos, targetPos);
          if (scratchCamDir.lengthSq() < 0.001) scratchCamDir.set(0, 1, 5);
          scratchCamDir.normalize();

          // Desired spot is outside the node, between the node and the camera, slightly elevated
          scratchDesired.copy(targetPos).addScaledVector(scratchCamDir, GOURCE_ACTION_DIST);
          scratchDesired.y += 1.8;

          scratchDir.subVectors(scratchDesired, slot.pos);
          const distToDesired = scratchDir.length();

          if (distToDesired > 0.001) {
            scratchDir.normalize();
            const springMag = Math.min(distToDesired * 5.8, 45.0);
            scratchForce.copy(scratchDir).multiplyScalar(springMag);
            slot.accel.add(scratchForce);
          }

          influenceCount++;
          if (influenceCount >= GOURCE_MAX_INFLUENCE) break;
        }
      }

      // 2. Repulsion from Graph Origin (keeps author strictly on outside perimeter of tree)
      const distFromCenter = Math.hypot(slot.pos.x, slot.pos.z);
      if (distFromCenter < GOURCE_MIN_TREE_RADIUS) {
        // Push outward away from center, with a bias towards camera
        scratchDir.set(slot.pos.x, 0.5, slot.pos.z);
        if (scratchDir.lengthSq() < 0.001) scratchDir.set(0, 0.5, 1);
        scratchDir.normalize();
        scratchDir.addScaledVector(camPos, 0.35).normalize();

        const pushMag = (GOURCE_MIN_TREE_RADIUS - distFromCenter) * 8.5;
        scratchForce.copy(scratchDir).multiplyScalar(pushMag);
        slot.accel.add(scratchForce);
      }

      // 3. Keep safe distance from camera so author doesn't clip into camera lens
      scratchDir.subVectors(slot.pos, camPos);
      const distToCam = scratchDir.length();
      if (distToCam > 0.001 && distToCam < 8.0) {
        scratchDir.normalize();
        scratchForce.copy(scratchDir).multiplyScalar((8.0 - distToCam) * 7.0);
        slot.accel.add(scratchForce);
      }

      // 4. Personal space repulsion between authors (Gource applyForceUser)
      for (const other of slotsArray) {
        if (other === slot || other.opacity <= 0) continue;
        scratchDir.subVectors(other.pos, slot.pos);
        const dist = scratchDir.length();
        if (dist > 0.001 && dist < GOURCE_PERSONAL_SPACE) {
          scratchDir.normalize();
          const repel = (GOURCE_PERSONAL_SPACE - dist) * 5.0;
          scratchForce.copy(scratchDir).multiplyScalar(-repel);
          slot.accel.add(scratchForce);
        }
      }

      // 5. Integrate Velocity & Position (Gource Pawn::logic)
      slot.vel.addScaledVector(slot.accel, dt);

      // Clamp max speed
      const speed = slot.vel.length();
      if (speed > GOURCE_MAX_SPEED) {
        slot.vel.multiplyScalar(GOURCE_MAX_SPEED / speed);
      }

      // Apply friction damping
      const damping = Math.max(0, 1.0 - GOURCE_FRICTION * dt);
      slot.vel.multiplyScalar(damping);

      // Advance position
      slot.pos.addScaledVector(slot.vel, dt);

      // 6. Update Trail Ring Buffer
      if (speed > 0.25) {
        slot.trailHead = (slot.trailHead + 1) % TRAIL_LENGTH;
        slot.trailHistory[slot.trailHead]?.copy(slot.pos);
      }
    });

    const evictionAge = GOURCE_IDLE_FADE_START + GOURCE_IDLE_FADE_DURATION + 2;
    let evicted = false;
    slots.forEach((s, authorKey) => {
      if (!s.isCurrentAuthor && s.opacity <= 0 && s.idleTime > evictionAge) {
        slots.delete(authorKey);
        evicted = true;
      }
    });
    if (evicted) {
      setAuthorsList(Array.from(slots.values()));
    }
  });

  return (
    <group name='user-particles'>
      {authorsList.map((slot) => (
        <group key={slot.name} name={`author-${slot.name}`}>
          <UserAuthorEntity slot={slot} positions={positions} speed={speed} />
        </group>
      ))}
    </group>
  );
}

interface UserAuthorEntityProps {
  slot: AuthorSlot;
  positions?: Map<string, THREE.Vector3>;
  speed?: number;
}

function UserAuthorEntity({ slot, positions, speed = 1 }: UserAuthorEntityProps) {
  const meshGroupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const avatarTexture = useAvatarTexture(slot.avatarUrl);

  const authorMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({ color: slot.color, transparent: true, opacity: 0.95 });
  }, [slot.color]);

  const backdropMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
  }, []);

  const coreMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
  }, []);

  const ringMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: slot.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
  }, [slot.color]);

  const avatarMat = useMemo(() => {
    if (!avatarTexture) return null;
    return new THREE.MeshBasicMaterial({
      map: avatarTexture,
      transparent: true,
      side: THREE.DoubleSide,
    });
  }, [avatarTexture]);

  useEffect(() => {
    return () => {
      authorMat.dispose();
      backdropMat.dispose();
      coreMat.dispose();
      ringMat.dispose();
    };
  }, [authorMat, backdropMat, coreMat, ringMat]);

  useEffect(() => {
    return () => {
      avatarMat?.dispose();
    };
  }, [avatarMat]);

  // Frame update for group positioning, scale, and ring spinning
  useFrame((state) => {
    if (meshGroupRef.current) {
      meshGroupRef.current.position.copy(slot.pos);
      meshGroupRef.current.visible = slot.opacity > 0.01;

      // Pulse slightly when actively moving or firing lasers
      const activityScale = 1.0 + (slot.idleTime < 0.8 ? (0.8 - slot.idleTime) * 0.25 : 0);

      // Perspective compensation:
      // Reduced by 50% as requested (base factor 1.2), scaling with camera distance
      const distToCam = state.camera.position.distanceTo(meshGroupRef.current.position);
      const perspectiveScale = Math.max(1.0, Math.pow(distToCam / 14.0, 1.02));
      const totalScale = activityScale * 1.2 * perspectiveScale;
      meshGroupRef.current.scale.set(totalScale, totalScale, totalScale);

      // Update material opacities smoothly
      authorMat.opacity = 0.95 * slot.opacity;
      backdropMat.opacity = 0.92 * slot.opacity;
      ringMat.opacity = 0.9 * slot.opacity;
      if (avatarMat) avatarMat.opacity = slot.opacity;
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 1.8;
    }
  });

  // Render up to 64 simultaneous per-file action beams (looked up live in useFrame)
  const visibleActions = slot.activeActions.slice(0, 64);

  return (
    <>
      <group ref={meshGroupRef}>
        {/* Core glowing sphere / Avatar Photo Billboard */}
        {/* @ts-ignore */}
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          <mesh position={[0, 0, -0.01]} geometry={avatarBackdropGeo} material={backdropMat} />
          {avatarMat ? (
            <mesh position={[0, 0, 0.01]} geometry={avatarPhotoGeo} material={avatarMat} />
          ) : (
            <>
              <mesh geometry={sphereGeo} material={authorMat} />
              <mesh geometry={coreGeo} material={coreMat} />
              {/* @ts-ignore */}
              <Text
                position={[0, 0, 0.03]}
                fontSize={0.34}
                color='#ffffff'
                outlineWidth={0.04}
                outlineColor='#0f172a'
                textAlign='center'
                anchorX='center'
                anchorY='middle'>
                {slot.initials}
              </Text>
            </>
          )}

          {/* Halo Ring framing the avatar */}
          <mesh ref={ringRef} position={[0, 0, 0.02]} geometry={avatarRingGeo} material={ringMat} />

          {/* Author Name Tag (positioned underneath the avatar) */}
          {/* @ts-ignore */}
          <Text
            position={[0, -0.92, 0.02]}
            fontSize={0.28}
            color='#ffffff'
            outlineWidth={0.045}
            outlineColor='#020617'
            anchorX='center'
            anchorY='top'>
            {slot.name}
          </Text>
        </Billboard>
      </group>

      {/* Motion Trails behind moving authors */}
      {slot.opacity > 0.1 && <AuthorMotionTrail slot={slot} />}

      {/* Per-File Multi-Color Laser Beams (Green = Added, Yellow = Modified, Red = Removed) */}
      {visibleActions.map((action) => (
        <React.Fragment key={`${slot.name}-target-${action.id}-${action.type}`}>
          <ConicalLaserBeam
            slot={slot}
            targetId={action.id}
            actionType={action.type}
            positions={positions}
            speed={speed}
          />
          <ImpactShockwave
            slot={slot}
            targetId={action.id}
            actionType={action.type}
            positions={positions}
            speed={speed}
          />
        </React.Fragment>
      ))}
    </>
  );
}

// Motion trail rendered via instanced points or connected segments
function AuthorMotionTrail({ slot }: { slot: AuthorSlot }) {
  const pointsRef = useRef<THREE.Points>(null);

  const { trailGeo, trailMat } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(TRAIL_LENGTH * 3);
    const alphas = new Float32Array(TRAIL_LENGTH);

    for (let i = 0; i < TRAIL_LENGTH; i++) {
      alphas[i] = (1 - i / TRAIL_LENGTH) * 0.6;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));

    const mat = new THREE.PointsMaterial({
      color: slot.color,
      size: 0.22,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { trailGeo: geo, trailMat: mat };
  }, [slot.color]);

  useEffect(() => {
    return () => {
      trailGeo.dispose();
      trailMat.dispose();
    };
  }, [trailGeo, trailMat]);

  useFrame(() => {
    if (!pointsRef.current) return;
    const tier = getAdaptiveTier();
    if (tier === 2) {
      trailMat.opacity = 0;
      return;
    }

    const posAttr = trailGeo.attributes['position'] as THREE.BufferAttribute | undefined;
    if (!posAttr) return;

    const array = posAttr.array as Float32Array;
    for (let i = 0; i < TRAIL_LENGTH; i++) {
      const idx = (slot.trailHead - i + TRAIL_LENGTH) % TRAIL_LENGTH;
      const pt = slot.trailHistory[idx] ?? slot.pos;
      array[i * 3] = pt.x;
      array[i * 3 + 1] = pt.y;
      array[i * 3 + 2] = pt.z;
    }
    posAttr.needsUpdate = true;
    trailMat.opacity = (tier === 1 ? 0.3 : 0.55) * slot.opacity;
  });

  return <points ref={pointsRef} geometry={trailGeo} material={trailMat} />;
}

// Conical Tapered Laser Beam with live target lookup in useFrame
interface ConicalLaserBeamProps {
  slot: AuthorSlot;
  targetId: string;
  actionType: ActionType;
  positions?: Map<string, THREE.Vector3>;
  speed?: number;
}

function ConicalLaserBeam({ slot, targetId, actionType, positions, speed = 1 }: ConicalLaserBeamProps) {
  const outerMeshRef = useRef<THREE.Mesh>(null);
  const innerMeshRef = useRef<THREE.Mesh>(null);

  const colors = useMemo(() => getActionLaserColors(actionType), [actionType]);

  const outerMaterial = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: colors.outer,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }, [colors.outer]);

  const innerMaterial = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: colors.inner,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }, [colors.inner]);

  useEffect(() => {
    return () => {
      outerMaterial.dispose();
      innerMaterial.dispose();
    };
  }, [outerMaterial, innerMaterial]);

  useFrame((state) => {
    const outerMesh = outerMeshRef.current;
    const innerMesh = innerMeshRef.current;
    if (!outerMesh || !innerMesh) return;

    const endPos = positions?.get(targetId);
    if (!endPos || slot.opacity <= 0.01) {
      outerMesh.visible = false;
      innerMesh.visible = false;
      return;
    }

    scratchDir.subVectors(endPos, slot.pos);
    const dist = scratchDir.length();
    if (dist < 0.05) {
      outerMesh.visible = false;
      innerMesh.visible = false;
      return;
    }

    // Start hard (solid strike), then begin a visible, smooth fade-out into transparency
    // Lifetime inversely scales with playback speed so fast forward (2x, 10x, 50x, 100x) stays sharp and responsive
    const speedFactor = Math.max(0.5, speed || 1.0);
    const HARD_STRIKE_S = Math.max(0.012, 0.1 / speedFactor);
    const FADE_OUT_S = Math.max(0.025, 0.65 / speedFactor);

    let fadeFactor = 0;
    if (slot.idleTime < HARD_STRIKE_S) {
      fadeFactor = 1.0;
    } else if (slot.idleTime < HARD_STRIKE_S + FADE_OUT_S) {
      const progress = (slot.idleTime - HARD_STRIKE_S) / FADE_OUT_S;
      // Exponential decay: starts transparent fade immediately, lingers gently as it reaches 0
      fadeFactor = Math.pow(1.0 - progress, 1.3);
    } else {
      fadeFactor = 0;
    }

    const effectiveOpacity = fadeFactor * slot.opacity;

    if (effectiveOpacity <= 0.01) {
      outerMesh.visible = false;
      innerMesh.visible = false;
      return;
    }

    const tier = getAdaptiveTier();
    outerMesh.visible = tier < 2;
    innerMesh.visible = true;

    scratchMid.addVectors(slot.pos, endPos).multiplyScalar(0.5);
    outerMesh.position.copy(scratchMid);
    innerMesh.position.copy(scratchMid);

    scratchDir.normalize();
    scratchQuat.setFromUnitVectors(upVector, scratchDir);
    outerMesh.quaternion.copy(scratchQuat);
    innerMesh.quaternion.copy(scratchQuat);

    // As the beam fades out, outer glow expands subtly into the dark space
    const dissipation = 1.0 + (1.0 - fadeFactor) * 0.45;
    outerMesh.scale.set(dissipation, dist, dissipation);
    innerMesh.scale.set(1, dist, 1);

    outerMaterial.opacity = Math.min(0.85, effectiveOpacity * 0.85);
    innerMaterial.opacity = Math.min(0.96, Math.pow(fadeFactor, 1.8) * 0.95 * slot.opacity);
  });

  return (
    <>
      <mesh ref={outerMeshRef} name={`laser-${actionType}`} geometry={taperedBeamGeo} material={outerMaterial} />
      <mesh ref={innerMeshRef} name={`laser-core-${actionType}`} geometry={coreBeamGeo} material={innerMaterial} />
    </>
  );
}

// Impact Shockwave expanding on hit file node (live position lookup in useFrame)
interface ImpactShockwaveProps {
  slot: AuthorSlot;
  targetId: string;
  actionType: ActionType;
  positions?: Map<string, THREE.Vector3>;
  speed?: number;
}

function ImpactShockwave({ slot, targetId, actionType, positions, speed = 1 }: ImpactShockwaveProps) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const colors = useMemo(() => getActionLaserColors(actionType), [actionType]);

  const ringMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: colors.outer,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }, [colors.outer]);

  useEffect(() => {
    return () => {
      ringMat.dispose();
    };
  }, [ringMat]);

  useFrame(() => {
    if (!groupRef.current || !meshRef.current) return;
    const tier = getAdaptiveTier();
    if (tier === 2) {
      groupRef.current.visible = false;
      return;
    }
    const endPos = positions?.get(targetId);
    if (!endPos || slot.opacity <= 0.01) {
      groupRef.current.visible = false;
      return;
    }

    const speedFactor = Math.max(0.5, speed || 1.0);
    const SHOCKWAVE_DURATION = Math.max(0.035, 0.75 / speedFactor);
    if (slot.idleTime >= SHOCKWAVE_DURATION) {
      groupRef.current.visible = false;
      return;
    }

    groupRef.current.visible = true;
    groupRef.current.position.copy(endPos);

    const p = slot.idleTime / SHOCKWAVE_DURATION;
    const scale = 0.7 + p * 2.4;
    meshRef.current.scale.set(scale, scale, scale);
    ringMat.opacity = Math.pow(1.0 - p, 1.4) * 0.85 * slot.opacity;
  });

  return (
    <group ref={groupRef}>
      {/* @ts-ignore */}
      <Billboard follow={true}>
        <mesh ref={meshRef} geometry={shockwaveRingGeo} material={ringMat} />
      </Billboard>
    </group>
  );
}

export default UserParticles;
