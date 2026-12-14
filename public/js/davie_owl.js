// Davie Hall and the Henry Owl Building, from the user's photos.
// Davie: 1960s modernist — tall precast concrete fins all round the two upper floors, tan brick spandrels under the
// windows, a deep concrete floor band and roof fascia, and a dark brick ground floor.
// Henry Owl: buff brick Victorian — a steep slate roof with gables at both ends, a bracketed cornice, a carved stone
// frieze band, and a deep stone-arched entrance with its name over it on the street front.
import { THREE, toon } from './core.js';
import { pointInPoly, attachToRoof } from './world.js';

const CONC = 0xd9d2c3, CONC_D = 0xc4bcab, TANB = 0xb59a74, DARKB = 0x6e5a48;

function edgesOf(b) { const out = []; for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 1) continue;
  const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L; let nx = dz, nz = -dx; if (pointInPoly((A[0] + B[0]) / 2 + nx * 0.5, (A[1] + B[1]) / 2 + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
  out.push({ A, B, L, dx, dz, nx, nz, ang: -Math.atan2(dz, dx) }); } return out; }

export function buildDavie(scene, b) {
  // a full skin over the generic walls: concrete frame and fins, tan brick spandrels, real glass on both upper floors,
  // and a ground floor of glass bays between dark brick piers, open at every doorway
  const H = b.h, g = new THREE.Group(), doors = b.e || []; scene.add(g);
  const glass = new THREE.MeshStandardMaterial({ color: 0x5f7f93, roughness: 0.12, metalness: 0.45 });
  const ob = (w, h, d, x, y, z, ang, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'number' ? toon(m) : m); me.position.set(x, y, z); me.rotation.y = ang; me.castShadow = me.receiveShadow = true; g.add(me); };
  const Y0 = 4.25, Y1 = H - 1.3, FH = (Y1 - Y0) / 2;
  for (const e of edgesOf(b)) {
    const at = (s, o) => [e.A[0] + e.dx * s + e.nx * o, e.A[1] + e.dz * s + e.nz * o];
    const doorS = doors.map(([x, z]) => { const t = (x - e.A[0]) * e.dx + (z - e.A[1]) * e.dz, o = (x - e.A[0]) * e.nx + (z - e.A[1]) * e.nz; return Math.abs(o) < 1.2 && t > 0.5 && t < e.L - 0.5 ? t : null; }).filter(t => t !== null);
    { const [x, z] = at(e.L / 2, 0.35); ob(e.L + 0.7, 1.3, 0.7, x, H - 0.65, z, e.ang, CONC); ob(e.L + 0.7, 0.55, 0.7, x, Y0 - 0.25, z, e.ang, CONC); }
    { const [x, z] = at(e.L / 2, 0.05); ob(e.L, Y1 - Y0 + 0.1, 0.06, x, (Y0 + Y1) / 2, z, e.ang, CONC); } // backing over the upper floors
    const n = Math.max(1, Math.round(e.L / 1.5)), bw = e.L / n;
    for (let k = 0; k < n; k++) { const s = (k + 0.5) * bw;
      for (let f = 0; f < 2; f++) { const y = Y0 + f * FH, [x, z] = at(s, 0.1); ob(bw - 0.3, 0.95, 0.05, x, y + 0.5, z, e.ang, TANB);
        const [gx, gz] = at(s, 0.11); ob(bw - 0.3, FH - 1.15, 0.03, gx, y + 1.0 + (FH - 1.15) / 2, gz, e.ang, glass); }
      const [fx, fz] = at(k * bw, 0.3); ob(0.3, Y1 - Y0, 0.6, fx, (Y0 + Y1) / 2, fz, e.ang, CONC_D); }
    // ground floor: dark brick piers every other bay, glass between, nothing at the doorways
    for (let k = 0; k < n; k++) { const s0 = k * bw, s1 = s0 + bw, sm = (s0 + s1) / 2; if (doorS.some(d => Math.abs(d - sm) < 1.6)) continue;
      const [x, z] = at(sm, 0.05);
      if (k % 3 === 0) ob(bw, Y0 - 0.5, 0.08, x, (Y0 - 0.5) / 2, z, e.ang, DARKB);
      else { ob(bw, 0.8, 0.08, x, 0.4, z, e.ang, DARKB); const [gx, gz] = at(sm, 0.08); ob(bw - 0.1, Y0 - 1.4, 0.03, gx, 0.8 + (Y0 - 1.4) / 2, gz, e.ang, glass); ob(bw, 0.12, 0.1, x, Y0 - 0.56, z, e.ang, 0x30363b); } }
    // entrances: dark metal door frames with glass, a concrete step and black rails
    for (const d of doorS) { const [x, z] = at(d, 0.12); ob(2.6, 0.15, 0.12, x, 2.75, z, e.ang, 0x30363b); for (const sd of [-1.3, 1.3]) { const [px, pz] = at(d + sd, 0.12); ob(0.12, 2.8, 0.12, px, 1.4, pz, e.ang, 0x30363b); }
      const [sx, sz] = at(d, 0.9); ob(4.0, 0.15, 1.6, sx, 0.075, sz, e.ang, CONC);
      for (const sd of [-2.1, 2.1]) { const [rx, rz] = at(d + sd, 1.0); ob(0.05, 0.95, 1.6, rx, 0.5, rz, e.ang, 0x1c1d20); } }
  }
}

