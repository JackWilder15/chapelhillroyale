// Big Frat Court: the five houses on Fraternity Court all turn their fronts to the court,
// and Sigma Nu gets its real façade (from the photo): red brick, a white two-storey portico of six columns
// carrying a railed balcony, black shutters, arched ground-floor windows, a fanlit centre door, two end chimneys.
import { THREE, toon, textTexture } from './core.js';
import { pointInPoly, addCircle, addSlab, addPoly, addSeg } from './world.js';

export const FRATS = ['Sigma Chi', 'Pi Kappa Alpha', 'Alpha Epsilon Pi', 'Sigma Nu', 'Sigma Alpha Epsilon'];
export const STREET_FRATS = { 'Delta Kappa Epsilon': 'West Cameron Avenue', 'Beta Theta Pi': 'South Columbia Street', 'Abernathy Hall': 'South Columbia Street', 'Lambda Chi Alpha': 'East Franklin Street', 'Alpha Tau Omega': 'East Franklin Street' };

const nearestOn = (pts, x, z) => {
  let best = 1e9, out = pts[0];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), px = ax + ex * t, pz = az + ez * t, d = Math.hypot(px - x, pz - z);
    if (d < best) { best = d; out = [px, pz]; }
  }
  return out;
};

// the wall of b that looks at the court: outward normal toward the nearest bit of road, favouring long walls
export function courtFacade(b, road) {
  let best = null, bs = -1e9;
  for (let i = 0; i < b.p.length; i++) {
    const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 4) continue;
    let nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    const [tx, tz] = nearestOn(road, mx, mz), d = Math.hypot(tx - mx, tz - mz) || 1;
    const sc = ((tx - mx) * nx + (tz - mz) * nz) / d * 10 + Math.min(L, 24) * 0.25 - d * 0.04;
    if (sc > bs) { bs = sc; best = { mx, mz, nx, nz, L, p, q }; }
  }
  return best;
}

// point the houses at the court: their main door goes in the middle of the court-facing wall
export function prepFrats(map) {
  const road = (map.roads.find(r => r.n === 'Fraternity Court') || {}).p;
  if (!road) return null;
  const out = {};
  for (const n of FRATS) {
    const b = map.buildings.find(q => q.n === n); if (!b) continue;
    const F = courtFacade(b, road); if (!F) continue;
    b.e = [[F.mx, F.mz]]; b.frat = F; out[n] = { b, F };
    b._signs = 99; // no building-name sign over the door: the Greek letters on the white entablature say who lives here
  }
  /* houses off the court, each turned to face its own street (the nearest stretch of it) */
  for (const [n, street] of Object.entries(STREET_FRATS)) {
    const b = map.buildings.find(q => q.n === n); if (!b) continue;
    { const st0 = FRAT_STYLES[n] || {}; if (st0.keepPts) b.p = b.p.slice(0, st0.keepPts); } /* drop the little jogs along the front: one straight face, like the real house */
    let cx = 0, cz = 0; for (const [x, z] of b.p) { cx += x; cz += z; } cx /= b.p.length; cz /= b.p.length;
    let best = null, bd = 1e9, rw = 8; for (const r of map.roads) if (r.n === street && r.p.length > 1) { const [px, pz] = nearestOn(r.p, cx, cz), d = Math.hypot(px - cx, pz - cz); if (d < bd) { bd = d; best = r.p; rw = r.w || 8; } }
    if (!best) continue; const F = courtFacade(b, best); if (!F) continue; { const [px, pz] = nearestOn(best, F.mx, F.mz); F.street = Math.hypot(px - F.mx, pz - F.mz); F.roadW = rw; }
    const sty = FRAT_STYLES[n] || {}; b.e = [[F.mx, F.mz]]; b.frat = F; out[n] = { b, F }; if (!sty.keepSign) b._signs = 99; if (sty.h) b.h = sty.h; if (sty.siding) { b.siding = true; b.wallC = sty.wallC; } else if (sty.tanBrick) b.tanBrick = true; else b.wallC ||= sty.wallC || '#8a4230'; /* brick, like the photos (or painted wood siding) */
  }
  return out;
}

