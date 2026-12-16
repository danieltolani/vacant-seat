// Far ground for the art view: rolling savanna from the edge of the lawn out to the horizon, with clumps of trees
// that thicken towards the foot of Zuma Rock. Printed with the newsprint material; the scene fog fades it out with
// distance, so it reads how far back the rock is (like the haze in woolgathering.charlsyang.com).
import * as THREE from 'three';
import { newsprintMaterial, applyNewsprint, type NewsprintOptions } from './newsprint';

function hash(x: number, y: number, s: number) { const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, s: number, oct = 5) { let t = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { t += a * vnoise(x * f, y * f, s + i * 13); f *= 2.03; a *= 0.5; } return t; }

export type TerrainOptions = {
  /** Lawn radius (m) where the far ground starts, and how far it runs. */
  inner?: number; outer?: number;
  /** Hill height at the horizon (m) and the size of the hills (m). */
  hills?: number; spread?: number;
  /** Where the rock stands (x, z) and its footprint half-width (m): trees crowd its foot. */
  rock?: [number, number, number];
  trees?: number;
  /** Extra belt of trees in an arc behind the seat: distance from the seat (m), count, size range (m), arc (deg, 0 = straight behind). */
  band?: { near: number; far: number; count: number; size?: [number, number]; arc?: number };
  ground?: NewsprintOptions; foliage?: NewsprintOptions;
  seed?: number;
};

