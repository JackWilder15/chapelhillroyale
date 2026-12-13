// Phillips Hall, from the user's photo and floor plan: red-brick Collegiate Gothic with limestone trim. A crenellated
// brick parapet with stone caps runs round the whole roofline; a grey stone base; and on the Cameron Avenue front a
// projecting limestone entrance bay — Tudor-arched doorway, a big mullioned bay window above it, a stepped stone gable
// with a finial rising over the battlements — reached by curved steps.
import { THREE, toon } from './core.js';
import { addPoly, pointInPoly } from './world.js';

const BRICK = 0x8e3b2f, LIME = 0xd8d1c2, LIME_D = 0xc4bcab, BASE = 0x8d8c88, GLASS = 0x23303a, DOOR = 0x2a1d18;

export function buildPhillips(scene, b) {
  const H = b.h, doors = b.e || [];
  const g = new THREE.Group(); scene.add(g);
  const geoBox = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  // an oriented box along an edge direction (dx,dz) at world centre (x, y, z)
  const obox = (w, h, d, x, y, z, ang, c) => { const m = new THREE.Mesh(geoBox(w, h, d), toon(c)); m.position.set(x, y, z); m.rotation.y = ang; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // ---- crenellated parapet + grey base all the way round ----
  for (let i = 0; i < b.p.length; i++) {
    const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.5) continue;
    const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L; let nx = dz, nz = -dx; const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    const ang = -Math.atan2(dz, dx), at = (s, o) => [A[0] + dx * s + nx * o, A[1] + dz * s + nz * o];
    // parapet wall, then merlons every 1.5 m with stone caps
    { const [x, z] = at(L / 2, 0.05); obox(L + 0.45, 0.8, 0.45, x, H + 0.4, z, ang, BRICK); obox(L + 0.55, 0.12, 0.55, x, H + 0.86, z, ang, LIME); }
    const n = Math.max(1, Math.round(L / 1.5));
    for (let k = 0; k < n; k++) { if (k % 2) continue; const s = (k + 0.5) * L / n, [x, z] = at(s, 0.05); obox(L / n, 0.6, 0.45, x, H + 1.22, z, ang, BRICK); obox(L / n + 0.1, 0.12, 0.55, x, H + 1.58, z, ang, LIME); }
    // grey stone base, skipping the doorways
    let s0 = 0; const cuts = doors.map(([ex, ez]) => { const t = (ex - A[0]) * dx + (ez - A[1]) * dz, o = (ex - A[0]) * nx + (ez - A[1]) * nz; return Math.abs(o) < 1.2 && t > -1 && t < L + 1 ? t : null; }).filter(t => t !== null).sort((a, b) => a - b);
    for (const c of [...cuts, null]) { const s1 = c === null ? L : c - 1.1; if (s1 - s0 > 0.3) { const [x, z] = at((s0 + s1) / 2, 0.22); obox(s1 - s0, 1.3, 0.12, x, 0.65, z, ang, BASE); obox(s1 - s0, 0.1, 0.2, x, 1.33, z, ang, LIME_D); } if (c !== null) s0 = c + 1.1; }
  }
  // ---- the entrance bay on the Cameron Avenue side: find the projecting short edge that holds a door ----
  let best = null;
  for (let i = 0; i < b.p.length; i++) {
    const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 8 || L > 14) continue;
    const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L; let nx = dz, nz = -dx; const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    if (nz > -0.6) continue; // faces north, toward Cameron Avenue
    const d = doors.find(([ex, ez]) => Math.abs((ex - A[0]) * nx + (ez - A[1]) * nz) < 1 && (ex - A[0]) * dx + (ez - A[1]) * dz > 0 && (ex - A[0]) * dx + (ez - A[1]) * dz < L);
    if (d && (!best || L > best.L)) best = { A, L, dx, dz, nx, nz, door: d };
  }
  if (!best) return;
  const { A, L, dx, dz, nx, nz, door } = best;
  const sDoor = (door[0] - A[0]) * dx + (door[1] - A[1]) * dz;
  // a local group on the bay's face: x along the front (centred on the door), z outward, y up
  const f = new THREE.Group(); f.position.set(A[0] + dx * sDoor, 0, A[1] + dz * sDoor); f.rotation.y = Math.atan2(nx, nz); scene.add(f);
  const bx = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(geoBox(w, h, d), toon(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; f.add(m); return m; };
  const toW = (x, z) => { const c = Math.cos(f.rotation.y), s = Math.sin(f.rotation.y); return [f.position.x + x * c + z * s, f.position.z - x * s + z * c]; };
  const BW = Math.min(L - 1, 9.5);
  // limestone face of the bay: two side piers full height, stone bands, panels between the windows
  for (const sd of [-1, 1]) { bx(1.1, H + 1.4, 0.5, sd * (BW / 2 - 0.55), (H + 1.4) / 2, 0.25, LIME); for (let y = 1.5; y < H; y += 1.6) bx(1.2, 0.08, 0.56, sd * (BW / 2 - 0.55), y, 0.26, LIME_D); }
  bx(BW, 0.35, 0.45, 0, 4.55, 0.22, LIME); bx(BW, 0.3, 0.45, 0, H - 0.2, 0.22, LIME);
  // Tudor-arched doorway in a stone surround (the opening itself stays clear)
  { const W2 = 1.55, HH = 3.3, s = new THREE.Shape(); s.moveTo(-2.4, 0); s.lineTo(2.4, 0); s.lineTo(2.4, 4.3); s.lineTo(-2.4, 4.3); s.lineTo(-2.4, 0);
    const hole = new THREE.Path(); hole.moveTo(-W2, 0.01); hole.lineTo(W2, 0.01); hole.lineTo(W2, HH - 0.6); hole.quadraticCurveTo(W2, HH, 0, HH + 0.25); hole.quadraticCurveTo(-W2, HH, -W2, HH - 0.6); hole.lineTo(-W2, 0.01); s.holes.push(hole);
    const sur = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false }), toon(LIME)); sur.position.set(0, 0, -0.05); sur.castShadow = true; f.add(sur);
    bx(4.4, 0.22, 0.65, 0, 4.2, 0.3, LIME_D);
    for (const sd of [-1, 1]) bx(0.6, 0.6, 0.06, sd * 1.75, 3.75, 0.51, LIME_D); // carved spandrels
    const nm = document.createElement('canvas'); nm.width = 512; nm.height = 64; const x = nm.getContext('2d'); x.fillStyle = '#d8d1c2'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#6b6457'; x.font = '600 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P H I L L I P S   H A L L', 256, 34);
    const t = new THREE.CanvasTexture(nm); t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.35), new THREE.MeshBasicMaterial({ map: t })); p.position.set(0, 4.55, 0.46); f.add(p);
    for (const sd of [-1, 1]) bx(0.5, HH - 0.6, 0.06, sd * (W2 - 0.25), (HH - 0.6) / 2, 0.02, DOOR); } // door leaves folded back
  // mullioned bay window over the door, projecting a little, on a carved stone sill
  { const ww = 4.6, y0 = 5.1, y1 = 8.9;
    bx(ww + 0.6, 0.35, 0.9, 0, y0 - 0.2, 0.5, LIME); bx(ww + 0.6, 0.3, 0.9, 0, y1 + 0.15, 0.5, LIME);
    const c = document.createElement('canvas'); c.width = 256; c.height = 224; const x = c.getContext('2d'); x.fillStyle = '#e8e2d4'; x.fillRect(0, 0, 256, 224);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { x.fillStyle = '#23303a'; x.fillRect(8 + i * 62, 8 + j * 108, 54, 100); x.strokeStyle = '#e8e2d4'; x.lineWidth = 3; for (let k = 1; k < 3; k++) { x.beginPath(); x.moveTo(8 + i * 62 + k * 18, 8 + j * 108); x.lineTo(8 + i * 62 + k * 18, 108 + j * 108); x.stroke(); } for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(8 + i * 62, 8 + j * 108 + k * 25); x.lineTo(62 + i * 62, 8 + j * 108 + k * 25); x.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const w = new THREE.Mesh(new THREE.PlaneGeometry(ww, y1 - y0), new THREE.MeshBasicMaterial({ map: t })); w.position.set(0, (y0 + y1) / 2, 0.86); f.add(w);
    for (const sd of [-1, 1]) bx(0.25, y1 - y0, 0.9, sd * (ww / 2 + 0.12), (y0 + y1) / 2, 0.45, LIME);
    for (const sd of [-1, 1]) bx(0.5, 0.5, 0.5, sd * (ww / 2 + 0.2), y0 - 0.55, 0.6, LIME_D); } // corbels
  // stepped stone gable with a finial rising over the battlements
  { const y = H + 0.9, s = new THREE.Shape(); s.moveTo(-BW / 2 + 0.2, 0); s.lineTo(BW / 2 - 0.2, 0); s.lineTo(BW / 2 - 0.2, 0.9); s.lineTo(1.4, 0.9); s.lineTo(1.4, 1.9); s.lineTo(0.6, 1.9); s.lineTo(0.6, 2.5); s.lineTo(-0.6, 2.5); s.lineTo(-0.6, 1.9); s.lineTo(-1.4, 1.9); s.lineTo(-1.4, 0.9); s.lineTo(-BW / 2 + 0.2, 0.9); s.lineTo(-BW / 2 + 0.2, 0);
    const gb = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false }), toon(BRICK)); gb.position.set(0, y, -0.1); gb.castShadow = true; f.add(gb);
    bx(BW - 0.2, 0.14, 0.7, 0, y + 0.97, 0.18, LIME); bx(3.0, 0.14, 0.7, 0, y + 1.97, 0.18, LIME); bx(1.4, 0.14, 0.7, 0, y + 2.57, 0.18, LIME);
    bx(0.35, 1.3, 0.35, 0, y + 3.2, 0.18, LIME); bx(0.55, 0.25, 0.55, 0, y + 3.9, 0.18, LIME_D);
    for (const sd of [-1, 1]) { bx(0.55, 1.6, 0.55, sd * (BW / 2 - 0.55), H + 1.9, 0.25, LIME); bx(0.25, 0.6, 0.25, sd * (BW / 2 - 0.55), H + 3.0, 0.25, LIME_D); } } // pinnacles
  // curved steps: three half-rounds of stone, a little higher each, up to the doorway
  for (let k = 0; k < 3; k++) {
    const r = 4.6 - k * 1.0, y1 = 0.2 * (k + 1), sh = new THREE.Shape(); sh.absarc(0, 0, r, 0, Math.PI, false); sh.lineTo(-r, 0);
    const st = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: y1, bevelEnabled: false, curveSegments: 24 }), toon(k % 2 ? LIME_D : LIME)); st.rotation.x = Math.PI / 2; st.position.set(0, y1, 0.05); /* shape y -> outward, extrusion -> downward */ st.receiveShadow = true; f.add(st);
    const poly = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; poly.push(toW(Math.cos(a) * r, 0.05 + Math.sin(a) * r)); } addPoly(poly, y1, {});
  }
  for (const sd of [-1, 1]) { bx(0.06, 0.9, 0.06, sd * 0.9, 1.05, 3.3, 0x1c1d20); bx(0.05, 0.05, 2.6, sd * 0.9, 1.25, 2.1, 0x1c1d20); } // handrails
}
