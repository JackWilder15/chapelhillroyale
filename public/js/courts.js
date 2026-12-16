// Hinton James outdoor courts, from the user's aerial photo: a full asphalt basketball court with two hoops on the
// building's west side, and a sand volleyball court right beside it.
import { THREE, toon } from './core.js';
import { addCircle } from './world.js';
import { buildVolleyball } from './fields2.js';

function courtTex(L, Wd) {
  const s = 24, c = document.createElement('canvas'); c.width = Math.round(L * s); c.height = Math.round(Wd * s); const x = c.getContext('2d');
  x.fillStyle = '#5d6166'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 4000; i++) { x.fillStyle = ['#565a5f', '#64686d', '#5a5e63'][i % 3]; x.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2); } // asphalt grain
  const m = 1.0 * s, X = v => v * s, w = c.width, h = c.height, cy = h / 2;
  x.strokeStyle = '#f2f2ee'; x.lineWidth = 0.08 * s;
  x.strokeRect(m, m, w - 2 * m, h - 2 * m);                                    // boundary
  x.beginPath(); x.moveTo(w / 2, m); x.lineTo(w / 2, h - m); x.stroke();      // half-court line
  x.beginPath(); x.arc(w / 2, cy, X(1.8), 0, 7); x.stroke();                   // centre circle
  for (const sd of [0, 1]) { const bx = sd ? w - m : m, dir = sd ? -1 : 1;
    x.strokeRect(sd ? bx - X(5.8) : bx, cy - X(2.45), X(5.8), X(4.9));       // the key
    x.beginPath(); x.arc(bx + dir * X(5.8), cy, X(1.8), 0, 7); x.stroke();    // free-throw circle
    x.beginPath(); const r = X(6.75); x.arc(bx + dir * X(1.6), cy, r, sd ? Math.PI / 2 + 0.33 : -Math.PI / 2 + 0.33 * 0, sd ? Math.PI * 1.5 - 0.33 : Math.PI / 2, false); // three-point arc
    if (!sd) { x.beginPath(); x.arc(bx + X(1.6), cy, r, -1.2, 1.2); }
    else { x.beginPath(); x.arc(bx - X(1.6), cy, r, Math.PI - 1.2, Math.PI + 1.2); }
    x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function basketball(scene, cx, cz, ang, L = 26, Wd = 15) {
  const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = -ang; scene.add(g); // local x = along the court
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(L, Wd), new THREE.MeshStandardMaterial({ map: courtTex(L, Wd), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  slab.rotation.x = -Math.PI / 2; slab.position.y = 0.06; slab.receiveShadow = true; g.add(slab);
  const pole = toon(0x2f3438), board = toon(0xf6f6f3), rimM = toon(0xff6a1a);
  for (const sd of [-1, 1]) {
    const px = sd * (L / 2 - 0.2);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 10), pole); p.position.set(px, 1.8, 0); p.castShadow = true; g.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.1), pole); arm.position.set(px - sd * 0.65, 3.35, 0); g.add(arm);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 1.8), board); bd.position.set(px - sd * 1.3, 3.4, 0); bd.castShadow = true; g.add(bd);
    const sq = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.6), toon(0xd94a2a)); sq.position.set(px - sd * 1.3, 3.22, 0); g.add(sq);
    const sqIn = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.33, 0.48), board); sqIn.position.set(px - sd * 1.3, 3.24, 0); g.add(sqIn);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.025, 6, 18), rimM); rim.rotation.x = Math.PI / 2; rim.position.set(px - sd * 1.56, 3.05, 0); g.add(rim);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 })); net.position.set(px - sd * 1.56, 2.84, 0); g.add(net);
    const wp = new THREE.Vector3(px, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), -ang); addCircle(cx + wp.x, cz + wp.z, 0.14, 3.6);
  }
}

export function buildHintonCourts(scene) {
  basketball(scene, 666, 1096, 15 * Math.PI / 180);
  const a = 15 * Math.PI / 180, ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux, cx = 656, cz = 1108, l = 9, w = 4.5;
  buildVolleyball(scene, [[[cx - ux * l - vx * w, cz - uz * l - vz * w], [cx + ux * l - vx * w, cz + uz * l - vz * w], [cx + ux * l + vx * w, cz + uz * l + vz * w], [cx - ux * l + vx * w, cz - uz * l + vz * w]]]);
}
