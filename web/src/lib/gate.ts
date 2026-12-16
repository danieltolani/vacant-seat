// Bali Abuja's entrance (VACANT-SEAT 2490:51591), built in code: a thick rubble-stone arch, tall orange plank doors
// with a cross rail and the BB handles, and the BALI logo standing on the crown. Printed with the newsprint
// material; the stone and wood grain are drawn in the shader so they hold up close.
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { applyNewsprint, addOutline, type NewsprintOptions } from './newsprint';

/** A Lambert material with a world-space pattern multiplied into its colour, then the newsprint marks on top. */
function patterned(glsl: string, tones: NewsprintOptions, pixelRatio: number, key: string) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vGW;\nvoid main() {')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vGW;
      float gH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec2 gH2(vec2 p) { return vec2(gH(p), gH(p + 17.3)); }
      float gN(vec2 p) { vec2 i = floor(p), f = fract(p), w = f * f * (3.0 - 2.0 * f);
        return mix(mix(gH(i), gH(i + vec2(1, 0)), w.x), mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), w.x), w.y); }
      void main() {`).replace('#include <color_fragment>', `#include <color_fragment>\n{ ${glsl} }`);
  };
  applyNewsprint(mat, tones, pixelRatio, key);
  return mat;
}

// rubble stone: irregular cells (voronoi) of varied tone with dark mortar joints between them
const STONE = `
  vec2 q = (abs(vGW.z) > 0.0 ? vec2(vGW.x + vGW.z, vGW.y) : vGW.xy) * 4.2;
  vec2 i = floor(q), f = fract(q); float d1 = 9.0, d2 = 9.0; vec2 id = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), o = gH2(i + g) * 0.8 + 0.1, r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = i + g; } else if (d < d2) d2 = d; }
  float joint = smoothstep(0.0, 0.09, sqrt(d2) - sqrt(d1));
  float tone = 0.78 + 0.32 * gH(id) + 0.12 * (gN(q * 3.0) - 0.5);
  diffuseColor.rgb *= tone * mix(0.45, 1.0, joint);`;
// planks: long vertical grain, a few knots
const WOOD = `
  float g = gN(vec2(vGW.x * 60.0 + vGW.z * 60.0, vGW.y * 3.0)) * 0.6 + gN(vec2(vGW.x * 9.0 + vGW.z * 9.0, vGW.y * 0.7)) * 0.4;
  diffuseColor.rgb *= 0.8 + 0.35 * g;`;

export type GateOptions = { x: number; z: number; y?: number; turn?: number; scale?: number; logo?: string };

export function createGate(o: GateOptions, pixelRatio: number) {
  const group = new THREE.Group();
  const stoneMat = patterned(STONE, { paper: '#EAD9BF', light: '#C7AD8A', mid: '#9C8263', dark: '#6C5844', ink: '#33281E', bounce: '#6C5844', exposure: 0.62 }, pixelRatio, 'ras-gate-stone');
  const woodMat = patterned(WOOD, { paper: '#FFC07A', light: '#F2903F', mid: '#D06A22', dark: '#94461A', ink: '#3E1C08', bounce: '#94461A', exposure: 0.75 }, pixelRatio, 'ras-gate-wood');
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x2a1a10 });

  // the arch: a 5.4 m wide wall, round top, with a round-headed opening 3.8 m wide
  const WO = 2.7, SPRING = 3.4, WI = 1.9, ISPRING = 3.6, DEPTH = 0.7;
  const outer = new THREE.Shape();
  outer.moveTo(-WO, 0); outer.lineTo(WO, 0); outer.lineTo(WO, SPRING); outer.absarc(0, SPRING, WO, 0, Math.PI, false); outer.lineTo(-WO, 0);
  const hole = new THREE.Path();
  hole.moveTo(-WI, 0); hole.lineTo(-WI, ISPRING); hole.absarc(0, ISPRING, WI, Math.PI, 0, true); hole.lineTo(WI, 0); hole.lineTo(-WI, 0);
  outer.holes.push(hole);
  const archGeo = new THREE.ExtrudeGeometry(outer, { depth: DEPTH, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 40 });
  archGeo.translate(0, 0, -DEPTH / 2);
  const arch = new THREE.Mesh(archGeo, stoneMat);
  group.add(arch);
  addOutline(arch, 0.025, '#33281E');

  // the doors: planks cut to the arch, set back in the opening, a cross rail low down, the BB handles
  const N = 14, pw = (WI * 2) / N;
  for (let i = 0; i < N; i++) {
    const cx = -WI + pw * (i + 0.5), top = ISPRING + Math.sqrt(Math.max(0, WI * WI - cx * cx)) - 0.02;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.018, top, 0.08), woodMat);
    plank.position.set(cx, top / 2, -0.05);
    group.add(plank);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(WI * 2 - 0.05, 0.16, 0.05), woodMat); rail.position.set(0, 1.25, 0.02); group.add(rail);
  for (const sd of [-1, 1]) {
    // a 'B' handle: a bar with two loops, each side of the meeting stiles
    const b = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), ironMat); b.add(bar);
    for (const yy of [0.22, -0.22]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 24, Math.PI), ironMat); loop.rotation.z = -Math.PI / 2; loop.position.set(0.02, yy, 0); b.add(loop); }
    b.position.set(sd * 0.32, 2.4, 0.04); if (sd < 0) b.scale.x = -1; group.add(b);
  }

  // the BALI logo standing on the crown
  if (o.logo) new SVGLoader().load(o.logo, (data) => {
    const logo = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: 0x141414 });
    for (const p of data.paths) for (const sh of SVGLoader.createShapes(p)) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: false, curveSegments: 10 });
      logo.add(new THREE.Mesh(g, mat));
    }
    const k = 3.2 / 178; // 3.2 m wide (svg is 178 units)
    logo.scale.set(k, -k, k); logo.position.set(-1.6, SPRING + WO + 0.15, DEPTH / 2 + 0.08); // mounted on the front of the crown, letters overlapping the stone (2498:55482)
    group.add(logo);
    // a white copy just behind it, nudged down-right, so the black letters get a little white outline/shadow
    const back = logo.clone(true), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    back.traverse((m) => { if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).material = white; });
    back.position.add(new THREE.Vector3(0.05, -0.05, -0.04));
    group.add(back);
  });

  group.position.set(o.x, o.y ?? 0, o.z);
  group.rotation.y = THREE.MathUtils.degToRad(o.turn ?? 0);
  group.scale.setScalar(o.scale ?? 1);
  group.traverse((m) => { (m as THREE.Mesh).frustumCulled = false; });
  return group;
}
