// Cobb: the tennis courts and Cobb Parking Deck.
// Courts: every regulation doubles court in the map (10.97 x 23.77 m) gets a blue playing surface on a green apron,
// full white lines, a net on posts, and a chain-link fence round each group of courts with gates on the long sides.
// Deck: an open concrete parking deck — four levels (ground + three slabs), columns, concrete parapets, a pair of
// scissor ramps along the north side, painted stalls on every level and parked cars (pushed into W.deckCars).
import { THREE, toon } from './core.js';
import { W, addPoly, addSeg, addSlab, addStair } from './world.js';

const BLUE = 0x2e5f9e, GREEN = 0x3b7a57, LINE = 0xf5f5f0, CONC = 0xbab6ad, CONC_D = 0xa29d93;

function fenceTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(40,52,44,0.85)'; x.lineWidth = 2;
  for (let i = -64; i < 128; i += 12) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 64, 64); x.stroke(); x.beginPath(); x.moveTo(i + 64, 0); x.lineTo(i, 64); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

export function buildTennis(scene, map) {
  const courts = [];
  for (const a of map.areas) { if (a.k !== 'pitch' || a.p.length !== 4) continue;
    const s = [0, 1, 2, 3].map(i => Math.hypot(a.p[(i + 1) % 4][0] - a.p[i][0], a.p[(i + 1) % 4][1] - a.p[i][1]));
    const short = Math.min(s[0], s[1]), long = Math.max(s[0], s[1]); if (Math.abs(short - 10.97) > 0.5 || Math.abs(long - 23.77) > 0.6) continue;
    const li = s[0] > s[1] ? 0 : 1, A = a.p[li], B = a.p[li + 1]; const ax = (B[0] - A[0]) / long, az = (B[1] - A[1]) / long; // long axis
    const cx = a.p.reduce((t, q) => t + q[0], 0) / 4, cz = a.p.reduce((t, q) => t + q[1], 0) / 4;
    courts.push({ cx, cz, ax, az, ang: Math.atan2(ax, az) }); }
  if (!courts.length) return;
  const fence = fenceTex(), white = toon(LINE), blue = toon(BLUE), green = toon(GREEN, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  // courts in a group share an apron and a fence: same direction and within one court-spacing of each other
  /* one enclosure per row of courts (open from court to court, no doubled fences): merge until no two groups touch */
  let groups = courts.map(c => [c]), merged = true;
  const near = (a, c) => Math.abs(Math.sin(a.ang - c.ang)) < 0.08 && Math.hypot(a.cx - c.cx, a.cz - c.cz) < 26;
  while (merged) { merged = false; outer: for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) if (groups[i].some(a => groups[j].some(c => near(a, c)))) { groups[i].push(...groups[j]); groups.splice(j, 1); merged = true; break outer; } }
  for (const gr of groups) {
    const c0 = gr[0], vx = c0.ax, vz = c0.az, ux = vz, uz = -vx; // v = along the courts, u = across
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const c of gr) { const u = (c.cx - c0.cx) * ux + (c.cz - c0.cz) * uz, v = (c.cx - c0.cx) * vx + (c.cz - c0.cz) * vz; u0 = Math.min(u0, u - 5.485 - 3.66); u1 = Math.max(u1, u + 5.485 + 3.66); v0 = Math.min(v0, v - 11.885 - 6.4); v1 = Math.max(v1, v + 11.885 + 6.4); }
    const g = new THREE.Group(); g.position.set(c0.cx, 0, c0.cz); g.rotation.y = Math.atan2(ux, uz) - Math.PI / 2; scene.add(g); // local x = u, local z = v
    const toW = (u, v) => [c0.cx + u * ux + v * vx, c0.cz + u * uz + v * vz];
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, v1 - v0), green); apron.rotation.x = -Math.PI / 2; apron.position.set((u0 + u1) / 2, 0.03, (v0 + v1) / 2); apron.receiveShadow = true; g.add(apron);
    for (const c of gr) {
      const cu = (c.cx - c0.cx) * ux + (c.cz - c0.cz) * uz, cv = (c.cx - c0.cx) * vx + (c.cz - c0.cz) * vz;
      const court = new THREE.Mesh(new THREE.PlaneGeometry(10.97, 23.77), blue); court.rotation.x = -Math.PI / 2; court.position.set(cu, 0.045, cv); court.receiveShadow = true; g.add(court);
      const ln = (x0, x1, z0, z1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.05, x1 - x0), Math.max(0.05, z1 - z0)), white); m.rotation.x = -Math.PI / 2; m.position.set(cu + (x0 + x1) / 2, 0.055, cv + (z0 + z1) / 2); g.add(m); };
      for (const s of [-1, 1]) { ln(-5.485, 5.485, s * 11.885 - 0.025, s * 11.885 + 0.025); ln(s * 5.485 - 0.025, s * 5.485 + 0.025, -11.885, 11.885); ln(s * 4.115 - 0.025, s * 4.115 + 0.025, -11.885, 11.885); ln(-4.115, 4.115, s * 6.4 - 0.025, s * 6.4 + 0.025); ln(-0.025, 0.025, s * 11.885 - s * 0.15 - 0.075, s * 11.885 - s * 0.15 + 0.075); }
      ln(-0.025, 0.025, -6.4, 6.4);
      // net on two posts across the middle
      for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.07, 8), toon(0x2d3a33)); p.position.set(cu + s * 6.4, 0.535, cv); g.add(p); }
      const net = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 0.92), new THREE.MeshStandardMaterial({ map: fence, color: 0x222222, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide })); net.material.map.repeat.set(30, 2); net.position.set(cu, 0.52, cv); g.add(net);
      const tape = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.07, 0.03), white); tape.position.set(cu, 1.0, cv); g.add(tape);
      addSeg(...toW(cu - 6.4, cv), ...toW(cu + 6.4, cv), 0, 0.95, 0.06);
    }
    // chain-link fence round the group: posts, top rail, mesh; a gate gap in the middle of each long side
    const FH = 3.2, fm = new THREE.MeshStandardMaterial({ map: fence.clone(), color: 0x2f3b33, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.8 });
    const side = (x0, z0, x1, z1, gate) => { const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, segs = gate ? [[0, L / 2 - 1.1], [L / 2 + 1.1, L]] : [[0, L]];
      for (const [s0, s1] of segs) { const len = s1 - s0, mx = x0 + dx * (s0 + s1) / 2, mz = z0 + dz * (s0 + s1) / 2; const t = fm.map.clone(); t.needsUpdate = true; t.repeat.set(len / 0.5, FH / 0.5);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(len, FH), fm.clone()); m.material.map = t; m.position.set(mx, FH / 2, mz); m.rotation.y = -Math.atan2(dz, dx); g.add(m);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.06), toon(0x2f3b33)); rail.position.set(mx, FH, mz); rail.rotation.y = m.rotation.y; g.add(rail);
        for (let s = s0; s <= s1 + 0.01; s += Math.max(2, len / Math.ceil(len / 3))) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, FH, 8), toon(0x2f3b33)); p.position.set(x0 + dx * s, FH / 2, z0 + dz * s); g.add(p); }
        addSeg(...toW(x0 + dx * s0, z0 + dz * s0), ...toW(x0 + dx * s1, z0 + dz * s1), 0, FH, 0.08); } };
    side(u0, v0, u1, v0, false); side(u0, v1, u1, v1, false); side(u0, v0, u0, v1, true); side(u1, v0, u1, v1, true);
    (W.clearZones ||= []).push({ x: c0.cx + ((u0 + u1) / 2) * ux + ((v0 + v1) / 2) * vx, z: c0.cz + ((u0 + u1) / 2) * uz + ((v0 + v1) / 2) * vz, r: Math.hypot(u1 - u0, v1 - v0) / 2 });
  }
}

