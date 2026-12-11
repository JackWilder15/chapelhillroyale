// Big Frat Court: the five houses on Fraternity Court all turn their fronts to the court,
// and Sigma Nu gets its real façade (from the photo): red brick, a white two-storey portico of six columns
// carrying a railed balcony, black shutters, arched ground-floor windows, a fanlit centre door, two end chimneys.
import { THREE, toon, textTexture } from './core.js';
import { pointInPoly, addCircle, addSlab } from './world.js';

export const FRATS = ['Sigma Chi', 'Pi Kappa Alpha', 'Alpha Epsilon Pi', 'Sigma Nu', 'Sigma Alpha Epsilon'];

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
    if (n === 'Sigma Nu') b._signs = 99; // its own doorway below, not the carved dorm entry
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
