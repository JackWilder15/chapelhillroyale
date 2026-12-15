// South Campus by Ridge Road (user's photos and aerial): Chase Dining Hall — a tall brick gabled bay with a great round-headed
// arch over a dark glass wall and the doors, and on its courtyard side a glass dining pavilion under a cantilevered glass
// canopy on grey fins — Ram's Head Recreation Center — brick with tan stone bands, a dark standing-seam roof and a gabled
// entrance bay with a stone panel, twin windows and two pairs of doors — and the courtyard between them: lawn, brick walks
// on the diagonal, low stone walls, old-style lamps and young trees.
import { THREE, toon, nameText } from './core.js';
import { addPoly, addSeg, pointInPoly, attachToRoof, W } from './world.js';

// a frame on one face of a building: u along A->B, o outward. Returns box/plane helpers in that frame.
export function faceKit(scene, b, A, B) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
  let nx = dz, nz = -dx; { const mx = (A[0] + B[0]) / 2 + nx * 1.5, mz = (A[1] + B[1]) / 2 + nz * 1.5; if (pointInPoly(mx, mz, b.p)) { nx = -nx; nz = -nz; } }
  const toW = (u, o) => [A[0] + dx * u + nx * o, A[1] + dz * u + nz * o];
  const g = new THREE.Group(); g.position.set(A[0], 0, A[1]); g.rotation.y = -Math.atan2(dz, dx); scene.add(g);
  const zs = (() => { const v = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); return Math.sign(v.x * nx + v.z * nz) || 1; })(), O = o => o * zs;
  const bx = (u0, u1, y0, y1, o0, o1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), y1 - y0, Math.abs(o1 - o0)), typeof m === 'number' ? toon(m) : m); me.position.set((u0 + u1) / 2, (y0 + y1) / 2, O((o0 + o1) / 2)); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  const face = (m, u, y, o, w, h) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(u, y, O(o)); p.rotation.y = zs < 0 ? Math.PI : 0; g.add(p); return p; };
  const poly = (u0, u1, o0, o1) => [toW(u0, o0), toW(u1, o0), toW(u1, o1), toW(u0, o1)];
  const solid = (u0, u1, o0, o1, h, y0 = 0) => addPoly(poly(Math.min(u0, u1), Math.max(u0, u1), Math.min(o0, o1), Math.max(o0, o1)), h, { y0 });
  const gable = (u0, u1, y, rise, o0, o1, m) => { const w = u1 - u0, s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, rise); s.closePath();
    const me = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: Math.abs(o1 - o0), bevelEnabled: false }), typeof m === 'number' ? toon(m) : m); me.position.set((u0 + u1) / 2, y, O(zs > 0 ? Math.min(o0, o1) : Math.max(o0, o1))); me.castShadow = true; g.add(me); return me; };
  return { L, g, toW, O, zs, bx, face, poly, solid, gable };
}

