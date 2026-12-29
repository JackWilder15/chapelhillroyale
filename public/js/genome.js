// Genome Sciences Building (from the user's photos of its front, the east side on Bell Tower Drive): five storeys of glass in a thin
// silver frame (every pane a real, breakable window: floor-to-ceiling, a bay wide), a big board-formed concrete "picture frame" round
// the upper floors of the south half filled with white vertical fins and light shelves, the ground floor set back under a deep
// overhang on round concrete columns, a glass rooftop storey set back from the edges, and on the lawn across the drive, low curved
// fieldstone terrace walls.
import { THREE, toon } from './core.js';
import { pointInPoly, addPoly, addCircle, addSeg } from './world.js';

const NAME = 'Genome Sciences Building', H = 21.5, STOREY = 4.3;

/* before the buildings are made: five storeys, a silver-grey frame instead of brick, real windows nearly a bay wide and floor to ceiling */
export function prepGenome(map) {
  const b = map.buildings.find(q => q.n === NAME); if (!b) return;
  b.h = H; b.paint = true; b.wallC = '#b7c1c8'; b.winStyle = { w: 3.0, sill: 0.08, head: 0.9 };
}

export function buildGenome(scene, map, { addRealWindow }) {
  const b = map.buildings.find(q => q.n === NAME); if (!b) return;
  const P = b.p, CON = toon(0xa89f8f, { roughness: 0.95 }), FIN = toon(0xeceae4), SILVER = toon(0xcfd6db, { metalness: 0.3, roughness: 0.45 });
  const put = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  /* the front: the long walls that look east */
  const fronts = [];
  for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 10) continue;
    const dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L; let nx = dz, nz = -dx; if (pointInPoly((a[0] + c[0]) / 2 + nx * 0.6, (a[1] + c[1]) / 2 + nz * 0.6, P)) { nx = -nx; nz = -nz; }
    if (nx > 0.9) fronts.push({ a, L, dx, dz, nx, nz, ry: Math.atan2(-dz, dx) }); }
  const at = (f, t, o) => [f.a[0] + f.dx * t + f.nx * o, f.a[1] + f.dz * t + f.nz * o];
  const block = (f, t0, t1, o0, o1, y0, y1, mat, collide = true) => { const [x, z] = at(f, (t0 + t1) / 2, (o0 + o1) / 2); put(new THREE.BoxGeometry(t1 - t0, y1 - y0, o1 - o0), mat, x, (y0 + y1) / 2, z, f.ry);
    if (collide) addPoly([at(f, t0, o0), at(f, t1, o0), at(f, t1, o1), at(f, t0, o1)], y1, { y0 }); };
  /* the ground floor set back under a deep overhang, carried on round concrete columns */
  for (const f of fronts) { const D = 3.0; block(f, -0.2, f.L + 0.2, 0.1, D, STOREY, STOREY + 0.5, CON);
    const n = Math.max(1, Math.round(f.L / 6.5)); for (let k = 0; k <= n; k++) { const t = 0.6 + k * (f.L - 1.2) / n, [x, z] = at(f, t, D - 0.5); put(new THREE.CylinderGeometry(0.36, 0.36, STOREY, 16), CON, x, STOREY / 2, z); addCircle(x, z, 0.38, STOREY); } }
  /* the concrete picture frame round the upper floors of the southmost stretch, white fins and light shelves inside it */
  const pf = fronts.reduce((s, f) => (!s || f.a[1] > s.a[1] ? f : s), null);
  if (pf) { const T = 0.9, O = 1.5, y0 = STOREY + 0.5, L = pf.L;
    block(pf, -0.3, L + 0.3, 0, O, H - 0.6, H + 0.5, CON); block(pf, -0.3, L + 0.3, 0, O, y0 - 0.3, y0 + 0.5, CON);
    block(pf, -0.3, T - 0.3, 0, O, y0 + 0.5, H - 0.6, CON); block(pf, L - T + 0.3, L + 0.3, 0, O, y0 + 0.5, H - 0.6, CON);
    const g0 = T, g1 = L - T, gw = (g1 - g0) / 4;
    for (let gi = 0; gi < 4; gi++) { const a = g0 + gi * gw + 0.5, c = a + gw - 1.0, nf = 7, off = gi % 2 ? 0.95 : 0.75; /* four groups of fins, alternate ones set a little further out */
      for (let k = 0; k < nf; k++) { const t = a + k * (c - a) / (nf - 1), [x, z] = at(pf, t, off); put(new THREE.BoxGeometry(0.1, H - 0.6 - y0 - 0.5, 0.42), FIN, x, (y0 + 0.5 + H - 0.6) / 2, z, pf.ry); }
      for (let fl = 1; fl < 5; fl++) { const y = fl * STOREY + 0.5; if (y <= y0 + 0.6 || y >= H - 0.8) continue; const [x, z] = at(pf, (a + c) / 2, off); put(new THREE.BoxGeometry(c - a + 0.4, 0.08, 0.7), FIN, x, y, z, pf.ry); } } }
  /* a glass storey on the roof, set back from the edges: silver frame, real windows all along its front and its long south side */
  { const r = [-38, 476.5, 34.5, 503], PH = 4.4, y = H; /* over the north wing, clear of every edge (its north wall steps back 6 m on the west half) */
    put(new THREE.BoxGeometry(r[2] - r[0], PH, r[3] - r[1]), SILVER, (r[0] + r[2]) / 2, y + PH / 2, (r[1] + r[3]) / 2);
    put(new THREE.BoxGeometry(r[2] - r[0] + 0.6, 0.35, r[3] - r[1] + 0.6), CON, (r[0] + r[2]) / 2, y + PH + 0.17, (r[1] + r[3]) / 2);
    addPoly([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], y + PH + 0.35, { y0: y });
    const row = (ax, az, bx, bz, nx, nz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 1.8), dx = (bx - ax) / L, dz = (bz - az) / L, s = (L - n * 1.8) / 2;
      for (let k = 0; k < n; k++) { const t0 = s + k * 1.8 + 0.15, t1 = t0 + 1.5; addRealWindow(scene, ax + dx * t0 + nx * 0.02, az + dz * t0 + nz * 0.02, ax + dx * t1 + nx * 0.02, az + dz * t1 + nz * 0.02, y + 0.35, y + PH - 0.4, { backing: true, nx, nz, frame: 0xcfd6db }); } };
    row(r[2], r[1], r[2], r[3], 1, 0);   /* the front (east) */
    row(r[0], r[3], r[2], r[3], 0, 1);   /* the long south side */ }
  /* across Bell Tower Drive: low curved fieldstone terrace walls stepping down the lawn */
  if (pf) { const cx = 138, cz = 530, ST = toon(0x8c8478, { roughness: 0.95 });
    for (const [R, span] of [[48, 0.42], [62, 0.3], [76, 0.3]]) { const n = 16;
      for (let k = 0; k < n; k++) { const a0 = Math.PI - span + (2 * span) * k / n, a1 = Math.PI - span + (2 * span) * (k + 1) / n;
        const ax = cx + Math.cos(a0) * R, az = cz + Math.sin(a0) * R, bx = cx + Math.cos(a1) * R, bz = cz + Math.sin(a1) * R, L = Math.hypot(bx - ax, bz - az);
        put(new THREE.BoxGeometry(L + 0.05, 0.6, 0.5), ST, (ax + bx) / 2, 0.3, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax)); addSeg(ax, az, bx, bz, 0, 0.6, 0.25); } } }
}
