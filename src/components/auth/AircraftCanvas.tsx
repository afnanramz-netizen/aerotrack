'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

const TRAIL_LENGTH = 40;
const STAR_COUNT = 1100;
const BODY_MATERIAL_PROPS = { color: '#0A1628', metalness: 0.35, roughness: 0.5 } as const;

const EARTH_RADIUS = 5.2;
const EARTH_POSITION: [number, number, number] = [0, -4.5, 0.6];
const EARTH_TEXTURE_W = 1024;
const EARTH_TEXTURE_H = 512;
const CLOUD_TEXTURE_SIZE = 512;

function Aircraft() {
  const group = useRef<THREE.Group>(null);
  const trailGeometry = useRef<THREE.BufferGeometry>(null);
  const trailPositions = useMemo(() => new Float32Array(TRAIL_LENGTH * 3), []);

  useFrame(({ clock }) => {
    if (!group.current) return;
    const t = clock.getElapsedTime();

    // An aircraft passing high over the globe: a slow, wide arc confined to
    // the upper "space" region so it never visually competes with Earth
    // filling the lower half of the frame.
    const x = Math.sin(t * 0.16) * 4.2 + Math.sin(t * 0.05) * 1.3;
    const y = 1.6 + Math.sin(t * 0.09 + 1.1) * 0.5;
    const z = Math.cos(t * 0.1) * 2.6 - 1;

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
      <group ref={group} scale={0.6}>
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

/** A deep starfield far behind everything else: a large point sphere, barely moving, gently twinkling. */
function Starfield() {
  const pointsRef = useRef<THREE.Points>(null);
  // Sized and seeded here, but never mutated directly — the actual fill
  // happens through the mounted Points object's own attribute in the effect
  // below, the same ref-mediated pattern used throughout this file.
  const positions = useMemo(() => new Float32Array(STAR_COUNT * 3), []);

  useEffect(() => {
    // Randomized after mount, not at allocation: calling Math.random() during
    // render (inside the useMemo above) would be impure.
    const attribute = pointsRef.current?.geometry.attributes.position;
    if (!attribute) return;
    const array = attribute.array as Float32Array;
    for (let i = 0; i < STAR_COUNT; i += 1) {
      // Points on a large sphere shell, so stars read as distant regardless
      // of camera angle, with a touch of radial jitter to avoid a hard edge.
      const radius = 30 + Math.random() * 25;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      array[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      array[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      array[i * 3 + 2] = radius * Math.cos(phi);
    }
    attribute.needsUpdate = true;
  }, []);

  useFrame(({ clock }) => {
    const material = pointsRef.current?.material as THREE.PointsMaterial | undefined;
    // eslint-disable-next-line react-hooks/immutability -- per-frame material mutation via a Three.js ref in R3F's own render loop, not React's render phase; the standard way to animate in react-three-fiber
    if (material) material.opacity = 0.55 + Math.sin(clock.getElapsedTime() * 0.3) * 0.2;
    if (pointsRef.current) pointsRef.current.rotation.y = clock.getElapsedTime() * 0.003;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#DCEEFF"
        size={1.6}
        transparent
        opacity={0.7}
        sizeAttenuation={false}
        toneMapped={false}
        fog={false}
      />
    </points>
  );
}

/**
 * Night-side Earth texture, drawn freehand on a canvas rather than sourced
 * from any photograph or map dataset: soft irregular landmasses plus
 * scattered golden city-light clusters. Not accurate geography — it only
 * needs to read as "a lit planet at night" at the size and distance it's
 * shown at.
 */
function paintNightEarthTexture(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const ocean = ctx.createLinearGradient(0, 0, 0, height);
  ocean.addColorStop(0, '#050c1c');
  ocean.addColorStop(0.5, '#071326');
  ocean.addColorStop(1, '#050c1c');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, width, height);

  const landmasses = [
    { x: 0.2, y: 0.4, rx: 0.17, ry: 0.22 },
    { x: 0.3, y: 0.62, rx: 0.07, ry: 0.14 },
    { x: 0.52, y: 0.33, rx: 0.14, ry: 0.17 },
    { x: 0.58, y: 0.56, rx: 0.1, ry: 0.16 },
    { x: 0.78, y: 0.3, rx: 0.16, ry: 0.19 },
    { x: 0.85, y: 0.55, rx: 0.08, ry: 0.1 },
  ];

  ctx.fillStyle = '#132340';
  for (const land of landmasses) {
    const cx = land.x * width;
    const cy = land.y * height;
    const rx = land.rx * width;
    const ry = land.ry * height;
    ctx.beginPath();
    const lobes = 10;
    for (let i = 0; i <= lobes; i += 1) {
      const angle = (i / lobes) * Math.PI * 2;
      const wobble = 0.75 + Math.random() * 0.5;
      const px = cx + Math.cos(angle) * rx * wobble;
      const py = cy + Math.sin(angle) * ry * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  // City-light clusters: denser near landmass centers and coastlines,
  // warm-white dots of varying size and brightness.
  for (const land of landmasses) {
    const cx = land.x * width;
    const cy = land.y * height;
    const rx = land.rx * width;
    const ry = land.ry * height;
    const clusterCount = 5 + Math.floor(Math.random() * 4);
    for (let c = 0; c < clusterCount; c += 1) {
      const clusterX = cx + (Math.random() - 0.5) * rx * 1.6;
      const clusterY = cy + (Math.random() - 0.5) * ry * 1.6;
      const dotCount = 8 + Math.floor(Math.random() * 14);
      for (let d = 0; d < dotCount; d += 1) {
        const px = clusterX + (Math.random() - 0.5) * rx * 0.5;
        const py = clusterY + (Math.random() - 0.5) * ry * 0.5;
        const size = 0.5 + Math.random() * 1.4;
        const warmth = Math.random();
        ctx.fillStyle = warmth > 0.6 ? '#ffe3a8' : '#fff3da';
        ctx.globalAlpha = 0.4 + Math.random() * 0.6;
        ctx.beginPath();
        ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

/** Soft, sparse cloud cover: alpha-only blobs on an otherwise transparent canvas. */
function paintCloudTexture(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.clearRect(0, 0, width, height);
  const puffCount = 70;
  for (let i = 0; i < puffCount; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 14 + Math.random() * 46;
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const alpha = 0.08 + Math.random() * 0.16;
    gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Allocates a blank canvas (sized, not yet painted) to feed one or more
 * declarative `<canvasTexture>` elements. The canvas is only ever read
 * (sized, handed to texture constructors) during render; painting it is a
 * separate, explicit step a caller does post-mount.
 */
function useBlankCanvas(width: number, height: number): HTMLCanvasElement {
  return useMemo(() => {
    const element = document.createElement('canvas');
    element.width = width;
    element.height = height;
    return element;
  }, [width, height]);
}

/**
 * Atmospheric rim glow: a Fresnel-style shader on a sphere slightly larger
 * than Earth, rendered back-face-only with additive blending — the standard
 * lightweight way to fake atmospheric scattering at a planet's limb.
 */
function AtmosphereGlow() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          uniform vec3 glowColor;
          void main() {
            float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.6);
            gl_FragColor = vec4(glowColor, clamp(intensity, 0.0, 1.0) * 0.85);
          }
        `,
        uniforms: { glowColor: { value: new THREE.Color('#3FCBFF') } },
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  return (
    <mesh scale={1.1} material={material}>
      <sphereGeometry args={[EARTH_RADIUS, 48, 48]} />
    </mesh>
  );
}

function Earth() {
  const meshRef = useRef<THREE.Mesh>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const surfaceCanvas = useBlankCanvas(EARTH_TEXTURE_W, EARTH_TEXTURE_H);
  const cloudCanvas = useBlankCanvas(CLOUD_TEXTURE_SIZE, CLOUD_TEXTURE_SIZE);

  // Two texture instances wrap the same canvas (one for `map`, one for
  // `emissiveMap`); both get `needsUpdate` once the canvas is actually
  // painted. Refs here are only touched inside effects, never during
  // render, same as every other mutation in this file.
  const surfaceMapRef = useRef<THREE.CanvasTexture>(null);
  const surfaceEmissiveRef = useRef<THREE.CanvasTexture>(null);
  const cloudMapRef = useRef<THREE.CanvasTexture>(null);

  useEffect(() => {
    const ctx = surfaceCanvas.getContext('2d');
    if (!ctx) return;
    // Uses Math.random() for a hand-painted, non-repeating look — done
    // here, post-mount, not during render.
    paintNightEarthTexture(ctx, EARTH_TEXTURE_W, EARTH_TEXTURE_H);
    if (surfaceMapRef.current) {
      surfaceMapRef.current.needsUpdate = true;
      surfaceMapRef.current.colorSpace = THREE.SRGBColorSpace;
    }
    if (surfaceEmissiveRef.current) {
      surfaceEmissiveRef.current.needsUpdate = true;
      surfaceEmissiveRef.current.colorSpace = THREE.SRGBColorSpace;
    }
  }, [surfaceCanvas]);

  useEffect(() => {
    const ctx = cloudCanvas.getContext('2d');
    if (!ctx) return;
    paintCloudTexture(ctx, CLOUD_TEXTURE_SIZE, CLOUD_TEXTURE_SIZE);
    if (cloudMapRef.current) cloudMapRef.current.needsUpdate = true;
  }, [cloudCanvas]);

  useFrame((_, delta) => {
    if (meshRef.current) meshRef.current.rotation.y += delta * 0.02;
    if (cloudsRef.current) cloudsRef.current.rotation.y += delta * 0.028;
  });

  return (
    <group position={EARTH_POSITION} rotation={[0.1, 0, 0.1]}>
      <mesh ref={meshRef}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <meshStandardMaterial emissive="#ffdfa6" emissiveIntensity={1.15} roughness={1} metalness={0}>
          <canvasTexture ref={surfaceMapRef} attach="map" args={[surfaceCanvas]} />
          <canvasTexture ref={surfaceEmissiveRef} attach="emissiveMap" args={[surfaceCanvas]} />
        </meshStandardMaterial>
      </mesh>
      <mesh ref={cloudsRef} scale={1.015}>
        <sphereGeometry args={[EARTH_RADIUS, 48, 48]} />
        <meshStandardMaterial transparent opacity={0.5} depthWrite={false}>
          <canvasTexture ref={cloudMapRef} attach="map" args={[cloudCanvas]} />
        </meshStandardMaterial>
      </mesh>
      <AtmosphereGlow />
    </group>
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
    <Canvas dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }} camera={{ position: [0, 0.5, 7.5], fov: 45 }}>
      <color attach="background" args={['#030611']} />
      <fog attach="fog" args={['#030611', 7, 18]} />
      <ambientLight intensity={0.3} color="#1677FF" />
      <directionalLight position={[4, 2, 6]} intensity={0.9} color="#9fd4ff" />
      <Starfield />
      <Earth />
      <Aircraft />
    </Canvas>
  );
}
