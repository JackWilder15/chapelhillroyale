// The Morehead Planetarium sundial: a big granite dial in the courtyard circle, a bronze gnomon whose edge rises
// toward true north at Chapel Hill's latitude, an engraved ring of numerals, and rose beds around it.
import { THREE } from './core.js';
import { W, addPoly, addSeg } from './world.js';

const R = 6.4, H = 0.45, LAT = 35.9 * Math.PI / 180;

function dialTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), m = S / 2, k = m / R;
  x.fillStyle = '#c3c2bd'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { const v = 170 + Math.random() * 50 | 0; x.fillStyle = `rgba(${v},${v},${v - 4},.35)`; x.fillRect(Math.random() * S, Math.random() * S, 2, 2); } // speckled granite
  x.strokeStyle = '#3b3d40'; x.lineWidth = 5; for (const r of [6.15, 5.25]) { x.beginPath(); x.arc(m, m, r * k, 0, 7); x.stroke(); }
  x.lineWidth = 2.5; x.beginPath(); x.arc(m, m, 2.6 * k, 0, 7); x.stroke();
  // hour lines fan out from the centre on the south half (noon points due south, away from the gnomon tip)
  x.fillStyle = '#2f3134'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const NUM = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  for (let h = 0; h <= 12; h++) {
    const hourAng = (h - 6) * 15 * Math.PI / 180, a = Math.atan(Math.sin(LAT) * Math.tan(hourAng)) + (Math.abs(h - 6) > 6 ? Math.PI : 0);
    const dir = h === 0 ? -Math.PI / 2 : h === 12 ? Math.PI / 2 : a; /* angle from south, clockwise seen from above */
    const sx = Math.sin(dir), sz = Math.cos(dir);
    x.beginPath(); x.moveTo(m + sx * 0.5 * k, m + sz * 0.5 * k); x.lineTo(m + sx * 5.25 * k, m + sz * 5.25 * k); x.stroke();
    x.save(); x.translate(m + sx * 4.6 * k, m + sz * 4.6 * k); x.rotate(-dir); x.fillText(NUM[h], 0, 0); x.restore();
  }
  // the engraved motto running round the rim band
  const txt = "IT'S ALWAYS MORNING SOMEWHERE IN THE WORLD  •  ";
  x.font = 'bold 30px Georgia, serif'; const r = 5.7 * k, step = 0.0315 * Math.PI * 2;
  for (let i = 0, a = Math.PI * 0.12; i < txt.length * 2 && a < Math.PI * 0.12 + Math.PI * 2 - step; i++, a += step) {
    x.save(); x.translate(m + Math.sin(a) * r, m + Math.cos(a) * r); x.rotate(-a + Math.PI); x.fillText(txt[i % txt.length], 0, 0); x.restore();
  }
  // compass star at the foot of the gnomon
  x.fillStyle = '#4a4c50'; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = (i % 2 ? 0.25 : 0.75) * k; x.lineTo(m + Math.sin(a) * rr, m + Math.cos(a) * rr); } x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildSundial(scene, map) {
  const ring = map.roads.find(r => r.t === 'footway' && r.p.length >= 20 && (() => { const n = r.p.length; let x = 0, z = 0; r.p.forEach(q => { x += q[0]; z += q[1]; }); x /= n; z /= n; return Math.hypot(x - 3.2, z + 261.9) < 3; })());
  let cx = 3.2, cz = -261.9; if (ring) { cx = 0; cz = 0; ring.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= ring.p.length; cz /= ring.p.length; }
  const g = new THREE.Group(); g.position.set(cx, 0, cz);
  // granite drum: cut-stone side, engraved top
  const side = new THREE.MeshStandardMaterial({ color: 0xa9a8a3, roughness: 0.85 }), top = new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.8 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.08, H, 64), [side, top, side]); drum.position.y = H / 2; drum.rotation.y = Math.PI; drum.receiveShadow = drum.castShadow = true; g.add(drum);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const j = new THREE.Mesh(new THREE.BoxGeometry(0.02, H - 0.02, 0.05), new THREE.MeshStandardMaterial({ color: 0x8e8d88 })); j.position.set(Math.sin(a) * (R + 0.05), H / 2, Math.cos(a) * (R + 0.05)); j.rotation.y = a; g.add(j); } // stone joints
  // bronze gnomon: its top edge starts at the dial centre and climbs toward the north (-z) at the latitude angle
  const tn = Math.tan(LAT), sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.lineTo(3.8, 0); sh.quadraticCurveTo(3.1, 0.9, 3.45, 1.95); sh.lineTo(9.4, 9.4 * tn); sh.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 }); geo.translate(0, 0, -0.11);
  const bronze = new THREE.MeshStandardMaterial({ color: 0xb8913a, metalness: 0.65, roughness: 0.32 });
  const gn = new THREE.Mesh(geo, bronze); gn.rotation.y = Math.PI / 2; gn.position.y = H; gn.castShadow = gn.receiveShadow = true; g.add(gn); // local +x -> world -z (north)
  { const med = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0x8a6a26, metalness: 0.7, roughness: 0.3 })); med.rotation.z = Math.PI / 2; med.position.set(0, H + 0.95, -2.75); g.add(med);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 20), new THREE.MeshStandardMaterial({ color: 0x2b2a26, roughness: 0.4 })); glass.rotation.z = Math.PI / 2; glass.position.copy(med.position); g.add(glass); } // hourglass medallion
  // rose beds just outside the dial, with gaps for the four brick walks
  const leaf = new THREE.MeshStandardMaterial({ color: 0x3f6b2e, roughness: 0.9 }), cols = [0xd94a64, 0xe86a8a, 0xf2c94c, 0xf5f0e6, 0xc8323c].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const bush = new THREE.SphereGeometry(0.55, 10, 8), bloom = new THREE.SphereGeometry(0.1, 6, 5), mulch = new THREE.MeshStandardMaterial({ color: 0x5a3e2b, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }), mulchG = new THREE.CircleGeometry(0.85, 12);
  for (const rr of [9.2, 11]) for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2 + (rr > 10 ? 0.07 : 0); { const d = a % (Math.PI / 2); if (Math.min(d, Math.PI / 2 - d) * rr < 1.6) continue; } // gaps for the four walks
    const bx = Math.sin(a) * rr, bz = Math.cos(a) * rr;
    { const mm = new THREE.Mesh(mulchG, mulch); mm.rotation.x = -Math.PI / 2; mm.position.set(bx, 0.03, bz); g.add(mm); }
    const b = new THREE.Mesh(bush, leaf); b.position.set(bx, 0.42, bz); b.scale.set(1, 0.8, 1); b.castShadow = true; g.add(b);
    const cm = cols[(i * 7 + (rr > 10 ? 3 : 0)) % cols.length]; for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(bloom, cm); const t = k / 6 * Math.PI * 2; f.position.set(bx + Math.cos(t) * 0.42, 0.6 + (k % 2) * 0.2, bz + Math.sin(t) * 0.42); g.add(f); }
  }
  scene.add(g);
  // you can hop up onto the dial; the bronze web is solid
  addPoly([...Array(32)].map((_, i) => { const a = i / 32 * Math.PI * 2; return [cx + Math.cos(a) * (R + 0.05), cz + Math.sin(a) * (R + 0.05)]; }), H, { name: 'sundial' }); /* a standable solid, not a trunk collider */
  addSeg(cx, cz, cx, cz - 3.8, H, H + 2.6, 0.3);
  (W.clearZones ||= []).push({ x: cx, z: cz, r: 13 });
  W.sundial = { x: cx, z: cz };
}
