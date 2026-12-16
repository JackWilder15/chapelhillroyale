// Old East, from the user's photos: tan-painted brick, a shallow brown standing-seam gable roof with a white bracketed
// cornice, tan chimneys along the ridge, a white windowed cupola near the north end, and the north gable end with four
// tall pilasters framing a recessed, full-height dark door-and-window strip over a small stoop with black rails.
import { THREE, toon } from './core.js';
import { addStair, attachToRoof } from './world.js';

const TAN = 0xd8c09a, TAN_D = 0xcdb38b, WHITE = 0xf3f0e8, ROOF = 0x5d4536, DARK = 0x4a2b20, STONE = 0xb9b5ac, IRON = 0x1d1f22;

export function buildOldEast(scene, b) { // also used for Old West, its twin
  // frame: the north short edge is the front; local x across the building, local z from the north end toward the south
  let best = null;
  for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 9 || L > 18) continue;
    const mz = (A[1] + B[1]) / 2; if (!best || mz < best.mz) best = { A, B, L, mx: (A[0] + B[0]) / 2, mz }; }
  if (!best) return;
  let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
  /* the long axis is square to the front edge (not toward the centroid, which extra corner points can skew) */
  let ux = -(best.B[1] - best.A[1]) / best.L, uz = (best.B[0] - best.A[0]) / best.L; if (ux * (cx - best.mx) + uz * (cz - best.mz) < 0) { ux = -ux; uz = -uz; }
  let len = 0; for (const [px, pz] of b.p) len = Math.max(len, (px - best.mx) * ux + (pz - best.mz) * uz);
  const hw = best.L / 2, H = b.h, R = 3.4, OV = 0.6;
  const g = new THREE.Group(); g.position.set(best.mx, 0, best.mz); g.rotation.y = Math.atan2(ux, uz); scene.add(g);
  const toW = (x, z) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [best.mx + x * c + z * s, best.mz - x * s + z * c]; };
  const box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };

  // ---- gable roof: two standing-seam slopes with an overhang, ridge along the length ----
  const R0 = g.children.length, roofObs = [];
  const seam = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); x.fillStyle = '#5d4536'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#6f5444'; x.fillRect(0, 0, 3, 8); x.fillStyle = '#4b372b'; x.fillRect(3, 0, 2, 8);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set((len + 2 * OV) / 0.55, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ex = hw + OV, slope = Math.hypot(ex, R + OV * R / hw);
  for (const sd of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(len + 2 * OV, slope), new THREE.MeshStandardMaterial({ map: seam, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
    pl.rotation.order = 'YXZ'; pl.rotation.y = Math.PI / 2; pl.rotation.x = -sd * (Math.PI / 2 - Math.atan2(R, hw)); pl.rotation.z = 0;
    pl.position.set(sd * ex / 2, H + R - (R + OV * R / hw) / 2 + 0.25, len / 2); pl.castShadow = true; g.add(pl);
    // walkable slope for anyone who lands up there
    const [ox, oz] = toW(sd * hw, 0), [x1, z1] = toW(0, 0), [x2, z2] = toW(0, 1);
    roofObs.push(addStair({ ox, oz, ux: (x1 - ox) / hw, uz: (z1 - oz) / hw, vx: x2 - x1, vz: z2 - z1, len: hw, wid: len, y0: H + 0.25, y1: H + R + 0.25 }));
  }
  box(0.25, 0.25, len + 2 * OV, 0, H + R + 0.3, len / 2, 0x4b372b); // ridge cap
  // gable ends: tan triangles, white raking cornices with brackets, a white horizontal cornice closing the pediment
  for (const z of [0, len]) {
    const s = new THREE.Shape(); s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(0, R); s.lineTo(-hw, 0);
    const tri = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }), toon(TAN)); tri.position.set(0, H + 0.25, z === 0 ? -0.15 : len - 0.15); tri.castShadow = true; g.add(tri);
    const out = z === 0 ? -0.35 : len + 0.35, rl = Math.hypot(ex, R + OV * R / hw);
    for (const sd of [-1, 1]) { const r = box(rl, 0.3, 0.5, sd * ex / 2, H + 0.25 + (R - OV * R / hw) / 2 + 0.05, out, WHITE); r.rotation.z = -sd * Math.atan2(R, hw);
      for (let k = 1; k < 8; k++) { const f = k / 8, bx = sd * hw * (1 - f), by = H + 0.25 + R * f - 0.28; box(0.16, 0.3, 0.32, bx, by, out + (z === 0 ? 0.12 : -0.12), WHITE); } }
    box(2 * ex, 0.35, 0.45, 0, H + 0.1, out, WHITE);
  }
  // long-side eaves: white fascia and a row of small brackets (the photos' dentil-like corbels)
  for (const sd of [-1, 1]) { box(0.3, 0.45, len + 2 * OV, sd * (hw + OV - 0.1), H + 0.05, len / 2, WHITE); box(OV, 0.12, len + 2 * OV, sd * (hw + OV / 2), H - 0.15, len / 2, WHITE);
    for (let z = 0.3; z < len; z += 0.85) box(0.42, 0.32, 0.16, sd * (hw + 0.2), H - 0.38, z, WHITE); }

  // ---- tan chimneys with dark caps poking through the slopes ----
  const roofY = x => H + 0.25 + R * (1 - Math.abs(x) / hw);
  for (const [x, z] of [[-2.4, 1.4], [2.4, 1.4], [2.3, 15.5], [-2.3, 28.5], [2.3, len - 1.6]]) {
    const y0 = roofY(Math.abs(x) + 0.5) - 0.3, top = H + R + 2.0;
    box(1.0, top - y0, 1.6, x, (y0 + top) / 2, z, TAN); box(1.2, 0.18, 1.8, x, top + 0.09, z, DARK); box(1.1, 0.2, 1.7, x, top - 0.6, z, TAN_D);
  }
  // ---- white cupola near the north end: windowed square drum, cornice, low dark cap ----
  { const z = 7.2, y0 = H + R - 0.4, cw = 2.8;
    box(cw, 1.9, cw, 0, y0 + 0.95, z, WHITE);
    const win = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#f3f0e8'; x.fillRect(0, 0, 128, 64);
      for (let i = 0; i < 3; i++) { x.fillStyle = '#26323c'; x.fillRect(8 + i * 40, 10, 32, 44); x.fillStyle = '#f3f0e8'; x.fillRect(22 + i * 40, 10, 3, 44); x.fillRect(8 + i * 40, 30, 32, 3); } return c; })());
    win.colorSpace = THREE.SRGBColorSpace;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.2, 1.2), new THREE.MeshBasicMaterial({ map: win })); m.position.set(Math.sin(a) * (cw / 2 + 0.01), y0 + 1.05, z + Math.cos(a) * (cw / 2 + 0.01)); m.rotation.y = a; g.add(m); }
    box(cw + 0.6, 0.3, cw + 0.6, 0, y0 + 2.05, z, WHITE); box(cw + 0.3, 0.35, cw + 0.3, 0, y0 + 2.35, z, DARK); box(cw - 0.4, 0.2, cw - 0.4, 0, y0 + 2.6, z, DARK);
  }
  attachToRoof(b, g.children.slice(R0), roofObs); // the whole roof comes down when the building's roof breaks
  // ---- the north end: a blank tan face, four tall pilasters, and the recessed dark door-and-window strip ----
  { const z = -0.22, DW = 3.4, DOOR = 3.95, top = H - 0.35;
    // centre the opening on the building's real front door, so its frame and carved name band sit fully in the gap, outside
    let dx = 0; { let bd = 6; const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
      for (const d of b._doors || b.e || []) { const wx = d[0] - best.mx, wz = d[1] - best.mz, lx = wx * c - wz * s, lz = wx * s + wz * c; if (Math.abs(lz) < 1.5 && Math.abs(lx) < bd) { bd = Math.abs(lx); dx = lx; } } }
    dx = Math.max(-(hw - DW / 2 - 1.9), Math.min(hw - DW / 2 - 1.9, dx));
    // blank tan face (covers the generic windows on this end); open in the middle for the doorway and strip
    for (const sd of [-1, 1]) { const e0 = dx + sd * DW / 2, e1 = sd * hw, wdt = Math.abs(e1 - e0); box(wdt, top, 0.1, (e0 + e1) / 2, top / 2, z, TAN); }
    for (const [x, w] of [[-hw + 0.6, 1.25], [hw - 0.6, 1.25], [dx - (DW / 2 + 0.6), 1.2], [dx + DW / 2 + 0.6, 1.2]]) {
      box(w, top - 0.7, 0.5, x, 0.7 + (top - 0.7) / 2, z - 0.3, TAN_D); box(w + 0.2, 0.7, 0.62, x, 0.35, z - 0.3, STONE); box(w + 0.15, 0.3, 0.6, x, top - 0.15, z - 0.3, TAN_D); }
    // dark full-height strip: glazed panels above the doorway (doorway itself stays open)
    const strip = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 64; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#4a2b20'; x.fillRect(0, 0, 64, 512);
      for (let y = 10; y < 500; y += 34) for (let i = 0; i < 3; i++) { x.fillStyle = '#1f2a33'; x.fillRect(6 + i * 19, y, 15, 26); } return c; })());
    strip.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(DW, top - DOOR - 0.2), new THREE.MeshBasicMaterial({ map: strip })); sp.position.set(dx, DOOR + 0.2 + (top - DOOR - 0.2) / 2, z + 0.06); sp.rotation.y = Math.PI; g.add(sp);
    box(DW + 0.1, 0.2, 0.3, dx, DOOR + 0.1, z, DARK); for (const sd of [-1, 1]) box(0.12, DOOR, 0.3, dx + sd * (DW / 2 + 0.02), DOOR / 2, z, DARK);
    // stoop: two stone steps and black rails
    for (let k = 0; k < 2; k++) box(DW + 1.2, 0.16, 0.45, dx, 0.08 + (1 - k) * 0.16, z - 0.5 - k * 0.45, STONE);
    for (const sd of [-1, 1]) { box(0.05, 0.9, 0.05, dx + sd * (DW / 2 + 0.5), 0.75, z - 1.3, IRON); box(0.05, 0.05, 1.2, dx + sd * (DW / 2 + 0.5), 1.2, z - 0.75, IRON); }
  }
}
