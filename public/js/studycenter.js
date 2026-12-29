// The Study Center (203 Battle Ln): white clapboard house with a columned porch, laid out from the user's photo
import { THREE, toon, rand } from './core.js';
import { paintingTexture, disposeArt } from './art.js';
import { W, addPoly, addCircle, addFootprint, addSeg, addSlab, pointInPoly, addRealWindow, insideBuilding as insideBuildingAny } from './world.js';

const SC_FL = 4.6, DH = 2.9;
/* a straight wall across the house (lateral aA..aB at depth d) with real window openings cut through it: wins = [{ c, w, y0, y1 }].
   Wall pieces go round each opening (and their colliders, if asked); the panes themselves are added with realWin. */
function openWall(o, aA, aB, d, thick, top, wins, m, collide = true) {
  const { addBox, at } = o; let a = Math.min(aA, aB); const end = Math.max(aA, aB);
  const piece = (p0, p1, y0, y1) => { if (p1 - p0 < 0.01 || y1 - y0 < 0.01) return; addBox(p0, p1, y0, y1, d - thick / 2, d + thick / 2, m);
    if (collide) { const p = at(p0, d), q = at(p1, d); addSeg(p[0], p[1], q[0], q[1], y0, y1, thick / 2); } };
  for (const w of [...wins].sort((p, q) => p.c - q.c)) { const l = w.c - w.w / 2, r = w.c + w.w / 2; if (r <= a || l >= end) continue; piece(a, l, 0, top); piece(l, r, 0, w.y0); piece(l, r, w.y1, top); a = r; }
  piece(a, end, 0, top);
}
/* a real, breakable window (glass, frame, its own collider) in the opening at lateral c, depth d */
function realWin(o, c, d, w, y0, y1, backing = false) {
  const { at } = o, p = at(c - w / 2, d), q = at(c + w / 2, d), f = at(c, d - 1), g = at(c, d), nx = f[0] - g[0], nz = f[1] - g[1];
  return addRealWindow(o.scene, p[0], p[1], q[0], q[1], y0, y1, { frame: 0xffffff, backing, nx, nz });
}
/* the kitchen's three windows over the sink (lateral positions in the house frame) */
function kitchenWins(c0, mid, T, HW) {
  const inR = c0 + T / 2 + 0.01, kh = mid - HW, ka = (inR + kh) / 2, out = [];
  for (const k of [-1, 0, 1]) { const wa = ka + k * 1.3; if (wa - 0.55 > inR && wa + 0.55 < kh - 0.4) out.push({ c: inR + (kh - 0.08) - wa, w: 1.05, y0: 1.15, y1: 2.85 }); }
  return out;
} // Study Center: ceiling height and doorway height (roomier than real life)
function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
const siding = () => tex(64, 64, (x, w, h) => { x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { x.fillStyle = '#dcdad3'; x.fillRect(0, y + 13, w, 3); } });
const shingles = () => tex(64, 64, (x, w, h) => { x.fillStyle = '#a8a49c'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let i = (y / 8) % 2 * 6; i < w; i += 12) { x.fillStyle = Math.random() < 0.5 ? '#9b978f' : '#b3afa7'; x.fillRect(i, y, 11, 7); } });
const brickTex = () => tex(64, 32, (x, w, h) => { x.fillStyle = '#c9c2b6'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let i = (y / 8) % 2 * 8 - 8; i < w; i += 16) { x.fillStyle = Math.random() < 0.5 ? '#a4472f' : '#b5543c'; x.fillRect(i + 1, y + 1, 14, 6); } });
function windowTex(cols = 3, rows = 4) {
  return tex(128, 192, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#2c3a47'; x.fillRect(10, 10, w - 20, h - 20);
    x.fillStyle = 'rgba(160,200,230,.35)'; x.fillRect(10, 10, (w - 20) / 2, h - 20);
    x.fillStyle = '#ffffff';
    for (let i = 1; i < cols; i++) x.fillRect(10 + i * (w - 20) / cols - 2, 10, 4, h - 20);
    for (let j = 1; j < rows; j++) x.fillRect(10, 10 + j * (h - 20) / rows - 2, w - 20, 4);
    x.fillRect(10, h / 2 - 4, w - 20, 8);
  });
}
const doorTex = () => tex(160, 220, (x, w, h) => {
  x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#2c3a47'; x.fillRect(8, 8, w - 16, 34); x.fillStyle = '#fff'; for (let i = 1; i < 5; i++) x.fillRect(8 + i * (w - 16) / 5, 8, 3, 34); // transom
  x.fillStyle = '#2c3a47'; x.fillRect(8, 50, 26, h - 58); x.fillRect(w - 34, 50, 26, h - 58); // sidelights
  x.fillStyle = '#5a3a24'; x.fillRect(40, 50, w - 80, h - 50);
  x.fillStyle = '#2c3a47'; x.fillRect(50, 60, 30, 46); x.fillRect(w - 80, 60, 30, 46);
  x.strokeStyle = '#3e2716'; x.lineWidth = 3; x.strokeRect(50, 116, 30, 80); x.strokeRect(w - 80, 116, 30, 80);
  x.fillStyle = '#d4af37'; x.beginPath(); x.arc(w - 50, 150, 4, 0, 7); x.fill();
});
const signTex = (text, sub) => tex(768, 192, (x, w, h) => {
  x.fillStyle = '#13294b'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffffff'; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  let fs = 68; x.font = `600 ${fs}px Georgia, serif`; while (x.measureText(text).width > w * 0.88) { fs -= 3; x.font = `600 ${fs}px Georgia, serif`; }
  x.fillText(text, w / 2, sub ? 78 : h / 2);
  if (sub) { x.font = '34px Georgia, serif'; x.fillStyle = '#cfe8f7'; x.fillText(sub, w / 2, 140); }
});

