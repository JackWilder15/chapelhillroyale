// Wall art in the game's own look: real game models (characters, the Old Well) rendered offscreen with the
// same toon materials + outlines, then finished on a 2D canvas as framed classroom paintings or dorm posters.
import { THREE, CAROLINA, NAVY } from './core.js';
import { makeCharacter, itemModel } from './actors.js';
import { oldWellModel } from './world.js';

const INK = 0x15171c;
const RAMP = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const T = c => new THREE.MeshToonMaterial({ color: c, gradientMap: RAMP });
const LINE = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
// outline shell, same trick as the characters: a slightly larger back-faced copy in ink
function ink(m, s = 1.06) { const o = new THREE.Mesh(m.geometry, LINE); o.scale.setScalar(s); m.add(o); return m; }
function mesh(geo, col, x = 0, y = 0, z = 0, parent, line = 1.06) { const m = new THREE.Mesh(geo, typeof col === 'number' ? T(col) : col); m.position.set(x, y, z); if (line) ink(m, line); parent?.add(m); return m; }

let R = null;
function renderer() { if (!R) { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.outputColorSpace = THREE.SRGBColorSpace; } return R; }
export function disposeArt() { if (R) { R.dispose(); R.forceContextLoss?.(); R = null; } }
function shoot(scene, cam, w, h) {
  if (globalThis.HEADLESS) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } // game server: no pictures
  const r = renderer(); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); r.render(scene, cam);
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(r.domElement, 0, 0); return c;
}
function stage(sky, ground, sun = [6, 10, -6], sunC = 0xffffff, hemi = 1.9) {
  const s = new THREE.Scene(); s.background = new THREE.Color(sky);
  s.add(new THREE.HemisphereLight(0xffffff, 0x556677, hemi)); const d = new THREE.DirectionalLight(sunC, 1.7); d.position.set(...sun); s.add(d);
  if (ground != null) { const g = new THREE.Mesh(new THREE.CircleGeometry(80, 48), T(ground)); g.rotation.x = -Math.PI / 2; s.add(g); }
  return s;
}
function skyGrad(scene, top, bot) { // painted gradient sky as the background
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
// scenery pieces in the game style
function cloud(s, x, y, z, k = 1) { const g = new THREE.Group(); for (const [a, b, r] of [[0, 0, 1], [1.1, -0.2, 0.75], [-1.1, -0.25, 0.7], [0.4, 0.45, 0.7]]) mesh(new THREE.SphereGeometry(r * k, 16, 12), 0xffffff, a * k, b * k, 0, g, 0); g.position.set(x, y, z); s.add(g); }
function oak(s, x, z, k = 1, leaf = 0x3f8a3a) { const g = new THREE.Group(); mesh(new THREE.CylinderGeometry(0.25 * k, 0.4 * k, 3 * k, 10), 0x6b4a32, 0, 1.5 * k, 0, g);
  for (const [a, b, c, r] of [[0, 3.6, 0, 1.9], [1.3, 3.2, 0.3, 1.4], [-1.3, 3.3, -0.2, 1.5], [0.2, 4.6, 0.2, 1.3]]) mesh(new THREE.IcosahedronGeometry(r * k, 1), leaf, a * k, b * k, c * k, g, 1.04);
  g.position.set(x, 0, z); s.add(g); return g; }
function dogwood(s, x, z, k = 1) { const g = oak(s, x, z, k * 0.7, 0x5f9e4f); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 1.6 * k * (0.5 + (i % 5) / 8); mesh(new THREE.SphereGeometry(0.16 * k, 8, 6), 0xfbf6ee, Math.cos(a) * r, (2.6 + (i % 4) * 0.45) * k, Math.sin(a) * r, g, 0); } return g; }
function hill(s, x, z, r, h, col) { const m = mesh(new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), col, x, 0, z, s, 0); m.scale.y = h / r; return m; }
function person(shirt, opt = {}, pose = {}) {
  const ch = makeCharacter(shirt, opt.pants, opt), u = ch.userData; if (u.gun) u.gun.visible = false; if (u.glider) u.glider.visible = false;
  for (const k of ['armL', 'armR', 'legL', 'legR', 'head']) if (pose[k]) u[k].rotation.set(...pose[k]);
  return ch;
}
// a woolly ram: plain farm animal, cream fleece, tan curled horns
function ram(s, x, z, yaw = 0) {
  const g = new THREE.Group(), WOOL = 0xefe7d3, FACE = 0x8f7f6c, HORN = 0xc2a376, HOOF = 0x3b3532;
  mesh(new THREE.SphereGeometry(1, 24, 16), WOOL, 0, 1.35, 0, g).scale.set(1.35, 0.85, 0.9);
  for (let i = 0; i < 14; i++) { const a = i * 2.39, b = Math.sin(i * 1.7) * 0.5; mesh(new THREE.SphereGeometry(0.38, 12, 10), WOOL, Math.cos(a) * 1.05, 1.45 + b * 0.6, Math.sin(a) * 0.65, g, 1.05); }
  for (const [lx, lz] of [[0.75, 0.4], [0.75, -0.4], [-0.75, 0.4], [-0.75, -0.4]]) { mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.8, 8), FACE, lx, 0.45, lz, g); mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 8), HOOF, lx, 0.06, lz, g); }
  const head = new THREE.Group(); head.position.set(1.45, 1.85, 0); head.rotation.z = -0.35; g.add(head);
  mesh(new THREE.SphereGeometry(0.42, 18, 14), FACE, 0.15, 0, 0, head).scale.set(1.35, 0.95, 0.85);
  mesh(new THREE.SphereGeometry(0.33, 14, 10), WOOL, -0.15, 0.33, 0, head, 1.05); // wool cap on the brow
  for (const sd of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 10, 24, Math.PI * 1.65), T(HORN)); ink(horn, 1.08); horn.position.set(-0.15, 0.05, sd * 0.42); horn.rotation.set(0, sd > 0 ? 0 : Math.PI, 0.6); head.add(horn);
    const eye = mesh(new THREE.SphereGeometry(0.07, 10, 8), 0x1a1a1a, 0.33, 0.12, sd * 0.27, head, 0); eye.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), 0xffffff, 0.03, 0.03, sd * 0.03, null, 0));
    mesh(new THREE.SphereGeometry(0.12, 8, 6), FACE, -0.05, 0.12, sd * 0.42, head).scale.set(0.6, 0.4, 1.4); // ears
  }
  mesh(new THREE.SphereGeometry(0.05, 6, 6), 0x2a2522, 0.69, -0.08, 0.08, head, 0); mesh(new THREE.SphereGeometry(0.05, 6, 6), 0x2a2522, 0.69, -0.08, -0.08, head, 0);
  g.position.set(x, 0, z); g.rotation.y = yaw; s.add(g); return g;
}
function ball(s, x, y, z, r = 0.24) { const b = mesh(new THREE.SphereGeometry(r, 20, 14), 0xe07a2a, x, y, z, s, 1.08);
  for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) { const l = new THREE.Mesh(new THREE.TorusGeometry(r * 1.005, r * 0.04, 6, 32), T(INK)); l.rotation.set(rx, ry, 0); b.add(l); } return b; }
