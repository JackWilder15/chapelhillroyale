// Kenan Stadium, from the user's aerial photo and seating chart: a bowl of light-blue seats rising in rows all the way
// round the field, tunnels through both ends onto the field, a brick outer wall, white press boxes on both sidelines
// lettered KENAN STADIUM / CHRIS SMITH FIELD, a scoreboard over one end, and the field itself — striped turf, yard
// lines and numbers, light-blue end zones lettered CAROLINA and TAR HEELS inside an argyle border, yellow goalposts.
import { THREE, toon } from './core.js';
import { W, addSeg, addStair, addPoly } from './world.js';

const YD = 0.9144, FL = 120 * YD, FW = 160 / 3 * YD; // full field incl. end zones, and width
const BLUE = '#7bafd4', NAVY = '#13294b';

function fieldTexture() {
  const c = document.createElement('canvas'); c.width = 2400; c.height = 1200; const x = c.getContext('2d'), k = c.width / 130; // 130 m of turf along, 65 m across
  const S = (m) => m * k, X0 = S((130 - FL) / 2), Y0 = S((65 - FW) / 2);
  x.fillStyle = '#2f7a35'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#368a3c' : '#2f7d36'; x.fillRect(X0 + S((10 + i * 5) * YD), Y0, S(5 * YD), S(FW)); } // mowing stripes
  // end zones
  for (const [e, word] of [[0, 'CAROLINA'], [110, 'TAR HEELS']]) {
    const ex = X0 + S(e * YD); x.fillStyle = BLUE; x.fillRect(ex, Y0, S(10 * YD), S(FW));
    // argyle diamonds round the inside edge of the end zone
    x.fillStyle = '#ffffff'; const dw = S(1.4), dh = S(2.2);
    for (let y = Y0 + dh; y < Y0 + S(FW) - dh / 2; y += dh * 1.05) { const cx = e === 0 ? ex + S(1.2) : ex + S(10 * YD) - S(1.2); x.beginPath(); x.moveTo(cx, y - dh / 2); x.lineTo(cx + dw / 2, y); x.lineTo(cx, y + dh / 2); x.lineTo(cx - dw / 2, y); x.closePath(); x.fill(); }
    x.save(); x.translate(ex + S(5 * YD), Y0 + S(FW / 2)); x.rotate(e === 0 ? -Math.PI / 2 : Math.PI / 2);
    x.font = `900 ${S(5.2)}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = S(0.5); x.strokeStyle = NAVY; x.fillStyle = '#ffffff';
    x.strokeText(word, 0, 0); x.fillText(word, 0, 0); x.restore();
  }
  // lines: sidelines, end lines, every 5 yards; hash marks every yard; numbers every 10
  x.strokeStyle = '#ffffff'; x.lineWidth = S(0.18); x.strokeRect(X0, Y0, S(FL), S(FW));
  for (let yd = 10; yd <= 110; yd += 5) { const lx = X0 + S(yd * YD); x.beginPath(); x.moveTo(lx, Y0); x.lineTo(lx, Y0 + S(FW)); x.stroke(); }
  x.lineWidth = S(0.1);
  for (let yd = 11; yd < 110; yd++) { if (yd % 5 === 0) continue; const lx = X0 + S(yd * YD); for (const y of [Y0 + S(0.3), Y0 + S(FW) - S(0.9), Y0 + S(FW / 2 - 3.1), Y0 + S(FW / 2 + 2.5)]) { x.beginPath(); x.moveTo(lx, y); x.lineTo(lx, y + S(0.6)); x.stroke(); } }
  x.fillStyle = '#ffffff'; x.font = `800 ${S(1.9)}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let yd = 20; yd <= 100; yd += 10) { const n = String(50 - Math.abs(60 - yd)), lx = X0 + S(yd * YD);
    for (const [y, r] of [[Y0 + S(11 * YD), Math.PI], [Y0 + S(FW - 11 * YD), 0]]) { x.save(); x.translate(lx, y); x.rotate(r); x.fillText(n[0] + ' ' + (n[1] || ''), 0, 0); x.restore(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildKenan(scene, field) {
  // frame from the field rectangle in the map: u along the field, v across it
  const P = field.slice(0, 4); let L = 0, ux = 1, uz = 0;
  for (let i = 0; i < 4; i++) { const A = P[i], B = P[(i + 1) % 4], l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l > L) { L = l; ux = (B[0] - A[0]) / l; uz = (B[1] - A[1]) / l; } }
  const cx = P.reduce((s, q) => s + q[0], 0) / 4, cz = P.reduce((s, q) => s + q[1], 0) / 4, vx = -uz, vz = ux;
  const toW = (u, v) => [cx + u * ux + v * vx, cz + u * uz + v * vz];
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = -Math.atan2(uz, ux); scene.add(g); // local x = u, local z = v
  // turf
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(130, 65), new THREE.MeshStandardMaterial({ map: fieldTexture(), roughness: 0.95 })); turf.rotation.x = -Math.PI / 2; turf.position.y = 0.05; turf.receiveShadow = true; g.add(turf);
  // goalposts at the back of each end zone
  const gold = toon(0xf2cf2f);
  for (const s of [-1, 1]) { const u = s * (FL / 2 + 0.3), add = (geo, x, y, z, rz = 0) => { const m = new THREE.Mesh(geo, gold); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = true; g.add(m); };
    add(new THREE.CylinderGeometry(0.14, 0.16, 3.05, 10), u + s * 1.4, 1.52, 0); add(new THREE.CylinderGeometry(0.1, 0.1, 1.6, 8), u + s * 0.7, 3.05, 0, Math.PI / 2);
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.64, 8), gold); cb.rotation.x = Math.PI / 2; cb.position.set(u, 3.05, 0); g.add(cb);
    for (const z of [-2.82, 2.82]) add(new THREE.CylinderGeometry(0.06, 0.06, 6.1, 8), u, 3.05 + 3.05, z); }
  // the bowl: a squared-off oval of seating rows from just off the field to the top, 36 rows of 0.5 m rise
  const A0 = 64, B0 = 36, A1 = 92, B1 = 76, N = 36, RISE = 0.5, M = 128, EXP = 4.2, GAP = 7;
  /* a squared-off oval sampled at even angles from the centre, so every slice of seating is a narrow wedge */
  const ring = (f, i) => { const a = (i / M) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), A = A0 + (A1 - A0) * f, B = B0 + (B1 - B0) * f;
    const r = 1 / Math.pow(Math.abs(ca / A) ** EXP + Math.abs(sa / B) ** EXP, 1 / EXP); return [r * ca, r * sa]; };
  const inGap = i => { const [u, v] = ring(0.5, i + 0.5); return Math.abs(v) < GAP && Math.abs(u) > A0 - 2; }; // tunnels through both ends
  const pos = [], col = [], idx = []; const seatA = new THREE.Color('#8db9e0'), seatB = new THREE.Color('#79a7d3'), aisle = new THREE.Color('#b9bcbf'), riser = new THREE.Color('#9aa2a8');
  const quad = (a, b, c2, d, cl) => { const n = pos.length / 3; for (const p of [a, b, c2, d]) { pos.push(...p); col.push(cl.r, cl.g, cl.b); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (let k = 0; k < N; k++) { const f0 = k / N, f1 = (k + 1) / N, y = (k + 1) * RISE, y0 = k * RISE;
    for (let i = 0; i < M; i++) { if (inGap(i)) continue; const j = (i + 1) % M, a0 = ring(f0, i), b0 = ring(f0, j), a1 = ring(f1, i), b1 = ring(f1, j);
      const cl = i % 8 === 0 ? aisle : (k % 2 ? seatA : seatB);
      quad([a0[0], y, a0[1]], [a1[0], y, a1[1]], [b1[0], y, b1[1]], [b0[0], y, b0[1]], cl);       // tread (seats)
      quad([a0[0], y0, a0[1]], [a0[0], y, a0[1]], [b0[0], y, b0[1]], [b0[0], y0, b0[1]], riser); } } // riser
  // back wall (brick) and the faces of each tunnel cut
  const brick = new THREE.Color('#8e4a36'), top = N * RISE;
  const UL0 = 50; /* the sidelines continue into the upper decks: no back wall there */
  for (let i = 0; i < M; i++) { if (inGap(i)) continue; const j = (i + 1) % M, a = ring(1, i), b = ring(1, j), side = Math.abs((a[0] + b[0]) / 2) < UL0 - 1;
    if (!side) quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top + 1.2, b[1]], [a[0], top + 1.2, a[1]], brick); if (!side) quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], top + 1.2, a[1]], [b[0], top + 1.2, b[1]], brick);
    if (!side) addSeg(...toW(a[0], a[1]), ...toW(b[0], b[1]), 0, top + 1.2, 0.35);
    // collision: walkable slope from the field edge to the top row along this slice
    const i0 = ring(0, i + 0.5), o0 = ring(1, i + 0.5), du = o0[0] - i0[0], dv = o0[1] - i0[1], len = Math.hypot(du, dv), tu = -dv / len, tv = du / len, wid = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.4;
    const [ox, oz] = toW(i0[0] - tu * wid / 2, i0[1] - tv * wid / 2), [ax, az] = toW(i0[0] - tu * wid / 2 + du / len, i0[1] - tv * wid / 2 + dv / len), [bx, bz] = toW(i0[0] + tu * wid / 2, i0[1] + tv * wid / 2);
    addStair({ ox, oz, ux: ax - ox, uz: az - oz, vx: (bx - ox) / wid, vz: (bz - oz) / wid, len, wid, y0: RISE, y1: top }); }
  for (let i = 0; i < M; i++) if (inGap(i) !== inGap((i + 1) % M)) { const e = inGap(i) ? i : i + 1; // tunnel side walls
    for (let k = 0; k < N; k++) { const a = ring(k / N, e), b = ring((k + 1) / N, e); quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], (k + 1) * RISE, b[1]], [a[0], (k + 1) * RISE, a[1]], riser); quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], (k + 1) * RISE, a[1]], [b[0], (k + 1) * RISE, b[1]], riser); }
    const a = ring(0, e), b = ring(1, e); addSeg(...toW(a[0], a[1]), ...toW(b[0], b[1]), 0, top, 0.3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const bowl = new THREE.Mesh(geo, toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide })); bowl.castShadow = bowl.receiveShadow = true; g.add(bowl);
  // a low wall round the field in front of the first row
  for (let i = 0; i < M; i++) { if (inGap(i)) continue; const a = ring(0, i), b = ring(0, (i + 1) % M), m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.05, 0.9, 0.25), toon(0xe9ecef)); m.position.set((a[0] + b[0]) / 2, 0.45, (a[1] + b[1]) / 2); m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); g.add(m); }
  // ---- upper decks along both sidelines (as in the concept render): a flat concourse off the top of the bowl, then
  // steeper rows of seats, a white fascia on their front, brick below, and a glazed press level crowning each deck ----
  const UL = 50, UD0 = B1 + 2.5, URows = 21, URise = 0.55, UDep = 0.85, UY = top + 0.3, white = toon(0xf2f4f6), brickM = toon(0x8e4a36), seatM = [toon(0x8db9e0), toon(0x79a7d3)];
  const sign = (txt) => { const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, 2048, 128); x.fillStyle = NAVY; x.font = '700 72px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 1024, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const B = (u0, u1, y0, y1, v0, v1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, y1 - y0, Math.abs(v1 - v0)), m); me.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  const rect = (u0, u1, v0, v1) => [toW(u0, v0), toW(u1, v0), toW(u1, v1), toW(u0, v1)];
  for (const s of [-1, 1]) {
    const V = d => s * d; // distance out from the field centre line on this side
    B(-UL, UL, 0, UY, V(B1 - 1), V(UD0), toon(0xb8b2a6)); addPoly(rect(-UL, UL, Math.min(V(B1 - 1), V(UD0)), Math.max(V(B1 - 1), V(UD0))), UY, {}); // concourse
    for (let k = 0; k < URows; k++) { const y = UY + (k + 1) * URise, d0 = UD0 + k * UDep, d1 = d0 + UDep;
      B(-UL, UL, 0, y, V(d0), V(d1), k === 0 ? white : seatM[k % 2]);
      for (let a = -UL + 6; a < UL; a += 12) B(a - 0.6, a + 0.6, y, y + 0.02, V(d0), V(d1), toon(0xb9bcbf)); } // aisles
    const UB = UD0 + URows * UDep, UT = UY + URows * URise;
    { const [ox, oz] = toW(-UL, V(UD0)), [ax, az] = toW(-UL, V(UD0 + 1)), [bx, bz] = toW(UL, V(UD0)); addStair({ ox, oz, ux: ax - ox, uz: az - oz, vx: (bx - ox) / (2 * UL), vz: (bz - oz) / (2 * UL), len: UB - UD0, wid: 2 * UL, y0: UY, y1: UT }); }
    B(-UL - 0.6, -UL, 0, UT + 1, V(B1 - 1), V(UB), brickM); B(UL, UL + 0.6, 0, UT + 1, V(B1 - 1), V(UB), brickM); // deck ends
    for (const u of [-UL, UL]) addSeg(...toW(u, V(B1 - 1)), ...toW(u, V(UB)), 0, UT + 1, 0.6);
    // press level along the top: white, glazed, lettered; brick below it to the ground
    const pv0 = UB, pv1 = UB + 8, py0 = UT - 0.5, py1 = UT + 8;
    B(-UL - 4, UL + 4, 0, py0, V(pv0), V(pv1), brickM); B(-UL - 4, UL + 4, py0, py1, V(pv0), V(pv1), white); B(-UL - 5, UL + 5, py1, py1 + 0.5, V(pv0 - 1), V(pv1 + 0.5), toon(0x9aa0a6));
    addPoly(rect(-UL - 4, UL + 4, Math.min(V(pv0), V(pv1)), Math.max(V(pv0), V(pv1))), py1 + 0.5, {});
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(2 * UL + 4, 3.4), new THREE.MeshStandardMaterial({ color: 0x24323d, roughness: 0.15, metalness: 0.4 })); gl.position.set(0, py0 + 2.4, V(pv0 - 0.02)); if (s > 0) gl.rotation.y = Math.PI; g.add(gl);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2 * UL, 2.3), new THREE.MeshBasicMaterial({ map: sign(s < 0 ? 'KENAN STADIUM  ·  CHRIS SMITH FIELD' : 'CHRIS SMITH FIELD  ·  KENAN STADIUM') })); sg.position.set(0, py0 + 5.9, V(pv0 - 0.03)); if (s > 0) sg.rotation.y = Math.PI; g.add(sg);
  }
  // ---- the Blue Zone closing the west end: brick, a grey roof, with the tunnel running through underneath ----
  { const u0 = -(A1 + 18), u1 = -(A1 - 2), h = top + 9;
    for (const [v0, v1] of [[-46, -GAP - 1], [GAP + 1, 46]]) { B(u0, u1, 0, h, v0, v1, brickM); addPoly(rect(u0, u1, v0, v1), h, {}); }
    B(u0, u1, 6, h, -GAP - 1, GAP + 1, brickM); addPoly(rect(u0, u1, -GAP - 1, GAP + 1), h, { y0: 6 });
    B(u0 - 1, u1 + 1, h, h + 0.6, -47, 47, toon(0x8f959b)); B(u1 - 0.02, u1 + 0.02, top - 2, top + 6, -40, 40, new THREE.MeshStandardMaterial({ color: 0x24323d, roughness: 0.15, metalness: 0.4 }));
    for (const v of [-24, 24]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, h + 2, 24), brickM); t.position.set(u0 + 2, (h + 2) / 2, v); g.add(t); } }
  // ---- two video boards in Carolina colours, on brick towers in the east corners, angled toward the field ----
  const boardTex = (() => { const c = document.createElement('canvas'); c.width = 640; c.height = 320; const x = c.getContext('2d');
    x.fillStyle = NAVY; x.fillRect(0, 0, 640, 320); x.fillStyle = BLUE; x.fillRect(18, 18, 604, 230);
    x.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { x.beginPath(); const dx = 40 + i * 70; x.moveTo(dx, 228); x.lineTo(dx + 14, 238); x.lineTo(dx, 248); x.lineTo(dx - 14, 238); x.closePath(); x.fill(); } // argyle row
    x.font = '900 92px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 10; x.strokeStyle = NAVY; x.strokeText('TAR HEELS', 320, 120); x.fillText('TAR HEELS', 320, 120);
    x.fillStyle = '#ffffff'; x.font = '800 34px Nunito, Arial, sans-serif'; x.fillText('CAROLINA', 170, 284); x.fillText('KENAN STADIUM', 470, 284); x.fillStyle = BLUE; x.fillRect(318, 262, 4, 44);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const s of [-1, 1]) { const tu = A1 - 4, tv = s * (B1 - 2), th = top + 5;
    B(tu - 7, tu + 7, 0, th, tv - 7, tv + 7, brickM); B(tu - 7.5, tu + 7.5, th, th + 0.5, tv - 7.5, tv + 7.5, toon(0x8f959b)); addPoly(rect(tu - 7, tu + 7, tv - 7, tv + 7), th + 0.5, {});
    const yaw = Math.atan2(-tu, -tv) /* face the field centre */, bd = new THREE.Group(); bd.position.set(tu, th + 7.5, tv); bd.rotation.y = yaw + Math.PI; g.add(bd);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(24, 13, 1.6), toon(0x13294b)); bd.add(frame);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(22.6, 11.3), new THREE.MeshBasicMaterial({ map: boardTex })); scr.position.z = -0.81; scr.rotation.y = Math.PI; bd.add(scr);
    for (const x of [-7, 7]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), toon(0x55595e)); leg.position.set(x, -7.4, 0); bd.add(leg); } }
  // ---- the Stadium Drive (north) front, Gate 2 (user's photo): grey precast skin with lattice panels, the boxy glazed press
  // block cantilevered over the middle, a lettered band on a stair tower with an arched glass stair window and blue balcony rails,
  // an open concourse behind square columns, and two gate piers with hipped caps in a grey fence across a brick-and-concrete plaza
  { const sN = vz < 0 ? 1 : -1, V = d => sN * d, UB = B1 + 2.5 + 21 * 0.85, UT = top + 0.3 + 21 * 0.55, F = UB + 8, py0 = UT - 0.5, py1 = UT + 8;
    const conc = toon(0xe2ddd2), conc2 = toon(0xcac5ba), dark = toon(0x2e3236), rail = toon(0x6fa8d6), iron = toon(0x9a9c98);
    const tex = (w, h, draw, ru = 1, rv = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ru, rv); return t; };
    const lattice = tex(64, 64, (x, w, h) => { x.fillStyle = '#cfcabf'; x.fillRect(0, 0, w, h); x.fillStyle = '#9d9a93'; for (let i = 0; i < 4; i++) { x.fillRect(i * 16 + 3, 0, 3, h); x.fillRect(0, i * 16 + 3, w, 3); } });
    const winT = tex(256, 128, (x, w, h) => { x.fillStyle = '#e8e6e0'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b3946'; for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) x.fillRect(8 + k * 41, 10 + r * 58, 36, 50); });
    const skinV = sN > 0 ? F + 0.15 : -(F + 0.15);
    B(-UL - 4, UL + 4, 0, py1, V(F), V(F + 0.3), conc); // precast skin over the whole north face
    for (const u of [-UL + 4, -UL + 20, UL - 20, UL - 4]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(5, py1 - 4), new THREE.MeshStandardMaterial({ map: lattice.clone(), roughness: 0.9 })); p.material.map.repeat.set(2, (py1 - 4) / 2.5); p.material.map.needsUpdate = true; p.position.set(u, (py1 - 4) / 2 + 2, V(F + 0.32)); if (sN < 0) p.rotation.y = Math.PI; g.add(p); } // lattice towers
    for (let u = -UL + 8; u <= UL - 8; u += 8) if (Math.abs(u) > 12) { B(u - 0.6, u + 0.6, 0, py0 - 5, V(F + 0.3), V(F + 2.2), conc2); addPoly(rect(u - 0.6, u + 0.6, Math.min(V(F + 0.3), V(F + 2.2)), Math.max(V(F + 0.3), V(F + 2.2))), py0 - 5, {}); }
    B(-UL - 4, UL + 4, py0 - 5.6, py0 - 5, V(F + 0.3), V(F + 2.4), conc); // concourse soffit band
    for (let u = -UL + 2; u < UL - 2; u += 6) if (Math.abs(u) > 12) B(u, u + 4, 1.2, py0 - 6.2, V(F + 0.31), V(F + 0.33), dark); // open concourse bays (shadowed)
    // press block over the middle: cantilevered, two bands of windows, rounded-off edges suggested by a darker reveal
    B(-11, 11, py0 - 2, py1 + 1.5, V(F + 0.3), V(F + 5.5), toon(0xd9d6cf)); addPoly(rect(-11, 11, Math.min(V(F + 0.3), V(F + 5.5)), Math.max(V(F + 0.3), V(F + 5.5))), py1 + 1.5, { y0: py0 - 2 });
    B(-11.2, 11.2, py0 - 2.4, py0 - 2, V(F + 0.3), V(F + 5.7), conc2);
    { const wp = new THREE.Mesh(new THREE.PlaneGeometry(13, 5.5), new THREE.MeshStandardMaterial({ map: winT, roughness: 0.4 })); wp.position.set(0, py1 - 3, V(F + 5.52)); if (sN < 0) wp.rotation.y = Math.PI; g.add(wp); }
    // the stair tower below it, lettered band, arched glass stair window, blue balcony rails
    const tB = py0 - 2.4;
    B(-3.6, 3.6, 0, tB, V(F + 0.3), V(F + 7), conc); addPoly(rect(-3.6, 3.6, Math.min(V(F + 0.3), V(F + 7)), Math.max(V(F + 0.3), V(F + 7))), tB, {});
    { const gw = new THREE.Mesh(new THREE.PlaneGeometry(3, tB - 3.5), new THREE.MeshStandardMaterial({ map: tex(64, 256, (x, w, h) => { x.fillStyle = '#2d4a5e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e8e6e0'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.stroke(); } for (let j = 0; j <= 16; j++) { x.beginPath(); x.moveTo(0, j * 16); x.lineTo(w, j * 16); x.stroke(); } x.fillStyle = '#e8e6e0'; x.fillRect(0, 0, w, 6); }), roughness: 0.2, metalness: 0.3 })); gw.position.set(0, 2.5 + (tB - 3.5) / 2, V(F + 7.02)); if (sN < 0) gw.rotation.y = Math.PI; g.add(gw);
      const arch = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20, 0, Math.PI), gw.material); arch.position.set(0, 2.5 + tB - 3.5, V(F + 7.02)); if (sN < 0) arch.rotation.y = Math.PI; g.add(arch); }
    { const band = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.3), new THREE.MeshBasicMaterial({ map: sign('KENAN · MEMORIAL · STADIUM') })); B(-9, 9, tB - 1.6, tB - 0.1, V(F + 0.3), V(F + 7.1), toon(0xe4e1da)); band.position.set(0, tB - 0.85, V(F + 7.12)); if (sN < 0) band.rotation.y = Math.PI; g.add(band); }
    for (const sd of [-1, 1]) for (const y of [4.2, 8.4]) { B(sd * 3.6, sd * 8.5, y - 0.2, y, V(F + 0.3), V(F + 4), conc); B(sd * 3.6, sd * 8.5, y, y + 1.1, V(F + 3.9), V(F + 4.05), rail); addPoly(rect(Math.min(sd * 3.6, sd * 8.5), Math.max(sd * 3.6, sd * 8.5), Math.min(V(F + 0.3), V(F + 4)), Math.max(V(F + 0.3), V(F + 4))), y, { y0: y - 0.2 }); }
    // plaza: brick fields split by concrete strips; gate piers with hipped standing-seam caps; grey fence with open gates
    const PV0 = F + 7, PV1 = F + 22;
    B(-UL - 4, UL + 4, 0.03, 0.07, V(PV0 - 6.7), V(PV1), toon(0xa65640));
    for (let u = -UL; u <= UL; u += 10) B(u - 0.5, u + 0.5, 0.07, 0.08, V(PV0 - 6.7), V(PV1), toon(0xd8d4ca));
    for (const v of [PV0 + 4, PV1 - 1]) B(-UL - 4, UL + 4, 0.07, 0.08, V(v - 0.5), V(v + 0.5), toon(0xd8d4ca));
    const GV = PV0 + 6, cap = toon(0xb7bcc0);
    for (const u of [-6.5, 6.5, -24, 24, -42, 42]) { const big = Math.abs(u) < 7, w = big ? 1.5 : 0.6, h = big ? 4.2 : 3.2;
      B(u - w, u + w, 0, h, V(GV - w), V(GV + w), toon(0xd6d1c6)); addPoly(rect(u - w, u + w, Math.min(V(GV - w), V(GV + w)), Math.max(V(GV - w), V(GV + w))), h + (big ? 1.2 : 0.2), {});
      if (big) { const c = new THREE.Mesh(new THREE.ConeGeometry(w * 1.6, 1.2, 4), cap); c.rotation.y = Math.PI / 4; c.position.set(u, h + 0.6, V(GV)); g.add(c);
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.6), new THREE.MeshBasicMaterial({ map: tex(128, 192, (x, w2, h2) => { x.fillStyle = '#3d4248'; x.fillRect(0, 0, w2, h2); x.fillStyle = '#8fc1ea'; x.font = '900 34px Nunito, Arial'; x.textAlign = 'center'; x.fillText('GATE 2', 64, 40); x.fillStyle = '#e9e9e9'; x.font = '700 14px Nunito, Arial'; ['NORTH SIDE', '', '100-105  106-112', '200-205  206-212', '', 'WELCOME TO', 'KENAN STADIUM'].forEach((l, i) => x.fillText(l, 64, 66 + i * 18)); }) })); pl.position.set(u, 2.1, V(GV + w + 0.02)); if (sN < 0) pl.rotation.y = Math.PI; g.add(pl); } }
    for (const [a, b2] of [[-42, -24], [-24, -6.5], [6.5, 24], [24, 42]]) { let a0 = a + (Math.abs(a) < 7 ? 1.5 : 0.6), b0 = b2 - (Math.abs(b2) < 7 ? 1.5 : 0.6);
      if (Math.abs(a) < 7) a0 += (b0 - a0) * 0.35; if (Math.abs(b2) < 7) b0 -= (b0 - a0) * 0.35; // the panels nearest the gate stand open
      for (let u = a0; u <= b0 + 0.01; u += 0.35) B(u - 0.03, u + 0.03, 0.1, 2.6, V(GV - 0.03), V(GV + 0.03), iron);
      for (const y of [0.25, 2.5]) B(a0, b0, y, y + 0.08, V(GV - 0.05), V(GV + 0.05), iron);
      addSeg(...toW(a0, V(GV)), ...toW(b0, V(GV)), 0, 2.7, 0.15); }
    W.kenanGate = { view: toW(0, V(PV1 + 14)), face: toW(0, V(F)) };
  }
  (W.clearZones ||= []).push({ x: cx, z: cz, r: Math.max(A1 + 20, B1 + 32) });
  W.kenan = { x: cx, z: cz };
}