// hipped roof over a w x d rectangle (local, centred), rising h above y0
function hipRoof(w, d, h) {
  const r = Math.min(w, d) / 2, hw = w / 2, hd = d / 2;
  const ridgeX = w >= d ? hw - r : 0, ridgeZ = w >= d ? 0 : hd - r;
  const A = [-hw, 0, -hd], B = [hw, 0, -hd], C = [hw, 0, hd], D = [-hw, 0, hd];
  const R1 = w >= d ? [-ridgeX, h, 0] : [0, h, -ridgeZ], R2 = w >= d ? [ridgeX, h, 0] : [0, h, ridgeZ];
  const tris = w >= d ? [A, R1, R2, A, R2, B, B, R2, C, C, R2, R1, C, R1, D, D, R1, A] : [A, R1, B, B, R1, R2, B, R2, C, C, R2, D, D, R2, R1, D, R1, A];
  const pos = [], uv = [];
  for (const p of tris) { pos.push(...p); uv.push(p[0] / 3, (p[2] + p[1]) / 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); return g;
}

export function buildStudyCenter(scene, map, b) {
  const path = map.roads.find(r => r.t === 'gravel'); if (!path) return null;
  const [lx, lz] = path.p[0], [dx, dz] = path.p[1];
  // façade = footprint edge nearest the path's end
  const P = b.p; let best = null, bd = 1e9;
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], ex = q[0] - p[0], ez = q[1] - p[1], L = Math.hypot(ex, ez);
    let t = ((dx - p[0]) * ex + (dz - p[1]) * ez) / (L * L); t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(p[0] + ex * t - dx, p[1] + ez * t - dz); if (d < bd && L > 8) { bd = d; best = { p, q, L, ex: ex / L, ez: ez / L }; }
  }
  if (!best) return null;
  let nx = -best.ez, nz = best.ex; if ((lx - dx) * nx + (lz - dz) * nz < 0) { nx = -nx; nz = -nz; }
  const fx = -nx, fz = -nz, ax = fz, az = -fx; // inward, lateral
  const O = best.p, at = (a, d) => [O[0] + ax * a + fx * d, O[1] + az * a + fz * d];
  const loc = ([x, z]) => [(x - O[0]) * ax + (z - O[1]) * az, (x - O[0]) * fx + (z - O[1]) * fz];
  const qa = loc(best.q)[0], a0 = Math.min(0, qa), a1 = Math.max(0, qa), Wf = a1 - a0, mid = (a0 + a1) / 2;
  let D = 0; for (const v of P) D = Math.max(D, loc(v)[1]);
  D = Math.min(D, 24);
  const ang = Math.atan2(fx, fz);
  const grp = new THREE.Group(); grp.position.set(O[0], 0, O[1]); grp.rotation.y = ang; scene.add(grp);
  // local frame of grp: x = -lateral? Work it out once: local +z -> inward. local +x -> rotate (1,0,0) by ang
  const lxv = [Math.cos(ang), -Math.sin(ang)], side = (lxv[0] * ax + lxv[1] * az) > 0 ? 1 : -1; // +x along lateral (1) or against (-1)
  const L3 = (a, y, d) => new THREE.Vector3(side * a, y, d);
  const sid = siding(), mat = (rx, ry) => { const m = toon(0xffffff, { map: sid.clone(), emissive: 0x585858, noCache: true }); m.map.needsUpdate = true; m.map.repeat.set(rx, ry); return m; };
  const addBox = (aA, aB, y0, y1, d0, d1, material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(aB - aA, y1 - y0, d1 - d0), material);
    m.position.copy(L3((aA + aB) / 2, (y0 + y1) / 2, (d0 + d1) / 2)); m.castShadow = m.receiveShadow = true; grp.add(m); return m;
  };
  const solid = (aA, aB, d0, d1, h, y0 = 0) => addPoly([at(aA, d0), at(aB, d0), at(aB, d1), at(aA, d1)], h, { y0, name: 'The Study Center' });
  // flat decor (paintings, boards, mirrors, window panes): pulled toward the camera in the depth test so they never flicker against the wall behind
  const plane = (w, h, material, a, y, d, rotY = Math.PI) => { material.polygonOffset = true; material.polygonOffsetFactor = -2; material.polygonOffsetUnits = -6; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material); m.position.copy(L3(a, y, d)); m.rotation.y = rotY; m.renderOrder = 1; grp.add(m); return m; };

  const cw = Math.min(20, Wf * 0.52), c0 = mid - cw / 2, c1 = mid + cw / 2;  // centre block
  const porchD = 3.3, blockD0 = porchD, wingD0 = 0.6;
  const wallH = 9.2, wingH = 5.6;
  // centre block (two storeys) + hipped roof
  const IN = buildInterior({ addBox, plane, at, mat, c0, c1, mid, d0: blockD0, D, wallH, b, scene });
  const roofM = toon(0xffffff, { map: shingles(), noCache: true }); roofM.map.wrapS = roofM.map.wrapT = THREE.RepeatWrapping;
  const r1 = new THREE.Mesh(hipRoof(cw + 0.8, D - blockD0 + 0.8, 3.2), roofM); r1.position.copy(L3(mid, wallH, (blockD0 + D) / 2)); r1.castShadow = true; grp.add(r1);
  addBox(c0 - 0.4, c1 + 0.4, wallH - 0.35, wallH, blockD0 - 0.4, D + 0.4, toon(0xffffff)); // cornice
  // wings (one storey) + roofs
  for (const [w0, w1] of [[a0 + 0.2, c0], [c1, a1 - 0.2]]) {
    const ww = w1 - w0; if (ww < 2) continue;
    hollowWing({ addBox, plane, at, mat, b, IN, scene }, w0, w1, wingD0, D - 0.5, wingH, w1 <= c0 + 0.01 ? w1 : w0);
    const rr = new THREE.Mesh(hipRoof(ww + 0.8, D - 0.5 - wingD0 + 0.8, 1.9), roofM); rr.position.copy(L3((w0 + w1) / 2, wingH, (wingD0 + D - 0.5) / 2)); rr.castShadow = true; grp.add(rr);
    addBox(w0 - 0.4, w1 + 0.4, wingH - 0.3, wingH, wingD0 - 0.4, D - 0.1, toon(0xffffff));
    // bay window on the front of each wing
    const bm = (w0 + w1) / 2;
    { const bo = { addBox, at, scene }, bayM = mat(1, 1.4), bw = [{ c: bm - 0.95, w: 1.55, y0: 0.75, y1: 3.15 }, { c: bm + 0.95, w: 1.55, y0: 0.75, y1: 3.15 }];
      addBox(bm - 2.1, bm + 2.1, 0, 0.5, wingD0 - 0.7, wingD0, bayM); solid(bm - 2.1, bm + 2.1, wingD0 - 0.7, wingD0, 0.5);       /* the bay's base: a window seat inside */
      addBox(bm - 2.05, bm + 2.05, 0.5, 0.56, wingD0 - 0.62, wingD0 + 0.1, toon(0xf3f1ec));
      openWall(bo, bm - 2.1, bm + 2.1, wingD0 - 0.64, 0.12, 3.4, bw, bayM);                                                   /* the bay front, two real windows in it */
      for (const w of bw) realWin(bo, w.c, wingD0 - 0.64, w.w, w.y0, w.y1);
      for (const sx of [-1, 1]) { const a = bm + sx * 2.04; addBox(a - 0.06, a + 0.06, 0.5, 3.4, wingD0 - 0.7, wingD0, bayM); const p = at(a, wingD0 - 0.7), q = at(a, wingD0); addSeg(p[0], p[1], q[0], q[1], 0, 3.4, 0.06); } }
    addBox(bm - 2.3, bm + 2.3, 3.4, 3.65, wingD0 - 0.9, wingD0, toon(0x4a4f55));
    // chimney on each wing roof
    const ch = (w0 < mid ? w0 + 0.9 : w1 - 0.9);
    addBox(ch - 0.45, ch + 0.45, wingH, wingH + 3.4, D * 0.55, D * 0.55 + 0.9, toon(0xb5543c));
  }
  // chimneys on the centre roof
  for (const a of [c0 + 1.8, c1 - 1.8, mid]) addBox(a - 0.45, a + 0.45, wallH, wallH + 4.2 - (a === mid ? 0.6 : 0), blockD0 + 3 + (a === mid ? 2.5 : 0), blockD0 + 3.9 + (a === mid ? 2.5 : 0), toon(0xb5543c));
  // upper windows with grey shutters
  const wTex = new THREE.MeshBasicMaterial({ map: windowTex(3, 4) }), shutter = toon(0x8f979e);
  for (let i = 0; i < 5; i++) {
    const a = c0 + cw * (i + 0.5) / 5;
    realWin({ at, scene }, a, blockD0 - 0.18, 1.35, 5.93, 7.87, true);
    for (const o of [-1, 1]) addBox(a + o * 1.02 - 0.3, a + o * 1.02 + 0.3, 5.9, 7.9, blockD0 - 0.24, blockD0 - 0.16, shutter);
  }
  // ground floor: door with sidelights + 4 windows
  // open front doorway: sidelights stay, the door stands open inside
  for (const o of [-1, 1]) plane(0.35, 2.6, new THREE.MeshBasicMaterial({ color: 0x2c3a47 }), mid + o * 1.3, 1.95, blockD0 - 0.17); // sidelights beside (not over) the opening
  { const dr = addBox(0, 1.6, 0.62, 3.3, -0.03, 0.03, toon(0x5a3a24)); dr.position.copy(L3(mid + 0.85, 1.96, blockD0 + 0.95)); dr.rotation.y = Math.PI / 2; }
  plane(3, 0.75, new THREE.MeshBasicMaterial({ map: signTex('THE STUDY CENTER') }), mid, 3.85, blockD0 - 0.03);
  // porch: brick base, white deck, six columns, flat roof, steps, lanterns, rocking chairs
  const brickM = toon(0xffffff, { map: brickTex(), noCache: true }); brickM.map.wrapS = brickM.map.wrapT = THREE.RepeatWrapping; brickM.map.repeat.set(cw / 1.5, 1);
  // where Madison Perry (friendly NPC) stands: on the front lawn beside the walk, facing the lane
  { const p = at(mid + 4.5, -6), q = at(mid + 4.5, -7); W.madisonSpot = { x: p[0], z: p[1], yaw: Math.atan2(-(q[0] - p[0]), -(q[1] - p[1])) }; }
  addBox(c0 - 0.3, c1 + 0.3, 0, 0.55, 0, porchD, brickM); addBox(c0 - 0.3, c1 + 0.3, 0.55, 0.62, 0, porchD, toon(0xe8e4da));
  solid(c0 - 0.3, c1 + 0.3, 0, porchD, 0.62);
  for (let s = 0; s < 3; s++) { addBox(mid - 1.8, mid + 1.8, 0, 0.2 * (s + 1), -0.45 * (3 - s), -0.45 * (2 - s), brickM); }
  solid(mid - 1.8, mid + 1.8, -1.35, 0, 0.4);
  const colM = toon(0xffffff, { emissive: 0x585858, noCache: true });
  for (let i = 0; i < 6; i++) {
    const a = c0 + 0.3 + (cw - 0.6) * i / 5, cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.0, 14), colM);
    cyl.position.copy(L3(a, 0.62 + 2.0, 0.35)); cyl.castShadow = true; grp.add(cyl);
    const [x, z] = at(a, 0.35); addCircle(x, z, 0.28, 4.7);
  }
  addBox(c0 - 0.5, c1 + 0.5, 4.62, 4.97, -0.2, porchD + 0.1, colM);
  addBox(c0 - 0.6, c1 + 0.6, 4.97, 5.12, -0.3, porchD + 0.2, toon(0x6c7178));
  for (const o of [-1, 1]) {
    const a = mid + o * cw * 0.28, lan = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.45, 0.25), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    lan.position.copy(L3(a, 3.9, 1.4)); grp.add(lan); addBox(a - 0.02, a + 0.02, 4.1, 4.62, 1.38, 1.42, toon(0x222222));
  }
  const chairM = toon(0x1e1e1e);
  for (const a of [c0 + 1.2, c0 + 2.2, c0 + 3.3, c1 - 3.3, c1 - 2.2, c1 - 1.2]) {
    addBox(a - 0.3, a + 0.3, 0.62, 1.05, 1.7, 2.25, chairM); addBox(a - 0.3, a + 0.3, 1.05, 1.75, 2.2, 2.3, chairM);
    addBox(a - 0.25, a + 0.25, 1.06, 1.12, 1.75, 2.15, toon(0xe8edf2));
  }
  // ramp with black railing along the left wing
  // (facing the house, "left" is +lateral)
  const rFar = a1 - 0.2, rNear = c1 + 0.3;
  const rLo = Math.min(rFar, rNear), rHi = Math.max(rFar, rNear);
  addBox(rLo, rHi, 0, 0.12, -1.6, -0.6, brickM);
  const rail = toon(0x1a1a1a);
  addBox(rLo, rHi, 0.95, 1.0, -1.62, -1.58, rail);
  for (let a = rLo; a <= rHi; a += 1.2) addBox(a - 0.025, a + 0.025, 0, 0.98, -1.62, -1.58, rail);
  // patio with an umbrella table beside the left wing
  const pa = a1 + 4;
  const um = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.6, 10), toon(0xf4f4f4)); um.position.copy(L3(pa, 2.5, 3)); grp.add(um);
  addBox(pa - 0.03, pa + 0.03, 0, 2.3, 2.97, 3.03, rail);
  addBox(pa - 0.6, pa + 0.6, 0.72, 0.78, 2.4, 3.6, toon(0x6d4c41));
  for (const o of [-1, 1]) addBox(pa + o * 1.2 - 0.25, pa + o * 1.2 + 0.25, 0, 0.45, 2.75, 3.25, chairM);
  { const [x, z] = at(pa, 3); addCircle(x, z, 0.7, 0.8); }
  // sign at the lane end of the path
  const sg = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), new THREE.MeshBasicMaterial({ map: signTex('THE STUDY CENTER', '203 Battle Lane'), side: THREE.DoubleSide }));
  board.position.y = 1.2; sg.add(board);
  for (const o of [-1.1, 1.1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.1), toon(0x13294b)); post.position.set(o, 0.8, 0); sg.add(post); }
  const pl = Math.hypot(lx - dx, lz - dz), ux = (lx - dx) / pl, uz = (lz - dz) / pl;
  sg.position.set(lx - ux * 3 - uz * 2.6, 0, lz - uz * 3 + ux * 2.6); sg.rotation.y = Math.atan2(ux, uz); scene.add(sg);
  { const lp = new THREE.Group(), pm = toon(0x1a1a1a);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.4, 10), pm); pole.position.y = 1.7; lp.add(pole);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.3, 4), pm); cap.position.y = 3.95; cap.rotation.y = Math.PI / 4; lp.add(cap);
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.45, 0.34), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); lan.position.y = 3.6; lp.add(lan);
    const x = lx - ux * 4 + uz * 2.4, z = lz - uz * 4 - ux * 2.4; lp.position.set(x, 0, z); lp.traverse(m => { if (m.isMesh) m.castShadow = true; }); scene.add(lp); addCircle(x, z, 0.15, 3.6); }
  { let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length; (W.clearZones ||= []).push({ x: cx, z: cz, r: Math.max(Wf, D) * 0.75 + 7 }); }
  // picnic tables spread over the front lawn, both sides of the walk
  { const px = -uz, pz = ux, wood = toon(0xa8743f, { roughness: 0.85 }), legW = toon(0x8a5c31, { roughness: 0.85 });
    const nearRoad = (x, z) => map.roads.some(r => r.t !== 'gravel' && r.w >= 4 && r.p.some((q, i) => { const nq = r.p[i + 1]; if (!nq) return false; const ex = nq[0] - q[0], ez = nq[1] - q[1], L2 = ex * ex + ez * ez || 1; let t = ((x - q[0]) * ex + (z - q[1]) * ez) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - q[0] - ex * t, z - q[1] - ez * t) < r.w / 2 + 2.5; }));
    const spots = [[9, 7, 0.2], [14, -8, -0.4], [20, 10, 0.9], [24, -6, 0.1], [31, 8, -0.7], [36, -10, 0.5], [43, 6, 1.3], [17, -14, 1.1], [28, 15, -0.2]];
    let placed = 0;
    for (const [t, lat, rot] of spots) {
      if (t > pl - 5 || placed >= 7) continue;
      const x = dx + ux * t + px * lat, z = dz + uz * t + pz * lat;
      if (nearRoad(x, z) || insideBuildingAny(x, z)) continue;
      const tb = new THREE.Group(), a = Math.atan2(ux, uz) + rot;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.8), wood); top.position.y = 0.76; tb.add(top);
      for (const sz of [-0.68, 0.68]) { const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.3), wood); bench.position.set(0, 0.45, sz); tb.add(bench); }
      for (const sx of [-0.75, 0.75]) for (const sl of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.07), legW); leg.position.set(sx, 0.4, sl * 0.38); leg.rotation.x = sl * 0.62; tb.add(leg); }
      for (const sx of [-0.75, 0.75]) { const brace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 1.65), legW); brace.position.set(sx, 0.4, 0); tb.add(brace); }
      tb.position.set(x, 0, z); tb.rotation.y = a; tb.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); scene.add(tb);
      const c = Math.cos(a), sn = Math.sin(a), rr = (w, d, oz) => [[-w / 2, -d / 2 + oz], [w / 2, -d / 2 + oz], [w / 2, d / 2 + oz], [-w / 2, d / 2 + oz]].map(([u, v]) => [x + u * c + v * sn, z - u * sn + v * c]);
      addPoly(rr(1.9, 0.8, 0), 0.8); addPoly(rr(1.9, 0.3, -0.68), 0.48); addPoly(rr(1.9, 0.3, 0.68), 0.48);
      (W.clearZones ||= []).push({ x, z, r: 3.2 }); placed++;
    }
  }
  // loot on the porch
  W.spots.push({ ...(([x, z]) => ({ x, z }))(at(mid - 2.5, 1.5)), y: 0.62, level: 0, bid: b });
  return grp;
}

