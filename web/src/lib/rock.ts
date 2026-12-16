// Zuma Rock, built in code (no model to download): a granite inselberg on a long oval footprint that rises
// slowly from the left, crowns right of centre and drops steeply on the right (as seen from the Abuja–Kaduna road),
// with the vertical rain streaks that run down its faces. Shaded with the newsprint material like the chairs.
import * as THREE from 'three';

export type RockOptions = {
  /** Half-width (x) and half-depth (z) of the footprint, height, all in world units before `scale`. */
  width?: number; depth?: number; height?: number;
  /** Where the crown sits along the width (-1 left .. 1 right). */
  crown?: number;
  /** Groove depth (share of height) and how many streaks round the rock. */
  grooves?: number; streaks?: number;
  /** Lumpiness of the big forms (share of height). */
  lumps?: number;
  seed?: number;
};

function hash(x: number, y: number, s: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, s: number, oct = 4) {
  let t = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { t += a * vnoise(x * f, y * f, s + i * 13); f *= 2.03; a *= 0.5; }
  return t; // ~0..1
}

export function createZumaRockGeometry(o: RockOptions = {}) {
  const W = o.width ?? 1, D = o.depth ?? 0.55, H = o.height ?? 0.42, crown = o.crown ?? 0.22;
  const G = o.grooves ?? 0.018, N = o.streaks ?? 70, L = o.lumps ?? 0.06, S = o.seed ?? 7;
  const RINGS = 220, SEG = 560;
  const pos: number[] = [], idx: number[] = [], col: number[] = [];
  // footprint radius in the asymmetric frame: the left side stretches out (long gentle rise), the right is short
  const shape = (u: number, v: number) => {
    const uu = u > crown ? (u - crown) / (1 - crown) : (u - crown) / (1 + crown);
    return Math.sqrt(uu * uu + v * v);
  };
  for (let i = 0; i <= RINGS; i++) {
    const r = i / RINGS;
    for (let j = 0; j < SEG; j++) {
      const th = (j / SEG) * Math.PI * 2;
      // sample the footprint in the asymmetric frame, then map back to x/z
      const su = Math.cos(th) * r, sv = Math.sin(th) * r;
      const x = (su >= 0 ? crown + su * (1 - crown) : crown + su * (1 + crown)) * W;
      const z = sv * D;
      const rho = shape(x / W, z / D);
      // dome: flat-ish crown, steep walls (superellipse), sinking a touch below 0 at the rim
      let h = H * Math.pow(Math.max(0, 1 - Math.pow(Math.min(rho, 1), 2.8)), 0.42);
      // the left shoulder slumps lower and longer than the right
      h *= 1 - 0.18 * Math.max(0, -(x / W - crown)) ;
      h += L * H * (fbm(x * 2.2, z * 2.2, S) - 0.5) * (0.3 + rho);
      h += 0.035 * H * (fbm(x * 9, z * 9, S + 21, 3) - 0.5); // small knobs and slabs
      // vertical streaks: irregular rain grooves down the walls, uneven spacing and length, fading on the crown
      const steep = Math.min(1, Math.max(0, (rho - 0.3) / 0.55));
      const t = th * N / (Math.PI * 2);
      const n1 = vnoise(t, r * 1.3 + fbm(th * 2, r, S + 3) * 1.5, S + 5);        // long, slightly wandering streaks
      const n2 = vnoise(t * 2.7 + 11, r * 3.0, S + 8);                          // finer runnels
      const groove = Math.pow(Math.max(0, n1 - 0.45) / 0.55, 1.5) * 0.75 + Math.pow(Math.max(0, n2 - 0.6) / 0.4, 2) * 0.4;
      const g = G * H * steep * groove * (0.5 + fbm(th * 4, 0.7, S + 9)) * 0.45;
      // push the wall in along its outward horizontal direction
      const len = Math.hypot(x, z) || 1;
      pos.push(x - (x / len) * g * 3, h - g, z - (z / len) * g * 3);
      // tone: dark water stains running down from the crown edge, darker in the grooves, a paler weathered crown
      const stain = Math.pow(vnoise(t * 1.3 + 3 + fbm(r * 2, th, S + 2) * 1.2, r * 0.22, S + 17), 2.6) * steep * THREE.MathUtils.smoothstep(r, 0.35, 0.7); // long dark streaks hanging from the shoulder
      const shade = 1.05 - 0.85 * stain - 0.5 * groove * steep - 0.15 * (fbm(x * 6, z * 6, S + 40, 3) - 0.5) + 0.12 * (1 - steep);
      col.push(shade, shade, shade);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + ((j + 1) % SEG), c = (i + 1) * SEG + j, d = (i + 1) * SEG + ((j + 1) % SEG);
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
