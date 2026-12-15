// The Frank Porter Graham Student Union (the Pit side) and the Paul Green Theatre (Country Club Road side), from the
// user's photos.
import { THREE, toon } from './core.js';
import { addPoly, addSeg, pointInPoly } from './world.js';

const WHITE = 0xece8df, COPPER = 0x6fa596, COPPER_D = 0x4f8577, GLASS = 0x2b3e4c;
const outward = (b, A, B) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L; let nx = dz, nz = -dx;
  if (pointInPoly((A[0] + B[0]) / 2 + nx * 0.5, (A[1] + B[1]) / 2 + nz * 0.5, b.p)) { nx = -nx; nz = -nz; } return { L, dx, dz, nx, nz }; };
const seamTex = (col, seam, n) => { const c = document.createElement('canvas'); c.width = 64; c.height = 16; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 64, 16); x.fillStyle = seam; x.fillRect(0, 0, 4, 16);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function buildUnion(scene, b, pit) {
  const H = b.h, g = new THREE.Group(); scene.add(g);
  // green copper mansard band all the way round the roof edge
  for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], e = outward(b, A, B); if (e.L < 1) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(e.L + 0.5, 1.9), new THREE.MeshStandardMaterial({ map: seamTex('#6fa596', '#4f8577', Math.round(e.L / 0.45)), roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
    m.position.set((A[0] + B[0]) / 2 + e.nx * 0.55, H + 0.55, (A[1] + B[1]) / 2 + e.nz * 0.55); m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(e.nx, e.nz); m.rotation.x = -0.45; m.castShadow = true; g.add(m);
    const sof = new THREE.Mesh(new THREE.BoxGeometry(e.L + 0.4, 0.35, 1.3), toon(WHITE)); sof.position.set((A[0] + B[0]) / 2 + e.nx * 0.6, H - 0.55, (A[1] + B[1]) / 2 + e.nz * 0.6); sof.rotation.y = -Math.atan2(e.dz, e.dx); g.add(sof); }
  // the Pit front: the longest edge facing the Pit
  let best = null; for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], e = outward(b, A, B); if (e.L < 20) continue;
    const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2, face = ((pit[0] - mx) * e.nx + (pit[1] - mz) * e.nz) / Math.hypot(pit[0] - mx, pit[1] - mz); if (face > 0.6 && (!best || e.L > best.e.L)) best = { A, B, e }; }
  if (!best) return;
  const { A, e } = best, L = e.L;
  const f = new THREE.Group(); f.position.set(A[0], 0, A[1]); f.rotation.y = Math.atan2(e.nx, e.nz); g.add(f); // local z outward; local x along the front
  const sgn = Math.sign(Math.cos(f.rotation.y) * e.dx - Math.sin(f.rotation.y) * e.dz) || 1, X = s => s * sgn;
  const bx = (s0, s1, y0, y1, z0, z1, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(X(s1) - X(s0)), y1 - y0, z1 - z0), typeof c === 'number' ? toon(c) : c); m.position.set((X(s0) + X(s1)) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; f.add(m); return m; };
  const toW = (s, z) => [A[0] + e.dx * s + e.nx * z, A[1] + e.dz * s + e.nz * z];
  const Y1 = 4.6, Y2 = H - 1.0, mid = L / 2;
  // the Pit side is white concrete, not brick: a backing over the wall, open at the entrance
  bx(0, mid - 2.8, 0, H, 0.02, 0.05, WHITE); bx(mid + 2.8, L, 0, H, 0.02, 0.05, WHITE); bx(mid - 2.8, mid + 2.8, 3.4, H, 0.02, 0.05, WHITE);
  // ground floor: a glass curtain wall with mullions, set just proud of the wall
  const gl = new THREE.MeshStandardMaterial({ color: GLASS, roughness: 0.15, metalness: 0.3 });
  bx(0.4, mid - 2.8, 0.05, Y1 - 0.4, 0.06, 0.1, gl); bx(mid + 2.8, L - 0.4, 0.05, Y1 - 0.4, 0.06, 0.1, gl);
  for (let s = 0.4; s < L; s += 1.6) bx(s - 0.04, s + 0.04, 0.05, Y1 - 0.4, 0.06, 0.16, 0xcfd2d4); bx(0.4, L - 0.4, 2.3, 2.38, 0.06, 0.16, 0xcfd2d4);
  // white frame: floor band, pilasters, tall upper windows with banners spelling CAROLINA
  bx(0, L, Y1 - 0.4, Y1 + 0.5, 0, 0.9, WHITE); bx(0, L, Y2, Y2 + 0.5, 0, 1.4, WHITE);
  const bays = Math.max(8, Math.round(L / 3.4)), bw = L / bays, letters = 'CAROLINA';
  for (let i = 0; i <= bays; i++) { const s = i * bw; bx(s - 0.3, s + 0.3, 0, Y2, 0, 0.75, WHITE); }
  let li = 0;
  for (let i = 0; i < bays; i++) { const s0 = i * bw + 0.3, s1 = (i + 1) * bw - 0.3, sm = (s0 + s1) / 2; if (Math.abs(sm - mid) < 3.6) continue;
    bx(s0 + 0.15, s1 - 0.15, Y1 + 0.6, Y2 - 0.2, 0.08, 0.12, gl);
    if (i % 2 === 0 && li < letters.length) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); const green = li === letters.length - 1;
      x.fillStyle = green ? '#3fae49' : li % 2 ? '#2a62b8' : '#5aa2dd'; x.fillRect(0, 0, 128, 256); x.fillStyle = '#fff'; x.font = '900 92px Georgia, serif'; x.textAlign = 'center'; x.fillText(letters[li], 64, 226);
      x.font = '700 15px Georgia, serif'; for (const [k, t] of ['CAROLINA', 'UNION'].entries()) x.fillText(t, 64, 40 + k * 20);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.2, s1 - s0 - 0.3), Y2 - Y1 - 1.0), new THREE.MeshBasicMaterial({ map: t })); m.position.set(X(sm), (Y1 + Y2) / 2 + 0.2, 0.2); f.add(m); li++; } }
  // entrance: glass bay above, a deep canopy with the name on its edge, two cable stays; the doorway stays open
  bx(mid - 3.4, mid + 3.4, Y1 + 0.5, Y2, 0.2, 1.6, gl); for (const s of [mid - 1.7, mid, mid + 1.7]) bx(s - 0.05, s + 0.05, Y1 + 0.5, Y2, 1.55, 1.68, 0xd9dcde); bx(mid - 3.4, mid + 3.4, (Y1 + Y2) / 2, (Y1 + Y2) / 2 + 0.08, 1.55, 1.68, 0xd9dcde);
  bx(mid - 4.2, mid + 4.2, 3.6, 4.2, 0, 4.2, WHITE); addPoly([toW(mid - 4.2, 0), toW(mid + 4.2, 0), toW(mid + 4.2, 4.2), toW(mid - 4.2, 4.2)], 4.2, { y0: 3.6 });
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#ece8df'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#9a968c'; x.font = '600 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FRANK PORTER GRAHAM STUDENT UNION', 512, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 0.5), new THREE.MeshBasicMaterial({ map: t })); m.position.set(X(mid), 3.9, 4.22); f.add(m); }
  for (const s of [mid - 3.6, mid + 3.6]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, Math.hypot(Y2 - 4.2, 3.6), 6), toon(0xd0d0d0)); c.position.set(X(s), (4.2 + Y2) / 2, 2.0); c.rotation.x = Math.atan2(3.6, Y2 - 4.2); f.add(c); }
}

