// Wilson Library: limestone neoclassical front from the user's photo — portico, steps, pediment, drum and ribbed dome
import { THREE, toon } from './core.js';
import { addPoly, addCircle, pointInPoly } from './world.js';
import { GeoBuf } from './interiors.js';

function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}
const STONE = 0xf0e8d8, STONE_DK = 0xdcd2bf;
const flutes = () => tex(128, 16, (x, w, h) => { for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0); g.addColorStop(0, '#cfc7b6'); g.addColorStop(0.5, '#f1ece2'); g.addColorStop(1, '#cfc7b6'); x.fillStyle = g; x.fillRect(i * 8, 0, 8, h); } });
const ribs = () => tex(256, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fa0ae'); g.addColorStop(1, '#6f8291'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { x.fillStyle = '#b5c3ce'; x.fillRect(i * 8, 0, 2, h); x.fillStyle = '#5c6e7c'; x.fillRect(i * 8 + 2, 0, 1, h); } });
const frieze = () => tex(1024, 96, (x, w, h) => { x.fillStyle = '#e6dfd1'; x.fillRect(0, 0, w, h); x.font = '600 46px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#b9b09d'; x.fillText('LOUIS   ROUND   WILSON   LIBRARY', w / 2 + 2, h / 2 + 3); x.fillStyle = '#8f8673'; x.fillText('LOUIS   ROUND   WILSON   LIBRARY', w / 2, h / 2 + 1); });
const crest = () => tex(512, 160, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#d8d0bf'; x.beginPath(); x.moveTo(w / 2 - 34, 20); x.lineTo(w / 2 + 34, 20); x.lineTo(w / 2 + 34, 90); x.quadraticCurveTo(w / 2, 140, w / 2 - 34, 90); x.closePath(); x.fill(); x.strokeStyle = '#a89f8b'; x.lineWidth = 4; x.stroke();
  for (const s of [-1, 1]) { x.beginPath(); for (let k = 0; k < 5; k++) { x.arc(w / 2 + s * (70 + k * 28), 80 - k * 4, 16, 0, Math.PI * 2); } x.fillStyle = '#d3cab8'; x.fill(); } });
const arched = (door) => tex(128, 256, (x, w, h) => {
  x.fillStyle = '#e6dfd1'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#d1c8b5'; x.beginPath(); x.moveTo(8, h); x.lineTo(8, 64); x.arc(w / 2, 64, w / 2 - 8, Math.PI, 0); x.lineTo(w - 8, h); x.fill();
  x.fillStyle = door ? '#5a3a24' : '#2f4558'; x.beginPath(); x.moveTo(18, h); x.lineTo(18, 64); x.arc(w / 2, 64, w / 2 - 18, Math.PI, 0); x.lineTo(w - 18, h); x.fill();
  x.strokeStyle = door ? '#3e2716' : '#e9e4d8'; x.lineWidth = 4;
  for (const f of [1 / 3, 2 / 3]) { x.beginPath(); x.moveTo(18 + (w - 36) * f, 30); x.lineTo(18 + (w - 36) * f, h); x.stroke(); }
  for (let y = 90; y < h; y += 34) { x.beginPath(); x.moveTo(18, y); x.lineTo(w - 18, y); x.stroke(); }
  if (!door) { x.fillStyle = 'rgba(255,255,255,.25)'; x.beginPath(); x.moveTo(26, h); x.lineTo(60, 40); x.lineTo(76, 40); x.lineTo(42, h); x.fill(); }
});

