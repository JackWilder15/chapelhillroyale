// The bus shelter on South Columbia Street, in front of Abernathy Hall: a long open-fronted shelter on slim grey posts
// under a flat canopy, its back made of glass panels painted with cheerful doodles, benches inside, a blue newspaper box at one end.
// (The doodles are our own: simple faces, stars, hearts and squiggles in thick black lines with a few bright fills.)
import { THREE, toon, textTexture } from './core.js';
import { addSeg, addCircle, addSlab } from './world.js';

let muralTex = null;
function doodleTexture() {
  if (muralTex) return muralTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#eef6f8'; x.fillRect(0, 0, 1024, 256);
  const fills = ['#e2483d', '#f39a2b', '#3fa34d', '#2f7fd1', '#f2c830', '#8a5cc7'];
  x.lineWidth = 6; x.strokeStyle = '#151515'; x.lineCap = x.lineJoin = 'round';
  try { for (let i = 0; i < 34; i++) {
    const cx = r() * 1024, cy = 30 + r() * 196, s = 18 + r() * 30, k = Math.floor(r() * 5), fill = r() < 0.35 ? fills[Math.floor(r() * fills.length)] : null;
    x.beginPath();
    if (k === 0) { x.arc(cx, cy, s, 0, Math.PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } x.stroke(); // a smiling face
      x.beginPath(); x.arc(cx - s * 0.35, cy - s * 0.2, 3, 0, 6.3); x.arc(cx + s * 0.35, cy - s * 0.2, 3, 0, 6.3); x.fillStyle = '#151515'; x.fill();
      x.beginPath(); x.arc(cx, cy + s * 0.05, s * 0.5, 0.2, Math.PI - 0.2); x.stroke(); }
    else if (k === 1) { for (let j = 0; j <= 10; j++) { const a = j / 10 * Math.PI * 2 - Math.PI / 2, rr = j % 2 ? s * 0.45 : s; j ? x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
      x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } x.stroke(); } // a star
    else if (k === 2) { x.moveTo(cx, cy + s * 0.7); x.bezierCurveTo(cx - s * 1.3, cy - s * 0.2, cx - s * 0.5, cy - s * 1.1, cx, cy - s * 0.35); x.bezierCurveTo(cx + s * 0.5, cy - s * 1.1, cx + s * 1.3, cy - s * 0.2, cx, cy + s * 0.7);
      if (fill) { x.fillStyle = fill; x.fill(); } x.stroke(); } // a heart
    else if (k === 3) { x.moveTo(cx - s * 1.4, cy); for (let j = 1; j <= 8; j++) x.quadraticCurveTo(cx - s * 1.4 + (j - 0.5) * s * 0.35, cy + (j % 2 ? -s * 0.5 : s * 0.5), cx - s * 1.4 + j * s * 0.35, cy); x.stroke(); } // a squiggle
    else { x.moveTo(cx, cy - s); x.lineTo(cx, cy + s); x.moveTo(cx - s * 0.8, cy - s * 0.2); x.lineTo(cx, cy - s * 0.6); x.lineTo(cx + s * 0.8, cy - s * 0.2); // a little stick figure, arms up
      x.moveTo(cx - s * 0.6, cy + s * 1.5); x.lineTo(cx, cy + s); x.lineTo(cx + s * 0.6, cy + s * 1.5); x.stroke(); x.beginPath(); x.arc(cx, cy - s * 1.25, s * 0.35, 0, 6.3); if (fill) { x.fillStyle = fill; x.fill(); } x.stroke(); }
  }
  } catch (e) { /* (no real canvas, e.g. on the server) */ }
  muralTex = new THREE.CanvasTexture(c); muralTex.colorSpace = THREE.SRGBColorSpace; muralTex.anisotropy = 4; return muralTex;
}