export function buildPaulGreen(scene, b) {
  const H = b.h, g = new THREE.Group(); scene.add(g);
  // clerestory ribbon of windows and a dark metal roof edge round the top of every wall
  for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], e = outward(b, A, B); if (e.L < 1.5) continue;
    const ang = -Math.atan2(e.dz, e.dx), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(e.L, 1.7), new THREE.MeshStandardMaterial({ map: seamTex('#2a3742', '#c9c5bb', Math.max(1, Math.round(e.L / 1.3))), roughness: 0.2, metalness: 0.3 }));
    rib.position.set(mx + e.nx * 0.2, H - 1.6, mz + e.nz * 0.2); rib.rotation.y = Math.atan2(e.nx, e.nz); g.add(rib);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(e.L + 0.6, 0.45, 0.9), toon(0x3d4247)); cap.position.set(mx + e.nx * 0.3, H - 0.2, mz + e.nz * 0.3); cap.rotation.y = ang; g.add(cap);
    const band = new THREE.Mesh(new THREE.BoxGeometry(e.L + 0.2, 0.3, 0.35), toon(0xd9cdb7)); band.position.set(mx + e.nx * 0.15, H - 2.7, mz + e.nz * 0.15); band.rotation.y = ang; g.add(band); }
  // the curved north front: the chain of edges along the north side, with a column-held canopy and season banners
  const pts = b.p.map((q, i) => ({ q, i })).filter(({ q }) => q[1] < -2).sort((a, c) => a.q[0] - c.q[0]).map(o => o.q);
  if (pts.length < 3) return;
  const poly = pts; let dist = 0; const segs = [];
  for (let i = 0; i + 1 < poly.length; i++) { const A = poly[i], B = poly[i + 1], e = outward(b, A, B); segs.push({ A, B, e, d0: dist }); dist += e.L; }
  const at = (s, off) => { for (const sg of segs) if (s <= sg.d0 + sg.e.L + 1e-6) { const t = s - sg.d0; return [sg.A[0] + sg.e.dx * t + sg.e.nx * off, sg.A[1] + sg.e.dz * t + sg.e.nz * off, sg.e]; } const sg = segs[segs.length - 1]; return [sg.B[0] + sg.e.nx * off, sg.B[1] + sg.e.nz * off, sg.e]; };
  const CD = 3.4, CH = 4.6, cols = [];
  for (let s = 2; s < dist - 1; s += 4.6) { const [x, z] = at(s, CD); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, CH, 16), toon(0xd8c8a8)); c.position.set(x, CH / 2, z); c.castShadow = true; g.add(c); cols.push([x, z, s]);
    addPoly([[x - 0.32, z - 0.32], [x + 0.32, z - 0.32], [x + 0.32, z + 0.32], [x - 0.32, z + 0.32]], CH, {}); }
  for (const sg of segs) { const mx = (sg.A[0] + sg.B[0]) / 2 + sg.e.nx * (CD / 2 + 0.2), mz = (sg.A[1] + sg.B[1]) / 2 + sg.e.nz * (CD / 2 + 0.2);
    const can = new THREE.Mesh(new THREE.BoxGeometry(sg.e.L + 0.9, 0.5, CD + 1.2), toon(0x5b5f63)); can.position.set(mx, CH + 0.25, mz); can.rotation.y = -Math.atan2(sg.e.dz, sg.e.dx); can.castShadow = true; g.add(can);
    addPoly([[sg.A[0], sg.A[1]], [sg.B[0], sg.B[1]], [sg.B[0] + sg.e.nx * (CD + 0.6), sg.B[1] + sg.e.nz * (CD + 0.6)], [sg.A[0] + sg.e.nx * (CD + 0.6), sg.A[1] + sg.e.nz * (CD + 0.6)]], CH + 0.5, { y0: CH }); }
  const ban = (k) => { const c = document.createElement('canvas'); c.width = 192; c.height = 160; const x = c.getContext('2d'); const red = k % 2 === 0;
    x.fillStyle = red ? '#c8203a' : '#1f2b5c'; x.fillRect(0, 0, 192, 160); x.fillStyle = '#fff'; x.textAlign = 'center';
    if (red) { x.font = '900 30px Nunito, Arial, sans-serif'; x.fillText('PLAYMAKERS', 96, 70); x.font = '700 15px Nunito, Arial, sans-serif'; x.fillText('REPERTORY COMPANY', 96, 96); }
    else { x.font = '800 18px Nunito, Arial, sans-serif'; x.fillText('THE PLAYMAKERS', 96, 40); x.fillText('2026/27 SEASON', 96, 64); x.fillStyle = ['#e0a33a', '#7fc4e8', '#e86a5a'][k % 3]; x.beginPath(); x.arc(96, 118, 26, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  for (let i = 0; i + 1 < cols.length; i++) { const [ax, az] = cols[i], [bx2, bz] = cols[i + 1], [, , e] = at((cols[i][2] + cols[i + 1][2]) / 2, CD);
    { const segD = (px, pz) => { let d = 1e9; for (let j = 0; j < b.p.length; j++) { const P = b.p[j], Q = b.p[(j + 1) % b.p.length], ex = Q[0] - P[0], ez = Q[1] - P[1], L2 = ex * ex + ez * ez || 1; let t = ((px - P[0]) * ex + (pz - P[1]) * ez) / L2; t = Math.max(0, Math.min(1, t)); d = Math.min(d, Math.hypot(px - P[0] - ex * t, pz - P[1] - ez * t)); } return d; };
      let clip = false; for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) { const px = ax + (bx2 - ax) * f - e.nx * 0.1, pz = az + (bz - az) * f - e.nz * 0.1; if (pointInPoly(px, pz, b.p) || segD(px, pz) < 1.2) clip = true; }
      if (clip) continue; } // a banner strung across a bend would cut into the wall: leave that bay without one
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(bx2 - ax, bz - az) - 0.9, 1.9), new THREE.MeshBasicMaterial({ map: ban(i), side: THREE.DoubleSide })); m.position.set((ax + bx2) / 2 - e.nx * 0.1, CH - 1.15, (az + bz) / 2 - e.nz * 0.1); m.rotation.y = Math.atan2(e.nx, e.nz); g.add(m); }
  // glass doors behind the canopy, and steps up from the street
  { const s = dist / 2, [x, z, e] = at(s, 0.08); const d = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), new THREE.MeshStandardMaterial({ color: GLASS, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.6 })); d.position.set(x, 1.6, z); d.rotation.y = Math.atan2(e.nx, e.nz); g.add(d); }
}

