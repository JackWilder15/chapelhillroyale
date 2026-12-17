// Old Chapel Hill Cemetery: a low fieldstone wall round the grounds (open where the paths come in), and rows of weathered
// grave markers — round-topped and square headstones, low ledger slabs, obelisks and a few family monuments — in old,
// uneven rows with gaps and family plots, under big old trees. Markers are instanced (one draw call per kind) and the
// upright ones are solid, so they work as low cover.
import { THREE, toon } from './core.js';
import { addPoly, addSeg, addCircle, addRealWindow, pointInPoly, insideBuilding, W } from './world.js';
import { brickMat } from './ramshead.js';

export const CEMETERY = [[751.5, 141.6], [666.2, 165.9], [629.6, 170.4], [482.9, 205.9], [476.5, 178.8], [473.1, 165.4], [474.3, 110.4], [474.6, 77.5], [533.2, 77.1], [574.3, 76.3], [606.9, 76.1], [642.0, 76.7], [673.0, 77.8], [682.5, 78.9], [697.4, 77.3], [713.5, 73.0], [732.9, 65.1]];

function stoneTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#7d7468'; x.fillRect(0, 0, 256, 64);
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 4; row++) { let px = -r() * 20; while (px < 256) { const w = 14 + r() * 26, v = 105 + r() * 60 | 0; x.fillStyle = `rgb(${v},${v - 6 - r() * 10 | 0},${v - 18 - r() * 12 | 0})`; x.beginPath(); x.ellipse(px + w / 2, row * 16 + 8, w / 2 - 1, 7, 0, 0, 7); x.fill(); px += w; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

export function buildCemetery(scene, map) {
  const P = CEMETERY, paths = map.roads.filter(r => r.t === 'footway' || r.t === 'path' || r.t === 'service');
  const nearPath = (x, z, d) => { for (const r of paths) for (let i = 0; i + 1 < r.p.length; i++) { const A = r.p[i], B = r.p[i + 1], ex = B[0] - A[0], ez = B[1] - A[1], L2 = ex * ex + ez * ez || 1; let t = ((x - A[0]) * ex + (z - A[1]) * ez) / L2; t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - A[0] - ex * t, z - A[1] - ez * t) < d + (r.w || 2) / 2) return true; } return false; };
  try { cemeteryBuildings(scene, map); } catch (e) { console.warn('cemetery buildings', e); }
  const keepOut = map.buildings.filter(b => b.lm === 'cemhouse' || b.lm === 'cempav').map(box), inKeep = (x, z) => keepOut.some(([a, b, c, d]) => x > a - 1.2 && x < b + 1.2 && z > c - 1.2 && z < d + 2.2);
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // fieldstone wall: 0.9 m, capped, broken where a path comes through
  const wallM = new THREE.MeshStandardMaterial({ map: stoneTex(), roughness: 0.95 }), capM = toon(0x8f877b), wg = new THREE.Group(); scene.add(wg);
  for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
    let run = null; const flush = (a, b) => { if (b - a < 0.6) return; const len = b - a, mx = A[0] + dx * (a + b) / 2, mz = A[1] + dz * (a + b) / 2, ry = -Math.atan2(dz, dx);
      const w = new THREE.Mesh(new THREE.BoxGeometry(len, 0.9, 0.55), wallM.clone()); w.material.map = wallM.map.clone(); w.material.map.repeat.set(len / 3, 1); w.material.map.needsUpdate = true; w.position.set(mx, 0.45, mz); w.rotation.y = ry; w.castShadow = w.receiveShadow = true; wg.add(w);
      const c = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.1, 0.65), capM); c.position.set(mx, 0.95, mz); c.rotation.y = ry; wg.add(c);
      addSeg(A[0] + dx * a, A[1] + dz * a, A[0] + dx * b, A[1] + dz * b, 0, 1.0, 0.55); };
    for (let t = 0; t <= L; t += 0.5) { const x = A[0] + dx * t, z = A[1] + dz * t, open = nearPath(x, z, 0.8) || insideBuilding(x, z);
      if (!open && run === null) run = t; if ((open || t + 0.5 > L) && run !== null) { flush(run, open ? t : L); run = null; } } }
  // markers: kinds share instanced meshes
  const KINDS = {
    round: { geo: (() => { const g = new THREE.BoxGeometry(0.62, 0.7, 0.14); g.translate(0, 0.35, 0); const t = new THREE.CylinderGeometry(0.31, 0.31, 0.14, 16, 1, false, Math.PI / 2, Math.PI); t.rotateX(Math.PI / 2); t.translate(0, 0.7, 0); return mergeBox([g, t]); })(), w: 0.62, d: 0.16, h: 1.0 },
    square: { geo: (() => { const g = new THREE.BoxGeometry(0.7, 0.85, 0.18); g.translate(0, 0.425, 0); const b = new THREE.BoxGeometry(0.9, 0.16, 0.36); b.translate(0, 0.08, 0); return mergeBox([g, b]); })(), w: 0.9, d: 0.36, h: 0.85 },
    ledger: { geo: (() => { const g = new THREE.BoxGeometry(0.95, 0.22, 2.0); g.translate(0, 0.11, 0); return g; })(), w: 0.95, d: 2.0, h: 0.22 },
    obelisk: { geo: (() => { const b = new THREE.BoxGeometry(0.85, 0.4, 0.85); b.translate(0, 0.2, 0); const sh = new THREE.CylinderGeometry(0.2, 0.32, 2.0, 4); sh.rotateY(Math.PI / 4); sh.translate(0, 1.4, 0); const tp = new THREE.ConeGeometry(0.2, 0.4, 4); tp.rotateY(Math.PI / 4); tp.translate(0, 2.6, 0); return mergeBox([b, sh, tp]); })(), w: 0.85, d: 0.85, h: 2.8 },
    family: { geo: (() => { const b = new THREE.BoxGeometry(1.8, 0.3, 0.8); b.translate(0, 0.15, 0); const m = new THREE.BoxGeometry(1.5, 1.1, 0.45); m.translate(0, 0.85, 0); const c = new THREE.BoxGeometry(1.65, 0.16, 0.55); c.translate(0, 1.48, 0); return mergeBox([b, m, c]); })(), w: 1.8, d: 0.8, h: 1.56 },
  };
  const place = { round: [], square: [], ledger: [], obelisk: [], family: [] };
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const plot = (x, z) => Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13 - 0.7) + Math.sin(x * 0.037 - z * 0.051) * 0.8; // family plots: dense in some areas, sparse in others
  for (let z = z0 + 3; z < z1 - 2; z += 3.1) { const rowJ = (rnd() - 0.5) * 0.6, rowTilt = (rnd() - 0.5) * 0.06;
    for (let x = x0 + 3; x < x1 - 2; x += 2.1 + rnd() * 0.5) {
      const px = x + (rnd() - 0.5) * 0.35, pz = z + rowJ + (rnd() - 0.5) * 0.3;
      if (!pointInPoly(px, pz, P) || nearPath(px, pz, 1.4) || insideBuilding(px, pz) || inKeep(px, pz)) continue;
      let inset = true; for (const [ox, oz] of [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]]) if (!pointInPoly(px + ox, pz + oz, P)) inset = false; if (!inset) continue; // keep clear of the wall
      const dens = plot(px, pz); if (rnd() > 0.35 + dens * 0.3) continue;
      const r = rnd(), kind = r < 0.5 ? 'round' : r < 0.78 ? 'square' : r < 0.9 ? 'ledger' : r < 0.96 ? 'obelisk' : 'family';
      place[kind].push({ x: px, z: pz, yaw: Math.PI + rowTilt + (rnd() - 0.5) * 0.12, lean: (rnd() - 0.5) * (rnd() < 0.15 ? 0.16 : 0.04), sc: 0.85 + rnd() * 0.35, shade: rnd() }); } }
  const greys = [0xd9d6cf, 0xbdb8ae, 0xa7a39b, 0xe6e2d8, 0x8e8a83, 0xcfc7b4];
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sv = new THREE.Vector3(), C = new THREE.Color();
  for (const [kind, list] of Object.entries(place)) { if (!list.length) continue; const K = KINDS[kind];
    const im = new THREE.InstancedMesh(K.geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), list.length); im.castShadow = im.receiveShadow = true;
    list.forEach((q, i) => { E.set(q.lean, q.yaw, q.lean * 0.5, 'YXZ'); Q.setFromEuler(E); Sv.set(q.sc, q.sc * (kind === 'ledger' ? 1 : 0.9 + q.shade * 0.25), q.sc); M4.compose(V.set(q.x, 0, q.z), Q, Sv); im.setMatrixAt(i, M4);
      C.setHex(greys[(q.shade * greys.length) | 0]); im.setColorAt(i, C);
      const hw = K.w * q.sc / 2, hd = K.d * q.sc / 2, cs = Math.cos(q.yaw), sn = Math.sin(q.yaw), cr = (u, v) => [q.x + u * cs + v * sn, q.z - u * sn + v * cs];
      addPoly([cr(-hw, -hd), cr(hw, -hd), cr(hw, hd), cr(-hw, hd)], K.h * q.sc, {}); });
    im.computeBoundingSphere(); scene.add(im); }
  W.cemetery = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, n: Object.values(place).reduce((s, l) => s + l.length, 0) };
}

