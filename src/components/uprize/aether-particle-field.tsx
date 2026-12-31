'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   AITHER SWARM PARTICLE ENGINE — WebGL2 GLSL 300 es Engine
   Fused with Live AitherOS / BeadSpace Swarm Hubs & HDR Bloom Brilliance

   • Up to 1,048,576 interactive GPU particles via pure analytical `gl_VertexID`
     shaders (zero per-particle CPU loops, zero per-frame vertex uploads)
   • HDR-tuned additive radiance + soft dual-lobe glow (crisp hot cores + rich
     obsidian-glass electric-blue & amber nebula halos)
   • 6 live choreographies + 64-strand bundle morphing:
       0. Galaxy · 1. Iris · 2. Swarm Flock · 3. Metropolis · 4. Mercury · 5. Resonance
   • Live Swarm Gravity Hubs (`hubs`): 8 real fleet / agent / ShadowBroker nodes
     injected into the vertex shader — 16% of particles form glowing neural
     filaments streaming between the central Aither Core and each active hub
   • Smooth damped inertia 3D orbit, normalized zoom, passive pointer swirl,
     tab-hidden / reduced-motion / zero-intensity RAF gating, clean GL disposal,
     and crisp HiDPI 2D Canvas fallback if WebGL2 is unavailable
   ═══════════════════════════════════════════════════════════════════════════ */

import { memo, useEffect, useRef, useState } from 'react'
import {
  getAdaptiveFrameBudgetMs,
  isPageHidden,
  shallowEqualRecords,
  subscribePageVisibility,
} from '@/lib/perf-budget'

export type AetherSceneId = 0 | 1 | 2 | 3 | 4 | 5
export type ParticleDensity = 131072 | 262144 | 524288 | 1048576

export const MAX_PARTICLE_DPR = 2
export const STATS_REPORT_INTERVAL_MS = 2000
export const PARTICLE_IDLE_AFTER_MS = 1800

export function computeParticleBackingSize(
  clientW: number,
  clientH: number,
  rawDpr: number,
): { width: number; height: number; dpr: number } {
  const safeDpr = Math.max(1, Math.min(MAX_PARTICLE_DPR, Number.isFinite(rawDpr) && rawDpr > 0 ? rawDpr : 1))
  return {
    width: Math.max(1, Math.round(Math.max(1, clientW) * safeDpr)),
    height: Math.max(1, Math.round(Math.max(1, clientH) * safeDpr)),
    dpr: safeDpr,
  }
}

export interface OrbitCameraState {
  yaw: number
  pitch: number
  zoom: number
  targetYaw: number
  targetPitch: number
  targetZoom: number
  velYaw: number
  velPitch: number
}

export function createOrbitCameraState(): OrbitCameraState {
  return {
    yaw: 0,
    pitch: 0,
    zoom: 1.04,
    targetYaw: 0,
    targetPitch: 0,
    targetZoom: 1.04,
    velYaw: 0,
    velPitch: 0,
  }
}

export function stepOrbitCamera(
  cam: OrbitCameraState,
  dtSec: number,
  opts?: { dragging?: boolean; reducedMotion?: boolean },
): boolean {
  const dt = Math.min(0.05, Math.max(0.001, dtSec))
  if (opts?.reducedMotion) {
    cam.velYaw = 0
    cam.velPitch = 0
    cam.yaw = cam.targetYaw
    cam.pitch = cam.targetPitch
    cam.zoom = cam.targetZoom
    return false
  }

  let hasMomentum = false
  if (!opts?.dragging) {
    if (Math.abs(cam.velYaw) > 0.002 || Math.abs(cam.velPitch) > 0.002) {
      cam.targetYaw += cam.velYaw * dt
      cam.targetPitch = Math.max(-1.35, Math.min(1.35, cam.targetPitch + cam.velPitch * dt))
      const friction = Math.exp(-5.6 * dt)
      cam.velYaw *= friction
      cam.velPitch *= friction
      hasMomentum = true
    } else {
      cam.velYaw = 0
      cam.velPitch = 0
    }
  }

  const ease = 1 - Math.exp(-10.5 * dt)
  cam.yaw += (cam.targetYaw - cam.yaw) * ease
  cam.pitch += (cam.targetPitch - cam.pitch) * ease
  cam.zoom += (cam.targetZoom - cam.zoom) * ease

  const settled =
    !hasMomentum &&
    Math.abs(cam.targetYaw - cam.yaw) < 0.0004 &&
    Math.abs(cam.targetPitch - cam.pitch) < 0.0004 &&
    Math.abs(cam.targetZoom - cam.zoom) < 0.0004

  if (settled) {
    cam.yaw = cam.targetYaw
    cam.pitch = cam.targetPitch
    cam.zoom = cam.targetZoom
  }
  return !settled
}

export interface AetherSceneMeta {
  id: AetherSceneId
  name: string
  subtitle: string
}

export interface SwarmHubInput {
  id: string
  /** Normalized world coords roughly in [-1.5, 1.5]. */
  x: number
  y: number
  /** 0..1 activity / load intensity (drives filament brightness & flow speed). */
  activity: number
}

export const AETHER_SCENES: readonly AetherSceneMeta[] = [
  { id: 0, name: 'Galaxy', subtitle: '5-arm spiral swarm nebula' },
  { id: 1, name: 'Iris', subtitle: '1,800-fibre optical lattice' },
  { id: 2, name: 'Swarm Flock', subtitle: '3D agent murmuration streams' },
  { id: 3, name: 'Metropolis', subtitle: '3D grid towers & data lanes' },
  { id: 4, name: 'Mercury', subtitle: 'Domain-warped liquid core' },
  { id: 5, name: 'Resonance', subtitle: '80 BPM harmonic pulse rings' },
]

export const VERB_TO_AETHER_SCENE: Record<string, AetherSceneId> = {
  watch: 0,
  locate: 0,
  research: 1,
  read: 1,
  social: 2,
  fix: 2,
  news: 3,
  finance: 3,
  shop: 3,
  create: 4,
  listen: 5,
}

