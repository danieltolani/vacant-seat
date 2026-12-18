// Chair settling on the spinning globe (/globe). Same leg rig as lib/chair-landing.ts: each leg is a pivot,
// chained Front → Right → Back → Left, each hinging on the edge to the next leg, so the chair can only tip
// onto its legs and rocks from leg to leg. Here the rocking is driven by the globe's spin instead of keys:
// when the spin brakes, the chair keeps going and tips forward onto its leading legs, then rocks back and
// forth, each landing a hit, and settles. Every leg has its own amount and delay, so the legs land at slightly different
// moments (overlapping action). The whole loop is simulated ahead of time and looked up by time, so it
// loops seamlessly and can be scrubbed.
import * as THREE from 'three';
import { legTips } from './chair-landing';

export const LEGS = ['front', 'right', 'back', 'left'] as const;
export type LegName = (typeof LEGS)[number];
export type RockSettings = {
  strength: number;  // biggest tip, in degrees
  bounce: number;    // 0–1: how much swing survives each time the chair lands back on all four legs
  settle: number;    // seconds to calm down after a push
  freq: number;      // rocks per second at the biggest tip (they speed up as it settles)
  hit?: number;      // size of the seat jolt at each landing (0 = none)
  legs: Record<LegName, { amount: number; lag: number }>; // per leg: how far it lets the chair tip over it, and how late (s)
};
export const DEFAULT_ROCK: RockSettings = {
  strength: 12, bounce: 0.75, settle: 4, freq: 1.3, hit: 1,
  legs: { front: { amount: 1, lag: 0 }, right: { amount: 0.85, lag: 0.05 }, back: { amount: 0.7, lag: 0.1 }, left: { amount: 0.9, lag: 0.03 } },
};

type Pivot = THREE.Group & { userData: { axis: THREE.Vector3; sign: number; out: THREE.Vector2 } };

/** Puts `chair` (unparented, at rest, feet at y = 0) inside nested leg pivots. Returns the rig root. */
export function rigChairLegs(chair: THREE.Object3D) {
  const tips = legTips(chair);
  const order = [tips.front, tips.right, tips.back, tips.left];
  const centre = order.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(0.25);
  const root = new THREE.Group();
  const pivots: Pivot[] = [];
  let parent: THREE.Object3D = root, prev = new THREE.Vector3();
  order.forEach((p, i) => {
    const g = new THREE.Group() as Pivot;
    g.position.copy(p).sub(prev);
    const next = order[(i + 1) % 4];
    const axis = next.clone().sub(p).setY(0).normalize();               // hinge along the edge to the next leg
    const toEdge = new THREE.Vector3().subVectors(p, centre).setY(0);
    const inward = toEdge.clone().sub(axis.clone().multiplyScalar(toEdge.dot(axis))).negate().normalize(); // edge → centre
    const sign = Math.sign(new THREE.Vector3().crossVectors(axis, inward).y) || 1; // + angle lifts the rest of the chair
    g.userData = { axis, sign, out: new THREE.Vector2(-inward.x, -inward.z) };      // outward = the way it tips over this edge
    parent.add(g); pivots.push(g); parent = g; prev = p;
  });
  const holder = new THREE.Group();
  holder.position.copy(prev).negate();
  parent.add(holder);
  holder.add(chair);
  return { root, pivots };
}

/**
 * Simulates the chair's lean over one loop of the spin (after warm-up loops, so the end meets the start).
 * Rocking-block physics, not a spring: tipped onto its legs, the chair falls back with constant pull
 * (gravity over the edge), so it speeds up as it drops and lands with a hit. Each landing swaps the pivot
 * to the opposite legs and keeps only `bounce` of the speed, so the rocks get smaller and quicker until it
 * stops (clack, clack, clk-clk). It only tips at all when the push is stronger than its weight, so the hard
 * brake tips it and the calm part of the spin doesn't.
 * `accel(t)` is the surface acceleration under the chair (world units/s²) along `dir` (unit, rig space x/z).
 * Returns lean samples [x, z] (radians) and a hop channel (seat jolt at each landing, 0–1) at `hz`.
 */