function hoop(s, x, y, z) { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(1.8, 1.05, 0.06), 0xffffff, 0, 0.35, 0.2, g); const sq = mesh(new THREE.BoxGeometry(0.6, 0.45, 0.07), 0xffffff, 0, 0.1, 0.17, g, 0);
  const sqf = new THREE.Mesh(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, 0.45, 0.07)), new THREE.LineBasicMaterial({ color: 0xd2452c })); sq.add(sqf);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 32), T(0xd2452c)); rim.rotation.x = Math.PI / 2; rim.position.set(0, -0.08, -0.25); g.add(rim);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.55, 12, 3, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })); net.position.set(0, -0.36, -0.25); g.add(net);
  g.position.set(x, y, z); s.add(g); return g; }

// ---- 2D finishing ----
// light brush texture: short strokes sampled from the picture itself, so it reads as painted but keeps the game's flat colours
function brush(c, n = 1100, len = 6) {
  const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.lineCap = 'round';
  for (let i = 0; i < n; i++) { const px = rnd() * c.width | 0, py = rnd() * c.height | 0, k = (py * c.width + px) * 4, a = rnd() * Math.PI;
    if (d[k] + d[k + 1] + d[k + 2] < 200) continue; // never smear the ink outlines
    x.strokeStyle = `rgba(${d[k]},${d[k + 1]},${d[k + 2]},0.4)`; x.lineWidth = 2 + rnd() * 3; x.beginPath(); x.moveTo(px - Math.cos(a) * len, py - Math.sin(a) * len); x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); x.stroke(); }
  return c;
}
function framed(pic, title, frame = '#6b4a32') { // wooden frame, cream mat, small brass plaque
  const F = 26, M = 22, w = pic.width + 2 * (F + M), h = pic.height + 2 * (F + M), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = frame; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(0, 0, w, 7); x.fillRect(0, 0, 7, h); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, h - 7, w, 7); x.fillRect(w - 7, 0, 7, h);
  x.fillStyle = '#15171c'; x.fillRect(F - 3, F - 3, w - 2 * F + 6, h - 2 * F + 6); x.fillStyle = '#f3ecdc'; x.fillRect(F, F, w - 2 * F, h - 2 * F);
  x.drawImage(pic, F + M, F + M); x.strokeStyle = '#15171c'; x.lineWidth = 3; x.strokeRect(F + M, F + M, pic.width, pic.height);
  if (title) { x.font = 'bold 13px Georgia, serif'; const tw = Math.min(pic.width * 0.6, x.measureText(title).width + 24); x.fillStyle = '#c9a85a'; x.fillRect(w / 2 - tw / 2, h - F - M + 4, tw, M - 8); x.fillStyle = '#3b2f17'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(title, w / 2, h - F - M / 2, tw - 10); }
  return c;
}
function cam(fov, p, t) { const c = new THREE.PerspectiveCamera(fov, 1, 0.1, 400); c.position.set(...p); c.lookAt(...t); return c; }

