// The Ridge Road sports fields (user's aerial):
//  - Boshamer Stadium: a real baseball park — mown outfield, skinned infield arc, grass diamond, mound, home-plate circle, bases,
//    chalk foul lines and batter's boxes, a warning track inside a padded green outfield wall with yellow foul poles, dugouts,
//    seating that wraps behind home plate and down both lines under a white press-box roof, light towers and a scoreboard
//  - Karen Shelton Stadium: a field-hockey pitch, green turf in a navy-blue border with white lines and shooting circles,
//    goals, a bank of seats along the north side
//  - the two football practice fields by the indoor facility: turf with yard lines, numbers and hash marks
import { THREE, toon } from './core.js';
import { addPoly, addSeg, addStair, W } from './world.js';

const canvasPlane = (w, h, s, draw) => { const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s); const x = c.getContext('2d'); draw(x, c); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const light = (g, x, z, h = 24) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, h, 8), toon(0xa9adb1)); p.position.set(x, h / 2, z); g.add(p);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(3, 1.8, 0.4), toon(0x55595e)); hd.position.set(x, h + 0.7, z); g.add(hd); addPoly([[x - 0.4, z - 0.4], [x + 0.4, z - 0.4], [x + 0.4, z + 0.4], [x - 0.4, z + 0.4]], h, {}); };

// rows of seats stepping up away from a front line (polyline), with risers, aisles and walkable slopes
function standAlong(g, pts, away, { rows = 10, rise = 0.45, depth = 0.85, y0 = 0.6, seat = [0x2f4f86, 0x284578] } = {}) {
  const conc = toon(0xc9c6be), sm = seat.map(c => toon(c));
  for (let i = 0; i + 1 < pts.length; i++) { const A = pts[i], B = pts[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
    let nx = dz, nz = -dx; if ((nx * (A[0] + B[0] - 2 * away[0]) + nz * (A[1] + B[1] - 2 * away[1])) < 0) { nx = -nx; nz = -nz; }
    const ry = -Math.atan2(dz, dx), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    const box = (o0, o1, ya, yb, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, yb - ya, o1 - o0), m); me.position.set(mx + nx * (o0 + o1) / 2, (ya + yb) / 2, mz + nz * (o0 + o1) / 2); me.rotation.y = ry; me.castShadow = me.receiveShadow = true; g.add(me); };
    box(0, 1.2, 0, y0, conc);
    for (let k = 0; k < rows; k++) { const y = y0 + (k + 1) * rise, o0 = 1.2 + k * depth; box(o0, o0 + depth, 0, y - 0.22, conc); box(o0 + 0.1, o0 + 0.55, y - 0.22, y + 0.08, sm[k % 2]); box(o0 + 0.5, o0 + 0.62, y + 0.08, y + 0.5, sm[k % 2]); }
    const top = y0 + rows * rise, ob = 1.2 + rows * depth; box(ob, ob + 0.3, 0, top + 1.1, conc);
    addSeg(A[0] + nx * (ob + 0.15), A[1] + nz * (ob + 0.15), B[0] + nx * (ob + 0.15), B[1] + nz * (ob + 0.15), 0, top + 1.1, 0.3);
    const ox = A[0] + nx * 1.2, oz = A[1] + nz * 1.2; addStair({ ox, oz, ux: nx, uz: nz, vx: dx, vz: dz, len: rows * depth, wid: L, y0: y0 + rise, y1: top });
    addPoly([[A[0], A[1]], [B[0], B[1]], [B[0] + nx * 1.2, B[1] + nz * 1.2], [A[0] + nx * 1.2, A[1] + nz * 1.2]], y0, {}); }
}

