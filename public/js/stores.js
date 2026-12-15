// UNC Student Stores, Pit-side façade from the photo: a big two-storey glass curtain wall on the left, grey fluted
// precast panels on the right, a glass storefront along the ground with a white canopy carrying "UNC STUDENT STORES".
import { THREE, toon, textTexture } from './core.js';
import { pointInPoly, W, addRealWindow, addSeg } from './world.js';

export function storesFacade(b, toward) {
  let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
  let tx = toward[0] - cx, tz = toward[1] - cz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
  let best = null, bs = -1e9;
  for (let i = 0; i < b.p.length; i++) {
    const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 10) continue;
    let nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    const sc = (nx * tx + nz * tz) * 10 - Math.hypot(toward[0] - mx, toward[1] - mz) * 0.05; if (sc > bs) { bs = sc; best = { mx, mz, nx, nz, ex: (q[0] - p[0]) / L, ez: (q[1] - p[1]) / L, L }; }
  }
  return best;
}

export function buildStores(scene, b, F) {
  const g = new THREE.Group(), H = b.h, L = F.L, ang = Math.atan2(F.nx, F.nz);
  // local frame: x along the façade (left→right when facing it), y up, z outward
  g.position.set(F.mx + F.nx * 0.22, 0, F.mz + F.nz * 0.22); g.rotation.y = ang;
  // facing the wall from outside, "right" is -e rotated; use the group's own x axis
  const box = (w, h, d, c, x, y, z, extra = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c, extra)); m.position.set(x, y, z); g.add(m); return m; };
  const glass = (w, h, x, y, z, c = 0x3d6f93) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: c, roughness: 0.08, metalness: 0.55, emissive: 0x0b1b28 })); m.position.set(x, y, z); g.add(m); return m; };
  const G0 = 4.3, TOP = H - 1.4, split = -L / 2 + L * 0.62;
  // grey fluted precast panels (right part, upper storey)
  box(L / 2 - split, TOP - G0, 0.3, 0x8d8f8e, (split + L / 2) / 2, (G0 + TOP) / 2, 0.05);
  for (let x = split + 0.9; x < L / 2 - 0.4; x += 1.9) { box(0.18, TOP - G0 - 0.6, 0.22, 0x7a7c7b, x, (G0 + TOP) / 2, 0.28); box(1.5, 0.12, 0.08, 0x9a9c9b, x + 0.95, TOP - 0.45, 0.22); }
  // big glass curtain wall (left part, upper storey) with mullions
  const cw = split - (-L / 2) - 1.4, cxm = (-L / 2 + 0.7 + split - 0.7) / 2;
  glass(cw, TOP - G0 - 0.4, cxm, (G0 + TOP) / 2, 0.12);
  // shelves behind the glass, seen through it
  for (let k = 0; k < 3; k++) box(cw - 0.6, 0.08, 0.2, 0xd9d2c3, cxm, G0 + 1.2 + k * 1.6, -0.02);
  for (let x = -L / 2 + 0.7; x <= split - 0.69; x += cw / Math.max(4, Math.round(cw / 2.2))) box(0.12, TOP - G0 - 0.3, 0.16, 0xe8e8e6, x, (G0 + TOP) / 2, 0.2);
  for (const y of [G0 + 0.2, (G0 + TOP) / 2, TOP - 0.2]) box(cw + 0.1, 0.12, 0.16, 0xe8e8e6, cxm, y, 0.2);
  box(0.55, TOP - G0, 0.5, 0xe8e6e0, split - 0.2, (G0 + TOP) / 2, 0.2); // the white pier between glass and panels
  // light parapet band + slim cornice above everything
  box(L + 0.2, H - TOP + 0.3, 0.4, 0xd8d2c4, 0, TOP + (H - TOP) / 2, 0.1);
  box(L + 0.3, 0.5, 0.55, 0x6f7270, 0, G0 - 0.05, 0.15); // dark spandrel over the ground floor
  // ground-floor glass storefront, cut open at every real doorway so you can see (and walk) straight in
  const gx = g.position.x, gz = g.position.z, doorX = (b._gaps || []).filter(([x, z, nx, nz]) => nx * F.nx + nz * F.nz > 0.9 && Math.abs((x - gx) * F.nx + (z - gz) * F.nz) < 1.5)
    .map(([x, z]) => (x - gx) * F.nz - (z - gz) * F.nx).filter(x => Math.abs(x) < L / 2).sort((a, c) => a - c);
  const DW = 1.6; // half the opening (the wall gap is 2.8 m wide), plus a little frame
  const runs = []; { let a = -L / 2 + 0.3; for (const d of doorX) { if (d - DW > a + 0.3) runs.push([a, d - DW]); a = d + DW; } if (L / 2 - 0.3 > a + 0.3) runs.push([a, L / 2 - 0.3]); }
  for (const [a, c] of runs) { const w = c - a, m = (a + c) / 2;
    glass(w, G0 - 0.9, m, (G0 - 0.4) / 2 + 0.25, 0.1, 0x4d6a7a); box(w, 0.5, 0.3, 0xc9c5bc, m, 0.26, 0.1);
    const nm = Math.max(1, Math.round(w / 3)); for (let k = 0; k <= nm; k++) box(0.14, G0 - 0.8, 0.2, 0xdcdcd8, a + w * k / nm, (G0 - 0.8) / 2 + 0.45, 0.18); }
  for (const d of doorX) { // open doorway: steel frame and a transom, nothing in the opening below 3 m
    for (const sd of [-1, 1]) box(0.16, G0 - 0.4, 0.34, 0xb8bcbf, d + sd * (DW - 0.08), (G0 - 0.4) / 2, 0.12);
    box(2 * DW, 0.18, 0.34, 0xb8bcbf, d, 3.05, 0.12); glass(2 * DW - 0.3, G0 - 3.5, d, (G0 + 3.14) / 2 - 0.2, 0.1, 0x4d6a7a); }
  W.storesDoors = doorX.length;
  // white canopy over the left storefront, with the name on it
  const cL = L * 0.56, cX = -L / 2 + cL / 2 + 0.6;
  box(cL, 0.45, 2.0, 0xf2f2ef, cX, G0 - 0.65, 1.0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(cL * 0.8, 11), 1.0), new THREE.MeshBasicMaterial({ map: textTexture('UNC STUDENT STORES', { font: '800 70px "Nunito", sans-serif', w: 1024, h: 96, color: '#f8f8f4', stroke: '#2f3a44', strokeW: 6 }), transparent: true }));
  sign.position.set(cX, G0 - 0.1, 1.95); g.add(sign);
  // bike rails along the front
  for (let x = -L / 2 + 1; x < L / 2 - 1; x += 2.4) box(0.06, 0.9, 0.06, 0x2b2b2b, x, 0.45, 2.6);
  box(L - 2, 0.06, 0.06, 0x2b2b2b, 0, 0.9, 2.6);
  g.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
  scene.add(g);
}

