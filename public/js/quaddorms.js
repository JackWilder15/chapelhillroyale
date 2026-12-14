// Alderman, Kenan and McIver (the user's photo: all three look alike) — Georgian red brick with a grey slate hip roof,
// white arched dormers, tall brick chimneys, and a two-storey white colonnade on the side facing their shared quad,
// topped by a white balustraded balcony. Swain Hall (the user's photo from Cameron Avenue) — buff brick under a red
// clay-tile hip roof, a centre bay with a stepped stone-coped gable, and a three-arched stone loggia with the name over it.
import { THREE, toon } from './core.js';
import { addPoly, attachToRoof } from './world.js';

// an oriented frame from the footprint's longest edge: u along it, v across; extents of the footprint in that frame
function frame(b, near) {
  let L = 0, dx = 1, dz = 0, bestD = 1e9;
  for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 0.5) continue;
    if (near) { /* align with the edge that holds the given point (the front door) */ const ex = (B[0] - A[0]) / l, ez = (B[1] - A[1]) / l, t = Math.max(0, Math.min(l, (near[0] - A[0]) * ex + (near[1] - A[1]) * ez)), d = Math.hypot(near[0] - A[0] - ex * t, near[1] - A[1] - ez * t);
      if (d < bestD) { bestD = d; dx = ex; dz = ez; } }
    else if (l > L) { L = l; dx = (B[0] - A[0]) / l; dz = (B[1] - A[1]) / l; } }
  const ox = b.p[0][0], oz = b.p[0][1]; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const [x, z] of b.p) { const u = (x - ox) * dx + (z - oz) * dz, v = -(x - ox) * dz + (z - oz) * dx; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  // local x = u, local z = v: the group's rotation maps (1,0,0) -> (dx,dz) and (0,0,1) -> (-dz,dx)
  const g = new THREE.Group(); g.position.set(ox, 0, oz); g.rotation.y = -Math.atan2(dz, dx);
  const toW = (u, v) => [ox + u * dx - v * dz, oz + u * dz + v * dx];
  const toL = (x, z) => [(x - ox) * dx + (z - oz) * dz, -(x - ox) * dz + (z - oz) * dx];
  return { g, toW, toL, u0, u1, v0, v1 };
}
const mkBox = g => (u0, u1, y0, y1, v0, v1, c, opts) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0)), toon(c, opts)); m.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
function hipRoof(F, H, rise, over, col) {
  const a0 = F.u0 - over, a1 = F.u1 + over, b0 = F.v0 - over, b1 = F.v1 + over, d = (b1 - b0) / 2;
  const P = [[a0, H, b0], [a1, H, b0], [a1, H, b1], [a0, H, b1], [a0 + d, H + rise, (b0 + b1) / 2], [a1 - d, H + rise, (b0 + b1) / 2]];
  const T = [[0, 1, 5], [0, 5, 4], [1, 2, 5], [2, 3, 4], [2, 4, 5], [3, 0, 4]], pos = []; for (const t of T) for (const k of t) pos.push(...P[k]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toon(col, { side: THREE.DoubleSide })); m.castShadow = true; F.g.add(m);
  return { a0, a1, b0, b1, d, roofY: v => H + rise * Math.min(1, Math.min(v - b0, b1 - v) / d) };
}