export function buildBoshamer(scene, pitch) {
  const g = new THREE.Group(); scene.add(g);
  const H = [718, 646]; // home plate
  let fx = 0, fz = 0, n = 0; for (const q of pitch) { const d = Math.hypot(q[0] - H[0], q[1] - H[1]); if (d > 80) { fx += q[0]; fz += q[1]; n++; } }
  let ux = fx / n - H[0], uz = fz / n - H[1]; const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul; const vx = -uz, vz = ux; // u: home -> centre field
  const toW = (u, v) => [H[0] + u * ux + v * vx, H[1] + u * uz + v * vz], toL = (x, z) => [(x - H[0]) * ux + (z - H[1]) * uz, (x - H[0]) * vx + (z - H[1]) * vz];
  // the playing surface: one canvas in the home-plate frame, clipped to the field outline
  const S = 8, U0 = -20, U1 = 140, V0 = -100, V1 = 100, Lp = pitch.map(q => toL(q[0], q[1]));
  const tex = canvasPlane(U1 - U0, V1 - V0, S, (x, c) => { const P = (u, v) => [(u - U0) * S, (v - V0) * S];
    x.save(); x.beginPath(); Lp.forEach(([u, v], i) => { const [a, b] = P(u, v); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.clip();
    x.fillStyle = '#4f9a3c'; x.fillRect(0, 0, c.width, c.height);
    for (let k = -12; k < 12; k++) { if (k % 2) continue; x.save(); x.translate(...P(0, 0)); x.rotate(Math.PI / 4); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(k * 6 * S, -200 * S, 6 * S, 400 * S); x.restore(); } // crosshatch mowing
    x.save(); x.translate(...P(0, 0)); x.rotate(-Math.PI / 4); for (let k = -12; k < 12; k += 2) { x.fillStyle = 'rgba(0,40,0,.06)'; x.fillRect(k * 6 * S, -200 * S, 6 * S, 400 * S); } x.restore();
    // warning track inside the wall
    x.strokeStyle = '#b98b5c'; x.lineWidth = 5 * S; x.beginPath(); Lp.forEach(([u, v], i) => { const [a, b] = P(u, v); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); x.stroke();
    // skinned infield: arc about the mound, inside the foul lines; grass diamond inside the base paths
    const dirt = '#c48a5a', [mx, my] = P(18.4, 0); x.fillStyle = dirt; x.beginPath(); x.moveTo(...P(0, 0)); const a0 = -Math.PI / 4, a1 = Math.PI / 4;
    for (let t = 0; t <= 24; t++) { const a = a0 + (a1 - a0) * t / 24; const r = 29 * S; x.lineTo(mx + Math.cos(a) * r * 1.02, my + Math.sin(a) * r * 1.02); } x.closePath(); x.fill();
    x.fillStyle = '#56a443'; x.beginPath(); const b2 = 27.43 / Math.SQRT2, inset = 1.4; x.moveTo(...P(inset * 1.5, 0)); x.lineTo(...P(b2, -b2 + inset)); x.lineTo(...P(2 * b2 - inset * 1.5, 0)); x.lineTo(...P(b2, b2 - inset)); x.closePath(); x.fill();
    x.fillStyle = dirt; x.beginPath(); x.arc(mx, my, 2.75 * S, 0, 7); x.fill(); x.beginPath(); x.arc(...P(0, 0), 4 * S, 0, 7); x.fill();
    for (const [u, v] of [[b2, -b2], [2 * b2, 0], [b2, b2]]) { x.beginPath(); x.arc(...P(u, v), 2.6 * S, 0, 7); x.fill(); } // cut-outs at the bases
    // chalk: foul lines to the wall, batter's boxes, bases, rubber
    x.strokeStyle = '#f7f7f2'; x.lineWidth = 0.12 * S * 2; for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(...P(0, 0)); x.lineTo(...P(130 / Math.SQRT2 * 1.3, sd * 130 / Math.SQRT2 * 1.3)); x.stroke(); }
    for (const sd of [-1, 1]) { x.strokeRect(...P(-0.9, sd * 0.45 + (sd < 0 ? -1.22 : 0)), 1.83 * S, 1.22 * S); }
    x.fillStyle = '#ffffff'; for (const [u, v] of [[b2, -b2], [2 * b2, 0], [b2, b2]]) { x.save(); x.translate(...P(u, v)); x.rotate(Math.PI / 4); x.fillRect(-0.19 * S, -0.19 * S, 0.38 * S, 0.38 * S); x.restore(); }
    x.save(); x.translate(...P(0, 0)); x.fillRect(-0.2 * S, -0.2 * S, 0.4 * S, 0.4 * S); x.restore(); x.fillRect(mx - 0.3 * S, my - 0.08 * S, 0.6 * S, 0.16 * S);
    x.restore(); });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(U1 - U0, V1 - V0), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.95 }));
  pl.rotation.x = -Math.PI / 2; const pg = new THREE.Group(); pg.position.set(...[H[0], 0, H[1]]); pg.rotation.y = -Math.atan2(uz, ux); pl.position.set((U0 + U1) / 2, 0.05, (V0 + V1) / 2); pg.add(pl); g.add(pg); pl.receiveShadow = true;
  { const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.25, 20), toon(0xc48a5a)); const [x, z] = toW(18.4, 0); mound.position.set(x, 0.12, z); g.add(mound); }
  // outfield wall: padded green, yellow top line, foul poles; skip the backstop part near home (the stands are there)
  const wall = toon(0x23452e), yel = toon(0xf2cf2f);
  for (let i = 0; i < pitch.length; i++) { const A = pitch[i], B = pitch[(i + 1) % pitch.length]; if (Math.hypot(A[0] - H[0], A[1] - H[1]) < 40 || Math.hypot(B[0] - H[0], B[1] - H[1]) < 40) continue;
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ry = -Math.atan2(B[1] - A[1], B[0] - A[0]); const m = new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 3.0, 0.5), wall); m.position.set((A[0] + B[0]) / 2, 1.5, (A[1] + B[1]) / 2); m.rotation.y = ry; m.castShadow = true; g.add(m);
    const y = new THREE.Mesh(new THREE.BoxGeometry(L + 0.3, 0.12, 0.52), yel); y.position.set(m.position.x, 3.0, m.position.z); y.rotation.y = ry; g.add(y); addSeg(A[0], A[1], B[0], B[1], 0, 3.0, 0.5); }
  for (const sd of [-1, 1]) { let best = null; for (const q of pitch) { const [u, v] = toL(q[0], q[1]); const a = Math.atan2(v, u); if (Math.abs(a - sd * Math.PI / 4) < 0.25 && u > 40 && (!best || u > best[0])) best = [u, v, q]; }
    if (best) { const q = best[2], p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 16, 8), yel); p.position.set(q[0], 8, q[1]); g.add(p); } }
  // dugouts along each line: a sunken-looking dark bench room with a roof slab
  for (const sd of [-1, 1]) { const [x, z] = toW(16, sd * 21), m = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 3), toon(0x3a3f45)); m.position.set(x, 0.6, z); /* sunk: only the top shows */ m.rotation.y = -Math.atan2(uz, ux) + sd * Math.PI / 4; g.add(m);
    const r = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.25, 3.6), toon(0x2f4f86)); r.position.set(x, 1.3, z); r.rotation.y = m.rotation.y; g.add(r); }
  // seating: wraps behind home and down both lines; a white press-box roof over the middle
  standAlong(g, [[655, 676], [674, 657], [692, 643], [708, 635], [718, 633], [728, 636], [737, 646], [744, 660]], H, { rows: 12 });
  standAlong(g, [[747, 666], [754, 688], [760, 708]], H, { rows: 8 });
  { const roof = new THREE.Mesh(new THREE.BoxGeometry(46, 0.5, 12), toon(0xf1f2f0)); roof.position.set(712, 12.5, 624); roof.rotation.y = -Math.atan2(uz, ux) + Math.PI / 2; roof.castShadow = true; g.add(roof);
    for (const k of [-20, -7, 7, 20]) { const [x, z] = [712 + Math.cos(roof.rotation.y) * k, 624 - Math.sin(roof.rotation.y) * k]; const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 12.5, 0.4), toon(0xdcdcd8)); p.position.set(x, 6.25, z - 3); g.add(p); } }
  // scoreboard beyond centre field, lights
  { const [x, z] = toW(128, -18), c = canvasPlane(16, 6, 32, (cx, cv) => { cx.fillStyle = '#13294b'; cx.fillRect(0, 0, cv.width, cv.height); cx.fillStyle = '#7bafd4'; cx.fillRect(12, 12, cv.width - 24, cv.height - 70); cx.fillStyle = '#fff'; cx.font = '900 70px Georgia, serif'; cx.textAlign = 'center'; cx.fillText('CAROLINA', cv.width / 2, 90); cx.font = '700 34px Arial'; cx.fillText('1  2  3  4  5  6  7  8  9   R  H  E', cv.width / 2, 150); });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: c, side: THREE.DoubleSide })); b.position.set(x, 9, z); b.rotation.y = Math.atan2(-ux, -uz); g.add(b);
    for (const s of [-6, 6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5), toon(0x55595e)); p.position.set(x + vx * s, 3, z + vz * s); g.add(p); } }
  for (const [u, v] of [[-8, -30], [-8, 30], [60, -62], [60, 62], [115, -40], [115, 40]]) { const [x, z] = toW(u, v); light(g, x, z, 26); }
  (W.clearZones ||= []).push({ x: toW(60, 0)[0], z: toW(60, 0)[1], r: 85 });
}

