// Dorrance Field (user's photos): a natural-grass soccer/lacrosse pitch with mowing stripes, rows of Carolina-blue seats on
// both sidelines, a brick end wall lettered TAR HEELS in front of the team building, a black fence, goals and light towers.
// Hooker Fields (user's aerial): one big synthetic-turf rectangle cut into three practice fields with white soccer lines and
// coloured lacrosse/field-hockey lines, light towers along the edges and a fence round it.
import { THREE, toon } from './core.js';
import { addPoly, addSeg, addStair, W } from './world.js';

const BLUE = '#7bafd4', NAVY = '#13294b';

// frame on a 4-corner polygon: u along the longest edge, v across, centred
function frame4(P) {
  let L = 0, ux = 1, uz = 0;
  for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l > L) { L = l; ux = (B[0] - A[0]) / l; uz = (B[1] - A[1]) / l; } }
  const cx = P.reduce((s, q) => s + q[0], 0) / 4, cz = P.reduce((s, q) => s + q[1], 0) / 4, vx = -uz, vz = ux;
  let hu = 0, hv = 0; for (const q of P) { hu = Math.max(hu, Math.abs((q[0] - cx) * ux + (q[1] - cz) * uz)); hv = Math.max(hv, Math.abs((q[0] - cx) * vx + (q[1] - cz) * vz)); }
  return { cx, cz, ux, uz, vx, vz, hu, hv, toW: (u, v) => [cx + u * ux + v * vx, cz + u * uz + v * vz] };
}
function group(scene, f) { const g = new THREE.Group(); g.position.set(f.cx, 0, f.cz); g.rotation.y = -Math.atan2(f.uz, f.ux); scene.add(g); return g; } // local x = u, local z = v
function boxer(g) { return (u0, u1, y0, y1, v0, v1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0)), typeof m === 'number' ? toon(m) : m); me.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); me.castShadow = me.receiveShadow = true; g.add(me); return me; }; }
const rect = (f, u0, u1, v0, v1) => [f.toW(u0, v0), f.toW(u1, v0), f.toW(u1, v1), f.toW(u0, v1)];

// soccer markings for a field of length FL, width FW drawn into ctx at scale s px/m, origin (ox, oy) top-left
function soccerLines(x, s, ox, oy, FL, FW, col = '#ffffff', lw = 3) {
  const X = m => ox + m * s, Y = m => oy + m * s; x.strokeStyle = col; x.lineWidth = lw;
  x.strokeRect(X(0), Y(0), FL * s, FW * s); x.beginPath(); x.moveTo(X(FL / 2), Y(0)); x.lineTo(X(FL / 2), Y(FW)); x.stroke();
  x.beginPath(); x.arc(X(FL / 2), Y(FW / 2), 9.15 * s, 0, 7); x.stroke();
  for (const e of [0, 1]) { const sx = e ? -1 : 1, bx = e ? FL : 0;
    x.strokeRect(Math.min(X(bx), X(bx + sx * 16.5)), Y(FW / 2 - 20.15), 16.5 * s, 40.3 * s);
    x.strokeRect(Math.min(X(bx), X(bx + sx * 5.5)), Y(FW / 2 - 9.15), 5.5 * s, 18.3 * s);
    x.beginPath(); x.arc(X(bx + sx * 11), Y(FW / 2), 9.15 * s, e ? Math.PI - 0.93 : -0.93, e ? Math.PI + 0.93 : 0.93); x.stroke(); }
}
function grassTex(Wm, Hm, s, turf, draw) {
  const c = document.createElement('canvas'); c.width = Math.round(Wm * s); c.height = Math.round(Hm * s); const x = c.getContext('2d');
  x.fillStyle = turf ? '#3f7d3a' : '#4f9a3c'; x.fillRect(0, 0, c.width, c.height);
  const n = Math.round(Wm / 6); for (let i = 0; i < n; i++) if (i % 2) { x.fillStyle = turf ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.07)'; x.fillRect(i * c.width / n, 0, c.width / n, c.height); }
  draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function goal(g, B, u, v, dir) { const m = toon(0xf4f4f4); B(u - 0.06, u + 0.06, 0, 2.44, v - 3.66, v - 3.54, m); B(u - 0.06, u + 0.06, 0, 2.44, v + 3.54, v + 3.66, m); B(u - 0.06, u + 0.06, 2.38, 2.5, v - 3.66, v + 3.66, m);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 2.6), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide })); net.rotation.y = Math.PI / 2; net.position.set(u + dir * 1.5, 1.25, v); g.add(net); }
