// Franklin Street Post Office / Court Building (179 E Franklin St): red brick, a limestone portico with a pediment,
// three arched white doors, arched windows in the wings, a white cupola on the roof and a flagpole on the plaza.
// Built as dressing on the existing building's Franklin-facing front, from the user's photo.
import { THREE, toon } from './core.js';
import { W, addCircle } from './world.js';

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const STONE = 0xddd5c3, STONE_DK = 0xc9c0ad;
const inscription = (aspect) => tex(2048, Math.round(2048 / aspect), (x, w, h) => { // sized to the frieze so the lettering always fits
  x.fillStyle = '#ddd5c3'; x.fillRect(0, 0, w, h); x.fillStyle = '#5f594d'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.strokeStyle = '#c4bba8'; x.lineWidth = 4; x.beginPath(); x.moveTo(30, h * 0.52); x.lineTo(w - 30, h * 0.52); x.stroke();
  x.font = `bold ${Math.round(h * 0.3)}px Georgia, serif`; x.fillText('U N I T E D   S T A T E S   P O S T   O F F I C E', w / 2, h * 0.28, w - 90);
  x.font = `bold ${Math.round(h * 0.26)}px Georgia, serif`; x.fillText('C O U R T   B U I L D I N G', w / 2, h * 0.76, w * 0.6);
});
const archDoor = () => tex(256, 512, (x, w, h) => { // white panel door under an arched multi-pane fanlight, in a stone surround
  x.fillStyle = '#d3cab7'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#20262c'; x.beginPath(); x.moveTo(24, 200); x.arc(w / 2, 200, w / 2 - 24, Math.PI, 0); x.lineTo(w - 24, 200); x.fill();
  x.strokeStyle = '#fafafa'; x.lineWidth = 7; x.beginPath(); x.arc(w / 2, 200, w / 2 - 28, Math.PI, 0); x.stroke();
  for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(24 + i * (w - 48) / 4, 80); x.lineTo(24 + i * (w - 48) / 4, 200); x.stroke(); }
  for (const y of [140, 200]) { x.beginPath(); x.moveTo(24, y); x.lineTo(w - 24, y); x.stroke(); }
  x.fillStyle = '#f2f2ef'; x.fillRect(24, 206, w - 48, h - 206); x.strokeStyle = '#c9c9c4'; x.lineWidth = 5; x.strokeRect(44, 236, w - 88, h - 260);
  x.fillStyle = '#2a3038'; x.fillRect(w / 2 - 42, 270, 84, 120); x.fillStyle = '#9a9a96'; x.fillRect(w / 2 + 52, 380, 10, 40);
});
const archWin = () => tex(256, 400, (x, w, h) => { // tall white multi-pane window with a brick arch over it
  x.fillStyle = '#8e4f36'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#7a3f2a'; x.beginPath(); x.arc(w / 2, 110, w / 2 - 6, Math.PI, 0); x.lineTo(w - 6, 120); x.lineTo(6, 120); x.fill();
  x.fillStyle = '#f4f4f1'; x.fillRect(34, 110, w - 68, h - 140); x.fillStyle = '#2b333b'; x.fillRect(46, 122, w - 92, h - 164);
  x.strokeStyle = '#f4f4f1'; x.lineWidth = 6; for (let i = 1; i < 4; i++) { const xx = 46 + i * (w - 92) / 4; x.beginPath(); x.moveTo(xx, 122); x.lineTo(xx, h - 42); x.stroke(); }
  for (let j = 1; j < 5; j++) { const yy = 122 + j * (h - 164) / 5; x.beginPath(); x.moveTo(46, yy); x.lineTo(w - 46, yy); x.stroke(); }
  x.fillStyle = '#d9d0bd'; x.fillRect(24, h - 34, w - 48, 16);
});
const lanternWin = () => tex(128, 256, (x, w, h) => { x.fillStyle = '#f6f6f3'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a3038'; x.fillRect(22, 30, w - 44, h - 60);
  x.strokeStyle = '#f6f6f3'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 30); x.lineTo(w / 2, h - 30); x.stroke(); for (let j = 1; j < 4; j++) { const y = 30 + j * (h - 60) / 4; x.beginPath(); x.moveTo(22, y); x.lineTo(w - 22, y); x.stroke(); } });