export function buildKarenShelton(scene, polys) {
  // frame from the larger pitch outline
  const P = polys.sort((a, b) => b.length - a.length)[0]; let cx = 0, cz = 0; for (const q of P) { cx += q[0]; cz += q[1]; } cx /= P.length; cz /= P.length;
  let L = 0, ux = 1, uz = 0; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l > L) { L = l; ux = (B[0] - A[0]) / l; uz = (B[1] - A[1]) / l; } }
  const vx = -uz, vz = ux, FL = 91.4, FWd = 55, B = 4;
  const tex = canvasPlane(FL + 2 * B, FWd + 2 * B, 8, (x, c) => { const s = 8; x.fillStyle = '#1f3a7a'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#3f8f3c'; x.fillRect(B * s, B * s, FL * s, FWd * s);
    x.strokeStyle = '#ffffff'; x.lineWidth = 0.15 * s * 2; x.strokeRect(B * s, B * s, FL * s, FWd * s);
    for (const u of [FL / 2, 22.9, FL - 22.9]) { x.beginPath(); x.moveTo((B + u) * s, B * s); x.lineTo((B + u) * s, (B + FWd) * s); x.stroke(); }
    for (const e of [0, 1]) { const gx = (B + (e ? FL : 0)) * s, sd = e ? -1 : 1; x.beginPath(); x.moveTo(gx, (B + FWd / 2 - 14.63 - 1.83) * s); x.arc(gx, (B + FWd / 2 - 1.83) * s, 14.63 * s, -Math.PI / 2 * sd, 0 * sd, e === 1); x.lineTo(gx + sd * 14.63 * s, (B + FWd / 2 + 1.83) * s); x.arc(gx, (B + FWd / 2 + 1.83) * s, 14.63 * s, 0, Math.PI / 2 * sd, e === 1); x.stroke();
      x.setLineDash([3 * s, 3 * s]); x.beginPath(); x.arc(gx, (B + FWd / 2) * s, 19.63 * s, -Math.PI / 2, Math.PI / 2, e === 1); x.stroke(); x.setLineDash([]); } });
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = -Math.atan2(uz, ux); scene.add(g);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(FL + 2 * B, FWd + 2 * B), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.05; pl.receiveShadow = true; g.add(pl);
  for (const e of [-1, 1]) { const goal = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.14, 3.66), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 })); goal.position.set(e * (FL / 2 + 0.6), 1.07, 0); g.add(goal); }
  // seats along the north side (the side away from Manning)
  const toW = (u, v) => [cx + u * ux + v * vx, cz + u * uz + v * vz];
  const side = (() => { const [ax, az] = toW(0, -1); return Math.hypot(ax - 625, az - 735) < Math.hypot(...toW(0, 1).map((t, i) => t - [625, 735][i])) ? -1 : 1; })();
  standAlong(scene, [toW(-30, side * (FWd / 2 + B + 1)), toW(30, side * (FWd / 2 + B + 1))], [cx, cz], { rows: 8, seat: [0x8db9e0, 0x79a7d3] });
  for (const [u, v] of [[-FL / 2, -FWd / 2 - 8], [FL / 2, -FWd / 2 - 8], [-FL / 2, FWd / 2 + 8], [FL / 2, FWd / 2 + 8]]) { const [x, z] = toW(u, v); light(scene, x, z, 20); }
  (W.clearZones ||= []).push({ x: cx, z: cz, r: 52 });
}