// The South Road side of the Union: red brick, three white-framed glass bays that rise above the roofline under
// slanted metal roofs, a recessed entrance with the name band and cable stays, and a fieldstone planter wall.
export function buildUnionSouth(scene, b) {
  const H = b.h, g = new THREE.Group(); scene.add(g);
  let best = null; for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], e = outward(b, A, B); if (e.L < 25 || e.nz < 0.7) continue; if (!best || e.L > best.e.L) best = { A, e }; }
  if (!best) return;
  const { A, e } = best, L = e.L;
  const f = new THREE.Group(); f.position.set(A[0], 0, A[1]); f.rotation.y = Math.atan2(e.nx, e.nz); g.add(f);
  const sgn = Math.sign(Math.cos(f.rotation.y) * e.dx - Math.sin(f.rotation.y) * e.dz) || 1, X = s => s * sgn;
  const bx = (s0, s1, y0, y1, z0, z1, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(X(s1) - X(s0)), y1 - y0, z1 - z0), typeof c === 'number' ? toon(c) : c); m.position.set((X(s0) + X(s1)) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; f.add(m); return m; };
  const gl = new THREE.MeshStandardMaterial({ color: 0x9fc3d6, roughness: 0.1, metalness: 0.4 }), FR = 0xf1eee6;
  // glass bays: white frame boxes standing proud of the brick, glazed, topped by a slanted metal roof above the parapet
  for (const s of [L * 0.18, L * 0.47, L * 0.8]) { const w = 3.2, y0 = 5.2, y1 = H + 2.6;
    bx(s - w / 2, s + w / 2, y0, y1, 0, 0.9, FR); bx(s - w / 2 + 0.25, s + w / 2 - 0.25, y0 + 0.3, y1 - 0.3, 0.9, 0.95, gl);
    bx(s - 0.05, s + 0.05, y0 + 0.3, y1 - 0.3, 0.95, 1.0, FR); bx(s - w / 2 + 0.25, s + w / 2 - 0.25, (y0 + y1) / 2 - 0.05, (y0 + y1) / 2 + 0.05, 0.95, 1.0, FR);
    const r = bx(s - w / 2 - 0.1, s + w / 2 + 0.1, -0.06, 0.06, -3.2, 0, 0x9aa3a8); r.position.y = y1 + 0.6; r.position.z = -1.2; r.rotation.x = -0.35;
    bx(s - w / 2, s + w / 2, H, y1, -2.8, 0, 0x9aa3a8); }
  // recessed entrance: cream surround, name band on a slab, cable stays
  { const s = L * 0.4, w = 7;
    for (const sd of [-1, 1]) bx(s + sd * w / 2 - 0.6, s + sd * w / 2 + 0.6, 0, 4.4, 0, 0.6, 0x9b4a37);
    bx(s - w / 2 - 0.6, s + w / 2 + 0.6, 4.4, 5.0, 0, 2.2, FR);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#f1eee6'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#5c5a55'; x.font = '600 38px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('F R A N K   P O R T E R   G R A H A M   S T U D E N T   U N I O N', 512, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.0, 0.5), new THREE.MeshBasicMaterial({ map: t })); m.position.set(X(s), 4.7, 2.22); f.add(m);
    for (const sd of [-1, 1]) { const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.6, 6), toon(0xd0d0d0)); cb.position.set(X(s + sd * 2.5), 6.8, 1.2); cb.rotation.x = Math.atan2(2.2, 4.0); f.add(cb); } }
  // big ground-floor windows along the rest of the front
  for (let s = L * 0.55; s < L - 2.5; s += 4.3) { bx(s, s + 3.6, 0.4, 3.9, 0.04, 0.08, gl); for (const q of [s, s + 1.8, s + 3.6]) bx(q - 0.05, q + 0.05, 0.4, 3.9, 0.06, 0.12, FR); }
  // fieldstone planter wall along the walk, with a gap at the entrance
  const stone = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#8c8577'; x.fillRect(0, 0, 128, 32);
    for (let i = 0; i < 60; i++) { const v = 100 + Math.random() * 70 | 0; x.fillStyle = `rgb(${v},${v - 6},${v - 16})`; x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 32, 4 + Math.random() * 6, 3 + Math.random() * 3, 0, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const [s0, s1] of [[1, L * 0.4 - 5], [L * 0.4 + 5, L - 1]]) { if (s1 - s0 < 1) continue; const t = stone.clone(); t.needsUpdate = true; t.repeat.set((s1 - s0) / 3, 1);
    bx(s0, s1, 0, 0.75, 4.0, 4.6, new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    const a = [A[0] + e.dx * s0 + e.nx * 4.3, A[1] + e.dz * s0 + e.nz * 4.3], b2 = [A[0] + e.dx * s1 + e.nx * 4.3, A[1] + e.dz * s1 + e.nz * 4.3]; addSeg(a[0], a[1], b2[0], b2[1], 0, 0.75, 0.6); }
}
