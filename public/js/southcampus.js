// South Campus details from the user's photos:
//  - the Student & Academic Services buildings: brick, slate-blue hipped roofs with deep bracketed eaves and chimneys, a
//    lattice-filled gable on the end that faces the walk; between them a brick walk with a fieldstone planter wall, lamps,
//    young trees and lawn
//  - Koury's pergola on Manning Drive: square brick piers carrying a timber trellis, a low fieldstone wall and brick paving
//  - the Manning Drive / Ridge Road crossing: signals hung on span wires between corner poles, zebra crossings, lane arrows,
//    lantern lamps and green street-name signs
import { THREE, toon } from './core.js';
import { addPoly, addSeg, attachToRoof, W } from './world.js';

// a hipped roof over any footprint: each edge gets a sloped plane from the eave line (overhang outward) up to an inset copy of
// the outline (mitred), capped flat on top. Brackets under the eaves every 1.6 m.
export function hipRoofPoly(scene, b, { over = 0.9, inset = 4.5, rise = 3.6, color = 0x56677a, brackets = true } = {}) {
  const P = b.p.slice(); let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; area += a[0] * c[1] - c[0] * a[1]; } if (area < 0) P.reverse();
  // drop tiny edges, they break the mitres
  const Q = []; for (const p of P) { const l = Q[Q.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.2) Q.push(p); }
  const off = (d) => Q.map((p, i) => { const a = Q[(i - 1 + Q.length) % Q.length], c = Q[(i + 1) % Q.length];
    const n1 = (() => { const dx = p[0] - a[0], dz = p[1] - a[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; })(), n2 = (() => { const dx = c[0] - p[0], dz = c[1] - p[1], l = Math.hypot(dx, dz); return [dz / l, -dx / l]; })();
    let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml; const cos = Math.max(0.35, mx * n1[0] + mz * n1[1]);
    return [p[0] + mx * d / cos, p[1] + mz * d / cos]; });
  const outer = off(over), inner = off(-inset), y = b.h, pos = [];
  for (let i = 0; i < Q.length; i++) { const j = (i + 1) % Q.length; const A = outer[i], B = outer[j], C = inner[j], D = inner[i];
    pos.push(A[0], y - 0.15, A[1], B[0], y - 0.15, B[1], C[0], y + rise, C[1], A[0], y - 0.15, A[1], C[0], y + rise, C[1], D[0], y + rise, D[1]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
  const mat = toon(color, { side: THREE.DoubleSide }), roof = new THREE.Mesh(geo, mat); roof.castShadow = true; scene.add(roof);
  const sh = new THREE.Shape(inner.map(p => new THREE.Vector2(p[0], -p[1]))); const top = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat); top.rotation.x = -Math.PI / 2; top.position.y = y + rise; scene.add(top);
  const meshes = [roof, top];
  if (brackets) { const bm = toon(0xf1ede4), bg = new THREE.BoxGeometry(0.16, 0.35, over + 0.1);
    for (let i = 0; i < Q.length; i++) { const a = Q[i], c = Q[(i + 1) % Q.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L;
      for (let s = 0.8; s < L - 0.5; s += 1.6) { const m = new THREE.Mesh(bg, bm); m.position.set(a[0] + dx * s + dz * over / 2, y - 0.35, a[1] + dz * s - dx * over / 2); m.rotation.y = -Math.atan2(dz, dx); scene.add(m); meshes.push(m); }
      const fas = new THREE.Mesh(new THREE.BoxGeometry(L + over * 2, 0.3, 0.12), bm); fas.position.set((a[0] + c[0]) / 2 + dz * over, y - 0.1, (a[1] + c[1]) / 2 - dx * over); fas.rotation.y = -Math.atan2(dz, dx); scene.add(fas); meshes.push(fas); } }
  attachToRoof(b, meshes);
  return { outer, inner, Q };
}

function chimney(scene, b, x, z, h) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 1.0), toon(0x8e4a36)); m.position.set(x, b.h + h / 2, z); m.castShadow = true; scene.add(m); const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 1.2), toon(0x6b6d70)); c.position.set(x, b.h + h + 0.1, z); scene.add(c); attachToRoof(b, [m, c]); }