export function buildPracticeFields(scene, polys) {
  for (const P of polys) { let cx = 0, cz = 0; for (const q of P) { cx += q[0]; cz += q[1]; } cx /= P.length; cz /= P.length;
    let L = 0, ux = 1, uz = 0; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l > L) { L = l; ux = (B[0] - A[0]) / l; uz = (B[1] - A[1]) / l; } }
    const FL = Math.min(110, L - 2), FW = 48.8, s = 8;
    const tex = canvasPlane(FL, FW + 4, s, (x, c) => { x.fillStyle = '#3f8a3a'; x.fillRect(0, 0, c.width, c.height); const YD = 0.9144, EZ = (FL - 100 * YD) / 2, y0 = 2 * s;
      for (let k = 0; k < 10; k++) if (k % 2) { x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect((EZ + k * 10 * YD) * s, 0, 10 * YD * s, c.height); }
      x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(0, y0, FL * s, FW * s);
      for (let k = 0; k <= 20; k++) { const xx = (EZ + k * 5 * YD) * s; x.beginPath(); x.moveTo(xx, y0); x.lineTo(xx, y0 + FW * s); x.stroke(); }
      for (let k = 0; k <= 100; k++) { const xx = (EZ + k * YD) * s; for (const yy of [y0 + 1 * s, y0 + (FW / 2 - 3) * s, y0 + (FW / 2 + 3) * s, y0 + (FW - 1) * s]) { x.beginPath(); x.moveTo(xx, yy - 0.3 * s); x.lineTo(xx, yy + 0.3 * s); x.stroke(); } }
      x.fillStyle = '#fff'; x.font = `700 ${2 * s}px Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let k = 1; k <= 9; k++) { const n = k <= 5 ? k * 10 : (10 - k) * 10, xx = (EZ + k * 10 * YD) * s; x.fillText(String(n), xx, y0 + 8 * s); x.save(); x.translate(xx, y0 + (FW - 8) * s); x.rotate(Math.PI); x.fillText(String(n), 0, 0); x.restore(); } });
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = -Math.atan2(uz, ux); scene.add(g);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(FL, FW + 4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); pl.rotation.x = -Math.PI / 2; pl.position.y = 0.05; pl.receiveShadow = true; g.add(pl);
    for (const e of [-1, 1]) { const gold = toon(0xf2cf2f); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3, 8), gold); p.position.set(e * (FL / 2 + 0.5), 1.5, 0); g.add(p); const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.6, 8), gold); cb.rotation.x = Math.PI / 2; cb.position.set(e * (FL / 2 + 0.5), 3, 0); g.add(cb); for (const z of [-2.8, 2.8]) { const u = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 8), gold); u.position.set(e * (FL / 2 + 0.5), 6, z); g.add(u); } }
    (W.clearZones ||= []).push({ x: cx, z: cz, r: 60 }); }
}

// sand volleyball courts (the only sand on the map): a sand bed with rope boundary lines, posts and a net across the middle
export function buildVolleyball(scene, polys) {
  const sand = canvasPlane(10, 10, 16, (x, c) => { x.fillStyle = '#e2cd9a'; x.fillRect(0, 0, c.width, c.height); let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 2500; i++) { x.fillStyle = ['#d6bf88', '#ead9ab', '#cfb67c'][i % 3]; x.fillRect(r() * c.width, r() * c.height, 2, 2); } });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping;
  for (const P of polys) { let cx = 0, cz = 0; for (const q of P) { cx += q[0]; cz += q[1]; } cx /= P.length; cz /= P.length;
    let L = 0, ux = 1, uz = 0; for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l > L) { L = l; ux = (B[0] - A[0]) / l; uz = (B[1] - A[1]) / l; } }
    let W2 = 0; for (const q of P) W2 = Math.max(W2, Math.abs((q[0] - cx) * -uz + (q[1] - cz) * ux)); const Lh = L / 2, Wh = Math.max(4, W2);
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = -Math.atan2(uz, ux); scene.add(g);
    const t = sand.clone(); t.repeat.set(L / 10, Wh * 2 / 10); t.needsUpdate = true;
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(L + 2, Wh * 2 + 2), new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 })); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.06; g.add(bed);
    const rope = toon(0x2f6fb0); for (const [w, d, x, z] of [[16, 0.06, 0, -4], [16, 0.06, 0, 4], [0.06, 8, -8, 0], [0.06, 8, 8, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w, L), 0.03, d), rope); m.position.set(Math.max(-Lh + 0.5, Math.min(Lh - 0.5, x)), 0.08, z); g.add(m); }
    for (const z of [-4.6, 4.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), toon(0xdcdcd8)); p.position.set(0, 1.3, z); g.add(p); const [wx, wz] = [cx + -uz * z, cz + ux * z]; addPoly([[wx - 0.1, wz - 0.1], [wx + 0.1, wz - 0.1], [wx + 0.1, wz + 0.1], [wx - 0.1, wz + 0.1]], 2.6, {}); }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 1.0), new THREE.MeshStandardMaterial({ color: 0x1d1f22, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); net.rotation.y = Math.PI / 2; net.position.set(0, 2.0, 0); g.add(net);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 9.2), toon(0xffffff)); band.position.set(0, 2.47, 0); g.add(band); }
}
