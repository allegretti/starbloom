import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Billboard, Text } from '@react-three/drei';
import { getAuthorColor, getAuthorInitials, getAuthorAvatarUrl } from '@/lib/authorColorMap';
import { prefersReducedMotion } from '@/lib/motion';
import { getAdaptiveTier } from '@/lib/adaptivePerformance';
import { computeActionCluster, computeAvatarGoalPosition, computeGraphCenter } from '@/lib/graphHull';
import { useSettings } from '@/context/SettingsContext';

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
  authors?: AuthorInfo[];
  targetNodeIds?: string[];
  targetActions?: TargetAction[];
  positions?: Map<string, THREE.Vector3>;
  /** Optional fallback action type when only targetNodeIds is provided ('added' | 'modified' | 'removed') */
  actionType?: ActionType;
  /** Playback speed factor to scale pursuit responsiveness */
  speed?: number;
  /** Real-time duration (seconds) each laser beam lingers regardless of playback speed */
  beamDuration?: number;
  /** Parent Tree local scale (used to transform world camera coordinates into local space) */
  treeScale?: number;
  /** Parent Tree vertical world offset (used to transform world camera coordinates into local space) */
  treePositionY?: number;
  /** Whether to fetch remote avatar images (e.g. GitHub avatars); when false, uses local initials only */
  loadRemoteAvatars?: boolean;
  /** Live set populated every frame with target IDs currently linked by active laser beams */
  activeLaserNodeIdsRef?: React.MutableRefObject<Set<string>>;
  /** Authors appearing in the next commits; keeps their avatars visible without blinking */
  upcomingAuthors?: string[];
  /** Unique commit+reset key so restarting on the same commit respawns lasers cleanly */
  commitKey?: string;
  /** True while off-screen layout settling is running; pauses beam aging & triggers fire on reveal */
  isSettling?: boolean;
  /** Increments when off-screen baseline settling finishes so beams latch onto settled positions */
  settledVersion?: number;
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
const scratchMid = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
const scratchCamLocal = new THREE.Vector3();
const scratchWorldPos = new THREE.Vector3();
const scratchGoalDiff = new THREE.Vector3();
const scratchTemp = new THREE.Vector3();
const scratchTargetPosBuffer: THREE.Vector3[] = [];
const upVector = new THREE.Vector3(0, 1, 0);

// Gource tuning parameters adapted to StarBloom local space
const GOURCE_PERSONAL_SPACE = 3.6; // Repulsion between authors
const MIN_NODE_CLEARANCE = 3.2; // Keep avatar off active nodes so beams stay visible
const MIN_CAM_LOCAL_DIST = 6.0; // Minimum local distance from camera lens
const GOURCE_IDLE_FADE_START = 4.0; // Seconds of idle before non-current authors fade
const GOURCE_IDLE_FADE_DURATION = 2.0; // Seconds to fade to 0 opacity
export const AVATAR_IDLE_FADE_TOTAL_SEC = GOURCE_IDLE_FADE_START + GOURCE_IDLE_FADE_DURATION;
const MAX_BEAMS_PER_AUTHOR = 48;

// Pre-allocated trail points count (~0.7s trail at 60Hz sampling)
export const AVATAR_TRAIL_LENGTH = 42;
const TRAIL_SAMPLE_INTERVAL = 1 / 60;

interface ActiveBeam {
  id: string;
  targetId: string;
  type: ActionType;
  age: number;
  duration: number;
  hasEndPos: boolean;
  lastEndPos: THREE.Vector3;
}

interface AuthorSlot {
  name: string;
  email?: string;
  color: string;
  initials: string;
  avatarUrl: string | null;
  pos: THREE.Vector3;
  goalPos: THREE.Vector3;
  vel: THREE.Vector3;
  activeActions: TargetAction[];
  beams: ActiveBeam[];
  isCurrentAuthor: boolean;
  idleTime: number;
  opacity: number;
  trailHistory: THREE.Vector3[];
  trailHead: number;
  trailAccum: number;
  renderOrderBase: number;
}

// Shared geometry singletons across all authors & frames
const avatarBackdropGeo = new THREE.CircleGeometry(0.66, 32);
const avatarPhotoGeo = new THREE.CircleGeometry(0.6, 32);
const avatarRingGeo = new THREE.RingGeometry(0.62, 0.72, 32);
const shockwaveRingGeo = new THREE.RingGeometry(0.35, 0.95, 32);

// Laser beam geometries: outer glow cone + inner bright core cylinder
const taperedBeamGeo = new THREE.CylinderGeometry(0.035, 0.14, 1, 8, 1, true);
const coreBeamGeo = new THREE.CylinderGeometry(0.014, 0.045, 1, 6, 1, true);

// Shared avatar texture cache to prevent duplicate network downloads
export const MAX_AVATAR_TEXTURES = 64;
const avatarTextureCache = new Map<string, THREE.Texture | null>();