function lightTower(g, u, v, h = 24) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, h, 8), toon(0xa9adb1)); pole.position.set(u, h / 2, v); pole.castShadow = true; g.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.4), toon(0x55595e)); head.position.set(u, h + 0.6, v); g.add(head);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.1), new THREE.MeshBasicMaterial({ color: 0xfffbe8 })); l.position.set(u - 0.85 + i * 0.85, h + 0.25 + j * 0.7, v); g.add(l); }
  return pole; }
function fenceLine(g, B, f, a, b, h, col = 0x1b1d20) { // a, b = [u, v]; posts + mesh panel
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) return;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(L, h), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.45, side: THREE.DoubleSide })); p.position.set((a[0] + b[0]) / 2, h / 2, (a[1] + b[1]) / 2); p.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); g.add(p);
  for (let t = 0; t <= L + 0.01; t += 3) { const u = a[0] + (b[0] - a[0]) * t / L, v = a[1] + (b[1] - a[1]) * t / L; B(u - 0.04, u + 0.04, 0, h, v - 0.04, v + 0.04, col); }
  addSeg(...f.toW(a[0], a[1]), ...f.toW(b[0], b[1]), 0, h, 0.12);
}

export function buildDorrance(scene, pitch) {
  const f = frame4(pitch), g = group(scene, f), B = boxer(g), FL = Math.min(105, 2 * f.hu - 4), FW = Math.min(68, 2 * f.hv - 4), MU = 4, MV = 3;
  const s = 10, tex = grassTex(FL + 2 * MU, FW + 2 * MV, s, false, x => {
    soccerLines(x, s, MU * s, MV * s, FL, FW);
    // lacrosse marks in Carolina blue (restraining lines, goal creases)
    x.strokeStyle = BLUE; x.lineWidth = 3; for (const m of [MU + FL / 2 - 27.4, MU + FL / 2 + 27.4]) { x.beginPath(); x.moveTo(m * s, MV * s); x.lineTo(m * s, (MV + FW) * s); x.stroke(); }
    for (const m of [MU + FL / 2 - 36.6, MU + FL / 2 + 36.6]) { x.beginPath(); x.arc(m * s, (MV + FW / 2) * s, 2.75 * s, 0, 7); x.stroke(); } });
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(FL + 2 * MU, FW + 2 * MV), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })); turf.rotation.x = -Math.PI / 2; turf.position.y = 0.05; turf.receiveShadow = true; g.add(turf);
  for (const e of [-1, 1]) goal(g, B, e * FL / 2, 0, e);
  const HU = FL / 2 + MU, HV = FW / 2 + MV, seatA = toon(0x8db9e0), seatB = toon(0x7aa9d6), conc = toon(0xc9c6be), rail = toon(0xb8bcc0), brick = toon(0x9a4f37);
  // black fence round the pitch, open at the corners for players
  for (const sv of [-1, 1]) fenceLine(g, B, f, [-HU + 6, sv * HV], [HU - 6, sv * HV], 1.2);
  // seating on both long sides: rows of Carolina-blue seats stepping up and away, concrete risers, rails, aisles
  for (const [sv, rows, u0, u1] of [[-1, 14, -HU + 4, HU - 4], [1, 9, -HU + 8, HU - 8]]) {
    const V = d => sv * d, R = 0.42, D = 0.85, D0 = HV + 1.5;
    B(u0, u1, 0, 1.0, V(HV + 0.3), V(D0), toon(0xcfccc4)); addPoly(rect(f, u0, u1, Math.min(V(HV + 0.3), V(D0)), Math.max(V(HV + 0.3), V(D0))), 1.0, {}); // walkway in front
    for (let k = 0; k < rows; k++) { const y = 1.0 + (k + 1) * R, d0 = D0 + k * D, d1 = d0 + D;
      B(u0, u1, 0, y - 0.25, V(d0), V(d1), conc);
      for (let a = u0; a < u1 - 1.5; a += 14) { const e = Math.min(u1, a + 14); B(a + 1.5, e, y - 0.25, y + 0.05, V(d0 + 0.1), V(d0 + 0.55), k % 2 ? seatA : seatB); B(a + 1.5, e, y + 0.05, y + 0.5, V(d0 + 0.5), V(d0 + 0.62), k % 2 ? seatA : seatB); }
      for (let a = u0; a < u1; a += 14) B(a, a + 1.4, y - 0.26, y - 0.24, V(d0), V(d1), toon(0xe2dfd8)); } // aisles
    const top = 1.0 + rows * R, Db = D0 + rows * D;
    { const [ox, oz] = f.toW(u0, V(D0)), [ax, az] = f.toW(u0, V(D0 + 1)), [bx, bz] = f.toW(u1, V(D0)); addStair({ ox, oz, ux: ax - ox, uz: az - oz, vx: (bx - ox) / (u1 - u0), vz: (bz - oz) / (u1 - u0), len: Db - D0, wid: u1 - u0, y0: 1.0, y1: top }); }
    B(u0, u1, top, top + 1.1, V(Db), V(Db + 0.1), rail); addSeg(...f.toW(u0, V(Db)), ...f.toW(u1, V(Db)), 0, top + 1.1, 0.3); // back rail
    B(u0, u1, 0, top, V(Db), V(Db + 0.4), conc); for (const u of [u0, u1]) { B(u - 0.2, u + 0.2, 0, top + 1, V(D0), V(Db), conc); addSeg(...f.toW(u, V(D0)), ...f.toW(u, V(Db)), 0, top + 1, 0.4); }
    for (let a = u0 + 7; a < u1; a += 14) for (let k = 0; k < rows; k += 3) B(a - 0.03, a + 0.03, 1.0 + (k + 1) * R, 1.0 + (k + 1) * R + 0.95, V(D0 + k * D), V(D0 + k * D + 0.06), rail); // aisle handrails
    if (sv < 0) { // press box along the top of the main stand
      B(-14, 14, top, top + 3.2, V(Db - 0.2), V(Db + 4), toon(0xe9e9e6)); B(-14.3, 14.3, top + 3.2, top + 3.5, V(Db - 0.5), V(Db + 4.3), toon(0x8f959b));
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(27, 1.6), new THREE.MeshStandardMaterial({ color: 0x24323d, roughness: 0.15, metalness: 0.4 })); gl.position.set(0, top + 1.9, V(Db - 0.22)); g.add(gl);
      addPoly(rect(f, -14, 14, Math.min(V(Db - 0.2), V(Db + 4)), Math.max(V(Db - 0.2), V(Db + 4))), top + 3.5, { y0: top }); }
  }
  // brick end wall in front of the team building, lettered TAR HEELS on a raised brick panel
  { const u = HU + 1.5, h = 3.2; B(u, u + 0.6, 0, h, -HV - 2, HV + 2, brick); addSeg(...f.toW(u + 0.3, -HV - 2), ...f.toW(u + 0.3, HV + 2), 0, h, 0.6);
    B(u, u + 0.65, h, h + 0.15, -HV - 2.1, HV + 2.1, toon(0xd8d2c4));
    for (let v = -HV; v < HV; v += 6) B(u - 0.02, u, 0.4, h - 0.5, v + 0.5, v + 5.5, toon(0x8a4430)); // recessed panels
    B(u + 0.1, u + 0.8, h, h + 4, -10, 10, brick); addPoly(rect(f, u + 0.1, u + 0.8, -10, 10), h + 4, {});
    const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#9a4f37'; x.fillRect(0, 0, 1024, 200);
    x.font = '900 150px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 12; x.strokeStyle = NAVY; x.strokeText('TAR HEELS', 512, 108); x.fillStyle = '#ffffff'; x.fillText('TAR HEELS', 512, 108);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.Mesh(new THREE.PlaneGeometry(19, 3.6), new THREE.MeshBasicMaterial({ map: t })); sg.position.set(u + 0.08, h + 2, 0); sg.rotation.y = -Math.PI / 2; g.add(sg);
    // a tunnel opening in the end wall
    B(u - 0.03, u, 0, 2.6, HV - 9, HV - 5, toon(0x1d2024)); }
  for (const [u, v] of [[-HU - 3, -HV - 3], [HU - 10, -HV - 12], [-HU - 3, HV + 3], [HU - 10, HV + 9]]) { lightTower(g, u, v, 26); const [wx, wz] = f.toW(u, v); addPoly([[wx - 0.4, wz - 0.4], [wx + 0.4, wz - 0.4], [wx + 0.4, wz + 0.4], [wx - 0.4, wz + 0.4]], 26, {}); }
  (W.clearZones ||= []).push({ x: f.cx, z: f.cz, r: Math.max(HU, HV) + 6 });
  W.dorrance = { x: f.cx, z: f.cz, ux: f.ux, uz: f.uz, vx: f.vx, vz: f.vz, hu: HU, hv: HV };
}