export function buildHenryOwl(scene, b) {
  let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
  const H = b.h, g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = Math.asin(0.418); scene.add(g); // local x = u, local z = v (south)
  const box = (u0, u1, y0, y1, v0, v1, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0), toon(c)); m.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const U0 = -9.1, U1 = 9.1, V0 = -13.95, V1 = 13.9, W = U1 - U0, R = 6.2, SLATE = 0x4f4a48, STONE = 0xbfb6a6, BUFF = 0xcdbfa6;
  // steep gable roof, ridge running front to back, with buff gable ends
  const R0 = g.children.length;
  const sl = Math.hypot(W / 2 + 0.5, R + 0.4);
  for (const sd of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(V1 - V0 + 1.0, sl), toon(SLATE, { side: THREE.DoubleSide })); m.rotation.order = 'YXZ'; m.rotation.y = Math.PI / 2; m.rotation.x = -sd * (Math.PI / 2 - Math.atan2(R, W / 2)); m.position.set(sd * (W / 2 + 0.5) / 2, H + R / 2 - 0.15, (V0 + V1) / 2); m.castShadow = true; g.add(m); }
  for (const v of [V0, V1]) { const s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(0, R); s.lineTo(-W / 2, 0);
    const t = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: false }), toon(BUFF)); t.position.set(0, H, v - 0.17); t.castShadow = true; g.add(t);
    for (const sd of [-1, 1]) { const r = box(-sl / 2, sl / 2, -0.14, 0.14, -0.3, 0.3, STONE); r.position.set(sd * W / 4, H + R / 2 + 0.1, v + (v < 0 ? -0.15 : 0.15)); r.rotation.z = -sd * Math.atan2(R, W / 2); }
    // arched attic window in each gable
    const a = new THREE.Shape(); a.moveTo(-1.3, 0); a.lineTo(1.3, 0); a.lineTo(1.3, 1.3); a.absarc(0, 1.3, 1.3, 0, Math.PI, false); a.lineTo(-1.3, 0);
    const w = new THREE.Mesh(new THREE.ShapeGeometry(a), toon(0x26313a)); w.position.set(0, H + 1.0, v + (v < 0 ? -0.36 : 0.36)); if (v > 0) w.rotation.y = Math.PI; g.add(w);
    box(-1.5, 1.5, H + 0.75, H + 0.95, v - 0.45, v + 0.45, STONE); }
  attachToRoof(b, g.children.slice(R0));
  // bracketed cornice round the eaves, and a carved stone frieze band at the third floor
  box(U0 - 0.5, U1 + 0.5, H - 0.4, H, V0 - 0.5, V1 + 0.5, 0x8e8a83);
  for (let u = U0; u <= U1; u += 0.9) for (const v of [V0 - 0.3, V1 + 0.3]) box(u - 0.08, u + 0.08, H - 0.75, H - 0.4, v - 0.2, v + 0.2, 0x8e8a83);
  for (let v = V0; v <= V1; v += 0.9) for (const u of [U0 - 0.3, U1 + 0.3]) box(u - 0.2, u + 0.2, H - 0.75, H - 0.4, v - 0.08, v + 0.08, 0x8e8a83);
  const frieze = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#c8bfae'; x.fillRect(0, 0, 256, 32); x.strokeStyle = '#9b927f'; x.lineWidth = 3;
    for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(8 + i * 16, 16, 6, 0, 7); x.stroke(); x.beginPath(); x.moveTo(i * 16, 4); x.lineTo(i * 16 + 16, 28); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(6, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const [v, ry] of [[V0 - 0.12, Math.PI], [V1 + 0.12, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.7), new THREE.MeshBasicMaterial({ map: frieze })); m.position.set(0, 8.4, v); m.rotation.y = ry; g.add(m); }
  // the arched entrance on the street front: stepped stone arches round an open doorway, name panel over it
  { const v = V0;
    for (const [r, d, c] of [[2.4, 0.7, STONE], [2.0, 0.85, 0xb1a897], [1.65, 1.0, STONE]]) { const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, 2.6); s.absarc(0, 2.6, r, 0, Math.PI, false); s.lineTo(-r, 0);
      const h = new THREE.Path(); h.moveTo(-1.3, 0.01); h.lineTo(1.3, 0.01); h.lineTo(1.3, 2.6); h.absarc(0, 2.6, 1.3, 0, Math.PI, false); h.lineTo(-1.3, 0.01); s.holes.push(h);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), toon(c)); m.position.set(0, 0, v + 0.18 - d); m.castShadow = true; g.add(m); }
    const nm = document.createElement('canvas'); nm.width = 512; nm.height = 64; const x = nm.getContext('2d'); x.fillStyle = '#d3cbbb'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#7a7262'; x.font = '600 30px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H E N R Y   O W L   B U I L D I N G', 256, 34);
    const t = new THREE.CanvasTexture(nm); t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.6), new THREE.MeshBasicMaterial({ map: t })); p.position.set(0, 5.6, v - 0.06); p.rotation.y = Math.PI; g.add(p);
    box(-2.6, 2.6, 5.25, 5.95, v - 0.05, v + 0.05, 0xd3cbbb); }
}