// real brick paving: running-bond red bricks with pale mortar, repeated per metre so every walk reads as brick close up
const BRICK_TEX = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#c9b39e'; x.fillRect(0, 0, 256, 256);
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const bh = 32, bw = 64;
  for (let row = 0; row < 8; row++) for (let k = -1; k < 5; k++) { const v = r(); x.fillStyle = v < .3 ? '#a85a40' : v < .6 ? '#b4644a' : v < .85 ? '#9c5038' : '#bd6e52'; x.fillRect(k * bw + (row % 2) * bw / 2 + 2, row * bh + 2, bw - 4, bh - 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
export function brickMat(lenM, widM) { const t = BRICK_TEX.clone(); t.repeat.set(lenM / 2, widM / 2); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }); }
const GLASS = () => new THREE.MeshStandardMaterial({ color: 0x2b3b47, roughness: 0.1, metalness: 0.45 });
const paneTex = (cols, rows, bg = '#34444f', bar = '#efeadf') => { const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 128, 160); x.fillStyle = 'rgba(160,190,210,.25)'; x.fillRect(0, 0, 128, 60);
  x.fillStyle = bar; for (let i = 0; i <= cols; i++) x.fillRect(i * 128 / cols - 2, 0, 4, 160); for (let j = 0; j <= rows; j++) x.fillRect(0, j * 160 / rows - 2, 128, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function buildChase(scene, b) {
  const TAN = 0xd9c7a2, BR = 0x9b4a34;
  // ---- the arched entrance bay on the west face (by the door)
  { const K = faceKit(scene, b, [460.0, 682.7], [470.2, 662.3]), c = K.L / 2, w = 11, H = b.h + 1.5;
    K.bx(c - w / 2, c + w / 2, 0, H, 0, 1.2, BR); K.gable(c - w / 2 - 0.3, c + w / 2 + 0.3, H, 3.2, -0.4, 1.5, BR); K.bx(c - w / 2 - 0.35, c + w / 2 + 0.35, H - 0.2, H, -0.4, 1.55, 0xd8d2c4);
    K.bx(c - 4, c + 4, H - 2.6, H - 1.4, 1.2, 1.3, TAN); // stone panel high in the gable wall
    // the great arch: tan jambs, a dark recess, glass, doors under a stone band
    const aw = 6.4, ah = 9.6; K.bx(c - aw / 2 - 0.5, c - aw / 2, 0, ah, 1.2, 1.35, TAN); K.bx(c + aw / 2, c + aw / 2 + 0.5, 0, ah, 1.2, 1.35, TAN);
    K.bx(c - aw / 2, c + aw / 2, 3.2, ah, 1.18, 1.22, 0x1e252b); K.bx(c - aw / 2, c - 1.45, 0.02, 3.2, 1.18, 1.22, 0x1e252b); K.bx(c + 1.45, c + aw / 2, 0.02, 3.2, 1.18, 1.22, 0x1e252b); // the middle stays open: it's the way in
    { const arc = new THREE.Mesh(new THREE.TorusGeometry(aw / 2 + 0.25, 0.32, 8, 24, Math.PI), toon(BR)); arc.position.set(c, ah, K.O(1.32)); arc.rotation.y = K.zs < 0 ? Math.PI : 0; K.g.add(arc);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(aw / 2, 24, 0, Math.PI), toon(0x1e252b)); fill.position.set(c, ah, K.O(1.25)); fill.rotation.y = K.zs < 0 ? Math.PI : 0; K.g.add(fill); }
    K.face(new THREE.MeshStandardMaterial({ map: paneTex(3, 2), roughness: 0.2 }), c, 6.8, 1.26, aw - 0.6, 3.4);
    K.bx(c - aw / 2, c + aw / 2, 4.2, 5.2, 1.22, 1.4, TAN); { const nc = document.createElement('canvas'); nc.width = 512; nc.height = 64; const x = nc.getContext('2d'); x.fillStyle = '#d9c7a2'; x.fillRect(0, 0, 512, 64); nameText(x, 'Chase Hall', 512, 64); const t = new THREE.CanvasTexture(nc); t.colorSpace = THREE.SRGBColorSpace; K.face(new THREE.MeshBasicMaterial({ map: t }), c, 4.7, 1.41, 3.0, 0.4); }
    for (const sd of [-1, 1]) { K.bx(c + sd * 2.2 - 0.75, c + sd * 2.2 + 0.75, 0, 3.0, 1.24, 1.3, 0xece9e2); K.face(new THREE.MeshStandardMaterial({ map: paneTex(2, 1), roughness: 0.2 }), c + sd * 2.2, 1.6, 1.31, 1.2, 2.4); K.bx(c + sd * 1.45 - 0.08, c + sd * 1.45 + 0.08, 0, 3.2, 1.2, 1.35, 0xece9e2); }
    K.bx(c - 1.45, c + 1.45, 3.05, 3.25, 1.2, 1.35, 0xece9e2); // white frame round the open doorway
    K.solid(c - w / 2, c - aw / 2, 0, 1.4, H); K.solid(c + aw / 2, c + w / 2, 0, 1.4, H); K.solid(c - aw / 2, c + aw / 2, 0, 1.4, H, ah);
    K.bx(c - 4, c + 4, 0.02, 0.06, 1.3, 9, brickMat(8, 7.7)); }
  // ---- the glass dining pavilion on the courtyard side, under a cantilevered glass canopy on grey fins
  { const K = faceKit(scene, b, [457.7, 708.4], [466.3, 689.7]), u0 = 1.5, u1 = K.L - 1.5, D = 6.5, GH = 5.0, glass = GLASS(), grey = 0x8c979c;
    K.bx(u0, u1, 0, 0.15, 0, D, 0xc7c3bb); K.solid(u0, u1, 0, D, 0.15);
    for (const [a, c2] of [[u0, u1]]) { K.bx(a, c2, 0.15, GH, D - 0.06, D, glass); for (let u = a; u <= c2 + 0.01; u += 2.6) { K.bx(u - 0.07, u + 0.07, 0.15, GH, D - 0.12, D + 0.04, 0x5f686d); } }
    for (const u of [u0, u1]) { K.bx(u - 0.06, u + 0.06, 0.15, GH, 0, D, glass); K.bx(u - 0.2, u + 0.2, 0.15, GH, D - 0.2, D + 0.05, 0xdcdcd8); } // ends, white corner posts
    K.bx(u0 - 0.2, u1 + 0.2, GH, GH + 1.0, 0, D + 0.15, 0x7d878c); // fascia
    K.solid(u0, u1, D - 0.1, D + 0.1, GH); for (const u of [u0, u1]) K.solid(u - 0.1, u + 0.1, 0, D, GH);
    K.solid(u0 - 0.2, u1 + 0.2, 0, D + 0.15, GH + 1.0, GH);
    // the glass canopy: a sloped glass plane reaching out over the walk on grey fins
    const cg = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0 + 3, 0.05, 4.6), new THREE.MeshStandardMaterial({ color: 0x6f9aa6, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3, depthWrite: false }));
    cg.position.set((u0 + u1) / 2, GH + 1.9, K.O(D + 1.9)); cg.rotation.x = K.zs * -0.18; K.g.add(cg);
    for (let u = u0; u <= u1 + 0.01; u += 2.6) { const f = K.bx(u - 0.08, u + 0.08, GH + 1.0, GH + 1.8, D - 0.3, D + 4.0, grey); f.rotation.x = K.zs * -0.18; }
    // tables on the concrete apron under the canopy
    for (let u = u0 + 2; u < u1 - 1; u += 4.5) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), toon(0x2b2d30)); t.position.set(u, 0.75, K.O(D + 2.2)); K.g.add(t); K.bx(u - 0.04, u + 0.04, 0, 0.75, D + 2.16, D + 2.24, 0x2b2d30); }
    K.bx(u0 - 2, u1 + 2, 0.02, 0.06, D, D + 4.5, 0xd2cec6); }
}