// façade = the most forward wall facing the quad (toward South Building)
export function wilsonFacade(b, toward) {
  let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
  let tx = toward[0] - cx, tz = toward[1] - cz; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
  let best = null, bs = -1e9;
  for (let i = 0; i < b.p.length; i++) {
    const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 12) continue;
    let nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    if (nx * tx + nz * tz < 0.85) continue;
    const sc = (mx - cx) * tx + (mz - cz) * tz; if (sc > bs) { bs = sc; best = { mx, mz, nx, nz, ex: (q[0] - p[0]) / L, ez: (q[1] - p[1]) / L, L }; }
  }
  if (!best) return best;
  // centre the portico on the back of the building: project the back wall's midpoint onto the façade line
  let back = null, bb = 1e9;
  for (let i = 0; i < b.p.length; i++) {
    const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 8) continue;
    let nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    if (nx * tx + nz * tz > -0.85) continue;
    const sc = (mx - cx) * tx + (mz - cz) * tz; if (sc < bb) { bb = sc; back = { mx, mz }; }
  }
  if (back) {
    const off = (back.mx - best.mx) * best.ex + (back.mz - best.mz) * best.ez, lim = best.L / 2 - 9.6;
    const o = Math.max(-Math.max(0, lim), Math.min(Math.max(0, lim), off));
    best.mx += best.ex * o; best.mz += best.ez * o; best.off = o; best.want = off;
  }
  return best;
}