export function getCachedAvatarTexture(url: string): THREE.Texture | null | undefined {
  if (!avatarTextureCache.has(url)) return undefined;
  const entry = avatarTextureCache.get(url) ?? null;
  // Refresh LRU recency
  avatarTextureCache.delete(url);
  avatarTextureCache.set(url, entry);
  return entry;
}

export function setCachedAvatarTexture(
  url: string,
  texture: THREE.Texture | null,
  maxSize = MAX_AVATAR_TEXTURES,
): void {
  if (avatarTextureCache.has(url)) {
    const existing = avatarTextureCache.get(url);
    if (existing && existing !== texture) existing.dispose();
    avatarTextureCache.delete(url);
  }
  avatarTextureCache.set(url, texture);
  while (avatarTextureCache.size > maxSize) {
    const oldestKey = avatarTextureCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestTex = avatarTextureCache.get(oldestKey);
    avatarTextureCache.delete(oldestKey);
    oldestTex?.dispose();
  }
}

export function clearAvatarTextureCache(): void {
  avatarTextureCache.forEach((tex) => tex?.dispose());
  avatarTextureCache.clear();
}

function useAvatarTexture(url: string | null): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(() => {
    if (!url) return null;
    return getCachedAvatarTexture(url) ?? null;
  });

  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }
    const cached = getCachedAvatarTexture(url);
    if (cached !== undefined) {
      setTexture(cached);
      return;
    }

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    let active = true;

    loader.load(
      url,
      (loaded) => {
        loaded.encoding = THREE.sRGBEncoding;
        loaded.generateMipmaps = false;
        loaded.minFilter = THREE.LinearFilter;
        loaded.magFilter = THREE.LinearFilter;
        setCachedAvatarTexture(url, loaded);
        if (active) setTexture(loaded);
      },
      undefined,
      () => {
        // Fallback gracefully on 404 or CORS errors
        setCachedAvatarTexture(url, null);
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
  authors,
  targetNodeIds = EMPTY_TARGETS,
  targetActions = EMPTY_ACTIONS,
  positions,
  actionType = 'modified',
  speed = 1,
  beamDuration = 1.8,
  treeScale = 1,
  treePositionY = 0,
  loadRemoteAvatars = true,
  activeLaserNodeIdsRef,
  upcomingAuthors,
  commitKey,
  isSettling = false,
  settledVersion = 0,
}: UserParticlesProps) {
  const authorsMapRef = useRef<Map<string, AuthorSlot>>(new Map());
  const upcomingAuthorsSet = useMemo(
    () => (upcomingAuthors ? new Set(upcomingAuthors.map((n) => n.trim()).filter(Boolean)) : null),
    [upcomingAuthors],
  );
  const upcomingAuthorsSetRef = useRef<Set<string> | null>(upcomingAuthorsSet);
  upcomingAuthorsSetRef.current = upcomingAuthorsSet;
  const [authorsList, setAuthorsList] = useState<AuthorSlot[]>([]);
  const [, setCommitTick] = useState(0);
  const graphCenterRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const lastPositionsSizeRef = useRef<number>(-1);
  const lastCamLocalRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 14, 48));
  const reducedMotion = prefersReducedMotion();

  useEffect(() => {
    const activeLaserSet = activeLaserNodeIdsRef?.current;
    return () => {
      activeLaserSet?.clear();
    };
  }, [activeLaserNodeIdsRef]);

  const activeAuthors = useMemo<AuthorInfo[]>(() => {
    const dedup = new Map<string, AuthorInfo>();
    if (Array.isArray(authors) && authors.length > 0) {
      for (const a of authors) {
        const name = a?.name?.trim();
        if (!name) continue;
        const email = a.email?.trim() || undefined;
        const existing = dedup.get(name);
        if (!existing) {
          dedup.set(name, email ? { name, email } : { name });
        } else if (!existing.email && email) {
          dedup.set(name, { name, email });
        }
      }
    } else {
      const singleName = author?.name?.trim() ?? '';
      if (singleName) {
        const singleEmail = author?.email?.trim() || undefined;
        dedup.set(singleName, singleEmail ? { name: singleName, email: singleEmail } : { name: singleName });
      }
    }
    return Array.from(dedup.values());
  }, [author, authors]);
  const activeAuthorsKey = useMemo(
    () => activeAuthors.map((a) => `${a.name}:${a.email ?? ''}`).join('|'),
    [activeAuthors],
  );
  const effectiveBeamDuration = Math.max(0.3, beamDuration);

  const resolvedActions = useMemo<TargetAction[]>(() => {
    if (targetActions && targetActions.length > 0) {
      return targetActions.slice(0, 24);
    }
    if (targetNodeIds && targetNodeIds.length > 0) {
      return targetNodeIds.slice(0, 24).map((id) => ({ id, type: actionType }));
    }
    return EMPTY_ACTIONS;
  }, [targetActions, targetNodeIds, actionType]);

  const actionsKey = useMemo(() => resolvedActions.map((a) => `${a.id}:${a.type}`).join(','), [resolvedActions]);

  // Register / update author state when a commit (or multi-commit bucket) arrives
  useEffect(() => {
    if (activeAuthors.length === 0) return;

    const activeNamesSet = new Set(activeAuthors.map((a) => a.name));

    // Evict expired historical authors here (outside useFrame to avoid render-loop setState)
    const upcomingSet = upcomingAuthorsSetRef.current;
    const evictionAge = GOURCE_IDLE_FADE_START + GOURCE_IDLE_FADE_DURATION + 2;
    authorsMapRef.current.forEach((existing, key) => {
      existing.isCurrentAuthor = false;
      existing.beams = existing.beams.filter((b) => b.age < b.duration);
      const keepUpcoming = upcomingSet !== null && upcomingSet.has(key);
      if (!keepUpcoming && existing.opacity <= 0 && existing.idleTime > evictionAge && !activeNamesSet.has(key)) {
        authorsMapRef.current.delete(key);
      }
    });

    if (positions && positions.size > 0) {
      lastPositionsSizeRef.current = positions.size;
      graphCenterRef.current.copy(computeGraphCenter(positions));
    }

    const targetIds = resolvedActions.map((a) => a.id);
    const cluster = positions ? computeActionCluster(targetIds, positions) : null;
    const clusterTargetPositions: THREE.Vector3[] = [];
    if (cluster && positions) {
      for (const id of cluster.memberIds) {
        const p = positions.get(id);
        if (p) clusterTargetPositions.push(p);
      }
    }

    const computeInitialGoal = (count: number, slotIndex: number): THREE.Vector3 => {
      if (cluster) {
        return computeAvatarGoalPosition({
          clusterCenter: cluster.center,
          clusterRadius: cluster.radius,
          graphCenter: graphCenterRef.current,
          cameraLocalPos: lastCamLocalRef.current,
          targetPositions: clusterTargetPositions,
          slotIndex,
        });
      }
      const angle = ((count + slotIndex) * 137.5 * Math.PI) / 180;
      const radius = 10 + ((count + slotIndex) % 3) * 3.0;
      return new THREE.Vector3(
        graphCenterRef.current.x + Math.cos(angle) * radius,
        graphCenterRef.current.y + 3.0 + ((count + slotIndex) % 2) * 1.5,
        graphCenterRef.current.z + Math.sin(angle) * radius + 4.0,
      );
    };

    activeAuthors.forEach((info, authorIdx) => {
      const name = info.name;
      const email = info.email;
      let slot = authorsMapRef.current.get(name);
      const initialGoal = computeInitialGoal(authorsMapRef.current.size, authorIdx);

      if (!slot) {
        const count = authorsMapRef.current.size + authorIdx;
        const angle = (count * 137.5 * Math.PI) / 180;
        const initialPos = reducedMotion
          ? initialGoal.clone()
          : initialGoal.clone().add(new THREE.Vector3(Math.cos(angle) * 3.0, 1.2, Math.sin(angle) * 3.0));

        // Pre-allocate trail history
        const trailHistory: THREE.Vector3[] = [];
        for (let i = 0; i < AVATAR_TRAIL_LENGTH; i++) {
          trailHistory.push(initialPos.clone());
        }

        slot = {
          name,
          email,
          color: getAuthorColor(name),
          initials: getAuthorInitials(name),
          avatarUrl: getAuthorAvatarUrl(email, name),
          pos: initialPos,
          goalPos: initialGoal,
          vel: new THREE.Vector3(),
          activeActions: [],
          beams: [],
          isCurrentAuthor: true,
          idleTime: 0,
          opacity: 1.0,
          trailHistory,
          trailHead: 0,
          trailAccum: 0,
          renderOrderBase: 20,
        };
        authorsMapRef.current.set(name, slot);
      } else {
        slot.goalPos.copy(initialGoal);
        if (email && !slot.email) {
          slot.email = email;
        }
        if (!slot.avatarUrl) {
          slot.avatarUrl = getAuthorAvatarUrl(email ?? slot.email, name);
        }
      }

      const assignedActions =
        activeAuthors.length === 1
          ? resolvedActions
          : (() => {
              const slice = resolvedActions.filter((_, i) => i % activeAuthors.length === authorIdx);
              if (slice.length > 0) return slice;
              const fallback = resolvedActions[authorIdx % resolvedActions.length];
              return fallback ? [fallback] : EMPTY_ACTIONS;
            })();

      // Reset author idle timer and upsert independent real-time beam pool
      slot.isCurrentAuthor = true;
      slot.idleTime = 0;
      slot.opacity = 1.0;
      slot.activeActions = assignedActions;

      for (const action of assignedActions) {
        const livePos = positions?.get(action.id);
        const existingBeam = slot.beams.find((b) => b.targetId === action.id);
        if (existingBeam) {
          existingBeam.age = 0;
          existingBeam.duration = effectiveBeamDuration;
          existingBeam.type = action.type;
          if (livePos) {
            existingBeam.hasEndPos = true;
            existingBeam.lastEndPos.copy(livePos);
          }
        } else {
          slot.beams.push({
            id: action.id,
            targetId: action.id,
            type: action.type,
            age: 0,
            duration: effectiveBeamDuration,
            hasEndPos: Boolean(livePos),
            lastEndPos: livePos ? livePos.clone() : new THREE.Vector3(),
          });
        }
      }

      if (slot.beams.length > MAX_BEAMS_PER_AUTHOR) {
        slot.beams = slot.beams.slice(-MAX_BEAMS_PER_AUTHOR);
      }
    });

    setAuthorsList(Array.from(authorsMapRef.current.values()));
    setCommitTick((t) => t + 1);
  }, [
    activeAuthors,
    activeAuthorsKey,
    actionsKey,
    resolvedActions,
    positions,
    effectiveBeamDuration,
    reducedMotion,
    commitKey,
    settledVersion,
  ]);

  // Real-time avatar pursuit & independent beam aging loop (zero setState inside useFrame)
  useFrame((state, delta) => {
    if (isSettling) return;
    const activeLaserIds = activeLaserNodeIdsRef?.current;
    if (activeLaserIds) {
      activeLaserIds.clear();
    }
    const dt = Math.min(delta, 0.1);
    const slots = authorsMapRef.current;
    if (slots.size === 0) return;

    const safeScale = Math.abs(treeScale) > 1e-4 ? treeScale : 1;
    scratchCamLocal.set(
      state.camera.position.x / safeScale,
      (state.camera.position.y - treePositionY) / safeScale,
      state.camera.position.z / safeScale,
    );
    lastCamLocalRef.current.copy(scratchCamLocal);

    if (positions && positions.size > 0 && positions.size !== lastPositionsSizeRef.current) {
      lastPositionsSizeRef.current = positions.size;
      graphCenterRef.current.copy(computeGraphCenter(positions));
    }

    const slotsArray = Array.from(slots.values());
    const speedBoost = Math.min(3.5, Math.max(1.0, Math.sqrt(Math.max(1, speed || 1))));
    const smoothTime = Math.max(0.06, 0.28 / speedBoost);
    const omega = 2.0 / smoothTime;
    const x = omega * dt;
    const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);

    let otherAuthorIdx = 1;

    for (const slot of slotsArray) {
      const upcomingSet = upcomingAuthorsSetRef.current;
      const shouldStayVisible = upcomingSet !== null && upcomingSet.has(slot.name);
      slot.idleTime = shouldStayVisible ? 0 : slot.idleTime + dt;

      // Advance independent real-time beam clocks regardless of playback speed or newer commits
      for (let i = 0; i < slot.beams.length; i++) {
        const beam = slot.beams[i]!;
        beam.age += dt;
        const livePos = positions?.get(beam.targetId);
        if (livePos) {
          beam.hasEndPos = true;
          beam.lastEndPos.copy(livePos);
        }
      }

      // Keep authors visible while they still have upcoming commits; fade out only on
      // their final commit (or when absent from the next lookahead window).
      if (!shouldStayVisible && slot.idleTime > GOURCE_IDLE_FADE_START) {
        const fadeElapsed = slot.idleTime - GOURCE_IDLE_FADE_START;
        slot.opacity = Math.max(0, 1.0 - fadeElapsed / GOURCE_IDLE_FADE_DURATION);
      } else {
        slot.opacity = 1.0;
      }

      if (slot.opacity <= 0) continue;

      if (activeLaserIds && slot.opacity > 0.01) {
        for (let i = 0; i < slot.beams.length; i++) {
          const beam = slot.beams[i]!;
          if (beam.age < beam.duration && beam.hasEndPos) {
            activeLaserIds.add(beam.targetId);
          }
        }
      }

      const slotIdx = slot.isCurrentAuthor ? 0 : otherAuthorIdx++;
      scratchTargetPosBuffer.length = 0;

      if (positions && positions.size > 0) {
        const targetIds: string[] = [];
        for (let i = 0; i < slot.activeActions.length; i++) {
          targetIds.push(slot.activeActions[i]!.id);
        }
        if (targetIds.length === 0) {
          for (let i = 0; i < slot.beams.length; i++) {
            const b = slot.beams[i]!;
            if (b.age < b.duration) targetIds.push(b.targetId);
          }
        }

        const cluster = computeActionCluster(targetIds, positions);
        if (cluster) {
          for (const id of cluster.memberIds) {
            const p = positions.get(id);
            if (p) scratchTargetPosBuffer.push(p);
          }
          const lateralGoal = computeAvatarGoalPosition({
            clusterCenter: cluster.center,
            clusterRadius: cluster.radius,
            graphCenter: graphCenterRef.current,
            cameraLocalPos: scratchCamLocal,
            targetPositions: scratchTargetPosBuffer,
            slotIndex: slotIdx,
          });
          if (slotIdx > 0) {
            scratchDir.subVectors(lateralGoal, cluster.center);
            if (scratchDir.lengthSq() > 0.001) {
              scratchDir.normalize();
              lateralGoal.addScaledVector(scratchDir, 3.0 + slotIdx * 1.2);
            }
          }
          slot.goalPos.copy(lateralGoal);
        }
      }

      if (reducedMotion) {
        slot.pos.copy(slot.goalPos);
        slot.vel.set(0, 0, 0);
        continue;
      }

      // Critically damped SmoothDamp pursuit toward lateral vantage goal
      scratchGoalDiff.subVectors(slot.pos, slot.goalPos);
      const distToGoal = scratchGoalDiff.length();
      const maxDelta = Math.max(18.0, distToGoal * 4.5) * speedBoost * smoothTime;
      if (distToGoal > maxDelta && distToGoal > 1e-4) {
        scratchGoalDiff.multiplyScalar(maxDelta / distToGoal);
      }

      scratchTemp.copy(slot.vel).addScaledVector(scratchGoalDiff, omega).multiplyScalar(dt);
      slot.vel.addScaledVector(scratchTemp, -omega).multiplyScalar(exp);
      slot.pos.copy(slot.goalPos).add(scratchGoalDiff.add(scratchTemp).multiplyScalar(exp));

      // Guard 1: never pass straight over active cluster nodes in transit
      for (let i = 0; i < scratchTargetPosBuffer.length; i++) {
        const nodePos = scratchTargetPosBuffer[i]!;
        scratchDir.subVectors(slot.pos, nodePos);
        const d = scratchDir.length();
        if (d < MIN_NODE_CLEARANCE) {
          if (d < 0.001) {
            scratchDir.subVectors(slot.goalPos, nodePos);
            if (scratchDir.lengthSq() < 0.001) scratchDir.set(1, 0.3, 0);
          }
          scratchDir.normalize();
          slot.pos.copy(nodePos).addScaledVector(scratchDir, MIN_NODE_CLEARANCE);
        }
      }

      // Guard 2: personal space separation between authors
      for (const other of slotsArray) {
        if (other === slot || other.opacity <= 0) continue;
        scratchDir.subVectors(slot.pos, other.pos);
        const dist = scratchDir.length();
        if (dist > 0.001 && dist < GOURCE_PERSONAL_SPACE) {
          scratchDir.normalize();
          slot.pos.addScaledVector(scratchDir, (GOURCE_PERSONAL_SPACE - dist) * 0.5);
        }
      }

      // Guard 3: stay outside camera near-clip in local space
      scratchDir.subVectors(slot.pos, scratchCamLocal);
      const distToCam = scratchDir.length();
      if (distToCam > 0.001 && distToCam < MIN_CAM_LOCAL_DIST) {
        scratchDir.normalize();
        slot.pos.copy(scratchCamLocal).addScaledVector(scratchDir, MIN_CAM_LOCAL_DIST);
      }

      // Guard 4: keep avatar and its label inside the visible viewport so it never clips off-screen
      state.camera.updateMatrixWorld();
      const safeTreeScale = Math.max(0.05, treeScale);
      scratchWorldPos.set(
        slot.pos.x * safeTreeScale,
        treePositionY + slot.pos.y * safeTreeScale,
        slot.pos.z * safeTreeScale,
      );
      // Ensure the avatar is in front of the camera plane before NDC projection
      scratchWorldPos.applyMatrix4(state.camera.matrixWorldInverse);
      const minForwardWorld = Math.max(2.0, MIN_CAM_LOCAL_DIST * safeTreeScale);
      let adjustedView = false;
      if (scratchWorldPos.z > -minForwardWorld) {
        scratchWorldPos.z = -minForwardWorld;
        adjustedView = true;
      }
      scratchWorldPos.applyMatrix4(state.camera.matrixWorld);
      scratchWorldPos.project(state.camera);
      const clampedX = THREE.MathUtils.clamp(scratchWorldPos.x, -0.82, 0.82);
      const clampedY = THREE.MathUtils.clamp(scratchWorldPos.y, -0.74, 0.82);
      if (adjustedView || clampedX !== scratchWorldPos.x || clampedY !== scratchWorldPos.y) {
        scratchWorldPos
          .set(clampedX, clampedY, THREE.MathUtils.clamp(scratchWorldPos.z, -0.99, 0.9999))
          .unproject(state.camera);
        slot.pos.set(
          scratchWorldPos.x / safeTreeScale,
          (scratchWorldPos.y - treePositionY) / safeTreeScale,
          scratchWorldPos.z / safeTreeScale,
        );
      }

      // Update trail ring buffer at fixed ~60Hz sample steps so length stays uniform across refresh rates
      slot.trailAccum = Math.min(slot.trailAccum + dt, TRAIL_SAMPLE_INTERVAL * 6);
      while (slot.trailAccum >= TRAIL_SAMPLE_INTERVAL) {
        slot.trailAccum -= TRAIL_SAMPLE_INTERVAL;
        slot.trailHead = (slot.trailHead + 1) % AVATAR_TRAIL_LENGTH;
        slot.trailHistory[slot.trailHead]?.copy(slot.pos);
      }
    }

    // Assign each author a non-overlapping renderOrder band (backdrop, photo, ring, text)
    // sorted back-to-front by camera distance so overlapping avatars never interleave layers.
    slotsArray.sort((a, b) => {
      const distSqDiff = b.pos.distanceToSquared(scratchCamLocal) - a.pos.distanceToSquared(scratchCamLocal);
      if (Math.abs(distSqDiff) > 1e-4) return distSqDiff;
      if (a.isCurrentAuthor !== b.isCurrentAuthor) return a.isCurrentAuthor ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
    for (let rank = 0; rank < slotsArray.length; rank++) {
      slotsArray[rank]!.renderOrderBase = 20 + rank * 4;
    }
  });

  return (
    <group name='user-particles'>
      {authorsList.map((slot) => (
        <group key={slot.name} name={`author-${slot.name}`}>
          <UserAuthorEntity
            slot={slot}
            positions={positions}
            reducedMotion={reducedMotion}
            treeScale={treeScale}
            loadRemoteAvatars={loadRemoteAvatars}
          />
        </group>
      ))}
    </group>
  );
}

