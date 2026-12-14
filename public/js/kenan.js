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
  for (let i = 0; i < M; i++) { if (inGap(i)) continue; const j = (i + 1) % M, a = ring(1, i), b = ring(1, j);
    quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top + 1.2, b[1]], [a[0], top + 1.2, a[1]], brick); quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], top + 1.2, a[1]], [b[0], top + 1.2, b[1]], brick);
    addSeg(...toW(a[0], a[1]), ...toW(b[0], b[1]), 0, top + 1.2, 0.35);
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
  // press boxes on both sidelines: white, glazed, lettered
  const sign = (txt) => { const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, 2048, 128); x.fillStyle = NAVY; x.font = '700 72px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 1024, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  for (const s of [-1, 1]) { const v = s * (B1 + 4.5), len = 110, y0 = top - 1, y1 = top + 11;
    const pb = new THREE.Mesh(new THREE.BoxGeometry(len, y1, 9), toon(0xf1f3f5)); pb.position.set(0, y1 / 2, v); pb.castShadow = true; g.add(pb);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(len - 4, 3.2), new THREE.MeshStandardMaterial({ color: 0x24323d, roughness: 0.15, metalness: 0.4 })); gl.position.set(0, y0 + 5.5, v - s * 4.52); if (s > 0) gl.rotation.y = Math.PI; g.add(gl);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(len - 6, 2.4), new THREE.MeshBasicMaterial({ map: sign(s < 0 ? 'KENAN STADIUM  ·  CHRIS SMITH FIELD' : 'CHRIS SMITH FIELD  ·  KENAN STADIUM') })); sg.position.set(0, y0 + 9.2, v - s * 4.53); if (s > 0) sg.rotation.y = Math.PI; g.add(sg);
    addPoly([toW(-len / 2, v - 4.5), toW(len / 2, v - 4.5), toW(len / 2, v + 4.5), toW(-len / 2, v + 4.5)], y1, {}); }
  // scoreboard over the east end, on two legs, facing the field
  { const u = A1 + 6, sb = new THREE.Mesh(new THREE.BoxGeometry(2.5, 13, 34), toon(0x2a2d31)); sb.position.set(u, top + 12, 0); g.add(sb);
    const c = document.createElement('canvas'); c.width = 512; c.height = 196; const x = c.getContext('2d'); x.fillStyle = '#0d3d2a'; x.fillRect(0, 0, 512, 196); x.fillStyle = '#3ddc84'; x.fillRect(12, 12, 488, 130); x.fillStyle = '#fff'; x.font = '900 40px Nunito, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('TAR HEELS', 256, 90); x.fillStyle = '#7bafd4'; x.fillRect(12, 150, 488, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sc = new THREE.Mesh(new THREE.PlaneGeometry(32, 12), new THREE.MeshBasicMaterial({ map: t })); sc.position.set(u - 1.3, top + 12, 0); sc.rotation.y = -Math.PI / 2; g.add(sc);
    for (const z of [-12, 12]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, top + 6, 1.4), toon(0x55595e)); leg.position.set(u, (top + 6) / 2, z); g.add(leg); addPoly([toW(u - 0.7, z - 0.7), toW(u + 0.7, z - 0.7), toW(u + 0.7, z + 0.7), toW(u - 0.7, z + 0.7)], top + 18.5, {}); } }
  (W.clearZones ||= []).push({ x: cx, z: cz, r: Math.max(A1, B1) + 6 });
  W.kenan = { x: cx, z: cz };
}
