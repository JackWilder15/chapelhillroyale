// Peabody Hall, from the user's photo: Georgian red brick. A semicircular limestone portico at the centre door —
// columns on a curved two-step platform, a curved entablature and a domed-flat cornice cap — limestone pediments
// with round windows crowning the two end wings, and a limestone water table along the front.
import { THREE, toon } from './core.js';
import { addPoly, addStair, attachToRoof } from './world.js';

const LIME = 0xe2dccd, LIME_D = 0xcfc7b4, BRICK = 0x9a4634, GLASS = 0x26323c;

export function buildPeabody(scene, b) {
  let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
  const UX = 0.908, UZ = -0.418, VX = 0.418, VZ = 0.908, H = 13.4;
  const Wp = (u, v) => [cx + u * UX + v * VX, cz + u * UZ + v * VZ];
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = Math.asin(0.418); scene.add(g); // local x = u, local z = v (south)
  const box = (u0, u1, y0, y1, v0, v1, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0), toon(c)); m.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // ---- the round portico, centred on the front door ----
  const DU = -4.8, FV = -15.7, R = 3.3, CT = 4.7;
  const half = (r, y0, y1, c, open = false) => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI, false); s.lineTo(-r, 0);
    if (open) { const h = new THREE.Path(); h.absarc(0, 0, r - 0.75, Math.PI, 0, true); h.lineTo(r - 0.75, 0); s.holes.push(h); }
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 32 }), toon(c)); m.rotation.x = Math.PI / 2; m.rotation.z = Math.PI; m.position.set(DU, y1, FV + 0.02); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // shape +y is turned to face north (-v): rotation.z = PI flips the half-disc out of the wall
  half(R + 1.1, 0, 0.2, LIME_D); half(R + 0.55, 0.2, 0.42, LIME);
  for (const [r, y] of [[R + 1.1, 0.2], [R + 0.55, 0.42]]) { const poly = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; poly.push(Wp(DU + Math.cos(a) * r, FV - Math.sin(a) * r)); } addPoly(poly, y, {}); }
  for (const deg of [15, 40, 65, 115, 140, 165]) { const a = deg * Math.PI / 180, u = DU + Math.cos(a) * R, v = FV - Math.sin(a) * R;
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, CT - 0.42 - 0.5, 18), toon(LIME)); sh.position.set(u, 0.42 + 0.25 + (CT - 0.42 - 0.5) / 2, v); sh.castShadow = true; g.add(sh);
    box(u - 0.36, u + 0.36, 0.42, 0.67, v - 0.36, v + 0.36, LIME_D); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 0.25, 18), toon(LIME_D)); cap.position.set(u, CT - 0.12, v); g.add(cap);
    const [wx, wz] = Wp(u, v); addPoly([[wx - 0.22, wz - 0.22], [wx + 0.22, wz - 0.22], [wx + 0.22, wz + 0.22], [wx - 0.22, wz + 0.22]], CT, { y0: 0.42 }); }
  for (const sd of [-1, 1]) box(DU + sd * R - 0.35, DU + sd * R + 0.35, 0.42, CT, FV - 0.3, FV + 0.05, LIME); // pilasters where the ring meets the wall
  half(R + 0.45, CT, CT + 0.75, LIME, true); half(R + 0.7, CT + 0.75, CT + 1.05, LIME_D); half(R + 0.45, CT + 1.05, CT + 1.6, LIME, true); half(R + 0.25, CT + 0.6, CT + 0.75, 0xd9d2c2);
  { const poly = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI; poly.push(Wp(DU + Math.cos(a) * (R + 0.7), FV - Math.sin(a) * (R + 0.7))); } addPoly(poly, CT + 1.05, { y0: CT }); }
  // glazed double doors with sidelights behind the columns (the middle opening stays clear)
  for (const sd of [-1, 1]) { box(DU + sd * 1.55 - 0.45, DU + sd * 1.55 + 0.45, 0.42, 3.4, FV - 0.08, FV - 0.02, GLASS); box(DU + sd * 1.05 - 0.06, DU + sd * 1.05 + 0.06, 0.42, 3.4, FV - 0.12, FV - 0.02, LIME); }
  box(DU - 2.1, DU + 2.1, 3.4, 3.65, FV - 0.14, FV - 0.02, LIME);
  // ---- limestone pediments with round windows over the two end wings ----
  for (const [u0, u1, v] of [[-30.4, -19.6, -16.5], [9.8, 20.8, -16.8]]) {
    const w = u1 - u0, ph = 2.6, s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, ph); s.lineTo(-w / 2, 0);
    const t = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }), toon(BRICK)); t.position.set((u0 + u1) / 2, H, v - 0.05); t.castShadow = true; g.add(t);
    const rl = Math.hypot(w / 2, ph), ang = Math.atan2(ph, w / 2);
    for (const sd of [-1, 1]) { const r = box(-rl / 2 - 0.2, rl / 2 + 0.2, -0.17, 0.17, -0.3, 0.3, LIME); r.position.set((u0 + u1) / 2 + sd * w / 4, H + ph / 2 + 0.12, v - 0.1); r.rotation.z = -sd * ang; }
    box(u0 - 0.3, u1 + 0.3, H - 0.25, H + 0.12, v - 0.45, v + 0.3, LIME);
    const oc = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 8, 24), toon(LIME)); oc.position.set((u0 + u1) / 2, H + 1.0, v - 0.08); g.add(oc);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), toon(GLASS)); gl.position.set((u0 + u1) / 2, H + 1.0, v - 0.06); gl.rotation.y = Math.PI; g.add(gl);
    // a hip of roof behind each pediment so it isn't a flat cut-out from the side
    const back = new THREE.Shape(); back.moveTo(-w / 2, 0); back.lineTo(w / 2, 0); back.lineTo(0, ph); back.lineTo(-w / 2, 0);
    // the wing's real top: a brick-gabled roof running from the pediment right to the back of the wing (the building's walls stop at H)
    let vb = v + 6; for (const q of b.p) { const lu = (q[0] - cx) * UX + (q[1] - cz) * UZ, lv = (q[0] - cx) * VX + (q[1] - cz) * VZ; if (lu > u0 - 1 && lu < u1 + 1) vb = Math.max(vb, lv); }
    const depth = vb - v - 0.35;
    const rb = new THREE.Mesh(new THREE.ExtrudeGeometry(back, { depth, bevelEnabled: false }), toon(BRICK)); rb.position.set((u0 + u1) / 2, H - 0.02, v + 0.35); rb.castShadow = true; g.add(rb);
    const slopeL = Math.hypot(w / 2 + 0.4, ph + 0.15);
    for (const sd of [-1, 1]) { const sl = box(-slopeL / 2, slopeL / 2, -0.09, 0.09, v + 0.3, vb + 0.35, 0x575c63); sl.position.x = (u0 + u1) / 2 + sd * (w / 4 + 0.1); sl.position.y = H + ph / 2 + 0.05; sl.rotation.z = -sd * Math.atan2(ph, w / 2);
      attachToRoof(b, [sl]); 
      const e0 = sd < 0 ? u0 - 0.2 : u1 + 0.2, [ox, oz] = Wp(e0, v + 0.3), [ax, az] = Wp(e0 - sd, v + 0.3), [bx2, bz2] = Wp(e0, vb + 0.35);
      const st = addStair({ ox, oz, ux: ax - ox, uz: az - oz, vx: (bx2 - ox) / (vb + 0.05 - v), vz: (bz2 - oz) / (vb + 0.05 - v), len: w / 2 + 0.2, wid: vb + 0.05 - v, y0: H, y1: H + ph });
      attachToRoof(b, [], [st]); }
    attachToRoof(b, [rb, t]);
  }
  // ---- limestone water table and stone base along the front ----
  for (const [u0, u1, v] of [[-30.4, -19.6, -16.5], [-19.6, DU - 2.3, -15.7], [DU + 2.3, 9.8, -15.7], [9.8, 20.8, -16.8]]) { box(u0, u1, 0, 1.0, v - 0.28, v - 0.05, LIME_D); box(u0 - 0.05, u1 + 0.05, 1.0, 1.15, v - 0.36, v - 0.05, LIME); }
}
