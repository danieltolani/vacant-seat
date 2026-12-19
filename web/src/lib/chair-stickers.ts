// Name stickers wrapped onto the chair mesh (three.js decals). Each spot is a point on the chair, given as fractions of
// the chair model's own box, and a direction to find the surface from: 'front' looks for it from in front of the chair
// (the backrest or the seat's front edge), 'top' from above (the seat). The decals are children of the chair mesh, so
// they ride along when it lands and rocks. Call set() with the names (blank stickers stay blank).
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';

export type StickerSpot = { u: number; v: number; w?: number; from: 'front' | 'top'; turn?: number };
export type ExtraSpot = StickerSpot & { tag: string; shape?: 'circle' | 'badge' | 'blob' | 'tag' | 'pill'; color?: string; ink?: string; ring?: boolean; scale?: number };
// color: the name stickers' colour (default matte lime); neat: clean vinyl with clear bumps instead of grime and wear;
// extras: decorative stickers (shape, colour, a short tag) placed once and left on (they don't hide with the names)
export type StickerCfg = { spots: StickerSpot[]; size?: number; font?: string; color?: string; neat?: boolean; extras?: ExtraSpot[] };

const SIZE = 256;

// a tiny seeded random so each sticker wears the same way every time
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);


// little folds: the creases you get when a sticker goes on slightly wrong — one or two short, crisp wrinkles running
// in from the edge (a pale ridge with a thin shadow beside it). Clean otherwise: no blotches, no grime.
function bumps(ctx: CanvasRenderingContext2D, r: () => number, c: number, R: number) {
  ctx.lineCap = 'round';
  const n = 1;
  for (let k = 0; k < n; k++) {
    const at = r() * Math.PI * 2, len = R * (0.3 + r() * 0.22), skew = (r() - 0.5) * 0.5;
    const x0 = c + Math.cos(at) * R * 0.98, y0 = c + Math.sin(at) * R * 0.98;          // starts at the edge
    const a = at + Math.PI + skew, x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;   // runs inward
    const nx = -Math.sin(a), ny = Math.cos(a), b = (r() - 0.5) * 10;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.26)';
    ctx.beginPath(); ctx.moveTo(x0 + nx * 6, y0 + ny * 6); ctx.quadraticCurveTo((x0 + x1) / 2 + nx * (6 + b), (y0 + y1) / 2 + ny * (6 + b), x1 + nx * 2.5, y1 + ny * 2.5); ctx.stroke();
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2 + nx * b, (y0 + y1) / 2 + ny * b, x1, y1); ctx.stroke();
  }
}