// a lattice gable on one end: a triangle of white trelliswork under the overhanging roof edge, with brackets
function latticeGable(scene, A, B, nOut, y, rise) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#4a3a30'; x.fillRect(0, 0, 512, 256); x.strokeStyle = '#efeadf'; x.lineWidth = 7;
  for (let i = -512; i < 1024; i += 48) { x.beginPath(); x.moveTo(i, 256); x.lineTo(i + 256, 0); x.stroke(); x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 256, 256); x.stroke(); }
  x.lineWidth = 14; x.beginPath(); x.moveTo(0, 256); x.lineTo(256, 0); x.lineTo(512, 256); x.stroke(); x.beginPath(); x.moveTo(60, 200); x.lineTo(452, 200); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Shape(); s.moveTo(-L / 2, 0); s.lineTo(L / 2, 0); s.lineTo(0, rise); s.closePath();
  const g = new THREE.ShapeGeometry(s); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + L / 2) / L, p.getY(i) / rise);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 }));
  m.position.set((A[0] + B[0]) / 2 + nOut[0] * 0.95, y, (A[1] + B[1]) / 2 + nOut[1] * 0.95); m.rotation.y = Math.atan2(nOut[0], nOut[1]); scene.add(m);
  const roofEdge = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(L / 2, rise) + 1.2, 0.25, 1.8), toon(0x56677a)); return m;
}

export function buildSASB(scene, map) {
  for (const n of ['Student Academic Services Building North', 'Student Academic Services Building South']) { const b = map.buildings.find(q => q.n === n); if (!b) continue;
    const r = hipRoofPoly(scene, b, { over: 1.0, inset: n.endsWith('South') ? 6 : 5, rise: 4.2 });
    // chimneys on the ridge line, at the ends of the inner outline
    const I = r.inner; if (I.length >= 2) { chimney(scene, b, I[0][0], I[0][1], 5.6); chimney(scene, b, I[Math.floor(I.length / 2)][0], I[Math.floor(I.length / 2)][1], 5.6); }
    // white stone bands
    const band = toon(0xe9e3d6); for (let i = 0; i < r.Q.length; i++) { const a = r.Q[i], c = r.Q[(i + 1) % r.Q.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 2) continue; const dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L;
      for (const y of [1.0, 4.4]) { const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.22, 0.12), band); m.position.set((a[0] + c[0]) / 2 + dz * 0.06, y, (a[1] + c[1]) / 2 - dx * 0.06); m.rotation.y = -Math.atan2(dz, dx); scene.add(m); } }
  }
  // the lattice gable on the west end of the north building (the end you see first coming along the walk)
  { const b = map.buildings.find(q => q.n === 'Student Academic Services Building North'); if (b) { const A = [537.9, 821.4], B = [529.0, 834.8], L = Math.hypot(B[0] - A[0], B[1] - A[1]); const n = [(B[1] - A[1]) / L, -(B[0] - A[0]) / L];
      const cx = b.p.reduce((s, q) => s + q[0], 0) / b.p.length, cz = b.p.reduce((s, q) => s + q[1], 0) / b.p.length, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
      const out = (n[0] * (mx - cx) + n[1] * (mz - cz)) > 0 ? n : [-n[0], -n[1]]; latticeGable(scene, A, B, out, b.h + 0.2, 4.0); } }
  // the brick walk between them with a fieldstone planter wall, flowers, lamps and young trees
  const g = new THREE.Group(); scene.add(g);
  const brick = toon(0xa65640, { polygonOffset: true, polygonOffsetFactor: -2 }), stoneTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#857a6a'; x.fillRect(0, 0, 128, 32); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 40; i++) { const v = 120 + r() * 70 | 0; x.fillStyle = `rgb(${v},${v - 8},${v - 20})`; x.beginPath(); x.ellipse(r() * 128, r() * 32, 6 + r() * 8, 4 + r() * 4, 0, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
  const path = [[494, 862], [527, 872], [556, 875], [568, 875]];
  for (let i = 0; i + 1 < path.length; i++) { const A = path[i], B = path[i + 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L, ry = -Math.atan2(dz, dx);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(L + 0.6, 3.6), brick); w.rotation.x = -Math.PI / 2; w.rotation.z = ry; w.position.set((A[0] + B[0]) / 2, 0.045, (A[1] + B[1]) / 2); g.add(w);
    // planter wall on the north side, beds of shrubs and yellow flowers behind it
    const nx = dz, nz = -dx, wx = (A[0] + B[0]) / 2 + nx * 2.4, wz = (A[1] + B[1]) / 2 + nz * 2.4;
    const t = stoneTex.clone(); t.repeat.set(L / 3, 1); t.needsUpdate = true; const wall = new THREE.Mesh(new THREE.BoxGeometry(L, 0.75, 0.5), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); wall.position.set(wx, 0.37, wz); wall.rotation.y = ry; wall.castShadow = true; g.add(wall);
    addSeg(A[0] + nx * 2.4, A[1] + nz * 2.4, B[0] + nx * 2.4, B[1] + nz * 2.4, 0, 0.75, 0.5);
    for (let s = 1.5; s < L - 1; s += 2.4) { const bx = A[0] + dx * s + nx * 3.6, bz = A[1] + dz * s + nz * 3.6, sh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), toon(s % 4.8 < 2.4 ? 0x3f7a3a : 0x4d8a3e)); sh.position.set(bx, 0.95, bz); sh.scale.y = 0.75; g.add(sh);
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), toon(0xf2c230)); fl.position.set(bx + dx * 1.1, 0.95, bz + dz * 1.1); g.add(fl); }
    for (let s = 4; s < L; s += 12) { const lx = A[0] + dx * s - nx * 2.2, lz = A[1] + dz * s - nz * 2.2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 3.6, 8), toon(0x1d2024)); p.position.set(lx, 1.8, lz); g.add(p);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.42, 6), new THREE.MeshBasicMaterial({ color: 0xfff1c9 })); l.position.set(lx, 3.75, lz); g.add(l); addPoly([[lx - 0.12, lz - 0.12], [lx + 0.12, lz - 0.12], [lx + 0.12, lz + 0.12], [lx - 0.12, lz + 0.12]], 3.6, {}); } }
}

