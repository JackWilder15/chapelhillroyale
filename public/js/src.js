// The Student Recreation Center (user's photo): big blank brick masses with a dark glass curtain wall set into the
// entrance front, two hipped dark-metal canopies over the doors, a brick plaza with curved brick planter walls and
// black rails leading up to it, and old-campus lamp posts.
import { THREE, toon } from './core.js';
import { addPoly, addSeg, W } from './world.js';

export function buildSRC(scene, b, A, B) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L, nx = dz, nz = -dx; // outward = to the left of A->B (north)
  const g = new THREE.Group(); g.position.set(A[0], 0, A[1]); g.rotation.y = Math.atan2(nx, nz); scene.add(g);
  const sgn = Math.sign(Math.cos(g.rotation.y) * dx - Math.sin(g.rotation.y) * dz) || 1, X = s => s * sgn;
  const toW = (s, o) => [A[0] + dx * s + nx * o, A[1] + dz * s + nz * o];
  const bx = (s0, s1, y0, y1, z0, z1, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(X(s1) - X(s0)), y1 - y0, Math.abs(z1 - z0)), typeof m === 'number' ? toon(m) : m); me.position.set((X(s0) + X(s1)) / 2, (y0 + y1) / 2, (z0 + z1) / 2); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2630, roughness: 0.1, metalness: 0.55 }), metal = 0x4a5157, BRICK = 0x8f4a38, LIME = 0xd6cfc0;
  // dark glass curtain wall across the middle of the front, two storeys, with black mullions
  const hw = Math.min(9, L / 2 - 2.6), g0 = L / 2 - hw, g1 = L / 2 + hw, GH = 8.5;
  // the curtain wall stops at the two doorways (open, with clear glass door leaves you can see through), dark glass everywhere else
  const doors = [L / 2 - 4.6, L / 2 + 4.6], DH = 2.75;
  bx(g0, g1, DH, GH, 0.3, 0.38, glass);
  { let s0 = g0; for (const d of doors) { if (d - 1.3 > s0) bx(s0, d - 1.3, 0.05, DH, 0.3, 0.38, glass); s0 = d + 1.3; } if (g1 > s0) bx(s0, g1, 0.05, DH, 0.3, 0.38, glass); }
  { const clear = new THREE.MeshStandardMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, depthWrite: false });
    for (const d of doors) for (const sd of [-1, 1]) { const m = bx(d + sd * 1.25, d + sd * 0.08, 0.05, 2.6, 0.4, 0.43, clear); m.castShadow = false; m.renderOrder = 2; } } // clear glass door leaves in each doorway (walk-through, just glass to look at)
  for (let s = g0; s <= g1 + 0.01; s += 1.5) bx(s - 0.05, s + 0.05, 0.05, GH, 0.36, 0.48, 0x15191c);
  for (const y of [3.2, 5.9, GH]) bx(g0, g1, y - 0.05, y + 0.05, 0.36, 0.48, 0x15191c);
  // brick piers framing it, standing proud of the wall
  for (const s of [g0 - 1.2, g1 + 1.2]) bx(s - 1.2, s + 1.2, 0, b.h + 0.4, 0, 1.4, BRICK);
  // two hipped standing-seam canopies over the doors
  const seam = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); x.fillStyle = '#4a5157'; x.fillRect(0, 0, 64, 8); x.fillStyle = '#6b737a'; x.fillRect(0, 0, 3, 8); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(12, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const s of [L / 2 - 4.6, L / 2 + 4.6]) { const w = 7.2, d = 3.6, y = 3.4, rh = 1.6;
    const P = [[-w / 2, y, 0], [w / 2, y, 0], [w / 2, y, d], [-w / 2, y, d], [-w / 2 + d * 0.6, y + rh, d * 0.4], [w / 2 - d * 0.6, y + rh, d * 0.4]];
    const T = [[0, 4, 5], [0, 5, 1], [1, 5, 2], [2, 5, 4], [2, 4, 3], [3, 4, 0]], pos = [], uv = [];
    for (const t of T) for (const k of t) { pos.push(X(s) + P[k][0] * sgn, P[k][1], P[k][2]); uv.push((P[k][0] + w / 2) / w, P[k][1] - y); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: seam, roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide })); m.castShadow = true; g.add(m);
    bx(s - w / 2, s + w / 2, y - 0.55, y, d - 0.15, d, metal); bx(s - w / 2, s + w / 2, y - 0.55, y, 0, d, metal).scale.y = 0.15; // fascia + soffit
    addPoly([toW(s - w / 2, 0), toW(s + w / 2, 0), toW(s + w / 2, d), toW(s - w / 2, d)], y + rh, { y0: y - 0.55 });
    // glass double doors with a black frame (the doorway itself is open)
    bx(s - 1.3, s + 1.3, 2.6, 2.75, 0.38, 0.5, 0x15191c); for (const e of [-1.3, 1.3]) bx(s + e - 0.07, s + e + 0.07, 0, 2.75, 0.38, 0.5, 0x15191c); }
  { const [cx, cz] = toW(L / 2, 9); (W.clearZones ||= []).push({ x: cx, z: cz, r: 15 }); }
  // brick plaza in front, curved brick planter walls with stone caps either side of the walk, black rails, lamps
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), toon(0xa0543e, { polygonOffset: true, polygonOffsetFactor: -1 })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(X(L / 2), 0.03, 8); g.add(plaza);
  for (const sd of [-1, 1]) { const cx2 = L / 2 + sd * 8.5;
    for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 0.6 + (sd < 0 ? Math.PI * 0.4 : 0), a1 = ((k + 1) / 10) * Math.PI * 0.6 + (sd < 0 ? Math.PI * 0.4 : 0), r = 6;
      const p0 = [cx2 + Math.cos(a0) * r * -sd * -1, 6 + Math.sin(a0) * r], p1 = [cx2 + Math.cos(a1) * r * -sd * -1, 6 + Math.sin(a1) * r];
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), wall = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.9, 0.4), toon(BRICK)); wall.position.set(X((p0[0] + p1[0]) / 2), 0.45, (p0[1] + p1[1]) / 2); wall.rotation.y = -Math.atan2(p1[1] - p0[1], X(p1[0]) - X(p0[0])); wall.castShadow = true; g.add(wall);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.05, 0.1, 0.5), toon(LIME)); cap.position.copy(wall.position); cap.position.y = 0.95; cap.rotation.y = wall.rotation.y; g.add(cap);
      addSeg(...toW(p0[0], p0[1]), ...toW(p1[0], p1[1]), 0, 1.0, 0.4); }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4, 8), toon(0x1c1d20)); lamp.position.set(X(L / 2 + sd * 10.5), 2, 3.5); g.add(lamp);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.6, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c9 })); head.position.set(X(L / 2 + sd * 10.5), 4.25, 3.5); g.add(head); }
  for (const sd of [-1, 1]) bx(L / 2 + sd * 3 - 0.03, L / 2 + sd * 3 + 0.03, 0.9, 0.95, 12, 15.5, 0x1c1d20);
}
