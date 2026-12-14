// Morehead Planetarium's landmark pieces, added onto the mapped brick building: the big low copper dome with its ring
// of windows over the star theatre, the smaller tall copper dome on the east pavilion, the stone name band over the
// recessed centre of the north front, and the white colonnade along the ground floor below it.
import { THREE } from './core.js';
import { addPoly, addCircle, attachToRoof } from './world.js';

export function buildMorehead(scene, b) {
  // the building's own frame: u runs along the long front (east-ish), v points south (into the building from the front)
  const ux = 0.9044, uz = -0.4266, vx = 0.4266, vz = 0.9044, O = [46, -203], H = b.h;
  const W = (u, v) => [O[0] + u * ux + v * vx, O[1] + u * uz + v * vz];
  const g = new THREE.Group(); g.position.set(O[0], 0, O[1]); g.rotation.y = -Math.atan2(uz, ux); scene.add(g); // local x = u, local z = v
  const copper = new THREE.MeshStandardMaterial({ color: 0x7fa898, roughness: 0.55, metalness: 0.25 }), stone = new THREE.MeshStandardMaterial({ color: 0xeee8da, roughness: 0.8 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x2c3e4c, roughness: 0.2, metalness: 0.4 }), white = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.7 });
  const put = (geo, m, x, y, z) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; g.add(me); return me; };

  const R0 = g.children.length;
  // big planetarium dome: stone base ring, glazed drum with white mullions, cornice, then a low copper dome
  { const cu = -5.5, cv = 1.5, r = 10.2;
    put(new THREE.CylinderGeometry(r + 0.4, r + 0.4, 0.8, 48), stone, cu, H + 0.4, cv);
    put(new THREE.CylinderGeometry(r, r, 1.8, 48, 1, true), glass, cu, H + 1.7, cv).material.side = THREE.DoubleSide;
    for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; put(new THREE.BoxGeometry(0.22, 1.8, 0.22), white, cu + Math.cos(a) * r, H + 1.7, cv + Math.sin(a) * r); }
    put(new THREE.CylinderGeometry(r + 0.5, r + 0.3, 0.55, 48), stone, cu, H + 2.85, cv);
    const d = put(new THREE.SphereGeometry(r * 1.25, 48, 16, 0, Math.PI * 2, 0, 0.64), copper, cu, H + 3.1 - r * 1.25 * Math.cos(0.64), cv); d.scale.y = 0.85;
    put(new THREE.CylinderGeometry(0.9, 1.1, 0.5, 20), copper, cu, H + 3.1 + r * 1.25 * (1 - Math.cos(0.64)) * 0.85 - 0.1, cv);
    const ring = [...Array(12)].map((_, i) => { const a = i / 12 * Math.PI * 2; return W(cu + Math.cos(a) * (r + 0.4), cv + Math.sin(a) * (r + 0.4)); });
    addPoly(ring, H + 3.1, { y0: H }); }
  // smaller, taller dome over the east pavilion: white drum with small windows, a near-hemisphere of copper and a finial
  { const cu = 23.5, cv = 1, r = 4.6;
    put(new THREE.CylinderGeometry(r + 0.3, r + 0.3, 1.6, 32), stone, cu, H + 0.8, cv);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; const w = put(new THREE.BoxGeometry(0.9, 0.8, 0.1), glass, cu + Math.cos(a) * (r + 0.33), H + 0.85, cv + Math.sin(a) * (r + 0.33)); w.rotation.y = -a + Math.PI / 2; }
    put(new THREE.CylinderGeometry(r + 0.55, r + 0.45, 0.35, 32), stone, cu, H + 1.75, cv);
    put(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), copper, cu, H + 1.9, cv);
    put(new THREE.CylinderGeometry(0.06, 0.12, 1.2, 8), copper, cu, H + 1.9 + r + 0.5, cv);
    const ring = [...Array(10)].map((_, i) => { const a = i / 10 * Math.PI * 2; return W(cu + Math.cos(a) * (r + 0.3), cv + Math.sin(a) * (r + 0.3)); });
    addPoly(ring, H + 1.9, { y0: H }); }
  attachToRoof(b, g.children.slice(R0));
  // name band: a long stone panel on the recessed centre of the north front, engraved MOREHEAD PLANETARIUM
  { const c = document.createElement('canvas'); c.width = 2048; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = '#ece5d4'; x.fillRect(0, 0, 2048, 160); x.strokeStyle = '#cfc6b2'; x.lineWidth = 8; x.strokeRect(10, 10, 2028, 140);
    x.font = '600 92px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '14px';
    x.fillStyle = '#9c927e'; x.fillText('MOREHEAD PLANETARIUM', 1026, 86); x.fillStyle = '#6e6656'; x.fillText('MOREHEAD PLANETARIUM', 1024, 83);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    put(new THREE.BoxGeometry(14.4, 1.3, 0.25), stone, -5.3, H - 4.3, -11.15);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.1), new THREE.MeshBasicMaterial({ map: t })); p.position.set(-5.3, H - 4.3, -11.29); p.rotation.y = Math.PI; g.add(p); }
  // colonnade along the ground floor of the recessed centre, carrying a white entablature
  { const v = -12.9, y1 = 4.2;
    for (let u = -16; u <= 5.2; u += 3.0) { put(new THREE.CylinderGeometry(0.28, 0.32, y1, 16), white, u, y1 / 2, v); put(new THREE.BoxGeometry(0.8, 0.25, 0.8), white, u, 0.12, v); put(new THREE.BoxGeometry(0.75, 0.25, 0.75), white, u, y1 - 0.12, v); addCircle(...W(u, v), 0.3, y1); }
    put(new THREE.BoxGeometry(22.2, 0.7, 2.4), white, -5.4, y1 + 0.35, v + 0.95); addPoly([W(-16.6, v - 0.3), W(5.8, v - 0.3), W(5.8, -11), W(-16.6, -11)], y1 + 0.7, { y0: y1 });
    put(new THREE.BoxGeometry(22.2, 0.12, 2.3), new THREE.MeshStandardMaterial({ color: 0xbdb6a8 }), -5.4, 0.06, v + 0.95); }
}