export interface AetherParticleFieldProps {
  scene: AetherSceneId
  particleCount?: ParticleDensity
  accentHex?: string
  secondaryHex?: string
  /** Radiance multiplier (default 1.0). */
  intensity?: number
  /** Enable full drag push/attract/orbit + wheel zoom. */
  interactive?: boolean
  /** Keep passive pointer hover force field active even when interactive=false. */
  hoverField?: boolean
  /** Force mode on primary drag when interactive=true. */
  dragMode?: 'push' | 'attract' | 'orbit'
  /** Increment to fire a radial shockwave burst across the particle swarm. */
  pulseNonce?: number
  /** Live swarm / GPU / OSINT hubs injected as GPU filament attractors. */
  hubs?: readonly SwarmHubInput[]
  /** Live LLM / swarm throughput scalar (0..1) accelerating filament streams. */
  swarmActivity?: number
  /** Optional FPS callback for HUD readout. */
  onStats?: (stats: { fps: number; particles: number; webgl2: boolean }) => void
  className?: string
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  if (clean.length !== 6) return [0.063, 0.725, 0.506]
  const n = parseInt(clean, 16)
  if (!Number.isFinite(n)) return [0.063, 0.725, 0.506]
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

const VERT_SHADER = `#version 300 es
precision highp float;
precision highp int;

uniform vec4 uStage;       // x=fromScene, y=toScene, z=morph(0..1), w=time
uniform vec4 uView;        // x=yaw, y=pitch, z=zoom, w=aspect
uniform vec4 uHand;        // x=ndcX, y=ndcY, z=sign(+1 push / -1 attract), w=strength(0..1)
uniform vec4 uAccent;      // rgb=primary accent, w=intensity
uniform vec4 uSecondary;   // rgb=secondary accent, w=pulseAge(sec)
uniform vec4 uHubs[8];     // xy=world pos, z=activity(0..1), w=enabled(0/1)
uniform vec2 uMeta;        // x=pointScale, y=swarmActivity(0..1)

out vec3 vColor;
out float vAlpha;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const vec3 GOLD = vec3(1.0, 0.56, 0.18);
const vec3 HONEY = vec3(1.0, 0.78, 0.36);
const vec3 ICE = vec3(0.22, 0.74, 0.97);
const vec3 BLUE = vec3(0.10, 0.34, 0.92);
const vec3 PEARL = vec3(0.95, 0.98, 1.0);

uint hashU(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  return x ^ (x >> 16u);
}
float rand1(uint x) {
  return float(hashU(x) >> 8u) * (1.0 / 16777216.0);
}
float sq(float x) { return x * x; }
float bell(float x) { return exp2(-1.44 * x * x); }
float band(float x, float w) { return bell(x / w); }
vec2 rot(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(v.x * c - v.y * s, v.y * c + v.x * s);
}
vec2 polar(float a) { return vec2(cos(a), sin(a)); }
vec3 spherePt(float u, float v) {
  float y = v * 2.0 - 1.0;
  vec2 r = polar(TAU * u) * sqrt(max(0.0, 1.0 - y * y));
  return vec3(r.x, y, r.y);
}
float hash2(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
  p3 += dot(p3, p3.yzx + 19.19);
  return fract((p3.x + p3.y) * p3.z);
}
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

struct Seed {
  float u, v, w, k, a, b, h, j;
  uint id;
};

struct Sample {
  vec3 p;
  vec3 c;
  float size;
};

Seed seedFor(uint i) {
  return Seed(
    rand1(i),
    rand1(i + 3232181u),
    rand1(i + 7598591u),
    rand1(i + 10687729u),
    rand1(i + 13799143u),
    rand1(i + 16778357u),
    rand1(i + 19473681u),
    rand1(i + 22469543u),
    i
  );
}

// Scene 0: Galaxy (wizzense/aether Cosmos.metal, HDR-boosted for crisp OLED radiance)
Sample sceneGalaxy(Seed s, float t) {
  float arm = floor(s.k * 5.0);
  float r = 1.92 * pow(s.u, 1.12);
  float fuzz = s.w + s.a + s.b - 1.5;
  float dust = s.h + s.v + s.j - 1.5;
  float angle = arm * TAU / 5.0 + 0.22 * sin(arm * 3.0) - 3.45 * log(r + 0.18) + 0.14 * t;
  angle += 0.14 * sin(r * 4.0 + arm + t * 0.16) + 0.09 * sin(arm * 7.0 + r * 9.0);
  float lane = floor(s.v * 13.0);
  angle += 0.29 * sin(lane * 3.4 + arm) + 0.046 * sin(14.0 * r + lane);
  angle += fuzz * (0.025 + 0.30 * sq(s.j)) + 0.26 * exp(-3.0 * r) * dust;
  float thickness = 0.025 + 0.09 * sq(s.j);
  float h = thickness * dust + 0.045 * sin(angle * 3.0 + 3.0 * r) * r;
  if (s.k < 0.14) {
    angle = s.v * TAU + 0.10 * t;
    h *= 1.9;
  }
  vec2 disk = polar(angle) * r;
  vec3 p = vec3(disk.x, h, disk.y);
  float cloud = n2(disk * 7.0 + n2(21.0 * disk));
  float hot = smoothstep(0.32, 0.86, cloud);
  vec3 c = mix(vec3(0.08, 0.20, 0.44), mix(ICE, uAccent.rgb, 0.62), hot);
  c = mix(c, mix(GOLD, uSecondary.rgb, 0.55), 0.70 * band(r - 0.66, 0.30));
  c = mix(c, PEARL, 0.55 * band(r, 0.38));
  c *= 0.22 + 0.42 * hot + 0.48 * pow(s.h, 6.0);
  c *= 1.0 - smoothstep(1.24, 1.96, r);
  if (s.k < 0.14) c *= 0.65;
  if (s.w > 0.990) c = mix(uAccent.rgb, PEARL, s.a) * (1.1 + 1.8 * s.h);
  if (s.k > 0.93) {
    p = spherePt(s.b, s.h) * (0.008 + 0.44 * pow(s.u, 2.0)) * vec3(1.0, 0.54, 1.0);
    c = mix(HONEY, uAccent.rgb, 0.35) * 0.24;
  }
  p.yz = rot(p.yz, -0.46 - 0.14 * sin(0.24 * t));
  p.xy = rot(p.xy, 0.22 + 0.03 * t);
  return Sample(p, c, s.w > 0.996 ? 4.2 : 2.1);
}

// Scene 1: Optical Iris (wizzense/aether Cosmos.metal)
float eyeLid(float x, float side) {
  float f = 1.0 - pow(min(1.0, abs(x)), 1.75);
  return 0.018 * x + side * (side > 0.0 ? 0.605 : 0.452) * f + 0.064 * sin(4.0 * x) * f;
}
Sample sceneIris(Seed s, float t) {
  float blink = 1.0 - 0.85 * band(fract(t / 7.5) - 0.5, 0.025);
  vec3 p;
  vec3 c;
  float sz = 1.95;
  if (s.k < 0.68) {
    float ray = floor(s.v * 1800.0);
    float a = ray * (TAU / 1800.0) + 0.04 * sin(t * 0.6 + ray * 0.05);
    float f = rand1(uint(ray) + 99u);
    float r0 = 0.22 + 0.025 * sin(t * 1.6) + 0.008 * sin(4.0 * t);
    float r = mix(r0, 0.78, s.u);
    float bend = 0.048 * sin(s.u * 9.0 + f * 6.28 + t * 0.7);
    vec2 xy = polar(a + bend) * r;
    p = vec3(xy.x, xy.y * blink, 0.12 * cos(s.u * PI) - 0.08 * r * r);
    float collar = band(s.u - 0.34, 0.09);
    c = mix(BLUE * 0.75, uAccent.rgb, smoothstep(0.05, 0.82, s.u));
    c = mix(c, mix(HONEY, uSecondary.rgb, 0.45), collar * (0.72 + 0.35 * f));
    c *= 0.24 + 0.46 * pow(f, 2.5) + 0.42 * collar;
  } else {
    float x = s.u * 2.0 - 1.0;
    float side = s.a > 0.47 ? 1.0 : -1.0;
    float y = eyeLid(x, side);
    p = vec3(x * 1.42, y * blink, 0.164 - 0.285 * x * x);
    float l = pow(s.v, 2.0);
    p.y += side * (l * 0.28 + 0.02 * sin(l * 8.0 + s.u * 7.0));
    p.x += x * l * 0.22;
    c = mix(uAccent.rgb, GOLD, s.v * 0.65) * (0.24 + 0.32 * s.h) * sq(1.0 - l);
    sz = 1.8;
  }
  p *= 1.18;
  return Sample(p, c, sz);
}

// Scene 2: 3D Agent Swarm Flock (wizzense/aether Life.metal flight)
Sample sceneFlock(Seed s, float t) {
  bool nearF = (s.id & 3u) == 0u;
  uint group = nearF ? (s.id / 2048u) : (s.id / 256u);
  float q = rand1(group + 38911u);
  float r = rand1(group + 41788u);
  float k = rand1(group + 63334u);
  float h = rand1(group + 78991u);
  float j = rand1(group + 87875u);
  float u = fract(q + 0.058 * t + 0.018 * sin(t * 0.74 + 6.28 * q));
  float x = (u - 0.5) * 4.8;
  float phase = x * 2.0 - t * 0.55;
  float y = 0.36 * sin(phase) + 0.52 * (r + k - 1.0) * (1.0 + 0.48 * sin(2.5 * x - t));
  float z = -0.65 + 0.52 * cos(phase) + (j + h - 1.0) * 1.25;
  float bank = 0.32 * cos(phase) + 0.24 * sin(6.28 * r + t);
  float span = nearF ? (0.075 + 0.09 * sq(h)) : (0.028 + 0.045 * sq(h));
  if (nearF) {
    x = (fract(q + t * 0.078) - 0.5) * 4.2;
    y = 0.34 * sin(x * 1.6 - t * 0.52) + 1.1 * (r - 0.5);
    z = 0.25 + 1.1 * (j - 0.5) + 0.18 * sin(t + h * 4.0);
  }
  float flap = t * (4.2 + r * 3.0) + TAU * j;
  float side = s.k > 0.5 ? 1.0 : -1.0;
  float w = s.u;
  vec3 b;
  if (s.w < 0.82) {
    float flex = sin(flap - 0.99 * w) * 0.65;
    float chord = (0.32 - 0.25 * w) * (0.7 + 0.3 * sin(PI * w));
    b.x = 0.15 * sin(4.9 * w) - 0.045 + (s.v - 0.5) * chord;
    b.z = w * side * sqrt(max(0.01, 1.0 - sq(flex)));
    b.y = 0.20 * sin(PI * w) + w * flex - 0.045 * w + 0.05 * s.v;
  } else {
    b = vec3((s.u - 0.5) * 0.9, 0.055 * sin(s.u * 6.0), (s.b - 0.5) * 0.14);
  }
  b.xz = rot(b.xz, 1.05 + 0.24 * sin(t * 0.9 + q * 16.0));
  b.xy = rot(b.xy, bank);
  vec3 p = vec3(x, y, z) + b * span;
  vec3 c = mix(uAccent.rgb * 0.85, HONEY, smoothstep(-0.4, 0.35, y + 0.2 * cos(phase) + 0.2 * j));
  c = mix(c, PEARL, 0.45 * pow(s.u, 3.0));
  if (nearF) c = mix(uSecondary.rgb, PEARL, s.v) * (0.24 + 0.52 * pow(s.v, 2.5));
  else c *= 0.28 * (0.45 + 0.95 * s.v);
  c *= 1.0 - smoothstep(1.85, 2.38, abs(x));
  return Sample(p, c, nearF ? 2.1 : 1.75);
}

// Scene 3: Metropolis Grid & Data Lanes (wizzense/aether Metamorphosis.metal)
Sample sceneMetropolis(Seed s, float t) {
  uint i = (s.id / 2048u) % 196u;
  uint row = i / 14u;
  uint col = i % 14u;
  float lot = rand1(i + 33841u);
  float f = rand1(i + 4326u);
  float g = rand1(i + 54577u);
  float x = (float(col) - 6.5) * 0.52 + 0.07 * (lot - 0.5);
  x += sign(x + 0.001) * 0.18;
  float z = 1.45 - 0.68 * float(row) + 0.08 * (f - 0.5);
  float height = 0.65 + 1.15 * sq(f) + 0.26 * lot;
  height *= 1.0 - 0.55 * smoothstep(-0.5, 1.45, z);
  float w = 0.115 + 0.095 * g;
  vec3 p;
  vec3 c;
  float sz = 2.15;
  if (s.k < 0.80) {
    float y = s.u;
    bool edge = s.k < 0.24;
    float wall = s.a > 0.5 ? 1.0 : -1.0;
    float lat = edge ? (s.w > 0.5 ? 1.0 : -1.0) : (floor(s.v * 13.0) / 12.0 - 0.5) * 1.85;
    if (!edge) y = floor(y * height * 32.0) / (height * 32.0);
    vec2 off = vec2(lat, wall) * w;
    if (s.b > 0.48) off = off.yx;
    p = vec3(x + off.x, y * height - 0.92, z + off.y);
    float lit = rand1(i * 7431u + uint(max(0.0, y * height * 32.0)) * 32u + uint(s.v * 13.0));
    c = mix(BLUE, uAccent.rgb, 0.42 + 0.58 * lot);
    if (f > 0.65) c = mix(uAccent.rgb, HONEY, 0.72);
    if (g > 0.85) c = uSecondary.rgb;
    c *= edge ? (0.36 + 0.48 * g) : (0.08 + 1.15 * smoothstep(0.50, 0.92, lit));
    c *= 0.42 + 0.64 * smoothstep(-0.78, 0.37, p.y);
  } else if (s.k < 0.94) {
    float lane = floor(s.v * 14.0);
    float zp = 2.6 - 10.0 * s.u;
    float line = lane - 6.5;
    float xp = line * 0.025 + 0.16 * sin(zp * 0.9 + 0.4);
    float pulse = fract((zp + t * (line > 0.0 ? 2.4 : -2.4)) * 0.55 + sin(lane * 126.0));
    p = vec3(xp, -0.45 + 0.07 * sin(zp * 0.5), zp);
    c = (line > 0.0 ? uSecondary.rgb : uAccent.rgb) * (0.22 + 1.05 * pow(pulse, 4.0));
    sz = 2.25;
  } else {
    float lane = floor(s.j * 8.0);
    float a = TAU * (s.v + t * 0.06);
    vec2 track = polar(a) * (1.85 + 0.025 * lane);
    p = vec3(track.x, 0.08 + 0.48 * sin(a + 0.68), track.y - 1.0);
    c = mix(uAccent.rgb, HONEY, 0.68) * (0.28 + 1.25 * pow(fract(a * 1.9 + lane * 0.19), 7.0));
  }
  p.xz = rot(p.xz, 0.18 * sin(0.28 * t));
  p.yz = rot(p.yz, -0.14);
  return Sample(p * 0.86, c, sz);
}

// Scene 4: Liquid Mercury Core (wizzense/aether Metamorphosis.metal)
float mercRadius(vec3 n, float t) {
  vec3 v = n * 3.7 + vec3(0.33 * t, 0.69 * t, 0.56 * t);
  v += 0.61 * sin(v.zxy * 1.18 + t * 0.64);
  float a = dot(sin(v), cos(v.yzx));
  return 0.78 + 0.12 * a + 0.05 * sin(3.7 * a + t) + 0.022 * sin(6.8 * a - t);
}
Sample sceneMercury(Seed s, float t) {
  vec3 n = spherePt(s.u, s.v);
  float r = mercRadius(n, t);
  vec3 p = n * r;
  float eps = 0.02;
  float rdx = mercRadius(normalize(n + vec3(eps, 0.0, 0.0)), t);
  float rdy = mercRadius(normalize(n + vec3(0.0, eps, 0.0)), t);
  float crest = clamp((r - 0.65) * 2.2, 0.0, 1.0);
  float rim = pow(1.0 - abs(n.z), 2.0);
  float spec = smoothstep(0.0, 0.12, abs(rdx - r) + abs(rdy - r));
  vec3 c = mix(vec3(0.10, 0.18, 0.30), uAccent.rgb, 0.45 + 0.55 * crest);
  c = mix(c, PEARL, 0.50 * rim + 0.40 * spec);
  c += uSecondary.rgb * 0.48 * pow(crest, 2.5);
  c *= 0.28 + 0.48 * rim + 0.38 * spec;
  if (s.k > 0.88) {
    vec2 orb = polar(s.a * TAU + t * (0.35 + 0.4 * s.j)) * (1.26 + 0.45 * s.w);
    p = vec3(orb.x, (s.h - 0.5) * 0.42 + 0.18 * sin(t + s.a * 12.0), orb.y);
    c = mix(uAccent.rgb, HONEY, s.b) * 0.58;
  }
  p.xz = rot(p.xz, t * 0.18);
  p.yz = rot(p.yz, 0.25 * sin(t * 0.25));
  return Sample(p * 1.15, c, s.k > 0.88 ? 2.4 : 1.95);
}

// Scene 5: 80 BPM Resonance Field (wizzense/aether Common.metal beat)
Sample sceneResonance(Seed s, float t) {
  float x = fract(t / 1.5);
  float beatVal = band(x - 0.11, 0.056) + 0.57 * band(x - 0.29, 0.075);
  float ringIdx = floor(s.k * 11.0);
  float baseR = 0.28 + ringIdx * 0.16;
  float ang = s.u * TAU + t * (0.14 * (mod(ringIdx, 2.0) > 0.5 ? 1.0 : -1.0));
  float wave = 0.08 * sin(ang * (3.0 + mod(ringIdx, 5.0)) + t * 2.2) + 0.12 * beatVal * band(baseR - 0.9 - x * 1.2, 0.32);
  float r = baseR + wave + (s.w - 0.5) * 0.055;
  vec2 xy = polar(ang) * r;
  float z = (s.v - 0.5) * 0.22 + 0.16 * cos(baseR * 5.0 - t * 3.1) * (0.5 + beatVal);
  vec3 p = vec3(xy.x, z, xy.y);
  p.yz = rot(p.yz, -0.58 + 0.12 * sin(t * 0.35));
  vec3 c = mix(uAccent.rgb, uSecondary.rgb, ringIdx / 11.0);
  c = mix(c, PEARL, 0.48 * beatVal);
  c *= 0.26 + 0.55 * beatVal + 0.34 * pow(s.h, 4.0);
  return Sample(p, c, 2.0 + 1.3 * beatVal);
}

Sample evalScene(int idx, Seed s, float t) {
  if (idx == 0) return sceneGalaxy(s, t);
  if (idx == 1) return sceneIris(s, t);
  if (idx == 2) return sceneFlock(s, t);
  if (idx == 3) return sceneMetropolis(s, t);
  if (idx == 4) return sceneMercury(s, t);
  return sceneResonance(s, t);
}

// Live Swarm Hub neural filaments: streams particles between Aither Core (0,0,0)
// and live BeadSpace / GPU / ShadowBroker hubs in real time
Sample evalSwarmHubFilament(Seed s, float t, uint hubSlot) {
  vec4 hub = uHubs[hubSlot];
  if (hub.w < 0.5) return sceneGalaxy(s, t);
  vec3 target = vec3(hub.x, hub.y, 0.12 * sin(t * 0.7 + float(hubSlot) * 1.3));
  float speed = 0.24 + 0.42 * max(hub.z, uMeta.y);
  float flow = fract(s.u + t * speed * (s.a > 0.35 ? 1.0 : -0.65));
  vec3 p;
  vec3 c;
  float sz = 2.0;

  if (s.k < 0.58) {
    // Arcing particle stream from Core -> Hub with organic helical ribbon spread
    vec3 mid = target * 0.5 + vec3(-target.y, target.x, 0.28) * (0.22 * sin(float(hubSlot) * 2.1 + s.v * 3.14));
    float inv = 1.0 - flow;
    p = inv * inv * vec3(0.0) + 2.0 * inv * flow * mid + flow * flow * target;
    float spread = (0.012 + 0.048 * sin(flow * PI)) * (0.4 + 0.9 * s.w);
    p += spherePt(s.b, s.h) * spread;
    float packet = band(fract(flow * 3.0 - t * speed), 0.09);
    c = mix(uAccent.rgb, uSecondary.rgb, flow) * (0.34 + 0.95 * packet + 0.45 * hub.z);
    c = mix(c, PEARL, 0.48 * packet);
    sz = 1.9 + 1.8 * packet;
  } else {
    // Orbiting luminous halo ring around the live fleet/agent hub
    float ang = s.u * TAU + t * (0.85 + 0.7 * hub.z) * (s.w > 0.5 ? 1.0 : -1.0);
    float rad = 0.09 + 0.13 * pow(s.v, 0.7) + 0.025 * sin(t * 3.0 + float(hubSlot));
    vec2 ring = polar(ang) * rad;
    p = target + vec3(ring.x, ring.y, (s.h - 0.5) * 0.08);
    c = mix(uAccent.rgb, PEARL, 0.42 + 0.35 * hub.z) * (0.42 + 0.65 * pow(s.b, 3.0));
    sz = 2.15 + 1.1 * hub.z;
  }
  return Sample(p, c, sz);
}

// Strand-bundle morph choreography (ported from wizzense/aether Render.metal)
Sample choreograph(Seed s) {
  int a = int(uStage.x + 0.5);
  int b = int(uStage.y + 0.5);
  float raw = clamp(uStage.z, 0.0, 1.0);
  float t = uStage.w;
  Sample fromS = evalScene(a, s, t);
  if (raw <= 0.001 || a == b) return fromS;
  Sample toS = evalScene(b, s, t);
  if (raw >= 0.999) return toS;

  float lane = floor(s.v * 63.0);
  float j = rand1(uint(lane) + 1302u);
  float l = rand1(uint(lane) + 822u);
  float phase = 0.5 + 0.33 * sin(2.74 * fromS.p.x + 1.54 * fromS.p.y + s.a) + 0.17 * sin(3.1 * fromS.p.z + s.b);
  float enter = smoothstep(0.137 * phase, 0.44 + 0.131 * j, raw);
  float leave = smoothstep(0.437 + 0.11 * l, 0.869 + 0.131 * phase, raw);

  float q = s.u * TAU + 0.53 * t + 1.91 * j + 0.6 * l;
  float rad = 0.494 + 0.681 * j;
  vec2 circ = polar(q) * (rad + 0.09 * sin(q * 3.0 + t + 4.0 * l));
  vec3 path = vec3(circ.x, circ.y * 0.72, 0.39 * sin(q * 2.0 + l * 6.0 + t));
  path.xy = rot(path.xy, 0.34 * sin(t * 0.92));
  vec3 curl = sin(path.yzx * 3.0 + t * 0.63) - cos(path.zxy * 3.0 + t * 0.49);
  path += 0.097 * curl + spherePt(s.h, s.k) * (0.024 + 0.25 * pow(s.w, 5.0));

  vec3 p = mix(mix(fromS.p, path, enter), toS.p, leave);
  vec3 threadCol = mix(uAccent.rgb, uSecondary.rgb, smoothstep(0.28, 0.68, j)) * (0.34 + 0.55 * pow(s.b, 3.0));
  vec3 c = mix(mix(fromS.c, threadCol, enter), toS.c, leave);
  return Sample(p, c, mix(fromS.size, toS.size, smoothstep(0.0, 1.0, raw)));
}

void main() {
  uint id = uint(gl_VertexID);
  Seed s = seedFor(id);
  float t = uStage.w;

  Sample q;
  uint modSlot = id % 48u;
  if (modSlot < 8u && uHubs[modSlot].w > 0.5) {
    // 16.6% of particles form live neural streams & halos on real fleet/agent hubs
    q = evalSwarmHubFilament(s, t, modSlot);
  } else if (modSlot == 47u) {
    // Distant starfield depth layer
    q.p = spherePt(s.u, s.v) * (1.6 + 3.2 * s.w);
    q.p.xz = rot(q.p.xz, 0.016 * t);
    q.p.xy = rot(q.p.xy, 0.024 * t);
    q.c = mix(uAccent.rgb, PEARL, s.j) * (0.16 + 1.15 * pow(s.h, 9.0));
    q.c *= 0.72 + 0.28 * sin(s.a * 16.0 + t * (0.6 + s.w));
    q.size = 1.6 + 2.4 * pow(s.h, 4.0);
  } else {
    q = choreograph(s);
  }

  vec3 p = q.p;

  // Radial swarm pulse burst triggered on agent dispatch / verb fire
  float pulseAge = uSecondary.w;
  if (pulseAge >= 0.0 && pulseAge < 2.2) {
    float waveR = pulseAge * 1.95;
    float d = length(p);
    float ring = band(d - waveR, 0.20) * (1.0 - pulseAge / 2.2);
    p += normalize(p + vec3(0.0001)) * ring * 0.26;
    q.c += mix(uAccent.rgb, PEARL, 0.55) * ring * 1.35;
    q.size += ring * 2.6;
  }

  // Camera orbit rotation
  p.xz = rot(p.xz, uView.x);
  p.yz = rot(p.yz, uView.y);

  // Perspective projection
  float camZ = 3.75 / max(0.35, uView.z);
  float z = camZ - p.z;
  float invZ = 1.0 / max(0.35, z);
  float focal = 1.96;
  vec2 ndc = vec2(p.x * focal * invZ / max(0.4, uView.w), p.y * focal * invZ);

  // Interactive pointer GPU force field (push / Shift-attract / hover swirl)
  if (uHand.w > 0.001) {
    vec2 diff = ndc - uHand.xy;
    diff.x *= uView.w;
    float dist = length(diff);
    float falloff = exp(-dist * dist * 9.5) * uHand.w;
    vec2 dir = dist > 0.0001 ? diff / dist : vec2(0.0, 1.0);
    vec2 force = dir * uHand.z * falloff * 0.42;
    force += vec2(-dir.y, dir.x) * falloff * 0.16;
    ndc += vec2(force.x / max(0.4, uView.w), force.y);
    q.c += mix(uAccent.rgb, PEARL, 0.35) * falloff * 0.85;
    q.size += falloff * 2.1;
  }

  gl_Position = vec4(ndc, clamp((z - 0.5) / 10.0, -0.99, 0.99), 1.0);
  gl_PointSize = clamp(q.size * invZ * 2.65 * uMeta.x, 1.4, 10.5);
  // Soft HDR exposure lift so additive nebula pops without blowing out
  vec3 lifted = q.c * uAccent.w * 2.15;
  vColor = lifted / (1.0 + lifted * 0.28);
  vAlpha = clamp(invZ * 2.05, 0.14, 1.0);
}
`

const FRAG_SHADER = `#version 300 es
precision mediump float;

in vec3 vColor;
in float vAlpha;
out vec4 outColor;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  float core = exp(-r2 * 24.0);
  float halo = exp(-r2 * 5.8) * 0.52;
  float glow = min(1.0, core + halo);
  vec3 col = vColor * glow * vAlpha;
  outColor = vec4(col, glow * vAlpha);
}
`

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type)
  if (!sh) return null
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh)
    return null
  }
  return sh
}

function readReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  const mediaMatch =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const attrMatch =
    typeof document !== 'undefined' &&
    document.documentElement?.getAttribute('data-reduce-motion') === 'true'
  return mediaMatch || attrMatch
}

function draw2DFallback(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  scene: AetherSceneId,
  intensity: number,
  yaw: number,
  zoom: number,
  accentHex: string,
  secondaryHex: string,
  hubs: readonly SwarmHubInput[],
  pointerX: number,
  pointerY: number,
  pulseAge: number,
) {
  ctx.clearRect(0, 0, w, h)
  if (intensity <= 0.001) return

  const clampedIntensity = Math.min(1.35, Math.max(0.05, intensity))
  ctx.globalCompositeOperation = 'lighter'
  const cx = w * 0.5
  const cy = h * 0.5
  const scale = Math.min(w, h) * 0.36 * zoom

  // Scene-aware lightweight 2D fallback swarm (1,400 crisp particles — silky 60fps even on software Canvas2D)
  const total = 1400
  for (let i = 0; i < total; i++) {
    const u = (i * 0.6180339887) % 1
    let px = cx
    let py = cy
    let alpha = 0.55

    if (scene === 1) {
      // Iris: radial optical fibres
      const ang = (i / total) * Math.PI * 2 + yaw * 0.6 + 0.04 * Math.sin(t * 0.7 + i * 0.05)
      const r = (0.28 + 0.68 * u) * scale
      px = cx + Math.cos(ang) * r
      py = cy + Math.sin(ang) * r * 0.88
      alpha = (0.2 + 0.55 * (1 - Math.abs(u - 0.38))) * clampedIntensity
    } else if (scene === 2) {
      // Swarm Flock: undulating horizontal murmuration streams
      const flow = (u + t * 0.075) % 1
      const x = (flow - 0.5) * w * 0.92
      const lane = ((i % 11) - 5) * 0.11
      const y = (Math.sin(flow * Math.PI * 3 - t * 0.65 + lane * 4) * 0.34 + lane) * scale
      px = cx + x
      py = cy + y
      alpha = Math.sin(flow * Math.PI) * 0.68 * clampedIntensity
    } else if (scene === 3) {
      // Metropolis: structured isometric data lattice
      const col = (i % 20) - 9.5
      const row = Math.floor(i / 20) % 14 - 6.5
      const elev = ((i * 7) % 19) * 0.035
      const rotX = col * Math.cos(yaw * 0.3 + 0.25) - row * Math.sin(yaw * 0.3 + 0.25)
      const rotY = col * Math.sin(yaw * 0.3 + 0.25) + row * Math.cos(yaw * 0.3 + 0.25)
      px = cx + rotX * scale * 0.11
      py = cy + rotY * scale * 0.065 - elev * scale * (0.4 + 0.6 * Math.sin(t + col))
      alpha = (0.22 + 0.48 * u) * clampedIntensity
    } else if (scene === 4) {
      // Mercury: liquid shimmering sphere
      const phi = Math.acos(1 - 2 * u)
      const theta = i * 2.39996 + t * 0.24 + yaw
      const ripple = 1 + 0.09 * Math.sin(phi * 5 + t * 1.4) * Math.cos(theta * 3 - t)
      const r = scale * 0.82 * ripple
      px = cx + Math.sin(phi) * Math.cos(theta) * r
      py = cy + Math.cos(phi) * r
      alpha = (0.18 + 0.54 * Math.abs(Math.sin(phi))) * clampedIntensity
    } else if (scene === 5) {
      // Resonance: 80 BPM concentric pulse rings
      const ring = (i % 9) + 1
      const beat = Math.exp(-Math.pow((((t / 1.5) % 1) - 0.14) / 0.09, 2))
      const ang = u * Math.PI * 2 + t * (ring % 2 === 0 ? 0.18 : -0.14) + yaw
      const r = (0.14 + ring * 0.11 + beat * 0.05) * scale
      px = cx + Math.cos(ang) * r
      py = cy + Math.sin(ang) * r * 0.64
      alpha = (0.24 + 0.48 * beat) * clampedIntensity
    } else {
      // Galaxy: 5-arm logarithmic spiral nebula
      const arm = i % 5
      const r = Math.pow(u, 0.85) * 1.25
      const ang = arm * ((Math.PI * 2) / 5) - 3.2 * Math.log(r + 0.18) + t * 0.18 + yaw + (i % 13) * 0.03
      px = cx + Math.cos(ang) * r * scale * 1.22
      py = cy + Math.sin(ang) * r * scale * 0.72
      alpha = Math.max(0.08, (1 - r / 1.35) * 0.72) * clampedIntensity
    }

    // Interactive pointer ripple
    const dx = px - pointerX
    const dy = py - pointerY
    const d2 = dx * dx + dy * dy
    if (d2 > 1 && d2 < 28000) {
      const f = (1 - d2 / 28000) * 26
      const inv = 1 / Math.sqrt(d2)
      px += dx * inv * f
      py += dy * inv * f
    }

    ctx.fillStyle = i % 3 === 0 ? secondaryHex : accentHex
    ctx.globalAlpha = Math.min(1, alpha)
    const sz = i % 19 === 0 ? 2.4 : 1.45
    ctx.fillRect(px, py, sz, sz)
  }

  // Live hub neural filaments
  for (let hIdx = 0; hIdx < hubs.length; hIdx++) {
    const hb = hubs[hIdx]
    const hx = cx + hb.x * scale * 0.85
    const hy = cy - hb.y * scale * 0.85
    ctx.globalAlpha = Math.min(1, (0.22 + hb.activity * 0.35) * clampedIntensity)
    ctx.strokeStyle = accentHex
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(hx, hy)
    ctx.stroke()
    for (let k = 0; k < 20; k++) {
      const p = (k / 20 + t * (0.28 + hb.activity * 0.3)) % 1
      const fx = cx + (hx - cx) * p
      const fy = cy + (hy - cy) * p
      ctx.globalAlpha = Math.min(1, 0.7 * clampedIntensity)
      ctx.fillStyle = k % 4 === 0 ? '#F1F5F9' : secondaryHex
      ctx.fillRect(fx - 1, fy - 1, 2.2, 2.2)
    }
  }

  if (pulseAge >= 0 && pulseAge < 2.0) {
    ctx.globalAlpha = Math.max(0, (1 - pulseAge / 2.0) * 0.55 * clampedIntensity)
    ctx.strokeStyle = accentHex
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, cy, pulseAge * scale * 1.4, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

function AetherParticleFieldImpl({
  scene,
  particleCount = 262144,
  accentHex = '#38BDF8',
  secondaryHex = '#F5A642',
  intensity = 1.0,
  interactive = true,
  hoverField = true,
  dragMode = 'push',
  pulseNonce = 0,
  hubs = [],
  swarmActivity = 0.45,
  onStats,
  className = '',
}: AetherParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [use2D, setUse2D] = useState(false)
  const [restoreEpoch, setRestoreEpoch] = useState(0)

  const targetSceneRef = useRef<AetherSceneId>(scene)
  const fromSceneRef = useRef<AetherSceneId>(scene)
  const morphRef = useRef(1.0)
  const countRef = useRef<number>(particleCount)
  const accentRef = useRef<[number, number, number]>(hexToRgbNorm(accentHex))
  const secondaryRef = useRef<[number, number, number]>(hexToRgbNorm(secondaryHex))
  const accentHexRef = useRef(accentHex)
  const secondaryHexRef = useRef(secondaryHex)
  const intensityRef = useRef<number>(intensity)
  const dragModeRef = useRef(dragMode)
  const hubsRef = useRef<readonly SwarmHubInput[]>(hubs)
  const swarmActivityRef = useRef(swarmActivity)
  const pulseStartRef = useRef<number>(-10)
  const clockRef = useRef<number>(0)
  const onStatsRef = useRef(onStats)
  const lastReportedStatsRef = useRef<{ fps: number; particles: number; webgl2: boolean } | null>(null)
  const wakeLoopRef = useRef<(() => void) | null>(null)
  const markActiveRef = useRef<(() => void) | null>(null)

  const emitStatsIfChanged = (next: { fps: number; particles: number; webgl2: boolean }) => {
    if (shallowEqualRecords(lastReportedStatsRef.current, next)) return
    lastReportedStatsRef.current = next
    onStatsRef.current?.(next)
  }

  useEffect(() => {
    onStatsRef.current = onStats
  }, [onStats])
  useEffect(() => {
    if (scene !== targetSceneRef.current) {
      fromSceneRef.current = targetSceneRef.current
      targetSceneRef.current = scene
      morphRef.current = readReducedMotion() ? 1.0 : 0.0
      markActiveRef.current?.()
      wakeLoopRef.current?.()
    }
  }, [scene])
  useEffect(() => {
    countRef.current = particleCount
    wakeLoopRef.current?.()
  }, [particleCount])
  useEffect(() => {
    accentHexRef.current = accentHex
    accentRef.current = hexToRgbNorm(accentHex)
    wakeLoopRef.current?.()
  }, [accentHex])
  useEffect(() => {
    secondaryHexRef.current = secondaryHex
    secondaryRef.current = hexToRgbNorm(secondaryHex)
    wakeLoopRef.current?.()
  }, [secondaryHex])
  useEffect(() => {
    intensityRef.current = intensity
    markActiveRef.current?.()
    wakeLoopRef.current?.()
  }, [intensity])
  useEffect(() => {
    dragModeRef.current = dragMode
  }, [dragMode])
  useEffect(() => {
    hubsRef.current = hubs
    wakeLoopRef.current?.()
  }, [hubs])
  useEffect(() => {
    swarmActivityRef.current = swarmActivity
    wakeLoopRef.current?.()
  }, [swarmActivity])
  useEffect(() => {
    if (pulseNonce > 0) {
      pulseStartRef.current = clockRef.current
      markActiveRef.current?.()
      wakeLoopRef.current?.()
    }
  }, [pulseNonce])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let disposed = false
    let reduceMotion = readReducedMotion()
    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null

    let gl: WebGL2RenderingContext | null = null
    if (!use2D) {
      try {
        gl = canvas.getContext('webgl2', {
          alpha: true,
          antialias: false,
          depth: false,
          powerPreference: 'high-performance',
          premultipliedAlpha: true,
        })
      } catch {
        gl = null
      }
    }

    if (!gl) {
      // High-craft HiDPI 2D Canvas swarm fallback (never blank, mounts once cleanly with zero flash)
      if (!use2D) {
        setUse2D(true)
        return
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const cam = createOrbitCameraState()
      let px = -9999
      let py = -9999
      let cssW = Math.max(1, canvas.clientWidth)
      let cssH = Math.max(1, canvas.clientHeight)
      let dpr = 1
      let raf2 = 0
      let last2 = performance.now()
      let lastPaint2 = 0
      let lastActive2 = performance.now()
      let renderedIntensity = intensityRef.current

      const resize2D = () => {
        cssW = Math.max(1, canvas.clientWidth)
        cssH = Math.max(1, canvas.clientHeight)
        const next = computeParticleBackingSize(cssW, cssH, window.devicePixelRatio || 1)
        dpr = next.dpr
        if (canvas.width !== next.width || canvas.height !== next.height) {
          canvas.width = next.width
          canvas.height = next.height
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        lastPaint2 = 0
        schedule2D()
      }

      const paint2D = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - last2) / 1000))
        last2 = now
        if (!reduceMotion) clockRef.current += dt
        const camMoving = stepOrbitCamera(cam, dt, { reducedMotion: reduceMotion })
        renderedIntensity += (intensityRef.current - renderedIntensity) * (reduceMotion ? 1 : Math.min(1, dt * 8))
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        draw2DFallback(
          ctx,
          cssW,
          cssH,
          clockRef.current,
          targetSceneRef.current,
          renderedIntensity,
          cam.yaw,
          cam.zoom,
          accentHexRef.current,
          secondaryHexRef.current,
          hubsRef.current,
          px,
          py,
          clockRef.current - pulseStartRef.current,
        )
        return camMoving
      }

      const tick2 = (now: number) => {
        raf2 = 0
        if (disposed || isPageHidden()) return
        const pulseAge2 = clockRef.current - pulseStartRef.current
        const isIdle2 =
          Math.abs(intensityRef.current - renderedIntensity) <= 0.005 &&
          !(pulseAge2 >= 0 && pulseAge2 < 2.0) &&
          now - lastActive2 > PARTICLE_IDLE_AFTER_MS
        const budgetMs = getAdaptiveFrameBudgetMs({
          idle: isIdle2,
          hidden: false,
          reducedMotion: reduceMotion,
        })
        if (Number.isFinite(budgetMs) && lastPaint2 > 0 && now - lastPaint2 < budgetMs - 1) {
          raf2 = requestAnimationFrame(tick2)
          return
        }
        lastPaint2 = now
        const camMoving = paint2D(now)
        if ((!reduceMotion || camMoving) && (intensityRef.current > 0.001 || renderedIntensity > 0.005)) {
          raf2 = requestAnimationFrame(tick2)
        }
      }

      const schedule2D = () => {
        if (disposed || isPageHidden()) return
        if (raf2) return
        last2 = performance.now()
        raf2 = requestAnimationFrame(tick2)
      }

      markActiveRef.current = () => {
        lastActive2 = performance.now()
        lastPaint2 = 0
      }
      wakeLoopRef.current = schedule2D
      resize2D()
      const ro2 = new ResizeObserver(resize2D)
      ro2.observe(canvas)

      const onMove2D = (e: PointerEvent) => {
        if (!interactive && !hoverField) return
        const r = canvas.getBoundingClientRect()
        px = e.clientX - r.left
        py = e.clientY - r.top
        lastActive2 = performance.now()
        if (reduceMotion) schedule2D()
      }
      const onWheel2D = (e: WheelEvent) => {
        if (!interactive) return
        e.preventDefault()
        const normDelta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY
        const factor = Math.exp(-Math.max(-180, Math.min(180, normDelta)) * 0.0016)
        cam.targetZoom = Math.max(0.55, Math.min(2.4, cam.targetZoom * factor))
        lastActive2 = performance.now()
        schedule2D()
      }
      const onVis2D = () => {
        if (isPageHidden()) {
          if (raf2) {
            cancelAnimationFrame(raf2)
            raf2 = 0
          }
        } else {
          lastPaint2 = 0
          schedule2D()
        }
      }
      const onMotion2D = () => {
        reduceMotion = readReducedMotion()
        lastPaint2 = 0
        schedule2D()
      }

      window.addEventListener('pointermove', onMove2D, { passive: true })
      if (interactive) canvas.addEventListener('wheel', onWheel2D, { passive: false })
      document.addEventListener('visibilitychange', onVis2D)
      const unsubVis2D = subscribePageVisibility(onVis2D)
      mql?.addEventListener?.('change', onMotion2D)
      const mo2 =
        typeof MutationObserver !== 'undefined'
          ? new MutationObserver(onMotion2D)
          : null
      mo2?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] })

      emitStatsIfChanged({ fps: reduceMotion ? 0 : 30, particles: 1400, webgl2: false })
      return () => {
        disposed = true
        wakeLoopRef.current = null
        markActiveRef.current = null
        if (raf2) cancelAnimationFrame(raf2)
        ro2.disconnect()
        mo2?.disconnect()
        unsubVis2D()
        window.removeEventListener('pointermove', onMove2D)
        if (interactive) canvas.removeEventListener('wheel', onWheel2D)
        document.removeEventListener('visibilitychange', onVis2D)
        mql?.removeEventListener?.('change', onMotion2D)
        canvas.width = 0
        canvas.height = 0
      }
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER)
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER)
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs)
      if (fs) gl.deleteShader(fs)
      setUse2D(true)
      return
    }

    const prog = gl.createProgram()
    if (!prog) {
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      setUse2D(true)
      return
    }
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      setUse2D(true)
      return
    }

    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.useProgram(prog)

    const uStage = gl.getUniformLocation(prog, 'uStage')
    const uView = gl.getUniformLocation(prog, 'uView')
    const uHand = gl.getUniformLocation(prog, 'uHand')
    const uAccent = gl.getUniformLocation(prog, 'uAccent')
    const uSecondary = gl.getUniformLocation(prog, 'uSecondary')
    const uHubs = gl.getUniformLocation(prog, 'uHubs[0]')
    const uMeta = gl.getUniformLocation(prog, 'uMeta')
    const hubBuf = new Float32Array(32)

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.disable(gl.DEPTH_TEST)

    const cam = createOrbitCameraState()
    let handX = 0
    let handY = 0
    let handSign = 1.0
    let handStrength = 0
    let handTarget = 0
    let renderedIntensity = intensityRef.current
    let dragging = false
    let orbitDragging = false
    let activePointerId: number | null = null
    let lastX = 0
    let lastY = 0
    let lastMoveTs = 0
    let currentDpr = 1
    let contextLost = false
    let raf = 0
    let lastTs = performance.now()
    let lastPaintTs = 0
    let lastInteractionTs = performance.now()
    let frameCount = 0
    let fpsTimer = lastTs

    const stopLoop = () => {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const paintGlFrame = (now: number) => {
      if (disposed || contextLost || !gl || gl.isContextLost()) return
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      if (!reduceMotion) clockRef.current += dt

      if (morphRef.current < 1.0) {
        morphRef.current = reduceMotion ? 1.0 : Math.min(1.0, morphRef.current + dt * 0.68)
      }
      const camMoving = stepOrbitCamera(cam, dt, { dragging: dragging && orbitDragging, reducedMotion: reduceMotion })
      handStrength += (handTarget - handStrength) * (reduceMotion ? 1 : Math.min(1, dt * 8))
      renderedIntensity +=
        (intensityRef.current - renderedIntensity) * (reduceMotion ? 1 : Math.min(1, dt * 7.5))

      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      // When hidden by tier switch (intensity === 0), clear once and pause GPU draw calls completely
      if (renderedIntensity <= 0.001 && intensityRef.current <= 0.001) {
        renderedIntensity = 0
        return
      }

      const aspect = canvas.width / Math.max(1, canvas.height)
      const count = reduceMotion ? Math.min(countRef.current, 65536) : countRef.current
      const densityCompensation = Math.sqrt(262144 / Math.max(65536, count))
      const [ar, ag, ab] = accentRef.current
      const [sr, sg, sb] = secondaryRef.current
      const pulseAge = clockRef.current - pulseStartRef.current

      // Pack live swarm hubs into uniform vec4[8]
      const liveHubs = hubsRef.current
      hubBuf.fill(0)
      for (let i = 0; i < Math.min(8, liveHubs.length); i++) {
        const hb = liveHubs[i]
        hubBuf[i * 4] = hb.x
        hubBuf[i * 4 + 1] = hb.y
        hubBuf[i * 4 + 2] = hb.activity
        hubBuf[i * 4 + 3] = 1.0
      }

      gl.useProgram(prog)
      gl.bindVertexArray(vao)
      gl.uniform4f(uStage, fromSceneRef.current, targetSceneRef.current, morphRef.current, clockRef.current)
      gl.uniform4f(uView, cam.yaw, cam.pitch, cam.zoom, aspect)
      gl.uniform4f(uHand, handX, handY, handSign, handStrength)
      gl.uniform4f(uAccent, ar, ag, ab, renderedIntensity * densityCompensation)
      gl.uniform4f(uSecondary, sr, sg, sb, pulseAge >= 0 ? pulseAge : -1.0)
      if (uHubs) gl.uniform4fv(uHubs, hubBuf)
      gl.uniform2f(uMeta, Math.min(currentDpr, 1.75), swarmActivityRef.current)

      gl.drawArrays(gl.POINTS, 0, count)

      frameCount++
      if (now - fpsTimer >= STATS_REPORT_INTERVAL_MS) {
        const fps = reduceMotion ? 0 : Math.round((frameCount * 1000) / (now - fpsTimer))
        frameCount = 0
        fpsTimer = now
        emitStatsIfChanged({ fps, particles: count, webgl2: true })
      }

      const needsAnotherFrame =
        !reduceMotion ||
        camMoving ||
        morphRef.current < 1.0 ||
        Math.abs(intensityRef.current - renderedIntensity) > 0.005

      if (needsAnotherFrame && (intensityRef.current > 0.001 || renderedIntensity > 0.005)) {
        raf = requestAnimationFrame(renderFrame)
      }
    }

    const renderFrame = (now: number) => {
      raf = 0
      if (disposed || isPageHidden() || contextLost) return
      const pulseAge = clockRef.current - pulseStartRef.current
      const isIdle =
        !dragging &&
        morphRef.current >= 1.0 &&
        Math.abs(intensityRef.current - renderedIntensity) <= 0.005 &&
        Math.abs(handTarget - handStrength) <= 0.01 &&
        Math.abs(cam.velYaw) <= 0.002 &&
        Math.abs(cam.velPitch) <= 0.002 &&
        Math.abs(cam.targetZoom - cam.zoom) <= 0.001 &&
        !(pulseAge >= 0 && pulseAge < 2.2) &&
        now - lastInteractionTs > PARTICLE_IDLE_AFTER_MS
      const budgetMs = getAdaptiveFrameBudgetMs({
        idle: isIdle,
        hidden: false,
        reducedMotion: reduceMotion,
      })
      if (Number.isFinite(budgetMs) && lastPaintTs > 0 && now - lastPaintTs < budgetMs - 1) {
        raf = requestAnimationFrame(renderFrame)
        return
      }
      lastPaintTs = now
      paintGlFrame(now)
    }

    const scheduleGl = () => {
      if (disposed || isPageHidden() || contextLost) return
      if (raf) return
      lastTs = performance.now()
      raf = requestAnimationFrame(renderFrame)
    }

    markActiveRef.current = () => {
      lastInteractionTs = performance.now()
      lastPaintTs = 0
    }
    wakeLoopRef.current = scheduleGl

    const resize = () => {
      if (disposed || contextLost || !gl || gl.isContextLost()) return
      const next = computeParticleBackingSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1)
      currentDpr = next.dpr
      if (canvas.width !== next.width || canvas.height !== next.height) {
        canvas.width = next.width
        canvas.height = next.height
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
      lastPaintTs = 0
      scheduleGl()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const toNdc = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect()
      const nx = ((clientX - r.left) / Math.max(1, r.width)) * 2 - 1
      const ny = -(((clientY - r.top) / Math.max(1, r.height)) * 2 - 1)
      return [nx, ny] as const
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return
      dragging = true
      activePointerId = e.pointerId
      orbitDragging = e.button === 2 || e.altKey || dragModeRef.current === 'orbit'
      lastX = e.clientX
      lastY = e.clientY
      lastMoveTs = performance.now()
      lastInteractionTs = lastMoveTs
      cam.velYaw = 0
      cam.velPitch = 0
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch {
        // Synthetic pointer events may not support capture
      }
      if (!orbitDragging) {
        const [nx, ny] = toNdc(e.clientX, e.clientY)
        handX = nx
        handY = ny
        handSign = e.shiftKey || dragModeRef.current === 'attract' ? -1.0 : 1.0
        handTarget = 1.0
      }
      scheduleGl()
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive && !hoverField) return
      const [nx, ny] = toNdc(e.clientX, e.clientY)
      lastInteractionTs = performance.now()
      if (interactive && dragging && orbitDragging) {
        const now = lastInteractionTs
        const moveDt = Math.max(0.008, (now - lastMoveTs) / 1000)
        const dYaw = (e.clientX - lastX) * 0.0055
        const dPitch = (e.clientY - lastY) * 0.0055
        cam.targetYaw += dYaw
        cam.targetPitch = Math.max(-1.35, Math.min(1.35, cam.targetPitch + dPitch))
        cam.velYaw = Math.max(-4.5, Math.min(4.5, dYaw / moveDt))
        cam.velPitch = Math.max(-3.5, Math.min(3.5, dPitch / moveDt))
        lastX = e.clientX
        lastY = e.clientY
        lastMoveTs = now
        scheduleGl()
      } else if (interactive && dragging) {
        handX = nx
        handY = ny
        handSign = e.shiftKey || dragModeRef.current === 'attract' ? -1.0 : 1.0
        handTarget = 1.0
        if (reduceMotion) scheduleGl()
      } else if (hoverField) {
        handX = nx
        handY = ny
        handSign = e.shiftKey ? -1.0 : 1.0
        handTarget = interactive ? 0.42 : 0.32
        if (reduceMotion) scheduleGl()
      }
    }
    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId === activePointerId) {
        try {
          canvas.releasePointerCapture(e.pointerId)
        } catch {
          // Ignore if already released
        }
        activePointerId = null
      }
      dragging = false
      orbitDragging = false
      handTarget = 0.0
      lastInteractionTs = performance.now()
      scheduleGl()
    }
    const onWheel = (e: WheelEvent) => {
      if (!interactive) return
      e.preventDefault()
      const normDelta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY
      const factor = Math.exp(-Math.max(-180, Math.min(180, normDelta)) * 0.0018)
      cam.targetZoom = Math.max(0.5, Math.min(2.8, cam.targetZoom * factor))
      lastInteractionTs = performance.now()
      scheduleGl()
    }
    const onDblClick = () => {
      if (!interactive) return
      cam.targetYaw = 0
      cam.targetPitch = 0
      cam.targetZoom = 1.04
      cam.velYaw = 0
      cam.velPitch = 0
      pulseStartRef.current = clockRef.current
      lastInteractionTs = performance.now()
      scheduleGl()
    }
    const onContext = (e: MouseEvent) => {
      if (interactive) e.preventDefault()
    }
    const onVisibilityChange = () => {
      if (isPageHidden()) {
        stopLoop()
      } else {
        frameCount = 0
        fpsTimer = performance.now()
        lastPaintTs = 0
        scheduleGl()
      }
    }
    const onMotionChange = () => {
      reduceMotion = readReducedMotion()
      if (reduceMotion) morphRef.current = 1.0
      lastPaintTs = 0
      scheduleGl()
    }
    const onContextLost = (e: Event) => {
      e.preventDefault()
      contextLost = true
      stopLoop()
    }
    const onContextRestored = () => {
      contextLost = false
      setRestoreEpoch((n) => n + 1)
    }

    canvas.addEventListener('webglcontextlost', onContextLost, false)
    canvas.addEventListener('webglcontextrestored', onContextRestored, false)
    document.addEventListener('visibilitychange', onVisibilityChange)
    const unsubVis = subscribePageVisibility(onVisibilityChange)
    mql?.addEventListener?.('change', onMotionChange)
    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(onMotionChange)
        : null
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduce-motion'] })

    if (interactive) {
      canvas.addEventListener('pointerdown', onPointerDown)
      canvas.addEventListener('wheel', onWheel, { passive: false })
      canvas.addEventListener('dblclick', onDblClick)
      canvas.addEventListener('contextmenu', onContext)
    }
    if (interactive || hoverField) {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('pointerup', onPointerUp, { passive: true })
      window.addEventListener('pointercancel', onPointerUp, { passive: true })
    }

    scheduleGl()

    return () => {
      disposed = true
      wakeLoopRef.current = null
      markActiveRef.current = null
      stopLoop()
      ro.disconnect()
      mo?.disconnect()
      unsubVis()
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      mql?.removeEventListener?.('change', onMotionChange)
      if (interactive) {
        canvas.removeEventListener('pointerdown', onPointerDown)
        canvas.removeEventListener('wheel', onWheel)
        canvas.removeEventListener('dblclick', onDblClick)
        canvas.removeEventListener('contextmenu', onContext)
      }
      if (interactive || hoverField) {
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', onPointerUp)
        window.removeEventListener('pointercancel', onPointerUp)
      }
      if (gl && !gl.isContextLost()) {
        gl.bindVertexArray(null)
        gl.useProgram(null)
        gl.deleteVertexArray(vao)
        gl.deleteProgram(prog)
        gl.deleteShader(vs)
        gl.deleteShader(fs)
      }
      canvas.width = 0
      canvas.height = 0
    }
  }, [interactive, hoverField, use2D, restoreEpoch])

  return (
    <canvas
      ref={canvasRef}
      data-aither-particle-field="true"
      data-renderer={use2D ? 'canvas2d' : 'webgl2'}
      aria-label="Aither Swarm Particle Field"
      style={{ touchAction: interactive ? 'none' : undefined }}
      className={`block h-full w-full ${interactive ? 'cursor-crosshair' : 'pointer-events-none'} ${className}`}
    />
  )
}

export const AetherParticleField = memo(AetherParticleFieldImpl)

export default AetherParticleField