// ---------------- inside: hallway front to back, a lounge on each side of the entrance ----------------
const BEIGE = 0xd3ccbf, TRIM = 0xfbfaf6;
const woodTex = () => tex(128, 128, (x, w, h) => { x.fillStyle = '#c49a6c'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { x.fillStyle = ['#b98d5f', '#cfa577', '#bf9365'][(y / 16) % 3]; x.fillRect(0, y, w, 15); x.fillStyle = '#8f6a45'; x.fillRect(((y * 37) % w), y, 2, 15); } });
const rugTex = () => tex(256, 256, (x, w, h) => {
  x.fillStyle = '#2f4a6b'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9d6e3'; x.lineWidth = 6; x.strokeRect(14, 14, w - 28, h - 28); x.lineWidth = 2; x.strokeRect(26, 26, w - 52, h - 52);
  x.fillStyle = '#4f6f93'; x.beginPath(); x.ellipse(w / 2, h / 2, 70, 90, 0, 0, 7); x.fill(); x.strokeStyle = '#d8e2ec'; x.lineWidth = 3; x.stroke();
  for (let i = 0; i < 40; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(220,230,240,.35)' : 'rgba(20,35,55,.35)'; x.beginPath(); x.arc(30 + Math.random() * (w - 60), 30 + Math.random() * (h - 60), 4 + Math.random() * 8, 0, 7); x.fill(); }
});
const paintingTex = () => tex(160, 128, (x, w, h) => {
  x.fillStyle = '#c9a54a'; x.fillRect(0, 0, w, h); x.fillStyle = '#eef0ea'; x.fillRect(10, 10, w - 20, h - 20);
  const g = x.createLinearGradient(0, 20, 0, h - 20); g.addColorStop(0, '#9fc3da'); g.addColorStop(1, '#e4d7bd'); x.fillStyle = g; x.fillRect(18, 18, w - 36, h - 36);
  x.fillStyle = '#6d7f8f'; x.beginPath(); x.ellipse(w / 2, h / 2 + 8, 34, 22, 0, 0, 7); x.fill(); x.fillStyle = '#4b9cd3'; x.beginPath(); x.ellipse(w / 2 - 10, h / 2, 22, 14, 0.3, 0, 7); x.fill();
});
const shakerTex = () => tex(64, 96, (x, w, h) => { x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d9d6ce'; x.lineWidth = 3; x.strokeRect(9, 10, w - 18, h - 20); x.strokeStyle = '#c9c5bb'; x.lineWidth = 1.5; x.strokeRect(1, 1, w - 2, h - 2); x.fillStyle = '#8a8f94'; x.fillRect(w / 2 - 7, 18, 14, 3); });
const cafeWindowTex = () => tex(96, 160, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#bcd9ec'; x.fillRect(7, 7, w - 14, h - 14); x.fillStyle = '#8fbf6a'; x.fillRect(7, 40, w - 14, 30);
  x.fillStyle = '#ffffff'; x.fillRect(w / 2 - 2, 7, 4, h - 14); for (const y of [55, 100]) x.fillRect(7, y, w - 14, 4);
  x.fillStyle = '#f4f1ea'; x.fillRect(7, 88, w - 14, h - 95); x.fillStyle = 'rgba(0,0,0,.08)'; for (let i = 10; i < w - 8; i += 8) x.fillRect(i, 88, 2, h - 95); x.fillStyle = '#d9d2c3'; x.fillRect(5, 86, w - 10, 3); });
const frenchTex = () => tex(96, 224, (x, w, h) => { x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h); x.fillStyle = '#9ec3d8'; for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) x.fillRect(10 + i * 40, 10 + j * 42, 34, 36); });