export function buildDeck(scene, b) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of b.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 += 2.5; x1 -= 1.5; z0 += 2; z1 -= 1; // the main rectangle, inside the small notches
  const LV = 3.2, NL = 3, T = 0.3, g = new THREE.Group(); scene.add(g);
  const conc = toon(CONC), concD = toon(CONC_D), lineM = toon(LINE);
  { const pav = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 2, z1 - z0 + 2), toon(0x55585c, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); pav.rotation.x = -Math.PI / 2; pav.position.set((x0 + x1) / 2, 0.015, (z0 + z1) / 2); pav.receiveShadow = true; g.add(pav); } // asphalt under the deck
  const box = (a0, a1, y0, y1, b0, b1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(a1 - a0, y1 - y0, b1 - b0), m); me.position.set((a0 + a1) / 2, (y0 + y1) / 2, (b0 + b1) / 2); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  // scissor ramps along the north side: strip A (outer) and strip B (inner), 3.2 m wide each, 26 m long
  const RA0 = z1 - 3.2, RA1 = z1, RB0 = z1 - 6.4, RB1 = z1 - 3.2, rx0 = x0 + 12, rx1 = rx0 + 26;
  const ramps = []; for (let k = 0; k < NL; k++) ramps.push({ k, s0: k % 2 ? RB0 : RA0, s1: k % 2 ? RB1 : RA1, up: k % 2 === 0 });
  // slabs with a hole over the ramp that arrives from below
  for (let k = 1; k <= NL; k++) { const y = k * LV, r = ramps[k - 1], h0 = r.s0, h1 = r.s1;
    for (const [a0, a1, c0, c1] of [[x0, x1, z0, h0], [x0, x1, h1, z1], [x0, rx0, h0, h1], [rx1, x1, h0, h1]]) if (c1 - c0 > 0.05 && a1 - a0 > 0.05) box(a0, a1, y - T, y, c0, c1, conc);
    addSlab([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [[[rx0, h0], [rx1, h0], [rx1, h1], [rx0, h1]]], y);
    // concrete parapet round the level, a band of darker concrete on the outside
    box(x0, x1, y, y + 1.1, z0, z0 + 0.25, concD); box(x0, x1, y, y + 1.1, z1 - 0.25, z1, concD); box(x0, x0 + 0.25, y, y + 1.1, z0, z1, concD); box(x1 - 0.25, x1, y, y + 1.1, z0, z1, concD);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) addSeg(ax, az, bx, bz, y, y + 1.1, 0.25); }
  // ramps: sloped concrete slabs with a walkable surface, a low curb between the two strips
  for (const r of ramps) { const ya = r.k * LV, yb = ya + LV, len = rx1 - rx0, ang = Math.atan2(LV, len);
    const m = box(-Math.hypot(len, LV) / 2, Math.hypot(len, LV) / 2, -T / 2, T / 2, -(r.s1 - r.s0) / 2, (r.s1 - r.s0) / 2, conc); m.position.set((rx0 + rx1) / 2, (ya + yb) / 2 - T / 2, (r.s0 + r.s1) / 2); m.rotation.z = r.up ? ang : -ang;
    addStair(r.up ? { ox: rx0, oz: r.s0, ux: 1, uz: 0, vx: 0, vz: 1, len, wid: r.s1 - r.s0, y0: ya, y1: yb } : { ox: rx1, oz: r.s0, ux: -1, uz: 0, vx: 0, vz: 1, len, wid: r.s1 - r.s0, y0: ya, y1: yb }); }
  // columns on a grid, kept out of the ramp strips and the driving aisles
  const colX = []; for (let x = x0 + 8; x < x1 - 4; x += 9) colX.push(x);
  for (const x of colX) for (const z of [z0 + 5.6, (z0 + RB0) / 2, RB0 - 0.4]) { box(x - 0.3, x + 0.3, 0, NL * LV, z - 0.3, z + 0.3, concD); addPoly([[x - 0.3, z - 0.3], [x + 0.3, z - 0.3], [x + 0.3, z + 0.3], [x - 0.3, z + 0.3]], NL * LV, {}); }
  // stalls: two facing rows along each long side of the middle aisle; white lines; parked cars
  const rows = [[z0 + 0.4, z0 + 5.6, 0], [(z0 + RB0) / 2 - 5.2, (z0 + RB0) / 2, Math.PI], [(z0 + RB0) / 2, (z0 + RB0) / 2 + 5.2, 0], [RB0 - 5.6, RB0 - 0.4, Math.PI]];
  const cars = [];
  for (let k = 0; k <= NL; k++) { const y = k * LV + 0.02;
    for (const [r0, r1, face] of rows) { if (r1 - r0 < 4.5) continue;
      for (let x = x0 + 1; x + 2.7 < x1 - 1; x += 2.7) {
        if (colX.some(c => Math.abs(c - (x + 1.35)) < 1.4)) continue;
        const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.1, r1 - r0 - 0.4), lineM); ln.rotation.x = -Math.PI / 2; ln.position.set(x, y + 0.01, (r0 + r1) / 2); g.add(ln);
        if (Math.random() < (k === NL ? 0.15 : 0.28)) cars.push([x + 1.35, (r0 + r1) / 2, face, k * LV]); } } }
  W.deckCars = cars;
  // tree-free and loot-friendly: keep trees off it
  for (let x = x0; x <= x1; x += 18) (W.clearZones ||= []).push({ x, z: (z0 + z1) / 2, r: (z1 - z0) / 2 + 4 });
  // a big sign at the entrance
  { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#1f3b63'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#fff'; x.font = '900 56px Nunito, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COBB DECK', 256, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshBasicMaterial({ map: t })); s.position.set((x0 + x1) / 2, LV + 0.6, z0 - 0.02); s.rotation.y = Math.PI; g.add(s); }
}