export function buildHooker(scene, pitches) {
  // one frame from the first field; the turf covers all of them plus a margin
  const f0 = frame4(pitches[0]); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const P of pitches) for (const q of P) { const u = (q[0] - f0.cx) * f0.ux + (q[1] - f0.cz) * f0.uz, v = (q[0] - f0.cx) * f0.vx + (q[1] - f0.cz) * f0.vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, f = { ...f0, cx: f0.cx + cu * f0.ux + cv * f0.vx, cz: f0.cz + cu * f0.uz + cv * f0.vz };
  f.toW = (u, v) => [f.cx + u * f.ux + v * f.vx, f.cz + u * f.uz + v * f.vz];
  const HU = (u1 - u0) / 2 + 2, HV = (v1 - v0) / 2 + 2, g = group(scene, f), B = boxer(g);
  const s = 8, n = pitches.length, lane = (2 * HV) / n;
  const tex = grassTex(2 * HU, 2 * HV, s, true, x => {
    for (let i = 0; i < n; i++) { const FL = 2 * HU - 8, FW = Math.min(lane - 4, 60); const oy = (i * lane + (lane - FW) / 2) * s;
      soccerLines(x, s, 4 * s, oy, FL, FW, '#ffffff', 2.5);
      x.strokeStyle = i % 2 ? '#f2d03b' : '#2f6fd0'; x.lineWidth = 2; x.strokeRect((4 + 6) * s, oy + 3 * s, (FL - 12) * s, (FW - 6) * s); // second sport's lines
      x.strokeStyle = '#d23a3a'; x.beginPath(); x.moveTo((4 + FL / 2 - 18) * s, oy); x.lineTo((4 + FL / 2 - 18) * s, oy + FW * s); x.stroke(); }
    x.strokeStyle = '#c9c9c9'; x.lineWidth = 3; x.strokeRect(3, 3, 2 * HU * s - 6, 2 * HV * s - 6); });
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(2 * HU, 2 * HV), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); turf.rotation.x = -Math.PI / 2; turf.position.y = 0.05; turf.receiveShadow = true; g.add(turf);
  for (let i = 0; i < n; i++) { const v = -HV + lane * (i + 0.5); for (const e of [-1, 1]) goal(g, B, e * (HU - 4), v, e); }
  // concrete walk round it, light towers on both long sides, a black fence with gaps for gates
  for (const sv of [-1, 1]) { B(-HU - 2, HU + 2, 0.02, 0.07, sv * HV, sv * (HV + 2.5), toon(0xc9c6be)); B(sv * HU, sv * (HU + 2.5), 0.02, 0.07, -HV, HV, toon(0xc9c6be)); }
  for (const sv of [-1, 1]) for (const [a, b] of [[-HU, -8], [8, HU]]) fenceLine(g, B, f, [a, sv * (HV + 2.6)], [b, sv * (HV + 2.6)], 2.4);
  for (const su of [-1, 1]) for (const [a, b] of [[-HV - 2.6, -6], [6, HV + 2.6]]) fenceLine(g, B, f, [su * (HU + 2.6), a], [su * (HU + 2.6), b], 2.4);
  for (const sv of [-1, 1]) for (const u of [-HU + 4, 0, HU - 4]) { lightTower(g, u, sv * (HV + 4), 22); const [wx, wz] = f.toW(u, sv * (HV + 4)); addPoly([[wx - 0.4, wz - 0.4], [wx + 0.4, wz - 0.4], [wx + 0.4, wz + 0.4], [wx - 0.4, wz + 0.4]], 22, {}); }
  for (let k = 0; k < 4; k++) B(-HU + 10 + k * 3, -HU + 12 + k * 3, 0, 0.45, -HV - 1.6, -HV - 1.1, toon(0x2f3338)); // team benches
  (W.clearZones ||= []).push({ x: f.cx, z: f.cz, r: Math.max(HU, HV) + 6 });
  W.hooker = { x: f.cx, z: f.cz };
}