export type TextWithOpacity = THREE.Object3D & {
  fillOpacity?: number;
  outlineOpacity?: number;
  material?: THREE.Material | THREE.Material[];
};

/**
 * Keeps Troika `<Text>` overlays (both single material and `[outline, fill]` arrays)
 * rendered strictly above 3D nodes without depth masking or frustum culling.
 */
export function enforceTextOverlayMaterial(textObj: TextWithOpacity | null, opacity?: number, renderOrder = 23) {
  if (!textObj) return;
  textObj.renderOrder = renderOrder;
  textObj.frustumCulled = false;
  if (typeof opacity === 'number') {
    textObj.fillOpacity = opacity;
    textObj.outlineOpacity = opacity;
  }
  const mats = Array.isArray(textObj.material) ? textObj.material : textObj.material ? [textObj.material] : [];
  for (const mat of mats) {
    if (!mat) continue;
    mat.transparent = true;
    mat.depthTest = false;
    mat.depthWrite = false;
    if (typeof opacity === 'number' && 'opacity' in mat) {
      (mat as THREE.Material & { opacity: number }).opacity = opacity;
    }
  }
}

interface UserAuthorEntityProps {
  slot: AuthorSlot;
  positions?: Map<string, THREE.Vector3>;
  reducedMotion?: boolean;
  treeScale?: number;
  loadRemoteAvatars?: boolean;
}

