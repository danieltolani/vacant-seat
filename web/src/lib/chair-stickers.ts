// Name stickers wrapped onto the chair mesh (three.js decals). Each spot is a point on the chair, given as fractions of
// the chair model's own box, and a direction to find the surface from: 'front' looks for it from in front of the chair
// (the backrest or the seat's front edge), 'top' from above (the seat). The decals are children of the chair mesh, so
// they ride along when it lands and rocks. Call set() with the names (blank stickers stay blank).
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';

export type StickerSpot = { u: number; v: number; w?: number; from: 'front' | 'top'; turn?: number };
export type StickerCfg = { spots: StickerSpot[]; size?: number; font?: string };

const SIZE = 256;

// a tiny seeded random so each sticker wears the same way every time
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function paint(ctx: CanvasRenderingContext2D, i: number, name: string, font: string) {
  const r = rng(1000 + i * 97), c = SIZE / 2, R = SIZE * 0.47;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  // slightly out-of-round edge
  ctx.beginPath();
  for (let a = 0; a <= 64; a++) {
    const t = (a / 64) * Math.PI * 2, k = R * (1 + (Math.sin(t * 3 + i) * 0.012 + (r() - 0.5) * 0.01));
    ctx.lineTo(c + Math.cos(t) * k, c + Math.sin(t) * k);
  }
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#d6f03f';                     // flat matte lime
  ctx.fillRect(0, 0, SIZE, SIZE);
  // paper grain
  const img = ctx.getImageData(0, 0, SIZE, SIZE), d = img.data;
  for (let p = 0; p < d.length; p += 4) { const n = (r() - 0.5) * 26; d[p] += n; d[p + 1] += n; d[p + 2] += n * 0.6; }
  ctx.putImageData(img, 0, 0);
  // worn rim, scratches and a rubbed patch
  const rim = ctx.createRadialGradient(c, c, R * 0.82, c, c, R);
  rim.addColorStop(0, 'rgba(250,255,225,0)'); rim.addColorStop(1, 'rgba(250,255,225,.5)');
  ctx.fillStyle = rim; ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = 'rgba(248,252,222,.6)';
  for (let s = 0; s < 3; s++) {
    ctx.lineWidth = 0.8 + r() * 1.4; ctx.beginPath();
    const x = c + (r() - 0.5) * R * 1.4, y = c + (r() - 0.5) * R * 1.4, a = r() * Math.PI, l = R * (0.25 + r() * 0.5);
    ctx.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
  }
  const px = c + (r() - 0.5) * R, py = c + (r() - 0.5) * R;
  const rub = ctx.createRadialGradient(px, py, 0, px, py, R * 0.22);
  rub.addColorStop(0, 'rgba(235,240,205,.65)'); rub.addColorStop(1, 'rgba(235,240,205,0)');
  ctx.fillStyle = rub; ctx.fillRect(0, 0, SIZE, SIZE);
  // the name, in marker, not quite level
  if (name) {
    const words = name.toUpperCase().split(/\s+/).slice(0, 3);
    const longest = Math.max(...words.map((w) => w.length), 1);
    const fs = Math.max(26, Math.min(64, 300 / longest));
    ctx.translate(c, c); ctx.rotate(-0.07);
    ctx.font = `${fs}px ${font}`; ctx.fillStyle = 'rgba(34,38,34,.88)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    words.forEach((w, k) => ctx.fillText(w, 0, (k - (words.length - 1) / 2) * fs * 0.95, R * 1.6));
  }
  ctx.restore();
}

export function wrapStickers(chair: THREE.Object3D, cfg: StickerCfg) {
  const font = cfg.font ?? '"Permanent Marker", "Nanum Pen Script", cursive';
  chair.updateWorldMatrix(true, true);
  const meshes: THREE.Mesh[] = [];
  chair.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry?.attributes.position && (m.material as THREE.Material)?.side !== THREE.BackSide) meshes.push(m);
  });
  // the chair's own box (in chair space, unscaled)
  const inv = chair.matrixWorld.clone().invert(), box = new THREE.Box3(), v = new THREE.Vector3();
  for (const m of meshes) {
    const M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 3) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(M));
  }
  const size = box.getSize(new THREE.Vector3()), height = size.y;
  const ray = new THREE.Raycaster();
  const stickers: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; name: string }[] = [];
  const dummy = new THREE.Object3D();

  cfg.spots.forEach((s, i) => {
    const x = box.min.x + size.x * s.u, y = box.min.y + size.y * s.v, z = box.min.z + size.z * (s.w ?? 0.5);
    const origin = s.from === 'top' ? new THREE.Vector3(x, box.min.y + size.y * (s.v + 0.12), z) : new THREE.Vector3(x, y, box.max.z + height);
    const dir = s.from === 'top' ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 0, -1);
    origin.applyMatrix4(chair.matrixWorld);
    dir.transformDirection(chair.matrixWorld);
    ray.set(origin, dir);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit || !hit.face) return;
    const mesh = hit.object as THREE.Mesh;
    const normal = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    dummy.position.copy(hit.point);
    dummy.lookAt(hit.point.clone().add(normal));
    dummy.rotateZ(THREE.MathUtils.degToRad(s.turn ?? 0));
    const d = (cfg.size ?? 0.085) * height * chair.getWorldScale(v).y;
    const geo = new DecalGeometry(mesh, hit.point, dummy.rotation, new THREE.Vector3(d, d, d * 0.6));
    geo.applyMatrix4(mesh.matrixWorld.clone().invert());   // into the mesh's own space, so it moves with the chair
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, color: 0xe8e8e0 });
    const decal = new THREE.Mesh(geo, mat);
    decal.renderOrder = 2;
    mesh.add(decal);
    paint(ctx, i, '', font); tex.needsUpdate = true;
    stickers.push({ ctx, tex, name: '' });
  });

  const set = (names: string[]) => {
    stickers.forEach((s, i) => {
      const n = (names[i] ?? '').trim();
      if (n === s.name) return;
      s.name = n; paint(s.ctx, i, n, font); s.tex.needsUpdate = true;
    });
  };
  // repaint once the marker font has loaded
  document.fonts?.load(`40px ${font.split(',')[0]}`).then(() => stickers.forEach((s, i) => { paint(s.ctx, i, s.name, font); s.tex.needsUpdate = true; })).catch(() => {});
  return { set, count: stickers.length };
}
