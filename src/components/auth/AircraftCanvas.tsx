'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

const TRAIL_LENGTH = 40;
const ATMOSPHERE_COUNT = 160;
const BODY_MATERIAL_PROPS = { color: '#0A1628', metalness: 0.35, roughness: 0.5 } as const;

function Aircraft() {
  const group = useRef<THREE.Group>(null);
  const trailGeometry = useRef<THREE.BufferGeometry>(null);
  const trailPositions = useMemo(() => new Float32Array(TRAIL_LENGTH * 3), []);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const t = clock.getElapsedTime();

    // Layered sine waves at unrelated frequencies read as a smooth,
    // non-repeating flight path rather than an obvious loop.
    const x = Math.sin(t * 0.21) * 3.2 + Math.sin(t * 0.07) * 1.1;
    const y = Math.sin(t * 0.17 + 1.3) * 1.1 + Math.sin(t * 0.05) * 0.6;
    const z = Math.cos(t * 0.13) * 2.4;

    const vx = x - group.current.position.x;
    const vy = y - group.current.position.y;
    group.current.position.set(x, y, z);

    // Bank into turns: roll follows lateral velocity, pitch follows vertical.
    group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, -vx * 6, 0.08);
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, vy * 2, 0.08);
    group.current.rotation.y = Math.PI / 2 + Math.atan2(vx, 0.08) * 0.3;

    const geometry = trailGeometry.current;
    const positionAttribute = geometry?.attributes.position;
    if (positionAttribute) {
      const positions = positionAttribute.array as Float32Array;
      positions.copyWithin(0, 3);
      positions[(TRAIL_LENGTH - 1) * 3] = x;
      positions[(TRAIL_LENGTH - 1) * 3 + 1] = y;
      positions[(TRAIL_LENGTH - 1) * 3 + 2] = z;
      positionAttribute.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={group}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.16, 1.6, 10]} />
          <meshStandardMaterial {...BODY_MATERIAL_PROPS} />
        </mesh>
        <mesh position={[0, 0, 0.82]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.07, 0.3, 10]} />
          <meshStandardMaterial {...BODY_MATERIAL_PROPS} />
        </mesh>
        <mesh position={[0, 0, -0.1]}>
          <boxGeometry args={[1.5, 0.03, 0.3]} />
          <meshStandardMaterial {...BODY_MATERIAL_PROPS} />
        </mesh>
        <mesh position={[0, 0.12, -0.72]}>
          <boxGeometry args={[0.03, 0.26, 0.22]} />
          <meshStandardMaterial {...BODY_MATERIAL_PROPS} />
        </mesh>
        <mesh position={[0, 0, -0.72]}>
          <boxGeometry args={[0.55, 0.02, 0.16]} />
          <meshStandardMaterial {...BODY_MATERIAL_PROPS} />
        </mesh>
        <mesh position={[0, -0.02, 0.1]}>
          <boxGeometry args={[1.56, 0.015, 0.06]} />
          <meshStandardMaterial color="#00D9FF" emissive="#00D9FF" emissiveIntensity={2} toneMapped={false} />
        </mesh>
      </group>
      <line>
        <bufferGeometry ref={trailGeometry}>
          <bufferAttribute attach="attributes-position" args={[trailPositions, 3]} />
        </bufferGeometry>
        <lineBasicMaterial color="#00D9FF" transparent opacity={0.35} toneMapped={false} />
      </line>
    </>
  );
}

function Atmosphere() {
  const pointsRef = useRef<THREE.Points>(null);
  // Used only to size and seed the buffer attribute in JSX below — never
  // mutated directly. The actual fill happens through the mounted Points
  // object's own attribute in the effect, the same ref-mediated pattern the
  // Aircraft() trail buffer above uses.
  const positions = useMemo(() => new Float32Array(ATMOSPHERE_COUNT * 3), []);

  useEffect(() => {
    // Randomized after mount, not at allocation: calling Math.random() during
    // render (inside the useMemo above) would be impure.
    const attribute = pointsRef.current?.geometry.attributes.position;
    if (!attribute) return;
    const array = attribute.array as Float32Array;
    for (let i = 0; i < ATMOSPHERE_COUNT; i += 1) {
      array[i * 3] = (Math.random() - 0.5) * 20;
      array[i * 3 + 1] = (Math.random() - 0.5) * 14;
      array[i * 3 + 2] = (Math.random() - 0.5) * 16 - 4;
    }
    attribute.needsUpdate = true;
  }, []);

  useFrame(({ clock }) => {
    const material = pointsRef.current?.material as THREE.PointsMaterial | undefined;
    // eslint-disable-next-line react-hooks/immutability -- per-frame material mutation via a Three.js ref in R3F's own render loop, not React's render phase; the standard way to animate in react-three-fiber
    if (material) material.opacity = 0.35 + Math.sin(clock.getElapsedTime() * 0.4) * 0.15;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#5FC9FF" size={0.035} transparent opacity={0.4} sizeAttenuation toneMapped={false} />
    </points>
  );
}

/**
 * Loaded only via `next/dynamic(..., { ssr: false })` from AircraftScene —
 * never imported server-side. No OrbitControls: the scene is purely
 * autonomous, since a user-draggable camera would itself be an
 * interaction-protection leak inside the auth gate.
 */
export function AircraftCanvas() {
  return (
    <Canvas dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0.6, 7], fov: 45 }}>
      <fog attach="fog" args={['#050B18', 6, 16]} />
      <ambientLight intensity={0.5} color="#1677FF" />
      <directionalLight position={[3, 4, 5]} intensity={1.1} color="#00D9FF" />
      <Atmosphere />
      <Aircraft />
    </Canvas>
  );
}