function buildInterior(o) {
  const { addBox, plane, at, mat, c0, c1, mid, d0, D, wallH, b } = o;
  const FL = SC_FL, T = 0.3, HW = 1.8, door = 1.0;           // floor-to-ceiling, wall thickness, half hallway, half front door
  const RD = Math.min(10.5, (D - d0) * 0.6), rd1 = d0 + RD;   // lounge depth
  const beige = toon(BEIGE, { emissive: 0x6b645a, noCache: true }), trim = toon(TRIM, { emissive: 0x8a8a8a, noCache: true });
  const seg = (aA, dA, aB, dB, y0 = 0, y1 = FL) => { const p = at(aA, dA), q = at(aB, dB); addSeg(p[0], p[1], q[0], q[1], y0, y1, T / 2); };
  // outside shell (siding outside, beige inside) and the solid upper storey
  const sideM = mat((c1 - c0) / 4, FL / 2);
  const fw = [-2.2, -1.1, 1.1, 2.2].map(k => ({ c: mid + k * (c1 - c0) / 5.4, w: 1.2, y0: 0.8, y1: 2.9 })), kw = kitchenWins(c0, mid, T, HW); /* real windows: four across the front, three over the kitchen sink */
  openWall(o, c0, mid - door, d0, T, FL, fw, sideM); openWall(o, mid + door, c1, d0, T, FL, fw, sideM);
  addBox(mid - door, mid + door, 3.1, FL, d0 - T / 2, d0 + T / 2, sideM); seg(mid - door, d0, mid + door, d0, 3.1, FL);
  openWall(o, c0, c1, D, T, FL, kw, sideM);
  for (const w of fw) realWin(o, w.c, d0, w.w, w.y0, w.y1); for (const w of kw) realWin(o, w.c, D, w.w, w.y0, w.y1);
  // lounge geometry decides where the French doors (into the wing rooms) go
  const dA = d0 + T / 2 + 0.02, dB = rd1 - 0.1, dm = (dA + dB) / 2, doors = [dm - 1.75, dm + 1.75];
  const gapped = (a, t, m, skin) => { // wall along d at lateral a, with a 1.1 m doorway at each door
    let d = skin ? d0 + T / 2 + 0.01 : d0; const end = skin ? D - T / 2 - 0.01 : D;
    for (const dd of doors) { addBox(a - t / 2, a + t / 2, 0, FL, d, dd - 0.65, m); addBox(a - t / 2, a + t / 2, DH, FL, dd - 0.65, dd + 0.65, m); if (!skin) { seg(a, d, a, dd - 0.65); seg(a, dd - 0.65, a, dd + 0.65, DH, FL); } d = dd + 0.65; }
    addBox(a - t / 2, a + t / 2, 0, FL, d, end, m); if (!skin) seg(a, d, a, end);
  };
  gapped(c0, T, sideM); gapped(c1, T, sideM);
  addBox(c0, c1, FL, wallH, d0 - T / 2, D + T / 2, mat((c1 - c0) / 4, (wallH - FL) / 2));
  addPoly([at(c0, d0), at(c1, d0), at(c1, D), at(c0, D)], wallH, { y0: FL, name: 'The Study Center' });
  addSlab([at(c0, d0), at(c1, d0), at(c1, D), at(c0, D)], [], FL + 0.25);
  addFootprint([at(c0, d0), at(c1, d0), at(c1, D), at(c0, D)], wallH, { name: 'The Study Center', b });
  // beige inner skins, floor, ceiling
  const inset = T / 2 + 0.01;
  // inner skin of the front wall, split round the doorway (it used to run straight across it and hide the way in)
  openWall(o, c0 + inset, mid - door, d0 + inset + 0.01, 0.02, FL, fw, beige, false); openWall(o, mid + door, c1 - inset, d0 + inset + 0.01, 0.02, FL, fw, beige, false);
  addBox(mid - door, mid + door, 3.1, FL, d0 + inset, d0 + inset + 0.02, beige);
  openWall(o, c0 + inset, c1 - inset, D - inset - 0.01, 0.02, FL, kw, beige, false);
  gapped(c0 + inset + 0.01, 0.02, beige, true); gapped(c1 - inset - 0.01, 0.02, beige, true);
  { const front = [-1, 1].map(s => [mid + s * door - s * 0.01]); }
  const fl = toon(0xffffff, { map: woodTex(), emissive: 0x2a2a2a, noCache: true }); fl.map.wrapS = fl.map.wrapT = THREE.RepeatWrapping; fl.map.repeat.set((c1 - c0) / 2, (D - d0) / 2);
  addBox(c0, c1, 0.02, 0.07, d0, D, fl);
  addBox(c0, c1, FL - 0.06, FL, d0, D, toon(0xf3f1ec, { emissive: 0x9a9690, noCache: true }));
  // open plan: the hallway is marked by its runner and pairs of white columns, no walls
  const colM = toon(TRIM, { emissive: 0x8a8a8a, noCache: true });
  for (const s of [-1, 1]) {
    const a = mid + s * HW;
    for (const d of [d0 + 3.3]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, FL, 12), colM); c.position.set(a, FL / 2, d); c.castShadow = true;
      addBox(a - 0.22, a + 0.22, 0, 0.2, d - 0.22, d + 0.22, colM).parent.add(c);
      const [x, z] = at(a, d); addCircle(x, z, 0.2, FL);
    }
    const outer = s < 0 ? c0 : c1;
    lounge(o, { s, aIn: a + s * 0.1, aOut: outer - s * (T / 2 + 0.02), dA, dB, FL, beige, trim, doors });
  }
  backRooms({ addBox, plane, at, seg, beige, trim, mid, HW, c0, c1, rd1, D, FL, T, b });
  roomSign(plane, 'LIBRARY', c1 - T / 2 - 0.03, doors[0], -Math.PI / 2); roomSign(plane, 'LIBRARY 2', c1 - T / 2 - 0.03, doors[1], -Math.PI / 2);
  roomSign(plane, 'STUDY ROOM', c0 + T / 2 + 0.03, doors[0], Math.PI / 2); roomSign(plane, 'STUDY ROOM 2', c0 + T / 2 + 0.03, doors[1], Math.PI / 2);
  // hallway runner, console table and a lamp at the back
  addBox(mid - 0.7, mid + 0.7, 0.07, 0.085, d0 + 0.6, D - 0.8, toon(0x2f4a6b, { emissive: 0x1a1a1a, noCache: true }));
  addBox(mid - 0.8, mid + 0.8, 0, 0.85, D - 0.6, D - 0.2, toon(0x6d4c41)); addPoly([at(mid - 0.8, D - 0.6), at(mid + 0.8, D - 0.6), at(mid + 0.8, D - 0.2), at(mid - 0.8, D - 0.2)], 0.85);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.35, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c4 })); lamp.position.set(mid, 1.25, D - 0.4); o.addBox(mid - 0.03, mid + 0.03, 0.85, 1.1, D - 0.43, D - 0.37, toon(0x333333)).parent.add(lamp);
  for (const d of [d0 + 2.5, d0 + 6.5, d0 + 10.5]) if (d < D - 1) addBox(mid - 0.25, mid + 0.25, FL - 0.1, FL - 0.06, d, d + 0.5, new THREE.MeshBasicMaterial({ color: 0xfff6dc }));
  const [lx, lz] = at(mid, D - 1.6); W.spots.push({ x: lx, y: 0.07, z: lz, level: 0, bid: b });
  return { doors, dm, d0 };
}

