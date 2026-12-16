// PVC voter's cards scattered on the four seats and the grass (the art page 2). The 19 finished card fronts and
// the back (VACANT-SEAT 2387:13987, 2321:39279) come in one atlas (public/img/art/pvc-atlas.webp: 4 × 5 tiles,
// 512 × 320 each, rounded corners in the alpha). Cards land where a ray dropped from above first hits the seat or a
// card already lying there, so they pile up naturally; on the grass they lie at random turns, half in the blades.
import * as THREE from 'three';

export type CardsOptions = {
  atlas: string;
  /** Cards per seat, cards on the grass, card size multiplier (1 = real 85.6 × 54 mm), grass ring [inner, outer] (m). */
  perSeat?: number; floor?: number; scale?: number; ring?: [number, number]; seed?: number;
};

const COLS = 4, ROWS = 5, FRONTS = 19, BACK = 19;
function hash(a: number, b: number, s: number) { const h = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }

function tileGeo(tile: number, w: number, h: number, back: boolean) {
  const g = new THREE.PlaneGeometry(w, h);
  const c = tile % COLS, r = Math.floor(tile / COLS), uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    let u = uv.getX(i); const v = uv.getY(i);
    if (back) u = 1 - u;                                       // the back reads the right way round from behind
    uv.setXY(i, (c + u) / COLS, 1 - (r + 1 - v) / ROWS);
  }
  g.rotateX(-Math.PI / 2);                                     // lying flat, face up (+y)
  if (back) { g.rotateZ(Math.PI); }                            // face down
  return g;
}

/** chairs: the meshes to drop cards onto (the seats); seats: each seat's centre (world x, z) and its turn (rad). */
export function scatterCards(o: CardsOptions, scene: THREE.Scene, chairs: THREE.Object3D[], seats: { x: number; z: number; turn: number }[]) {
  const S = o.seed ?? 5, k = o.scale ?? 1.6, W = 0.0856 * k, H = 0.054 * k, T = 0.0009 * k;
  const tex = new THREE.TextureLoader().load(o.atlas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.FrontSide });
  const fronts = Array.from({ length: FRONTS }, (_, i) => tileGeo(i, W, H, false));
  const back = tileGeo(BACK, W, H, true);
  const group = new THREE.Group(); scene.add(group);
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const targets: THREE.Object3D[] = [...chairs];
  let n = 0;
  const makeCard = (faceUp: boolean) => {
    const c = new THREE.Group();
    const f = new THREE.Mesh(fronts[n % FRONTS], mat); f.position.y = T / 2;
    const b = new THREE.Mesh(back, mat); b.position.y = -T / 2;
    if (!faceUp) c.rotation.x = Math.PI;                       // flipped: the back shows
    c.add(f, b); n++;
    return c;
  };
  // on the seats: drop each card over a random spot of the seat pan, onto whatever is there
  scene.updateMatrixWorld(true);
  for (const s of seats) {
    const fx = Math.sin(s.turn), fz = Math.cos(s.turn), rx = Math.cos(s.turn), rz = -Math.sin(s.turn);
    for (let i = 0; i < (o.perSeat ?? 6); i++) {
      const a = hash(n, 1, S) - 0.5, d = hash(n, 2, S) - 0.35;  // across the seat, front to back
      const x = s.x + rx * a * 0.26 + fx * d * 0.26, z = s.z + rz * a * 0.26 + fz * d * 0.26;
      ray.set(new THREE.Vector3(x, 0.62, z), down);
      const hit = ray.intersectObjects(targets, true)[0];
      if (!hit || hit.point.y > 0.5 || hit.point.y < 0.25) continue; // only the seat pan (not the arms or the back)
      const card = makeCard(hash(n, 3, S) > 0.25);
      const nrm = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      card.position.copy(hit.point).addScaledVector(nrm, T * 0.6);
      card.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(n, 4, S) * 6.28)).multiply(new THREE.Quaternion().setFromEuler(card.rotation));
      group.add(card); card.updateMatrixWorld(true); targets.push(card);
      // a card slipping off the front edge: some lean down over the lip
      if (hash(n, 5, S) > 0.8) card.rotateX(-0.35);
    }
  }
  // on the grass: around the set-up, some lying flat, some tipped up against the blades
  const [r0, r1] = o.ring ?? [0.45, 1.8], cx = seats.reduce((t, s) => t + s.x, 0) / seats.length, cz = seats.reduce((t, s) => t + s.z, 0) / seats.length;
  for (let i = 0; i < (o.floor ?? 40); i++) {
    const a = hash(i, 11, S) * Math.PI * 2, r = r0 + Math.pow(hash(i, 12, S), 1.3) * (r1 - r0);
    const card = makeCard(hash(i, 13, S) > 0.3);
    card.position.set(cx + Math.cos(a) * r, 0.025 + hash(i, 14, S) * 0.02, cz + Math.sin(a) * r);
    card.rotateY(hash(i, 15, S) * 6.28); card.rotateX((hash(i, 16, S) - 0.5) * 0.5); card.rotateZ((hash(i, 17, S) - 0.5) * 0.4);
    group.add(card);
  }
  group.traverse((m) => { (m as THREE.Mesh).castShadow = true; (m as THREE.Mesh).frustumCulled = false; });
  return group;
}
