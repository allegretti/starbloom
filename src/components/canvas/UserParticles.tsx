import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Billboard, Text } from '@react-three/drei';
import { getAuthorColor, getAuthorInitials } from '@/lib/authorColorMap';
import { prefersReducedMotion } from '@/lib/motion';

export interface AuthorInfo {
  name: string;
  email?: string;
}

export interface UserParticlesProps {
  author?: AuthorInfo | null;
  targetNodeIds?: string[];
  positions?: Map<string, THREE.Vector3>;
}

interface AuthorSlot {
  name: string;
  email?: string;
  color: string;
  initials: string;
  angle: number;
  height: number;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  restPos: THREE.Vector3;
  activityTimer: number; // 0..1 countdown for swoop/laser intensity
}

// Scratch objects for per-frame calculations to ensure zero allocation inside useFrame
const scratchVec1 = new THREE.Vector3();
const scratchMid = new THREE.Vector3();
const scratchDir = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
const upVector = new THREE.Vector3(0, 1, 0);

// Shared singleton geometries and materials
const sphereGeo = new THREE.SphereGeometry(0.35, 16, 16);
const coreGeo = new THREE.SphereGeometry(0.2, 12, 12);
const ringGeo = new THREE.RingGeometry(0.45, 0.55, 24);
const beamGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 6, 1, true);

const EMPTY_TARGETS: string[] = [];

export function UserParticles({ author, targetNodeIds = EMPTY_TARGETS, positions }: UserParticlesProps) {
  const groupRef = useRef<THREE.Group>(null);
  const authorsMapRef = useRef<Map<string, AuthorSlot>>(new Map());
  const [authorsList, setAuthorsList] = useState<AuthorSlot[]>([]);
  const reducedMotion = prefersReducedMotion();

  const authorName = author?.name?.trim() ?? '';
  const authorEmail = author?.email?.trim();
  const targetKey = targetNodeIds.join(',');

  // Update or register author when a new commit is announced
  useEffect(() => {
    if (!authorName) return;

    let slot = authorsMapRef.current.get(authorName);

    if (!slot) {
      const count = authorsMapRef.current.size;
      const angle = (count * 137.5 * Math.PI) / 180; // Golden angle distribution
      const radius = 16 + (count % 3) * 2.5;
      const height = ((count % 5) - 2) * 2;
      const restPos = new THREE.Vector3(Math.cos(angle) * radius, height, Math.sin(angle) * radius);

      slot = {
        name: authorName,
        email: authorEmail,
        color: getAuthorColor(authorName),
        initials: getAuthorInitials(authorName),
        angle,
        height,
        currentPos: restPos.clone(),
        targetPos: restPos.clone(),
        restPos,
        activityTimer: 1.0,
      };
      authorsMapRef.current.set(authorName, slot);
    } else {
      slot.activityTimer = 1.0;
    }

    // Determine target position: centroid of modified nodes
    if (targetNodeIds.length > 0 && positions) {
      scratchVec1.set(0, 0, 0);
      let validCount = 0;
      for (const id of targetNodeIds) {
        const pos = positions.get(id);
        if (pos) {
          scratchVec1.add(pos);
          validCount++;
        }
      }

      if (validCount > 0) {
        scratchVec1.divideScalar(validCount);
        // Position author slightly offset from the target cluster
        scratchDir.subVectors(slot.restPos, scratchVec1).normalize();
        slot.targetPos.copy(scratchVec1).addScaledVector(scratchDir, 3.5);
      } else {
        slot.targetPos.copy(slot.restPos);
      }
    } else {
      slot.targetPos.copy(slot.restPos);
    }

    setAuthorsList(Array.from(authorsMapRef.current.values()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorName, authorEmail, targetKey, positions]);

  // Frame loop: smooth easing towards targets, beam updates, slow orbital bobbing
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const slots = authorsMapRef.current;

    slots.forEach((slot) => {
      // Decay activity timer
      if (slot.activityTimer > 0) {
        slot.activityTimer = Math.max(0, slot.activityTimer - dt * 0.9);
      }

      if (reducedMotion) {
        slot.currentPos.copy(slot.restPos);
        return;
      }

      // If active (activityTimer > 0), swoop towards target cluster; otherwise return to restPos
      const destination = slot.activityTimer > 0.25 ? slot.targetPos : slot.restPos;
      slot.currentPos.lerp(destination, dt * 4.5);
    });
  });

  return (
    <group ref={groupRef} name='user-particles'>
      {authorsList.map((slot) => (
        <group key={slot.name} name={`author-${slot.name}`}>
          <UserAuthorEntity slot={slot} targetNodeIds={targetNodeIds} positions={positions} />
        </group>
      ))}
    </group>
  );
}

