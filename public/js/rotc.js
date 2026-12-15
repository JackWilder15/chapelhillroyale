// The ROTC building (Naval Armory, user's photos): one tall storey of red brick under a dark slate hipped roof with white
// cornice and brick end chimneys; tall white multi-pane windows; a white portico of four columns and a pediment with a round
// plaque, three doors with round windows over them; an old naval deck gun on the lawn and a tall flagpole flying the US flag.
import { THREE, toon, nameText } from './core.js';
import { addPoly, addSeg, addStair, pointInPoly, attachToRoof, W } from './world.js';

export function buildROTC(scene, b, A, B) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
  let nx = dz, nz = -dx; { const mx = (A[0] + B[0]) / 2 + nx * 2, mz = (A[1] + B[1]) / 2 + nz * 2; if (pointInPoly(mx, mz, b.p)) { nx = -nx; nz = -nz; } }
  const toW = (u, o) => [A[0] + dx * u + nx * o, A[1] + dz * u + nz * o];
  const g = new THREE.Group(); g.position.set(A[0], 0, A[1]); g.rotation.y = -Math.atan2(dz, dx); scene.add(g);
  const zs = (() => { const v = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); return Math.sign(v.x * nx + v.z * nz) || 1; })(), O = o => o * zs;
  const bx = (u0, u1, y0, y1, o0, o1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), y1 - y0, Math.abs(o1 - o0)), typeof m === 'number' ? toon(m) : m); me.position.set((u0 + u1) / 2, (y0 + y1) / 2, O((o0 + o1) / 2)); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  const at = (m, u, y, o) => { m.position.set(u, y, O(o)); g.add(m); return m; };
  const poly = (u0, u1, o0, o1) => [toW(u0, o0), toW(u1, o0), toW(u1, o1), toW(u0, o1)];
  const H = b.h, WHITE = 0xf3f1ea, BRICK = 0x9b4a34, glass = new THREE.MeshStandardMaterial({ color: 0x31414d, roughness: 0.15, metalness: 0.35 });
  let od = 0; for (const q of b.p) od = Math.min(od, (q[0] - A[0]) * nx + (q[1] - A[1]) * nz); // depth (negative = inward)
  const C = L / 2;
  // multi-pane sash windows: white frame, glass with a white muntin grid drawn on it
  const paneTex = (() => { const c = document.createElement('canvas'); c.width = 96; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#34444f'; x.fillRect(0, 0, 96, 160); x.fillStyle = 'rgba(150,180,200,.25)'; x.fillRect(0, 0, 96, 70);
    x.fillStyle = '#f3f1ea'; for (let i = 0; i <= 3; i++) x.fillRect(i * 31, 0, 3, 160); for (let j = 0; j <= 5; j++) x.fillRect(0, j * 31, 96, 3); x.fillRect(0, 76, 96, 7);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), paneM = new THREE.MeshStandardMaterial({ map: paneTex, roughness: 0.3 });
  const win = u => { bx(u - 0.95, u + 0.95, 1.1, 4.4, 0.02, 0.18, WHITE); const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.0), paneM); p.rotation.y = zs < 0 ? Math.PI : 0; at(p, u, 2.75, 0.19); bx(u - 1.05, u + 1.05, 0.95, 1.1, 0, 0.3, WHITE); };
  for (const u of [3.5, 6.8, 10.1, 13.4]) { win(u); win(L - u); }
  // white cornice band along the eaves and corner trim
  bx(-0.3, L + 0.3, H - 0.55, H, 0, 0.35, WHITE); for (const u of [0, L]) bx(u - 0.2, u + 0.2, 0, H, 0, 0.25, WHITE);
  // dark slate hipped roof over the whole block, with brick chimneys at both ends
  { const y = H, rh = 4.2, o0 = od - 0.4, o1 = 0.5, u0 = -0.5, u1 = L + 0.5, ho = (o1 - o0) / 2, co = (o0 + o1) / 2, r = ho;
    const V = [[u0, y, o0], [u1, y, o0], [u1, y, o1], [u0, y, o1], [u0 + r, y + rh, co], [u1 - r, y + rh, co]].map(([u, yy, o]) => new THREE.Vector3(u, yy, O(o)));
    const T = [[0, 5, 1], [0, 4, 5], [1, 5, 2], [2, 5, 4], [2, 4, 3], [3, 4, 0]], pos = []; for (const t of T) for (const k of t) pos.push(V[k].x, V[k].y, V[k].z);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const roof = new THREE.Mesh(geo, toon(0x3b3f45, { side: THREE.DoubleSide })); roof.castShadow = true; g.add(roof);
    const ch = [bx(2.2, 3.6, y, y + rh + 1.6, co - 0.9, co + 0.9, BRICK), bx(L - 3.6, L - 2.2, y, y + rh + 1.6, co - 0.9, co + 0.9, BRICK)];
    // the two long slopes are walkable
    const sts = []; for (const [oa, sd] of [[o1, -1], [o0, 1]]) { const [ox, oz] = toW(u0 + r, oa), [ax, az] = toW(u0 + r, oa + sd), [bx2, bz2] = toW(u1 - r, oa);
      sts.push(addStair({ ox, oz, ux: ax - ox, uz: az - oz, vx: (bx2 - ox) / (u1 - u0 - 2 * r), vz: (bz2 - oz) / (u1 - u0 - 2 * r), len: ho, wid: u1 - u0 - 2 * r, y0: y, y1: y + rh })); }
    attachToRoof(b, [roof, ...ch], sts); }
  // the portico: platform and steps, four columns, entablature, pediment with a round plaque
  const PW = 11.4, PD = 3.6, PH = 6.4;
  bx(C - PW / 2 - 0.3, C + PW / 2 + 0.3, 0, 0.5, 0, PD + 0.4, 0xb8a58e); addPoly(poly(C - PW / 2 - 0.3, C + PW / 2 + 0.3, 0, PD + 0.4), 0.5, {});
  bx(C - 2.5, C + 2.5, 0, 0.25, PD + 0.4, PD + 1.2, 0xb8a58e);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) { const u = C + k * 3.3, col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, PH - 0.5, 16), toon(WHITE)); col.castShadow = true; at(col, u, 0.5 + (PH - 0.5) / 2, PD - 0.3);
    bx(u - 0.4, u + 0.4, 0.5, 0.75, PD - 0.7, PD + 0.1, WHITE); bx(u - 0.42, u + 0.42, PH - 0.25, PH, PD - 0.72, PD + 0.12, WHITE);
    const [wx, wz] = toW(u, PD - 0.3); addPoly([[wx - 0.3, wz - 0.3], [wx + 0.3, wz - 0.3], [wx + 0.3, wz + 0.3], [wx - 0.3, wz + 0.3]], PH, { y0: 0.5 }); }
  bx(C - PW / 2, C + PW / 2, PH, PH + 0.9, 0, PD + 0.3, WHITE); addPoly(poly(C - PW / 2, C + PW / 2, 0, PD + 0.3), PH + 0.9, { y0: PH });
  { const s = new THREE.Shape(); s.moveTo(-PW / 2 - 0.3, 0); s.lineTo(PW / 2 + 0.3, 0); s.lineTo(0, 2.6); s.closePath();
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: PD + 0.6, bevelEnabled: false }), toon(WHITE)); ped.position.set(C, PH + 0.9, O(zs > 0 ? -0.2 : PD + 0.4)); ped.castShadow = true; g.add(ped);
    const plC = document.createElement('canvas'); plC.width = plC.height = 256; const x = plC.getContext('2d'); x.fillStyle = '#ede9df'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.strokeStyle = '#9a8f7a'; x.lineWidth = 8; x.stroke();
    x.save(); x.beginPath(); x.arc(128, 128, 120, 0, 7); x.clip(); nameText(x, 'NROTC', 256, 120, '#4a4b4f', 128); x.restore();
    const pt = new THREE.CanvasTexture(plC); pt.colorSpace = THREE.SRGBColorSpace; const pl = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), new THREE.MeshBasicMaterial({ map: pt })); pl.rotation.y = zs < 0 ? Math.PI : 0; at(pl, C, PH + 2.0, PD + 0.42); }
  // three doors with round windows above them on the wall behind the columns
  for (const k of [-1, 0, 1]) { const u = C + k * 3.3; bx(u - 0.9, u + 0.9, 0.5, 3.4, 0.02, 0.16, WHITE);
    if (k) { const dr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.7), paneM); dr.rotation.y = zs < 0 ? Math.PI : 0; at(dr, u, 1.9, 0.17); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 8, 24), toon(WHITE)); at(ring, u, 4.6, 0.12); const oc = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), glass); oc.rotation.y = zs < 0 ? Math.PI : 0; at(oc, u, 4.6, 0.1); }
  // the old naval deck gun on the lawn
  { const gm = toon(0x9fb1bf), gx = C + 10.5, go = 6.5;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.35, 20), toon(0x8a8276)); at(ped, gx, 0.17, go);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.8, 1.6, 16), gm); at(base, gx, 1.15, go);
    const mount = new THREE.Group(); mount.position.set(gx, 2.1, O(go)); mount.rotation.y = zs > 0 ? 0.6 : Math.PI + 0.6; g.add(mount);
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 1.4), gm); mount.add(cradle);
    for (const sd of [-1, 1]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16), gm); wh.rotation.z = Math.PI / 2; wh.position.set(sd * 0.5, -0.2, 0.3); mount.add(wh); }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 12), gm); barrel.rotation.x = Math.PI / 2 - 0.45; barrel.position.set(0, 1.15, -2.2); mount.add(barrel);
    const [wx, wz] = toW(gx, go); addPoly([[wx - 0.7, wz - 0.7], [wx + 0.7, wz - 0.7], [wx + 0.7, wz + 0.7], [wx - 0.7, wz + 0.7]], 2.4, {}); }
  // flagpole flying the US flag, waving
  { const fu = L + 3, fo = 9, FH = 15;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, FH, 10), toon(0xe9e9e6)); at(pole, fu, FH / 2, fo); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), toon(0xd8b64a)); at(ball, fu, FH + 0.1, fo);
    const c = document.createElement('canvas'); c.width = 380; c.height = 200; const x = c.getContext('2d');
    for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#b22234'; x.fillRect(0, i * 200 / 13, 380, 200 / 13 + 1); }
    x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, 152, 108); x.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { x.beginPath(); x.arc(13 + k * 25 + (r % 2 ? 12 : 0), 7 + r * 11.5, 3.2, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(3.4, 1.8, 16, 4); geo.translate(1.7, 0, 0); const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.8 }));
    flag.position.set(fu, FH - 1.0, O(fo)); g.add(flag); const base = geo.attributes.position.array.slice();
    (W.flags ||= []).push(tm => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const xx = base[i * 3]; p.setZ(i, Math.sin(xx * 1.6 - tm * 5) * 0.18 * (xx / 3.4)); } p.needsUpdate = true; geo.computeVertexNormals(); });
    const [wx, wz] = toW(fu, fo); addPoly([[wx - 0.15, wz - 0.15], [wx + 0.15, wz - 0.15], [wx + 0.15, wz + 0.15], [wx - 0.15, wz + 0.15]], FH, {}); }
}
