// the science labs on South Road, from the user's street photos: Kenan Labs, a nine-storey board-formed concrete tower with
// deep vertical fins and a crown of silver exhaust stacks; Morehead Labs, six storeys of the same raw concrete with taller stair
// towers; Caudill Labs, red brick with a slate-grey hipped roof
import { THREE, toon } from './core.js';
import { addPoly } from './world.js';
import { hipRoofPoly } from './southcampus.js';

let boardTex = null;
function concreteMat() {
  if (!boardTex) { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#d2cec4'; x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 128; i += 8) { const v = 196 + ((i * 37) % 23); x.fillStyle = `rgb(${v},${v - 3},${v - 10})`; x.fillRect(i, 0, 7, 256); x.fillStyle = 'rgba(80,78,72,0.25)'; x.fillRect(i + 7, 0, 1, 256); } // vertical board marks
    x.fillStyle = 'rgba(90,88,80,0.35)'; x.fillRect(0, 0, 128, 3);
    boardTex = new THREE.CanvasTexture(c); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.wrapS = boardTex.wrapT = THREE.RepeatWrapping; }
  return new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.95 });
}
const outward = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } return a > 0 ? -1 : 1; };

function concreteLab(scene, b, { finStep = 5.5, stacks = 8, towers = false } = {}) {
  const P = b.p, sg = outward(P), mat = concreteMat(), h = b.h, doors = b.e || [];
  const box = (w, hh, d, x, y, z, ry, m = mat) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); me.position.set(x, y, z); me.rotation.y = ry; me.castShadow = me.receiveShadow = true; scene.add(me); return me; };
  for (let i = 0; i < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, bz - az); if (L < 4) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L, nx = dz * sg, nz = -dx * sg, ry = Math.atan2(-dz, dx);
    box(L + 0.3, 1.3, 0.5, (ax + bx) / 2 + nx * 0.2, h - 0.2, (az + bz) / 2 + nz * 0.2, ry); // deep concrete parapet band
    if (L < 7) continue; const n = Math.max(1, Math.round(L / finStep));
    for (let k = 1; k < n; k++) { const s = (k / n) * L, x = ax + dx * s, z = az + dz * s; if (doors.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < 2.6)) continue;
      box(0.7, h, 0.6, x + nx * 0.3, h / 2, z + nz * 0.3, ry); } } // full-height fins
  let cx = 0, cz = 0; P.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= P.length; cz /= P.length;
  const ph = box(7, 4, 5, cx, h + 2, cz, 0); addPoly([[cx - 3.5, cz - 2.5], [cx + 3.5, cz - 2.5], [cx + 3.5, cz + 2.5], [cx - 3.5, cz + 2.5]], h + 4, { y0: h }); void ph; // mechanical penthouse
  const steel = toon(0xd9dde0, { metalness: 0.5, roughness: 0.35 });
  for (let k = 0; k < stacks; k++) { const t = (k + 0.5) / stacks - 0.5, x = cx + t * 13, z = cz + 3.8, sh = 4.5 + (k % 3) * 1.2; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, sh, 10), steel); c.position.set(x, h + sh / 2, z); c.castShadow = true; scene.add(c); }
  for (const z of [cz - 3.8]) for (const x of [cx - 4, cx + 4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 14), steel); c.position.set(x, h + 1.1, z); scene.add(c); } // fan housings
  if (towers) { let far = [0, -1]; P.forEach((q, i) => { const d = Math.hypot(q[0] - cx, q[1] - cz); if (d > far[0]) far = [d, i]; });
    const q = P[far[1]], tx = q[0] + (cx - q[0]) * 0.12, tz = q[1] + (cz - q[1]) * 0.12; box(5, h + 4, 5, tx, (h + 4) / 2, tz, 0); addPoly([[tx - 2.5, tz - 2.5], [tx + 2.5, tz - 2.5], [tx + 2.5, tz + 2.5], [tx - 2.5, tz + 2.5]], h + 4, {}); } // a stair tower standing above the roof
}

export function buildLabs(scene, map) {
  const f = n => map.buildings.find(b => b.n === n);
  const kl = f('William Rand Kenan Junior Laboratory'); if (kl) concreteLab(scene, kl, { finStep: 4.8, stacks: 12 });
  const ml = f('Morehead Laboratory'); if (ml) concreteLab(scene, ml, { finStep: 6.5, stacks: 4, towers: true });
  const cl = f('W. Lowry and Susan S. Caudill Labs'); if (cl) hipRoofPoly(scene, cl, { over: 0.7, inset: 5, rise: 4.2, color: 0x5f6873, brackets: false });
}
