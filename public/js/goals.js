// proper goals: white round posts and crossbar, a sloped rear frame on the ground, and netting (a fine see-through mesh)
// soccer: 7.32 m x 2.44 m. field hockey: 3.66 m x 2.14 m with the low dark backboard and sideboards.
// local frame: the mouth spans x, the net runs back along +z.
import { THREE, toon } from './core.js';

let _net = null;
function netMat() {
  if (_net) return _net;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3;
  x.beginPath(); for (let i = 0; i <= 64; i += 16) { x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); } x.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return _net = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.9 });
}
function net(w, h, rep) { const m = netMat().clone(); m.map = m.map.clone(); m.map.needsUpdate = true; m.map.repeat.set(w * rep, h * rep); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); }
function frame(Wd, H, D, r) {
  const g = new THREE.Group(), white = toon(0xf7f7f4, { roughness: 0.4 }), dark = toon(0xdcdcd8);
  const tube = (a, b, rr, m = white) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), c = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, L, 10), m); c.position.copy(a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.castShadow = true; g.add(c); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z), hw = Wd / 2;
  tube(V(-hw, 0, 0), V(-hw, H, 0), r); tube(V(hw, 0, 0), V(hw, H, 0), r); tube(V(-hw - r, H, 0), V(hw + r, H, 0), r); // posts + bar
  tube(V(-hw, 0, D), V(hw, 0, D), r * 0.6, dark); tube(V(-hw, 0, 0), V(-hw, 0, D), r * 0.6, dark); tube(V(hw, 0, 0), V(hw, 0, D), r * 0.6, dark); // ground frame
  tube(V(-hw, H, 0), V(-hw, H * 0.35, D), r * 0.5, dark); tube(V(hw, H, 0), V(hw, H * 0.35, D), r * 0.5, dark); tube(V(-hw, H * 0.35, D), V(-hw, 0, D), r * 0.5, dark); tube(V(hw, H * 0.35, D), V(hw, 0, D), r * 0.5, dark); // stays
  // netting: back (sloped from crossbar to the ground frame) and the two sides
  const slope = Math.hypot(D, H), back = net(Wd, slope, 3); back.position.set(0, H / 2, D / 2); back.rotation.x = -Math.atan2(D, H); g.add(back);
  for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(D, 0); sh.lineTo(0, H); sh.closePath(); const sg = new THREE.ShapeGeometry(sh); const uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 3);
    const m = new THREE.Mesh(sg, netMat()); m.rotation.y = -Math.PI / 2; m.position.set(s * hw, 0, 0); g.add(m); }
  return g;
}
export function soccerGoal() { return frame(7.32, 2.44, 2.0, 0.06); }
export function hockeyGoal() {
  const g = frame(3.66, 2.14, 1.2, 0.05), board = toon(0x2b2f35);
  const b = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.46, 0.05), board); b.position.set(0, 0.23, 1.2); g.add(b);
  for (const s of [-1, 1]) { const sb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 1.2), board); sb.position.set(s * 1.83, 0.23, 0.6); g.add(sb); }
  return g;
}