export function buildQuadDorm(scene, b, focus) {
  const F = frame(b), box = mkBox(F.g); scene.add(F.g); const H = b.h, WHITE = 0xf5f3ee, SLATE = 0x5d6066, BRICK = 0x9b4a37;
  const [fu, fv] = F.toL(...focus), front = fv < (F.v0 + F.v1) / 2 ? -1 : 1, FV = front < 0 ? F.v0 : F.v1, out = front; // front face line and outward sign (in v)
  const len = F.u1 - F.u0, um = (F.u0 + F.u1) / 2, rise = Math.min(4.5, (F.v1 - F.v0) * 0.38);
  const R0 = F.g.children.length, R = hipRoof(F, H + 0.3, rise, 0.4, SLATE);
  box(F.u0 - 0.45, F.u1 + 0.45, H, H + 0.35, F.v0 - 0.45, F.v1 + 0.45, WHITE); // white cornice
  // white arched dormers on the quad side of the roof
  const nd = Math.max(3, Math.min(7, Math.round(len / 9)));
  for (let i = 0; i < nd; i++) { const u = um + (i - (nd - 1) / 2) * Math.min(5.5, (len - 2 * R.d) / Math.max(1, nd - 1)), v = FV - out * 0.0 + -out * 1.6, y = R.roofY(v) - 0.2;
    box(u - 0.8, u + 0.8, y - 0.6, y + 1.3, v - 0.9, v + 0.9, WHITE);
    const s = new THREE.Shape(); s.moveTo(-0.45, 0); s.lineTo(0.45, 0); s.lineTo(0.45, 0.6); s.absarc(0, 0.6, 0.45, 0, Math.PI, false); s.lineTo(-0.45, 0);
    const w = new THREE.Mesh(new THREE.ShapeGeometry(s), toon(0x28323b)); w.position.set(u, y - 0.35, v + out * 0.91); if (out > 0) w.rotation.y = 0; else w.rotation.y = Math.PI; F.g.add(w);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.8, 16, 1, false, 0, Math.PI), toon(SLATE)); cap.rotation.z = Math.PI / 2; cap.rotation.y = Math.PI / 2; cap.position.set(u, y + 1.3, v); F.g.add(cap); }
  // tall chimneys near each end of the ridge
  for (const u of [R.a0 + R.d + 1.5, R.a1 - R.d - 1.5]) { const top = H + 0.3 + rise + 2.6; box(u - 0.8, u + 0.8, H, top, (F.v0 + F.v1) / 2 - 1.1, (F.v0 + F.v1) / 2 + 1.1, BRICK); box(u - 0.95, u + 0.95, top, top + 0.25, (F.v0 + F.v1) / 2 - 1.25, (F.v0 + F.v1) / 2 + 1.25, WHITE); }
  attachToRoof(b, F.g.children.slice(R0));
  // two-storey white colonnade with a balustraded balcony on top, centred on the quad side
  const PW = Math.min(20, len * 0.42), D = 3.2, CT = 7.4, v0 = FV, v1 = FV + out * D, nc = Math.max(4, Math.round(PW / 2.6) + 1);
  for (let i = 0; i < nc; i++) { const u = um - PW / 2 + i * PW / (nc - 1), v = FV + out * (D - 0.5);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, CT - 0.2, 16), toon(WHITE)); c.position.set(u, (CT - 0.2) / 2, v); c.castShadow = true; F.g.add(c);
    box(u - 0.4, u + 0.4, 0, 0.25, v - 0.4, v + 0.4, WHITE); box(u - 0.4, u + 0.4, CT - 0.3, CT - 0.05, v - 0.4, v + 0.4, WHITE);
    const [wx, wz] = F.toW(u, v); addPoly([[wx - 0.28, wz - 0.28], [wx + 0.28, wz - 0.28], [wx + 0.28, wz + 0.28], [wx - 0.28, wz + 0.28]], CT, {}); }
  box(um - PW / 2 - 0.5, um + PW / 2 + 0.5, CT, CT + 0.45, Math.min(v0, v1 + out * 0.2), Math.max(v0, v1 + out * 0.2), WHITE);
  addPoly([F.toW(um - PW / 2 - 0.5, v0), F.toW(um + PW / 2 + 0.5, v0), F.toW(um + PW / 2 + 0.5, v1 + out * 0.2), F.toW(um - PW / 2 - 0.5, v1 + out * 0.2)], CT + 0.45, { y0: CT - 0.1 });
  box(um - PW / 2 - 0.5, um + PW / 2 + 0.5, 0, 0.2, Math.min(v0, v1), Math.max(v0, v1), 0xb9b4aa);
  { const y0 = CT + 0.45, y1 = y0 + 1.0, vr = v1 + out * 0.05;
    box(um - PW / 2 - 0.5, um + PW / 2 + 0.5, y1, y1 + 0.12, vr - 0.15, vr + 0.15, WHITE);
    for (let u = um - PW / 2 - 0.3; u <= um + PW / 2 + 0.3; u += 0.32) box(u - 0.04, u + 0.04, y0, y1, vr - 0.04, vr + 0.04, WHITE);
    for (const u of [um - PW / 2 - 0.4, um + PW / 2 + 0.4]) { box(u - 0.08, u + 0.08, y1, y1 + 0.12, Math.min(v0, vr), Math.max(v0, vr), WHITE); for (let k = 0.3; k < D; k += 0.32) box(u - 0.04, u + 0.04, y0, y1, v0 + out * k - 0.04, v0 + out * k + 0.04, WHITE); } }
}

