// Crowd of people standing round the stage (/crowd): the site's ActorCore figure (dancer.glb), copied many times,
// each frozen in a pose sampled from the walk and dance clips, with a different height and build, facing the stage,
// and given an African hairstyle built in code (bald, fade, afro, puff, bun, twists, locs, braids, high-top, gele).
// Drawn as flat silhouettes in the poster's yellow (EBE694), darker the nearer they stand, with a thin lighter
// contour so overlapping people stay readable — the look of the crowd in the VACANT-SEAT reference (2623:60726).
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type CrowdOptions = {
  count: number;      // people
  inner: number;      // clear circle round the chairs (m)
  outer: number;      // furthest people (m)
  spacing: number;    // least distance between two people (m)
  height: number;     // average height (m)
  face: number;       // how loosely they face the stage (deg of jitter)
  seed: number;
  base: string;       // poster colour; far people sit near it, near ones darker
  near: number;       // how much darker the nearest people are (0–1)
  far: number;        // how much darker the furthest people are (0–1)
  edge: number;       // contour width (m), 0 = none
  edgeLift: number;   // how much lighter the contour is than the person
  dance: number;      // share of people in a dance pose (the rest stand / shift their weight)
  crowdShadows: number; // 1 = people cast shadows on the ground
};
export const CROWD_DEFAULTS: CrowdOptions = {
  count: 220, inner: 1.5, outer: 7.5, spacing: 0.55, height: 1.72, face: 30, seed: 7,
  base: '#EBE694', near: 0.42, far: 0.1, edge: 0.012, edgeLift: 0.08, dance: 0.35, crowdShadows: 0,
};

const STYLES = ['bald', 'bald', 'fade', 'afro', 'afro', 'puff', 'bun', 'twists', 'twists', 'locs', 'locs', 'braids', 'braids', 'hightop', 'gele', 'gele'] as const;
type Style = (typeof STYLES)[number];

function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** Hair in head units: origin at the centre of the skull, +Y up the head, +Z the way the face looks, radius ≈ 1. */
function hairGeometry(style: Style, r: () => number): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  const sph = (rad: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, seg = 14) => {
    const g = new THREE.SphereGeometry(rad, seg, Math.max(6, seg - 4)); g.scale(sx, sy, sz); g.translate(x, y, z); parts.push(g);
  };
  const cap = (k = 1.07) => sph(k, 0, 0.08, -0.06, 1, 1, 1.02);
  switch (style) {
    case 'bald': return null;
    case 'fade': cap(1.05); break;
    case 'afro': {
      const g = new THREE.IcosahedronGeometry(1.5 + r() * 0.25, 3), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.06 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8 + v.y * 5); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); }
      g.scale(1, 0.95, 1); g.translate(0, 0.35, -0.12); g.computeVertexNormals(); parts.push(g.toNonIndexed()); break;
    }
    case 'puff': cap(); sph(0.7 + r() * 0.15, 0, 1.25, -0.25); break;
    case 'bun': cap(); sph(0.5, 0, 0.75, -0.95); break;
    case 'twists': {
      cap(1.02);
      for (let i = 0; i < 46; i++) {
        const u = r(), w = r() * Math.PI * 2, y = -0.15 + u * 1.15, rr = Math.sqrt(Math.max(0, 1 - (y / 1.08) ** 2)) * 1.08;
        sph(0.2 + r() * 0.06, Math.cos(w) * rr, y + 0.1, Math.sin(w) * rr - 0.05, 1, 1.25, 1, 6);
      }
      break;
    }
    case 'locs': case 'braids': {
      cap(1.05);
      const n = style === 'locs' ? 16 : 24, rad = style === 'locs' ? 0.13 : 0.085, L = (style === 'locs' ? 1.9 : 2.7) + r() * 0.9;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (0.15 + 0.7 * (i / (n - 1))) + Math.PI;     // round the back and sides of the head
        const x = Math.cos(a) * 1.0, z = Math.sin(a) * 1.0 - 0.1;
        const len = L * (0.8 + r() * 0.4);
        const g = new THREE.CapsuleGeometry(rad, len, 3, 6);
        g.translate(0, -len / 2, 0); g.rotateZ(-x * 0.25); g.rotateX(z * 0.2); g.translate(x * 1.02, 0.55, z * 1.02);
        parts.push(g);
      }
      break;
    }
    case 'hightop': { cap(1.04); const g = new THREE.CylinderGeometry(0.95, 1.0, 0.95, 16); g.translate(0, 0.95, -0.05); parts.push(g); break; }
    case 'gele': {
      sph(1.1, 0, 0.25, -0.05, 1.05, 0.95, 1.05);
      for (const [rz, dx, dy] of [[0.45, -0.55, 1.05], [0, 0, 1.25], [-0.5, 0.6, 1.05]] as const) {
        const g = new THREE.SphereGeometry(1, 14, 10); g.scale(1.15 + r() * 0.3, 0.42, 0.95); g.rotateZ(rz); g.translate(dx, dy, -0.1); parts.push(g);
      }
      const g = new THREE.SphereGeometry(1, 12, 8); g.scale(0.7, 0.3, 0.55); g.rotateZ((r() - 0.5) * 1.6); g.translate((r() - 0.5) * 1.8, 1.6, -0.2); parts.push(g);
      break;
    }
  }
  const clean = parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
  return mergeGeometries(clean);
}

