// South Building, from the user's photo: red-and-tan brick, a copper hip roof with two brick chimneys, a white cupola with
// louvres and a copper dome, and a tall Ionic portico on the Polk Place side (four columns, white entablature, a brick
// pediment with white cornices), a white door surround with a fanlight, a wide flight of stone steps, brick terrace walls.
import { THREE, toon } from './core.js';
import { W, addCircle, pointInPoly } from './world.js';

const COPPER = 0xb98670, WHITE = 0xf3f0e8, STONE = 0xcfc8bb, BRICK = 0xa8614a, TAN = 0xc79a72;

export function buildSouthBuilding(scene, b) {
  // portico wall = the short edge that projects toward the quad and holds the main door
  let best = null;
  for (let i = 0; i < b.p.length; i++) {
    const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 10 || L > 18) continue;
    let nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L; const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    // the portico side faces Polk Place, i.e. toward Wilson Library
    const F = W.wilsonF, tx = F ? F.mx - mx : 0, tz = F ? F.mz - mz : -1, tl = Math.hypot(tx, tz) || 1, dd = -(nx * tx + nz * tz) / tl;
    if (!best || dd < best.dd) best = { A, B, L, mx, mz, nx, nz, dd };
  }
  if (!best) return;
  const { mx, mz, nx, nz, L } = best, ux = -nz, uz = nx, H = b.h; W.southF = { mx, mz, nx, nz };
  const g = new THREE.Group(); g.position.set(mx, 0, mz); g.rotation.y = Math.atan2(nx, nz); // local +z = out of the portico, local x along the front
  const box = (w, h, d, x, y, z, c, coll) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // footprint extents in the portico frame, for the roof
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [px, pz] of b.p) { const dx = px - mx, dz = pz - mz, u = dx * ux + dz * uz, v = dx * nx + dz * nz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  // local x axis of the group points along (cos, -sin) of its yaw; make u match it
  const sx = Math.cos(g.rotation.y) * ux - Math.sin(g.rotation.y) * uz >= 0 ? 1 : -1;
  const U = u => u * sx;
  // ---- copper hip roof over the main block (a little overhang), ridge along the long side ----
  { const a0 = Math.min(U(u0), U(u1)) - 0.4, a1 = Math.max(U(u0), U(u1)) + 0.4, b0 = v0 - 0.4, b1 = Math.min(v1, -1.2) + 0.4, rh = 4.2, inset = (b1 - b0) / 2;
    const vm = (b0 + b1) / 2, P = [[a0, H, b0], [a1, H, b0], [a1, H, b1], [a0, H, b1], [a0 + inset, H + rh, vm], [a1 - inset, H + rh, vm]];
    const T = [[0, 1, 5], [0, 5, 4], [1, 2, 5], [2, 3, 4], [2, 4, 5], [3, 0, 4]], pos = [];
    for (const t of T) for (const k of t) pos.push(...P[k]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const roof = new THREE.Mesh(geo, toon(COPPER, { side: THREE.DoubleSide })); roof.castShadow = true; g.add(roof);
    box(a1 - a0, 0.35, b1 - b0, (a0 + a1) / 2, H - 0.1, vm, WHITE); // white cornice under the eaves
    // two brick chimneys poking through the roof
    for (const s of [-1, 1]) box(1.1, 3.6, 1.4, (a0 + a1) / 2 + s * (a1 - a0) * 0.27, H + rh - 0.6, vm + (b1 - b0) * 0.12, BRICK);
    // cupola at the ridge centre: square white base, louvred sides, a copper dome and a finial with a weathervane
    const cx = (a0 + a1) / 2, cy = H + rh;
    box(2.6, 1.4, 2.6, cx, cy + 0.4, vm, WHITE); box(2.9, 0.2, 2.9, cx, cy + 1.15, vm, WHITE);
    box(2.2, 2.0, 2.2, cx, cy + 2.25, vm, WHITE);
    const lv = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f3f0e8'; x.fillRect(0, 0, 64, 128); x.fillStyle = '#9aa0a5'; for (let y = 16; y < 116; y += 9) x.fillRect(12, y, 40, 4); return c; })());
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.6), new THREE.MeshBasicMaterial({ map: lv })); m.position.set(cx + Math.sin(a) * 1.11, cy + 2.25, vm + Math.cos(a) * 1.11); m.rotation.y = a; g.add(m); }
    box(2.6, 0.25, 2.6, cx, cy + 3.35, vm, WHITE);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(COPPER)); dome.scale.y = 0.85; dome.position.set(cx, cy + 3.45, vm); g.add(dome);
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.4, 8), toon(0x6d6a66)); fin.position.set(cx, cy + 4.9, vm); g.add(fin);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), toon(COPPER)); ball.position.set(cx, cy + 4.5, vm); g.add(ball);
    box(0.7, 0.04, 0.12, cx, cy + 5.5, vm, 0x2a2a2a); }
  // ---- the portico: tan brick back wall, four Ionic columns, entablature, brick pediment with white cornices ----
  const PW = Math.min(L, 14), D = 3.6, CH = H - 1.7;
  // tan brick back wall of the portico, with the door opening left clear (3 m wide, 3.6 m tall)
  for (const sd of [-1, 1]) box((PW - 0.6) / 2 - 1.5, H - 0.2, 0.15, sd * ((PW - 0.6) / 4 + 0.75), (H - 0.2) / 2, 0.08, TAN);
  box(3.0, H - 0.2 - 3.6, 0.15, 0, 3.6 + (H - 3.8) / 2, 0.08, TAN);
  for (let k = 0; k < 4; k++) { const x = -PW / 2 + 1.2 + k * (PW - 2.4) / 3;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, CH, 18), toon(WHITE)); col.position.set(x, 0.3 + CH / 2, D - 0.4); col.castShadow = true; g.add(col);
    box(1.1, 0.3, 1.1, x, 0.45, D - 0.4, WHITE); // base
    box(1.25, 0.3, 0.9, x, 0.45 + CH, D - 0.4, WHITE); // capital
    for (const s of [-1, 1]) { const vol = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.07, 6, 12), toon(WHITE)); vol.position.set(x + s * 0.5, 0.35 + CH, D - 0.4 + 0.46); g.add(vol); } // volutes
    const wp = new THREE.Vector3(x, 0, D - 0.4).applyMatrix4(new THREE.Matrix4().compose(g.position, new THREE.Quaternion().setFromEuler(g.rotation), new THREE.Vector3(1, 1, 1)));
    addCircle(wp.x, wp.z, 0.5, CH + 1); }
  box(PW + 0.4, 1.1, D + 0.4, 0, CH + 1.15, D / 2, WHITE); // entablature
  { const s = new THREE.Shape(); s.moveTo(-PW / 2 - 0.2, 0); s.lineTo(PW / 2 + 0.2, 0); s.lineTo(0, 3.0); s.lineTo(-PW / 2 - 0.2, 0);
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: D + 0.2, bevelEnabled: false }), toon(TAN)); ped.position.set(0, CH + 1.7, -0.1); ped.castShadow = true; g.add(ped);
    for (const sd of [-1, 1]) { const len = Math.hypot(PW / 2 + 0.6, 3.0), r = box(len, 0.3, 0.5, sd * (PW / 4 + 0.15), CH + 1.7 + 1.5, D + 0.25, WHITE); r.rotation.z = -sd * Math.atan2(3.0, PW / 2 + 0.6); }
    box(PW + 1.2, 0.3, 0.5, 0, CH + 1.8, D + 0.25, WHITE); }
  // portico ceiling and deck
  box(PW - 0.2, 0.25, D, 0, CH + 0.55, D / 2, WHITE);
  box(PW + 0.2, 0.3, D + 0.2, 0, 0.15, D / 2, STONE);
  // wide flight of stone steps down to the walk, brick terrace walls either side
  for (let k = 0; k < 2; k++) box(PW * 0.62 + k * 0.5, 0.15, 0.42, 0, 0.075 + (1 - k) * 0.15, D + 0.3 + k * 0.42, STONE);
  for (const s of [-1, 1]) { box(PW * 0.5, 0.9, 0.5, s * (PW * 0.62 / 2 + 3.2 + PW * 0.25), 0.45, D + 2.3, BRICK); box(PW * 0.5, 0.12, 0.6, s * (PW * 0.62 / 2 + 3.2 + PW * 0.25), 0.96, D + 2.3, STONE); }
  // (the door itself is the campus carved entry with the engraved SOUTH BUILDING band; the doorway stays open)
  scene.add(g);
}
