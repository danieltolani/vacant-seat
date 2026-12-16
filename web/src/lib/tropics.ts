// Bali Abuja planting for the art view (the venue: stone arch, carved doors, palms, banana plants, sago cycads),
// built in code: coconut palms with curved ringed trunks and feathery fronds, banana plants with big paddle leaves,
// and low cycad rosettes. All printed with the newsprint material and fogged with distance like the rest.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { newsprintMaterial, type NewsprintOptions } from './newsprint';

function hash(x: number, y: number, s: number) { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
const UP = new THREE.Vector3(0, 1, 0);

/** A feathery frond: a spine arching out and drooping, with leaflets as a zig-zag of thin blades on both sides. */
function frond(len: number, rise: number, droop: number, width: number, leaflets: number, stiff = 0) {
  const pos: number[] = [];
  const spine = (t: number) => new THREE.Vector3(0, rise * t - droop * t * t, len * t);
  for (let i = 0; i < leaflets; i++) {
    const t0 = 0.08 + (i / leaflets) * 0.92, t1 = t0 + 0.92 / leaflets;
    const a = spine(t0), b = spine(t1);
    const w = width * Math.sin(Math.PI * Math.min(1, t0 * 1.15)) * (0.75 + 0.5 * hash(i, 3, len));
    for (const side of [-1, 1]) {
      // each leaflet hangs down and sweeps forward a little (less on stiff cycad fronds)
      const tip = a.clone().add(new THREE.Vector3(side * w, -w * (0.55 - stiff * 0.4), w * 0.35));
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, tip.x, tip.y, tip.z);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** A tapered ringed trunk along a gentle curve (lean = sideways bow at the top, in m). */
function trunk(h: number, r0: number, r1: number, lean: number) {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.2, h * 0.55, 0), new THREE.Vector3(lean, h, 0));
  const seg = 28, rad = 7, g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPoint(t), ring = 1 + 0.12 * Math.pow(Math.abs(Math.sin(t * seg * Math.PI * 0.5)), 6); // leaf-scar rings
    const r = (r0 + (r1 - r0) * t) * ring;
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return { geo: g, top: curve.getPoint(1) };
}

function palm(seed: number) {
  const h = 1, { geo, top } = trunk(h, 0.02, 0.013, 0.12 + hash(seed, 1, 2) * 0.12);
  const leaves: THREE.BufferGeometry[] = [];
  const n = 14;
  for (let i = 0; i < n; i++) {
    const f = frond(0.34 + hash(i, seed, 3) * 0.12, 0.1, 0.26 + hash(i, seed, 4) * 0.14, 0.085, 22);
    f.rotateX(-0.25 + hash(i, seed, 5) * 0.5);                       // some up, some hanging
    f.rotateY((i / n) * Math.PI * 2 + hash(i, seed, 6) * 0.4);
    f.translate(top.x, top.y, top.z); leaves.push(f);
  }
  return { trunk: geo, crown: mergeGeometries(leaves)! };
}

function banana(seed: number) {
  // one stout pseudostem, big paddle leaves rising from its top: up and out, tips drooping, a few torn notches
  const parts: THREE.BufferGeometry[] = [];
  const stemH = 0.42 + hash(1, seed, 9) * 0.12;
  const stem = new THREE.CylinderGeometry(0.035, 0.055, stemH, 8).toNonIndexed(); stem.deleteAttribute('uv'); stem.translate(0, stemH / 2, 0);
  parts.push(stem);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const len = 0.5 + hash(i, seed, 1) * 0.3, wid = len * 0.3, steps = 14, pos: number[] = [];
    const up = 0.75 + hash(i, seed, 2) * 0.5;                                   // how upright this leaf is
    const at = (t: number) => new THREE.Vector3(0, stemH + (up * t - (up * 0.9 + 0.25) * t * t) * len, 0.02 + t * len * 0.85);
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps, a = at(t0), b = at(t1);
      const w0 = wid * Math.sin(Math.PI * Math.max(0.04, t0)) * (t0 < 0.12 ? t0 / 0.12 : 1), w1 = wid * Math.sin(Math.PI * Math.max(0.04, t1)) * (t1 < 0.12 ? t1 / 0.12 : 1);
      for (const sd of [-1, 1]) {
        const split = hash(k, i + seed * 3 + sd, 7) > 0.7 ? 0.5 : 1;          // torn notches along the edge
        const ea = a.clone().add(new THREE.Vector3(sd * w0 * split, -w0 * 0.35, 0)), eb = b.clone().add(new THREE.Vector3(sd * w1 * split, -w1 * 0.35, 0));
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z, eb.x, eb.y, eb.z, a.x, a.y, a.z, eb.x, eb.y, eb.z, ea.x, ea.y, ea.z);
      }
    }
    const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    leaf.rotateY((i / n) * Math.PI * 2 + hash(i, seed, 4) * 0.6); leaf.computeVertexNormals(); parts.push(leaf);
  }
  return mergeGeometries(parts)!;
}