const usFlag = () => tex(380, 200, (x, w, h) => {
  for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#fff' : '#b22234'; x.fillRect(0, i * h / 13, w, h / 13 + 1); }
  x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, w * 0.4, h * 7 / 13); x.fillStyle = '#fff';
  for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) { x.beginPath(); x.arc(8 + c * 25 + (r % 2 ? 12 : 0), 7 + r * 11.5, 2.6, 0, 7); x.fill(); }
});

export function buildPostOffice(scene, b) {
  // frame: origin at the middle of the projecting portico edge, u runs along the front, n points out to the plaza
  const P = b.p, A = P[10], B = P[0], O = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  let ux = A[0] - B[0], uz = A[1] - B[1]; const L = Math.hypot(ux, uz); ux /= L; uz /= L;
  const nx = uz, nz = -ux; // perpendicular; flip if it points into the building
  const sgn = ((O[0] + nx) - (P[6][0] + P[2][0]) / 2) * nx + ((O[1] + nz) - (P[6][1] + P[2][1]) / 2) * nz > 0 ? 1 : -1;
  const NX = nx * sgn, NZ = nz * sgn, g = new THREE.Group(), H = b.h;
  g.position.set(O[0], 0, O[1]); g.rotation.y = Math.atan2(NX, NZ); // local +z = out to the plaza, local +x = along the front
  const loc = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y); const flipU = (loc.x * ux + loc.z * uz) < 0 ? -1 : 1;
  const box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x * flipU, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const plane = (w, h, map, x, y, z, opt = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, ...opt })); m.position.set(x * flipU, y, z); g.add(m); return m; };
  const PW = L, wing = 2.5, WL = 6.95, HT = H + 3.0; // portico width; the wings either side are the same width and set back by the jog; the centre block rises above them
  // the taller centre block behind the portico, brick with a stone coping, and the wings' flat stone coping
  box(PW + 0.2, HT - H, 14, 0, (H + HT) / 2, -7, 0x8e4f36); box(PW + 0.5, 0.3, 14.3, 0, HT + 0.15, -7, STONE_DK);
  for (const sd of [-1, 1]) box(WL + 0.15, 0.28, 0.5, sd * (PW / 2 + WL / 2), H + 0.14, -wing + 0.1, STONE_DK);
  // portico: stone face, four pilasters, entablature with the inscription, pediment
  box(PW + 0.6, 6.0, 0.2, 0, 3.0, 0.1, STONE_DK);
  const dT = archDoor(); for (let i = -1; i <= 1; i++) plane(PW / 3 - 0.55, 3.6, dT, i * PW / 3, 1.8, 0.22);
  for (let i = 0; i < 4; i++) box(0.5, 6.0, 0.5, -PW / 2 + i * PW / 3, 3.0, 0.42, STONE);
  box(PW + 1.0, 1.25, 0.75, 0, 6.6, 0.35, STONE); plane(PW + 0.6, 1.05, inscription((PW + 0.6) / 1.05), 0, 6.55, 0.735);
  box(PW + 1.3, 0.22, 0.95, 0, 7.33, 0.35, STONE_DK);
  { const s = new THREE.Shape(); s.moveTo(-(PW + 1.3) / 2, 0); s.lineTo((PW + 1.3) / 2, 0); s.lineTo(0, 1.5); s.lineTo(-(PW + 1.3) / 2, 0);
    const pd = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false }), toon(STONE)); pd.position.set(0, 7.44, -0.05); pd.castShadow = true; g.add(pd);
    const ro = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), toon(STONE_DK)); ro.position.set(0, 8.0, 0.76); g.add(ro); }
  // steps up to the doors (low, so you can walk straight over them)
  for (let k = 0; k < 2; k++) box(PW + 2.4 - k * 0.6, 0.12, 1.6 - k * 0.6, 0, 0.06 + k * 0.12, 1.0 - k * 0.3, 0xcfc8b8);
  // wings: arched windows, stone sills; a stone cornice band along the whole front
  const wT = archWin();
  for (const sd of [-1, 1]) {
    const cx = sd * (PW / 2 + WL / 2);
    plane(2.1, 3.3, wT, cx, 2.7, -wing + 0.23);           // one tall arched window centred in each wing, mirrored
    box(WL + 0.2, 0.45, 0.35, cx, H - 0.6, -wing + 0.25, STONE);
    box(WL + 0.2, 0.3, 0.3, cx, 0.15, -wing + 0.2, STONE_DK);
    box(0.35, H - 0.9, 0.3, sd * (PW / 2 + WL - 0.1), (H - 0.9) / 2 + 0.3, -wing + 0.2, 0x8a4a33); // brick corner piers
  }
  // cupola on the roof behind the portico: square base, lantern with windows and a railing, cap and finial
  const cz = -6.5;
  box(3.4, 1.3, 3.4, 0, HT + 0.65, cz, 0xf4f3ef); box(3.7, 0.18, 3.7, 0, HT + 1.38, cz, 0xe8e6e0);
  box(2.3, 2.4, 2.3, 0, HT + 2.67, cz, 0xf6f6f3); const lw = lanternWin();
  for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.9), new THREE.MeshBasicMaterial({ map: lw })); const a = k * Math.PI / 2;
    m.position.set(Math.sin(a) * 1.16, HT + 2.7, cz + Math.cos(a) * 1.16); m.rotation.y = a; g.add(m); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, r = box(3.2, 0.06, 0.06, Math.sin(a) * 1.6 * flipU, HT + 2.1, cz + Math.cos(a) * 1.6, 0x2b2f34); r.position.x = Math.sin(a) * 1.6; r.rotation.y = a; }
  box(2.8, 0.25, 2.8, 0, HT + 4.0, cz, 0xe8e6e0); box(2.2, 0.7, 2.2, 0, HT + 4.45, cz, 0xf4f3ef);
  { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.4, 8), toon(0x9a9a9a)); f.position.set(0, HT + 5.5, cz); g.add(f); }
  // flagpole and flag on the plaza
  const fx = -0.8 * flipU, fz = 8.5;
  { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 14, 10), toon(0xf1f1ee)); p.position.set(fx, 7, fz); p.castShadow = true; g.add(p);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.4, 16), toon(0xe6e3dc)); base.position.set(fx, 0.2, fz); g.add(base);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.26, 8, 1), toon(0xffffff, { map: usFlag(), side: THREE.DoubleSide, noCache: true }));
    const pa = fl.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin((pa.getX(i) + 1.2) * 2.4) * 0.12 * (pa.getX(i) + 1.2) / 2.4); fl.geometry.computeVertexNormals();
    fl.position.set(fx + 1.25, 13.1, fz); g.add(fl); }
  scene.add(g); g.updateMatrixWorld(true);
  // keep the plaza open: no trees between the portico and Franklin
  for (const [lx, lz, r] of [[0, 7, 9], [-8, 10, 7], [8, 10, 7], [0, 17, 8]]) { const wp = new THREE.Vector3(lx, 0, lz).applyMatrix4(g.matrixWorld); (W.clearZones ||= []).push({ x: wp.x, z: wp.z, r }); }
  { const wp = new THREE.Vector3(fx, 0, fz).applyMatrix4(g.matrixWorld); addCircle(wp.x, wp.z, 0.5, 14); }
}
