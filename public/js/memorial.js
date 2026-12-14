// Memorial Hall, from the user's photos. Outside: a limestone colonnade of six tall columns across the Cameron Avenue
// front, an entablature and a balustrade with piers above it, five colourful performing-arts banners between the
// columns, three dark double doors, a wide flight of steps with black rails, and a brown standing-seam hip roof.
// Inside: the auditorium — a stage with a blue curtain inside a cream proscenium, three blocks of blue seats, a balcony
// over the entrance reached by stairs along both side walls, gold chandeliers and rows of ceiling lights.
import { THREE, toon } from './core.js';
import { addPoly, addStair, addSeg, attachToRoof } from './world.js';

const LIME = 0xdcd6c9, LIME_D = 0xc9c2b3, ROOF = 0x6a4a3a, DOOR = 0x2a1f1b, IRON = 0x1c1d20, SEAT = 0x2b49a6, SEAT_D = 0x223b87;
const CREAM = 0xe9dcc0, GOLD = 0xd9b45a, CURTAIN = 0x2448b8, STAGE = 0x4a3a30;

function banner(i) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
  const pal = [['#3b4fc4', '#f0503c', '#29b0c9'], ['#2c3e9e', '#f2d23a', '#8a5bd1'], ['#2b3fb0', '#33b7d6', '#f6a03b'], ['#f07f6e', '#2b3fb0', '#5a2d8c'], ['#f2d23a', '#2b3fb0', '#ffffff']][i % 5];
  x.fillStyle = pal[0]; x.fillRect(0, 0, 256, 512);
  x.fillStyle = pal[1]; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 220 + i * 30); x.lineTo(0, 400 - i * 20); x.fill();
  x.fillStyle = pal[2]; x.beginPath(); x.arc(160 - i * 10, 300 + i * 12, 90 + i * 6, 0, 7); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = 4; x.beginPath(); x.arc(70 + i * 25, 140, 110, 0, 7); x.stroke();
  if (i === 0) { x.save(); x.translate(150, 470); x.rotate(-Math.PI / 2); x.fillStyle = '#fff'; x.font = '900 46px Nunito, Arial, sans-serif'; for (const [k, t] of ['CAROLINA', 'PERFORMING', 'ARTS'].entries()) x.fillText(t, 0, -40 + k * 48); x.restore(); }
  if (i === 4) { x.fillStyle = '#fff'; x.font = '900 70px Nunito, Arial, sans-serif'; x.fillText('26/27', 22, 90); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildMemorial(scene, b) {
  const O = [-95, 100], UX = 0.908, UZ = -0.418, VX = 0.418, VZ = 0.908, H = b.h;
  const Wp = (u, v) => [O[0] + u * UX + v * VX, O[1] + u * UZ + v * VZ];
  const g = new THREE.Group(); g.position.set(O[0], 0, O[1]); g.rotation.y = Math.asin(0.418); scene.add(g); // local x = u (east along Cameron), local z = v (south, into the hall)
  const box = (u0, u1, y0, y1, v0, v1, c, coll) => { const m = new THREE.Mesh(new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0), toon(c)); m.position.set((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2); m.castShadow = m.receiveShadow = true; g.add(m);
    if (coll) addPoly([Wp(u0, v0), Wp(u1, v0), Wp(u1, v1), Wp(u0, v1)], y1, { y0 }); return m; };
  const cyl = (r0, r1, h, u, y, v, c) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 20), toon(c)); m.position.set(u, y, v); m.castShadow = true; g.add(m); return m; };

  // ================= OUTSIDE =================
  const FW = -15.15, PV = -18.2, DECK = 0.6, CT = 9.6; // front wall line, column line, porch deck height, column top
  box(-9.2, 8.4, 0, DECK, -18.9, FW, LIME_D, true);                                                            // porch deck
  for (let k = 0; k < 3; k++) box(-9.6, 8.8, 0, DECK - k * 0.2, -18.9 - (k + 1) * 0.45, -18.9 - k * 0.45, LIME);   // three steps
  { const [ox, oz] = Wp(-9.6, -20.25), [ax, az] = Wp(-9.6, -18.9), [bx, bz] = Wp(8.8, -20.25); addStair({ ox, oz, ux: (ax - ox) / 1.35, uz: (az - oz) / 1.35, vx: (bx - ox) / 18.4, vz: (bz - oz) / 18.4, len: 1.35, wid: 18.4, y0: 0, y1: DECK }); }
  for (const u of [-5.2, -0.4, 4.4]) { box(u - 0.03, u + 0.03, 0, 1.0, -20.0, -19.0, IRON); box(u - 0.03, u + 0.03, 0.95, 1.0 + DECK, -19.0, -18.4, IRON); box(u - 0.025, u + 0.025, 0.95, 1.0, -20.2, -18.5, IRON); }
  // six columns: base, shaft with a slight taper, ring capital
  const CU = [-7.8, -4.75, -1.7, 1.35, 4.4, 7.45];
  for (const u of CU) { box(u - 0.75, u + 0.75, DECK, DECK + 0.35, PV - 0.75, PV + 0.75, LIME_D); cyl(0.55, 0.62, CT - DECK - 0.9, u, (DECK + 0.35 + CT - 0.55) / 2, PV, LIME);
    cyl(0.7, 0.58, 0.3, u, CT - 0.4, PV, LIME); box(u - 0.8, u + 0.8, CT - 0.25, CT, PV - 0.8, PV + 0.8, LIME_D); const [wx, wz] = Wp(u, PV); addPoly([[wx - 0.5, wz - 0.5], [wx + 0.5, wz - 0.5], [wx + 0.5, wz + 0.5], [wx - 0.5, wz + 0.5]], CT, { y0: DECK }); }
  // entablature, porch ceiling, and the balustrade with piers on top
  box(-9.3, 8.5, CT, CT + 1.5, -19.1, FW + 0.05, LIME, true); box(-9.5, 8.7, CT + 1.5, CT + 1.75, -19.3, FW + 0.05, LIME_D);
  box(-9.0, 8.2, CT - 0.3, CT, -18.9, FW, 0xe6e1d6);
  { const bv = -18.9, y0 = CT + 1.75, y1 = y0 + 1.1;
    for (const u of [-9.1, ...CU, 8.3]) box(u - 0.45, u + 0.45, y0, y1 + 0.15, bv - 0.1, bv + 0.6, LIME_D);
    box(-9.3, 8.5, y1, y1 + 0.18, bv - 0.05, bv + 0.55, LIME); box(-9.3, 8.5, y0, y0 + 0.15, bv, bv + 0.5, LIME);
    for (let u = -8.5; u < 8; u += 0.34) if (!CU.some(c => Math.abs(c - u) < 0.6)) cyl(0.07, 0.1, y1 - y0 - 0.15, u, y0 + (y1 - y0) / 2, bv + 0.25, LIME); }
  // banners hanging between the columns
  for (let i = 0; i < 5; i++) { const u = (CU[i] + CU[i + 1]) / 2, m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.3), new THREE.MeshBasicMaterial({ map: banner(i), side: THREE.DoubleSide })); m.position.set(u, 6.6, PV - 0.15); m.rotation.y = Math.PI; g.add(m);
    box(u - 1.2, u + 1.2, 8.75, 8.8, PV - 0.18, PV - 0.12, 0xb8b8b8); }
  // three dark double doors with glass transoms in the brick wall behind the columns, MEMORIAL HALL over the middle one
  for (const u of [-4.9, -0.4, 4.1]) { box(u - 1.05, u + 1.05, DECK, DECK + 3.3, FW - 0.08, FW - 0.02, LIME); if (Math.abs(u + 0.4) > 0.5) box(u - 0.9, u + 0.9, DECK, DECK + 2.5, FW - 0.1, FW - 0.06, DOOR); /* the middle doorway is the way in: left open */
    box(u - 0.9, u + 0.9, DECK + 2.6, DECK + 3.15, FW - 0.1, FW - 0.06, 0x1f2a33); box(u - 1.25, u + 1.25, DECK + 3.3, DECK + 3.55, FW - 0.3, FW, LIME_D); }
  { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#dcd6c9'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#5e574b'; x.font = '600 38px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('M E M O R I A L   H A L L', 256, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.3), new THREE.MeshBasicMaterial({ map: t })); m.position.set(-0.4, DECK + 3.35, FW - 0.32); m.rotation.y = Math.PI; g.add(m); }
  // brown standing-seam hip roof over the hall
  { const a0 = -15.8, a1 = 15.4, b0 = -15.6, b1 = 33, rh = 4.0, ins = (a1 - a0) / 2;
    const P = [[a0, H, b0], [a1, H, b0], [a1, H, b1], [a0, H, b1], [(a0 + a1) / 2, H + rh, b0 + ins], [(a0 + a1) / 2, H + rh, b1 - ins]];
    const T = [[0, 4, 1], [1, 4, 5], [1, 5, 2], [2, 5, 3], [3, 5, 4], [3, 4, 0]], pos = []; for (const t of T) for (const k of t) pos.push(...P[k]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const roof = new THREE.Mesh(geo, toon(ROOF, { side: THREE.DoubleSide })); roof.castShadow = true; g.add(roof); attachToRoof(b, [roof]); }

  // ================= INSIDE: the auditorium =================
  const F = 0.08;
  // stage: apron in the hall, deeper stage in the rear stage house; steps up at both ends of the apron
  box(-14.3, 14.0, F, F + 1.1, 25.6, 32.4, STAGE, true); box(-6.8, 8.0, F, F + 1.1, 32.4, 43.5, STAGE, true);
  box(-14.3, 14.0, F + 1.08, F + 1.12, 25.6, 25.75, 0x2a211b);
  for (const su of [-1, 1]) { const u0 = su < 0 ? -14.2 : 12.6; for (let k = 0; k < 4; k++) box(u0, u0 + 1.5, F, F + (k + 1) * 0.275, 23.6 + k * 0.5, 24.1 + k * 0.5, STAGE);
    const [ox, oz] = Wp(u0, 23.6), [ax, az] = Wp(u0, 25.6), [bx, bz] = Wp(u0 + 1.5, 23.6); addStair({ ox, oz, ux: (ax - ox) / 2, uz: (az - oz) / 2, vx: (bx - ox) / 1.5, vz: (bz - oz) / 1.5, len: 2, wid: 1.5, y0: F, y1: F + 1.1 }); }
  // proscenium: cream frame, blue valance across the top, blue side curtains drawn open, a dark back wall
  box(-15.2, -10.5, F, 12.5, 25.3, 25.6, CREAM, true); box(10.0, 14.8, F, 12.5, 25.3, 25.6, CREAM, true); box(-15.2, 14.8, 9.2, 12.5, 25.3, 25.6, CREAM);
  { const cg = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 32; i++) { const gr = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0); gr.addColorStop(0, '#1b3690'); gr.addColorStop(0.5, '#3a63de'); gr.addColorStop(1, '#1b3690'); x.fillStyle = gr; x.fillRect(i * 8, 0, 8, 64); } return c; })());
    cg.colorSpace = THREE.SRGBColorSpace; cg.wrapS = THREE.RepeatWrapping;
    const cm = (w, h, rep) => { const t = cg.clone(); t.needsUpdate = true; t.repeat.set(rep, 1); return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); };
    const val = new THREE.Mesh(new THREE.PlaneGeometry(20.6, 1.4), cm(20.6, 1.4, 8)); val.position.set(-0.25, 8.5, 25.25); g.add(val);
    for (const [u, w] of [[-9.3, 2.4], [8.8, 2.4]]) { const sc = new THREE.Mesh(new THREE.PlaneGeometry(w, 7.9), cm(w, 7.9, 1)); sc.position.set(u, F + 1.1 + 3.95, 25.9); g.add(sc); } }
  box(-6.8, 8.0, F + 1.1, 12.5, 43.3, 43.5, 0x1d1b1f);
  // three blocks of blue seats facing the stage, two aisles; each row a cushion, a back and arm stubs
  for (let v = -3.2; v < 21.5; v += 1.05) for (const [u0, u1] of [[-14.2, -5.6], [-4.0, 4.0], [5.6, 13.6]]) {
    if (v < 4.5 && v > 2.6) continue; // cross aisle
    box(u0, u1, F + 0.42, F + 0.52, v, v + 0.5, SEAT); box(u0, u1, F + 0.52, F + 1.02, v - 0.02, v + 0.08, SEAT_D);
    for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / Math.round((u1 - u0) / 0.6)) box(u - 0.03, u + 0.03, F, F + 0.66, v + 0.05, v + 0.45, 0x2a2a2e);
  }
  // balcony over the entrance: slab, cream parapet with lights, stepped rows of blue seats; stairs up both side walls
  { const BY = 5.2, bv0 = -12.4, bv1 = -4.2;
    box(-14.6, 14.2, BY - 0.35, BY, bv0, bv1, CREAM, true);
    box(-12.7, 12.5, BY, BY + 1.05, bv1 - 0.25, bv1, CREAM); addSeg(...Wp(-12.7, bv1 - 0.12), ...Wp(12.5, bv1 - 0.12), BY, BY + 1.05, 0.25); /* gaps at both ends where the stairs arrive */
    for (let u = -13; u < 13; u += 3.2) box(u - 0.12, u + 0.12, BY + 1.05, BY + 1.3, bv1 - 0.2, bv1 - 0.05, 0xfff3c4);
    for (let k = 0; k < 6; k++) { const y = BY + k * 0.4, v = bv1 - 1.0 - k * 1.2; if (v < bv0 + 0.3) break; box(-12.4, 12.4, BY, y, v - 0.9, v + 0.3, CREAM, k > 0);
      for (const [u0, u1] of [[-12.2, -1.0], [0.8, 12.2]]) { box(u0, u1, y + 0.42, y + 0.52, v - 0.25, v + 0.25, SEAT); box(u0, u1, y + 0.52, y + 1.0, v - 0.27, v - 0.17, SEAT_D); } }
    for (const su of [-1, 1]) { const u0 = su < 0 ? -14.5 : 12.7, u1 = u0 + 1.6;
      for (let k = 0; k < 13; k++) box(u0, u1, F, F + (k + 1) * (BY - F) / 13, 5.6 - (k + 1) * 0.75, 5.6 - k * 0.75, CREAM);
      const [ox, oz] = Wp(u0, 5.6), [ax, az] = Wp(u0, 5.6 - 9.75), [bx, bz] = Wp(u1, 5.6); addStair({ ox, oz, ux: (ax - ox) / 9.75, uz: (az - oz) / 9.75, vx: (bx - ox) / 1.6, vz: (bz - oz) / 1.6, len: 9.75, wid: 1.6, y0: F, y1: BY }); } }
  // gold chandeliers on ceiling medallions, and rows of small ceiling lights
  const glow = new THREE.MeshBasicMaterial({ color: 0xfff1c2 });
  for (const [u, v, s] of [[0, 10, 1.3], [-8.5, 18, 0.8], [8.5, 18, 0.8], [-8.5, 2, 0.8], [8.5, 2, 0.8]]) {
    const med = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * s, 1.6 * s, 0.1, 24), toon(CREAM)); med.position.set(u, H - 0.35, v); g.add(med);
    box(u - 0.02, u + 0.02, H - 3.2 * s, H - 0.35, v - 0.02, v + 0.02, GOLD);
    for (const [r, y] of [[0.75, 3.2], [0.55, 3.75], [0.35, 4.2]]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(r * s, r * s * 0.85, 0.45 * s, 16), toon(GOLD, { emissive: 0x6a5220 })); t.position.set(u, H - y * s, v); g.add(t); }
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.35 * s, 12, 8), glow); bulb.position.set(u, H - 3.5 * s, v); g.add(bulb);
  }
  for (let u = -12; u <= 12; u += 3) for (let v = -2; v <= 23; v += 3.5) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), glow); d.rotation.x = Math.PI / 2; d.position.set(u, H - 0.32, v); g.add(d); }
}