// a decorative sticker: a shape, a colour, an optional black ring, a short tag in heavy type
function paintExtra(ctx: CanvasRenderingContext2D, i: number, e: ExtraSpot) {
  const r = rng(7000 + i * 131), c = SIZE / 2, R = SIZE * 0.46, shape = e.shape ?? 'circle';
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  const path = new Path2D();
  if (shape === 'badge') {                       // scalloped / starburst seal
    const n = 22;
    for (let a = 0; a <= n * 2; a++) { const t = (a / (n * 2)) * Math.PI * 2, k = a % 2 ? 0.9 : 1; path.lineTo(c + Math.cos(t) * R * k, c + Math.sin(t) * R * k); }
  } else if (shape === 'blob') {                 // soft, lumpy shape
    for (let a = 0; a <= 80; a++) { const t = (a / 80) * Math.PI * 2, k = 1 + Math.sin(t * 3 + i) * 0.08 + Math.sin(t * 5 + i * 2) * 0.04; path.lineTo(c + Math.cos(t) * R * k, c + Math.sin(t) * R * 0.86 * k); }
  } else if (shape === 'tag') {                  // squarish label, rounded corners
    const s = R * 1.7; path.roundRect(c - s / 2, c - s * 0.36, s, s * 0.72, 18);
  } else if (shape === 'pill') {
    path.roundRect(c - R, c - R * 0.42, R * 2, R * 0.84, R * 0.42);
  } else path.arc(c, c, R, 0, Math.PI * 2);
  path.closePath();
  ctx.clip(path);
  // die-cut vinyl like the name stickers: white cut edge, flat colour inside, no grime
  ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.save(); ctx.translate(c, c); ctx.scale(0.88, 0.8); ctx.translate(-c, -c); ctx.fillStyle = e.color ?? '#3d6bff'; ctx.fill(path); ctx.restore();
  // the tag: heavy, tight, 1–3 lines, centred
  const ink = e.ink ?? '#0d0d0d';
  const words = e.tag.toUpperCase().split(/\s+/);
  const lines: string[] = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > 9 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) lines.push(cur);
  const longest = Math.max(...lines.map((l) => l.length), 1);
  const box = shape === 'pill' ? R * 0.56 : shape === 'tag' ? R * 1.1 : R * 1.25;
  const fs = Math.min(70, (R * 1.5) / (longest * 0.62), box / (lines.length * 0.95));
  ctx.translate(c, c); ctx.rotate((r() - 0.5) * 0.12);
  ctx.font = `900 ${fs}px Inter, "Arial Black", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = ink;
  lines.forEach((l, k) => ctx.fillText(l, 0, (k - (lines.length - 1) / 2) * fs * 0.95, R * 1.4));
  ctx.restore();
  if (e.ring) { ctx.save(); ctx.lineWidth = 12; ctx.strokeStyle = '#0d0d0d'; ctx.stroke(path); ctx.restore(); }
}

function paint(ctx: CanvasRenderingContext2D, i: number, name: string, font: string, color = '#d6f03f', neat = false) {
  const r = rng(1000 + i * 97), c = SIZE / 2, R = SIZE * 0.47;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  // out-of-round edge with a few chipped / torn bits (all the wear below is dialled to 41% of the first strong pass)
  const chips = Array.from({ length: neat ? 0 : 3 }, () => ({ at: r() * Math.PI * 2, w: 0.12 + r() * 0.22, d: 0.017 + r() * 0.029 }));
  ctx.beginPath();
  for (let a = 0; a <= 96; a++) {
    const t = (a / 96) * Math.PI * 2;
    let k = 1 + Math.sin(t * 3 + i) * 0.015 + (r() - 0.5) * (neat ? 0.004 : 0.018);
    for (const ch of chips) { const dt = Math.atan2(Math.sin(t - ch.at), Math.cos(t - ch.at)); if (Math.abs(dt) < ch.w) k -= ch.d * (1 - Math.abs(dt) / ch.w) * (0.6 + r() * 0.8); }
    ctx.lineTo(c + Math.cos(t) * R * k, c + Math.sin(t) * R * k);
  }
  ctx.closePath();
  ctx.clip();
  if (neat && !name) {
    // an empty spot: the colour, a ring of white dots instead of a solid cut edge, and its number on the list of 10
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(c, c, R * 0.84, 0, Math.PI * 2); ctx.fill();
    const n = 22, rr = R * 0.92;
    ctx.fillStyle = '#fbfaf6';
    for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2; ctx.beginPath(); ctx.arc(c + Math.cos(t) * rr, c + Math.sin(t) * rr, R * 0.065, 0, Math.PI * 2); ctx.fill(); }
    ctx.save(); ctx.translate(c, c); ctx.rotate(-0.07);
    ctx.font = `700 ${Math.round(R * 0.72)}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.fillText(String(i + 1).padStart(2, '0'), 0, R * 0.04, R * 1.2); ctx.restore();
  } else if (neat) {
    // a taken spot: die-cut vinyl, a white cut edge, the colour inside it, flat and clean
    ctx.fillStyle = '#fbfaf6'; ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(c, c, R * 0.86, 0, Math.PI * 2); ctx.fill();
    if (r() < 0.45) bumps(ctx, r, c, R);   // only some went on slightly wrong
  } else {
  ctx.fillStyle = color;                        // matte lime by default
  ctx.fillRect(0, 0, SIZE, SIZE);
  }
  if (!neat) {
  // faded, uneven colour: a couple of big soft sun-bleached patches
  for (let b = 0; b < 2; b++) {
    const bx = c + (r() - 0.5) * R * 1.2, by = c + (r() - 0.5) * R * 1.2, br = R * (0.45 + r() * 0.4);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    g.addColorStop(0, 'rgba(236,244,196,.12)'); g.addColorStop(1, 'rgba(240,248,190,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE);
  }
  // paper grain + speckles of grime
  const img = ctx.getImageData(0, 0, SIZE, SIZE), d = img.data;
  const cell: number[] = [];
  for (let k = 0; k < (SIZE / 4) ** 2; k++) cell.push((r() - 0.5) * 19);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const p = (y * SIZE + x) * 4, n = cell[(y >> 2) * (SIZE / 4) + (x >> 2)] + (r() - 0.5) * 7;
    d[p] += n; d[p + 1] += n; d[p + 2] += n * 0.6;
  }
  ctx.putImageData(img, 0, 0);
  for (let g = 0; g < 11; g++) {                  // specks of grime
    ctx.fillStyle = `rgba(55,62,22,${0.1 + r() * 0.14})`;
    ctx.beginPath(); ctx.arc(c + (r() - 0.5) * R * 1.8, c + (r() - 0.5) * R * 1.8, 1.2 + r() * 2.8, 0, Math.PI * 2); ctx.fill();
  }
  // grubby, darker edge where hands and dirt catch it, then a pale worn rim
  const dirt = ctx.createRadialGradient(c, c, R * 0.7, c, c, R);
  dirt.addColorStop(0, 'rgba(80,90,30,0)'); dirt.addColorStop(0.8, 'rgba(80,90,30,.07)'); dirt.addColorStop(1, 'rgba(80,90,30,.025)');
  ctx.fillStyle = dirt; ctx.fillRect(0, 0, SIZE, SIZE);
  const rim = ctx.createRadialGradient(c, c, R * 0.9, c, c, R);
  rim.addColorStop(0, 'rgba(250,255,225,0)'); rim.addColorStop(1, 'rgba(250,255,225,.3)');
  ctx.fillStyle = rim; ctx.fillRect(0, 0, SIZE, SIZE);
  // scratches: several pale scores, a few with a darker groove beside them
  ctx.lineCap = 'round';
  for (let s = 0; s < 5; s++) {
    const x = c + (r() - 0.5) * R * 1.5, y = c + (r() - 0.5) * R * 1.5, a = r() * Math.PI, l = R * (0.15 + r() * 0.6);
    const x0 = x - Math.cos(a) * l, y0 = y - Math.sin(a) * l, x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
    ctx.lineWidth = 1.2 + r() * 1.7; ctx.strokeStyle = `rgba(252,253,235,${0.29 + r() * 0.12})`;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x + (r() - 0.5) * 10, y + (r() - 0.5) * 10, x1, y1); ctx.stroke();
    if (r() < 0.5) { ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(70,80,25,.18)'; ctx.beginPath(); ctx.moveTo(x0 + 2, y0 + 2); ctx.lineTo(x1 + 2, y1 + 2); ctx.stroke(); }
  }
  // rubbed-off patches where the print has worn through to white paper
  for (let w = 0; w < 2; w++) {
    const px = c + (r() - 0.5) * R * 1.3, py = c + (r() - 0.5) * R * 1.3;
    for (let k = 0; k < 3; k++) {
      const qx = px + (r() - 0.5) * R * 0.3, qy = py + (r() - 0.5) * R * 0.3, pr = R * (0.051 + r() * 0.058);
      const rub = ctx.createRadialGradient(qx, qy, 0, qx, qy, pr);
      rub.addColorStop(0, 'rgba(246,246,232,.39)'); rub.addColorStop(0.55, 'rgba(242,244,220,.3)'); rub.addColorStop(1, 'rgba(240,245,210,0)');
      ctx.fillStyle = rub; ctx.fillRect(0, 0, SIZE, SIZE);
    }
  }
  // a crease across it
  if (r() < 0.7) {
    const a = r() * Math.PI, ox = c + (r() - 0.5) * R * 0.6, oy = c + (r() - 0.5) * R * 0.6;
    ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(60,70,20,.14)';
    ctx.beginPath(); ctx.moveTo(ox - Math.cos(a) * R, oy - Math.sin(a) * R); ctx.lineTo(ox + Math.cos(a) * R, oy + Math.sin(a) * R); ctx.stroke();
    ctx.lineWidth = 1.0; ctx.strokeStyle = 'rgba(255,255,235,.22)';
    ctx.beginPath(); ctx.moveTo(ox - Math.cos(a) * R + 1.5, oy - Math.sin(a) * R - 1.5); ctx.lineTo(ox + Math.cos(a) * R + 1.5, oy + Math.sin(a) * R - 1.5); ctx.stroke();
  }
  }
  // the name, in marker, not quite level
  if (name) {
    // nicknames are 6 characters max; on the sticker each line holds at most 4 ("CHIOMA" → "CHIO" / "MA")
    const words = name.toUpperCase().trim().slice(0, 6).split(/\s+/).flatMap((w) => w.match(/.{1,4}/gu) ?? []).slice(0, 3);
    const longest = Math.max(...words.map((w) => w.length), 1);
    // big, near-black and doubled up with a stroke so it reads on the lime sticker even when small on screen
    // seat codes (A1 … D10, /exb) are short, so they print bigger than names
    const fs = /^[A-D]\d{1,2}$/.test(name.trim()) ? 124 : Math.max(40, Math.min(84, 330 / longest));
    ctx.translate(c, c); ctx.rotate(-0.07);
    ctx.font = `700 ${fs}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.fillStyle = ctx.strokeStyle = '#0d100d'; ctx.lineWidth = fs * 0.07;
    words.forEach((w, k) => {
      const y = (k - (words.length - 1) / 2) * fs * 0.9;
      ctx.strokeText(w, 0, y, R * 1.62); ctx.fillText(w, 0, y, R * 1.62);
    });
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
  const stickers: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; name: string; mat: THREE.MeshBasicMaterial }[] = [];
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
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, color: cfg.neat ? 0xffffff : 0xe8e8e0 });
    const decal = new THREE.Mesh(geo, mat);
    decal.renderOrder = 2;
    mesh.add(decal);
    paint(ctx, i, '', font, cfg.color, cfg.neat); tex.needsUpdate = true;
    stickers.push({ ctx, tex, name: '', mat });
  });

  // decorative stickers: placed once, painted once, always on (scale: size relative to the name stickers)
  (cfg.extras ?? []).forEach((e, i) => {
    const x = box.min.x + size.x * e.u, y = box.min.y + size.y * e.v, z = box.min.z + size.z * (e.w ?? 0.5);
    const origin = e.from === 'top' ? new THREE.Vector3(x, box.min.y + size.y * (e.v + 0.12), z) : new THREE.Vector3(x, y, box.max.z + height);
    const dir = e.from === 'top' ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 0, -1);
    origin.applyMatrix4(chair.matrixWorld); dir.transformDirection(chair.matrixWorld);
    ray.set(origin, dir);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit || !hit.face) return;
    const mesh = hit.object as THREE.Mesh;
    const normal = hit.face.normal.clone().transformDirection(mesh.matrixWorld);
    dummy.position.copy(hit.point); dummy.lookAt(hit.point.clone().add(normal)); dummy.rotateZ(THREE.MathUtils.degToRad(e.turn ?? 0));
    const d = (cfg.size ?? 0.085) * (e.scale ?? 1) * height * chair.getWorldScale(v).y;
    const geo = new DecalGeometry(mesh, hit.point, dummy.rotation, new THREE.Vector3(d, d, d * 0.6));
    geo.applyMatrix4(mesh.matrixWorld.clone().invert());
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, color: 0xe8e8e0 });
    const decal = new THREE.Mesh(geo, mat); decal.renderOrder = 2; mesh.add(decal);
    const draw = () => { paintExtra(ctx, i, e); tex.needsUpdate = true; };
    draw(); document.fonts?.ready.then(draw);
  });

  const set = (names: string[]) => {
    stickers.forEach((s, i) => {
      const n = (names[i] ?? '').trim();
      if (n === s.name) return;
      s.name = n; paint(s.ctx, i, n, font, cfg.color, cfg.neat); s.tex.needsUpdate = true;
    });
  };
  // repaint once the marker font has loaded
  document.fonts?.load(`700 40px ${font.split(',')[0]}`).then(() => stickers.forEach((s, i) => { paint(s.ctx, i, s.name, font, cfg.color, cfg.neat); s.tex.needsUpdate = true; })).catch(() => {});
  // show(false) takes the stickers off the chair one by one, show(true) puts them back one by one: each is a hard cut
  // (on or off, no fade), stepped every `gap` ms — e.g. "Come to watch" has no seat. Off runs last-to-first and speeds up; on runs first-to-last, evenly.
  let timers: number[] = [];
  const show = (on: boolean, gap = 70) => {
    timers.forEach(clearTimeout); timers = [];
    const order = stickers.map((_, i) => i);
    if (!on) order.reverse();
    const todo = order.filter((i) => stickers[i].mat.visible !== on), n = todo.length;
    todo.forEach((i, k) => {
      const m = stickers[i].mat;
      // on: an even step; off: a build-up — the gaps shrink, so it speeds up towards the end, all in ~320 ms (exits are shorter)
      const at = on ? gap * k : 320 * (1 - Math.pow(1 - k / Math.max(1, n), 2));
      timers.push(window.setTimeout(() => { m.visible = on; m.opacity = 1; }, at));
    });
  };
  return { set, show, count: stickers.length };
}