export function buildSigmaNu(scene, b, F, windows) {
  const g = new THREE.Group(), H = b.h, L = F.L, ang = Math.atan2(F.nx, F.nz);
  g.position.set(F.mx + F.nx * 0.2, 0, F.mz + F.nz * 0.2); g.rotation.y = ang;
  const WHITE = 0xf6f4ee, SHUT = 0x1d2623, BRICK = 0x8a3f2c;
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); g.add(m); return m; };
  const toW = (lx, lz) => [g.position.x + lx * F.nz + lz * F.nx, g.position.z - lx * F.nx + lz * F.nz];
  // portico: six tall white columns across the middle of the front, a deep entablature, a railed balcony on top
  const PW = Math.min(L * 0.74, 22), colH = Math.min(H * 0.66, 8.4), D = 3.2, top = colH + 0.85;
  for (let k = 0; k < 6; k++) {
    const x = -PW / 2 + 0.5 + k * (PW - 1) / 5;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, colH - 0.5, 20), toon(WHITE)); c.position.set(x, 0.25 + (colH - 0.5) / 2, D); g.add(c);
    box(0.95, 0.25, 0.95, WHITE, x, 0.12, D); box(0.85, 0.22, 0.85, WHITE, x, colH - 0.12, D); // base + capital
    const [wx, wz] = toW(x, D); addCircle(wx, wz, 0.36, colH);
  }
  box(PW + 0.6, 0.85, D + 0.7, WHITE, 0, colH + 0.42, (D + 0.7) / 2 - 0.1);   // entablature / balcony deck
  box(PW + 0.2, 0.12, D + 0.3, 0xd9d4c8, 0, colH - 0.04, D / 2);               // portico ceiling underside
  box(PW + 0.8, 0.18, D + 1.2, 0xa9a49a, 0, 0.09, D / 2 + 0.2);                // front stoop
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.7), new THREE.MeshBasicMaterial({ map: textTexture('ΣΝ', { font: '700 80px Georgia, "Times New Roman", serif', w: 256, h: 112, color: '#1f2733', stroke: null }), transparent: true }));
    s.position.set(0, colH + 0.42, D + 0.62); g.add(s); }
  // balcony railing: white posts + top rail along the front and both sides
  const railY = top, rh = 1.0;
  for (let x = -PW / 2 - 0.2; x <= PW / 2 + 0.2; x += 0.32) box(0.06, rh, 0.06, WHITE, x, railY + rh / 2, D + 0.5);
  box(PW + 0.5, 0.1, 0.14, WHITE, 0, railY + rh, D + 0.5);
  for (const s of [-1, 1]) { for (let z = 0.3; z <= D + 0.5; z += 0.32) box(0.06, rh, 0.06, WHITE, s * (PW / 2 + 0.2), railY + rh / 2, z); box(0.14, 0.1, D + 0.3, WHITE, s * (PW / 2 + 0.2), railY + rh, D / 2 + 0.35); }
  { const c = [toW(-PW / 2 - 0.3, 0), toW(PW / 2 + 0.3, 0), toW(PW / 2 + 0.3, D + 0.6), toW(-PW / 2 - 0.3, D + 0.6)]; addSlab(c, [], top); } // you can stand on the balcony
  // centre door: white surround with side lights and a fanlight in a round-headed arch
  box(0.35, 3.0, 0.25, WHITE, -1.25, 1.5, 0.12); box(0.35, 3.0, 0.25, WHITE, 1.25, 1.5, 0.12);
  { const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.25, 28, 1, false, -Math.PI / 2, Math.PI), toon(WHITE)); arch.position.set(0, 3.0, 0.12); arch.rotation.set(-Math.PI / 2, 0, 0); g.add(arch);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2d3d4a, roughness: 0.1, metalness: 0.5 })); fan.position.set(0, 3.0, 0.26); g.add(fan);
    for (let k = 1; k < 6; k++) { const a = k / 6 * Math.PI, r = box(0.04, 1.0, 0.03, WHITE, Math.cos(a) * 0.5, 3.0 + Math.sin(a) * 0.5, 0.28); r.rotation.z = a - Math.PI / 2; } }
  // black shutters beside every real (breakable) window on this front, and round arched heads on the ground floor
  const ex = F.nz, ez = -F.nx;
  for (const wd of windows) {
    const mx = (wd.ax + wd.bx) / 2, mz = (wd.az + wd.bz) / 2, dx = mx - F.mx, dz = mz - F.mz;
    if (Math.abs(dx * F.nx + dz * F.nz) > 0.6 || Math.abs(dx * ex + dz * ez) > L / 2) continue;
    const lx = dx * ex + dz * ez, w = Math.hypot(wd.bx - wd.ax, wd.bz - wd.az), h = wd.y1 - wd.y0, cy = (wd.y0 + wd.y1) / 2;
    for (const s of [-1, 1]) box(Math.min(0.62, w * 0.42), h + 0.1, 0.08, SHUT, lx + s * (w / 2 + Math.min(0.62, w * 0.42) / 2 + 0.06), cy, 0.08);
    if (wd.y0 < 3) {
      const r = w / 2 + 0.18, a = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.14, 24, 1, false, -Math.PI / 2, Math.PI), toon(WHITE)); a.rotation.set(-Math.PI / 2, 0, 0); a.position.set(lx, wd.y1 + 0.02, 0.1); g.add(a);
      const t = new THREE.Mesh(new THREE.CircleGeometry(r - 0.16, 20, 0, Math.PI), toon(0xfbfaf5)); t.position.set(lx, wd.y1 + 0.02, 0.18); g.add(t);
    }
  }
  // white cornice band and two brick chimneys at the ends
  box(L + 0.4, 0.55, 0.6, WHITE, 0, H - 0.1, 0.1);
  for (const s of [-1, 1]) { box(1.4, 2.6, 1.1, BRICK, s * (L / 2 - 1.2), H + 1.1, -3.2); box(1.6, 0.25, 1.3, 0x6e3324, s * (L / 2 - 1.2), H + 2.45, -3.2); }
  g.traverse(m => { if (m.isMesh) { m.receiveShadow = true; m.castShadow = true; } });
  scene.add(g);
}

/* the other court houses from the user's photos, one builder with a style each:
   SAE — Georgian red brick, a one-bay white portico (two columns, lettered ΣΑΕ) under a railed balcony, black shutters,
         a side porch with a balcony, a dentil cornice, one dormer and a chimney, wood benches on the front deck, stone wall
   AEPi — a full-width one-storey porch of white columns lettered ΑΕΠ, a light-blue door, three dormers, wide grey steps
   Pike — a slate hip roof with three dormers and two chimneys, a small two-column porch, arched ground-floor windows, stone wall */
