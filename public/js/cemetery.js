// Old Chapel Hill Cemetery: a low fieldstone wall round the grounds (open where the paths come in), and rows of weathered
// grave markers — round-topped and square headstones, low ledger slabs, obelisks and a few family monuments — in old,
// uneven rows with gaps and family plots, under big old trees. Markers are instanced (one draw call per kind) and the
// upright ones are solid, so they work as low cover.
import { THREE, toon } from './core.js';
import { addPoly, addSeg, pointInPoly, insideBuilding, W } from './world.js';

export const CEMETERY = [[751.5, 141.6], [666.2, 165.9], [629.6, 170.4], [482.9, 205.9], [476.5, 178.8], [473.1, 165.4], [474.3, 110.4], [474.6, 77.5], [533.2, 77.1], [574.3, 76.3], [606.9, 76.1], [642.0, 76.7], [673.0, 77.8], [682.5, 78.9], [697.4, 77.3], [713.5, 73.0], [732.9, 65.1]];

function stoneTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#7d7468'; x.fillRect(0, 0, 256, 64);
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 4; row++) { let px = -r() * 20; while (px < 256) { const w = 14 + r() * 26, v = 105 + r() * 60 | 0; x.fillStyle = `rgb(${v},${v - 6 - r() * 10 | 0},${v - 18 - r() * 12 | 0})`; x.beginPath(); x.ellipse(px + w / 2, row * 16 + 8, w / 2 - 1, 7, 0, 0, 7); x.fill(); px += w; } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

export function buildCemetery(scene, map) {
  const P = CEMETERY, paths = map.roads.filter(r => r.t === 'footway' || r.t === 'path' || r.t === 'service');
  const nearPath = (x, z, d) => { for (const r of paths) for (let i = 0; i + 1 < r.p.length; i++) { const A = r.p[i], B = r.p[i + 1], ex = B[0] - A[0], ez = B[1] - A[1], L2 = ex * ex + ez * ez || 1; let t = ((x - A[0]) * ex + (z - A[1]) * ez) / L2; t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - A[0] - ex * t, z - A[1] - ez * t) < d + (r.w || 2) / 2) return true; } return false; };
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
      if (!pointInPoly(px, pz, P) || nearPath(px, pz, 1.4) || insideBuilding(px, pz)) continue;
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