// ---- classroom paintings (landscape) ----
const PAINT = {
  ram: () => { const s = stage(0, 0x7fb35a, [8, 12, -4], 0xfff1d6); skyGrad(s, '#8fc3ea', '#f6e3c2');
    hill(s, -14, 30, 18, 6, 0x6aa24c); hill(s, 16, 34, 22, 8, 0x5e9845); hill(s, 2, 50, 30, 12, 0x86b86a);
    ram(s, 0, 0, -0.35); oak(s, -7, 6, 1.2); dogwood(s, 7.5, 9, 1.1); cloud(s, -6, 13, 30, 2.2); cloud(s, 10, 15, 36, 2.6);
    for (let i = 0; i < 18; i++) mesh(new THREE.SphereGeometry(0.09, 6, 6), [0xfff36b, 0xffffff, 0xf2a7c3][i % 3], -5 + (i * 3.7) % 10, 0.08, -2 + (i * 1.9) % 6, s, 0);
    return { s, c: cam(34, [1.2, 2.4, -9], [0.6, 1.5, 0]), t: 'The Ram' }; },
  well: () => { const s = stage(0, 0x6fae55); skyGrad(s, '#7fb8e6', '#dceefa');
    const plaza = mesh(new THREE.CylinderGeometry(9, 9, 0.05, 40), 0xb5654a, 0, 0.02, 0, s, 0); s.add(oldWellModel());
    oak(s, -11, 8, 1.6); oak(s, 12, 10, 1.7); dogwood(s, -7, -4, 1); dogwood(s, 8, -3, 0.9); cloud(s, -8, 16, 30, 2.4); cloud(s, 12, 19, 40, 3);
    return { s, c: cam(38, [0, 3.6, -17], [0, 4.0, 0]), t: 'The Old Well' }; },
  dusk: () => { const s = stage(0, 0x4f7f48, [-10, 4, 8], 0xffa86b, 1.3); skyGrad(s, '#3d4c8f', '#f6a25e');
    mesh(new THREE.CylinderGeometry(9, 9, 0.05, 40), 0x9b5040, 0, 0.02, 0, s, 0); s.add(oldWellModel()); oak(s, -10, 6, 1.6, 0x2f6a35); oak(s, 11, 7, 1.5, 0x2f6a35);
    const a = person(0x13294b, { outfit: 'grad', skin: 0xc68642 }, { armR: [0, 0, 2.7] }); a.position.set(-2.2, 0.5, -5.2); a.rotation.y = Math.PI + 0.3; s.add(a);
    const b = person(0x4b9cd3, { noCap: true, longHair: true, female: true, skin: 0xffdbac, hair: 0x5a3a22 }, { armL: [0, 0, -2.7] }); b.position.set(-0.9, 0.5, -5.5); b.rotation.y = Math.PI - 0.2; s.add(b);
    return { s, c: cam(38, [0, 3.2, -16], [0, 3.2, 0]), t: 'Last Day of Classes' }; },
  quad: () => { const s = stage(0, 0x76b25a, [7, 11, -5], 0xfff4dc); skyGrad(s, '#8ac4ec', '#e8f4fb');
    oak(s, 0, 4, 2.2); const blanket = mesh(new THREE.BoxGeometry(3.2, 0.04, 2.2), CAROLINA, 0, 0.03, -0.5, s, 1.02); blanket.rotation.y = 0.2;
    const sit = { legL: [-1.35, 0, 0.1], legR: [-1.35, 0, -0.1] };
    const a = person(0xf2c94c, { noCap: true, skin: 0x8d5524, hair: 0x1f140e }, { ...sit, armL: [-0.8, 0, 0], armR: [-0.8, 0, 0] }); a.position.set(-0.8, -0.1, -0.6); a.rotation.y = 0.5; s.add(a);
    const b = person(0x13294b, { outfit: 'grad', skin: 0xffdbac }, { ...sit, armR: [0, 0, 2.6] }); b.position.set(0.9, -0.1, -0.2); b.rotation.y = -0.5; s.add(b);
    const book = mesh(new THREE.BoxGeometry(0.4, 0.06, 0.3), 0xd2452c, -0.2, 0.08, -1.3, s); book.rotation.y = 0.5;
    dogwood(s, -8, 10, 1.2); oak(s, 9, 12, 1.6); cloud(s, -9, 14, 34, 2.4); cloud(s, 9, 17, 40, 2.8);
    return { s, c: cam(36, [0, 2.6, -9.5], [0, 1.9, 0]), t: 'Spring on the Quad' }; },
};
export const PAINTINGS = Object.keys(PAINT);
const paintCache = new Map();
export function paintingCanvas(k, w = 480, h = 340) {
  if (paintCache.has(k)) return paintCache.get(k);
  const { s, c, t } = PAINT[k](); const pic = brush(shoot(s, c, w, h)), out = framed(pic, t); paintCache.set(k, out); return out;
}
// one shared texture per painting, made on first use
const texCache = new Map();
export function paintingTexture(k) {
  if (texCache.has(k)) return texCache.get(k);
  const t = new THREE.CanvasTexture(paintingCanvas(k)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(k, t); return t;
}

// ---- dorm basketball posters (mock-ups for now; portrait) ----
function posterText(c, lines) { const x = c.getContext('2d'); for (const L of lines) { x.save(); x.font = L.f; x.textAlign = L.a || 'center'; x.textBaseline = 'alphabetic';
  if (L.stroke) { x.lineWidth = L.stroke; x.strokeStyle = L.sc || '#15171c'; x.lineJoin = 'round'; x.strokeText(L.t, L.x, L.y, L.mw || c.width - 40); } x.fillStyle = L.c; x.fillText(L.t, L.x, L.y, L.mw || c.width - 40); x.restore(); } return c; }
const HOOP = { outfit: 'hoop' };
const POSTER = {
  rise: () => { const s = stage(0x13294b, null, [3, 8, -6], 0xffffff, 1.6); skyGrad(s, '#0d1b38', '#2c5f93');
    hoop(s, 0.4, 3.35, 0.6); const p = person(CAROLINA, { ...HOOP, skin: 0x8d5524 }, { armR: [0, 0, 2.9], armL: [0, 0, -2.4], legL: [-0.9, 0, 0], legR: [0.35, 0, 0] });
    p.position.set(0.2, 1.45, -0.3); p.rotation.y = Math.PI - 0.35; s.add(p); ball(s, 0.55, 3.45, -0.55);
    const c = shoot(s, cam(40, [0.3, 1.4, -6], [0.3, 2.6, 0]), 400, 600);
    return posterText(c, [{ t: 'CAROLINA BASKETBALL', f: 'bold 24px "Arial Black", sans-serif', x: 200, y: 52, c: '#7bafd4' }]); },
  rush: () => { const s = stage(0x4b9cd3, 0x4a4e55, [4, 9, -6], 0xfff2e0, 1.8); skyGrad(s, '#1b2d58', '#4b9cd3');
    const road = mesh(new THREE.PlaneGeometry(9, 40), 0x3b3f46, 0, 0.01, 8, s, 0); road.rotation.x = -Math.PI / 2;
    const fits = [[CAROLINA, { ...HOOP, skin: 0xffdbac }], [0x13294b, { outfit: 'grad', skin: 0xc68642 }], [0xffffff, { noCap: true, skin: 0x8d5524, hair: 0x1f140e }], [CAROLINA, { noCap: true, longHair: true, female: true, skin: 0xffdbac, hair: 0xd9b26a }], [0xffffff, { outfit: 'coach', skin: 0xffdbac }], [0x13294b, { outfit: 'frat', skin: 0xc68642 }], [CAROLINA, { noCap: true, skin: 0xc68642, hair: 0x3a2418 }]];
    fits.forEach(([sh, o], i) => { const up = i % 2 ? [0, 0, -2.8] : [0, 0, -2.2]; const p = person(sh, o, { armL: up, armR: [0, 0, -up[2]], legL: [i % 3 ? -0.3 : 0, 0, 0] }); p.position.set(-3 + i, i % 2 ? 0.25 : 0, (i % 3) * 0.9); p.rotation.y = (i - 3) * -0.12; s.add(p); });
    for (let i = 0; i < 30; i++) { const f = mesh(new THREE.PlaneGeometry(0.12, 0.2), [0xffffff, 0x7bafd4, 0xf2c94c][i % 3], -3.5 + (i * 0.73) % 7, 2.6 + (i * 0.37) % 2.4, -1 + (i * 0.51) % 3, s, 0); f.rotation.set(i, i * 2, 0); f.material.side = THREE.DoubleSide; }
    const c = shoot(s, cam(44, [0, 2.0, -7.4], [0, 1.3, 1]), 400, 600);
    return posterText(c, [{ t: 'WE BEAT THE DEVILS · MEET ON FRANKLIN ST.', f: 'bold 15px "Arial Black", sans-serif', x: 200, y: 578, c: '#ffffff', stroke: 4 }]); },
  coach: () => { const s = stage(0xf2ede0, null, [3, 6, -6], 0xffffff, 2.0); skyGrad(s, '#7bafd4', '#7bafd4');
    const p = person(0xf4f4f2, { outfit: 'coach', skin: 0xffdbac }, { armL: [-1.2, 0, -0.3], armR: [-0.6, 0, 0.2] }); p.rotation.y = -0.25; s.add(p);
    const board = mesh(new THREE.BoxGeometry(0.42, 0.56, 0.03), 0xf4f4f2, -0.05, 1.0, -0.4, s, 1.04); board.rotation.set(-0.5, -0.3, 0);
    const c = shoot(s, cam(30, [0, 1.5, -6.4], [0, 1.55, 0]), 400, 600), x = c.getContext('2d');
    x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#7bafd4'; x.fillRect(0, 0, 400, 600); x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#13294b'; x.fillRect(0, 440, 400, 160); x.strokeStyle = '#ffffff'; x.lineWidth = 3; for (const [a, b] of [[60, 470], [120, 520], [200, 480], [280, 530], [340, 470]]) { x.beginPath(); x.arc(a, b, 9, 0, 7); x.stroke(); }
    x.setLineDash([8, 7]); x.beginPath(); x.moveTo(69, 470); x.quadraticCurveTo(160, 440, 191, 480); x.moveTo(209, 480); x.quadraticCurveTo(250, 560, 330, 476); x.stroke(); x.setLineDash([]);
    return posterText(c, [{ t: '— COACH', f: 'italic bold 22px Georgia, serif', x: 200, y: 584, c: '#ffffff' }]); },
  squad: () => { const s = stage(0x13294b, 0x6d4f36, [2, 8, -7], 0xffffff, 1.7); skyGrad(s, '#13294b', '#244b7a');
    const fl = mesh(new THREE.PlaneGeometry(20, 20), 0xc89a62, 0, 0.005, 0, s, 0); fl.rotation.x = -Math.PI / 2;
    [[0x8d5524, 0x1f140e], [0xffdbac, 0x5a3a22], [0xc68642, 0x1f140e], [0xffdbac, 0xd9b26a], [0x8d5524, 0x3a2418]].forEach(([sk, hr], i) => {
      const p = person(CAROLINA, { ...HOOP, skin: sk, hair: hr }, { armL: [0, 0, i === 2 ? -0.4 : 0.25], armR: [0, 0, i === 2 ? 0.4 : -0.25] }); p.position.set(-2 + i, 0, Math.abs(i - 2) * 0.45); p.rotation.y = (i - 2) * -0.15; s.add(p); });
    ball(s, 0.0, 0.24, -0.9);
    const c = shoot(s, cam(36, [0, 1.6, -6.6], [0, 1.15, 0]), 400, 600);
    return posterText(c, [{ t: 'HOME OF THE HEELS', f: 'bold 18px "Arial Black", sans-serif', x: 200, y: 578, c: '#ffffff' }]); },
};
export const POSTERS = Object.keys(POSTER);
export function posterCanvas(k) { const c = POSTER[k](); const x = c.getContext('2d'); x.strokeStyle = '#ffffff'; x.lineWidth = 10; x.strokeRect(5, 5, c.width - 10, c.height - 10); return c; }

// ---- item pictures for the Items page: the real in-game model, lit like the game, on a transparent background ----
export function itemPicture(it, size = 160) {
  const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0x556677, 2.1)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(3, 5, -4); s.add(d);
  const m = itemModel(it); m.position.set(0, 0, 0); m.rotation.y += it.id === 'scooter' || it.id === 'jordans' ? -0.6 : 0; s.add(m); m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 || 0.5;
  const cm = new THREE.PerspectiveCamera(30, 1, 0.01, 100), dir = new THREE.Vector3(0.55, 0.45, -1).normalize();
  cm.position.copy(c).addScaledVector(dir, r / Math.sin(15 * Math.PI / 180) * 1.05); cm.lookAt(c);
  const r2 = renderer(); r2.setClearColor(0x000000, 0); return shoot(s, cm, size, size).toDataURL();
}

// one shared texture per dorm poster, made on first use
const posterTex = new Map();
export function posterTexture(k) {
  if (posterTex.has(k)) return posterTex.get(k);
  const t = new THREE.CanvasTexture(posterCanvas(k)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; posterTex.set(k, t); return t;
}