export function buildRamsHead(scene, b) {
  const K = faceKit(scene, b, [405.3, 669.8], [451.9, 690.9]), TAN = 0xd9c7a2, BR = 0x9b4a34, H = b.h;
  // stone bands, cornice
  K.bx(0, K.L, 0, 0.9, 0, 0.2, TAN); K.bx(0, K.L, 4.6, 4.9, 0, 0.22, TAN); K.bx(-0.2, K.L + 0.2, H - 0.6, H, 0, 0.4, 0xe6dfcf);
  // windows: tan-framed pairs on two floors
  const pane = new THREE.MeshStandardMaterial({ map: paneTex(3, 3), roughness: 0.2 });
  for (let u = 3; u < K.L - 2; u += 4.2) { if (u < 4.5 || Math.abs(u - 26.5) < 6.8) continue; for (const [y, h] of [[1.6, 2.2], [6.2, 2.6]]) { K.bx(u - 0.95, u + 0.95, y - 0.15, y + h + 0.15, 0, 0.14, TAN); K.face(pane, u, y + h / 2, 0.15, 1.6, h); } }
  // the gabled entrance bay (by the second door), projecting a little, stone panel up the middle with two big windows, two pairs of doors
  { const c = 26.5, w = 11.5, d = 1.6, Hb = H + 1.0;
    K.bx(c - w / 2, c + w / 2, 0, Hb, 0, d, BR); K.gable(c - w / 2 - 0.3, c + w / 2 + 0.3, Hb, 3.4, -0.5, d + 0.4, BR); K.bx(c - w / 2 - 0.35, c + w / 2 + 0.35, Hb - 0.15, Hb, -0.5, d + 0.45, 0xd8d2c4);
    K.bx(c - 2.9, c + 2.9, 0, Hb - 1.6, d, d + 0.08, TAN);
    for (const sd of [-1, 1]) { K.face(new THREE.MeshStandardMaterial({ map: paneTex(3, 3), roughness: 0.2 }), c + sd * 1.35, 7.4, d + 0.09, 2.3, 3.2);
      const dg = new THREE.Group(); dg.position.set(c + sd * 1.4, 0, K.O(d + 0.05)); dg.rotation.y = sd * K.zs * 1.3; K.g.add(dg); // a pair of white doors standing open
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.7, 0.06), toon(0xeceae4)); leaf.position.set(-sd * 0.65, 1.35, 0); dg.add(leaf); const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.3), new THREE.MeshStandardMaterial({ map: paneTex(1, 1), roughness: 0.2, side: THREE.DoubleSide })); gl.position.set(-sd * 0.65, 1.7, 0.04); dg.add(gl);
      K.bx(c + sd * 1.45 - 0.08, c + sd * 1.45 + 0.08, 0, 3.0, d - 0.05, d + 0.12, 0xeceae4); }
    K.bx(c - 1.45, c + 1.45, 2.85, 3.05, d - 0.05, d + 0.12, 0xeceae4);
    K.solid(c - w / 2, c - 2.9, 0, d, Hb); K.solid(c + 2.9, c + w / 2, 0, d, Hb); K.solid(c - 2.9, c + 2.9, 0, d, Hb, 3.0);
    // the brick walk to the doors, lawns either side
    K.bx(c - 2.8, c + 2.8, 0.02, 0.06, d, d + 18, brickMat(5.6, 18)); }
  // dark standing-seam roof: a long hip over the footprint's bounding box in this frame, breakable with the roof
  { let o0 = 0, u0 = 1e9, u1 = -1e9; for (const q of b.p) { const [ax, az] = K.toW(0, 0), [ux, uz] = K.toW(1, 0), [ox, oz] = K.toW(0, 1); const du = (q[0] - ax) * (ux - ax) + (q[1] - az) * (uz - az), dov = (q[0] - ax) * (ox - ax) + (q[1] - az) * (oz - az); u0 = Math.min(u0, du); u1 = Math.max(u1, du); o0 = Math.min(o0, dov); }
    const y = H, rh = 5, oa = o0 - 0.6, ob = 0.6, ho = (ob - oa) / 2, co = (oa + ob) / 2, ua = u0 - 0.6, ub = u1 + 0.6, r = ho;
    const seam = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); x.fillStyle = '#4b5056'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#5f656b'; x.fillRect(0, 0, 3, 8); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(40, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const V = [[ua, y, oa], [ub, y, oa], [ub, y, ob], [ua, y, ob], [ua + r, y + rh, co], [ub - r, y + rh, co]].map(([u, yy, o]) => new THREE.Vector3(u, yy, K.O(o)));
    const T = [[0, 5, 1], [0, 4, 5], [1, 5, 2], [2, 5, 4], [2, 4, 3], [3, 4, 0]], pos = [], uv = [];
    for (const t of T) for (const k of t) { pos.push(V[k].x, V[k].y, V[k].z); uv.push((V[k].x - ua) / (ub - ua), V[k].y - y); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    const roof = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: seam, roughness: 0.55, metalness: 0.4, side: THREE.DoubleSide })); roof.castShadow = true; K.g.add(roof); attachToRoof(b, [roof]); }
}