/* A, B: the two ends of the shelter's long axis; road: a point on the road (the open side faces it) */
export function buildBusShelter(scene, A, B, road) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
  let nx = -uz, nz = ux; if ((road[0] - mx) * nx + (road[1] - mz) * nz < 0) { nx = -nx; nz = -nz; } // n points to the road (the open front)
  const g = new THREE.Group(); g.position.set(mx, 0, mz); g.rotation.y = Math.atan2(nx, nz); // local x along the shelter, +z toward the road
  const D = 1.7, H = 2.6, METAL = 0x8c939a, DARK = 0x5b6168;
  const box = (w, h, d, c, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || toon(c)); m.position.set(x, y, z); g.add(m); return m; };
  const toW = (lx, lz) => [mx + lx * nz + lz * nx, mz - lx * nx + lz * nz];
  const bays = Math.max(3, Math.round(L / 1.55)), bw = L / bays;
  // posts: a back row and a front row, with the canopy on top
  for (let k = 0; k <= bays; k++) { const x = -L / 2 + k * bw;
    for (const z of [-D / 2, D / 2 - 0.15]) { box(0.1, H, 0.1, METAL, x, H / 2, z); const [wx, wz] = toW(x, z); addCircle(wx, wz, 0.09, H); } }
  box(L + 0.5, 0.12, D + 0.7, DARK, 0, H + 0.06, 0.15); box(L + 0.5, 0.18, 0.08, METAL, 0, H - 0.02, D / 2 + 0.48); // the canopy and its front lip
  for (let k = 0; k < bays; k++) box(0.06, 0.12, D + 0.5, METAL, -L / 2 + (k + 0.5) * bw, H + 0.16, 0.15); // ribs over the canopy
  { const c = [toW(-L / 2 - 0.25, -D / 2 - 0.2), toW(L / 2 + 0.25, -D / 2 - 0.2), toW(L / 2 + 0.25, D / 2 + 0.5), toW(-L / 2 - 0.25, D / 2 + 0.5)]; addSlab(c, [], H + 0.12); } // stand on the roof
  // painted glass panels along the back, and short ones at each end; a solid wall to bump against
  const tex = doodleTexture();
  for (let k = 0; k < bays; k++) { const x = -L / 2 + (k + 0.5) * bw, m = new THREE.MeshStandardMaterial({ map: tex.clone(), roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.94 });
    m.map.needsUpdate = true; m.map.repeat.set(1 / bays, 1); m.map.offset.set(k / bays, 0); box(bw - 0.08, 1.35, 0.04, 0, x, 1.25, -D / 2, m); }
  for (const s of [-1, 1]) { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, transparent: true, opacity: 0.94 }); const p = box(0.04, 1.35, D * 0.6, 0, s * L / 2, 1.25, -D * 0.2, m); }
  { const [ax, az] = toW(-L / 2, -D / 2), [bx, bz] = toW(L / 2, -D / 2); addSeg(ax, az, bx, bz, 0, 2.0, 0.08); }
  for (const s of [-1, 1]) { const [ax, az] = toW(s * L / 2, -D / 2), [bx, bz] = toW(s * L / 2, D * 0.1); addSeg(ax, az, bx, bz, 0, 2.0, 0.05); }
  // benches: slatted seats on metal legs, one per pair of bays
  for (let k = 0; k + 1 < bays; k += 2) { const x = -L / 2 + (k + 1) * bw;
    for (let j = 0; j < 3; j++) box(bw * 1.5, 0.05, 0.12, 0x9aa1a8, x, 0.48, -D / 2 + 0.25 + j * 0.15);
    for (const e of [-1, 1]) box(0.06, 0.46, 0.45, DARK, x + e * bw * 0.7, 0.23, -D / 2 + 0.4); }
  // the blue newspaper box at the end nearest the walk, its name in plain serif type
  { const bx = -L / 2 - 0.8, bz = D / 2 - 0.1; box(0.55, 1.05, 0.5, 0x2e6fb0, bx, 0.62, bz); box(0.6, 0.06, 0.55, 0x255c93, bx, 1.17, bz); box(0.08, 0.1, 0.4, 0x333333, bx - 0.15, 0.05, bz); box(0.08, 0.1, 0.4, 0x333333, bx + 0.15, 0.05, bz);
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ map: textTexture('The Daily Tar Heel', { font: 'italic 700 40px Georgia, "Times New Roman", serif', w: 384, h: 96, color: '#ffffff', bg: 'rgba(0,0,0,0)' }), transparent: true }));
    t.position.set(bx, 0.95, bz + 0.26); g.add(t); const [wx, wz] = toW(bx, bz); addCircle(wx, wz, 0.35, 1.2); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  scene.add(g); return g;
}