// Koury's pergola: brick piers along the old porch strip, a timber trellis on top, fieldstone wall and brick paving in front
export function buildKouryPergola(scene, b) {
  const P = b.p; let L = 0, A = P[0], B = P[1]; for (let i = 0; i < 4; i++) { const a = P[i], c = P[(i + 1) % 4], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > L) { L = l; A = a; B = c; } }
  const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L, cx = P.reduce((s, q) => s + q[0], 0) / 4, cz = P.reduce((s, q) => s + q[1], 0) / 4;
  let nx = dz, nz = -dx; const D = 3.4; // across the strip; piers on the street side
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = -Math.atan2(dz, dx); scene.add(g);
  const brickM = toon(0x9b4a34), wood = toon(0x5a4a3e), stone = toon(0x9a8f7c);
  const toW = (u, v) => [cx + dx * u + nx * v, cz + dz * u + nz * v];
  for (const v of [-D / 2, D / 2]) for (let u = -L / 2 + 0.5; u <= L / 2 - 0.4; u += 3.3) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.2, 0.75), brickM); p.position.set(u, 1.6, v); p.castShadow = true; g.add(p);
    const cp = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.85), toon(0xc9c2b4)); cp.position.set(u, 3.26, v); g.add(cp); const [wx, wz] = toW(u, v); addPoly([[wx - 0.38, wz - 0.38], [wx + 0.38, wz - 0.38], [wx + 0.38, wz + 0.38], [wx - 0.38, wz + 0.38]], 3.3, {}); }
  for (const v of [-D / 2, D / 2]) { const beam = new THREE.Mesh(new THREE.BoxGeometry(L, 0.32, 0.22), wood); beam.position.set(0, 3.48, v); g.add(beam); }
  for (let u = -L / 2; u <= L / 2; u += 0.6) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, D + 1.4), wood); r.position.set(u, 3.75, 0); g.add(r); }
  for (let u = -L / 2 + 4; u < L / 2 - 4; u += 7) { const vine = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), toon(0xb6c23a)); vine.position.set(u, 3.9, (u % 2 ? 1 : -1) * 0.5); vine.scale.set(1.4, 0.35, 1); g.add(vine); }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(L * 0.8, 0.6, 0.45), stone); wall.position.set(L * 0.05, 0.3, D / 2 + 1.6); g.add(wall);
  { const [ax, az] = toW(-L * 0.35, D / 2 + 1.6), [bx2, bz2] = toW(L * 0.45, D / 2 + 1.6); addSeg(ax, az, bx2, bz2, 0, 0.6, 0.45); }
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(L + 4, D + 6), toon(0xa65640, { polygonOffset: true, polygonOffsetFactor: -2 })); pave.rotation.x = -Math.PI / 2; pave.position.set(0, 0.04, 1.2); g.add(pave);
}