export function simulateLean(accel: (t: number) => number, dir: THREE.Vector2, dur: number, s: RockSettings, hz = 240) {
  const n = Math.round(dur * hz), dt = 1 / hz;
  const tip = THREE.MathUtils.degToRad(Math.max(0.5, s.strength));
  const tFall = 1 / (4 * s.freq);                 // time to fall back from the biggest tip (a full rock = 4 falls)
  const K = (2 * tip) / (tFall * tFall);          // constant pull back to upright (rad/s²)
  const drag = 1.5 / Math.max(0.3, s.settle);     // extra calming
  const run = (gain: number, lean?: Float32Array, impacts?: [number, number][]) => {
    let x = 0, z = 0, vx = 0, vz = 0, peak = 0;
    for (let loop = 0; loop < 4; loop++) {
      for (let i = 0; i < n; i++) {
        const a = -accel(i * dt) * gain;                    // inertia: leans the opposite way to the push
        const px = a * dir.x, pz = a * dir.y, mag = Math.hypot(x, z);
        let ax: number, az: number;
        if (mag < 1e-5) {                                   // standing on all four legs
          const pm = Math.hypot(px, pz);
          if (pm <= K && Math.hypot(vx, vz) < 0.05) { x = z = vx = vz = 0; ax = az = 0; } // too weak to lift it
          else { ax = px - (pm > 0 ? (K * px) / pm : 0); az = pz - (pm > 0 ? (K * pz) / pm : 0); }
        } else {
          ax = px - (K * x) / mag - drag * vx;
          az = pz - (K * z) / mag - drag * vz;
        }
        const ox = x, oz = z;
        vx += ax * dt; vz += az * dt; x += vx * dt; z += vz * dt;
        if (ox * x + oz * z < 0 || (mag > 0 && Math.hypot(x, z) < 1e-5)) { // landed back on all four legs
          const hit = Math.hypot(vx, vz);
          vx *= s.bounce; vz *= s.bounce;
          if (loop === 3 && impacts) impacts.push([i, hit]);
        }
        if (loop === 3) { if (lean) { lean[i * 2] = x; lean[i * 2 + 1] = z; } peak = Math.max(peak, Math.hypot(x, z)); }
      }
    }
    return peak;
  };
  // find the push strength that gives the asked-for biggest tip (the physics isn't linear, so search)
  let lo = 0, hi = 1;
  while (run(hi) < tip && hi < 1e6) hi *= 2;
  for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (run(mid) < tip) lo = mid; else hi = mid; }
  const lean = new Float32Array(n * 2), impacts: [number, number][] = [];
  run(hi, lean, impacts);
  // seat jolt at each landing: quick lift and drop, size from how hard it hit
  const hop = new Float32Array(n);
  const maxHit = Math.max(1e-6, ...impacts.map((m) => m[1]));
  const span = Math.round(0.11 * hz);
  for (const [i, hit] of impacts) {
    const amp = hit / maxHit;
    for (let j = 0; j < span; j++) hop[(i + j) % n] = Math.max(hop[(i + j) % n], amp * Math.sin((Math.PI * j) / span));
  }
  return { lean, hop, hz, n };
}

/** Poses the leg pivots from the lean table at time t (each leg reads it `lag` seconds late). */
export function poseLegs(pivots: Pivot[], table: { lean: Float32Array; hop: Float32Array; hz: number; n: number }, t: number, s: RockSettings, root?: THREE.Object3D, hopSize = 0) {
  const q = new THREE.Quaternion();
  if (root) { const k = ((Math.round(t * table.hz) % table.n) + table.n) % table.n; root.position.y = table.hop[k] * hopSize * (s.hit ?? 1); }
  pivots.forEach((g, i) => {
    const leg = s.legs[LEGS[i]];
    const k = ((Math.round((t - leg.lag) * table.hz) % table.n) + table.n) % table.n;
    const lx = table.lean[k * 2], lz = table.lean[k * 2 + 1];
    const tip = Math.max(0, lx * g.userData.out.x + lz * g.userData.out.y) * leg.amount; // only tips over, never into the ground
    g.quaternion.copy(q.setFromAxisAngle(g.userData.axis, g.userData.sign * tip));
  });
}
