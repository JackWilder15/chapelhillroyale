// 106 Park Place: a Dutch colonial (gambrel roof, full-width front dormer, gray lap siding, white trim) on Park Pl,
// built from the "106 Park Pl 3D Build Reference". Every number below is in that document's frame, in feet:
//   x = south -> north along Park Pl, z = back (west) -> front (east, the street), y = up; origin = rear-south corner
//   of the main block at first-floor level. The whole group is scaled 1.75x (game characters are chunky and the camera sits behind them) and turned
//   so the front faces the street. The basement is left out (the game's ground is solid at y 0).
import { THREE, toon } from './core.js';
import { W, addPoly, addSeg, addSlab, addStair, addCircle, addFootprint } from './world.js';
import { paintingTexture, posterTexture, disposeArt } from './art.js';

const C = {
  siding: 0xb9bec2, trim: 0xffffff, roof: 0x4a4f55, lowRoof: 0x6a6f75, black: 0x1c1c1c, brickRed: 0xa0472f, chimney: 0x8b4a35,
  stone: 0x7a7163, flag: 0xa89f91, wall: 0xf2f0eb, oak: 0xc69a62, tile: 0xd8c39f, vinyl: 0x9b978f, paintWood: 0xb9a98e,
  cabinet: 0xb07a3c, mint: 0x9fe3c0, beech: 0x8a4b33, pine: 0x2f4a2e, gravel: 0x8f8b84, glass: 0x9fc4dc,
};
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };

export function buildParkPlace(scene, map, b) {
  const [X0, Z0, K] = b.anchor;
  const g = new THREE.Group(); g.position.set(X0, 0, Z0); g.rotation.y = Math.PI / 2; g.scale.setScalar(K); scene.add(g);
  const P = (x, z) => [X0 + z * K, Z0 - x * K];                 // plan point -> world (x, z)
  const rectW = (x0, x1, z0, z1) => [P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)];
  const NAME = 'Park Place';
  // ---------- materials ----------
  const M = {}; const mat = (k, c, o) => M[k] ||= toon(c, o);
  const sidingTex = tex(16, 64, (x, w, h) => { x.fillStyle = '#b9bec2'; x.fillRect(0, 0, w, h); x.fillStyle = '#9aa0a5'; x.fillRect(0, h - 5, w, 3); x.fillStyle = '#cfd3d6'; x.fillRect(0, 0, w, 3); });
  const sidingCache = new Map();
  const siding = h => { const k = Math.max(1, Math.round(h * 2)); if (!sidingCache.has(k)) { const t = sidingTex.clone(); t.needsUpdate = true; t.repeat.set(1, k); sidingCache.set(k, toon(0xffffff, { map: t, noCache: true })); } return sidingCache.get(k); };
  const shingleTex = tex(32, 32, (x, w, h) => { x.fillStyle = '#4a4f55'; x.fillRect(0, 0, w, h); x.fillStyle = '#3c4146'; for (let r = 0; r < 4; r++) { x.fillRect(0, r * 8 + 6, w, 2); for (let c = 0; c < 4; c++) x.fillRect(c * 8 + (r % 2) * 4, r * 8, 1, 8); } });
  shingleTex.repeat.set(10, 10);
  const roofM = toon(0xffffff, { map: shingleTex, side: THREE.DoubleSide, noCache: true });
  const white = toon(C.trim, { emissive: 0x6e6e6e, noCache: true }), wallM = toon(C.wall, { emissive: 0x77746c, noCache: true }), blackM = mat('black', C.black), ceilM = toon(0xf4f2ee, { emissive: 0xc4c1b8, noCache: true }); // a little self-light indoors, like the Study Center; ceilings face the green ground bounce, so they get more
  const glassM = new THREE.MeshStandardMaterial({ color: C.glass, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  // ---------- helpers ----------
  const box = (x0, x1, y0, y1, z0, z1, m, parent = g) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.01, x1 - x0), Math.max(0.01, y1 - y0), Math.max(0.01, z1 - z0)), m); me.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); me.castShadow = me.receiveShadow = true; parent.add(me); return me; };
  const cyl = (x, z, r, y0, y1, m, seg = 12) => { const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, seg), m); me.position.set(x, (y0 + y1) / 2, z); me.castShadow = true; g.add(me); return me; };
  const seg = (x0, z0, x1, z1, y0, y1) => { const a = P(x0, z0), c = P(x1, z1); addSeg(a[0], a[1], c[0], c[1], y0 * K, y1 * K, 0.12); };
  const solid = (x0, x1, z0, z1, h, y0 = 0) => addPoly(rectW(x0, x1, z0, z1), h * K, { y0: y0 * K, name: NAME });

  // ---------- walls with openings ----------
  // wall on the line `axis` = c (axis 'x': the wall runs along z at x = c; 'z': along x at z = c), from a0 to a1, y0..y1.
  // ops: [{ a0, a1, y0, y1, door }] openings. out: +1/-1 = which side is outdoors (siding there, white inside), 0 = interior.
  const T = 0.45;
  const wall = (axis, c, a0, a1, y0, y1, ops = [], out = 0, { coll = true } = {}) => {
    const piece = (b0, b1, p0, p1) => {
      if (b1 - b0 < 0.01 || p1 - p0 < 0.01) return;
      const layer = (d0, d1, m) => axis === 'x' ? box(c + d0, c + d1, p0, p1, b0, b1, m) : box(b0, b1, p0, p1, c + d0, c + d1, m);
      if (out) { layer(out > 0 ? 0 : -T / 2, out > 0 ? T / 2 : 0, siding(p1 - p0)); layer(out > 0 ? -T / 2 : 0, out > 0 ? 0 : T / 2, wallM); }
      else layer(-T / 2, T / 2, wallM);
    };
    const os = ops.filter(o => o.a1 > a0 && o.a0 < a1).sort((p, q) => p.a0 - q.a0);
    let a = a0;
    for (const o of os) {
      piece(a, o.a0, y0, y1); piece(o.a0, o.a1, y0, o.y0); piece(o.a0, o.a1, o.y1, y1); a = o.a1;
      if (o.door) doorTrim(axis, c, o, out); else windowFill(axis, c, o, out);
    }
    piece(a, a1, y0, y1);
    if (!coll) return;
    // collision: solid everywhere except under door heads (windows stay solid)
    const ln = (b0, b1, q0, q1) => axis === 'x' ? seg(c, b0, c, b1, q0, q1) : seg(b0, c, b1, c, q0, q1);
    let s = a0;
    for (const o of os.filter(o => o.door)) { ln(s, o.a0, y0, y1); ln(o.a0, o.a1, o.y1, y1); s = o.a1; }
    ln(s, a1, y0, y1);
  };
  // white casing on both faces of a doorway; exterior doors get their leaf swung open against the wall inside
  const doorTrim = (axis, c, o, out) => {
    const w = 0.35, d = T / 2 + 0.12;
    for (const sd of [-1, 1]) {
      const at = (b0, b1, p0, p1) => axis === 'x' ? box(c + sd * (T / 2), c + sd * d, p0, p1, b0, b1, white) : box(b0, b1, p0, p1, c + sd * (T / 2), c + sd * d, white);
      at(o.a0 - w, o.a0, o.y0, o.y1 + w); at(o.a1, o.a1 + w, o.y0, o.y1 + w); at(o.a0 - w, o.a1 + w, o.y1, o.y1 + w);
    }
    if (o.leaf) { // open door leaf, hinged at a0, standing inside along the wall normal
      const lw = o.a1 - o.a0 - 0.1, inS = -(out || 1);
      const lf = axis === 'x' ? box(c + inS * 0.25, c + inS * (0.25 + lw), o.y0 + 0.05, o.y1 - 0.05, o.a0 + 0.05, o.a0 + 0.2, o.leaf) : box(o.a0 + 0.05, o.a0 + 0.2, o.y0 + 0.05, o.y1 - 0.05, c + inS * 0.25, c + inS * (0.25 + lw), o.leaf);
      lf.castShadow = true;
    }
  };
  // window: glass in the middle of the wall, white casing and sill outside and in, a meeting rail (double-hung)
  const windowFill = (axis, c, o, out) => {
    const w = 0.3, d = T / 2 + 0.1, mid = (o.y0 + o.y1) / 2;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(o.a1 - o.a0, o.y1 - o.y0), glassM);
    pane.position.set(axis === 'x' ? c : (o.a0 + o.a1) / 2, mid, axis === 'x' ? (o.a0 + o.a1) / 2 : c); if (axis === 'x') pane.rotation.y = Math.PI / 2; pane.renderOrder = 3; g.add(pane);
    for (const sd of [-1, 1]) {
      const at = (b0, b1, p0, p1, dd = d) => axis === 'x' ? box(c + sd * (T / 2), c + sd * dd, p0, p1, b0, b1, white) : box(b0, b1, p0, p1, c + sd * (T / 2), c + sd * dd, white);
      at(o.a0 - w, o.a0, o.y0 - w, o.y1 + w); at(o.a1, o.a1 + w, o.y0 - w, o.y1 + w); at(o.a0 - w, o.a1 + w, o.y1, o.y1 + w); at(o.a0 - w - 0.1, o.a1 + w + 0.1, o.y0 - w, o.y0, d + 0.12);
    }
    if (!o.picture) (axis === 'x' ? box(c - 0.06, c + 0.06, mid - 0.06, mid + 0.06, o.a0, o.a1, white) : box(o.a0, o.a1, mid - 0.06, mid + 0.06, c - 0.06, c + 0.06, white));
  };
  const D = (a0, a1, lvl = 1, extra = {}) => ({ a0, a1, y0: lvl === 1 ? 0 : 10, y1: lvl === 1 ? 7.2 : 17.2, door: true, ...extra });   // doorway
  const Wn = (a0, a1, lvl = 1, extra = {}) => ({ a0, a1, y0: lvl === 1 ? 3 : 13, y1: lvl === 1 ? 7.5 : 16.8, ...extra });            // window
  const OPEN = (a0, a1, lvl = 1) => ({ a0, a1, y0: lvl === 1 ? 0 : 10, y1: lvl === 1 ? 7.2 : 17.2, door: true });                // cased opening

  // ================= FIRST FLOOR (y 0..10) =================
  const FRONT = 36, F1 = 10, F2 = 18;
  // exterior: main block
  wall('z', FRONT, -0.22, 42.22, 0, F1, [Wn(2, 5), Wn(9, 12), D(17.5, 20.5, 1, { leaf: blackM }), Wn(26, 29), Wn(34, 37)], +1);
  wall('z', 0, 18, 42.22, 0, F1, [Wn(17, 20), Wn(28, 31), Wn(35, 38)], -1);
  wall('x', 0, 32, 36, 0, F1, [], -1);
  wall('x', 42, 0, 4, 0, F1, [Wn(0.5, 3.5)], +1);
  wall('x', 42, 30, 36, 0, F1, [Wn(31, 34)], +1);
  wall('x', 42, 4, 30, 0, F1, [{ a0: 21, a1: 26.5, y0: 0, y1: 7.2, door: true }], 0);   // living room <-> sunroom (French doors stand open)
  // rear projection (back porch + pantry)
  wall('z', -10, -0.22, 18.22, 0, F1, [Wn(1.5, 5.5), Wn(8.5, 11), Wn(13, 16)], -1);
  wall('x', 0, -10, 0, 0, F1, [Wn(-8.5, -4.8, 1, { picture: true }), D(-4, -1, 1, { leaf: white })], -1); // back door, beside the picture window
  wall('x', 18, -10, 0, 0, F1, [Wn(-7, -4)], +1);
  // bedroom wing (one storey)
  wall('x', -14, -0.22, 32.22, 0, F1, [Wn(2, 5), Wn(14, 17), Wn(20, 23), Wn(26, 29)], -1);
  wall('z', 0, -13.78, 0, 0, F1, [], -1);
  wall('z', 32, -13.78, 0, 0, F1, [Wn(-11, -8), Wn(-5, -2)], +1);
  wall('x', 0, 0, 32, 0, 9, [D(20, 23)], 0);    // wing <-> dining room
  // sunroom: siding skirt below continuous glass
  wall('x', 52, 4, 30, 0, F1, [Wn(5, 10, 1, { picture: true }), Wn(10.5, 15.5, 1, { picture: true }), Wn(16, 21, 1, { picture: true }), Wn(21.5, 26.5, 1, { picture: true }), Wn(27, 29.5, 1, { picture: true })], +1);
  wall('z', 30, 42, 52.22, 0, F1, [Wn(43, 47, 1, { picture: true }), Wn(47.5, 51.5, 1, { picture: true })], +1);
  wall('z', 4, 42, 52.22, 0, F1, [Wn(43, 46.5, 1, { picture: true }), D(47, 50, 1, { leaf: white })], -1);
  // interior walls (ceiling at 9)
  wall('x', 15, 0, 14.5, 0, 9, [D(5, 8)]); // no door from the kitchen into the under-stair closet: it's gone
  wall('x', 15, 18, 36, 0, 9, [OPEN(25, 33)]);
  wall('x', 23, 0, 36, 0, 9, [D(2.5, 5.5), OPEN(26, 35)]); // the stair is reached only from the hall by the coat closet (by the dartboard), not from the living room
  wall('z', 17.5, 0, 11.5, 0, 9, [D(7.5, 10.5)]); // kitchen <-> dining; stops at the stair (the flight crosses the kitchen corner)
  wall('z', 11, 15, 23, 0, 9, []);
  wall('x', 19, 11, 14.5, 0, 9, []); wall('x', 19, 18, 24, 0, 9, []);
  wall('z', 24, 15, 19, 0, 9, []);                         // coat closet wall: solid, the dartboard hangs here
  wall('z', 0, 0, 18, 0, 9, [D(4, 7)]);                     // kitchen <-> back porch / pantry
  wall('x', 11, -10, 0, 0, 9, [D(-6, -3)]);                 // back porch <-> pantry
  wall('z', 10, -14, 0, 0, 9, [D(-11.5, -8.5), D(-4, -1.5)]);
  wall('x', -5, 0, 10, 0, 9, []);
  // dartboard on the coat-closet door side
  { const db = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ map: tex(64, 64, (x) => { for (let r = 32, i = 0; r > 2; r -= 4, i++) { x.fillStyle = i % 2 ? '#1c1c1c' : '#e8dcc0'; x.beginPath(); x.arc(32, 32, r, 0, 7); x.fill(); } x.fillStyle = '#c62828'; x.beginPath(); x.arc(32, 32, 4, 0, 7); x.fill(); }) })); db.position.set(17, 4.8, 24.26); g.add(db); }

  // ================= SECOND FLOOR (y 10..18) =================
  wall('z', FRONT, -0.22, 42.22, F1, F2, [Wn(2, 5, 2), Wn(10, 13, 2), Wn(19.5, 22.5, 2), Wn(30, 33, 2), Wn(37, 40, 2)], +1);
  wall('z', 0, 18, 42.22, F1, F2, [Wn(22, 25, 2), Wn(34, 37, 2)], -1);
  wall('x', 0, 0, 36, F1, F2, [Wn(3, 6, 2), Wn(26, 29, 2)], -1);
  wall('x', 42, 0, 36, F1, F2, [Wn(3, 6, 2), Wn(26, 29, 2)], +1);
  // rear projection upstairs: the window bedroom (band of windows on three sides)
  wall('z', -10, -0.22, 18.22, F1, F2, [Wn(1, 5, 2), Wn(5.5, 9.5, 2), Wn(10, 14, 2), Wn(14.5, 17.5, 2)], -1);
  wall('x', 0, -10, 0, F1, F2, [Wn(-9, -1, 2)], -1);
  wall('x', 18, -10, 0, F1, F2, [Wn(-9, -1, 2)], +1);
  wall('z', 0, 0, 18, F1, F2, [D(2, 4.5, 2)], 0);
  // interior (from the approved second-floor plan)
  wall('z', 8, 9.5, 17, F1, F2, []); wall('z', 8, 17, 28.5, F1, F2, [D(21, 24, 2)]); wall('z', 8, 28.5, 32, F1, F2, []);
  wall('x', 9.5, 8, 13.5, F1, F2, [D(9, 12, 2)]); wall('x', 9.5, 13.5, 19.5, F1, F2, [D(15, 18, 2)]);
  wall('z', 13.5, 0, 9.5, F1, F2, [D(1, 3.5, 2)]); wall('z', 16.5, 0, 4.5, F1, F2, []); wall('x', 4.5, 13.5, 19.5, F1, F2, []);
  wall('z', 19.5, 0, 16, F1, F2, [D(1, 3.5, 2), D(11, 14, 2)]);
  wall('x', 17, 0, 8, F1, F2, []); wall('x', 28.5, 0, 8, F1, F2, []);
  wall('x', 32, 8, 16.5, F1, F2, [D(9.5, 12.5, 2)]);
  wall('z', 16.5, 32, 42, F1, F2, []); wall('z', 16.5, 27.5, 32, F1, F2, [D(28.5, 31, 2)]);
  wall('z', 18, 16, 27.5, F1, F2, []);
  wall('x', 16, 18, 36, F1, F2, [D(20, 22.5, 2), D(28, 31, 2)]);
  wall('x', 27.5, 16.5, 36, F1, F2, [D(28, 31, 2)]);
  wall('z', 25.5, 16, 27.5, F1, F2, []);
  // shingle skirt between the floors, front and back
  box(-0.3, 42.3, 10.2, 11.6, 36.2, 36.9, mat('roof', C.roof)); box(18, 42.3, 10.2, 11.6, -0.9, -0.2, mat('roof', C.roof));

  // ---------- floors, ceilings, slabs ----------
  const flo = (x0, x1, z0, z1, y, m, t = 0.12) => box(x0, x1, y - t, y, z0, z1, m);
  const hard = toon(C.oak, { emissive: 0x3a2a18, noCache: true }), tileM = toon(C.tile, { emissive: 0x3c352a, noCache: true }), vinylM = toon(C.vinyl, { emissive: 0x2e2c29, noCache: true });
  // first floor: hardwood everywhere, tile in the kitchen / porch / pantry / wing bath, painted wood in the sunroom
  flo(0, 42, 0, 36, 0.12, hard); flo(-14, 0, 0, 32, 0.12, hard); flo(0, 18, -10, 0, 0.14, tileM); flo(0, 15, 0, 17.5, 0.14, tileM); flo(-14, -5, 0, 10, 0.14, tileM); flo(42, 52, 4, 30, 0.12, mat('pw', C.paintWood));
  addSlab([...rectW(-14, 52, -10, 36)], [], 0.05);
  // second floor plate: ceiling of the first floor below, hardwood on top, with the open stairwell
  const HOLE = [11.5, 23, 14.5, 18];
  const around = (x0, x1, z0, z1) => { const [hx0, hx1, hz0, hz1] = HOLE; if (x1 <= hx0 || x0 >= hx1 || z1 <= hz0 || z0 >= hz1) return [[x0, x1, z0, z1]];
    return [[x0, x1, z0, Math.max(z0, hz0)], [x0, x1, Math.min(z1, hz1), z1], [x0, Math.max(x0, hx0), Math.max(z0, hz0), Math.min(z1, hz1)], [Math.min(x1, hx1), x1, Math.max(z0, hz0), Math.min(z1, hz1)]].filter(r => r[1] - r[0] > 0.01 && r[3] - r[2] > 0.01); };
  for (const r of [...around(0, 42, 0, 36), [0, 18, -10, 0]]) { box(r[0], r[1], 9, 9.7, r[2], r[3], ceilM); flo(r[0], r[1], r[2], r[3], 10, hard, 0.3); }
  flo(17, 28.5, 0, 8, 10.03, vinylM, 0.1); flo(16, 27.5, 25.5, 36, 10.03, vinylM, 0.1);
  { const [hx0, hx1, hz0, hz1] = HOLE; addSlab(rectW(0, 42, -10, 36).length && [P(0, -10), P(18, -10), P(18, 0), P(42, 0), P(42, 36), P(0, 36)], [rectW(hx0, hx1, hz0, hz1)], F1 * K); }
  // ceilings upstairs and in the one-storey parts (also what the game reads as "indoors")
  box(0, 42, 17.8, 18, 0, 36, ceilM); box(0, 18, 17.8, 18, -10, 0, ceilM);
  addSlab([P(0, -10), P(18, -10), P(18, 0), P(42, 0), P(42, 36), P(0, 36)], [], F2 * K);
  box(-14, 0, 9, 9.3, 0, 32, ceilM); box(42, 52, 9, 9.3, 4, 30, ceilM);

  // ---------- main stair: climbs south across the house from the foyer (x 23, y 0) to the upstairs hall (x 11.5, y 10) ----------
  // built like every other stair in the game: a solid stepped mass from the floor up, a walkable ramp on top, closed sides
  // (the low end is open on the foyer side and straight on from the living room), no railings
  { const n = 16, run = (23 - 11.5) / n, rise = 10 / n, tread = mat('oak', C.oak);
    for (let i = 0; i < n; i++) { const xa = 23 - (i + 1) * run, xb = 23 - i * run, top = (i + 1) * rise; box(xa, xb, 0.12, top - 0.12, 14.5, 18, white); box(xa, xb, top - 0.12, top, 14.5, 18, tread); }
    const s0 = P(23, 14.5);
    addStair({ ox: s0[0], oz: s0[1], ux: 0, uz: 1, vx: 1, vz: 0, len: 11.5 * K, wid: 3.5 * K, y0: 0, y1: F1 * K });
    seg(11.5, 14.5, 23, 14.5, 0, 9.6); seg(11.5, 18, 23 - 11.5 * 0.3, 18, 0, 9.6); seg(11.5, 14.5, 11.5, 18, 0, 9.6);
  }

  // ---------- roofs ----------
  // gambrel over the main block, ridge along x: eave 18 at z -0.9 / 36.9, knee 23 at z 5.5 / 30.5, ridge 26 at z 18
  const PROF = [[-0.9, 18], [5.5, 23], [18, 26], [30.5, 23], [36.9, 18]];
  { const sh = new THREE.Shape(); sh.moveTo(PROF[0][0], PROF[0][1]); for (const [z, y] of PROF.slice(1)) sh.lineTo(z, y);
    const inner = PROF.slice().reverse().map(([z, y]) => [z, y - 0.6]); for (const [z, y] of inner) sh.lineTo(z, y); sh.lineTo(PROF[0][0], PROF[0][1]);
    // the profile is drawn in (z, y) and extruded 43.2 ft; turning it -90 degrees about y runs the extrusion along x (from -43.2 to 0)
    const ge = new THREE.ExtrudeGeometry(sh, { depth: 43.2, bevelEnabled: false }); ge.rotateY(-Math.PI / 2);
    const me = new THREE.Mesh(ge, roofM); me.position.x = 42.6; me.castShadow = me.receiveShadow = true; g.add(me);
    // gable ends (siding) with a half-round attic vent
    for (const xg of [0, 42]) { const gs = new THREE.Shape(); gs.moveTo(0, 18); const pts = [[0, 18.6], [5.5, 22.4], [18, 25.4], [30.5, 22.4], [36, 18.6], [36, 18]]; for (const [z, y] of pts) gs.lineTo(z, y); gs.lineTo(0, 18);
      const gg = new THREE.ExtrudeGeometry(gs, { depth: T, bevelEnabled: false }); gg.rotateY(-Math.PI / 2); const gm = new THREE.Mesh(gg, siding(8)); gm.position.set(xg + T / 2, 0, 0); gm.castShadow = true; g.add(gm);
      const vent = new THREE.Mesh(new THREE.CircleGeometry(1.4, 16, 0, Math.PI), white); vent.position.set(xg + (xg ? 1 : -1) * (T / 2 + 0.02), 22, 18); vent.rotation.y = xg ? Math.PI / 2 : -Math.PI / 2; g.add(vent);
      const vd = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16, 0, Math.PI), mat('vent', 0x3a3e42)); vd.position.copy(vent.position); vd.position.x += (xg ? 1 : -1) * 0.02; vd.rotation.y = vent.rotation.y; g.add(vd); }
  }
  // rear projection: front-to-back gable, eaves 18 at x -0.6 / 18.6, ridge 22.5 at x 9
  { const sh = new THREE.Shape([[-0.6, 18], [9, 22.5], [18.6, 18], [18.6, 17.4], [9, 21.9], [-0.6, 17.4]].map(([x, y]) => new THREE.Vector2(x, y)));
    const ge = new THREE.ExtrudeGeometry(sh, { depth: 10.9, bevelEnabled: false }); const me = new THREE.Mesh(ge, roofM); me.position.z = -10.6; me.castShadow = true; g.add(me);
    const gs = new THREE.Shape([[0, 18], [9, 21.9], [18, 18]].map(([x, y]) => new THREE.Vector2(x, y))); const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(gs, { depth: T, bevelEnabled: false }), siding(4)); gm.position.z = -10 - T / 2; g.add(gm); }
  // wing and sunroom: nearly flat roofs with a white fascia; the sunroom gets a wide overhang
  box(-14.6, 0, 10, 10.7, -0.6, 32.6, mat('low', C.lowRoof)); box(-14.7, 0, 9.7, 10, -0.7, 32.7, white);
  box(42, 53, 10, 10.6, 3, 31, mat('low', C.lowRoof)); box(42, 53.1, 9.7, 10, 2.9, 31.1, white);
  cyl(52, 30, 0.45, 0, 9.7, white, 14);   // round corner column of the sunroom
  // chimney: exterior brick, from grade up through the sunroom roof, past the main eave
  const brick = mat('chim', C.chimney); box(42.2, 45, 10.6, 31.5, 12.5, 16.5, brick); /* starts at the sunroom roof: nothing stands in the sunroom */ box(42, 45.2, 31.2, 31.6, 12.3, 16.7, mat('cap', 0x6e3a2a));
  // fireplace inside the living room
  box(41, 42, 0, 4.5, 12.6, 16.9, brick); box(41.1, 41.6, 0.4, 2.8, 13.5, 16, mat('fire', 0x111111)); box(40.7, 42, 4.5, 4.8, 12.4, 17.1, white);
  // roof collision (rough): stand on the gambrel, the rear gable, the flat roofs; chimney is solid
  addPoly(rectW(-0.6, 42.6, -0.9, 5.5), 20.5 * K, { y0: F2 * K, name: NAME }); addPoly(rectW(-0.6, 42.6, 30.5, 36.9), 20.5 * K, { y0: F2 * K, name: NAME });
  addPoly(rectW(-0.6, 42.6, 5.5, 30.5), 24.8 * K, { y0: F2 * K, name: NAME }); addPoly(rectW(-0.6, 18.6, -10.6, -0.9), 20.2 * K, { y0: F2 * K, name: NAME });
  addSlab(rectW(-14.6, 0, -0.6, 32.6), [], 10.7 * K); addSlab(rectW(42, 53, 3, 31), [], 10.6 * K);
  solid(42.2, 45, 12.5, 16.5, 31.5, 10.6);

  // ---------- front portico, lanterns, house number, stoop ----------
  box(16, 22, 8.4, 8.8, 36.2, 39.6, white); cyl(16.6, 39, 0.35, 0, 8.4, white); cyl(21.4, 39, 0.35, 0, 8.4, white);
  addCircle(...P(16.6, 39), 0.35 * K, 8.4 * K); addCircle(...P(21.4, 39), 0.35 * K, 8.4 * K); addSlab(rectW(16, 22, 36.2, 39.6), [], 8.8 * K);
  box(16.8, 21.2, 0, 0.18, 36.2, 39.5, mat('stoop', C.brickRed));
  for (const lx of [16.9, 21.1]) { box(lx - 0.3, lx + 0.3, 5.2, 6.4, 36.25, 36.75, blackM); box(lx - 0.2, lx + 0.2, 5.35, 6.2, 36.3, 36.8, toon(0xffd27a, { emissive: 0x9a6a10, noCache: true })); }
  { const n = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshBasicMaterial({ map: tex(128, 48, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#1c1c1c'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('106', w / 2, h / 2 + 2); }) })); n.position.set(19, 7.85, 36.3); g.add(n); }

  // ---------- bathroom fixtures ----------
  // toilet against a wall at z = zw (face = +1: it faces +z, away from a wall at its back; -1: the other way)
  const porc = toon(0xf7f7f4, { emissive: 0x4a4a48, noCache: true });
  function toilet(x, zw, face, y) {
    const zt = zw + face * 0.45; box(x - 0.9, x + 0.9, y + 1.6, y + 3.1, Math.min(zt, zt + face * 0.75), Math.max(zt, zt + face * 0.75), porc);     // tank
    box(x - 0.95, x + 0.95, y + 3.1, y + 3.25, Math.min(zt - face * 0.05, zt + face * 0.8), Math.max(zt - face * 0.05, zt + face * 0.8), porc);
    const bowlZ = zt + face * 1.75, bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.6, 1.4, 16), porc); bowl.scale.z = 1.3; bowl.position.set(x, y + 0.85, bowlZ); bowl.castShadow = true; g.add(bowl);
    const seat = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.13, 8, 20), porc); seat.rotation.x = Math.PI / 2; seat.scale.y = 1.3; seat.position.set(x, y + 1.6, bowlZ); g.add(seat);
    const lid = new THREE.Mesh(new THREE.CircleGeometry(0.8, 18), porc); lid.rotation.x = -Math.PI / 2; lid.scale.y = 1.3; lid.position.set(x, y + 1.62, bowlZ); g.add(lid);
    box(x - 0.5, x + 0.5, y, y + 0.3, Math.min(zt + face * 1.2, zt + face * 2.2), Math.max(zt + face * 1.2, zt + face * 2.2), porc);
    solid(x - 0.9, x + 0.9, Math.min(zw, bowlZ + face * 1.1), Math.max(zw, bowlZ + face * 1.1), 1.6, y);
  }
  // walk-in shower: low tray, a glass wall and glass door panel, tiled back, chrome head and pipe
  const glassP = new THREE.MeshStandardMaterial({ color: 0xcfe6ef, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  // gx / gz: which side (x0 or x1, z0 or z1) is open to the room and gets glass; the other two sides are bathroom walls
  function shower(x0, x1, z0, z1, y, gx, gz) {
    box(x0, x1, y + 0.12, y + 0.4, z0, z1, porc);
    box(x0 + 0.2, x1 - 0.2, y + 0.4, y + 0.42, z0 + 0.2, z1 - 0.2, mat('drain', 0xc9d1d6));
    const H = 7.2, chrome = mat('chrome', 0xc0c6cc), wx = gx === x0 ? x1 : x0, wz = gz === z0 ? z1 : z0;
    for (const [px, pz, w, rot] of [[gx, (z0 + z1) / 2, z1 - z0, Math.PI / 2], [(x0 + x1) / 2, gz, x1 - x0, 0]]) { const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, H - 0.4), glassP); pane.position.set(px, y + 0.4 + (H - 0.4) / 2, pz); pane.rotation.y = rot; pane.renderOrder = 3; g.add(pane); }
    box(gx - 0.05, gx + 0.05, y + 0.4, y + H, gz - 0.05, gz + 0.05, chrome);                                     // corner post
    box(Math.min(gx, wx), Math.max(gx, wx), y + H - 0.05, y + H + 0.05, gz - 0.05, gz + 0.05, chrome);          // top rail
    const pz = wz + (gz > wz ? 0.35 : -0.35), px = (x0 + x1) / 2;                                               // pipe + head on the back wall
    box(px - 0.08, px + 0.08, y + 0.4, y + 6.6, pz - 0.08, pz + 0.08, chrome);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.2, 0.18, 14), chrome); head.position.set(px, y + 6.5, pz + (gz > wz ? 0.35 : -0.35)); head.rotation.x = (gz > wz ? 1 : -1) * Math.PI / 2.6; g.add(head);
    seg(gx, z0, gx, z1, y, y + H); seg(x0, gz, x1, gz, y, y + H);
    void wx;
  }
  // ---------- art and posters (the same paintings and dorm posters as the rest of campus) ----------
  // on a wall line axis = c, centred at a, facing +1/-1 across that axis
  const hang = (tex, axis, c, a, y, face, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    const off = c + face * (T / 2 + 0.06);
    if (axis === 'x') { m.position.set(off, y, a); m.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2; } else { m.position.set(a, y, off); m.rotation.y = face > 0 ? 0 : Math.PI; }
    g.add(m);
  };
  const PW = 4.4, PH = 3.33, SW = 2.3, SH = 3.45;
  hang(paintingTexture('quad'), 'x', 23, 9.5, 5.2, +1, PW, PH);      // living room, on the wall across from the fireplace
  hang(paintingTexture('well'), 'x', 0, 26.5, 5.5, +1, PW, PH);       // dining room
  hang(paintingTexture('dusk'), 'z', 11, 19, 5.3, +1, PW * 0.8, PH * 0.8); // foyer
  hang(paintingTexture('ram'), 'z', 0, 11, 14.6, -1, PW * 0.8, PH * 0.8);  // window bedroom
  hang(posterTexture('rise'), 'x', 0, 22.6, 14.6, +1, SW, SH);        // Bed 3
  hang(posterTexture('squad'), 'x', 42, 21.5, 14.6, -1, SW, SH);      // Bed 1
  hang(posterTexture('rush'), 'z', 16.5, 37, 14.6, -1, SW, SH);       // Bed 2
  hang(posterTexture('coach'), 'z', 13.5, 6.5, 14.6, -1, SW, SH);     // Bed 4
  hang(posterTexture('rise'), 'z', 10, -6.25, 5.2, +1, SW * 0.85, SH * 0.85); // wing bedroom
  disposeArt();

  // ---------- furniture (heights above each floor) ----------
  const furn = (x0, x1, z0, z1, h, c, y = 0, coll = true) => { box(x0, x1, y + (y ? 0 : 0.12), y + h, z0, z1, typeof c === 'number' ? mat('f' + c, c) : c); if (coll && h > 1.2) solid(x0, x1, z0, z1, y + h, y); };
  const counter = mat('ctr', 0xe9e4d8), cab = mat('cab', C.cabinet), appl = mat('appl', 0xf4f4f2);
  // kitchen
  /* side run starts past the fridge corner and is cut round the stove, so no two boxes share a face (no flicker) */ for (const [za, zb] of [[2.9, 8], [10.5, 15]]) { furn(0.3, 2.3, za, zb, 3, cab); box(0.2, 2.5, 3, 3.2, za, zb, counter); } furn(7.5, 12.2, 0.3, 2.3, 3, cab); box(7.5, 12.2, 3, 3.2, 0.2, 2.5, counter); // back-wall run sits past the porch door (x 4-7)
  box(0.25, 1.4, 5.2, 7.6, 2.9, 15, cab); box(7.5, 12.2, 5.2, 7.6, 0.25, 1.4, cab);
  furn(0.3, 2.6, 0.3, 2.7, 6.2, appl); /* fridge in the corner by the porch door */ furn(0.3, 2.35, 8, 10.5, 3.1, appl); box(0.5, 2.15, 3.1, 3.17, 8.25, 10.25, blackM); /* cooktop sits inside the stove's edges */
  // utility room: two fridges
  furn(16, 18.5, 0.3, 2.3, 6, appl); furn(19, 21.5, 0.3, 2.3, 6, appl);
  // dining
  furn(4, 11, 23, 30, 2.6, 0x4a2e1e); for (const [cx, cz] of [[5, 22], [8, 22], [5, 31], [8, 31], [3, 26.5], [12, 26.5]]) furn(cx - 0.7, cx + 0.7, cz - 0.7, cz + 0.7, 1.6, 0x4a2e1e, 0, false);
  furn(0.3, 1.2, 29, 35.5, 6.5, 0x7a5232);
  // living room (from the house photo): window wall has the double-decker (gray couch on the floor, navy sofa up on a
  // wooden platform behind it), fireplace on the right wall with the TV over the mantel, lamp table in that corner,
  // a beige couch on the left facing the fireplace, a big wooden coffee table on a rug in the middle
  { const x0 = 25.6, x1 = 34.4, z0 = 0.3, zP = 3.4, zG = 6.8, PT = 2.5;
    const wood = mat('ddWood', 0x8a6a45), navy = mat('ddNavy', 0x1c2638), navyC = mat('ddNavyC', 0x25324a), gray = mat('ddGray', 0x9a968c), grayC = mat('ddGrayC', 0xaaa69b);
    box(x0, x1, 0.12, PT, z0, zP, wood); solid(x0, x1, z0, zP, PT);                                                  // platform
    box(x0 + 0.3, x1 - 0.3, PT, PT + 1.3, z0 + 1.0, zP - 0.05, navy); box(x0 + 0.5, x1 - 0.5, PT + 1.3, PT + 1.55, z0 + 1.05, zP - 0.15, navyC); // navy seat
    box(x0 + 0.3, x1 - 0.3, PT, PT + 3.6, z0, z0 + 1.0, navy); for (const xa of [x0, x1 - 0.6]) box(xa, xa + 0.6, PT, PT + 2.2, z0, zP - 0.05, navy); // back, arms
    for (const xm of [x0 + 3.1, x0 + 5.8]) box(xm - 0.04, xm + 0.04, PT + 1.3, PT + 3.4, z0 + 0.95, z0 + 1.0, navyC);   // recliner seams
    solid(x0 + 0.6, x1 - 0.6, z0 + 1.0, zP, PT + 1.3, PT);
    box(x0, x1, 0.12, 1.25, zP, zG, gray); box(x0 + 0.5, x1 - 0.5, 1.25, 1.6, zP + 1.0, zG - 0.1, grayC); solid(x0, x1, zP, zG, 1.25); // gray seat
    box(x0, x1, 1.25, PT, zP, zP + 1.0, gray); solid(x0, x1, zP, zP + 1.0, PT, 1.25);                                  // its back, level with the platform
    for (const xa of [x0, x1 - 0.7]) box(xa, xa + 0.7, 1.25, 2.1, zP, zG, gray);
  }
  { const beige = mat('beige', 0xc9b48a), beigeC = mat('beigeC', 0xd8c59c);                                          // beige couch, facing the fireplace
    box(23.4, 26.6, 0.12, 1.3, 8, 18, beige); box(24.4, 26.5, 1.3, 1.65, 8.6, 17.4, beigeC); box(23.4, 24.4, 1.3, 3.0, 8, 18, beige);
    for (const za of [8, 17.3]) box(23.4, 26.6, 1.3, 2.2, za, za + 0.7, beige); solid(23.4, 26.6, 8, 18, 1.3); }
  { const sofa = mat('sofa3', 0x6f6a63), sofaC = mat('sofa3C', 0x7d7870);                                            // couch along the front windows
    box(26, 38, 0.12, 1.3, 32.4, 35.7, sofa); box(26.6, 37.4, 1.3, 1.65, 32.6, 34.9, sofaC); box(26, 38, 1.3, 2.9, 34.9, 35.7, sofa);
    for (const xa of [26, 37.3]) box(xa, xa + 0.7, 1.3, 2.2, 32.4, 35.7, sofa); for (const xm of [30, 34]) box(xm - 0.03, xm + 0.03, 1.31, 1.66, 32.6, 34.9, sofa); solid(26, 38, 32.4, 35.7, 1.3); }
  // two mounted deer heads on the front wall: one between the windows, one in the corner past them
  for (const xd of [31.5, 39.6]) { const plq = mat('plaque', 0x5a3a22), hide = mat('deer', 0x8a6040), dark = mat('deerDk', 0x3e2a1c), ant = mat('antler', 0xe6dcc4), yd = 6.9, zw = 35.6;
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), plq); pl.rotation.x = Math.PI / 2; pl.scale.y = 1; pl.scale.x = 0.8; pl.position.set(xd, yd, zw); g.add(pl);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.8, 10), hide); neck.rotation.x = Math.PI / 2 - 0.3; neck.position.set(xd, yd - 0.05, zw - 0.4); g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), hide); head.scale.set(0.85, 0.9, 1.3); head.position.set(xd, yd + 0.1, zw - 0.85); g.add(head);
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.5, 10), hide); snout.rotation.x = Math.PI / 2; snout.position.set(xd, yd - 0.02, zw - 1.2); g.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), dark); nose.position.set(xd, yd + 0.0, zw - 1.45); g.add(nose);
    for (const sd of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 8), hide); ear.rotation.z = sd * 1.2; ear.position.set(xd + sd * 0.32, yd + 0.32, zw - 0.75); g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), dark); eye.position.set(xd + sd * 0.2, yd + 0.17, zw - 1.0); g.add(eye);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.9, 6), ant); beam.position.set(xd + sd * 0.35, yd + 0.75, zw - 0.75); beam.rotation.z = -sd * 0.55; g.add(beam);
      for (const [h, r] of [[0.25, 0.3], [0.5, 0.25], [0.75, 0.2]]) { const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, r, 6), ant); tine.position.set(xd + sd * (0.2 + h * 0.45), yd + 0.4 + h * 0.7, zw - 0.75 - 0.08); tine.rotation.z = sd * 0.2; g.add(tine); } } }
  box(26.5, 39.5, 0.12, 0.16, 7.5, 20, mat('rug', 0x9b6a6a)); box(27.3, 38.7, 0.16, 0.17, 8.3, 19.2, mat('rug2', 0x7f9c9c));   // rug
  furn(29, 34.5, 10.5, 15.5, 1.6, 0x5a3a22);                                                                          // coffee table
  furn(39.3, 41.6, 0.6, 2.9, 2.2, 0x6b4a32); box(40.2, 40.7, 2.2, 3.6, 1.5, 2.0, mat('lampB', 0x3f6fb5)); box(39.8, 41.1, 3.6, 4.6, 1.1, 2.4, mat('shade', 0xefe6cf)); // lamp table in the corner
  box(41.45, 41.7, 5.3, 9.0, 11.6, 17.9, blackM); box(41.4, 41.45, 5.4, 8.9, 11.7, 17.8, mat('tvGlass', 0x10141c)); // TV over the mantel
  // sunroom desks + chairs
  furn(43, 45.5, 6, 12, 2.6, 0x8a5a36); furn(47, 50, 20, 23, 2.6, 0x8a5a36); furn(45.7, 47, 8, 9.5, 1.8, 0x2a2a2a, 0, false); furn(47.8, 49.2, 23.3, 24.8, 1.8, 0x2a2a2a, 0, false);
  // wing: two beds (blue bedding), shower + toilet
  for (const [z0, z1] of [[15, 21], [24, 30]]) { furn(-13, -9, z0, z1, 2, 0x3f6fb5); box(-13, -12.5, 0.12, 3.2, z0, z1, mat('hb', 0x6b4a32)); }
  shower(-13.7, -10.2, 0.3, 3.8, 0, -10.2, 3.8); toilet(-6.8, 0.3, +1, 0);   // wing bath
  // back porch breakfast table, pantry shelving
  furn(3, 7, -7, -3, 2.6, 0x8a5a36); furn(11.3, 17.7, -9.7, -8.5, 6, 0x8a5a36);
  // upstairs
  const U = F1;
  { /* bunk bed (Bed 4): open frame on four posts, two mattresses, along the wall and clear of the doorway (door at x 2-4.5 on z=0) */
    const bx0 = 0.4, bx1 = 3.7, bz0 = 5.2, bz1 = 11.8, wd = mat('bunkW', 0x8a5a36), mt = mat('bunk', 0x3f6fb5), sh = mat('bunkS', 0xf2f0ea);
    for (const px of [bx0, bx1 - 0.25]) for (const pz of [bz0, bz1 - 0.25]) box(px, px + 0.25, U, U + 4.6, pz, pz + 0.25, wd);
    for (const y of [0.9, 3.0]) { box(bx0, bx1, U + y, U + y + 0.3, bz0, bz1, wd); box(bx0 + 0.15, bx1 - 0.15, U + y + 0.3, U + y + 0.75, bz0 + 0.15, bz1 - 0.15, mt); box(bx0 + 0.4, bx1 - 0.4, U + y + 0.75, U + y + 0.95, bz0 + 0.3, bz0 + 1.3, sh); }
    box(bx1 - 0.1, bx1 + 0.05, U + 3.75, U + 4.3, bz0 + 1.8, bz1 - 0.25, wd);   /* little guard on the top bunk */
    solid(bx0, bx1, bz0, bz1, 1.65 + U, U); }
  furn(1, 4.5, -9.5, -3.5, 2, 0xd9d4c7, U); furn(13, 16.5, -9.5, -3.5, 2, 0xd9d4c7, U);                       // window bedroom
  furn(37.5, 41.5, 1, 7.5, 2, 0x7a9bc4, U); furn(37.5, 41.5, 9, 15.5, 2, 0x7a9bc4, U);                       // Bed 2
  furn(1, 5, 27, 34, 2, 0xc4a77a, U); furn(10, 15, 34.5, 35.7, 2.6, 0x8a5a36, U);                            // Bed 3
  furn(37, 41.5, 28, 35, 2, 0x9fb0c7, U); furn(28, 33, 34.5, 35.7, 2.6, 0x8a5a36, U);                        // Bed 1
  shower(24.6, 28.2, 0.3, 3.9, U, 24.6, 3.9); toilet(19.5, 0.3, +1, U);           // hall bath
  shower(16.3, 20.1, 32.1, 35.7, U, 20.1, 32.1); toilet(24.8, 35.7, -1, U);         // shared bath
  // AC condenser, electric meter
  furn(18.5, 21.5, -3.2, -0.2, 3, 0x9aa0a5); box(19, 21, 3, 3.05, -2.9, -0.5, blackM);
  box(-14.6, -14.25, 3.5, 5.3, 1, 2.4, mat('meter', 0x8e9499));

  // ---------- garage: 20 x 20 ft, hip roof, open door on the north face ----------
  { const gy = 8; wall('z', -66, 22, 42, 0, gy, [], -1); wall('z', -46, 22, 42, 0, gy, [Wn(26, 30), Wn(34, 38)], +1); wall('x', 22, -66, -46, 0, gy, [], -1); wall('x', 42, -66, -46, 0, gy, [D(-62, -50, 1, { y1: 7 })], +1);
    flo(22, 42, -66, -46, 0.1, mat('conc', 0x9a9a96));
    const hip = new THREE.Mesh(new THREE.ConeGeometry(15.6, 5, 4, 1), mat('roof', C.roof)); hip.rotation.y = Math.PI / 4; hip.position.set(32, gy + 2.5, -56); hip.castShadow = true; g.add(hip);
    addSlab(rectW(22, 42, -66, -46), [], gy * K); addFootprint(rectW(22, 42, -66, -46), gy * K, { name: NAME }); }

  // ---------- raised gravel patio with a fieldstone retaining wall and 3 concrete steps ----------
  const stoneM = mat('stone', C.stone);
  { box(20, 46, 0, 1.7, -42, -16, mat('grav', C.gravel)); solid(20, 46, -42, -16, 1.7);
    for (const [x0, x1, z0, z1] of [[19.5, 46.5, -16.5, -15.9], [19.5, 46.5, -42.6, -42], [19.5, 20.1, -42.6, -15.9], [45.9, 46.5, -42.6, -15.9]]) box(x0, x1, 0, 1.85, z0, z1, stoneM);
    for (let s = 0; s < 3; s++) { const h = (s + 1) * 0.57, z1 = -13 - s; box(24, 28, 0, h, z1 - 1, z1, mat('conc', 0x9a9a96)); solid(24, 28, z1 - 1, z1, h); }
    const mint = mat('mint', C.mint), y0 = 1.7;
    for (const [cx, cz] of [[27, -30], [30.5, -30]]) { box(cx - 0.8, cx + 0.8, y0, y0 + 1.5, cz - 0.8, cz + 0.8, mint); box(cx - 0.8, cx + 0.8, y0 + 1.5, y0 + 3, cz + 0.6, cz + 0.8, mint); }
    box(28.2, 29.3, y0, y0 + 1.8, -30.5, -29.5, mint); box(34, 39, y0, y0 + 1.6, -39, -37.6, mint); box(34, 39, y0 + 1.6, y0 + 3.3, -39, -38.7, mint);
    box(38, 43, y0, y0 + 2.6, -26, -22, mat('f9067444', 0x8a5a36)); for (const [cx, cz] of [[37.2, -24], [43.8, -24], [40.5, -21]]) box(cx - 0.7, cx + 0.7, y0, y0 + 2.6, cz - 0.7, cz + 0.7, blackM); }

  // ---------- trees, shrubs, walls, poles ----------
  // big beech out back, copper-brown leaves, with a rope swing, a disc swing and string lights to the porch corner
  { const bx = 6, bz = -44; cyl(bx, bz, 1.8, 0, 24, mat('bark', 0x8f877d), 10); addCircle(...P(bx, bz), 1.8 * K, 24 * K);
    for (const [ox, oy, oz, r] of [[0, 30, 0, 14], [7, 27, 4, 9], [-7, 28, -3, 9], [3, 35, -5, 8], [-4, 26, 7, 8]]) { const me = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat('beech', C.beech)); me.position.set(bx + ox, oy, bz + oz); me.castShadow = true; g.add(me); }
    const rope = mat('rope', 0xd7c49a); for (const dz of [-1.2, 1.2]) box(bx + 8 - 0.05, bx + 8 + 0.05, 2, 22, bz + 3 + dz - 0.05, bz + 3 + dz + 0.05, rope); box(bx + 7.2, bx + 8.8, 2, 2.2, bz + 1.6, bz + 4.4, mat('seat', 0x8a5a36));
    box(bx - 6 - 0.05, bx - 6 + 0.05, 2.5, 22, bz - 4 - 0.05, bz - 4 + 0.05, rope); cyl(bx - 6, bz - 4, 1, 2.3, 2.5, mat('disc', 0x2e6fb0), 14);
    const bulb = toon(0xfff0b0, { emissive: 0xb89a30, noCache: true }); for (let t = 0; t <= 1.001; t += 0.07) { const x = bx + (0 - bx) * t, z = bz + (-10 - bz) * t, y = 16 - Math.sin(t * Math.PI) * 4 - t * 6; const s = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 5), bulb); s.position.set(x, y, z); g.add(s); } }
  // (the lot's other trees are ordinary campus trees, listed in map.json's trees)
  // camellia / holly shrubs
  for (const [x, z] of [[-17, 35], [47, 34], [36, 40], [-18, 18], [51.5, -4], [63, -12]]) { const me = new THREE.Mesh(new THREE.IcosahedronGeometry(3.6, 1), mat('shrub', 0x2f4a2e)); me.scale.y = 0.85; me.position.set(x, 3, z); me.castShadow = true; g.add(me); addCircle(...P(x, z), 3.2 * K, 6 * K); }
  // dry-laid fieldstone walls (front with a gap for the walk, along the driveway, along the south side)
  const fstone = (x0, x1, z0, z1, h = 2.6) => { box(x0, x1, 0, h, z0, z1, stoneM); solid(x0, x1, z0, z1, h); };
  fstone(-22, 16, 51.1, 52.9); fstone(22, 54, 51.1, 52.9); fstone(65.1, 66.9, -15, 53); fstone(-22.4, -20.6, -12, 51);
  // neighbour's brick pier wall at the very back
  for (let x = -22; x <= 30; x += 10) box(x - 0.8, x + 0.8, 0, 7, -97, -95.4, mat('pier', 0x9c3f2c));
  box(-22, 30, 0.5, 6.4, -96.6, -95.8, mat('panel', 0x2e3236)); solid(-22.8, 30.8, -97, -95.4, 7);
  // utility poles with three wires, and the service drop to the wing's back corner
  { const poles = [[-24, -60], [-24, -15], [-24, 32], [-24, 80]], pm = mat('pole', 0x6b5a48);
    for (const [x, z] of poles) { cyl(x, z, 0.5, 0, 34, pm, 8); box(x - 0.3, x + 0.3, 31, 31.5, z - 3, z + 3, pm); addCircle(...P(x, z), 0.5 * K, 34 * K); }
    const wireM = new THREE.LineBasicMaterial({ color: 0x1c1c1c });
    for (const dz of [-2.5, 0, 2.5]) for (let i = 0; i + 1 < poles.length; i++) { const [ax, az] = poles[i], [bx2, bz2] = poles[i + 1], pts = []; for (let t = 0; t <= 1.0001; t += 0.1) pts.push(new THREE.Vector3(ax + (bx2 - ax) * t, 31.6 - Math.sin(t * Math.PI) * 2.2, az + (bz2 - az) * t + dz)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); }
    const drop = []; for (let t = 0; t <= 1.0001; t += 0.1) drop.push(new THREE.Vector3(-24 + 10 * t, 31 - t * 21 - Math.sin(t * Math.PI) * 2, -15 + 15 * t)); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(drop), wireM)); }

  // ---------- footprints, clear zones (no random trees on the lot), loot ----------
  addFootprint([P(0, -10), P(18, -10), P(18, 0), P(42, 0), P(42, 36), P(0, 36)], F2 * K, { name: NAME });
  addFootprint(rectW(-14, 0, 0, 32), F1 * K, { name: NAME }); addFootprint(rectW(42, 52, 4, 30), F1 * K, { name: NAME });
  for (const [x, z, r] of [[19, 13, 36], [33, -29, 17], [32, -56, 15], [59.5, 20, 9], [59.5, 45, 8], [19, 46, 6], [6, -44, 45]]) /* the beech stands alone */ { const [wx, wz] = P(x, z); (W.clearZones ||= []).push({ x: wx, z: wz, r: r * K }); }
  const chest = (x, z, y = 0, yaw = 0) => { const [wx, wz] = P(x, z); (W.fixedChests ||= []).push({ x: wx, y: y * K + 0.06, z: wz, yaw }); };
  chest(34, 6); chest(34, 25, F1); chest(32, -60); chest(9, -7, F1);
  const spot = (x, z, y = 0) => { const [wx, wz] = P(x, z); W.spots.push({ x: wx, y: y * K + 0.06, z: wz, level: y ? 1 : 0, bid: b }); };
  spot(7, 9); spot(7, 34); spot(47, 16); spot(-8, 22); spot(19, 30); spot(7, 26, F1); spot(4, 10, F1); spot(20, 12, F1); spot(37, 30, F1); spot(33, -30, 1.7);
  W.parkPlace = { x: P(19, 45)[0], z: P(19, 45)[1], look: P(19, 30) };
  return g;
}
