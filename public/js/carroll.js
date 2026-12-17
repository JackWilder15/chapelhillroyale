// Carroll Hall (user's photo): red brick, a giant-order portico of six white Ionic columns across the centre of the
// Polk Place front, a white entablature carved DUDLEY DEWITT CARROLL HALL, a brick pediment with a white raking
// cornice and a half-round fan window, a wide flight of stone steps with black rails, and a white cupola with a
// green dome on the roof.
import { THREE, toon } from './core.js';
import { addPoly, addCircle } from './world.js';

// A, B: the two ends of the straight front wall (A at s = 0); out: unit outward normal
// (Manning Hall across the quad is its twin: same front, its own name.) ps0..ps1: the portico's span along A->B
export function buildCarroll(scene, b, A, B, out, ps0 = 13.5, ps1 = 31.2, NAME = 'D U D L E Y   D E W I T T   C A R R O L L   H A L L') {
  let L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L; const [nx, nz] = out;
  if (-uz * nx + ux * nz < 0) { [A, B] = [B, A]; ux = -ux; uz = -uz; [ps0, ps1] = [L - ps1, L - ps0]; } // keep the local frame right-handed (x along, y up, z out)
  const W = (s, o) => [A[0] + ux * s + nx * o, A[1] + uz * s + nz * o];
  const g = new THREE.Group(); scene.add(g);
  // local frame: x along the front (s), z outward (o), y up
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)); m.setPosition(A[0], 0, A[1]); g.applyMatrix4(m);
  const box = (s0, s1, y0, y1, o0, o1, c) => { const me = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, y1 - y0, o1 - o0), typeof c === 'number' ? toon(c) : c); me.position.set((s0 + s1) / 2, (y0 + y1) / 2, (o0 + o1) / 2); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  const WHITE = 0xf2efe8, STONE = 0xd9d4c8, BRICK = 0xa24a35, H = b.h;
  const s0 = ps0, s1 = ps1, sm = (s0 + s1) / 2, PO = 4.4; // the portico: centred on the pavilion, 4.4 m deep

  // stone platform and steps (three low steps up to a portico floor; low enough to walk straight up)
  const FL = 0.48;
  box(s0 - 0.4, s1 + 0.4, 0, FL, 0, PO, STONE); addPoly([W(s0 - 0.4, 0), W(s1 + 0.4, 0), W(s1 + 0.4, PO), W(s0 - 0.4, PO)], FL);
  for (let k = 0; k < 3; k++) { const o0 = PO + k * 0.45, y = FL - (k + 1) * 0.16; if (y <= 0.01) break;
    box(s0 + 1.2 + k * 0.3, s1 - 1.2 - k * 0.3, 0, y, o0, o0 + 0.45, 0xe3ded2); addPoly([W(s0 + 1.2, o0), W(s1 - 1.2, o0), W(s1 - 1.2, o0 + 0.45), W(s0 + 1.2, o0 + 0.45)], y); }
  // stone cheek blocks either side of the steps, and the black handrails down the middle
  for (const s of [s0 - 0.4, s1 - 0.8]) { box(s, s + 1.2, 0, 1.1, PO - 0.2, PO + 1.5, STONE); addPoly([W(s, PO - 0.2), W(s + 1.2, PO - 0.2), W(s + 1.2, PO + 1.5), W(s, PO + 1.5)], 1.1); }
  for (const s of [sm - 2.2, sm + 2.2]) { for (const o of [PO - 0.1, PO + 0.65, PO + 1.35]) box(s - 0.03, s + 0.03, 0, FL + 0.95, o - 0.03, o + 0.03, 0x161616); box(s - 0.035, s + 0.035, FL + 0.9, FL + 0.97, PO - 0.1, PO + 1.38, 0x161616); } // posts + a top rail

  // six tall Ionic columns
  const CT = H - 3.6, colM = toon(WHITE);
  for (let k = 0; k < 6; k++) { const s = s0 + 1.1 + k * (s1 - s0 - 2.2) / 5, o = PO - 0.9;
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, CT - FL - 0.7, 20), colM); sh.position.set(s, (FL + 0.35 + CT - 0.35) / 2, o); sh.castShadow = true; g.add(sh);
    box(s - 0.62, s + 0.62, FL, FL + 0.35, o - 0.62, o + 0.62, WHITE);                       // plinth + base
    box(s - 0.58, s + 0.58, CT - 0.35, CT, o - 0.5, o + 0.5, WHITE);                           // capital
    for (const d of [-1, 1]) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.0, 12), colM); v.rotation.x = Math.PI / 2; v.position.set(s + d * 0.55, CT - 0.3, o); g.add(v); } // volutes
    const [wx, wz] = W(s, o); addCircle(wx, wz, 0.5, CT); }
  // matching flat pilasters against the wall behind the end columns
  for (const s of [s0 + 1.1, s1 - 1.1]) box(s - 0.5, s + 0.5, FL, CT, -0.02, 0.28, WHITE);

  // entablature with the carved name
  box(s0 - 0.3, s1 + 0.3, CT, CT + 1.5, -0.6, PO + 0.25, WHITE);
  box(s0 - 0.5, s1 + 0.5, CT + 1.3, CT + 1.6, -0.6, PO + 0.45, STONE);
  { const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#efebe3'; x.fillRect(0, 0, 2048, 128);
    x.fillStyle = '#8a8478'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 74px Georgia, serif'; x.fillText(NAME, 1024, 68, 1960);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(s1 - s0 - 1, (s1 - s0 - 1) / 16), new THREE.MeshBasicMaterial({ map: t })); p.position.set(sm, CT + 0.62, PO + 0.26); g.add(p); }
  addPoly([W(s0 - 0.5, -0.6), W(s1 + 0.5, -0.6), W(s1 + 0.5, PO + 0.45), W(s0 - 0.5, PO + 0.45)], CT + 1.6, { y0: CT });

  // pediment: brick tympanum, white raking cornice, half-round fan window; its roof runs back into the main roof
  const PY = CT + 1.6, PH = 4.0, hw = (s1 - s0) / 2 + 0.5;
  { const sh = new THREE.Shape(); sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(0, PH); sh.lineTo(-hw, 0);
    const tg = new THREE.ExtrudeGeometry(sh, { depth: PO + 3.2, bevelEnabled: false }); tg.translate(sm, PY, -3.2);
    const tm = new THREE.Mesh(tg, [toon(BRICK), toon(0x5d6266)]); tm.castShadow = true; g.add(tm);
    for (const d of [-1, 1]) { const len = Math.hypot(hw, PH), r = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 0.38, PO + 3.6), toon(WHITE));
      r.position.set(sm + d * hw / 2, PY + PH / 2 + 0.12, PO / 2 - 1.4); r.rotation.z = d * -Math.atan2(PH, hw); r.castShadow = true; g.add(r); }
    // fan window
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#f4f1ea'; x.beginPath(); x.arc(256, 256, 250, Math.PI, 0); x.fill(); x.fillStyle = '#35506e'; x.beginPath(); x.arc(256, 256, 222, Math.PI, 0); x.fill();
    x.strokeStyle = '#f4f1ea'; x.lineWidth = 9; for (let k = 1; k < 10; k++) { const a = Math.PI + k * Math.PI / 10; x.beginPath(); x.moveTo(256 + Math.cos(a) * 60, 256 + Math.sin(a) * 60); x.lineTo(256 + Math.cos(a) * 222, 256 + Math.sin(a) * 222); x.stroke(); }
    x.beginPath(); x.arc(256, 256, 60, Math.PI, 0); x.stroke(); x.beginPath(); x.arc(256, 256, 140, Math.PI, 0); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const fw = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), new THREE.MeshBasicMaterial({ map: t, transparent: true })); fw.position.set(sm, PY + 0.45 + 1.3, PO + 0.03); g.add(fw); }

  // centre doorway trim: an arched fanlight over the door and a small pedimented window above it
  box(sm - 1.6, sm + 1.6, 3.0, 3.25, 0.02, 0.22, WHITE);
  { const fan = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2b3e55, roughness: 0.15, metalness: 0.3 })); fan.position.set(sm, 3.26, 0.2); g.add(fan); }
  box(sm - 1.3, sm + 1.3, 6.9, 7.1, 0.02, 0.3, WHITE);
  { const sh = new THREE.Shape(); sh.moveTo(-1.5, 0); sh.lineTo(1.5, 0); sh.lineTo(0, 0.7); sh.lineTo(-1.5, 0); const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); pg.translate(sm, 7.1, 0.02); g.add(new THREE.Mesh(pg, toon(WHITE))); }

  // cupola set back on the roof: white base, columned drum with a railing, green dome and finial
  { const cs = sm, co = -9, y = H;
    box(cs - 2.2, cs + 2.2, y, y + 2.2, co - 2.2, co + 2.2, WHITE);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 2.6, 8), toon(WHITE)); drum.position.set(cs, y + 3.5, co); drum.castShadow = true; g.add(drum);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6), toon(WHITE)); p.position.set(cs + Math.cos(a) * 2.0, y + 2.55, co + Math.sin(a) * 2.0); g.add(p); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.06, 4, 24), toon(WHITE)); rail.rotation.x = Math.PI / 2; rail.position.set(cs, y + 2.9, co); g.add(rail);
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.05), toon(0x2b3e55)); w.position.set(cs + Math.cos(a) * 1.56, y + 3.5, co + Math.sin(a) * 1.56); w.rotation.y = -a + Math.PI / 2; g.add(w); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.3, 8), toon(WHITE)); cap.position.set(cs, y + 4.95, co); g.add(cap);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x5f9e8a)); dome.position.set(cs, y + 5.1, co); dome.castShadow = true; g.add(dome);
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 1.4, 6), toon(0x3d4a44)); fin.position.set(cs, y + 7.2, co); g.add(fin);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toon(0x3d4a44)); ball.position.set(cs, y + 6.6, co); g.add(ball); }
}
