// Carmichael Arena from Hooker Fields (user's photo): red brick with tan stone bands, two-storey end pavilions with tall
// windows, a centre of glass doors behind a colonnade of square tan piers carrying a flat canopy, a band of clerestory
// windows above it, a low dark-grey hipped roof over the arena, and a low fieldstone wall along the field.
import { THREE, toon } from './core.js';
import { addPoly, addSeg, pointInPoly, attachToRoof } from './world.js';

export function buildCarmichael(scene, b, A, B) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L;
  let nx = dz, nz = -dx; { const mx = (A[0] + B[0]) / 2 + nx * 2, mz = (A[1] + B[1]) / 2 + nz * 2; if (pointInPoly(mx, mz, b.p)) { nx = -nx; nz = -nz; } } // outward
  const toW = (u, o) => [A[0] + dx * u + nx * o, A[1] + dz * u + nz * o];
  const g = new THREE.Group(); g.position.set(A[0], 0, A[1]); g.rotation.y = -Math.atan2(dz, dx); scene.add(g); // local x = u; local z = -outward or +outward:
  const zs = (() => { const v = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); return Math.sign(v.x * nx + v.z * nz) || 1; })(); // local +z along outward?
  const O = o => o * zs;
  const bx = (u0, u1, y0, y1, o0, o1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), y1 - y0, Math.abs(o1 - o0)), typeof m === 'number' ? toon(m) : m); me.position.set((u0 + u1) / 2, (y0 + y1) / 2, O((o0 + o1) / 2)); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  const poly = (u0, u1, o0, o1) => [toW(u0, o0), toW(u1, o0), toW(u1, o1), toW(u0, o1)];
  const H = b.h, TAN = 0xd9c39a, TAN2 = 0xcbb287, glass = new THREE.MeshStandardMaterial({ color: 0x2a3a46, roughness: 0.12, metalness: 0.45 }), frame = 0xe9e1cf;
  // stone base, string course and cornice along the whole face
  bx(0, L, 0, 1.0, 0, 0.25, TAN2); bx(0, L, 4.4, 4.8, 0, 0.3, TAN); bx(0, L, H - 0.7, H, 0, 0.4, TAN);
  // end pavilions: pilaster edges and two rows of tall framed windows
  const P = Math.min(14, L * 0.2);
  for (const [u0, u1] of [[0, P], [L - P, L]]) {
    for (const u of [u0, u1]) bx(u - 0.6, u + 0.6, 0, H, 0, 0.45, TAN2);
    const n = 3, w = (u1 - u0 - 2.4) / n;
    for (let k = 0; k < n; k++) { const a = u0 + 1.2 + k * w + 0.5, c = a + w - 1.0;
      for (const [y0, y1] of [[1.4, 3.9], [5.6, 9.6], [10.4, H - 1.3]]) { bx(a, c, y0, y1, 0.05, 0.12, glass); bx(a - 0.12, c + 0.12, y0 - 0.12, y0, 0.05, 0.2, frame); bx(a - 0.12, c + 0.12, y1, y1 + 0.12, 0.05, 0.2, frame); bx((a + c) / 2 - 0.05, (a + c) / 2 + 0.05, y0, y1, 0.1, 0.18, frame); } } }
  // centre: glass doors and storefront on the ground floor, a colonnade of square tan piers under a flat canopy
  const c0 = P + 1.5, c1 = L - P - 1.5, CO = 4.2, CH = 4.6;
  bx(c0, c1, 0.05, 3.9, 0.05, 0.12, glass); for (let u = c0; u <= c1 + 0.01; u += 1.8) bx(u - 0.06, u + 0.06, 0.05, 3.9, 0.1, 0.18, frame);
  bx(c0, c1, 2.7, 2.82, 0.1, 0.2, frame);
  const np = Math.max(3, Math.round((c1 - c0) / 6)), sp = (c1 - c0) / np;
  for (let k = 0; k <= np; k++) { const u = c0 + k * sp; bx(u - 0.5, u + 0.5, 0, CH, CO - 0.5, CO + 0.5, TAN); addPoly(poly(u - 0.5, u + 0.5, CO - 0.5, CO + 0.5), CH, {}); }
  bx(c0 - 0.6, c1 + 0.6, CH, CH + 0.8, 0, CO + 0.7, TAN); addPoly(poly(c0 - 0.6, c1 + 0.6, 0, CO + 0.7), CH + 0.8, { y0: CH });
  bx(c0 - 0.6, c1 + 0.6, CH + 0.8, CH + 1.8, CO + 0.6, CO + 0.7, 0x3b3f44); // dark rail on the canopy edge
  // clerestory band above the canopy
  bx(c0, c1, 6.4, 9.4, 0.05, 0.12, glass); for (let u = c0; u <= c1 + 0.01; u += 3) bx(u - 0.12, u + 0.12, 6.4, 9.4, 0.1, 0.22, TAN);
  bx(c0, c1, 9.4, 10.0, 0, 0.3, TAN);
  // the low hipped roof over the arena: a box over the footprint's middle, in this frame
  { let o0 = 1e9, o1 = -1e9, u0 = 1e9, u1 = -1e9; for (const q of b.p) { const u = (q[0] - A[0]) * dx + (q[1] - A[1]) * dz, o = (q[0] - A[0]) * nx + (q[1] - A[1]) * nz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); o0 = Math.min(o0, o); o1 = Math.max(o1, o); }
    const ru0 = u0 + 8, ru1 = u1 - 8, ro0 = o0 + 8, ro1 = -6, rh = 4.2, y = H;
    if (ru1 - ru0 > 10 && ro1 - ro0 > 10) {
      const cu = (ru0 + ru1) / 2, co = (ro0 + ro1) / 2, hu = (ru1 - ru0) / 2, ho = (ro1 - ro0) / 2, r = Math.min(hu, ho) * 0.8;
      const V = [[cu - hu, y, co - ho], [cu + hu, y, co - ho], [cu + hu, y, co + ho], [cu - hu, y, co + ho], [cu - hu + r, y + rh, co], [cu + hu - r, y + rh, co]].map(([u, yy, o]) => new THREE.Vector3(u, yy, O(o)));
      const T = [[0, 5, 1], [0, 4, 5], [1, 5, 2], [2, 5, 4], [2, 4, 3], [3, 4, 0]], pos = [];
      for (const t of T) for (const k of t) pos.push(V[k].x, V[k].y, V[k].z);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const roof = new THREE.Mesh(geo, toon(0x50555b, { side: THREE.DoubleSide })); roof.castShadow = true; g.add(roof);
      const edge = bx(ru0 - 0.3, ru1 + 0.3, y - 0.4, y, ro0 - 0.3, ro1 + 0.3, 0x3e4247);
      attachToRoof(b, [roof, edge]); } }
  // low fieldstone wall along the field, open in front of the doors
  const wallM = toon(0x9c8f7c);
  for (const [a, c] of [[-2, c0 + sp], [c1 - sp, L + 2]]) { bx(a, c, 0, 0.9, 11, 11.6, wallM); bx(a, c, 0.9, 1.0, 10.95, 11.65, 0xc9bfae); addSeg(...toW(a, 11.3), ...toW(c, 11.3), 0, 1.0, 0.6); }
}