function UserAuthorEntity({
  slot,
  positions,
  reducedMotion = false,
  treeScale = 1,
  loadRemoteAvatars = true,
}: UserAuthorEntityProps) {
  const { surfaceMode } = useSettings();
  const isLightSurface = surfaceMode === 'light';
  const meshGroupRef = useRef<THREE.Group>(null);
  const backdropRef = useRef<THREE.Mesh>(null);
  const photoRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const initialsTextRef = useRef<TextWithOpacity>(null);
  const nameTextRef = useRef<TextWithOpacity>(null);
  const avatarTexture = useAvatarTexture(loadRemoteAvatars ? slot.avatarUrl : null);

  const authorMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: slot.color,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
    });
  }, [slot.color]);

  const backdropMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: '#0f172a',
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
    });
  }, []);

  const ringMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: slot.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
    });
  }, [slot.color]);

  const avatarMat = useMemo(() => {
    if (!avatarTexture) return null;
    return new THREE.MeshBasicMaterial({
      map: avatarTexture,
      transparent: true,
      side: THREE.DoubleSide,
      toneMapped: false,
      depthTest: false,
      depthWrite: false,
    });
  }, [avatarTexture]);

  useEffect(() => {
    return () => {
      authorMat.dispose();
      backdropMat.dispose();
      ringMat.dispose();
    };
  }, [authorMat, backdropMat, ringMat]);

  useEffect(() => {
    return () => {
      avatarMat?.dispose();
    };
  }, [avatarMat]);

  // Frame update for group positioning, world-space camera perspective compensation, and ring spin
  useFrame((state) => {
    if (meshGroupRef.current) {
      meshGroupRef.current.position.copy(slot.pos);
      meshGroupRef.current.visible = slot.opacity > 0.01;

      // Maintain fixed 2D apparent screen-space size regardless of camera distance or zoom
      meshGroupRef.current.getWorldPosition(scratchWorldPos);
      const safeTreeScale = Math.max(0.05, treeScale);
      let screenUnitScale: number;
      if ((state.camera as THREE.OrthographicCamera).isOrthographicCamera) {
        const orthoCam = state.camera as THREE.OrthographicCamera;
        screenUnitScale = 57.75 / (Math.max(1, orthoCam.zoom) * safeTreeScale);
      } else {
        const perspCam = state.camera as THREE.PerspectiveCamera;
        const distToCam = Math.max(0.1, state.camera.position.distanceTo(scratchWorldPos));
        const fov = typeof perspCam.fov === 'number' && perspCam.fov > 0 ? perspCam.fov : 50;
        screenUnitScale = (distToCam * Math.tan((fov * Math.PI) / 360) * 0.125) / safeTreeScale;
      }
      meshGroupRef.current.scale.setScalar(screenUnitScale);

      // Update material opacities smoothly (image, backdrop, ring, initials, and author name together)
      authorMat.opacity = 0.98 * slot.opacity;
      backdropMat.opacity = slot.opacity;
      ringMat.opacity = 0.95 * slot.opacity;
      if (avatarMat) avatarMat.opacity = slot.opacity;

      const baseOrder = slot.renderOrderBase;
      if (backdropRef.current) backdropRef.current.renderOrder = baseOrder;
      if (photoRef.current) photoRef.current.renderOrder = baseOrder + 1;
      if (ringRef.current) ringRef.current.renderOrder = baseOrder + 2;

      enforceTextOverlayMaterial(initialsTextRef.current, slot.opacity, baseOrder + 3);
      enforceTextOverlayMaterial(nameTextRef.current, slot.opacity, baseOrder + 3);
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 1.8;
    }
  });

  return (
    <>
      <group ref={meshGroupRef}>
        {/* Flat unlit 2D Avatar Photo / Initials Billboard */}
        {/* @ts-ignore */}
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          <mesh
            ref={backdropRef}
            position={[0, 0, -0.01]}
            geometry={avatarBackdropGeo}
            material={backdropMat}
            renderOrder={20}
            frustumCulled={false}
          />
          {avatarMat ? (
            <mesh
              ref={photoRef}
              position={[0, 0, 0.01]}
              geometry={avatarPhotoGeo}
              material={avatarMat}
              renderOrder={21}
              frustumCulled={false}
            />
          ) : (
            <>
              <mesh
                ref={photoRef}
                position={[0, 0, 0.01]}
                geometry={avatarPhotoGeo}
                material={authorMat}
                renderOrder={21}
                frustumCulled={false}
              />
              {/* @ts-ignore */}
              <Text
                ref={initialsTextRef}
                position={[0, 0, 0.03]}
                fontSize={0.38}
                color='#ffffff'
                outlineWidth={0.04}
                outlineColor='#0f172a'
                textAlign='center'
                anchorX='center'
                anchorY='middle'
                renderOrder={23}
                frustumCulled={false}
                onSync={(troika: unknown) =>
                  enforceTextOverlayMaterial(troika as TextWithOpacity, slot.opacity, slot.renderOrderBase + 3)
                }
                material-transparent={true}
                material-toneMapped={false}
                material-depthTest={false}
                material-depthWrite={false}>
                {slot.initials}
              </Text>
            </>
          )}

          {/* Halo Ring framing the avatar */}
          <mesh
            ref={ringRef}
            position={[0, 0, 0.02]}
            geometry={avatarRingGeo}
            material={ringMat}
            renderOrder={22}
            frustumCulled={false}
          />

          {/* Author Name Tag (positioned underneath the avatar) */}
          {/* @ts-ignore */}
          <Text
            ref={nameTextRef}
            position={[0, -0.92, 0.02]}
            fontSize={0.295}
            color={isLightSurface ? '#0f172a' : '#ffffff'}
            outlineWidth={0.045}
            outlineColor={isLightSurface ? '#f8fafc' : '#020617'}
            anchorX='center'
            anchorY='top'
            renderOrder={23}
            frustumCulled={false}
            onSync={(troika: unknown) =>
              enforceTextOverlayMaterial(troika as TextWithOpacity, slot.opacity, slot.renderOrderBase + 3)
            }
            material-transparent={true}
            material-toneMapped={false}
            material-depthTest={false}
            material-depthWrite={false}>
            {slot.name}
          </Text>
        </Billboard>
      </group>

      {/* Motion Trails behind moving authors */}
      {slot.opacity > 0.1 && !reducedMotion && <AuthorMotionTrail slot={slot} />}

      {/* Independent Real-Time Per-File Laser Beams (Green = Added, Yellow = Modified, Red = Removed) */}
      {slot.beams.map((beam) => (
        <React.Fragment key={`${slot.name}-beam-${beam.id}`}>
          <ConicalLaserBeam slot={slot} beam={beam} actionType={beam.type} positions={positions} />
          <ImpactShockwave slot={slot} beam={beam} actionType={beam.type} positions={positions} />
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
    const positions = new Float32Array(AVATAR_TRAIL_LENGTH * 3);
    const colors = new Float32Array(AVATAR_TRAIL_LENGTH * 3);
    const baseColor = new THREE.Color(slot.color);

    for (let i = 0; i < AVATAR_TRAIL_LENGTH; i++) {
      // Exponential tail falloff into black, which fades cleanly to transparent under AdditiveBlending
      const fade = Math.pow(1 - i / AVATAR_TRAIL_LENGTH, 1.5);
      colors[i * 3] = baseColor.r * fade;
      colors[i * 3 + 1] = baseColor.g * fade;
      colors[i * 3 + 2] = baseColor.b * fade;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      color: '#ffffff',
      vertexColors: true,
      size: 0.28,
      transparent: true,
      opacity: 0.72,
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
    for (let i = 0; i < AVATAR_TRAIL_LENGTH; i++) {
      const idx = (slot.trailHead - i + AVATAR_TRAIL_LENGTH) % AVATAR_TRAIL_LENGTH;
      const pt = slot.trailHistory[idx] ?? slot.pos;
      array[i * 3] = pt.x;
      array[i * 3 + 1] = pt.y;
      array[i * 3 + 2] = pt.z;
    }
    posAttr.needsUpdate = true;
    trailMat.opacity = (tier === 1 ? 0.42 : 0.72) * slot.opacity;
  });

  return <points ref={pointsRef} geometry={trailGeo} material={trailMat} renderOrder={3} />;
}

// Conical Tapered Laser Beam with independent real-time lifespan and live target lookup
interface ConicalLaserBeamProps {
  slot: AuthorSlot;
  beam: ActiveBeam;
  actionType: ActionType;
  positions?: Map<string, THREE.Vector3>;
}

function ConicalLaserBeam({ slot, beam, actionType, positions }: ConicalLaserBeamProps) {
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
      depthTest: false,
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
      depthTest: false,
      depthWrite: false,
    });
  }, [colors.inner]);

  useEffect(() => {
    return () => {
      outerMaterial.dispose();
      innerMaterial.dispose();
    };
  }, [outerMaterial, innerMaterial]);

  useFrame(() => {
    const outerMesh = outerMeshRef.current;
    const innerMesh = innerMeshRef.current;
    if (!outerMesh || !innerMesh) return;

    const livePos = positions?.get(beam.targetId);
    if (livePos) {
      beam.hasEndPos = true;
      beam.lastEndPos.copy(livePos);
    }
    const endPos = beam.hasEndPos ? beam.lastEndPos : null;

    if (!endPos || slot.opacity <= 0.01 || beam.age >= beam.duration) {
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

    // Independent wall-clock beam clock (unaffected by playback speed or newer commits)
    const strikeS = Math.min(0.14, beam.duration * 0.15);
    const fadeS = Math.max(0.05, beam.duration - strikeS);

    let fadeFactor = 0;
    if (beam.age < strikeS) {
      fadeFactor = 1.0;
    } else if (beam.age < strikeS + fadeS) {
      const progress = (beam.age - strikeS) / fadeS;
      fadeFactor = Math.pow(1.0 - progress, 1.35);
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

    const dissipation = 1.0 + (1.0 - fadeFactor) * 0.45;
    outerMesh.scale.set(dissipation, dist, dissipation);
    innerMesh.scale.set(1, dist, 1);

    outerMaterial.opacity = Math.min(0.85, effectiveOpacity * 0.85);
    innerMaterial.opacity = Math.min(0.96, Math.pow(fadeFactor, 1.8) * 0.95 * slot.opacity);
  });

  return (
    <>
      <mesh
        ref={outerMeshRef}
        name={`laser-${actionType}`}
        geometry={taperedBeamGeo}
        material={outerMaterial}
        renderOrder={15}
      />
      <mesh
        ref={innerMeshRef}
        name={`laser-core-${actionType}`}
        geometry={coreBeamGeo}
        material={innerMaterial}
        renderOrder={15}
      />
    </>
  );
}

// Impact Shockwave expanding on hit file node using independent beam clock
interface ImpactShockwaveProps {
  slot: AuthorSlot;
  beam: ActiveBeam;
  actionType: ActionType;
  positions?: Map<string, THREE.Vector3>;
}

function ImpactShockwave({ slot, beam, actionType, positions }: ImpactShockwaveProps) {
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
      depthTest: false,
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

    const livePos = positions?.get(beam.targetId);
    const endPos = livePos ?? (beam.hasEndPos ? beam.lastEndPos : null);
    const shockwaveDuration = Math.min(0.85, beam.duration * 0.5);
    if (!endPos || slot.opacity <= 0.01 || beam.age >= shockwaveDuration) {
      groupRef.current.visible = false;
      return;
    }

    groupRef.current.visible = true;
    groupRef.current.position.copy(endPos);

    const p = beam.age / shockwaveDuration;
    const scale = 0.7 + p * 2.4;
    meshRef.current.scale.set(scale, scale, scale);
    ringMat.opacity = Math.pow(1.0 - p, 1.4) * 0.85 * slot.opacity;
  });

  return (
    <group ref={groupRef}>
      {/* @ts-ignore */}
      <Billboard follow={true}>
        <mesh ref={meshRef} geometry={shockwaveRingGeo} material={ringMat} renderOrder={14} />
      </Billboard>
    </group>
  );
}

export default UserParticles;