// the courtyard between Chase and Ram's Head, laid out from the user's aerial: a brick walk down the west side, a long diagonal
// from the north-west corner through a round plaza and on between the two buildings, a branch from the plaza to the Chase wing,
// a walk along Chase's west front, lawns between, lamps along the walks and the small square building in the north lawn
export function buildRamsCourtyard(scene, map) {
  const g = new THREE.Group(); scene.add(g);
  const PX = (px, py) => { const a = px - 838, c = py - 85; return [488.3 + 0.08 * (a * 0.904 - c * 0.429), 636.8 + 0.08 * (a * 0.429 + c * 0.904)]; }; // aerial pixels -> world
  const brick = toon(0xa65640, { polygonOffset: true, polygonOffsetFactor: -2 }), lampM = toon(0x1d2024);
  const walk = (A, B, w) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]) + w * 0.5, m = new THREE.Mesh(new THREE.PlaneGeometry(L, w), brickMat(L, w)); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(B[1] - A[1], B[0] - A[0]); m.position.set((A[0] + B[0]) / 2, 0.04, (A[1] + B[1]) / 2); m.receiveShadow = true; g.add(m); };
  const line = (pts, w, lampEvery = 0) => { const W2 = pts.map(p => PX(...p)); for (let i = 0; i + 1 < W2.length; i++) walk(W2[i], W2[i + 1], w);
    if (lampEvery) { let acc = 0; for (let i = 0; i + 1 < W2.length; i++) { const A = W2[i], B = W2[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
      for (let s = (lampEvery - acc) % lampEvery; s < L; s += lampEvery) lamp(A[0] + dx * s + dz * (w / 2 + 0.6), A[1] + dz * s - dx * (w / 2 + 0.6)); acc = (acc + L) % lampEvery; } } };
  const lamp = (x, z) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.6, 8), lampM); p.position.set(x, 1.8, z); g.add(p); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.5, 6), lampM); h.position.set(x, 3.75, z); g.add(h); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.38, 6), new THREE.MeshBasicMaterial({ color: 0xfff1c9 })); l.position.set(x, 3.75, z); g.add(l); addPoly([[x - 0.12, z - 0.12], [x + 0.12, z - 0.12], [x + 0.12, z + 0.12], [x - 0.12, z + 0.12]], 3.6, {}); };
  line([[100, 130], [100, 880]], 3.4, 12);                                                     // west side walk
  line([[40, 40], [150, 190]], 3.6);                                                            // north-west entry
  line([[150, 190], [330, 430], [420, 520], [560, 640], [700, 760], [790, 870], [805, 1000], [840, 1400]], 4.0, 14); // the long diagonal and on between the buildings
  line([[470, 480], [600, 455], [720, 480]], 3.2, 12);                                          // plaza to the Chase wing
  line([[760, 470], [770, 620], [790, 870]], 3.6);                                              // along the Chase west front, past the arch
  line([[100, 880], [330, 900], [790, 870]], 3.0);                                              // along the Rec's north side
  { const [x, z] = PX(415, 515), m = new THREE.Mesh(new THREE.CircleGeometry(7.4, 28), brickMat(15, 15)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.045, z); g.add(m); } // round plaza
  // the small square building in the north lawn
  { const [x, z] = PX(390, 275), ry = -Math.atan2(0.429, 0.904), m = new THREE.Mesh(new THREE.BoxGeometry(9.4, 3.6, 7.8), toon(0x9b4a34)); m.position.set(x, 1.8, z); m.rotation.y = ry; m.castShadow = true; g.add(m);
    const r = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 8.4), toon(0xe9e4d8)); r.position.set(x, 3.75, z); r.rotation.y = ry; g.add(r);
    const c = Math.cos(ry), s = Math.sin(ry), cr = (u, v) => [x + u * c + v * s, z - u * s + v * c]; addPoly([cr(-4.7, -3.9), cr(4.7, -3.9), cr(4.7, 3.9), cr(-4.7, 3.9)], 3.9, {}); }
  W.ramsCourt = { center: PX(415, 515) };
}