// Lenoir Hall, Pit side (from the user's photo): red brick with limestone trim; a two-storey projecting centre bay with
// a white upper storey of big windows between white pilasters, a stone cornice, white doors under a LENOIR HALL plate;
// tall white multi-pane windows along the wings with stone sills; a stone frieze and parapet; green café umbrellas
// and a fieldstone planter wall on the Pit side.
function paneTex(cols, rows) { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const x = c.getContext('2d');
  x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, 128, 192); x.fillStyle = '#32404a'; x.fillRect(10, 10, 108, 172);
  x.strokeStyle = '#f7f6f2'; x.lineWidth = 5; for (let i = 1; i < cols; i++) { x.beginPath(); x.moveTo(10 + i * 108 / cols, 10); x.lineTo(10 + i * 108 / cols, 182); x.stroke(); }
  for (let j = 1; j < rows; j++) { x.beginPath(); x.moveTo(10, 10 + j * 172 / rows); x.lineTo(118, 10 + j * 172 / rows); x.stroke(); }
  x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.moveTo(14, 182); x.lineTo(60, 14); x.lineTo(76, 14); x.lineTo(30, 182); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function buildLenoir(scene, b, F) {
  const g = new THREE.Group(), H = b.h, L = F.L, STONE = 0xe6ddcb, BRICK = 0xa24f3c, WHITE = 0xf6f4ee;
  g.position.set(F.mx + F.nx * 0.2, 0, F.mz + F.nz * 0.2); g.rotation.y = Math.atan2(F.nx, F.nz);
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); g.add(m); return m; };
  const win = (w, h, x, y, z, cols = 3, rows = 4) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: paneTex(cols, rows) })); m.position.set(x, y, z); g.add(m); return m; };
  // wings: base course, tall windows with stone sills and lintels, a stone frieze band with panels, a parapet
  box(L + 0.1, 0.55, 0.2, 0xcfc6b4, 0, 0.27, 0.03);
  const PW = Math.min(13, L * 0.38);
  for (const sd of [-1, 1]) for (let x = PW / 2 + 2.0; x < L / 2 - 1.2; x += 3.4) { const X = sd * x;
    /* the wings show the building's own (real, breakable) windows: nothing painted over them */ }
  box(L + 0.3, 0.7, 0.3, STONE, 0, H - 1.25, 0.1);
  for (let x = -L / 2 + 1.5; x < L / 2 - 1; x += 3.4) if (Math.abs(x) > PW / 2 + 0.6) box(1.2, 0.45, 0.06, 0xd8cfbb, x, H - 1.25, 0.27);
  box(L + 0.5, 0.35, 0.55, STONE, 0, H - 0.75, 0.15); box(L + 0.2, 0.9, 0.3, BRICK, 0, H - 0.1, 0.25); /* pushed proud of the roof trim so the two faces don't fight (the brown/white flashing) */ box(L + 0.4, 0.14, 0.42, STONE, 0, H + 0.4, 0.05);
  // centre bay, projecting 1.3 m: brick lower storey with stone-based piers and big windows, white doors and the name plate
  const D = 1.3, mid = 4.1;
  // the bay is cut through where the real doorway is, so the way in is open and you can see straight inside
  const gx = g.position.x, gz = g.position.z, dX = ((b._gaps || []).filter(([x, z, nx, nz]) => nx * F.nx + nz * F.nz > 0.9 && Math.abs((x - gx) * F.nx + (z - gz) * F.nz) < 1.5)
    .map(([x, z]) => (x - gx) * F.nz - (z - gz) * F.nx).filter(x => Math.abs(x) < PW / 2 - 1.5).sort((a, c) => Math.abs(a) - Math.abs(c))[0]);
  const hasDoor = dX !== undefined, DX = hasDoor ? dX : 0, OW = 1.35, OH = 2.85;
  if (hasDoor) { box(DX - OW + PW / 2, mid, D, BRICK, (-PW / 2 + DX - OW) / 2, mid / 2, D / 2 + 0.1); box(PW / 2 - DX - OW, mid, D, BRICK, (PW / 2 + DX + OW) / 2, mid / 2, D / 2 + 0.1);
    box(2 * OW, mid - OH, D, BRICK, DX, (mid + OH) / 2, D / 2 + 0.1); box(2 * OW, 0.06, D + 0.3, 0xcfc6b4, DX, 0.03, D / 2 + 0.2); }
  else { // hollow: side walls, brick piers between real windows, sill and head pieces
    const gw = (x, z) => [g.position.x + x * Math.cos(g.rotation.y) + z * Math.sin(g.rotation.y), g.position.z - x * Math.sin(g.rotation.y) + z * Math.cos(g.rotation.y)];
    const zF = D + 0.1, open = [[-PW / 3, PW / 3 - 1.3, 1.05, 3.45], [0, 2.2, 0.75, 2.7], [PW / 3, PW / 3 - 1.3, 1.05, 3.45]];
    for (const sd of [-1, 1]) { box(0.25, mid, D, BRICK, sd * (PW / 2 - 0.125), mid / 2, D / 2 + 0.1); addSeg(...gw(sd * (PW / 2 - 0.125), 0.1), ...gw(sd * (PW / 2 - 0.125), zF), 0, mid, 0.25); }
    let xa = -PW / 2; for (const [cx, w, ys, ye] of open) { const a = cx - w / 2, c = cx + w / 2;
      box(a - xa, mid, 0.22, BRICK, (xa + a) / 2, mid / 2, zF - 0.01); addSeg(...gw(xa, zF), ...gw(a, zF), 0, mid, 0.22);
      box(w, ys, 0.22, BRICK, cx, ys / 2, zF - 0.01); box(w, mid - ye, 0.22, BRICK, cx, (mid + ye) / 2, zF - 0.01);
      addRealWindow(scene, ...gw(a, zF + 0.04), ...gw(c, zF + 0.04), ys, ye, { sillFrom: 0 }); xa = c; }
    box(PW / 2 - xa, mid, 0.22, BRICK, (xa + PW / 2) / 2, mid / 2, zF - 0.01); addSeg(...gw(xa, zF), ...gw(PW / 2, zF), 0, mid, 0.22);
    box(PW - 0.5, mid, 0.05, 0xe9e2d4, 0, mid / 2, 0.12); /* plaster inside the bay */ }
  for (const x of [-PW / 2 + 0.5, -PW / 6, PW / 6, PW / 2 - 0.5]) if (!hasDoor || Math.abs(x - DX) > OW + 0.5) { box(0.95, 0.9, D + 0.15, STONE, x, 0.45, D / 2 + 0.12); box(0.85, 0.25, D + 0.12, STONE, x, mid - 0.15, D / 2 + 0.12); }
  if (hasDoor) for (const x of [-PW / 3, PW / 3]) win(PW / 3 - 1.3, 2.4, x, 2.25, D + 0.12, 3, 4);
  if (hasDoor) { for (const sd of [-1, 1]) box(0.14, OH, 0.2, WHITE, DX + sd * (OW - 0.07), OH / 2, D + 0.12); box(2 * OW, 0.16, 0.2, WHITE, DX, OH, D + 0.12); } // open doorway, white frame

  box(2.9, 0.42, 0.12, 0xe9e4d6, 0, 3.05, D + 0.14);
  { const c = document.createElement('canvas'); c.width = 512; c.height = 72; const x = c.getContext('2d'); x.fillStyle = '#e9e4d6'; x.fillRect(0, 0, 512, 72); x.fillStyle = '#4b4b48'; x.font = 'bold 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LENOIR  HALL', 256, 38, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.38), new THREE.MeshBasicMaterial({ map: t })); m.position.set(0, 3.05, D + 0.21); g.add(m); }
  box(PW + 0.3, 0.35, D + 0.4, STONE, 0, mid + 0.17, D / 2 + 0.1);
  // upper storey of the bay: white, with a row of big windows between white pilasters, a stone cornice and a low hipped cap
  const up = H - mid - 0.5;
  const nW = 4, bw = PW / nW, yb = mid + 0.35, yt = yb + up;
  { const gw = (x, z) => [g.position.x + x * Math.cos(g.rotation.y) + z * Math.sin(g.rotation.y), g.position.z - x * Math.sin(g.rotation.y) + z * Math.cos(g.rotation.y)], zF = D + 0.1;
    for (const sd of [-1, 1]) box(0.25, up, D, WHITE, sd * (PW / 2 - 0.125), yb + up / 2, D / 2 + 0.1);
    for (let k = 0; k < nW; k++) { const cx = -PW / 2 + bw * (k + 0.5), w = bw - 0.7, ys = yb + 0.4, ye = yt - 0.4;
      box(w, 0.4, 0.22, WHITE, cx, yb + 0.2, zF - 0.01); box(w, 0.4, 0.22, WHITE, cx, yt - 0.2, zF - 0.01);
      addRealWindow(scene, ...gw(cx - w / 2, zF + 0.02), ...gw(cx + w / 2, zF + 0.02), ys, ye); }
    box(PW - 0.5, up, 0.05, 0xe9e2d4, 0, yb + up / 2, 0.12); box(PW, 0.2, D, WHITE, 0, yb + 0.1, D / 2 + 0.1); }
  for (let k = 0; k <= nW; k++) box(0.42, up, 0.25, 0xffffff, -PW / 2 + bw * k, mid + 0.35 + up / 2, D + 0.15);
  box(PW + 0.6, 0.45, D + 0.7, STONE, 0, H + 0.1, D / 2 + 0.1);
  { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1, 1, 4, 1), toon(0x8d8f8c)); cap.rotation.y = Math.PI / 4; cap.scale.set(PW * 0.72, 1.2, (D + 3) * 0.72); cap.position.set(0, H + 0.9, D / 2 - 1); g.add(cap); }
  // Pit side: café tables under green umbrellas, a low fieldstone planter wall, lamp posts by the doors
  for (let k = 0; k < 5; k++) { const x = PW / 2 + 2.2 + k * 2.5; if (x > L / 2 - 1) break;
    box(0.06, 2.3, 0.06, 0x222222, x, 1.15, 3.2); const um = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.5, 8), toon(k % 2 ? 0x1f6b47 : 0x2a7a52)); um.position.set(x, 2.45, 3.2); g.add(um);
    box(0.9, 0.06, 0.9, 0x3a3d40, x, 0.74, 3.2); }
  { const st = document.createElement('canvas'); st.width = 256; st.height = 64; const x = st.getContext('2d'); x.fillStyle = '#9a8f80'; x.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 46; i++) { x.fillStyle = ['#c9bfae', '#b3a793', '#d8cfbd', '#a39784'][i % 4]; x.beginPath(); x.ellipse((i * 37) % 256, (i * 23) % 64, 14, 9, i, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(st); t.colorSpace = THREE.SRGBColorSpace;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(L * 0.28, 0.75, 1.4), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); wall.position.set(-L * 0.3, 0.37, 5.0); g.add(wall);
    box(L * 0.28 - 0.3, 0.3, 1.1, 0x4f8a34, -L * 0.3, 0.85, 5.0); }
  for (const x of [-PW / 2 - 1.2, PW / 2 + 1.0]) { box(0.12, 3.6, 0.12, 0x1d1d1d, x, 1.8, D + 1.0); box(0.32, 0.45, 0.32, 0xfff0bf, x, 3.75, D + 1.0); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  scene.add(g);
}