// one lounge (mirrored with s = -1 / +1): fireplace on the outer wall, French doors, chandelier, sofas and swivel chairs on a rug
// one side wing: two separate rooms, each reached through its own French door from the lounge
function hollowWing(o, w0, w1, dF, dBk, wingH, inner) {
  const { addBox, plane, at, mat, b, IN } = o, FL = SC_FL, T = 0.3, outer = inner === w1 ? w0 : w1, s = outer > inner ? 1 : -1;
  const seg = (aA, dA, aB, dB, y0 = 0, y1 = FL) => { const p = at(aA, dA), q = at(aB, dB); addSeg(p[0], p[1], q[0], q[1], y0, y1, T / 2); };
  const side = mat((w1 - w0) / 4, FL / 2), beige = toon(BEIGE, { emissive: 0x6b645a, noCache: true }), trim = toon(TRIM, { emissive: 0x8a8a8a, noCache: true });
  // shell: front, back, outer side (the inner side is the centre block's wall with the doors)
  const bay = [{ c: (w0 + w1) / 2, w: 3.9, y0: 0.5, y1: 3.4 }];                 /* opening into the bay window */
  openWall(o, w0, w1, dF, T, FL, bay, side);
  addBox(w0, w1, 0, FL, dBk - T / 2, dBk + T / 2, side); seg(w0, dBk, w1, dBk);
  const library = s > 0, gd = (dBk + (IN.doors[0] + IN.doors[1]) / 2) / 2;
  if (library) { addBox(outer - T / 2, outer + T / 2, 0, FL, dF, dBk, side); seg(outer, dF, outer, dBk); }
  else { // door from study room 2 out to porch 2
    addBox(outer - T / 2, outer + T / 2, 0, FL, dF, gd - 0.7, side); seg(outer, dF, outer, gd - 0.7);
    addBox(outer - T / 2, outer + T / 2, DH, FL, gd - 0.7, gd + 0.7, side); seg(outer, gd - 0.7, outer, gd + 0.7, DH, FL);
    addBox(outer - T / 2, outer + T / 2, 0, FL, gd + 0.7, dBk, side); seg(outer, gd + 0.7, outer, dBk);
  }
  addBox(w0, w1, FL, wingH, dF - T / 2, dBk + T / 2, mat((w1 - w0) / 4, (wingH - FL) / 2));
  // short wall where the wing meets the porch (in front of the centre block)
  addBox(inner - T / 2, inner + T / 2, 0, FL, dF, IN.d0 - T / 2, side); seg(inner, dF, inner, IN.d0 - T / 2);
  const rect = [at(w0, dF), at(w1, dF), at(w1, dBk), at(w0, dBk)];
  addPoly(rect, wingH, { y0: FL, name: 'The Study Center' }); addSlab(rect, [], FL + 0.25); addFootprint(rect, wingH, { name: 'The Study Center', b });
  const i0 = Math.min(inner, outer) + T / 2 + 0.01, i1 = Math.max(inner, outer) - T / 2 - 0.01;
  openWall(o, i0, i1, dF + T / 2 + 0.02, 0.02, FL, bay, beige, false); addBox(i0, i1, 0, FL, dBk - T / 2 - 0.03, dBk - T / 2 - 0.01, beige);
  if (library) addBox(outer - s * (T / 2 + 0.03), outer - s * (T / 2 + 0.01), 0, FL, dF, dBk, beige);
  else { addBox(outer - s * (T / 2 + 0.03), outer - s * (T / 2 + 0.01), 0, FL, dF, gd - 0.7, beige); addBox(outer - s * (T / 2 + 0.03), outer - s * (T / 2 + 0.01), DH, FL, gd - 0.7, gd + 0.7, beige); addBox(outer - s * (T / 2 + 0.03), outer - s * (T / 2 + 0.01), 0, FL, gd + 0.7, dBk, beige); }
  const fl = toon(0xffffff, { map: woodTex(), emissive: 0x2a2a2a, noCache: true }); fl.map.wrapS = fl.map.wrapT = THREE.RepeatWrapping; fl.map.repeat.set((w1 - w0) / 2, (dBk - dF) / 2);
  addBox(i0, i1, 0.02, 0.07, dF, dBk, fl); addBox(i0, i1, FL - 0.06, FL, dF, dBk, toon(0xf3f1ec, { emissive: 0x9a9690, noCache: true }));
  // wall between the two rooms (behind the fireplace), so each door has its own room
  const split = (IN.doors[0] + IN.doors[1]) / 2;
  addBox(i0, i1, 0, FL, split - 0.1, split + 0.1, beige); seg(i0, split, i1, split);
  // bay window seen from inside, ceiling lights
  const bm = (w0 + w1) / 2;
  for (const d of [(dF + split) / 2, (split + dBk) / 2]) addBox(bm - 0.3, bm + 0.3, FL - 0.1, FL - 0.06, d - 0.3, d + 0.3, new THREE.MeshBasicMaterial({ color: 0xfff6dc }));
  const wood = toon(0x6d4c41), dark = toon(0x2b2b2b), fab = toon(0xc9c5bd, { emissive: 0x4a4740, noCache: true });
  const shelf = (a0, a1, d0_, d1_) => { addBox(a0, a1, 0, 2.1, d0_, d1_, wood); addPoly([at(a0, d0_), at(a1, d0_), at(a1, d1_), at(a0, d1_)], 2.1);
    const horiz = Math.abs(a1 - a0) > Math.abs(d1_ - d0_);
    for (let k = 0; k < 10; k++) for (const y of [0.35, 0.9, 1.45]) { const t = (k + 0.5) / 10; const c = toon([0x4b9cd3, 0xc62828, 0x13294b, 0xf2c94c, 0x2e7d32, 0xe9e4da][(k * 3 + Math.round(y * 10)) % 6]);
      if (horiz) addBox(a0 + (a1 - a0) * t - 0.08, a0 + (a1 - a0) * t + 0.08, y, y + 0.4, d0_ - 0.02, d1_ + 0.02, c); else addBox(a0 - 0.02, a1 + 0.02, y, y + 0.4, d0_ + (d1_ - d0_) * t - 0.08, d0_ + (d1_ - d0_) * t + 0.08, c); } };
  const fa0 = Math.min(i0, i1) + 0.2, fa1 = Math.max(i0, i1) - 0.2, ra = (fa0 + fa1) / 2, grp = addBox(0, 0.01, 0, 0.01, 0, 0.01, trim).parent;
  const studyTables = (r0, r1, board = true) => {
    for (const d of [r0 + 1.4, (r0 + r1) / 2 + 0.7]) if (d < r1 - 0.9) {
      addBox(ra - 0.9 - s * 0.3, ra + 0.9 - s * 0.3, 0.74, 0.8, d - 0.45, d + 0.45, wood); addBox(ra - 0.05 - s * 0.3, ra + 0.05 - s * 0.3, 0, 0.74, d - 0.05, d + 0.05, dark);
      for (const k of [-0.5, 0.5]) for (const e of [-0.75, 0.75]) addBox(ra - s * 0.3 + k - 0.2, ra - s * 0.3 + k + 0.2, 0.42, 0.47, d + e - 0.2, d + e + 0.2, dark);
    }
    if (board) plane(Math.min(2.4, r1 - r0 - 1), 1.1, new THREE.MeshBasicMaterial({ color: 0xf7f7f2 }), outer - s * (T / 2 + 0.05), 1.7, (r0 + r1) / 2, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  };
  const libraryRoom = (r0, r1) => {
    shelf(outer - s * (T / 2 + 0.45), outer - s * (T / 2 + 0.05), r0 + 0.3, r1 - 0.3);
    const rm = (r0 + r1) / 2;
    addBox(ra - 0.7, ra + 0.7, 0.74, 0.8, rm - 0.4, rm + 0.4, wood); addBox(ra - 0.05, ra + 0.05, 0, 0.74, rm - 0.05, rm + 0.05, dark);
    for (const e of [-0.75, 0.75]) addBox(ra - 0.2, ra + 0.2, 0.42, 0.47, rm + e - 0.2, rm + e + 0.2, dark);
    for (const k of [-1, 1]) {
      const x0 = ra - s * 1.4, z0 = rm + k * 1.0, seat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.45, 16), fab); seat.position.set(x0, 0.25, z0); grp.add(seat);
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.85), fab); bk.position.set(x0 - s * 0.35, 0.7, z0); grp.add(bk);
      const [x, z] = at(x0, z0); addCircle(x, z, 0.42, 0.8);
    }
    addBox(ra - 1.5, ra + 1.5, 0.07, 0.085, rm - 1.4, rm + 1.4, toon(0x8a6f4d, { emissive: 0x1a1a1a, noCache: true }));
    addBox(ra + 1.7 * s - 0.03, ra + 1.7 * s + 0.03, 0, 1.5, r1 - 0.6, r1 - 0.54, dark);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 0.3, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c4 })); shade.position.set(ra + 1.7 * s, 1.6, r1 - 0.57); grp.add(shade);
  };
  if (library) { libraryRoom(dF + 0.2, split - 0.1); libraryRoom(split + 0.1, dBk - 0.2); shelf(i0 + 0.2, i1 - 0.2, dBk - T / 2 - 0.5, dBk - T / 2 - 0.1); }
  else { studyTables(dF + 0.2, split - 0.1); studyTables(split + 0.1, dBk - 0.2, false); }
  const rd = (split + dBk) / 2;
  // porch 2: open deck outside study room 2
  if (!library) {
    const p0 = outer + s * 0.15, p1 = outer + s * 4.2, q0 = split - 0.3, q1 = dBk + 0.6, lo = Math.min(p0, p1), hi = Math.max(p0, p1);
    const deck = toon(0xb08a5e, { emissive: 0x1e1e1e, noCache: true }), railM = toon(0xffffff, { emissive: 0x555555, noCache: true });
    addBox(lo, hi, 0, 0.45, q0, q1, deck); addPoly([at(lo, q0), at(hi, q0), at(hi, q1), at(lo, q1)], 0.45);
    addBox(lo, hi, 0.45, 0.5, q0, q1, deck);
    for (const [x0, x1, z0, z1] of [[lo, hi, q0, q0 + 0.06], [lo, hi, q1 - 0.06, q1], [p1 - 0.03, p1 + 0.03, q0, q1]]) { addBox(Math.min(x0, x1), Math.max(x0, x1), 1.35, 1.42, z0, z1, railM); const p = at(Math.min(x0, x1), z0), q = at(Math.max(x0, x1), z1); }
    for (let d = q0; d <= q1; d += 0.9) addBox(p1 - 0.04, p1 + 0.04, 0.5, 1.4, d - 0.04, d + 0.04, railM);
    { const a = at(p1, q0), c = at(p1, q1); addSeg(a[0], a[1], c[0], c[1], 0.45, 1.42, 0.05); const e = at(lo, q0), f = at(hi, q0); addSeg(e[0], e[1], f[0], f[1], 0.45, 1.42, 0.05); const g = at(lo, q1), h = at(hi, q1); addSeg(g[0], g[1], h[0], h[1], 0.45, 1.42, 0.05); }
    for (const k of [-0.8, 0.8]) { const ca = outer + s * 2.4; addBox(ca - 0.3, ca + 0.3, 0.5, 0.95, gd + k - 0.28, gd + k + 0.28, dark); addBox(ca + s * 0.25 - 0.04, ca + s * 0.25 + 0.04, 0.95, 1.6, gd + k - 0.28, gd + k + 0.28, dark); }
    addBox(outer + s * 2.4 - 0.25, outer + s * 2.4 + 0.25, 0.5, 0.95, gd - 0.2, gd + 0.2, wood);
    const leaf = plane(1.2, DH - 0.15, new THREE.MeshBasicMaterial({ map: frenchTex(), side: THREE.DoubleSide }), outer + s * 0.65, (DH - 0.15) / 2 + 0.52, gd - 0.62, 0);
    roomSign(plane, 'PORCH 2', outer - s * (T / 2 + 0.03), gd, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  // loot: chest in the reading room, item spot in the study room
  const [cx, cz] = at(ra + s * 0.9, rd + 1.0); const [tx, tz] = at(ra, rd); (W.fixedChests ||= []).push({ x: cx, y: 0.07, z: cz, yaw: Math.atan2(tx - cx, tz - cz) + Math.PI });
  const [sx, sz] = at(ra, (dF + split) / 2); W.spots.push({ x: sx, y: 0.07, z: sz, level: 0, bid: b });
}

function lounge(o, r) {
  const { addBox, plane, at } = o, { s, aIn, aOut, dA, dB, FL, beige, trim } = r;
  const a0 = Math.min(aIn, aOut), a1 = Math.max(aIn, aOut), dm = (dA + dB) / 2, am = (a0 + a1) / 2, grp = addBox(0, 0.01, 0, 0.01, 0, 0.01, trim).parent;
  const face = s > 0 ? -Math.PI / 2 : Math.PI / 2;            // planes on the outer wall face back into the room
  const wallA = aOut - s * 0.01;
  // baseboards and crown
  for (const [x0, x1, y0, y1] of [[a0, a1, 0, 0.14], [a0, a1, FL - 0.14, FL]]) { addBox(x0, x1, y0, y1, dA, dA + 0.04, trim); addBox(x0, x1, y0, y1, dB - 0.04, dB, trim); }
  addBox(aOut - s * 0.04 - 0.02, aOut - s * 0.04 + 0.02, 0, 0.14, dA, dB, trim);
  // fireplace: white surround, brick firebox, mantel, painting, candlesticks
  const fa = aOut - s * 0.2;
  addBox(fa - 0.2, fa + 0.2, 0, 1.35, dm - 0.95, dm + 0.95, trim);
  addBox(Math.min(fa, aOut) - 0.2, Math.max(fa, aOut) + 0.2 - 0.2, 1.35, 1.45, dm - 1.1, dm + 1.1, trim);
  addBox(fa - 0.225 * s - 0.01, fa - 0.225 * s + 0.01, 0.12, 0.95, dm - 0.55, dm + 0.55, toon(0xa4472f));
  addBox(fa - 0.25 * s - 0.01, fa - 0.25 * s + 0.01, 0.15, 0.8, dm - 0.4, dm + 0.4, toon(0x1a1a1a));
  addPoly([at(fa - 0.25, dm - 0.95), at(fa + 0.25, dm - 0.95), at(fa + 0.25, dm + 0.95), at(fa - 0.25, dm + 0.95)], 1.35);
  // the Ram painting over each fireplace: hung 6 cm off the wall on a dark backing board, so it never fights with the wall surface
  addBox(Math.min(aOut, aOut - s * 0.05), Math.max(aOut, aOut - s * 0.05), 2.02, 3.18, dm - 0.78, dm + 0.78, toon(0x3a2a1e));
  plane(1.45, 1.1, new THREE.MeshBasicMaterial({ map: paintingTexture('ram') }), aOut - s * 0.065, 2.6, dm, face); disposeArt();
  for (const dd of [-0.75, 0.75]) {
    addBox(fa - 0.04, fa + 0.04, 1.45, 1.8, dm + dd - 0.04, dm + dd + 0.04, toon(0x2b2b2b));
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd27a })); fl.position.set(fa, 1.84, dm + dd); grp.add(fl);
  }
  // French doors either side of the fireplace
  const fd = new THREE.MeshBasicMaterial({ map: frenchTex(), side: THREE.DoubleSide });
  for (const dd of r.doors) {
    addBox(aOut - 0.06, aOut + 0.06, DH - 0.1, DH + 0.02, dd - 0.7, dd + 0.7, trim);
    for (const e of [-0.7, 0.65]) addBox(aOut - 0.06, aOut + 0.06, 0, DH + 0.02, dd + e, dd + e + 0.05, trim);
    const leaf = plane(1.2, DH - 0.15, fd, aOut + s * 0.65, (DH - 0.15) / 2 + 0.07, dd - 0.65 + 0.03, 0); leaf.rotation.y = 0; // swung open against the wing wall
  }
  // rug and seating
  addBox(am - 1.7, am + 1.7, 0.07, 0.085, dm - 2, dm + 2, toon(0xffffff, { map: rugTex(), emissive: 0x222222, noCache: true }));
  const fab = toon(0xc9c5bd, { emissive: 0x4a4740, noCache: true });
  const sofa = (x0, x1, z0, z1, backSide) => { // backSide: 'a0' | 'a1' | 'd0' | 'd1'
    addBox(x0, x1, 0, 0.45, z0, z1, fab);
    const bt = 0.25;
    if (backSide === 'a0') addBox(x0, x0 + bt, 0.45, 0.9, z0, z1, fab); if (backSide === 'a1') addBox(x1 - bt, x1, 0.45, 0.9, z0, z1, fab);
    if (backSide === 'd0') addBox(x0, x1, 0.45, 0.9, z0, z0 + bt, fab); if (backSide === 'd1') addBox(x0, x1, 0.45, 0.9, z1 - bt, z1, fab);
    for (const c of [0.12, 0.38]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.15), toon(0xe9e4da)); }
    addPoly([at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)], 0.8);
  };
  // sofa along the hallway wall facing the fireplace, sofa along the front, two swivel chairs near the back
  const inA = aIn + s * 0.25;
  sofa(Math.min(inA, inA + s * 0.95), Math.max(inA, inA + s * 0.95), dm - 1.1, dm + 1.1, s > 0 ? 'a0' : 'a1');
  sofa(am - 1.0, am + 1.0, dA + 0.3, dA + 1.25, 'd0');
  for (const k of [-0.75, 0.75]) {
    const [x, z] = at(am + k, dB - 1.0);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.45, 16), fab); seat.position.set(am + k, 0.25, dB - 1.0); grp.add(seat);
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.5, 16, 1, true, -Math.PI / 2 - 1.1, 2.2 + 2), fab); back.material = fab; back.position.set(am + k, 0.7, dB - 1.0); back.rotation.y = 0; back.material.side = THREE.DoubleSide; grp.add(back);
    addCircle(x, z, 0.45, 0.8);
  }
  // round wood side table, chandelier with candle bulbs
  const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 18), toon(0x6d4c41)); tbl.position.set(am - s * 0.3, 0.62, dm + 0.2); grp.add(tbl);
  addBox(am - s * 0.3 - 0.05, am - s * 0.3 + 0.05, 0, 0.6, dm + 0.15, dm + 0.25, toon(0x4e342e));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 24), toon(0x6d5a3a)); ring.rotation.x = Math.PI / 2; ring.position.set(am, 3.4, dm); grp.add(ring);
  addBox(am - 0.015, am + 0.015, 3.4, FL, dm - 0.015, dm + 0.015, toon(0x3a3a3a));
  for (let i = 0; i < 8; i++) {
    const t = i / 8 * Math.PI * 2, x = am + Math.cos(t) * 0.55, z = dm + Math.sin(t) * 0.55;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), toon(0xf4f1e8)); c.position.set(x, 3.49, z); grp.add(c);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); b.position.set(x, 3.59, z); grp.add(b);
  }
  const [lx, lz] = at(am + s * 0.6, dm + 0.9); (W.fixedChests ||= []).push({ x: lx, y: 0.07, z: lz, yaw: Math.atan2(at(am, dm)[0] - at(am, dm + 1)[0], at(am, dm)[1] - at(am, dm + 1)[1]) });
}