export const FRAT_STYLES = {
  'Sigma Alpha Epsilon': { letters: 'ΣΑΕ', portico: { w: 4.2, cols: 2, d: 2.6, balcony: true }, sidePorch: true, dormers: 1, chimneys: 1, shutters: true, door: 0x2d2a28, benches: true, wall: true },
  'Alpha Epsilon Pi': { letters: 'ΑΕΠ', fullPorch: true, dormers: 3, chimneys: 0, shutters: false, door: 0x8fc0e0, benches: false, steps: false, wall: true, doorUp: 0.9 },
  'Sigma Chi': { letters: 'ΣΧ', tallPortico: true, dormers: 0, chimneys: 2, shutters: false, door: 0xf6f4ee, benches: true, lowRoof: true },
  /* DKE: a two-storey portico of four white columns under a pediment, D·K·E on the frieze, a railed balcony over a fanlit door,
     a dark slate roof with three arched dormers, a white side porch, benches either side of the walk */
  'Delta Kappa Epsilon': { letters: 'D·K·E', tallPortico: { cols: 4, wf: 0.36, pediment: true, balcony: true }, sidePorch: true, dormers: 3, archDormers: true, chimneys: 1, shutters: false, door: 0xf6f4ee, benches: true },
  /* Beta Theta Pi: a long two-storey portico of six white columns with a railed roof deck, ΒΘΠ over the middle, black shutters,
     a row of five dormers on a slate roof, two chimneys */
  'Beta Theta Pi': { letters: 'ΒΘΠ', tallPortico: { cols: 6, wf: 0.78, roofRail: true }, dormers: 5, chimneys: 2, shutters: true, door: 0xf6f4ee, benches: false },
  /* Abernathy Hall (from S Columbia St): pale tan brick, a small white entrance porch carrying a railed balcony, a slate hip roof with
     two chimneys, and a low fieldstone wall with square stone pillars along the walk; it keeps its ordinary name sign */
  'Abernathy Hall': { letters: '', portico: { w: 4.8, cols: 4, d: 2.4, balcony: true }, dormers: 0, chimneys: 2, shutters: false, door: 0xf6f4ee, benches: false, stoneWall: true, keepSign: true, tanBrick: true },
  /* Lambda Chi Alpha (from E Franklin St): a two-storey house in pale blue wood siding, a full-width front porch of square white posts with a white
     railing under a grey porch roof (the name in plain serif on the beam), a centre front gable with three windows (the middle one arched), dark shutters,
     two brick chimneys, white benches in the yard, a brick walk through a low fieldstone wall at the sidewalk */
  'Lambda Chi Alpha': { letters: 'Lambda Chi Alpha', siding: true, wallC: '#a9c3de', h: 8.4, porch: { cols: 6, d: 3.2, deck: 0.45 }, gable: true, dormers: 0, chimneys: 2, shutters: true, door: 0x2b3136, doorUp: 0.45, benches: true, benchC: 0xf6f4ee, stoneWall: { pillars: false, z: 'street' }, path: true },
  /* Alpha Tau Omega (from E Franklin St): Tudor. Red brick, a half-timbered front gable at each end (white render, dark brown timbers, steep),
     a rubble-stone centre with battlements, a taller crenellated bit over a round-arched entry in pale stone with ΑΤΩ carved above it,
     a steep brown roof, one brick chimney, wooden benches, a flagstone walk through a low fieldstone wall with stone posts at the gap */
  'Alpha Tau Omega': { letters: 'ΑΤΩ', h: 7.8, keepPts: 8, tudor: { gable: 6.8, tower: 2.1 }, roof: { over: 0.5, inset: 5.5, rise: 4.4, color: 0x8b7869, brackets: false }, chimneys: 1, chimneyX: 0.12, shutters: false, door: 0x3a2c22, benches: true, stoneWall: { pillars: false, z: 'street', gate: true }, path: 'flag', noCornice: true, archDoor: true, sillC: 0x9a948a },
  'Pi Kappa Alpha': { letters: 'ΠΚΑ', portico: { w: 3.6, cols: 2, d: 2.2, balcony: false }, dormers: 3, chimneys: 2, shutters: true, arches: true, door: 0x1d2623, benches: true, wall: true },
};
export function buildFratHouse(scene, b, F, windows, st, { addRealWindow, hipRoofPoly }) {
  const g = new THREE.Group(), H = b.h, L = F.L, ang = Math.atan2(F.nx, F.nz);
  g.position.set(F.mx + F.nx * 0.2, 0, F.mz + F.nz * 0.2); g.rotation.y = ang;
  const WHITE = 0xf6f4ee, SHUT = 0x1d2623, BRICK = 0x8a3f2c, WOOD = 0x6b4a33, STONE = 0xa59a86;
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); g.add(m); return m; };
  const toW = (lx, lz) => [g.position.x + lx * F.nz + lz * F.nx, g.position.z - lx * F.nx + lz * F.nz];
  const col = (x, z, h) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, h - 0.4, 16), toon(WHITE)); c.position.set(x, 0.2 + (h - 0.4) / 2 + 0.25, z); g.add(c); box(0.6, 0.2, 0.6, WHITE, x, 0.35, z); box(0.55, 0.2, 0.55, WHITE, x, h + 0.15, z); const [wx, wz] = toW(x, z); addCircle(wx, wz, 0.26, h + 0.3); };
  const rail = (x0, x1, z0, z1, y) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 0.3)); for (let k = 0; k <= n; k++) box(0.06, 0.9, 0.06, WHITE, x0 + (x1 - x0) * k / n, y + 0.45, z0 + (z1 - z0) * k / n); const r = box(len + 0.1, 0.09, 0.12, WHITE, (x0 + x1) / 2, y + 0.92, (z0 + z1) / 2); r.rotation.y = -Math.atan2(z1 - z0, x1 - x0); };
  const letters = (txt, y, z, w = 1.8, h = 0.6) => { if (!txt) return; const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTexture(txt, { font: '700 80px Georgia, "Times New Roman", serif', w: txt.length > 6 ? 1024 : 256, h: 96, color: '#1f2733', stroke: null }), transparent: true })); s.position.set(0, y, z); g.add(s); };
  const slab = (x0, x1, z0, z1, y) => addSlab([toW(x0, z0), toW(x1, z0), toW(x1, z1), toW(x0, z1)], [], y);
  const solid = (x0, x1, z0, z1, y0, y1) => addPoly([toW(x0, z0), toW(x1, z0), toW(x1, z1), toW(x0, z1)], y1, { y0 }); /* a block you can't walk or jump into */
  const PH = 3.6; // porch / first-floor height
  const gableRoof = (w, ph, depth, y, zFront, color) => { /* two sloping roof slabs over a front gable, open at the front so its face shows */
    const o = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.4, -0.14), new THREE.Vector2(w / 2 + 0.4, -0.14), new THREE.Vector2(0, ph + 0.32)]);
    o.holes.push(new THREE.Path([new THREE.Vector2(-w / 2 + 0.02, -0.04), new THREE.Vector2(0, ph - 0.03), new THREE.Vector2(w / 2 - 0.02, -0.04)]));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(o, { depth, bevelEnabled: false }), toon(color)); m.position.set(0, y, zFront - depth); g.add(m); return m; };
  const tex = (draw, W, Hh, px = 64) => { try { const c = document.createElement('canvas'); c.width = Math.max(8, Math.round(W * px)); c.height = Math.max(8, Math.round(Hh * px)); const x = c.getContext('2d'); draw(x, c.width / W, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; } catch (e) { return null; } };
  if (st.portico) { const { w, cols, d, balcony } = st.portico;
    for (const x of cols === 2 ? [-w / 2 + 0.3, w / 2 - 0.3] : [-w / 2 + 0.3, -w / 6, w / 6, w / 2 - 0.3]) col(x, d, PH);
    box(w + 0.5, 0.7, d + 0.5, WHITE, 0, PH + 0.6, d / 2); box(w + 0.8, 0.2, d + 1, 0xb5b0a6, 0, 0.1, d / 2 + 0.2); letters(st.letters, PH + 0.6, d + 0.27);
    if (balcony) { rail(-w / 2 - 0.1, w / 2 + 0.1, d + 0.2, d + 0.2, PH + 0.95); rail(-w / 2 - 0.1, -w / 2 - 0.1, 0.2, d + 0.2, PH + 0.95); rail(w / 2 + 0.1, w / 2 + 0.1, 0.2, d + 0.2, PH + 0.95); slab(-w / 2 - 0.2, w / 2 + 0.2, 0, d + 0.3, PH + 0.95); }
    else { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, (w + 0.8) / 1.4, 0.9, 4, 1), toon(0x4c5560)); r.rotation.y = Math.PI / 4; r.scale.set(1, 1, (d + 0.8) / (w + 0.8)); r.position.set(0, PH + 1.4, d / 2); g.add(r); } }
  if (st.fullPorch) { // AEPi: a raised porch along the whole front under a flat white roof, a deeper centre portico lettered ΑΕΠ
    const w = L + 0.6, d = 3.0, DK = 0.9, pw = 5.6, pd = d + 0.9;
    box(w, DK, d, 0xb9b5ad, 0, DK / 2, d / 2); solid(-w / 2, w / 2, 0, d, 0, DK);                            // the deck: solid, climbed by the steps
    for (const x of [-w / 2 + 0.35, -w / 4, w / 4, w / 2 - 0.35]) { col(x, d - 0.3, PH + DK); }               // porch columns
    for (const x of [-pw / 2 + 0.35, pw / 2 - 0.35]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, PH + 0.3, 18), toon(WHITE)); c.position.set(x, DK + (PH + 0.3) / 2 - 0.1, pd - 0.3); g.add(c); const [wx, wz] = toW(x, pd - 0.3); addCircle(wx, wz, 0.36, PH + DK + 0.4); box(0.7, 0.2, 0.7, WHITE, x, DK + 0.1, pd - 0.3); box(0.7, 0.22, 0.7, WHITE, x, DK + PH + 0.1, pd - 0.3); }
    box(w + 0.3, 0.55, d + 0.3, WHITE, 0, DK + PH + 0.45, d / 2);                                              // long flat porch roof
    box(pw + 0.5, 0.95, pd + 0.4, WHITE, 0, DK + PH + 0.55, pd / 2);                                           // taller centre entablature
    box(pw + 0.7, 0.15, pd + 0.6, WHITE, 0, DK + PH + 1.08, pd / 2);
    letters(st.letters, DK + PH + 0.6, pd + 0.42, 1.9); solid(-w / 2 - 0.15, w / 2 + 0.15, -0.1, d + 0.15, DK + PH + 0.17, DK + PH + 0.73); solid(-pw / 2 - 0.25, pw / 2 + 0.25, d, pd + 0.2, DK + PH + 0.07, DK + PH + 1.15); /* porch roofs: solid from below and the sides */
    for (let k = 0; k < 5; k++) { box(pw - 0.4 - k * 0.05, 0.18, 0.42, 0xb9b5ad, 0, DK - 0.09 - k * 0.18, d + 0.21 + k * 0.42); const sw = (pw - 0.4 - k * 0.05) / 2; solid(-sw, sw, d + k * 0.42, d + 0.42 + k * 0.42, 0, DK - k * 0.18); } // steps down from the deck, each one walkable
    for (const sx of [-1, 1]) { box(0.6, DK + 0.2, 2.3, 0x9fa3a6, sx * (pw / 2 - 0.1), (DK + 0.2) / 2, d + 1.15); const [wx, wz] = toW(sx * (pw / 2 - 0.1), d + 1.15); addCircle(wx, wz, 0.5, DK + 0.2); } // grey cheek walls
    for (const sx of [-1, 1]) { const bx = sx * (pw / 2 + 2.6); box(3.4, 0.12, 0.9, WOOD, bx, DK + 0.75, 1.3); box(3.4, 0.7, 0.1, WOOD, bx, DK + 1.15, 0.85); for (const e of [-1.5, 1.5]) box(0.12, 0.75, 0.8, WOOD, bx + e, DK + 0.37, 1.3); } }
  if (st.tallPortico) { const tp = typeof st.tallPortico === 'object' ? st.tallPortico : {}, nc = tp.cols || 4, w = Math.min(L * (tp.wf || 0.42), nc > 4 ? 20 : 11), d = 3.2, CH = H - 0.6; // two-storey portico: tall columns to the cornice
    for (let k = 0; k < nc; k++) col(-w / 2 + 0.3 + k * (w - 0.6) / (nc - 1), d, CH); for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) box(0.5, CH, 0.3, WHITE, x, CH / 2, 0.2); // pilasters
    box(w + 0.6, 0.9, d + 0.6, WHITE, 0, CH + 0.55, d / 2); box(w + 1, 0.3, d + 1.2, 0xb5b0a6, 0, 0.15, d / 2 + 0.3);
    letters(st.letters, CH + 0.55, d + 0.32, st.letters.length > 3 ? 2.4 : 1.8); slab(-w / 2 - 0.3, w / 2 + 0.3, 0, d + 0.3, CH + 1.0);
    if (tp.pediment) { /* a white triangular gable over the columns, its face set back a touch, with a cornice along its sloping edges */
      const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.4, 0), new THREE.Vector2(w / 2 + 0.4, 0), new THREE.Vector2(0, Math.min(2.6, w * 0.28))]);
      const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d + 0.7, bevelEnabled: false }), toon(WHITE)); ped.position.set(0, CH + 1.0, -0.1); g.add(ped);
      const tri = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2 + 0.2, 0.25), new THREE.Vector2(w / 2 - 0.2, 0.25), new THREE.Vector2(0, Math.min(2.6, w * 0.28) - 0.35)])), toon(0xe9e6de)); tri.position.set(0, CH + 1.0, d + 0.61); g.add(tri);
      const roofP = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2 - 0.6, -0.05), new THREE.Vector2(w / 2 + 0.6, -0.05), new THREE.Vector2(0, Math.min(2.6, w * 0.28) + 0.2)]), { depth: d + 0.9, bevelEnabled: false }), toon(0x3d4650));
      roofP.position.set(0, CH + 1.05, -0.2); roofP.scale.set(1, 1, 1); g.add(roofP); ped.position.z = -0.05; }
    if (tp.balcony) { /* a small railed balcony on the second floor between the middle columns, over the door */
      const bw = 3.4, by = PH + 0.15; box(bw, 0.22, 1.3, WHITE, 0, by, 0.65); rail(-bw / 2, bw / 2, 1.25, 1.25, by + 0.1); rail(-bw / 2, -bw / 2, 0.05, 1.25, by + 0.1); rail(bw / 2, bw / 2, 0.05, 1.25, by + 0.1); slab(-bw / 2, bw / 2, 0, 1.3, by + 0.11); }
    if (tp.roofRail) { /* a railing round the flat portico roof */ const y = CH + 1.0; rail(-w / 2 - 0.2, w / 2 + 0.2, d + 0.2, d + 0.2, y); rail(-w / 2 - 0.2, -w / 2 - 0.2, 0, d + 0.2, y); rail(w / 2 + 0.2, w / 2 + 0.2, 0, d + 0.2, y); }
    for (let k = 0; k < 3; k++) box(3.2, 0.18, 0.45, 0xa8a49b, 0, 0.09 + k * 0.18, d + 1.1 + (2 - k) * 0.45); }
  if (st.porch) { /* a full-width front porch: low solid deck, square white posts, a railing between them (open in the middle for the steps), a grey roof sloping off the house */
    const { cols: nc = 6, d = 3.2, deck: DK = 0.45 } = st.porch, w = L + 0.6, RY = PH + 0.15, xs = [];
    for (let k = 0; k < nc; k++) xs.push(-w / 2 + 0.25 + k * (w - 0.5) / (nc - 1));
    box(w, DK, d, 0xc9c4ba, 0, DK / 2, d / 2); solid(-w / 2, w / 2, 0, d, 0, DK);                                     /* the deck */
    box(w + 0.1, 0.12, d + 0.1, WHITE, 0, DK + 0.06 - 0.12, d / 2 + 0.05);                                            /* white edge board */
    for (const x of xs) { box(0.3, RY - DK, 0.3, WHITE, x, (DK + RY) / 2, d - 0.2); box(0.42, 0.16, 0.42, WHITE, x, DK + 0.08, d - 0.2); const [wx, wz] = toW(x, d - 0.2); addCircle(wx, wz, 0.22, RY); }
    box(w + 0.2, 0.42, 0.26, WHITE, 0, RY + 0.12, d - 0.2);                                                            /* the beam on the posts */
    letters(st.letters, RY + 0.12, d - 0.06, 3.9, 0.37);
    box(w, 0.06, d, WHITE, 0, RY - 0.06, d / 2);                                                                       /* white porch ceiling */
    { const run = d + 0.45, drop = 0.6, len = Math.hypot(run, drop), r = box(w + 0.5, 0.14, len, 0x4f5862, 0, RY + 0.4 + drop / 2, run / 2 - 0.05); r.rotation.x = Math.atan2(drop, run);
      box(w + 0.5, 0.16, 0.12, WHITE, 0, RY + 0.36, run - 0.05); solid(-w / 2 - 0.25, w / 2 + 0.25, -0.1, run, RY - 0.1, RY + 0.55); } /* roof: solid from below and the sides */
    const gap = Math.floor((nc - 1) / 2);                                                                              /* the middle span is the way in */
    for (let k = 0; k + 1 < nc; k++) { if (k === gap) continue; const a = xs[k] + 0.18, c = xs[k + 1] - 0.18; rail(a, c, d - 0.2, d - 0.2, DK); const [ax, az] = toW(a, d - 0.2), [bx, bz] = toW(c, d - 0.2); addSeg(ax, az, bx, bz, DK, DK + 0.95, 0.08); }
    for (const sx of [-1, 1]) { const x = sx * (w / 2 - 0.25); rail(x, x, 0.25, d - 0.38, DK); const [ax, az] = toW(x, 0.25), [bx, bz] = toW(x, d - 0.38); addSeg(ax, az, bx, bz, DK, DK + 0.95, 0.08); }
    const sw = xs[gap + 1] - xs[gap] - 0.5;                                                                            /* steps down the front, each one walkable, brick piers either side */
    for (let k = 0; k < 3; k++) { const y1 = DK - (k + 1) * DK / 3 + DK / 3; box(sw, y1, 0.36, 0xb9b5ad, 0, y1 / 2, d + 0.18 + k * 0.36); solid(-sw / 2, sw / 2, d + k * 0.36, d + 0.36 + k * 0.36, 0, y1); }
    for (const sx of [-1, 1]) { const x = sx * (sw / 2 + 0.25); box(0.45, DK + 0.25, 1.2, BRICK, x, (DK + 0.25) / 2, d + 0.6); const [wx, wz] = toW(x, d + 0.6); addCircle(wx, wz, 0.32, DK + 0.25); } }
  if (st.gable) { /* a cross gable centred on the front slope: siding face with white trim, a grey gable roof, three real windows (the middle one taller, under a white arch) */
    const gw = 5.2, gd = 3.4, gh = 1.7, ph = 1.45, blue = new THREE.Color(b.wallC || '#ffffff').getHex();
    box(gw, gh + 0.1, gd, blue, 0, H + gh / 2 - 0.05, -gd / 2 + 0.1);
    const tri = new THREE.Shape([new THREE.Vector2(-gw / 2, 0), new THREE.Vector2(gw / 2, 0), new THREE.Vector2(0, ph)]);
    const face = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: gd, bevelEnabled: false }), toon(blue)); face.position.set(0, H + gh, -gd + 0.1); g.add(face);
    gableRoof(gw, ph, gd + 0.35, H + gh, 0.45, 0x4f5862);
    box(gw + 0.3, 0.2, 0.2, WHITE, 0, H + gh, 0.2);                                                                    /* white trim across the gable foot */
    for (const sx of [-1, 1]) { const t = box(Math.hypot(gw / 2 + 0.3, ph) , 0.16, 0.2, WHITE, sx * (gw / 4 + 0.08), H + gh + ph / 2 + 0.05, 0.3); t.rotation.z = -sx * Math.atan2(ph, gw / 2 + 0.3); }
    for (const [x0, x1, y0, y1] of [[-1.85, -1.15, 0.35, 1.3], [-0.5, 0.5, 0.35, 1.55], [1.15, 1.85, 0.35, 1.3]]) {
      const [ax, az] = toW(x0, 0.12), [bx, bz] = toW(x1, 0.12); addRealWindow(scene, ax, az, bx, bz, H + y0, H + y1, { backing: true, nx: F.nx, nz: F.nz });
      box(x1 - x0 + 0.3, 0.12, 0.14, WHITE, (x0 + x1) / 2, H + y0 - 0.06, 0.16); }
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 18, 1, false, -Math.PI / 2, Math.PI), toon(WHITE)); a.rotation.set(-Math.PI / 2, 0, 0); a.position.set(0, H + 1.58, 0.15); g.add(a);
    solid(-gw / 2, gw / 2, -gd + 0.1, 0.1, H - 0.1, H + gh + ph * 0.6); }
  if (st.tudor) { /* Tudor front: half-timbered gables at the ends, a rubble-stone middle with battlements and an arched entry */
    const T = st.tudor, gw = T.gable || 6.8, tw = T.tower || 2.1, SD = 0.75, Z0 = -0.15, DW = 1.3, AR = 2.4, ex = F.nz, ez = -F.nx;
    const fw = []; for (const wd of windows) { const mx = (wd.ax + wd.bx) / 2, mz = (wd.az + wd.bz) / 2, dx = mx - F.mx, dz = mz - F.mz;
      if (Math.abs(dx * F.nx + dz * F.nz) > 0.6) continue; const lx = dx * ex + dz * ez, w = Math.hypot(wd.bx - wd.ax, wd.bz - wd.az); if (Math.abs(lx) > L / 2) continue; fw.push({ x0: lx - w / 2, x1: lx + w / 2, y0: wd.y0, y1: wd.y1 }); }
    let sx0 = -L / 2 + gw, sx1 = L / 2 - gw;                                       /* never cut a real window in half: the stone takes it whole */
    for (const w of fw) { if (w.x0 < sx0 && w.x1 > sx0) sx0 = w.x0 - 0.3; if (w.x0 < sx1 && w.x1 > sx1) sx1 = w.x1 + 0.3; }
    const TOP = H + 0.8, TT = H + 1.8, inDoor = (w) => w.x1 > -DW - 0.3 && w.x0 < DW + 0.3 && w.y0 < AR + DW + 0.3;
    const holes = fw.filter(w => w.x0 > sx0 + 0.15 && w.x1 < sx1 - 0.15 && !inDoor(w) && w.y1 < (Math.abs((w.x0 + w.x1) / 2) < tw ? TT : TOP) - 0.15);
    /* the rubble stone */
    const stoneMap = tex((x, k, cw, ch) => { let q = 7; const rr = () => (q = (q * 16807) % 2147483647) / 2147483647; x.fillStyle = '#5d5953'; x.fillRect(0, 0, cw, ch);
      const cs = ['#8f8a80', '#a39a88', '#7c776f', '#b5ab96', '#6c675f', '#9c8f7a', '#857f76', '#a8a297']; const rh = ch / 14;
      for (let r = 0; r < 14; r++) { let xx = -rr() * 30; while (xx < cw) { const w = rh * (1.2 + rr() * 2.2); x.fillStyle = cs[(rr() * cs.length) | 0]; x.fillRect(xx + 2, r * rh + 2 + rr() * 2, w - 4, rh - 4 - rr() * 3); xx += w; } } }, 2.5, 2.5, 100);
    if (stoneMap) { stoneMap.wrapS = stoneMap.wrapT = THREE.RepeatWrapping; stoneMap.repeat.set(0.4, 0.4); }
    const SM = toon(0xffffff, stoneMap ? { map: stoneMap } : {}), LIME = 0xd9d1c1;
    const sh = new THREE.Shape(); sh.moveTo(sx0, 0); sh.lineTo(-DW, 0); sh.lineTo(-DW, AR); sh.absarc(0, AR, DW, Math.PI, 0, true); sh.lineTo(DW, 0); sh.lineTo(sx1, 0); sh.lineTo(sx1, TOP); sh.lineTo(tw, TOP); sh.lineTo(tw, TT); sh.lineTo(-tw, TT); sh.lineTo(-tw, TOP); sh.lineTo(sx0, TOP); sh.lineTo(sx0, 0);
    for (const w of holes) sh.holes.push(new THREE.Path([new THREE.Vector2(w.x0, w.y0), new THREE.Vector2(w.x0, w.y1), new THREE.Vector2(w.x1, w.y1), new THREE.Vector2(w.x1, w.y0)]));
    const sm = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: SD, bevelEnabled: false, curveSegments: 16 }), SM); sm.position.z = Z0; g.add(sm);
    const merlons = (a, c, y) => { for (let x = a + 0.3; x < c - 0.25; x += 1.15) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, SD), SM); m.position.set(x + 0.3, y + 0.275, Z0 + SD / 2); g.add(m); } };
    merlons(sx0, -tw, TOP); merlons(tw, sx1, TOP); merlons(-tw, tw, TT);
    /* solid where the stone is: a grid over the face, open at the windows and the doorway, stacked into columns */
    { const xs = [...new Set([sx0, sx1, -DW, DW, -tw, tw, ...holes.flatMap(w => [w.x0, w.x1])])].filter(x => x >= sx0 && x <= sx1).sort((a, c) => a - c);
      const ys = [...new Set([0, AR + DW, TOP, TT, ...holes.flatMap(w => [w.y0, w.y1])])].sort((a, c) => a - c);
      for (let i = 0; i + 1 < xs.length; i++) { const cx = (xs[i] + xs[i + 1]) / 2; let run = null;
        for (let j = 0; j + 1 < ys.length; j++) { const cy = (ys[j] + ys[j + 1]) / 2;
          const on = cy < (Math.abs(cx) < tw ? TT : TOP) && !(Math.abs(cx) < DW && cy < AR + DW) && !holes.some(w => cx > w.x0 && cx < w.x1 && cy > w.y0 && cy < w.y1);
          if (on) { if (!run) run = [ys[j], ys[j + 1]]; else run[1] = ys[j + 1]; } else if (run) { solid(xs[i], xs[i + 1], Z0, Z0 + SD, run[0], run[1]); run = null; } }
        if (run) solid(xs[i], xs[i + 1], Z0, Z0 + SD, run[0], run[1]); } }
    /* the entry: pale stone jambs and arch ring, a carved panel above with the letters */
    const fz = Z0 + SD + 0.02;
    for (const sx of [-1, 1]) box(0.34, AR, 0.08, LIME, sx * (DW + 0.17), AR / 2, fz);
    { const ring = new THREE.Mesh(new THREE.RingGeometry(DW, DW + 0.34, 24, 1, 0, Math.PI), toon(LIME)); ring.position.set(0, AR, fz + 0.03); g.add(ring); }
    { let top = AR + DW + 1.55; for (const w of holes) if (w.x1 > -1.3 && w.x0 < 1.3 && w.y0 > AR + DW) top = Math.min(top, w.y0 - 0.15);
      const bot = AR + DW + 0.45; if (top - bot > 0.5) { box(2.3, top - bot, 0.1, LIME, 0, (top + bot) / 2, fz + 0.02); box(2.6, 0.14, 0.22, LIME, 0, top + 0.07, fz + 0.06); letters(st.letters, (top + bot) / 2, fz + 0.08, 1.4, Math.min(0.55, top - bot - 0.1)); } }
    /* half timbering: white render and dark brown timbers on each end's upper storey and its steep front gable, the real windows left open */
    const ph = Math.min(4.2, gw * 0.62), TIM = '#4b3527', REND = '#f1ece2';
    for (const side of [-1, 1]) {
      const a = side < 0 ? -L / 2 : sx1, c = side < 0 ? sx0 : L / 2, ww = c - a, mid = (a + c) / 2, own = fw.filter(w => w.x0 >= a - 0.05 && w.x1 <= c + 0.05 && w.y1 > PH + 0.2);
      const up = tex((x, k, cw, ch) => { x.fillStyle = REND; x.fillRect(0, 0, cw, ch); x.fillStyle = TIM; const t = 0.2 * k, Y = (y) => ch - (y - PH) * k, X = (xx) => (xx - a) * k;
        x.fillRect(0, 0, cw, t); x.fillRect(0, ch - t, cw, t); x.fillRect(0, 0, t, ch); x.fillRect(cw - t, 0, t, ch);
        const n = Math.max(2, Math.round(ww / 1.15)); for (let i = 1; i < n; i++) x.fillRect(i * cw / n - t / 2, 0, t, ch);
        x.fillRect(0, ch * 0.52, cw, t * 0.8);
        x.strokeStyle = TIM; x.lineWidth = t * 0.8; x.beginPath(); x.moveTo(0, ch); x.lineTo(cw / n, ch * 0.52); x.moveTo(cw, ch); x.lineTo(cw - cw / n, ch * 0.52); x.stroke();
        for (const w of own) { const f = 0.16 * k; x.fillStyle = TIM; x.fillRect(X(w.x0) - f, Y(w.y1) - f, (w.x1 - w.x0) * k + 2 * f, (w.y1 - w.y0) * k + 2 * f); x.clearRect(X(w.x0), Y(w.y1), (w.x1 - w.x0) * k, (w.y1 - w.y0) * k); } }, ww, H - PH, 64);
      if (up) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(ww, H - PH), toon(0xffffff, { map: up, alphaTest: 0.5, transparent: false })); pl.position.set(mid, (PH + H) / 2, 0.03); g.add(pl); }
      box(ww + 0.1, 0.22, 0.2, 0x5a4030, mid, PH - 0.02, 0.08);                                          /* the jettied sill beam under the timbering */
      /* the gable: a solid wedge into the roof, its timbered face, a steep brown roof shell, a real window near the top */
      const gd = 5.2, tri = new THREE.Shape([new THREE.Vector2(-ww / 2, 0), new THREE.Vector2(ww / 2, 0), new THREE.Vector2(0, ph)]);
      const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: gd, bevelEnabled: false }), toon(0xefe9de)); wedge.position.set(mid, H, -gd); g.add(wedge);
      const wy0 = H + ph * 0.3, wy1 = Math.min(H + ph * 0.3 + 1.1, H + ph * 0.62), wx = Math.min(0.45, ww * 0.08);
      const face = tex((x, k, cw, ch) => { const t = 0.2 * k, Y = (y) => ch - y * k, X = (xx) => (xx + ww / 2) * k;
        x.beginPath(); x.moveTo(0, ch); x.lineTo(cw, ch); x.lineTo(cw / 2, 0); x.closePath(); x.fillStyle = REND; x.fill(); x.lineWidth = t * 1.6; x.strokeStyle = TIM; x.stroke();
        x.fillStyle = TIM; x.fillRect(cw / 2 - t / 2, Y(ph * 0.28) - 0, t, ph * 0.28 * k); x.fillRect(cw / 2 - t / 2, 0, t, Y(wy1 - H) - t);
        x.fillRect(0, Y(ph * 0.28), cw, t * 0.8); for (const fx of [-0.3, 0.3]) { const xx = X(fx * ww), yy = (1 - Math.abs(fx) * 2) * ph; x.fillRect(xx - t / 2, Y(yy), t, (yy - ph * 0.28) * k); }
        const f = 0.16 * k; x.fillRect(X(-wx) - f, Y(wy1 - H) - f, 2 * wx * k + 2 * f, (wy1 - wy0) * k + 2 * f); x.clearRect(X(-wx), Y(wy1 - H), 2 * wx * k, (wy1 - wy0) * k); }, ww, ph, 64);
      if (face) { const fm = new THREE.Mesh(new THREE.ShapeGeometry(tri), toon(0xffffff, { map: face, alphaTest: 0.5 })); face.repeat.set(1 / ww, 1 / ph); face.offset.set(0.5, 0); fm.position.set(mid, H, 0.05); g.add(fm); }
      { const [ax, az] = toW(mid - wx, 0.02), [bx, bz] = toW(mid + wx, 0.02); addRealWindow(scene, ax, az, bx, bz, wy0, wy1, { backing: true, nx: F.nx, nz: F.nz }); }
      gableRoof(ww, ph, gd + 0.45, H, 0.45, 0x8b7869);
      for (const sx of [-1, 1]) { const len = Math.hypot(ww / 2 + 0.4, ph + 0.46), bb = box(len, 0.24, 0.12, 0x4b3527, mid + sx * (ww / 4 + 0.1), H + ph / 2 + 0.09, 0.5); bb.rotation.z = -sx * Math.atan2(ph + 0.46, ww / 2 + 0.4); } /* dark bargeboards */
      solid(mid - ww / 2, mid + ww / 2, -gd, 0.05, H - 0.1, H + ph * 0.55); } }
  if (st.sidePorch) { const x0 = -L / 2 - 3.2, d = 3.0; for (const z of [0.4, d]) col(x0 + 0.3, z, PH); box(3.4, 0.5, d + 0.6, WHITE, -L / 2 - 1.5, PH + 0.5, d / 2); rail(x0, -L / 2, d + 0.25, d + 0.25, PH + 0.75); rail(x0, x0, 0, d + 0.25, PH + 0.75); slab(x0 - 0.1, -L / 2, -0.2, d + 0.35, PH + 0.75); }
  // door with a white surround and fanlight
  if (!st.archDoor) { const u = st.doorUp || 0; /* an open doorway: a white frame round the real opening (no door panel in the way), the door colour on the frame's inner edge */
    for (const sx of [-1, 1]) { box(0.32, 3.0 - u, 0.3, WHITE, sx * 1.36, u + (3.0 - u) / 2, 0.1); box(0.06, 3.0 - u - 0.1, 0.32, st.door, sx * 1.19, u + (3.0 - u) / 2, 0.1); }
    box(3.05, 0.42, 0.3, WHITE, 0, 3.2, 0.1);
    if (!st.doorUp) { const fan = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20, 0, Math.PI), toon(0xfdf6dc)); fan.position.set(0, 3.41, 0.26); g.add(fan); } }
  // shutters / arched heads on the real windows of this front
  const ex = F.nz, ez = -F.nx;
  for (const wd of windows) { const mx = (wd.ax + wd.bx) / 2, mz = (wd.az + wd.bz) / 2, dx = mx - F.mx, dz = mz - F.mz;
    if (Math.abs(dx * F.nx + dz * F.nz) > 0.6 || Math.abs(dx * ex + dz * ez) > L / 2) continue;
    const lx = dx * ex + dz * ez, w = Math.hypot(wd.bx - wd.ax, wd.bz - wd.az), h = wd.y1 - wd.y0, cy = (wd.y0 + wd.y1) / 2;
    if (st.shutters) for (const s of [-1, 1]) box(Math.min(0.55, w * 0.4), h + 0.1, 0.08, SHUT, lx + s * (w / 2 + Math.min(0.55, w * 0.4) / 2 + 0.06), cy, 0.08);
    box(w + 0.3, 0.14, 0.14, st.sillC || WHITE, lx, wd.y0 - 0.08, 0.1); // white sill
    if (st.arches && wd.y0 < 3) { const r = w / 2 + 0.15, a = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 20, 1, false, -Math.PI / 2, Math.PI), toon(WHITE)); a.rotation.set(-Math.PI / 2, 0, 0); a.position.set(lx, wd.y1 + 0.02, 0.1); g.add(a); } }
  // white dentil cornice
  if (!st.noCornice) { box(L + 0.5, 0.45, 0.55, WHITE, 0, H - 0.15, 0.1); for (let x = -L / 2; x <= L / 2; x += 0.45) box(0.18, 0.18, 0.12, WHITE, x, H - 0.48, 0.38); }
  // roof: slate hip over the whole house, dormers on the front slope, brick chimneys
  try { hipRoofPoly(scene, b, st.roof ? st.roof : st.lowRoof ? { over: 0.9, inset: 3, rise: 1.2, color: 0x6b7278, brackets: false } : { over: 0.5, inset: 4.2, rise: 3.4, color: 0x4f5862, brackets: false }); } catch (e) { /* flat roof stays */ }
  const nD = st.dormers || 0;
  for (let k = 0; k < nD; k++) { const x = nD === 1 ? -L * 0.18 : (k - (nD - 1) / 2) * Math.min(5, L / nD), z = -1.4;
    box(1.7, 2.0, 2.2, WHITE, x, H + 1.1, z); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.35, 0.9, 4, 1), toon(0x4f5862)); r.rotation.y = Math.PI / 4; r.scale.set(1, 1, 1.5); r.position.set(x, H + 2.55, z); g.add(r);
    const [ax, az] = toW(x - 0.5, z + 1.12), [bx, bz] = toW(x + 0.5, z + 1.12); addRealWindow(scene, ax, az, bx, bz, H + 0.55, H + 1.75, { backing: true, nx: F.nx, nz: F.nz });
    if (st.archDormers) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 18, 1, false, -Math.PI / 2, Math.PI), toon(WHITE)); a.rotation.set(-Math.PI / 2, 0, 0); a.position.set(x, H + 1.78, z + 1.14); g.add(a); } }
  for (let k = 0; k < (st.chimneys || 0); k++) { const x = st.chimneyX != null ? st.chimneyX * L : st.chimneys === 1 ? -L * 0.35 : (k ? 1 : -1) * (L / 2 - 1.4), ch = st.roof ? st.roof.rise + 1.3 : 3.2, cz = st.roof ? -(st.roof.inset || 4) - 0.6 : -3.4; box(1.3, ch, 1.1, BRICK, x, H + 0.3 + ch / 2, cz); box(1.5, 0.25, 1.3, 0x6e3324, x, H + 0.3 + ch + 0.12, cz); }
  // front deck benches either side of the steps, and a low stone retaining wall at the front of the yard
  if (st.benches) for (const s of [-1, 1]) { const bx = s * (st.fullPorch ? L * 0.32 : st.porch ? 4.6 : 4.2), bz = st.fullPorch ? 4.2 : st.porch ? st.porch.d + 2.6 : 1.6, BC = st.benchC || WOOD; box(3.2, 0.12, 0.9, BC, bx, 0.75, bz); box(3.2, 0.7, 0.1, BC, bx, 1.15, bz - 0.45); for (const e of [-1.4, 1.4]) box(0.12, 0.75, 0.8, BC, bx + e, 0.37, bz); }
  if (st.steps) for (let k = 0; k < 3; k++) box(5 - k * 0.2, 0.18, 0.5, 0xb9b5ad, 0, 0.09 + k * 0.18, 3.45 + (2 - k) * 0.5);
  if (st.wall) { const wz = st.fullPorch ? 8 : 7; for (const s of [-1, 1]) { const x0 = s * 1.8, x1 = s * (L / 2 + 1); box(Math.abs(x1 - x0), 0.8, 0.6, STONE, (x0 + x1) / 2, 0.4, wz); const [ax, az] = toW(x0, wz), [bx, bz] = toW(x1, wz); addCircle((ax + bx) / 2, (az + bz) / 2, 0.01, 0); } }
  if (st.stoneWall) { /* a low fieldstone wall along the walk, square stone pillars every few metres, a gap with steps in the middle */
    const so = typeof st.stoneWall === 'object' ? st.stoneWall : {}, wz = so.z === 'street' ? Math.max(6, (F.street || 20) - (F.roadW || 8) / 2 - 3.4) : so.z || 6.5, SW = 0x8c8478, half = L / 2 + 2;
    for (const sd of [-1, 1]) { const x0 = sd * 2.2, x1 = sd * half; box(Math.abs(x1 - x0), 0.55, 0.5, SW, (x0 + x1) / 2, 0.275, wz);
      const [ax, az] = toW(x0, wz), [bx, bz] = toW(x1, wz); addCircle((ax + bx) / 2, (az + bz) / 2, 0.01, 0);
      if (so.pillars !== false) for (let x = x0; sd * x <= half + 0.01; x += sd * 3.4) { box(0.8, 1.05, 0.8, 0x7d766b, x, 0.52, wz); box(0.9, 0.1, 0.9, 0x6e675d, x, 1.08, wz); const [px, pz] = toW(x, wz); addCircle(px, pz, 0.45, 1.1); } }
    if (so.gate) for (const sd of [-1, 1]) { box(1.0, 1.15, 1.0, 0x7d766b, sd * 2.6, 0.575, wz); box(1.1, 0.12, 1.1, 0x6e675d, sd * 2.6, 1.2, wz); const [px, pz] = toW(sd * 2.6, wz); addCircle(px, pz, 0.55, 1.25); }
    if (so.pillars !== false) for (let k = 0; k < 4; k++) box(4.2, 0.15, 0.45, 0xa8a49b, 0, 0.075 + k * 0.15, wz - 0.9 - k * 0.45); }
  if (st.path) { /* a brick walk from the porch steps out to the sidewalk */ const z0 = (st.porch ? st.porch.d + 1.1 : st.tudor ? 0.65 : 2), sz = typeof st.stoneWall === 'object' && st.stoneWall.z, z1 = (sz === 'street' ? Math.max(6, (F.street || 20) - (F.roadW || 8) / 2 - 3.4) : sz || 7) + 0.5; box(st.path === 'flag' ? 2.4 : 1.9, 0.04, z1 - z0, st.path === 'flag' ? 0x8e9093 : 0x9b4f3c, 0, 0.02, (z0 + z1) / 2); }
  g.traverse(m => { if (m.isMesh) { m.receiveShadow = true; m.castShadow = true; } });
  scene.add(g);
}