function mergeBox(geos) { // merge a few simple geometries (non-indexed) into one
  const parts = geos.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let k = 0;
  for (const g of parts) { pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3); k += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g;
}

// the two buildings seen from South Road: a little brick house with a green hip roof set back among the graves,
// and an open timber pavilion on a raised deck nearer the road (also green-roofed)
const box = b => { const xs = b.p.map(q => q[0]), zs = b.p.map(q => q[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; };
function cemeteryBuildings(scene, map) {
  const green = toon(0x3e7a63), trim = toon(0xf1ede3), wood = toon(0x8b6a4c), deckM = toon(0x9a7b5c);
  const put = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const hipRoof = (cx, cz, w, d, y, h, mat) => { // a hip roof: a four-sided cone squared up to the footprint
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4); g.translate(0, 0.5, 0); g.scale(w, h, d); return put(g, mat, cx, y, cz); };
  const house = map.buildings.find(b => b.lm === 'cemhouse');
  if (house) {
    const [x0, x1, z0, z1] = box(house), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, H = 2.9;
    put(new THREE.BoxGeometry(w, H, d), brickMat(w, H), cx, H / 2, cz);
    put(new THREE.BoxGeometry(w + 0.12, 0.22, d + 0.12), trim, cx, H + 0.05, cz); // white cornice
    hipRoof(cx, cz, w + 0.7, d + 0.7, H + 0.12, 1.5, green);
    put(new THREE.BoxGeometry(0.55, 1.4, 0.55), brickMat(0.55, 1.4), x0 + 0.6, H + 1.1, z0 + 0.9); // chimney
    put(new THREE.BoxGeometry(w + 0.1, 0.3, d + 0.1), toon(0x9a958a), cx, 0.15, cz); // stone footing
    addPoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], H + 1.6, {});
    // a real six-pane window facing the road, and one on each side; a plank door at the back
    const f = z1 + 0.02; addRealWindow(scene, cx - 0.6, f, cx + 0.6, f, 1.0, 2.2, { backing: true, nx: 0, nz: 1 });
    addRealWindow(scene, x0 - 0.02, cz + 0.5, x0 - 0.02, cz - 0.5, 1.1, 2.1, { backing: true, nx: -1, nz: 0 });
    addRealWindow(scene, x1 + 0.02, cz - 0.5, x1 + 0.02, cz + 0.5, 1.1, 2.1, { backing: true, nx: 1, nz: 0 });
    put(new THREE.BoxGeometry(0.95, 2.05, 0.08), wood, cx, 1.03, z0 - 0.03);
  }
  const pav = map.buildings.find(b => b.lm === 'cempav');
  if (pav) {
    const [x0, x1, z0, z1] = box(pav), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, D = 0.6, top = 3.4;
    // deck (low enough to step onto) with steps down toward the road
    put(new THREE.BoxGeometry(w, D, d), deckM, cx, D / 2, cz); addPoly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], D, {});
    for (let i = 0; i < 2; i++) put(new THREE.BoxGeometry(1.8, 0.2, 0.35), deckM, cx, 0.1 + i * 0.2, z1 + 0.5 - i * 0.3);
    // posts: corners and mid-sides
    for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [cx, z0], [x0, cz], [x1, cz]]) { const ix = px + (px < cx ? 0.15 : px > cx ? -0.15 : 0), iz = pz + (pz < cz ? 0.15 : pz > cz ? -0.15 : 0);
      put(new THREE.BoxGeometry(0.24, top - D, 0.24), wood, ix, (D + top) / 2, iz); addCircle(ix, iz, 0.17, top); }
    // railings with balusters, open in the middle of the road side for the steps
    const rail = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      put(new THREE.BoxGeometry(L, 0.09, 0.1), wood, mx, D + 0.95, mz, ry); put(new THREE.BoxGeometry(L, 0.07, 0.08), wood, mx, D + 0.12, mz, ry);
      for (let t = 0.15; t < L - 0.1; t += 0.16) put(new THREE.BoxGeometry(0.045, 0.83, 0.045), wood, ax + (bx - ax) * t / L, D + 0.53, az + (bz - az) * t / L);
      addSeg(ax, az, bx, bz, D, D + 1.0, 0.06); };
    const e = 0.15; rail(x0 + e, z0 + e, x1 - e, z0 + e); rail(x0 + e, z0 + e, x0 + e, z1 - e); rail(x1 - e, z0 + e, x1 - e, z1 - e);
    rail(x0 + e, z1 - e, cx - 1.0, z1 - e); rail(cx + 1.0, z1 - e, x1 - e, z1 - e);
    // beams and a green metal gable roof, with a raised clerestory along the ridge
    put(new THREE.BoxGeometry(w, 0.22, 0.2), wood, cx, top, z0 + 0.15); put(new THREE.BoxGeometry(w, 0.22, 0.2), wood, cx, top, z1 - 0.15);
    put(new THREE.BoxGeometry(0.2, 0.22, d), wood, x0 + 0.15, top, cz); put(new THREE.BoxGeometry(0.2, 0.22, d), wood, x1 - 0.15, top, cz);
    const half = (d + 1.0) / 2, rise = 1.3, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
    for (const s of [-1, 1]) { const m = put(new THREE.BoxGeometry(w + 1.0, 0.08, slope), green, cx, top + 0.15 + rise / 2, cz + s * half / 2); m.rotation.x = s * ang; }
    const gable = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
    for (const gx of [x0 - 0.5, x1 + 0.5]) { const g = new THREE.ShapeGeometry(gable); g.rotateY(Math.PI / 2); const m = put(g, wood, gx, top + 0.12, cz); m.material = toon(0x8b6a4c, { side: THREE.DoubleSide }); }
    put(new THREE.BoxGeometry(w * 0.5, 0.55, 1.2), toon(0x5a4632), cx, top + rise + 0.05, cz); // clerestory
    const cap = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); cap.rotateY(Math.PI / 4); cap.translate(0, 0.5, 0); cap.scale(w * 0.5 + 0.5, 0.5, 1.9); put(cap, green, cx, top + rise + 0.32, cz);
  }
}
