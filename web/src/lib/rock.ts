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

// --- Zuma from a photo -------------------------------------------------------------------------------------
// The outline is traced from a photo of the rock from the Abuja–Kaduna road (Pexels, Harrun Muhammad: free to
// use), and the same photo is projected onto its face (public/img/art/zuma-face.jpg) so every streak, the pale
// 'face' and the mottled crown are the real ones. Height 1, width ZUMA_ASPECT; u runs left to right along it.
export const ZUMA_ASPECT = 3.5632;
export const ZUMA_PROFILE = [0.0048,0.048,0.1004,0.1527,0.2007,0.2531,0.3054,0.3534,0.434,0.4527,0.467,0.4783,0.4891,0.5006,0.5117,0.5219,0.533,0.5443,0.5513,0.5592,0.5717,0.5845,0.5971,0.6071,0.6124,0.6213,0.6288,0.6381,0.6439,0.6484,0.6528,0.6571,0.6641,0.6722,0.6767,0.6848,0.6907,0.6965,0.7011,0.7048,0.7122,0.7169,0.7203,0.7286,0.7329,0.7407,0.7473,0.7561,0.7625,0.7718,0.7786,0.788,0.7944,0.8025,0.8101,0.8189,0.8261,0.8323,0.8389,0.847,0.8542,0.8563,0.8589,0.8623,0.864,0.8674,0.8708,0.8751,0.8755,0.8774,0.8812,0.8831,0.8851,0.8878,0.8902,0.894,0.8976,0.9002,0.9025,0.9053,0.9119,0.9138,0.9138,0.917,0.9221,0.9291,0.9347,0.941,0.9481,0.9568,0.964,0.967,0.9734,0.9772,0.9819,0.9904,0.9904,0.9932,0.9962,0.9974,1.0,1.0,1.0,1.0,0.9989,0.9981,0.9943,0.9923,0.9902,0.9864,0.9802,0.977,0.9713,0.9659,0.9621,0.9549,0.9487,0.9393,0.9283,0.9191,0.9106,0.9019,0.8917,0.8827,0.8704,0.8595,0.845,0.8295,0.8129,0.791,0.7731,0.7548,0.7344,0.7182,0.6975,0.679,0.6658,0.6543,0.642,0.6286,0.6111,0.6024,0.5788,0.5626,0.5494,0.5255,0.5143,0.4947,0.4738,0.453,0.4266,0.387,0.355,0.344,0.3335,0.3151,0.2414,0.1609,0.0805,0.0074];

function profileAt(u: number) {
  const f = Math.min(1, Math.max(0, u)) * (ZUMA_PROFILE.length - 1), i = Math.floor(f), t = f - i;
  return ZUMA_PROFILE[i] + ((ZUMA_PROFILE[Math.min(i + 1, ZUMA_PROFILE.length - 1)] ?? 0) - ZUMA_PROFILE[i]) * t;
}

/** depth: half-depth as a share of the width; the front wall (+z, facing the camera) is near vertical. */
export function createZumaPhotoGeometry(depth = 0.3) {
  const A = ZUMA_ASPECT, U = 320, V = 120, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= U; i++) {
    const u = i / U, P = profileAt(u);
    for (let j = 0; j <= V; j++) {
      const v = -1 + (2 * j) / V;                                    // -1 back .. 1 front
      const f = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 2.6)), 0.28); // steep walls, rounded crown front to back
      const y = P * f;
      pos.push((u - 0.5) * A, y, v * depth * A * (0.3 + 0.7 * Math.sqrt(P)));
      uv.push(u, y);                                                 // planar projection from the front
    }
  }
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const a = i * (V + 1) + j, b = a + 1, c = a + V + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