export function buildWilson(scene, b, F) {
  const H = b.h, g = new THREE.Group(), buf = new GeoBuf(), stoneC = new THREE.Color(STONE), dk = new THREE.Color(STONE_DK);
  // local frame: a along the façade, d outward from it
  const at = (a, d) => [F.mx + F.ex * a + F.nx * d, F.mz + F.ez * a + F.nz * d];
  const ang = Math.atan2(F.nx, F.nz); // plane facing outward
  const box = (a0, a1, d0, d1, y0, y1, c = stoneC, coll = false) => { const cs = [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)]; buf.block(cs, y0, y1, c); if (coll) addPoly(cs, y1, { y0 }); };
  const plane = (w, h, mat, a, d, y, rot = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); const [x, z] = at(a, d); m.position.set(x, y, z); m.rotation.y = ang + rot; g.add(m); return m; };
  const PW = Math.min(18, F.L * 0.92), PD = 5.2, DECK = 0.6, CH = H - 2.6, n = 6;
  // roof balustrade around the whole building
  for (let i = 0; i < b.p.length; i++) {
    const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), j = (i % 3) * 0.01;
    buf.wall(p[0], p[1], q[0], q[1], H + 0.15, H + 0.32 + j, 0.42, stoneC); buf.wall(p[0], p[1], q[0], q[1], H + 1.0, H + 1.16 + j, 0.46, stoneC);
    for (let s = 0.3; s < L - 0.2; s += 0.45) { const x = p[0] + (q[0] - p[0]) * s / L, z = p[1] + (q[1] - p[1]) * s / L; buf.block([[x - 0.09, z - 0.09], [x + 0.09, z - 0.09], [x + 0.09, z + 0.09], [x - 0.09, z + 0.09]], H + 0.32, H + 1.0, dk); }
  }
  // portico deck + steps (walkable), stair railings, plinth blocks either side
  box(-PW / 2 - 0.6, PW / 2 + 0.6, 0, PD, 0, DECK, stoneC, true);
  for (let k = 0; k < 4; k++) { const d0 = PD + k * 0.55; box(-PW / 2 + 1.6, PW / 2 - 1.6, d0, d0 + 0.55, 0, DECK - (k + 1) * 0.15, new THREE.Color(k % 2 ? 0xd9d2c3 : 0xe1dacb), true); }
  for (const s of [-1, 1]) box(s * (PW / 2 + 0.6) - (s > 0 ? 1.6 : -0), s * (PW / 2 + 0.6) + (s > 0 ? 0 : 1.6), PD - 0.2, PD + 2.4, 0, 1.5, stoneC, true);
  const rail = toon(0x1c1c1c);
  for (const a of [-PW / 6, PW / 6]) for (const [d0, y0, d1, y1] of [[PD, DECK + 0.9, PD + 2.2, 0.9]]) {
    const len = Math.hypot(d1 - d0, y1 - y0), r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6), rail);
    const [x0, z0] = at(a, d0), [x1, z1] = at(a, d1); r.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); r.lookAt(x1, y1, z1); r.rotateX(Math.PI / 2); g.add(r);
    for (const t of [0, 0.5, 1]) { const [x, z] = at(a, d0 + (d1 - d0) * t), pst = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), rail); pst.position.set(x, (y0 + (y1 - y0) * t) - 0.45, z); g.add(pst); }
  }
  // six fluted Corinthian columns
  const fm = new THREE.MeshStandardMaterial({ map: flutes(), roughness: 0.8 }); fm.map.wrapS = THREE.RepeatWrapping; fm.map.repeat.set(2, 1);
  const capM = toon(0xe9e3d6);
  for (let i = 0; i < n; i++) {
    const a = -PW / 2 + 1.1 + (PW - 2.2) * i / (n - 1), [x, z] = at(a, PD - 0.9);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, CH - 1.4, 24), fm); shaft.position.set(x, DECK + 0.45 + (CH - 1.4) / 2, z); shaft.castShadow = true; g.add(shaft);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.45, 20), capM); base.position.set(x, DECK + 0.22, z); g.add(base);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.46, 0.95, 16), capM); cap.position.set(x, DECK + CH - 0.5, z); g.add(cap);
    for (let k = 0; k < 8; k++) { const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 4), capM); leaf.position.set(x + Math.cos(k / 8 * 6.28) * 0.6, DECK + CH - 0.45, z + Math.sin(k / 8 * 6.28) * 0.6); leaf.scale.set(1, 1.5, 1); g.add(leaf); }
    addCircle(x, z, 0.5, H);
  }
  // entablature with the inscription, pediment with crest
  const eTop = DECK + CH + 1.4;
  box(-PW / 2 - 0.6, PW / 2 + 0.6, -0.2, PD + 0.3, DECK + CH, eTop, stoneC);
  plane(PW - 1, 0.7, new THREE.MeshBasicMaterial({ map: frieze() }), 0, PD + 0.31, DECK + CH + 0.75);
  box(-PW / 2 - 0.8, PW / 2 + 0.8, -0.2, PD + 0.5, eTop, eTop + 0.3, new THREE.Color(0xece6da));
  { const pg = new THREE.BufferGeometry(), w = PW / 2 + 0.8, hgt = 3.0, d0 = -0.2, d1 = PD + 0.45, P = [];
    const V = (a, y, d) => { const [x, z] = at(a, d); return [x, y, z]; };
    const A = V(-w, eTop + 0.3, d1), B = V(w, eTop + 0.3, d1), C = V(0, eTop + 0.3 + hgt, d1), A2 = V(-w, eTop + 0.3, d0), B2 = V(w, eTop + 0.3, d0), C2 = V(0, eTop + 0.3 + hgt, d0);
    for (const t of [[A, B, C], [B2, A2, C2], [A, C, C2], [A, C2, A2], [B, B2, C2], [B, C2, C]]) for (const v of t) P.push(...v);
    pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.computeVertexNormals();
    const pm = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.8, side: THREE.DoubleSide })); pm.castShadow = true; g.add(pm);
    plane(5.2, 1.6, new THREE.MeshBasicMaterial({ map: crest(), transparent: true }), 0, d1 + 0.02, eTop + 1.15);
    // raking cornices
    for (const s of [-1, 1]) { const [x0, z0] = at(s * w, d1 + 0.1), [x1, z1] = at(0, d1 + 0.1), len = Math.hypot(w, hgt), r = new THREE.Mesh(new THREE.BoxGeometry(len + 0.4, 0.28, PD + 0.9), toon(0xece6da));
      const [mx, mz] = at(s * w / 2, (d0 + d1) / 2 + 0.1); r.position.set(mx, eTop + 0.3 + hgt / 2 + 0.1, mz); r.rotation.order = 'YXZ'; r.rotation.y = Math.atan2(F.ex, F.ez) - Math.PI / 2; r.rotation.z = -s * Math.atan2(hgt, w); g.add(r); }
  }
  // wall behind the columns: three doors with grilles, tall arched windows above
  // smooth stone wall behind the columns, with the middle doorway left open (doors swung back) so you can walk straight in
  box(-PW / 2 + 0.2, -1.45, 0.18, 0.2, DECK, DECK + CH, stoneC); box(1.45, PW / 2 - 0.2, 0.18, 0.2, DECK, DECK + CH, stoneC);
  box(-1.45, 1.45, 0.18, 0.2, DECK + 3.4, DECK + CH, stoneC);
  const doorT = new THREE.MeshBasicMaterial({ map: arched(true) }), winT = new THREE.MeshBasicMaterial({ map: arched(false) });
  const bay = (PW - 2.2) / (n - 1);
  for (let i = 0; i < n - 1; i++) {
    const a = -PW / 2 + 1.1 + bay * (i + 0.5);
    plane(2.0, 4.6, winT, a, 0.21, DECK + 5.4 + 2.3);
    if (i === 2) { /* centre doorway is open */ }
    // the other bays are plain stone wall (the flat, unlit door panels that glowed here are gone)
  }
  // attic behind the pediment, then the drum and the ribbed dome
  const AD = Math.min(11, PW * 0.6);
  box(-PW / 2, PW / 2, -AD - 1, -0.2, H, H + 2.6, stoneC);
  for (const [a0, a1, d0, d1] of [[-PW / 2, PW / 2, -0.4, -0.2], [-PW / 2, PW / 2, -AD - 1, -AD - 0.8]]) { box(a0, a1, d0, d1, H + 2.6, H + 2.78, stoneC); box(a0, a1, d0, d1, H + 3.5, H + 3.65, stoneC); for (let a = a0 + 0.2; a < a1; a += 0.45) box(a - 0.08, a + 0.08, d0, d1, H + 2.78, H + 3.5, dk); }
  const R = Math.min(7.2, PW * 0.4), [dx, dz] = at(0, -AD / 2 - 0.6), dBase = H + 2.6;
  const stoneM = new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.85 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 4.6, 40), stoneM); drum.position.set(dx, dBase + 2.3, dz); drum.castShadow = true; g.add(drum);
  for (const y of [dBase + 0.2, dBase + 4.4]) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.3, R + 0.3, 0.35, 40), toon(0xece6da)); ring.position.set(dx, y, dz); g.add(ring); }
  for (let k = 0; k < 4; k++) { const band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.05, 40), toon(STONE_DK)); band.position.set(dx, dBase + 1 + k * 0.9, dz); g.add(band); }
  const domeM = new THREE.MeshStandardMaterial({ map: ribs(), roughness: 0.45, metalness: 0.35 }); domeM.map.wrapS = THREE.RepeatWrapping; domeM.map.repeat.set(2, 1);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R - 0.2, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeM); dome.scale.y = 0.62; dome.position.set(dx, dBase + 4.6, dz); dome.castShadow = true; g.add(dome);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.35, 20), toon(0x7f909e)); cap.position.set(dx, dBase + 4.6 + (R - 0.2) * 0.62, dz); g.add(cap);
  // two black lampposts by the steps
  for (const s of [-1, 1]) {
    const [x, z] = at(s * (PW / 2 - 2.4), PD + 4.2), lp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.6, 8), rail); pole.position.y = 1.8; lp.add(pole);
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 0.3), new THREE.MeshBasicMaterial({ color: 0xffeeb8 })); lan.position.y = 3.8; lp.add(lan);
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.25, 4), rail); top.position.y = 4.15; top.rotation.y = Math.PI / 4; lp.add(top);
    lp.position.set(x, 0, z); g.add(lp); addCircle(x, z, 0.15, 4);
  }
  const m = buf.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
  g.add(m); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
}