function cycad(seed: number) {
  const parts: THREE.BufferGeometry[] = [];
  const n = 24;
  for (let i = 0; i < n; i++) {
    // fountain of stiff feathery fronds: inner ones stand up, outer ones arch over
    const inner = i % 3 === 0;
    const f = frond(0.6 + hash(i, seed, 1) * 0.25, inner ? 0.75 : 0.55, inner ? 0.45 : 0.6, 0.09, 22, 1);
    f.rotateY((i / n) * Math.PI * 2 + hash(i, seed, 2) * 0.3); parts.push(f);
  }
  const core = new THREE.CylinderGeometry(0.03, 0.045, 0.06, 8).toNonIndexed(); core.deleteAttribute('uv'); core.translate(0, 0.03, 0); parts.push(core);
  return mergeGeometries(parts)!;
}

/** A clump of tall grass: thin tapering blades leaning out from the middle (about 1 unit tall). */
function tuft(seed: number) {
  const pos: number[] = [], n = 70;
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed, 1) * Math.PI * 2, r = Math.pow(hash(i, seed, 2), 0.6) * 0.35;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.55 + hash(i, seed, 3) * 0.5, w = 0.025 + hash(i, seed, 4) * 0.02;
    const lean = 0.15 + r * 0.9 + hash(i, seed, 5) * 0.25, mx = x + Math.cos(a) * lean * 0.45, mz = z + Math.sin(a) * lean * 0.45;
    const tx = x + Math.cos(a) * lean, tz = z + Math.sin(a) * lean, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    // two segments so the blade bends over at the top
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, mx + px * 0.7, h * 0.65, mz + pz * 0.7);
    pos.push(x - px, 0, z - pz, mx + px * 0.7, h * 0.65, mz + pz * 0.7, mx - px * 0.7, h * 0.65, mz - pz * 0.7);
    pos.push(mx - px * 0.7, h * 0.65, mz - pz * 0.7, mx + px * 0.7, h * 0.65, mz + pz * 0.7, tx, h * 0.92, tz);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

export type TropicsOptions = {
  /** Palms: how many, height range (m), nearest/furthest from the seat (m), arc behind the seat (deg). */
  palms?: { count: number; height?: [number, number]; near: number; far: number; arc?: number; flank?: number; flankX?: [number, number]; flankZ?: [number, number] }; // flank: share standing out to the sides (1 = only the corners); flankX/flankZ: how far out / back (m)
  /** Banana plants and cycads in a belt behind the seat. */
  plants?: { count: number; near: number; far: number; arc?: number; size?: [number, number]; bananas?: number }; // bananas: share that are banana plants (0..1, default 0)
  /** A cluster round the rock's foot: [x, z, half-width] and how many plants. */
  rock?: [number, number, number]; rockCount?: number;
  /** Keep palms off these spots: [x, z, radius] (e.g. the gate). */
  clear?: [number, number, number][];
  /** Planting at exact spots: [x, z, size (m), kind]. */
  spots?: [number, number, number, 'cycad' | 'tuft' | 'banana'][];
  leaves?: NewsprintOptions; bark?: NewsprintOptions; seed?: number;
};