interface UserAuthorEntityProps {
  slot: AuthorSlot;
  targetNodeIds: string[];
  positions?: Map<string, THREE.Vector3>;
}

function UserAuthorEntity({ slot, targetNodeIds, positions }: UserAuthorEntityProps) {
  const meshGroupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const authorMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({ color: slot.color, transparent: true, opacity: 0.9 });
  }, [slot.color]);

  const coreMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({ color: '#ffffff' });
  }, []);

  const ringMat = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color: slot.color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
    });
  }, [slot.color]);

  useFrame((state) => {
    if (meshGroupRef.current) {
      meshGroupRef.current.position.copy(slot.currentPos);
      const scale = 1 + slot.activityTimer * 0.5;
      meshGroupRef.current.scale.set(scale, scale, scale);
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 1.5;
    }
  });

  // Calculate beam endpoints to modified nodes when active
  const activeTargets = useMemo(() => {
    if (slot.activityTimer <= 0.05 || !positions) return [];
    const valid: THREE.Vector3[] = [];
    for (const id of targetNodeIds) {
      const pos = positions.get(id);
      if (pos) valid.push(pos);
    }
    return valid.slice(0, 6); // Max 6 simultaneous beams for visual clarity & performance
  }, [slot.activityTimer, targetNodeIds, positions]);

  return (
    <>
      <group ref={meshGroupRef}>
        {/* Core glowing sphere */}
        <mesh geometry={sphereGeo} material={authorMat} />
        <mesh geometry={coreGeo} material={coreMat} />

        {/* Orbiting ring */}
        <mesh ref={ringRef} geometry={ringGeo} material={ringMat} />

        {/* Author Initials Billboard Label */}
        {/* @ts-ignore */}
        <Billboard follow={true} lockX={false} lockY={false} lockZ={false}>
          {/* @ts-ignore */}
          <Text
            position={[0, 0.75, 0]}
            fontSize={0.32}
            color='#ffffff'
            outlineWidth={0.04}
            outlineColor='#0f172a'
            font='/fonts/Inter-Bold.woff'
          >
            {slot.initials}
          </Text>
        </Billboard>
      </group>

      {/* Laser Beams connecting author to target modified nodes */}
      {activeTargets.map((targetPos, i) => (
        <UserLaserBeam
          key={`${slot.name}-beam-${i}`}
          startPos={slot.currentPos}
          endPos={targetPos}
          color={slot.color}
          opacity={slot.activityTimer}
        />
      ))}
    </>
  );
}

interface UserLaserBeamProps {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  color: string;
  opacity: number;
}

function UserLaserBeam({ startPos, endPos, color, opacity }: UserLaserBeamProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  const beamMaterial = useMemo(() => {
    return new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: Math.max(0, Math.min(0.85, opacity * 0.9)),
      blending: THREE.AdditiveBlending,
    });
  }, [color, opacity]);

  useFrame(() => {
    if (!meshRef.current) return;
    scratchDir.subVectors(endPos, startPos);
    const dist = scratchDir.length();
    if (dist < 0.01) {
      meshRef.current.visible = false;
      return;
    }

    meshRef.current.visible = true;
    scratchMid.addVectors(startPos, endPos).multiplyScalar(0.5);
    meshRef.current.position.copy(scratchMid);

    scratchDir.normalize();
    scratchQuat.setFromUnitVectors(upVector, scratchDir);
    meshRef.current.quaternion.copy(scratchQuat);
    meshRef.current.scale.set(1, dist, 1);
  });

  return <mesh ref={meshRef} geometry={beamGeo} material={beamMaterial} />;
}

export default UserParticles;