/** Flat colour that ignores the model's textures and lights; `outline` pushes it out along the normal (back faces). */
function flatMaterial(color: THREE.Color, outline = 0) {
  const m = new THREE.MeshBasicMaterial({ color, side: outline ? THREE.BackSide : THREE.FrontSide });
  if (outline) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = { value: outline };
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uT;\nvoid main() {')
        .replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  transformed += normalize(objectNormal) * uT;');
    };
    m.customProgramCacheKey = () => 'ras-crowd-edge';
  }
  return m;
}
function edgeMaterial(color: THREE.Color, w: number) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: color }, uT: { value: w } }, side: THREE.BackSide,
    vertexShader: 'uniform float uT; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * uT, 1.0); }',
    fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.0); }',
  });
}

export type Person = { root: THREE.Object3D; meshes: THREE.Mesh[]; edges: THREE.Mesh[]; pos: THREE.Vector3; style: Style };

/** Builds the crowd; returns the group, the people and a recolour(camera) to shade by distance. */
export function buildCrowd(actor: THREE.Object3D, clips: THREE.AnimationClip[], o: CrowdOptions) {
  const r = rng(o.seed), group = new THREE.Group();
  const people: Person[] = [];
  // the model's own height at rest, for scaling
  const restBox = new THREE.Box3().setFromObject(actor), restH = restBox.getSize(new THREE.Vector3()).y || 2;
  // places: random points in the ring, kept apart (dart throwing), nearest first so no one is skipped up front
  const spots: THREE.Vector2[] = [];
  for (let tries = 0; spots.length < o.count && tries < o.count * 400; tries++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(o.inner ** 2 + r() * (o.outer ** 2 - o.inner ** 2));
    const p = new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d);
    if (spots.every((q) => q.distanceTo(p) > o.spacing * (0.85 + 0.3 * r()))) spots.push(p);
  }
  const headPos = new THREE.Vector3(), neckPos = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const p of spots) {
    const fig = clone(actor);
    const h = o.height * (0.9 + r() * 0.2), build = 0.92 + r() * 0.2;
    const s = h / restH;
    fig.scale.set(s * build, s, s * build);
    fig.position.set(p.x, 0, p.y);
    // face the stage (the middle), loosely
    fig.rotation.y = Math.atan2(-p.x, -p.y) + THREE.MathUtils.degToRad((r() - 0.5) * 2 * o.face);
    // freeze a pose: a moment of the dance or of the walk (weight shifting)
    const clip = r() < o.dance ? clips[clips.length - 1] : clips[0];
    const mixer = new THREE.AnimationMixer(fig), act = mixer.clipAction(clip);
    act.play(); mixer.setTime(r() * clip.duration);
    // the clips travel: keep the figure on its spot
    const hips = fig.getObjectByName('CC_Base_Hip') ?? fig.getObjectByName('CC_Base_Hip_0') ?? fig.getObjectByName('CC_Base_BoneRoot');
    fig.updateMatrixWorld(true);
    if (hips) { const w = hips.getWorldPosition(new THREE.Vector3()); fig.position.x += p.x - w.x; fig.position.z += p.y - w.z; }
    fig.updateMatrixWorld(true);
    // true height in this pose (skinned bounds), then scale so the person is h metres tall
    {
      const bb = new THREE.Box3();
      fig.traverse((ob) => { const m = ob as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.computeBoundingBox(); bb.union(m.boundingBox!.clone().applyMatrix4(m.matrixWorld)); } });
      const ph = bb.max.y - Math.min(0, bb.min.y);
      if (ph > 0) { const k = h / ph; fig.scale.multiplyScalar(k); fig.position.x = p.x + (fig.position.x - p.x) * 1; fig.updateMatrixWorld(true); }
      if (hips) { const w = hips.getWorldPosition(new THREE.Vector3()); fig.position.x += p.x - w.x; fig.position.z += p.y - w.z; fig.updateMatrixWorld(true); }
      const bb2 = new THREE.Box3(); fig.traverse((ob) => { const m = ob as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.computeBoundingBox(); bb2.union(m.boundingBox!.clone().applyMatrix4(m.matrixWorld)); } });
      fig.position.y -= bb2.min.y; fig.updateMatrixWorld(true);   // feet on the ground
    }
    const sNow = fig.scale.y;
    const meshes: THREE.Mesh[] = [], edges: THREE.Mesh[] = [];
    fig.traverse((ob) => {
      const m = ob as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.frustumCulled = false; m.castShadow = o.crowdShadows > 0;
      m.material = flatMaterial(new THREE.Color(o.base));
      meshes.push(m);
      if (o.edge > 0 && m.isSkinnedMesh) {
        const e = new THREE.SkinnedMesh(m.geometry, flatMaterial(new THREE.Color(o.base), o.edge / sNow));
        e.bind(m.skeleton, m.bindMatrix); e.frustumCulled = false; m.parent!.add(e); edges.push(e);
      }
    });
    // hair on the head bone
    const style = STYLES[Math.floor(r() * STYLES.length)];
    const head = fig.getObjectByName('CC_Base_Head'), neck = fig.getObjectByName('CC_Base_NeckTwist01');
    const hg = hairGeometry(style, r);
    if (head && neck && hg) {
      head.getWorldPosition(headPos); neck.getWorldPosition(neckPos);
      up.subVectors(headPos, neckPos).normalize();
      const headR = 0.095 * (h / 1.72);
      const hair = new THREE.Mesh(hg, flatMaterial(new THREE.Color(o.base)));
      // head frame: +Y up the neck, +Z the way the figure faces
      const fwd = new THREE.Vector3(Math.sin(fig.rotation.y), 0, Math.cos(fig.rotation.y));
      const x = new THREE.Vector3().crossVectors(up, fwd).normalize(), z = new THREE.Vector3().crossVectors(x, up).normalize();
      q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, z));
      hair.quaternion.copy(q); hair.scale.setScalar(headR);
      hair.position.copy(headPos).addScaledVector(up, headR * 1.05);
      hair.castShadow = o.crowdShadows > 0; hair.frustumCulled = false;
      group.add(hair); meshes.push(hair);
      if (o.edge > 0) { const e = new THREE.Mesh(hg, edgeMaterial(new THREE.Color(o.base), o.edge / headR)); e.quaternion.copy(q); e.scale.setScalar(headR); e.position.copy(hair.position); group.add(e); edges.push(e); }
    }
    group.add(fig);
    people.push({ root: fig, meshes, edges, pos: new THREE.Vector3(p.x, 0, p.y), style });
  }
  const base = new THREE.Color(o.base), hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const recolour = (camera: THREE.Camera, opts: CrowdOptions = o) => {
    const c = camera.position, ds = people.map((pp) => pp.pos.distanceTo(c)), lo = Math.min(...ds), hi = Math.max(...ds);
    people.forEach((pp, i) => {
      const t = hi > lo ? 1 - (ds[i] - lo) / (hi - lo) : 0.5;            // 1 = nearest
      const dark = opts.far + (opts.near - opts.far) * t + ((i * 7919) % 13 - 6) * 0.004;
      const col = new THREE.Color().setHSL(hsl.h, hsl.s * (1 - dark * 0.55), hsl.l * (1 - dark));
      const edge = new THREE.Color().setHSL(hsl.h, hsl.s * (1 - dark * 0.55), Math.min(1, hsl.l * (1 - dark) + opts.edgeLift));
      for (const m of pp.meshes) (m.material as THREE.MeshBasicMaterial).color.copy(col);
      for (const e of pp.edges) { const mm = e.material as any; if (mm.uniforms) mm.uniforms.uC.value.copy(edge); else mm.color.copy(edge); }
    });
  };
  return { group, people, recolour };
}