export function createTropics(o: TropicsOptions, height: (x: number, z: number) => number, centre: [number, number], pixelRatio: number) {
  const S = o.seed ?? 11, group = new THREE.Group();
  const leafMat = newsprintMaterial({ paper: '#9CC46A', light: '#6E9E45', mid: '#467A2F', dark: '#29501E', ink: '#0F2410', bounce: '#2E4A22', exposure: 0.55, ...o.leaves }, pixelRatio);
  leafMat.side = THREE.DoubleSide;
  const barkMat = newsprintMaterial({ paper: '#B8A890', light: '#8E7F6A', mid: '#685C4C', dark: '#463E33', ink: '#221D18', bounce: '#463E33', exposure: 0.62, ...o.bark }, pixelRatio);
  const VARIANTS = 3;
  const palms = Array.from({ length: VARIANTS }, (_, i) => palm(S + i * 7));
  const bananas = Array.from({ length: VARIANTS }, (_, i) => banana(S + i * 5));
  const cycads = Array.from({ length: VARIANTS }, (_, i) => cycad(S + i * 3));
  const tufts = Array.from({ length: VARIANTS }, (_, i) => tuft(S + i * 13));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  type Slot = { geo: THREE.BufferGeometry; mat: THREE.Material; list: THREE.Matrix4[] };
  const slots: Slot[] = [];
  const slot = (geo: THREE.BufferGeometry, mat: THREE.Material) => { let s = slots.find((x) => x.geo === geo); if (!s) { s = { geo, mat, list: [] }; slots.push(s); } return s; };
  const place = (x: number, z: number, size: number, turn: number) => { ps.set(x, height(x, z) - 0.02, z); q.setFromAxisAngle(UP, turn); sc.setScalar(size); return m.clone().compose(ps, q, sc); };
  const polar = (n: number, k: number, near: number, far: number, arc: number) => {
    const a = -Math.PI / 2 + (hash(n, k, S) - 0.5) * 2 * THREE.MathUtils.degToRad(arc), r = near + Math.pow(hash(n, k + 1, S), 0.9) * (far - near);
    return [centre[0] + Math.cos(a) * r, centre[1] + Math.sin(a) * r];
  };
  if (o.palms) {
    const p = o.palms, [h0, h1] = p.height ?? [7, 13];
    for (let n = 0; n < p.count; n++) {
      let [x, z] = polar(n, 30, p.near, p.far, p.arc ?? 70);
      // a share of them stand out to the sides, framing the seat like tall wings (the reference's palm walls)
      if (p.flank && hash(n, 39, S) < p.flank) { const sd = hash(n, 38, S) < 0.5 ? -1 : 1; const [fx0, fx1] = p.flankX ?? [9, 23], [fz0, fz1] = p.flankZ ?? [9, 31]; x = centre[0] + sd * (fx0 + hash(n, 37, S) * (fx1 - fx0)); z = centre[1] - fz0 - hash(n, 36, S) * (fz1 - fz0); }
      if (o.clear?.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr)) continue;
      const v = n % VARIANTS, mtx = place(x, z, h0 + hash(n, 33, S) * (h1 - h0), hash(n, 34, S) * 6.28);
      slot(palms[v].trunk, barkMat).list.push(mtx); slot(palms[v].crown, leafMat).list.push(mtx);
    }
  }
  if (o.plants) {
    const p = o.plants, [s0, s1] = p.size ?? [1.6, 3.2];
    for (let n = 0; n < p.count; n++) {
      const [x, z] = polar(n, 50, p.near, p.far, p.arc ?? 75), v = n % VARIANTS;
      const isBanana = hash(n, 51, S) < (p.bananas ?? 0);
      slot(isBanana ? bananas[v] : cycads[v], leafMat).list.push(place(x, z, (s0 + hash(n, 52, S) * (s1 - s0)) * (isBanana ? 1 : 1.25), hash(n, 53, S) * 6.28));
    }
  }
  if (o.rock) {
    const [rx, rz, rw] = o.rock;
    for (let n = 0; n < (o.rockCount ?? 260); n++) {
      const a = hash(n, 60, S) * Math.PI * 2, r = rw * (0.7 + hash(n, 61, S) * 0.8), x = rx + Math.cos(a) * r, z = rz + Math.sin(a) * r * 0.6, v = n % VARIANTS;
      if (hash(n, 62, S) < 0.4) { const mtx = place(x, z, 8 + hash(n, 63, S) * 8, hash(n, 64, S) * 6.28); slot(palms[v].trunk, barkMat).list.push(mtx); slot(palms[v].crown, leafMat).list.push(mtx); }
      else slot(cycads[v], leafMat).list.push(place(x, z, 3 + hash(n, 65, S) * 3, hash(n, 66, S) * 6.28));
    }
  }
  (o.spots ?? []).forEach(([x, z, size, kind], n) => {
    const v = n % VARIANTS, geo = kind === 'cycad' ? cycads[v] : kind === 'banana' ? bananas[v] : tufts[v];
    slot(geo, leafMat).list.push(place(x, z, size, hash(n, 71, S) * 6.28));
  });
  for (const s of slots) {
    if (!s.list.length) continue;
    const im = new THREE.InstancedMesh(s.geo, s.mat, s.list.length);
    s.list.forEach((mx, i) => im.setMatrixAt(i, mx));
    im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.renderOrder = -4;
    group.add(im);
  }
  return group;
}
