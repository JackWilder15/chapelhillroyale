// Loudermilk Center for Excellence (user's photo): red brick in three bands. A ground storey of small square windows,
// a tall arcade of round arches (some glazed with big multi-pane windows, the rest blind brick) over a stone belt, a
// stone name plaque, and an attic row of small square windows under a flat stone coping.
import { THREE, toon } from './core.js';
import { addRealWindow } from './world.js';

export function buildLoudermilk(scene, map) {
  const b = map.buildings.find(q => q.n === 'Loudermilk Center for Excellence'); if (!b) return;
  const P = b.p, H = b.h; let cx = 0, cz = 0; P.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= P.length; cz /= P.length;
  const brick = toon(0xa2523c), brickD = toon(0x7f3d2c), stone = toon(0xe3dccd), g = new THREE.Group(); scene.add(g);
  const plaqueTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e3dccd'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#5b5446'; x.font = '600 26px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('L O U D E R M I L K   C E N T E R', 256, 33); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  let plaqued = false;
  for (let i = 0; i < P.length; i++) { const A = P[i], B = P[(i + 1) % P.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 20) continue; // the two long fronts
    const dx = (B[0] - A[0]) / L, dz = (B[1] - A[1]) / L; let nx = -dz, nz = dx; if (nx * ((A[0] + B[0]) / 2 - cx) + nz * ((A[1] + B[1]) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
    const at = (s, o) => [A[0] + dx * s + nx * (o + 0.2), A[1] + dz * s + nz * (o + 0.2)], ry = Math.atan2(nx, nz);
    const put = (m, s, y, o) => { const [x, z] = at(s, o); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; g.add(m); return m; };
    const box = (w, h, d, mat, s, y, o) => put(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), s, y, o);
    box(L + 0.4, 0.35, 0.3, stone, L / 2, 4.1, 0.12);           // stone belt under the arcade
    box(L + 0.4, 0.3, 0.3, stone, L / 2, H - 2.9, 0.12);        // belt over the arcade
    box(L + 0.6, 0.45, 0.4, stone, L / 2, H + 0.05, 0.15);      // coping
    const win = (s, y0, y1, w) => { const [ax, az] = at(s - w / 2, 0.02), [bx, bz] = at(s + w / 2, 0.02); addRealWindow(scene, ax, az, bx, bz, y0, y1, { frame: 0xe9e4d8, backing: true, nx, nz }); };
    // ground storey and attic: rows of small square windows
    const n1 = Math.floor((L - 3) / 3.4); for (let k = 0; k < n1; k++) { const s = (L - (n1 - 1) * 3.4) / 2 + k * 3.4; win(s, 1.3, 2.5, 1.0); }
    const n3 = Math.floor((L - 2) / 2.8); for (let k = 0; k < n3; k++) { const s = (L - (n3 - 1) * 2.8) / 2 + k * 2.8; win(s, H - 2.2, H - 1.2, 0.9); }
    // arcade: round arches, alternating glazed and blind
    const AW = 4.2, gap = 1.3, step = AW + gap, na = Math.floor((L - 1) / step), s0 = (L - (na - 1) * step) / 2, y0 = 4.4, yS = H - 3.2 - AW / 2; // spring line
    for (let k = 0; k < na; k++) { const s = s0 + k * step;
      const ring = new THREE.Shape(); ring.moveTo(-AW / 2 - 0.35, y0); ring.lineTo(-AW / 2 - 0.35, yS); ring.absarc(0, yS, AW / 2 + 0.35, Math.PI, 0, true); ring.lineTo(AW / 2 + 0.35, y0); ring.lineTo(AW / 2, y0); ring.lineTo(AW / 2, yS); ring.absarc(0, yS, AW / 2, 0, Math.PI, false); ring.lineTo(-AW / 2, y0); ring.closePath();
      const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.3, bevelEnabled: false, curveSegments: 18 }); const rm = put(new THREE.Mesh(rg, brick), s, 0, 0.0);
      const inner = new THREE.Shape(); inner.moveTo(-AW / 2, y0); inner.lineTo(AW / 2, y0); inner.lineTo(AW / 2, yS); inner.absarc(0, yS, AW / 2, 0, Math.PI, false); inner.closePath();
      put(new THREE.Mesh(new THREE.ShapeGeometry(inner, 18), brickD), s, 0, 0.02); // the recess
      if (k % 2 === 0) { win(s, y0 + 0.5, yS + 0.2, AW - 0.9); // a big glazed opening in this arch, with a stone sill
        box(AW - 0.5, 0.18, 0.4, stone, s, y0 + 0.4, 0.15); }
      void rm; }
    if (!plaqued && L > 40) { plaqued = true; const pl = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 0.8), new THREE.MeshBasicMaterial({ map: plaqueTex })); put(pl, L / 2, H - 2.4, 0.3); }
  }
}
