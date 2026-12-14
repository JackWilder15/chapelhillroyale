// New East, from the user's photo: cream stucco Italianate. Three-storey wings with a dark brown bracketed cornice,
// a four-storey centre pavilion rising above them with its own deep bracketed cornice and corner pilasters,
// a brown belt course between the second and third floors, and a small pediment over the front door.
import { THREE, toon } from './core.js';
import { addPoly, pointInPoly } from './world.js';

const CREAM = 0xefe6cc, CREAM_L = 0xf6efdc, BROWN = 0x5a4636, GLASS = 0x232b31;

export function buildNewEast(scene, b) {
  const HW = b.h, HP = HW + 3.6, doors = b.e || [];
  const g = new THREE.Group(); scene.add(g);
  const ob = (w, h, d, x, y, z, ang, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); m.rotation.y = ang; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const edges = [];
  for (let i = 0; i < b.p.length; i++) {
    const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.4) continue;
    const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L; let nx = dz, nz = -dx; if (pointInPoly((A[0] + B[0]) / 2 + nx * 0.5, (A[1] + B[1]) / 2 + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
    edges.push({ A, B, L, dx, dz, nx, nz, ang: -Math.atan2(dz, dx) });
  }
  // cornice with brackets and the brown belt course on every wall of the wings
  const cornice = (e, y, deep) => { const at = (s, o) => [e.A[0] + e.dx * s + e.nx * o, e.A[1] + e.dz * s + e.nz * o];
    { const [x, z] = at(e.L / 2, deep / 2 - 0.1); ob(e.L + deep * 1.2, 0.35, deep, x, y + 0.45, z, e.ang, BROWN); const [x2, z2] = at(e.L / 2, 0.15); ob(e.L + 0.3, 0.5, 0.35, x2, y + 0.05, z2, e.ang, BROWN); }
    for (let s = 0.4; s < e.L - 0.2; s += 1.1) { const [x, z] = at(s, deep / 2 - 0.05); ob(0.18, 0.4, deep - 0.25, x, y + 0.08, z, e.ang, BROWN); } };
  for (const e of edges) { cornice(e, HW, 0.9); const [x, z] = [(e.A[0] + e.B[0]) / 2 + e.nx * 0.2, (e.A[1] + e.B[1]) / 2 + e.nz * 0.2]; ob(e.L + 0.4, 0.22, 0.2, x, 7.55, z, e.ang, BROWN); ob(e.L + 0.4, 0.12, 0.26, x, 0.9, z, e.ang, BROWN); }
  // the centre pavilion: the longest front edge (the one with the door) rises one storey higher
  let front = null; for (const e of edges) { if (e.L < 12) continue; const has = doors.some(([x, z]) => Math.abs((x - e.A[0]) * e.nx + (z - e.A[1]) * e.nz) < 1.2); if (has && (!front || e.L > front.L)) front = e; }
  if (!front) return;
  let depth = 0; for (const [x, z] of b.p) depth = Math.max(depth, -((x - front.A[0]) * front.nx + (z - front.A[1]) * front.nz));
  const L = front.L, f = new THREE.Group(); f.position.set(front.A[0], 0, front.A[1]); f.rotation.y = Math.atan2(front.nx, front.nz); g.add(f); // local x along the front (from A), z outward
  const bx = (x0, x1, y0, y1, z0, z1, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)), toon(c)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; f.add(m); return m; };
  const sgn = Math.sign(Math.cos(f.rotation.y) * front.dx - Math.sin(f.rotation.y) * front.dz) || 1; // local +x along A->B, or mirrored
  const X = s => s * sgn;
  // upper storey: a cream box with windows on its front and back
  const win = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#efe6cc'; x.fillRect(0, 0, 512, 128); const n = 5;
    for (let i = 0; i < n; i++) { const cx = (i + 0.5) * 512 / n; x.fillStyle = '#5a4636'; x.fillRect(cx - 26, 22, 52, 8); x.fillRect(cx - 24, 104, 48, 6); x.fillStyle = '#232b31'; x.fillRect(cx - 20, 34, 40, 68); x.fillStyle = '#efe6cc'; x.fillRect(cx - 2, 34, 4, 68); x.fillRect(cx - 20, 66, 40, 3); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const top = bx(X(0), X(L), HW + 0.5, HP, -depth, 0, CREAM); void top;
  for (const [z, ry] of [[0.02, 0], [-depth - 0.02, Math.PI]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.6, HP - HW - 0.5), new THREE.MeshBasicMaterial({ map: win })); m.position.set(X(L / 2), (HW + 0.5 + HP) / 2, z); m.rotation.y = ry; f.add(m); }
  { const wA = [front.A[0], front.A[1]], toW = (x, z) => { const c = Math.cos(f.rotation.y), s = Math.sin(f.rotation.y); return [wA[0] + x * c + z * s, wA[1] - x * s + z * c]; };
    addPoly([toW(X(0), 0), toW(X(L), 0), toW(X(L), -depth), toW(X(0), -depth)], HP, { y0: HW }); }
  // pavilion cornice: deep, with paired brackets, all round the top
  bx(X(-0.9), X(L + 0.9), HP, HP + 0.45, -depth - 0.9, 0.9, BROWN); bx(X(-0.2), X(L + 0.2), HP - 0.5, HP, -depth - 0.2, 0.2, BROWN);
  for (let s = 0.5; s < L; s += 1.3) for (const z of [0.5, -depth - 0.5]) bx(X(s - 0.1), X(s + 0.1), HP - 0.45, HP, z - 0.35, z + 0.35, BROWN);
  for (let s = -depth + 0.7; s < -0.3; s += 1.3) for (const x of [-0.5, L + 0.5]) bx(X(x - 0.35), X(x + 0.35), HP - 0.45, HP, s - 0.1, s + 0.1, BROWN);
  // corner pilasters of the pavilion, full height
  for (const x of [0.35, L - 0.35]) bx(X(x - 0.45), X(x + 0.45), 0.9, HP - 0.5, -0.05, 0.3, CREAM_L);
  // the door: stone surround and a little pediment
  const dd = doors.map(([x, z]) => (x - front.A[0]) * front.dx + (z - front.A[1]) * front.dz).find(s => s > 0 && s < L);
  if (dd !== undefined) { const x0 = X(dd);
    for (const sd of [-1, 1]) bx(x0 + sd * 1.0 - 0.15, x0 + sd * 1.0 + 0.15, 0, 3.0, 0, 0.25, CREAM_L);
    bx(x0 - 1.3, x0 + 1.3, 3.0, 3.3, -0.05, 0.4, BROWN);
    const s = new THREE.Shape(); s.moveTo(-1.45, 0); s.lineTo(1.45, 0); s.lineTo(0, 0.8); s.lineTo(-1.45, 0);
    const pd = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }), toon(CREAM_L)); pd.position.set(x0, 3.3, -0.02); f.add(pd);
    for (const sd of [-1, 1]) { const r = bx(-0.82, 0.82, -0.07, 0.07, 0, 0.46, BROWN); r.position.set(x0 + sd * 0.72, 3.72, 0.2); r.rotation.z = -sd * Math.atan2(0.8, 1.45); } }
}