export function createTerrain(o: TerrainOptions, centre: [number, number], pixelRatio: number) {
  const IN = o.inner ?? 3, OUT = o.outer ?? 320, HILL = o.hills ?? 7, SP = o.spread ?? 40, S = o.seed ?? 4;
  const [rx, rz, rw] = o.rock ?? [0, -70, 30];
  const height = (x: number, z: number) => {
    const d = Math.hypot(x - centre[0], z - centre[1]);
    const rise = THREE.MathUtils.smoothstep(d, 8, 50);                 // flat by the lawn, hills further out
    let h = (fbm(x / SP, z / SP, S) - 0.42) * HILL * rise;
    h += (fbm(x / 9, z / 9, S + 7, 3) - 0.5) * 0.6 * rise;                          // small swells
    const dr = Math.hypot((x - rx) / rw, (z - rz) / (rw * 0.6));                     // a skirt of rubble rising to the rock
    h += Math.max(0, 1.6 - dr) * 2.2;
    return h - 0.03;
  };
  // polar grid: fine near the lawn, coarser far out
  const RINGS = 180, SEG = 480, pos: number[] = [], idx: number[] = [], col: number[] = [];
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS, r = IN + (OUT - IN) * t * t;
    for (let j = 0; j < SEG; j++) {
      const a = (j / SEG) * Math.PI * 2, x = centre[0] + Math.cos(a) * r, z = centre[1] + Math.sin(a) * r;
      pos.push(x, height(x, z), z);
      const patch = fbm(x / 7, z / 7, S + 50, 4), fine = vnoise(x * 1.7, z * 1.7, S + 60);
      const tone = 0.55 + 0.55 * patch + 0.2 * (fine - 0.5);
      col.push(tone, tone, tone);
    }
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) {
    const a = i * SEG + j, b = i * SEG + ((j + 1) % SEG), c = (i + 1) * SEG + j, d = (i + 1) * SEG + ((j + 1) % SEG);
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  // blades: the same streaky tufts as the lawn, drawn in the ground's colour (world space, fading out with
  // distance before they alias), then the newsprint marks on top, so the field reads as more of the same lawn
  const groundMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  groundMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vTW;\nvoid main() {')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vTW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vTW;
      float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float tNoise(vec2 p) { vec2 i = floor(p), f = fract(p), w = f * f * (3.0 - 2.0 * f);
        return mix(mix(tHash(i), tHash(i + vec2(1, 0)), w.x), mix(tHash(i + vec2(0, 1)), tHash(i + vec2(1, 1)), w.x), w.y); }
      void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float dist = length(vTW - cameraPosition);
        vec2 q = vTW.xz;
        // blades: thin in x, longer in z (seen side-on they stand up), two scales, clumped
        float b1 = tNoise(vec2(q.x * 70.0, q.y * 18.0)), b2 = tNoise(vec2(q.x * 150.0 + 7.0, q.y * 40.0));
        float clump = tNoise(q * 1.3);
        float blades = mix(b1, b2, 0.45) * (0.6 + 0.8 * clump);
        float fade = 1.0 - smoothstep(6.0, 40.0, dist);
        diffuseColor.rgb *= mix(1.0, 0.45 + 1.0 * blades, fade);
      }`);
  };
  applyNewsprint(groundMat, { paper: '#A8CC7A', light: '#78AA52', mid: '#4E8A3A', dark: '#2F6A2A', ink: '#12401A', bounce: '#2F5A2A', exposure: 0.56, ...o.ground }, pixelRatio, 'ras-terrain');
  groundMat.side = THREE.DoubleSide; groundMat.vertexColors = true;
  const ground = new THREE.Mesh(geo, groundMat);
  ground.receiveShadow = false; ground.frustumCulled = false; ground.renderOrder = -4;

  // trees: lumpy blobs on short trunks hidden in the canopy, scattered over the savanna, crowding the rock's foot
  const N = o.trees ?? 900;
  const blob = new THREE.IcosahedronGeometry(1, 5); // round enough to read as foliage up close (the belt behind the seat)
  { const p = blob.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 0.78 + 0.3 * vnoise(v.x * 2 + 5, v.y * 2 + v.z * 2, 3) + 0.12 * vnoise(v.x * 7 + 1, v.y * 7 + v.z * 7, 9); /* lobes + small leafy bumps */ v.multiplyScalar(k); v.y = v.y * 0.75; p.setXYZ(i, v.x, v.y, v.z); }
    blob.computeVertexNormals(); }
  const leafMat = newsprintMaterial({ paper: '#7FA35A', light: '#557A3A', mid: '#3A5A2A', dark: '#22381A', ink: '#0E1C0C', bounce: '#2E4A22', exposure: 0.55, ...o.foliage }, pixelRatio);
  const B = o.band?.count ?? 0;
  const trees = new THREE.InstancedMesh(blob, leafMat, N + B);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  let k = 0, tries = 0;
  while (k < N && tries < N * 20) {
    tries++;
    const nearRock = hash(tries, 1, S) < 0.55;
    let x: number, z: number;
    if (nearRock) { const a = hash(tries, 2, S) * Math.PI * 2, r = rw * (0.75 + hash(tries, 3, S) * 0.9); x = rx + Math.cos(a) * r; z = rz + Math.sin(a) * r * 0.6; }
    else { const a = Math.PI * (1.05 + hash(tries, 4, S) * 0.9), r = 30 + Math.pow(hash(tries, 5, S), 0.6) * (OUT * 0.55); x = centre[0] + Math.cos(a) * r; z = centre[1] + Math.sin(a) * r; }
    if (Math.hypot(x - centre[0], z - centre[1]) < 30) continue;               // keep clear of the lawn
    if (vnoise(x / 18, z / 18, S + 31) < (nearRock ? 0.3 : 0.45)) continue;      // clump them
    const s = 0.5 + hash(tries, 6, S) * 1.1;
    ps.set(x, height(x, z) + s * 0.55, z); sc.set(s * (0.9 + hash(tries, 7, S) * 0.5), s, s * (0.9 + hash(tries, 8, S) * 0.5));
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(tries, 9, S) * 6.28);
    trees.setMatrixAt(k++, m.compose(ps, q, sc));
  }
  // the belt behind the seat (o.band): fills the strip of open field between the chairs and the horizon
  if (o.band) {
    const bd = o.band, [s0, s1] = bd.size ?? [1.2, 2.6], arc = THREE.MathUtils.degToRad(bd.arc ?? 70);
    let t = 0;
    for (let n = 0; n < bd.count * 4 && t < bd.count; n++) {
      const a = -Math.PI / 2 + (hash(n, 21, S) - 0.5) * 2 * arc;        // -90° = straight back (-z)
      const r = bd.near + Math.pow(hash(n, 22, S), 0.8) * (bd.far - bd.near);
      const x = centre[0] + Math.cos(a) * r, z = centre[1] + Math.sin(a) * r;
      if (vnoise(x / 6, z / 6, S + 41) < 0.28) continue;                // a few gaps so it reads as clumps
      const sz = s0 + hash(n, 23, S) * (s1 - s0);
      ps.set(x, height(x, z) + sz * 0.5, z); sc.set(sz * (0.9 + hash(n, 24, S) * 0.6), sz, sz * (0.9 + hash(n, 25, S) * 0.5));
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(n, 26, S) * 6.28);
      trees.setMatrixAt(k++, m.compose(ps, q, sc)); t++;
    }
  }
  trees.count = k; trees.frustumCulled = false; trees.renderOrder = -4;
  const group = new THREE.Group(); group.add(ground, trees);
  return { group, height };
}