const signTexSmall = (text) => tex(512, 128, (x, w, h) => {
  x.fillStyle = '#13294b'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d4b04c'; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16);
  x.fillStyle = '#ffffff'; let fs = 58; x.font = `600 ${fs}px Georgia, serif`; while (x.measureText(text).width > w * 0.85) { fs -= 3; x.font = `600 ${fs}px Georgia, serif`; }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 3);
});
function roomSign() { } // room title plaques removed

// straight interior wall (axis-aligned in the house frame) with door openings: gaps = [{c, w}] along the wall
function iwall(o, aA, dA, aB, dB, gaps = [], thick = 0.16, mat = o.beige) {
  const { addBox, seg, FL } = o, along = aA === aB ? 'd' : 'a';
  const s0 = along === 'd' ? Math.min(dA, dB) : Math.min(aA, aB), s1 = along === 'd' ? Math.max(dA, dB) : Math.max(aA, aB), fixed = along === 'd' ? aA : dA;
  const piece = (p0, p1, y0, y1) => {
    if (p1 - p0 < 0.02) return;
    if (along === 'd') { addBox(fixed - thick / 2, fixed + thick / 2, y0, y1, p0, p1, mat); seg(fixed, p0, fixed, p1, y0, y1); }
    else { addBox(p0, p1, y0, y1, fixed - thick / 2, fixed + thick / 2, mat); seg(p0, fixed, p1, fixed, y0, y1); }
  };
  let p = s0;
  for (const g of [...gaps].sort((x, y) => x.c - y.c)) { piece(p, g.c - g.w / 2, 0, FL); piece(g.c - g.w / 2, g.c + g.w / 2, DH, FL); p = g.c + g.w / 2; }
  piece(p, s1, 0, FL);
}
const tileTex = () => tex(64, 64, (x, w, h) => { x.fillStyle = '#e9ecef'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c4c9ce'; x.lineWidth = 2; for (let i = 0; i <= w; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });

// back half of the house from the sketch: office + bathrooms behind living room 1, kitchen behind living room 2
function backRooms(o) {
  const { addBox, plane, at, beige, trim, mid, HW, c0, c1, rd1, D, FL, T, b } = o;
  const inL = c1 - T / 2 - 0.01, inR = c0 + T / 2 + 0.01, back = D - T / 2 - 0.01;
  const grp = addBox(0, 0.01, 0, 0.01, 0, 0.01, trim).parent;
  const wood = toon(0x6d4c41), dark = toon(0x2b2b2b), white = toon(0xf7f7f5, { emissive: 0x555555, noCache: true }), steel = toon(0xb0b6bb, { emissive: 0x333333, noCache: true });
  const solidBox = (a0, a1, d0, d1, h, m, y0 = 0) => { addBox(a0, a1, y0, h, d0, d1, m); addPoly([at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)], h, { y0 }); };
  const tiles = () => { const m = toon(0xffffff, { map: tileTex(), emissive: 0x333333, noCache: true }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(4, 4); return m; };

  // ----- left: office, then two bathrooms -----
  const hall = mid + HW, oD = Math.min(4.2, (D - rd1) * 0.42), od1 = rd1 + oD, bm = (od1 + back) / 2;
  iwall(o, hall, rd1, inL, rd1);                       // living room 1 | office
  iwall(o, hall, od1, inL, od1);                       // office | bathrooms
  iwall(o, hall, bm, inL, bm);                         // bathroom | bathroom
  iwall(o, hall, rd1, hall, back, [{ c: (rd1 + od1) / 2, w: 1.1 }]);
  // restrooms are too small to play in: solid wall with a closed, inlaid door on the hallway side
  const doorM = toon(0x6d4c41, { roughness: 0.6 }), knobM = new THREE.MeshStandardMaterial({ color: 0xc9a74a, metalness: 0.6, roughness: 0.3 });
  for (const dc of [(od1 + bm) / 2, (bm + back) / 2]) {
    addBox(hall - 0.14, hall - 0.08, 0, DH, dc - 0.5, dc + 0.5, doorM);
    for (const e of [-0.56, 0.5]) addBox(hall - 0.16, hall - 0.08, 0, DH + 0.06, dc + e, dc + e + 0.06, trim);
    addBox(hall - 0.16, hall - 0.08, DH, DH + 0.06, dc - 0.56, dc + 0.56, trim);
    for (const [y0, y1] of [[0.35, 1.25], [1.55, DH - 0.25]]) addBox(hall - 0.16, hall - 0.14, y0, y1, dc - 0.36, dc + 0.36, toon(0x5d3f35));
    addBox(hall - 0.2, hall - 0.14, 1.05, 1.12, dc + 0.3, dc + 0.37, knobM);
  }
  roomSign(plane, 'OFFICE', hall - 0.1, (rd1 + od1) / 2, -Math.PI / 2);
  roomSign(plane, 'RESTROOM', hall - 0.1, (od1 + bm) / 2, -Math.PI / 2); roomSign(plane, 'RESTROOM', hall - 0.1, (bm + back) / 2, -Math.PI / 2);
  // office: desk + chair + monitor, filing cabinet, bookshelf, plant
  const oa = (hall + inL) / 2, om = (rd1 + od1) / 2;
  solidBox(oa - 0.2, oa + 1.4, om - 0.45, om + 0.45, 0.76, wood);
  addBox(oa + 0.3, oa + 0.36, 0.76, 1.2, om - 0.3, om + 0.3, dark); addBox(oa + 0.32, oa + 0.35, 0.8, 1.15, om - 0.27, om + 0.27, new THREE.MeshBasicMaterial({ color: 0x4b9cd3 }));
  addBox(oa - 0.75, oa - 0.35, 0.42, 0.48, om - 0.22, om + 0.22, dark); addBox(oa - 0.8, oa - 0.74, 0.48, 1.0, om - 0.22, om + 0.22, dark);
  solidBox(inL - 0.55, inL - 0.05, rd1 + 0.15, rd1 + 0.75, 1.3, toon(0x8f979e));
  solidBox(inL - 0.4, inL - 0.05, od1 - 1.6, od1 - 0.15, 2.0, wood);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.35, 10), toon(0xb5543c)); pot.position.set(hall + 0.4, 0.18, od1 - 0.45); grp.add(pot);
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), toon(0x43a047)); bush.position.set(hall + 0.4, 0.65, od1 - 0.45); grp.add(bush);
  // bathrooms: tile floor, two stalls with toilets, a sink counter with a mirror
  for (const [r0, r1] of [[od1, bm], [bm, back]]) {
    addBox(hall + 0.08, inL, 0.075, 0.09, r0 + 0.08, r1 - 0.08, tiles());
    const st = (r1 - r0 - 0.2) / 2;
    for (let k = 0; k < 2; k++) {
      const s0 = r0 + 0.1 + k * st, sc = s0 + st / 2;
      addBox(inL - 0.55, inL - 0.1, 0.05, 0.45, sc - 0.22, sc + 0.22, white); addBox(inL - 0.12, inL - 0.02, 0.45, 0.95, sc - 0.22, sc + 0.22, white);
      if (k === 0) addBox(inL - 1.5, inL - 0.02, 0.1, 2.0, s0 + st - 0.03, s0 + st + 0.03, toon(0x8fb3c9));
    }
    addBox(inL - 1.55, inL - 1.5, 0.1, 2.0, r0 + 0.1, r0 + 0.1 + st * 2 - 0.9, toon(0x8fb3c9));
    solidBox(hall + 0.12, hall + 0.7, r0 + 0.3, r1 - 0.3, 0.85, white);
    plane(Math.max(0.8, r1 - r0 - 0.8), 0.8, new THREE.MeshBasicMaterial({ color: 0xcfe3ef }), hall + 0.1, 1.6, (r0 + r1) / 2, Math.PI / 2);
  }
  // ----- right: kitchen, from the photo: white shaker cabinets and quartz tops, a farmhouse sink under three curtained
  // windows, open wood shelves, a range with a steel hood, a long grey island with a sink and tufted stools, glass pendants, dark ceiling beams -----
  const kh = mid - HW, ka = (inR + kh) / 2;
  iwall(o, kh, rd1 + 1.2, kh, back - 1.0);
  iwall(o, kh, rd1, kh - 1.1, rd1);
  const at3 = (a, y, d) => { const b = inR + (kh - 0.08) - a, m = addBox(b - 1e-3, b + 1e-3, y - 1e-3, y + 1e-3, d - 1e-3, d + 1e-3, trim); const v = m.position.clone(); grp.remove(m); return v; };
  const mesh = (geo, m, a, y, d) => { const x = new THREE.Mesh(geo, m); x.position.copy(at3(a, y, d)); x.castShadow = true; grp.add(x); return x; };
  const shaker = len => { const m = toon(0xffffff, { map: shakerTex(), emissive: 0x5a5a5a, noCache: true }); m.map.wrapS = THREE.RepeatWrapping; m.map.repeat.set(Math.max(1, Math.round(len / 0.6)), 1); return m; };
  const quartz = toon(0xf4f2ee, { emissive: 0x6a6a6a, noCache: true }), black = toon(0x1c1c1c), greyBase = toon(0x8e9aa3), beam = toon(0x4a3326);
  // the kitchen is mirrored side to side (range, hood and fridge on the left wall, the island's stools toward the right):
  // every kitchen piece is placed through these, which flip the across-the-room coordinate
  const fa = a => inR + (kh - 0.08) - a;
  const kBox = (a0, a1, ...r) => addBox(fa(a1), fa(a0), ...r), kSolid = (a0, a1, ...r) => solidBox(fa(a1), fa(a0), ...r);
  const kPlane = (w, h, m, a, ...r) => plane(w, h, m, fa(a), ...r), kAt = (a, d) => at(fa(a), d);
  // warm wood floor
  { const fm = toon(0xc9bfb4, { map: woodTex(), noCache: true }); fm.map.wrapS = fm.map.wrapT = THREE.RepeatWrapping; fm.map.repeat.set(3, 3); kBox(inR, kh - 0.08, 0.075, 0.09, rd1 + 0.1, back, fm); }
  // back wall: counter run, farmhouse sink, three windows with cafe curtains, open shelves
  const bl = kh - 0.4 - inR;
  kSolid(inR, kh - 0.4, back - 0.65, back, 0.9, shaker(bl)); kBox(inR, kh - 0.4, 0.9, 0.96, back - 0.68, back, quartz);
  kBox(ka - 0.45, ka + 0.45, 0.5, 0.9, back - 0.71, back - 0.65, white); kBox(ka - 0.4, ka + 0.4, 0.955, 0.965, back - 0.6, back - 0.12, toon(0x9aa1a6));
  kBox(ka - 0.03, ka + 0.03, 0.96, 1.32, back - 0.1, back - 0.04, black); kBox(ka - 0.03, ka + 0.03, 1.28, 1.32, back - 0.36, back - 0.04, black);
  const curtain = toon(0xf4efe4, { emissive: 0x4a4740, noCache: true }), rodM = toon(0x2b2b2b);   /* the windows are real (cut in the back wall): cafe curtains and a rod at each */
  for (const k of [-1, 0, 1]) { const wa = ka + k * 1.3; if (wa - 0.55 > inR && wa + 0.55 < kh - 0.4) {
    kBox(wa - 0.62, wa + 0.62, 2.95, 2.98, back - 0.1, back - 0.07, rodM); kBox(wa - 0.6, wa + 0.6, 2.62, 2.92, back - 0.09, back - 0.06, curtain);
    for (const e of [-1, 1]) kBox(wa + e * 0.6 - 0.12, wa + e * 0.6 + 0.12, 1.2, 2.92, back - 0.1, back - 0.06, curtain); } }
  { const sa = Math.min(kh - 0.9, ka + 2.35); for (const y of [1.6, 2.15]) { kBox(sa - 0.45, sa + 0.45, y, y + 0.05, back - 0.3, back - 0.02, wood);
      for (const e of [-0.36, 0.36]) kBox(sa + e - 0.02, sa + e + 0.02, y - 0.16, y, back - 0.2, back - 0.02, black);
      for (const [e, c, h] of [[-0.25, 0xe9e4d8, 0.22], [0, 0x2b2b2b, 0.16], [0.24, 0xd7cdb9, 0.26]]) kBox(sa + e - 0.07, sa + e + 0.07, y + 0.05, y + 0.05 + h, back - 0.2, back - 0.08, toon(c)); } }
  kBox(ka - 1.9, ka - 1.55, 0.96, 1.18, back - 0.45, back - 0.2, steel); // toaster
  // outer wall: counters, stainless range + hood, upper cabinets, fridge
  const r0 = rd1 + 1.4, r1 = back - 0.65, dm2 = (r0 + r1) / 2;
  kSolid(inR, inR + 0.65, r0, r1, 0.9, shaker(r1 - r0)); kBox(inR, inR + 0.68, 0.9, 0.96, r0, r1, quartz);
  kBox(inR, inR + 0.7, 0.02, 0.92, dm2 - 0.45, dm2 + 0.45, steel); kBox(inR + 0.05, inR + 0.68, 0.92, 0.95, dm2 - 0.42, dm2 + 0.42, black);
  kBox(inR + 0.7, inR + 0.72, 0.18, 0.62, dm2 - 0.34, dm2 + 0.34, toon(0x3a3f44)); kBox(inR + 0.72, inR + 0.76, 0.7, 0.74, dm2 - 0.32, dm2 + 0.32, steel); // oven window + handle
  kBox(inR, inR + 0.58, 1.75, 1.95, dm2 - 0.5, dm2 + 0.5, steel); kBox(inR, inR + 0.32, 1.95, FL, dm2 - 0.22, dm2 + 0.22, steel);
  for (const [u0, u1] of [[r0, dm2 - 0.6], [dm2 + 0.6, r1]]) if (u1 - u0 > 0.5) kBox(inR, inR + 0.38, 1.6, 2.55, u0, u1, shaker(u1 - u0));
  kSolid(inR, inR + 0.8, rd1 + 0.2, rd1 + 1.2, 2.1, steel);                       // fridge
  kBox(inR + 0.8, inR + 0.84, 0.9, 1.7, rd1 + 0.66, rd1 + 0.7, black);
  // the island: long, grey base, white top with an overhang on the stool side, a sink and a black gooseneck faucet
  const ia0 = ka - 0.55, ia1 = ka + 0.45, i0 = rd1 + 1.7, i1 = Math.max(i0 + 2.4, back - 1.55), idm = (i0 + i1) / 2;
  kSolid(ia0, ia1, i0, i1, 0.9, greyBase); kBox(ia0 - 0.06, ia1 + 0.3, 0.9, 0.97, i0 - 0.06, i1 + 0.06, quartz);
  kBox(ia0 + 0.12, ia0 + 0.62, 0.965, 0.975, i0 + 0.3, i0 + 0.9, toon(0xd9d6d0));
  kBox(ia0 + 0.05, ia0 + 0.1, 0.97, 1.35, i0 + 0.58, i0 + 0.63, black); kBox(ia0 + 0.05, ia0 + 0.38, 1.31, 1.35, i0 + 0.58, i0 + 0.63, black);
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8), toon(0xd8d2c4), ia0 + 0.15, 1.07, i0 + 1.05); // soap bottle
  // stools: tufted grey cushion on a black metal frame
  const legG = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6), seatG = new THREE.CylinderGeometry(0.22, 0.2, 0.12, 14), ringG = new THREE.TorusGeometry(0.17, 0.012, 6, 16);
  const seatM = toon(0xb9b4ac);
  for (let d = i0 + 0.4; d < i1 - 0.2; d += 0.72) { const sa = ia1 + 0.55;
    mesh(seatG, seatM, sa, 0.78, d); for (const [ea, ed] of [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]) mesh(legG, black, sa + ea, 0.36, d + ed);
    const r = mesh(ringG, black, sa, 0.3, d); r.rotation.x = Math.PI / 2; const [x, z] = kAt(sa, d); addCircle(x, z, 0.22, 0.84); }
  // glass pendants with warm bulbs over the island, and dark wood beams across the ceiling
  const glass = new THREE.MeshStandardMaterial({ color: 0xf6dfb3, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.1, depthWrite: false }), bulb = new THREE.MeshBasicMaterial({ color: 0xffb04a });
  for (const t of [0.2, 0.5, 0.8]) { const d = i0 + (i1 - i0) * t, y = FL - 1.75;
    mesh(new THREE.CylinderGeometry(0.008, 0.008, FL - y - 0.25, 4), black, ka, (FL + y + 0.25) / 2, d);
    mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 10), toon(0xb8913c), ka, y + 0.27, d);
    const gl = mesh(new THREE.SphereGeometry(0.22, 16, 12), glass, ka, y, d); gl.scale.y = 1.2; gl.castShadow = false;
    mesh(new THREE.SphereGeometry(0.06, 8, 6), bulb, ka, y - 0.02, d).castShadow = false; }
  for (const d of [rd1 + 0.5, idm, back - 0.9]) kBox(inR, kh - 0.08, FL - 0.32, FL - 0.02, d - 0.14, d + 0.14, beam);
  // loot
  { const [x, z] = at(ka, idm); W.scKitchen = { x, z, look: at(ka, back) }; }
  for (const [a, d] of [[oa + 0.6, om + 0.9], [inR + (kh - 0.08) - (inR + 0.7 + ia0) / 2, idm]]) { const [x, z] = at(a, d); (W.fixedChests ||= []).push({ x, y: 0.09, z, yaw: Math.random() * 6 }); }
}
