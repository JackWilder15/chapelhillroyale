// Sutton's Drug Store: custom storefront and interior, laid out from the user's photos
import { THREE, toon, rand, pick } from './core.js';
import { W, addSeg, addSlab, addPoly, addCircle, addFootprint, pointInPoly } from './world.js';
import { GeoBuf } from './interiors.js';

const GROUND = 4.6;
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
// wall of pinned-up photos (generic coloured snapshots, not real photos)
function collageTex() {
  return canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = '#ece6da'; x.fillRect(0, 0, w, h);
    const tones = ['#4b9cd3', '#c8102e', '#f2c94c', '#7fb3d5', '#e9a47a', '#9bc49a', '#ffffff', '#13294b', '#d98c5f'];
    for (let y = 2; y < h; y += 30) for (let i = 2; i < w; i += 36 + Math.random() * 6) {
      const pw = 30 + Math.random() * 8, ph = 24 + Math.random() * 4;
      x.save(); x.translate(i + pw / 2, y + ph / 2); x.rotate((Math.random() - 0.5) * 0.12);
      x.fillStyle = '#fff'; x.fillRect(-pw / 2, -ph / 2, pw, ph);
      const g = x.createLinearGradient(0, -ph / 2, 0, ph / 2); g.addColorStop(0, pick(tones)); g.addColorStop(1, pick(tones));
      x.fillStyle = g; x.fillRect(-pw / 2 + 2, -ph / 2 + 2, pw - 4, ph - 4);
      x.fillStyle = 'rgba(40,30,20,.45)'; // little crowd silhouettes
      for (let k = 0; k < 3; k++) { const px = -pw / 2 + 6 + k * (pw - 10) / 3; x.beginPath(); x.arc(px + 3, 0, 3, 0, 7); x.fill(); x.fillRect(px, 3, 7, ph / 2 - 5); }
      x.restore();
    }
  });
}
function signBand() {
  return canvasTex(1024, 192, (x, w, h) => {
    x.fillStyle = '#f3ecdc'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e3d9c4'; x.fillRect(0, h - 14, w, 14); x.fillRect(0, 0, w, 10);
    let fs = 112; x.font = `${fs}px "Alfa Slab One", Georgia, serif`;
    while (x.measureText("SUTTON'S DRUG STORE").width > w * 0.92 && fs > 30) { fs -= 4; x.font = `${fs}px "Alfa Slab One", Georgia, serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#9c3416'; x.fillText("SUTTON'S DRUG STORE", w / 2 + 4, h / 2 + 10);
    x.fillStyle = '#d9541f'; x.fillText("SUTTON'S DRUG STORE", w / 2, h / 2 + 6);
  });
}
function awningTex(text) {
  return canvasTex(512, text ? 64 : 128, (x, w, h) => {
    const cols = ['#d9652b', '#eac58d', '#b5552e', '#f0d19b', '#8a5a3c', '#e98e4f'];
    for (let i = 0; i < 32; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(i * 16, 0, 16, h); }
    if (text) {
      x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, h - 8, w, 8);
      x.font = '34px "Alfa Slab One", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = 6; x.strokeStyle = 'rgba(90,40,20,.6)'; x.strokeText("SUTTON'S DRUG STORE", w / 2, h / 2); x.fillStyle = '#fff'; x.fillText("SUTTON'S DRUG STORE", w / 2, h / 2);
    }
  });
}
function bladeSign() {
  return canvasTex(256, 280, (x, w, h) => {
    x.fillStyle = '#fbfaf5'; x.strokeStyle = '#222'; x.lineWidth = 6;
    x.beginPath(); x.moveTo(20, 10); x.lineTo(w - 20, 10); x.quadraticCurveTo(w - 6, 140, w - 20, h - 40); x.quadraticCurveTo(w / 2, h - 2, 20, h - 40); x.quadraticCurveTo(6, 140, 20, 10); x.fill(); x.stroke();
    x.fillStyle = '#d9652b'; x.beginPath(); x.ellipse(w / 2, 115, 105, 48, 0, 0, 7); x.fill(); x.strokeStyle = '#7a2e12'; x.lineWidth = 4; x.stroke();
    x.font = 'italic 52px "Alfa Slab One", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 8; x.strokeStyle = '#2d1a10'; x.strokeText("Sutton's", w / 2, 116); x.fillStyle = '#fff'; x.fillText("Sutton's", w / 2, 116);
    x.fillStyle = '#222'; x.font = '15px Georgia, serif'; x.fillText('CHAPEL HILL, NORTH CAROLINA', w / 2, 192); x.font = 'bold 22px Georgia, serif'; x.fillText('EST. 1923', w / 2, 220);
  });
}
function textBoard(text, bg, fg, font, w = 1024, h = 128) {
  return canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg; x.fillText(text, w / 2, h / 2 + 4); });
}
function jerseyTex(num) {
  return canvasTex(128, 160, (x) => {
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(30, 6); x.lineTo(98, 6); x.lineTo(124, 40); x.lineTo(104, 52); x.lineTo(104, 156); x.lineTo(24, 156); x.lineTo(24, 52); x.lineTo(4, 40); x.closePath(); x.fill();
    x.strokeStyle = '#4b9cd3'; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#4b9cd3'; x.font = 'bold 56px Arial, sans-serif'; x.textAlign = 'center'; x.fillText(num, 64, 110);
  });
}
function floorTex() {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#a9b9b0'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { x.fillStyle = pick(['#c4d0c8', '#8e9f96', '#b7c3bb', '#d6ddd7']); x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    x.strokeStyle = 'rgba(80,95,88,.35)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h);
  }, [1, 1]);
}

export function buildSuttons(scene, S) {
  const b = S.b, fx = -S.nx, fz = -S.nz, lx = fz, lz = -fx; // inward and "left" (as you walk in)
  const at = (a, d) => [S.cx + lx * a + fx * d, S.cz + lz * a + fz * d];
  const loc = ([x, z]) => [(x - S.cx) * lx + (z - S.cz) * lz, (x - S.cx) * fx + (z - S.cz) * fz];
  // interior box from the footprint
  const P = b.p.map(loc);
  let aMin = 1e9, aMax = -1e9, D = 1e9;
  for (const [a, d] of P) if (Math.abs(d) < 1.5) { aMin = Math.min(aMin, a); aMax = Math.max(aMax, a); }
  for (const [a, d] of P) if (d > 3) D = Math.min(D, d);
  if (!isFinite(D) || aMax - aMin < 3) return null;
  const A0 = aMin + 0.6, A1 = aMax - 0.6, D1 = Math.min(D - 0.3, 25.8), Wd = A1 - A0, mid = (A0 + A1) / 2;
  const L = (a) => A0 + (a + 3.5) / 7 * Wd; // map a layout coordinate in [-3.5,3.5] onto the real width
  const ang = Math.atan2(fx, fz); // rotation that turns local +z into "inward"

  const g = new GeoBuf(), solid = new GeoBuf(), grp = new THREE.Group();
  const C = c => new THREE.Color(c);
  const seg = (a0, d0, a1, d1, y0, y1, t, col, collide = true) => {
    const p = at(a0, d0), q = at(a1, d1); g.wall(p[0], p[1], q[0], q[1], y0, y1, t, C(col)); if (collide) addSeg(p[0], p[1], q[0], q[1], y0, y1, t / 2);
  };
  const box = (a0, a1, d0, d1, y0, y1, col, coll = true, buf = g) => {
    const cs = [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)]; buf.block(cs, y0, y1, C(col));
    if (coll) addPoly(cs, y1, { y0 });
  };
  const plane = (w, h, mat, a, d, y, rotY = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); const [x, z] = at(a, d); m.position.set(x, y, z); m.rotation.y = ang + rotY; grp.add(m); return m; };

  // ---- shell: side & back walls (ground storey), upper floors solid ----
  seg(aMin + 0.4, 0, aMin + 0.4, D1 + 0.15, 0, GROUND, 0.3, '#efe8d8'); seg(aMax - 0.4, 0, aMax - 0.4, D1 + 0.15, 0, GROUND, 0.3, '#efe8d8'); seg(aMin + 0.4, D1 + 0.15, aMax - 0.4, D1 + 0.15, 0, GROUND, 0.3, '#efe8d8');
  const shape = new THREE.Shape(b.p.map(([x, z]) => new THREE.Vector2(x, -z)));
  const up = new THREE.ExtrudeGeometry(shape, { depth: b.h - GROUND, bevelEnabled: false }); up.rotateX(-Math.PI / 2); up.translate(0, GROUND, 0);
  const upper = new THREE.Mesh(up, [toon(0xffffff), toon(0xc9a66b, { map: windowTex() })]); upper.castShadow = true; grp.add(upper);
  addPoly(b.p, b.h, { y0: GROUND }); addSlab(b.p, [], GROUND + 0.25); addFootprint(b.p, b.h, { name: "Sutton's", b });
  // façade, ground storey: brick piers, door, display glass
  const glass = new THREE.MeshBasicMaterial({ color: 0xbcd9e8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const doorA0 = L(0.2), doorA1 = L(2.0);
  seg(aMin, 0, A0 + 0.25, 0, 0, GROUND, 0.4, '#c9a66b'); seg(A1 - 0.25, 0, aMax, 0, 0, GROUND, 0.4, '#c9a66b');
  for (const [a0, a1] of [[A0 + 0.25, doorA0], [doorA1, A1 - 0.25]]) {
    plane(a1 - a0, 2.7, glass, (a0 + a1) / 2, 0, 1.35 + 0.4, Math.PI); { const p = at(a0, 0), q = at(a1, 0); addSeg(p[0], p[1], q[0], q[1], 0, 3.1, 0.05); }
    box(a0, a1, -0.05, 0.12, 0, 0.4, '#8f979e', false);
  }
  plane(A1 - A0 - 0.5, 1.4, glass, mid, 0, 3.8, Math.PI); { const p = at(A0, 0), q = at(A1, 0); addSeg(p[0], p[1], q[0], q[1], 3.1, GROUND, 0.05); }
  for (const a of [A0 + 0.25, doorA0, doorA1, A1 - 0.25]) box(a - 0.06, a + 0.06, -0.06, 0.08, 0, 3.1, '#9aa3ab', false);
  box(A0 + 0.25, A1 - 0.25, -0.06, 0.08, 3.05, 3.15, '#9aa3ab', false);
  // sign band, awning, blade sign, heritage plaque
  plane(aMax - aMin, 1.75, new THREE.MeshBasicMaterial({ map: signBand() }), (aMin + aMax) / 2, -0.04, 5.55, Math.PI);
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wd - 0.3, 2.35), toon(0xffffff, { map: awningTex(false), side: THREE.DoubleSide, noCache: true }));
  { const [x, z] = at(mid, -1.0); aw.position.set(x, 3.9, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.05; aw.castShadow = true; grp.add(aw); }
  plane(Wd - 0.3, 0.42, toon(0xffffff, { map: awningTex(true), side: THREE.DoubleSide, noCache: true }), mid, -2.05, 3.08, Math.PI);
  const arm = L(-0.6);
  box(arm - 0.03, arm + 0.03, -1.5, 0, 5.15, 5.22, '#222', false);
  plane(1.05, 1.15, new THREE.MeshBasicMaterial({ map: bladeSign(), transparent: true, side: THREE.DoubleSide }), arm, -0.95, 4.5, Math.PI / 2);
  plane(0.6, 0.75, new THREE.MeshBasicMaterial({ map: textBoard('HERITAGE SITE', '#2a2a2a', '#d4b04c', 'bold 60px Georgia, serif', 512, 640) }), aMin + 0.15, -0.22, 2.2, Math.PI);

  // ---- interior ----
  { const fg = new THREE.ShapeGeometry(shape); fg.rotateX(-Math.PI / 2); fg.translate(0, 0.045, 0);
    const ft = floorTex(); ft.repeat.set(0.5, 0.5); const fm = new THREE.Mesh(fg, toon(0xffffff, { map: ft, emissive: 0x222222, noCache: true })); grp.add(fm); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(aMax - aMin, D), toon(0xeeeae0, { emissive: 0x555555 }));
  { const [x, z] = at((aMin + aMax) / 2, D / 2); ceil.position.set(x, GROUND - 0.02, z); ceil.rotation.order = 'YXZ'; ceil.rotation.y = ang; ceil.rotation.x = Math.PI / 2; grp.add(ceil); }
  for (const a of [L(-1.6), L(1.6)]) for (let d = 2; d < D1 - 3; d += 4) box(a - 0.15, a + 0.15, d, d + 3, GROUND - 0.1, GROUND - 0.04, '#ffffff', false, solid);
  // photo collage walls and hanging photo boards
  const col = toon(0xffffff, { map: collageTex(), emissive: 0x333333, side: THREE.DoubleSide, noCache: true });
  col.map.wrapS = THREE.RepeatWrapping; col.map.repeat.set(Math.max(1, Math.round((D1 - 1) / 6)), 1);
  plane(D1 - 0.6, 2.9, col, aMax - 0.57, D1 / 2, 2.95, -Math.PI / 2); plane(D1 - 0.6, 2.9, col, aMin + 0.57, D1 / 2, 2.95, Math.PI / 2);
  const hang = toon(0xffffff, { map: collageTex(), emissive: 0x333333, side: THREE.DoubleSide, noCache: true });
  for (let d = 3; d < D1 - 2; d += 3.2) for (const a of [L(-1.8), L(0), L(1.8)]) if (Math.random() < 0.8) plane(1.5, 1.2, hang, a, d + rand(-0.3, 0.3), 3.75, Math.PI);
  // jerseys above the lunch counter, TVs
  [3, 12, 22].forEach((n, i) => plane(0.8, 1, new THREE.MeshBasicMaterial({ map: jerseyTex(String(n)), transparent: true, side: THREE.DoubleSide }), A1 - 0.02, 15 + i * 2.6, 2.4, -Math.PI / 2));
  box(A1 - 0.15, A1 + 0.05, 22.5, 23.7, 3.1, 3.8, '#111111', false);

  // left wall by the door: two vending machines
  for (const [d0, c1] of [[0.6, '#c62828'], [1.65, '#1f6fb2']]) {
    box(L(2.75), L(3.5), d0, d0 + 0.95, 0, 1.85, c1);
    box(L(2.73), L(2.76), d0 + 0.1, d0 + 0.65, 0.5, 1.65, '#cfe8f7', false); box(L(2.73), L(2.76), d0 + 0.72, d0 + 0.88, 0.9, 1.2, '#222', false);
  }
  // left side, front: teal booths with wood tables
  for (let s = 3.6; s < 12.5; s += 2.3) {
    box(L(1.9), L(3.5), s, s + 0.55, 0, 0.45, '#5fa39a'); box(L(1.9), L(3.5), s, s + 0.15, 0.45, 1.15, '#5fa39a', false);
    box(L(2.0), L(3.4), s + 0.65, s + 1.45, 0.7, 0.78, '#c98b3e'); box(L(2.6), L(2.8), s + 0.95, s + 1.15, 0, 0.7, '#333', false);
    box(L(1.9), L(3.5), s + 1.55, s + 2.1, 0, 0.45, '#5fa39a'); box(L(1.9), L(3.5), s + 1.95, s + 2.1, 0.45, 1.15, '#5fa39a', false);
  }
  // middle: wood tables with black chairs
  for (let s = 4; s < 13; s += 2.7) {
    box(L(-0.6), L(1.0), s, s + 0.85, 0.72, 0.78, '#c98b3e', false); box(L(0.1), L(0.3), s + 0.3, s + 0.55, 0, 0.72, '#333', false);
    for (const [ca, cd] of [[L(-0.25), s - 0.45], [L(0.65), s - 0.45], [L(-0.25), s + 1.3], [L(0.65), s + 1.3]]) {
      box(ca - 0.22, ca + 0.22, cd - 0.2, cd + 0.2, 0, 0.46, '#2b2b2b', false);
      const back = cd < s ? cd - 0.2 : cd + 0.12; box(ca - 0.22, ca + 0.22, back, back + 0.08, 0.46, 0.95, '#2b2b2b', false);
    }
  }
  // right side by the door: checkout counter with a register
  box(L(-3.5), L(-2.3), 0.9, 3.2, 0, 1.05, '#8a5a3c'); box(L(-3.55), L(-2.25), 0.85, 3.25, 1.05, 1.1, '#c98b3e', false);
  box(L(-3.1), L(-2.65), 1.6, 2.05, 1.1, 1.4, '#2b2b2b', false); box(L(-3.0), L(-2.75), 1.65, 1.95, 1.4, 1.55, '#9fd4c8', false);
  box(L(-3.4), L(-3.05), 2.5, 3.0, 1.1, 1.3, '#f2c94c', false);
  // right side, front: yellow booth benches along the wall
  for (let s = 4.2; s < 12.5; s += 2.3) {
    box(L(-3.5), L(-2.9), s, s + 1.8, 0, 0.45, '#e8c43a'); box(L(-3.5), L(-3.35), s, s + 1.8, 0.45, 1.1, '#c98b3e', false);
    box(L(-2.5), L(-1.6), s + 0.4, s + 1.4, 0.7, 0.76, '#c98b3e'); box(L(-2.1), L(-1.95), s + 0.8, s + 1.0, 0, 0.7, '#333', false);
  }
  // left back: lunch counter, red stools, back bar
  box(L(1.4), L(2.1), 14.5, 24, 0, 1.0, '#8a5a3c'); box(L(1.3), L(2.15), 14.4, 24.1, 1.0, 1.07, '#c98b3e', false);
  box(L(2.9), L(3.5), 14.5, 24, 0, 1.7, '#d7d2c8'); box(L(2.95), L(3.5), 16, 17.4, 1.7, 2.6, '#2b2b2b', false); box(L(2.95), L(3.5), 19.5, 20.6, 0, 2.1, '#c62828');
  for (let d = 15; d < 23.8; d += 0.95) {
    const [x, z] = at(L(0.95), d);
    box(L(0.95) - 0.05, L(0.95) + 0.05, d - 0.05, d + 0.05, 0, 0.72, '#9aa3ab', false);
    const cy = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), toon(0xc0392b)); cy.position.set(x, 0.76, z); grp.add(cy);
    addCircle(x, z, 0.22, 0.8);
  }
  // right middle: tall tables with bar stools
  for (const d of [15.5, 18.5, 21.5]) {
    box(L(-1.6), L(-0.9), d, d + 0.7, 1.0, 1.06, '#c98b3e'); box(L(-1.3), L(-1.2), d + 0.3, d + 0.4, 0, 1.0, '#333', false);
    for (const [ca, cd] of [[L(-2.1), d + 0.35], [L(-0.4), d + 0.35]]) {
      const [x, z] = at(ca, cd);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10), toon(0x1e1e1e)); st.position.set(x, 0.78, z); grp.add(st);
      box(ca - 0.04, ca + 0.04, cd - 0.04, cd + 0.04, 0, 0.75, '#555', false);
    }
  }
  box(L(-3.5), L(-2.9), 14.5, 23, 0, 0.45, '#e8c43a'); box(L(-3.5), L(-3.35), 14.5, 23, 0.45, 1.1, '#c98b3e', false);
  // back wall right after the lunch counter: PRESCRIPTIONS shelves with the pharmacy counter in front (right side)
  const pd = D1 - 2.3;
  box(L(-3.5), L(0.9), pd, pd + 0.7, 0, 1.1, '#e9e4da'); box(L(-3.5), L(0.95), pd - 0.05, pd + 0.75, 1.1, 1.16, '#c98b3e', false);
  box(L(-3.5), L(3.5), D1 - 0.6, D1, 0, 2.3, '#d7d2c8');
  for (let a = -3.3; a < 3.3; a += 0.55) for (const y of [0.6, 1.2, 1.8]) box(L(a), L(a + 0.4), D1 - 0.75, D1 - 0.6, y, y + 0.3, pick(['#ffffff', '#4b9cd3', '#f2c94c', '#c62828', '#9bc49a']), false, solid);
  plane(Math.min(Wd - 1, 5.5), 0.6, new THREE.MeshBasicMaterial({ map: textBoard('PRESCRIPTIONS', '#f4f1ea', '#2b3a52', 'bold 92px Georgia, serif') }), mid, D1 - 0.62, 2.9, Math.PI);

  // loot: behind the lunch counter and the pharmacy counter, plus a few on tables
  W.fixedChests = [{ ...xyz(at(L(2.5), 18)), yaw: ang - Math.PI / 2 }, { ...xyz(at(L(-1.4), pd + 1.15)), yaw: ang + Math.PI }];
  // where Marta (friendly NPC) stands: one in the middle of the store facing the door, one on the sidewalk out front
  { const i = at(mid, Math.min(9, D1 - 4)), o = at(mid + 2.6, -2.4); W.martaSpots = [{ x: i[0], z: i[1], yaw: ang }, { x: o[0], z: o[1], yaw: ang + Math.PI }]; }
  for (const [a, d] of [[L(0), 6], [L(2.6), 8], [L(-2.0), 17], [L(0), 13.5]]) W.spots.push({ ...xyz(at(a, d)), y: 0.03, level: 0, bid: b });

  const m1 = g.mesh(toon(0xffffff, { vertexColors: true, emissive: 0x2a2a2a, side: THREE.DoubleSide, noCache: true })), m2 = solid.mesh(toon(0xffffff, { vertexColors: true, emissive: 0x3a3a3a, side: THREE.DoubleSide, noCache: true }));
  m1.receiveShadow = m2.receiveShadow = false; m2.castShadow = false;
  grp.add(m1, m2); scene.add(grp);
  return grp;
}
function xyz([x, z]) { return { x, y: 0.03, z }; }
function windowTex() {
  return canvasTex(128, 128, (x) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#efe6d2'; x.fillRect(30, 18, 68, 90);
    x.fillStyle = '#2f3b45'; x.fillRect(36, 24, 56, 78);
    x.fillStyle = '#efe6d2'; x.fillRect(62, 24, 4, 78); x.fillRect(36, 60, 56, 4);
  }, [1 / 3.4, 1 / 3.4]);
}