// signals on span wires over the Manning / Ridge crossing
export function buildManningRidge(scene, map) {
  const X = 600, Z = 937, g = new THREE.Group(); scene.add(g);
  const yellow = toon(0xe0b12a), black = toon(0x1a1b1e), red = new THREE.MeshBasicMaterial({ color: 0xff3b2f }), green = new THREE.MeshBasicMaterial({ color: 0x41d36a }), dim = toon(0x3a3a30);
  const head = (x, y, z, yaw, lit) => { const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = yaw; g.add(h); const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 0.3), yellow); h.add(box);
    for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), k === lit ? (k === 0 ? red : green) : dim); l.position.set(0, 0.34 - k * 0.34, 0.16); h.add(l); const v = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.14), yellow); v.position.set(0, 0.45 - k * 0.34, 0.22); h.add(v); }
    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), black); hook.position.y = 0.8; h.add(hook); };
  const pole = (x, z, h = 9.5) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, h, 10), toon(0x8d939a)); p.position.set(x, h / 2, z); p.castShadow = true; g.add(p); addPoly([[x - 0.25, z - 0.25], [x + 0.25, z - 0.25], [x + 0.25, z + 0.25], [x - 0.25, z + 0.25]], h, {}); };
  const wire = (A, B, h) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3(A[0] + (B[0] - A[0]) * t, h - Math.sin(t * Math.PI) * 0.7, A[1] + (B[1] - A[1]) * t)); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 4), black); g.add(m); return t => [A[0] + (B[0] - A[0]) * t, h - Math.sin(t * Math.PI) * 0.7, A[1] + (B[1] - A[1]) * t]; };
  const NE = [X + 13, Z - 12], SW = [X - 13, Z + 11], NW = [X - 12, Z - 12], SE = [X + 14, Z + 12];
  for (const c of [NE, SW, NW, SE]) pole(c[0], c[1]);
  const w1 = wire(NE, SW, 9.2), w2 = wire(NW, SE, 9.0);
  // heads facing each approach: Ridge from the north (+z facing north = yaw PI), Manning from west and east
  for (const t of [0.38, 0.5, 0.62]) { const [x, y, z] = w1(t); head(x, y - 0.9, z, Math.PI, t === 0.5 ? 0 : 2); }
  for (const t of [0.35, 0.65]) { const [x, y, z] = w2(t); head(x, y - 0.9, z, -Math.PI / 2, 2); head(x + 0.4, y - 0.9, z, Math.PI / 2, 0); }
  // zebra crossings: across Ridge (north), across Manning west and east of the junction
  const white = toon(0xf4f4ee, { polygonOffset: true, polygonOffsetFactor: -6 });
  const zebra = (cx, cz, ang, len) => { for (let s = -len / 2; s <= len / 2; s += 1.1) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 3.0), white); m.rotation.x = -Math.PI / 2; m.rotation.z = ang; m.position.set(cx + Math.cos(ang) * s, 0.07, cz - Math.sin(ang) * s); g.add(m); } };
  zebra(X, Z - 9, 0, 11); zebra(X - 12, Z - 1, Math.PI / 2 + 0.3, 12); zebra(X + 12, Z + 4, Math.PI / 2 + 0.45, 12);
  // lane arrows on the Ridge approach
  const arrow = (x, z, kind) => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const a = c.getContext('2d'); a.fillStyle = '#f4f4ee'; a.beginPath();
    if (kind === 's') { a.moveTo(32, 4); a.lineTo(56, 44); a.lineTo(40, 44); a.lineTo(40, 124); a.lineTo(24, 124); a.lineTo(24, 44); a.lineTo(8, 44); }
    else { const k = kind === 'l' ? -1 : 1; a.moveTo(24, 124); a.lineTo(24, 50); a.quadraticCurveTo(24, 30, 32 + k * 8, 30); a.lineTo(32 + k * 8, 14); a.lineTo(32 + k * 30, 40); a.lineTo(32 + k * 8, 66); a.lineTo(32 + k * 8, 50); a.lineTo(40, 50); a.lineTo(40, 124); }
    a.closePath(); a.fill(); const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), new THREE.MeshBasicMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -6 })); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI; m.position.set(x, 0.075, z); g.add(m); };
  arrow(X - 1.6, Z - 15, 'l'); arrow(X + 1.4, Z - 15, 's'); arrow(X + 4.2, Z - 15, 'r');
  // corner lanterns and a street-name sign
  for (const [x, z] of [[X + 16, Z - 8], [X - 15, Z - 9]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 4, 8), black); p.position.set(x, 2, z); g.add(p); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.55, 6), new THREE.MeshBasicMaterial({ color: 0xfff1c9 })); l.position.set(x, 4.2, z); g.add(l); }
  { const x = X + 15, z = Z - 13, p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), toon(0x9aa0a6)); p.position.set(x, 1.6, z); g.add(p);
    for (const [txt, ry, y] of [['Manning', 0.3, 3.0], ['Ridge', 0.3 + Math.PI / 2, 3.3]]) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const a = c.getContext('2d'); a.fillStyle = '#1f7a3c'; a.fillRect(0, 0, 256, 64); a.strokeStyle = '#fff'; a.lineWidth = 4; a.strokeRect(4, 4, 248, 56); a.fillStyle = '#fff'; a.font = '700 38px Arial'; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillText(txt, 128, 34);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.32), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); s.position.set(x, y, z); s.rotation.y = ry; g.add(s); } }
}