export function buildSwain(scene, b) {
  const F = frame(b, (b.e || [])[0]), box = mkBox(F.g); scene.add(F.g); const H = b.h, TILE = 0x9a4a35, STONE = 0xd9d0bd, BUFF = 0xd8c29e;
  const door = (b.e || [])[0] || [0, 0], [du, dv] = F.toL(...door), out = dv < (F.v0 + F.v1) / 2 ? -1 : 1, FV = out < 0 ? F.v0 : F.v1;
  const rise = Math.min(5, (F.v1 - F.v0) * 0.36);
  { const R0 = F.g.children.length; hipRoof(F, H + 0.25, rise, 0.6, TILE); box(F.u0 - 0.5, F.u1 + 0.5, H, H + 0.3, F.v0 - 0.5, F.v1 + 0.5, STONE); attachToRoof(b, F.g.children.slice(R0)); }
  // centre bay: buff brick projecting a little, rising into a stepped gable with stone coping and a finial
  const BW = 10, u = du, gy = H + 0.25;
  box(u - BW / 2, u + BW / 2, 0, H, FV, FV + out * 0.6, BUFF);
  { const s = new THREE.Shape(), w = BW / 2; s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, 1.2); s.lineTo(w - 1.2, 1.2); s.lineTo(w - 1.2, 2.6); s.lineTo(1.6, 2.6); s.lineTo(1.6, 4.4); s.lineTo(0.7, 4.4); s.lineTo(0.7, 5.6); s.lineTo(-0.7, 5.6); s.lineTo(-0.7, 4.4); s.lineTo(-1.6, 4.4); s.lineTo(-1.6, 2.6); s.lineTo(-w + 1.2, 2.6); s.lineTo(-w + 1.2, 1.2); s.lineTo(-w, 1.2); s.lineTo(-w, 0);
    const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 3.5, bevelEnabled: false }), toon(BUFF)); gm.position.set(u, gy, out < 0 ? FV - 0.6 : FV - 2.9); gm.castShadow = true; F.g.add(gm);
    for (const [a, b2, y] of [[-BW / 2, -BW / 2 + 1.2, 1.2], [BW / 2 - 1.2, BW / 2, 1.2], [-BW / 2 + 1.2, -1.6, 2.6], [1.6, BW / 2 - 1.2, 2.6], [-1.6, -0.7, 4.4], [0.7, 1.6, 4.4], [-0.7, 0.7, 5.6]]) box(u + a - 0.1, u + b2 + 0.1, gy + y, gy + y + 0.2, FV + out * 0.75, FV - out * 2.95, STONE);
    box(u - 0.35, u + 0.35, gy + 3.0, gy + 4.0, FV + out * 0.62, FV + out * 0.66, 0x2a333b); }
  // three-arched stone loggia across the bay, the name band and a low parapet over it, steps in front, ramp rails
  { const LW = 8.4, LD = 2.8, LH = 4.2, v0 = FV + out * 0.6, v1 = v0 + out * LD;
    const s = new THREE.Shape(); s.moveTo(-LW / 2, 0); s.lineTo(LW / 2, 0); s.lineTo(LW / 2, LH); s.lineTo(-LW / 2, LH); s.lineTo(-LW / 2, 0);
    for (const ax of [-2.6, 0, 2.6]) { const h = new THREE.Path(); h.moveTo(ax - 1.0, 0.01); h.lineTo(ax + 1.0, 0.01); h.lineTo(ax + 1.0, 2.6); h.absarc(ax, 2.6, 1.0, 0, Math.PI, false); h.lineTo(ax - 1.0, 0.01); s.holes.push(h); }
    const lm = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false }), toon(STONE)); lm.position.set(u, 0.6, out < 0 ? v1 : v1 - 0.5); lm.castShadow = true; F.g.add(lm);
    for (const sd of [-1, 1]) box(u + sd * LW / 2 - 0.25, u + sd * LW / 2 + 0.25, 0.6, 0.6 + LH, Math.min(v0, v1), Math.max(v0, v1), STONE);
    box(u - LW / 2 - 0.2, u + LW / 2 + 0.2, 0.6 + LH, 0.6 + LH + 0.35, Math.min(v0, v1) - 0.1, Math.max(v0, v1) + 0.1, STONE);
    box(u - LW / 2, u + LW / 2, 0.6 + LH + 0.35, 0.6 + LH + 1.25, v1 - out * 0.3, v1, STONE);
    const nm = document.createElement('canvas'); nm.width = 512; nm.height = 64; const x = nm.getContext('2d'); x.fillStyle = '#d9d0bd'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#7a705f'; x.font = '600 36px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('S W A I N   H A L L', 256, 34);
    const t = new THREE.CanvasTexture(nm); t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.45), new THREE.MeshBasicMaterial({ map: t })); p.position.set(u, 0.6 + LH + 0.8, v1 + out * 0.02); p.rotation.y = out < 0 ? Math.PI : 0; F.g.add(p);
    box(u - LW / 2, u + LW / 2, 0, 0.6, Math.min(FV, v1), Math.max(FV, v1), 0xb8b0a0); addPoly([F.toW(u - LW / 2, FV), F.toW(u + LW / 2, FV), F.toW(u + LW / 2, v1), F.toW(u - LW / 2, v1)], 0.6, {});
    for (let k = 0; k < 3; k++) { const vs = v1 + out * (k + 1) * 0.45; box(u - LW / 2 - 0.5, u + LW / 2 + 0.5, 0, 0.4 - k * 0.2, Math.min(vs - out * 0.45, vs), Math.max(vs - out * 0.45, vs), 0xc9c1b0);
      addPoly([F.toW(u - LW / 2 - 0.5, vs - out * 0.45), F.toW(u + LW / 2 + 0.5, vs - out * 0.45), F.toW(u + LW / 2 + 0.5, vs), F.toW(u - LW / 2 - 0.5, vs)], 0.4 - k * 0.2, {}); }
    for (const sd of [-1, 0, 1]) { box(u + sd * 2.6 - 0.03, u + sd * 2.6 + 0.03, 0.4, 1.4, v1 + out * 0.1, v1 + out * 1.3, 0x1c1d20); }
    const r0 = u + LW / 2 + 1; for (const vv of [v1 + out * 0.2, v1 + out * 1.6]) box(r0, r0 + 9, 0.95, 1.0, vv - 0.03, vv + 0.03, 0x1c1d20);
    for (let k = 0; k <= 9; k += 1.5) for (const vv of [v1 + out * 0.2, v1 + out * 1.6]) box(r0 + k - 0.03, r0 + k + 0.03, 0, 1.0, vv - 0.03, vv + 0.03, 0x1c1d20); }
}
