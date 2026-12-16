// Franklin St storefronts: one bay per business with a named sign, glass front and a type-matched interior
import { THREE, toon, rand, pick } from './core.js';
import { W, addSeg, addSlab, addPoly, addCircle, addFootprint, pointInPoly } from './world.js';
import { GeoBuf } from './interiors.js';

// look per business type: sign colours, awning stripes, floor colour
const STYLE = {
  cafe: { bg: '#5b3a29', fg: '#f6e7c8', aw: ['#5b3a29', '#e9d3a7'], floor: '#b98b5e' },
  restaurant: { bg: '#8e1b1b', fg: '#fff4e0', aw: ['#b3261e', '#f3e3c3'], floor: '#9c7a54' },
  fast_food: { bg: '#f2c230', fg: '#b3261e', aw: ['#e53935', '#ffd54f'], floor: '#d8d2c4' },
  bar: { bg: '#13294b', fg: '#f5c542', aw: ['#13294b', '#4b9cd3'], floor: '#5d4037' },
  pub: { bg: '#1e4d2b', fg: '#f3e3c3', aw: ['#1e4d2b', '#c9b48f'], floor: '#6d4c41' },
  ice_cream: { bg: '#f8bbd0', fg: '#6a1b4d', aw: ['#ec407a', '#fff'], floor: '#f3e5f5' },
  cinema: { bg: '#111', fg: '#ffd54f', aw: ['#b71c1c', '#111'], floor: '#4a148c' },
  pharmacy: { bg: '#fff', fg: '#c62828', aw: ['#c62828', '#fff'], floor: '#e0e0e0' },
  bank: { bg: '#13294b', fg: '#fff', aw: ['#13294b', '#cfd8dc'], floor: '#cfd8dc' },
  post_office: { bg: '#1a3a6b', fg: '#fff', aw: ['#1a3a6b', '#c62828'], floor: '#cfd8dc' },
  barber: { bg: '#fff', fg: '#13294b', aw: ['#c62828', '#fff', '#1565c0', '#fff'], floor: '#eceff1' },
  shop: { bg: '#4b9cd3', fg: '#fff', aw: ['#4b9cd3', '#ffffff'], floor: '#d7ccc8' },
};
const FONTS = ['"Alfa Slab One", Georgia, serif', '"Luckiest Guy", sans-serif', '900 x "Nunito", sans-serif', 'bold x Georgia, serif'];
const kindOf = s => s.k === 'shop' ? 'shop' : STYLE[s.k] ? s.k : 'shop';

function fitCtx(x, w) { // text never runs past the board: each line gets a max width from its anchor and alignment, with a margin
  const room = X => { const m = w * 0.04, al = x.textAlign; return Math.max(8, al === 'center' ? 2 * Math.min(X, w - X) - 2 * m : al === 'right' || al === 'end' ? X - m : w - X - m); };
  const f = x.fillText.bind(x), st = x.strokeText.bind(x);
  x.fillText = (t, X, Y, mw) => f(t, X, Y, Math.min(mw ?? 1e9, room(X))); x.strokeText = (t, X, Y, mw) => st(t, X, Y, Math.min(mw ?? 1e9, room(X))); return x; }
function tex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(fitCtx(c.getContext('2d'), w), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
function signTex(name, st, kind, font) {
  return tex(1024, 192, (x, w, h) => {
    x.fillStyle = st.bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = st.fg; x.lineWidth = 6; x.strokeRect(12, 12, w - 24, h - 24);
    if (kind === 'cinema') { x.fillStyle = '#ffe082'; for (let i = 24; i < w - 12; i += 28) { for (const y of [24, h - 24]) { x.beginPath(); x.arc(i, y, 6, 0, 7); x.fill(); } } }
    let fs = 110; const f = s => font.includes(' x ') ? font.replace(' x ', ` ${s}px `) : `${s}px ${font}`;
    x.font = f(fs); while (x.measureText(name).width > w * 0.88 && fs > 28) { fs -= 4; x.font = f(fs); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = st.fg; x.fillText(name, w / 2, h / 2 + 6);
  });
}
// hand-made façades for businesses with a well-known look
function timeoutValance() { return tex(1024, 96, (x, w, h) => { x.fillStyle = '#111'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 62px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TIME-OUT RESTAURANT', w / 2, h / 2 + 3); }); }
function gridWin() { return tex(256, 96, (x, w, h) => { x.fillStyle = '#2b3138'; x.fillRect(0, 0, w, h); x.strokeStyle = '#f4f4f4'; x.lineWidth = 6; for (let i = 0; i <= w; i += 21) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 21) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } x.lineWidth = 10; x.strokeRect(0, 0, w, h); }); }
function bonchonSign() { return tex(1024, 320, (x, w, h) => {
  x.font = 'italic 900 150px Georgia, serif'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('Bonchon', w / 2 - 70, 110);
  x.fillStyle = '#d6303a'; x.beginPath(); x.arc(w / 2 + 300, 104, 78, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 66px sans-serif'; x.fillText('본촌', w / 2 + 300, 108);
  x.fillStyle = '#1b1c1e'; x.fillRect(w / 2 - 380, 210, 760, 84); x.fillStyle = '#fff'; x.font = '900 54px "Nunito", sans-serif'; x.fillText('KOREAN FRIED CHICKEN', w / 2, 254); }); }
function fcAwning() { return tex(1024, 256, (x, w, h) => { x.fillStyle = '#141416'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f1ea'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '900 84px "Alfa Slab One", Georgia, serif'; x.fillText('Four Corners', w / 2, 112); x.font = '900 60px "Alfa Slab One", Georgia, serif'; x.fillText('Est 1978', w / 2, 190); }); }
function fcValance() { return tex(1024, 80, (x, w, h) => { x.fillStyle = '#141416'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f1ea'; x.font = 'bold 40px Georgia, serif'; x.textBaseline = 'middle';
  [['WINGS', 0.08], ['BABY BACK RIBS', 0.34], ['BURGERS', 0.64], ['BEER', 0.9]].forEach(([t, f]) => { x.textAlign = 'center'; x.fillText(t, w * f, h / 2 + 2); }); }); }
function fcBand() { return tex(1024, 96, (x, w, h) => { x.fillStyle = '#3a3a36'; x.fillRect(0, 0, w, h); x.fillStyle = '#c9a86a'; x.font = 'bold 66px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('F O U R    C O R N E R S', w / 2, h / 2 + 3); }); }
function grkSign() { return tex(1024, 256, (x, w, h) => { x.fillStyle = '#f2f2ef'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d0d0cc'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
  x.fillStyle = '#d0242c'; x.font = '900 130px "Luckiest Guy", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GRK YEERO', w / 2, h / 2 + 8); }); }
function grkPosters() { return tex(512, 256, (x, w, h) => { x.fillStyle = '#f5f5f2'; x.fillRect(0, 0, w, h);
  for (const [cx, t] of [[w * 0.25, 'HEALTHY'], [w * 0.75, 'FRESH']]) { x.fillStyle = '#5a6b4a'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.fillText(t, cx, 44);
    x.strokeStyle = '#3b6a8c'; x.lineWidth = 4; x.beginPath(); for (let i = 0; i < 9; i++) { const xx = cx - 100 + i * 22; x.moveTo(xx, 66); x.lineTo(xx, 58); x.lineTo(xx + 11, 58); x.lineTo(xx + 11, 66); x.lineTo(xx + 22, 66); } x.stroke();
    x.fillStyle = '#e9e4da'; x.beginPath(); x.ellipse(cx, 160, 92, 62, 0, 0, 7); x.fill(); x.fillStyle = '#c78a45'; x.beginPath(); x.ellipse(cx - 18, 150, 40, 26, 0.3, 0, 7); x.fill(); x.fillStyle = '#6fa64a'; x.beginPath(); x.ellipse(cx + 30, 168, 30, 20, -0.3, 0, 7); x.fill(); x.fillStyle = '#d24a3a'; x.beginPath(); x.arc(cx + 10, 135, 12, 0, 7); x.fill(); }
  x.strokeStyle = '#bbb'; x.lineWidth = 8; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke(); }); }
function ccSign() { return tex(1024, 256, (x, w, h) => { x.fillStyle = '#4b97cc'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(250, 40, 6, h - 80);
  x.font = '900 92px "Nunito", sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('CLASSIC', 290, 86); x.fillText('CAROLINA', 290, 180);
  x.strokeStyle = '#fff'; x.lineWidth = 8; for (const [px, py] of [[125, 128]]) { x.beginPath(); x.moveTo(px - 70, py); x.lineTo(px, py - 70); x.lineTo(px + 70, py); x.lineTo(px, py + 70); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(px - 35, py); x.lineTo(px, py - 35); x.lineTo(px + 35, py); x.lineTo(px, py + 35); x.closePath(); x.fill(); } }); }
function argyle() { return tex(64, 320, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 64) { x.fillStyle = '#4b97cc'; x.beginPath(); x.moveTo(w / 2, y); x.lineTo(w, y + 32); x.lineTo(w / 2, y + 64); x.lineTo(0, y + 32); x.fill(); }
  x.strokeStyle = '#1d4f7a'; x.lineWidth = 2; for (let y = -64; y < h; y += 64) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + 128); x.moveTo(w, y); x.lineTo(0, y + 128); x.stroke(); } }); }
function wfSign() { return tex(1024, 192, (x, w, h) => { x.fillStyle = '#5ea5dc'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 92px Georgia, serif'; x.fillText('WELLS FARGO', w * 0.42, 74); x.font = 'bold 50px Georgia, serif'; x.fillText('165 E', w * 0.42, 150); }); }
function thsSign() { return tex(1024, 192, (x, w, h) => { x.fillStyle = '#23306b'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8ecf6'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 88px Georgia, serif'; x.fillText('TARHEEL STATION', w / 2, h / 2 + 18); x.fillStyle = '#7f8fc4'; x.font = 'bold 34px "Nunito", sans-serif'; x.fillText('BEER · WINE · SNACKS', w / 2, 34); }); }
function hibSign() { return tex(1024, 256, (x, w, h) => { x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, w, h); for (const y of [14, 234]) { x.fillStyle = '#c8312f'; x.fillRect(0, y, w, 8); }
  x.fillStyle = '#121214'; x.fillRect(0, 44, w, 168); x.fillStyle = '#e8473f'; x.font = '900 120px "Alfa Slab One", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Hibachi', w / 2 + 20, 140);
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect(w / 2 - 70, 56, 220, 40, 20); x.fill(); x.fillStyle = '#121214'; x.font = 'bold 30px "Nunito", sans-serif'; x.fillText('& company', w / 2 + 40, 77); }); }
function hibWin() { return tex(512, 256, (x, w, h) => { x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 34px "Nunito", sans-serif';
  ['ORDER AHEAD', 'AND PAY', 'PICKUP / DELIVERY'].forEach((t, i) => x.fillText(t, w / 2, 50 + i * 42)); x.font = '900 30px "Nunito", sans-serif'; x.fillText("HOT 'N FRESH", w / 2, 220); }); }
function shbEdge() { return tex(1024, 64, (x, w, h) => { x.fillStyle = '#a9d2ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 40px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('S H R U N K E N   H E A D   B O U T I Q U E', w / 2, h / 2 + 2); }); }
function feetPanel() { return tex(96, 512, (x, w, h) => { x.fillStyle = '#f4f2ec'; x.fillRect(0, 0, w, h); for (let k = 0; k < 6; k++) { const y = 30 + k * 82; x.fillStyle = '#1f3e63'; x.beginPath(); x.ellipse(w / 2, y + 28, 17, 30, 0, 0, 7); x.fill();
  x.fillStyle = '#8cc3e8'; x.beginPath(); x.ellipse(w / 2, y + 28, 13, 26, 0, 0, 7); x.fill(); for (let t = 0; t < 4; t++) { x.fillStyle = '#1f3e63'; x.beginPath(); x.arc(w / 2 - 12 + t * 8, y - 6 + Math.abs(t - 1.5) * 3, 4.5, 0, 7); x.fill(); } } }); }
function yayaSign() { return tex(1024, 224, (x, w, h) => { x.fillStyle = '#4a2a2a'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 28) { x.fillStyle = '#3a1f20'; x.fillRect(0, y + 24, w, 4); }
  x.fillStyle = '#f4f4f4'; x.font = '900 112px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('YAYA TEA', w / 2 - 40, 100); x.font = 'bold 30px "Nunito", sans-serif'; x.fillText('Riceball · Bubble Tea · Snacks', w / 2 + 170, 178); }); }
function mogeSign() { return tex(1024, 192, (x, w, h) => { x.fillStyle = '#5f6266'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9cdd1'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
  x.fillStyle = '#eef0f2'; x.font = '900 120px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#222'; x.shadowOffsetX = 6; x.shadowOffsetY = 6; x.fillText('MÖGE TEE', w / 2, h / 2 + 6); }); }
function goodfSign() { return tex(256, 256, (x, w, h) => { x.fillStyle = '#c99a2e'; x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.fill(); x.fillStyle = '#7a5418'; x.beginPath(); x.arc(w / 2, h / 2, w / 2 - 22, 0, 7); x.fill();
  x.fillStyle = '#f3e3b0'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GOOD', w / 2, h / 2 - 22); x.fillText('FELLOWS', w / 2, h / 2 + 22); }); }
function stoneTex() { return tex(64, 256, (x, w, h) => { x.fillStyle = '#8f8576'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const c = ['#b9ab93', '#a3967f', '#cfc3ad', '#8b7c66', '#bfa98a'][i % 5]; x.fillStyle = c;
  const sx = (i * 37) % w, sy = (i * 53) % h; x.beginPath(); x.ellipse(sx, sy, 14 + (i % 3) * 4, 10 + (i % 4) * 3, i, 0, 7); x.fill(); } }); }
let _bl; function blindsTex() { return _bl ||= tex(256, 256, (x, w, h) => { x.fillStyle = '#e9e9e4'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { x.fillStyle = '#d2d2cc'; x.fillRect(0, y + 6, w, 2); }
  x.fillStyle = '#fff'; x.fillRect(w * 0.55, h * 0.3, w * 0.3, h * 0.45); x.fillStyle = '#1b2a4a'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.fillText('FOR', w * 0.7, h * 0.42); x.fillText('LEASE', w * 0.7, h * 0.52); }); }
function dormerWin() { return tex(128, 160, (x, w, h) => { x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a3036'; x.fillRect(20, 10, w - 40, h - 50); x.strokeStyle = '#f7f6f2'; x.lineWidth = 4;
  for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(20 + i * (w - 40) / 3, 10); x.lineTo(20 + i * (w - 40) / 3, h - 40); x.stroke(); } for (let j = 1; j < 3; j++) { x.beginPath(); x.moveTo(20, 10 + j * (h - 50) / 3); x.lineTo(w - 20, 10 + j * (h - 50) / 3); x.stroke(); }
  x.strokeStyle = '#222'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(12 + i * 13, h - 44); x.lineTo(12 + i * 13, h - 6); x.stroke(); } x.beginPath(); x.moveTo(8, h - 44); x.lineTo(w - 8, h - 44); x.stroke(); x.fillStyle = '#9a5a3c'; x.fillRect(8, h - 8, w - 16, 8); }); }
function wheatSign() { return tex(1024, 224, (x, w, h) => { x.fillStyle = '#f4f3ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f2f33'; x.textBaseline = 'middle';
  x.font = '900 120px Georgia, serif'; x.textAlign = 'left'; x.fillText('WHEAT', 230, 118); x.font = 'bold 50px sans-serif'; x.fillText('麦', 680, 80); x.fillText('茶', 680, 150);
  x.lineWidth = 10; x.strokeStyle = '#2f2f33'; x.beginPath(); x.arc(150, 118, 60, 0, Math.PI); x.stroke(); x.beginPath(); x.moveTo(80, 118); x.lineTo(220, 118); x.stroke();
  for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(150 + (k % 2 ? 14 : -14), 92 - Math.floor(k / 2) * 30, 10, 18, (k % 2 ? 0.5 : -0.5), 0, 7); x.fill(); } x.fillRect(146, 40, 8, 78); }); }
function insomSign() { return tex(1024, 160, (x, w, h) => { x.fillStyle = '#7d4b74'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 92px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('insomnia cookies', w / 2, h / 2 + 4); }); }
function insomWin() { return tex(512, 256, (x, w, h) => { x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 44px "Nunito", sans-serif'; ['WARM', 'COOKIES', 'DELIVERED'].forEach((t, i) => x.fillText(t, w / 2, 60 + i * 52)); x.font = 'bold 30px "Nunito", sans-serif'; x.fillText('OPEN LATE', w / 2, 222); }); }
function curtainTex() { return tex(512, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#8fb3cc'); g.addColorStop(0.5, '#cfe1ec'); g.addColorStop(1, '#7c9fb8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#e8eaec'; x.lineWidth = 8; for (let i = 0; i <= w; i += 85) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 170) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } }); }
function rallySign() { return tex(1024, 192, (x, w, h) => { x.fillStyle = '#245c9c'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(14, 14, w - 28, h - 28);
  x.fillStyle = '#fff'; x.font = '900 112px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('RALLY HOUSE', w / 2, h / 2 + 6); }); }
function rallyBlade() { return tex(128, 512, (x, w, h) => { x.fillStyle = '#245c9c'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 84px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  'RALLY'.split('').forEach((c, i) => x.fillText(c, w / 2, 60 + i * 84)); x.beginPath(); x.moveTo(w / 2 - 20, 480); x.lineTo(w / 2, 462); x.lineTo(w / 2 + 20, 480); x.fill(); }); }
function rallyTrim() { return tex(512, 256, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#4b97cc'; x.fillRect(0, 0, w, 18); x.fillRect(0, h - 18, w, 18); x.fillRect(0, 0, 18, h); x.fillRect(w - 18, 0, 18, h);
  x.fillStyle = '#fff'; for (let i = 0; i < w; i += 24) { x.beginPath(); x.moveTo(i + 12, 2); x.lineTo(i + 20, 9); x.lineTo(i + 12, 16); x.lineTo(i + 4, 9); x.fill(); x.beginPath(); x.moveTo(i + 12, h - 16); x.lineTo(i + 20, h - 9); x.lineTo(i + 12, h - 2); x.lineTo(i + 4, h - 9); x.fill(); } }); }
function ugpSign() { return tex(160, 128, (x, w, h) => { x.fillStyle = '#2e6db0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = '#fff'; x.font = '900 54px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('UGP', w / 2, h / 2 + 2); }); }
function launchVal() { return tex(512, 64, (x, w, h) => { x.fillStyle = '#2f6fd0'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'bold 34px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LAUNCH', w / 2, h / 2 + 2); }); }
function julSign() { return tex(768, 128, (x, w, h) => { x.fillStyle = '#f4f3ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#3d3d3f'; x.font = 'bold 84px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('JULIAN’S', w / 2, h / 2 + 4); }); }
function csSign() { return tex(1024, 208, (x, w, h) => { x.fillStyle = '#151517'; x.fillRect(0, 0, w, h); x.fillStyle = '#e0414f'; x.font = '900 104px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COLD STONE', w / 2, 74);
  x.fillStyle = '#f4f1ea'; x.beginPath(); x.roundRect(w / 2 - 220, 140, 440, 50, 25); x.fill(); x.fillStyle = '#c0313f'; x.font = 'bold 34px Georgia, serif'; x.fillText('C R E A M E R Y', w / 2, 166); }); }
function lySign() { return tex(768, 96, (x, w, h) => { x.fillStyle = '#17171a'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '60px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('LIGHT YEARS', w / 2, h / 2 + 3); }); }
function bhSign() { return tex(768, 96, (x, w, h) => { x.fillStyle = '#17171a'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '56px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BLUE HORN LOUNGE', w / 2, h / 2 + 3); }); }
let _bhp; function blueHornPanel() { return _bhp ||= tex(256, 160, (x, w, h) => { x.fillStyle = '#e9eef0'; x.fillRect(0, 0, w, h); x.fillStyle = '#6f9fc4'; x.font = 'italic bold 30px Georgia, serif'; x.textAlign = 'center'; x.fillText('Blue Horn', w / 2, 70); x.fillText('Lounge', w / 2, 108); }); }
function marqueeTex(lines) { return tex(512, 192, (x, w, h) => { x.fillStyle = '#f3ecd2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d8cfb0'; x.lineWidth = 3; for (let y = 48; y < h; y += 48) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
  x.fillStyle = '#1b1b1b'; x.font = 'bold 50px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 58)); }); }
function varsitySign() { return tex(512, 224, (x, w, h) => { x.fillStyle = '#8f2226'; x.beginPath(); x.roundRect(6, 30, w - 12, h - 36, 16); x.fill(); x.fillStyle = '#f6ecd8'; x.font = 'italic 900 118px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Varsity', w / 2, h / 2 + 14); }); }
function sorrellRail() { return tex(1024, 96, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14); for (let i = 10; i < w; i += 26) x.fillRect(i, 14, 10, h - 28);
  x.fillRect(w / 2 - 110, 0, 220, h); x.fillStyle = '#333'; x.font = 'bold 44px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SORRELL', w / 2, h / 2 + 2); }); }
function epSign() { return tex(1024, 160, (x, w, h) => { x.fillStyle = '#e2c46a'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a241c'; x.font = '110px Georgia, serif'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText('epilogue', 30, 78);
  x.font = 'italic 30px Georgia, serif'; x.textAlign = 'right'; x.fillText('books chocolate brews', w - 24, 132); }); }
function proSign() { return tex(1024, 192, (x, w, h) => { x.fillStyle = '#5b4434'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e8dcc6'; x.lineWidth = 6; x.strokeRect(12, 12, w - 24, h - 24); x.fillStyle = '#f1e7d4'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'bold 96px Georgia, serif'; x.fillText('PROLOGUE', w / 2, 84); x.font = 'bold 30px Georgia, serif'; x.fillText('USED AND RARE BOOKS', w / 2, 152); }); }
function balconyWin() { return tex(128, 224, (x, w, h) => { x.fillStyle = '#2a3036'; x.fillRect(14, 8, w - 28, h - 16); x.strokeStyle = '#6a6a66'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2, 8); x.lineTo(w / 2, h - 8); x.stroke();
  x.strokeStyle = '#151515'; x.lineWidth = 3; x.strokeRect(6, h - 92, w - 12, 84); for (let i = 0; i < 10; i++) { x.beginPath(); x.moveTo(10 + i * 12, h - 92); x.lineTo(10 + i * 12, h - 8); x.stroke(); } }); }
function cmsPlate() { return tex(768, 160, (x, w, h) => { x.fillStyle = '#3b2c26'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d8cfc4'; x.lineWidth = 4; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#f1ece4'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '60px Georgia, serif'; x.fillText('CREATIVE', w / 2, 52); x.fillText('METALSMITHS', w / 2, 112); }); }
function cmsVal() { return tex(768, 96, (x, w, h) => { x.fillStyle = '#2b221f'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '50px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CREATIVE METALSMITHS', w / 2, h / 2 + 3); }); }
function archGrid() { return tex(256, 512, (x, w, h) => { x.fillStyle = '#8d4a35'; x.fillRect(0, 0, w, h); const r = w / 2 - 6; x.fillStyle = '#f4f4f2'; x.beginPath(); x.arc(w / 2, r + 6, r, Math.PI, 0); x.lineTo(w - 6, h); x.lineTo(6, h); x.fill();
  x.fillStyle = '#3a4650'; x.beginPath(); x.arc(w / 2, r + 6, r - 12, Math.PI, 0); x.lineTo(w - 18, h - 10); x.lineTo(18, h - 10); x.fill(); x.strokeStyle = '#f4f4f2'; x.lineWidth = 4;
  for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; x.beginPath(); x.moveTo(w / 2, r + 6); x.lineTo(w / 2 + Math.cos(a) * (r - 12), r + 6 + Math.sin(a) * (r - 12)); x.stroke(); }
  x.beginPath(); x.arc(w / 2, r + 6, 22, Math.PI, 0); x.stroke(); for (let j = r + 6; j < h; j += 38) { x.beginPath(); x.moveTo(18, j); x.lineTo(w - 18, j); x.stroke(); } for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(18 + i * (w - 36) / 5, r + 6); x.lineTo(18 + i * (w - 36) / 5, h - 10); x.stroke(); } }); }
function chsWord(t) { return tex(768, 128, (x, w, h) => { x.fillStyle = '#f2f2f0'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d3360'; x.font = 'bold 86px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 4); }); }
function chsDiamond() { return tex(256, 192, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#c9dcef'; x.beginPath(); x.moveTo(w / 2, 4); x.lineTo(w - 10, h / 2); x.lineTo(w / 2, h - 4); x.lineTo(10, h / 2); x.fill();
  x.fillStyle = '#fff'; x.fillRect(30, 62, w - 60, 30); x.fillStyle = '#1d3360'; x.fillRect(46, 98, w - 92, 26); x.font = 'bold 22px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CHAPEL HILL', w / 2, 78); x.fillStyle = '#fff'; x.font = 'bold 16px sans-serif'; x.fillText('SPORTSWEAR', w / 2, 112); }); }
function varsityAlley() { return tex(512, 96, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#1d1f22'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9c27a'; x.font = 'bold 50px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('VARSITY ALLEY', w / 2, h / 2 + 3); }); }
function supSign() { return tex(1024, 260, (x, w, h) => { x.clearRect(0, 0, w, h);
  // chunky white letters with a blue outline and a dark drop shadow, mounted straight on the wall; the O is a cartoon dog face
  const parts = ['S', 'U', 'P', ' ', 'D', '@', 'G', 'S'], F = '200px "Luckiest Guy", sans-serif'; x.font = F; x.textBaseline = 'middle';
  const wOf = c => c === ' ' ? 34 : c === '@' ? 150 : x.measureText(c).width + 6;
  let tot = 0; for (const c of parts) tot += wOf(c); const fitS = Math.min(1, (w - 50) / tot); x.translate(w / 2, h / 2); x.scale(fitS, fitS); x.translate(-w / 2, -h / 2); // shrink to fit the board
  let cx = (w - tot) / 2; const cy = h / 2 + 18;
  const letter = (c, px, rot) => { x.save(); x.translate(px, cy); x.rotate(rot);
    x.font = F; x.lineJoin = 'round';
    x.fillStyle = '#16192a'; x.fillText(c, 9, 9);                                // shadow
    x.lineWidth = 22; x.strokeStyle = '#1d2f6e'; x.strokeText(c, 0, 0);          // dark rim
    x.lineWidth = 12; x.strokeStyle = '#3f74d0'; x.strokeText(c, 0, 0);          // blue outline
    const g = x.createLinearGradient(0, -80, 0, 80); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f2f6fb'); g.addColorStop(1, '#a9cbee'); x.fillStyle = g; x.fillText(c, 0, 0);
    x.restore(); };
  const dog = (px) => { const mx = px + 75, my = cy - 4; x.save(); x.lineJoin = 'round';
    // floppy ears
    for (const s of [-1, 1]) { x.fillStyle = '#16192a'; x.beginPath(); x.ellipse(mx + s * 56 + 6, my + 30, 24, 62, s * 0.18, 0, 7); x.fill();
      x.fillStyle = '#3f74d0'; x.strokeStyle = '#1d2f6e'; x.lineWidth = 7; x.beginPath(); x.ellipse(mx + s * 56, my + 24, 24, 62, s * 0.18, 0, 7); x.fill(); x.stroke(); }
    // head
    x.fillStyle = '#16192a'; x.beginPath(); x.ellipse(mx + 8, my + 8, 54, 82, 0, 0, 7); x.fill();
    const g = x.createLinearGradient(0, my - 80, 0, my + 80); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#bcd6f2');
    x.fillStyle = g; x.strokeStyle = '#1d2f6e'; x.lineWidth = 8; x.beginPath(); x.ellipse(mx, my, 54, 82, 0, 0, 7); x.fill(); x.stroke();
    // eyes
    for (const s of [-1, 1]) { x.fillStyle = '#fff'; x.strokeStyle = '#1d2f6e'; x.lineWidth = 5; x.beginPath(); x.ellipse(mx + s * 19, my - 30, 16, 22, 0, 0, 7); x.fill(); x.stroke();
      x.fillStyle = '#16192a'; x.beginPath(); x.arc(mx + s * 15, my - 25, 7, 0, 7); x.fill(); }
    // muzzle and nose
    x.fillStyle = '#3f74d0'; x.strokeStyle = '#1d2f6e'; x.lineWidth = 5; x.beginPath(); x.ellipse(mx, my + 34, 24, 20, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#16192a'; x.beginPath(); x.ellipse(mx, my + 27, 9, 6, 0, 0, 7); x.fill();
    x.restore(); };
  const tilt = [-0.06, 0.04, -0.03, 0, 0.05, 0, -0.04, 0.06];
  parts.forEach((c, n) => { const cw = wOf(c); if (c === '@') dog(cx); else if (c !== ' ') letter(c, cx, tilt[n]); cx += cw; }); }); }
function supMenu(asp = 9) { return tex(2048, Math.max(64, Math.round(2048 / asp)), (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#eef1f4'); g.addColorStop(1, '#c9ced4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  const items = ['SPECIALTY HOT DOGS', 'HAND-SMASHED BURGERS', 'BEER', 'CHEESY TOTS', 'SUP CRUSHES', 'DOOK SUCKS'];
  x.font = '900 100px "Nunito", sans-serif'; const sum = items.reduce((a, t) => a + x.measureText(t).width, 0), gapMin = 40;
  const fs = Math.min(h * 0.6, 100 * (w - 40 - gapMin * (items.length - 1)) / sum); // the whole menu always fits on one line
  x.font = `900 ${fs.toFixed(1)}px "Nunito", sans-serif`; x.fillStyle = '#202432'; x.textBaseline = 'middle';
  const ws = items.map(t => x.measureText(t).width), gap = (w - 40 - ws.reduce((a, b) => a + b, 0)) / (items.length - 1);
  let px = 20; items.forEach((t, n) => { x.fillText(t, px, h / 2 + 3); px += ws[n] + gap; }); }); }
function canesSign() { return tex(1024, 176, (x, w, h) => { x.fillStyle = '#151517'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8202f'; x.beginPath(); x.ellipse(110, h / 2, 90, 60, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'italic bold 44px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Cane’s', 110, h / 2 + 2);
  x.font = '900 104px "Nunito", sans-serif'; x.textAlign = 'left'; x.fillText('RAISING CANE’S', 230, h / 2 + 6); }); }
function canesPanel() { return tex(384, 256, (x, w, h) => { x.fillStyle = '#c8202f'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = 'italic bold 96px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Cane’s', w / 2, h / 2 - 6);
  x.fillStyle = '#f2c230'; x.fillRect(w / 2 - 90, h / 2 + 50, 180, 26); }); }
function canesBlade() { return tex(128, 448, (x, w, h) => { x.fillStyle = '#c8202f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffe680'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = '#fff'; x.font = 'bold 60px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  'CANE’S'.split('').forEach((c, i) => x.fillText(c, w / 2, 60 + i * 66)); }); }
function sbuxSign() { return tex(1024, 144, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#ffffff'; x.font = '900 120px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('STARBUCKS', w / 2, h / 2 + 6); }); }
// plain dark-green round badge (no emblem inside, just rings)
function sbuxDisc() { return tex(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); const c = w / 2;
  x.fillStyle = '#0f4d32'; x.beginPath(); x.arc(c, c, 124, 0, 7); x.fill();
  x.strokeStyle = '#ffffff'; x.lineWidth = 7; x.beginPath(); x.arc(c, c, 104, 0, 7); x.stroke();
  x.fillStyle = '#16603f'; x.beginPath(); x.arc(c, c, 70, 0, 7); x.fill(); x.lineWidth = 5; x.beginPath(); x.arc(c, c, 70, 0, 7); x.stroke(); }); }
function balustrade() { return tex(1024, 96, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#efe9dc'; x.fillRect(0, 0, w, 16); x.fillRect(0, h - 14, w, 14); for (let i = 8; i < w; i += 22) { x.beginPath(); x.ellipse(i + 6, h / 2, 6, 30, 0, 0, 7); x.fill(); } for (let i = 0; i < w; i += 170) x.fillRect(i, 0, 18, h); }); }
function tothWin() { return tex(1024, 128, (x, w, h) => { x.fillStyle = '#202124'; x.fillRect(0, 0, w, h); for (let i = 10; i < w; i += 64) { x.fillStyle = '#5d6b78'; x.fillRect(i, 12, 54, h - 24); x.fillStyle = '#e9e3d0'; x.fillRect(i + 52, 8, 6, h - 16); } }); }
function tothSign() { return tex(1024, 72, (x, w, h) => { x.fillStyle = '#202124'; x.fillRect(0, 0, w, h); x.fillStyle = '#f1ece0'; x.font = 'bold 44px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TOP OF THE HILL', w * 0.25, h / 2 + 2); x.fillText('TOP OF THE HILL', w * 0.75, h / 2 + 2); }); }
function flagTex() { return tex(190, 100, (x, w, h) => { for (let i = 0; i < 13; i++) { x.fillStyle = i % 2 ? '#fff' : '#b22234'; x.fillRect(0, i * h / 13, w, h / 13 + 1); } x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, w * 0.4, h * 7 / 13); }); }
function pulpSign() { return tex(512, 230, (x, w, h) => { x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 900 150px "Luckiest Guy", sans-serif';
  x.lineWidth = 22; x.strokeStyle = '#ffffff'; x.strokeText('Pulp', w / 2, h / 2 + 10); x.fillStyle = '#e5242f'; x.fillText('Pulp', w / 2, h / 2 + 10);
  x.fillStyle = '#ffffff'; x.beginPath(); x.arc(w - 60, h / 2 + 40, 26, 0, 7); x.fill(); x.fillStyle = '#e5242f'; x.beginPath(); x.arc(w - 60, h / 2 + 40, 18, 0, 7); x.fill(); }); }
function handTex() { return tex(64, 64, (x, w, h) => { x.fillStyle = '#111'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff7a1a'; x.fillRect(22, 18, 22, 30); x.fillRect(18, 30, 6, 14); x.fillRect(24, 10, 4, 12); x.fillRect(30, 8, 4, 12); x.fillRect(36, 10, 4, 12); }); }
function utilArt() { return tex(256, 360, (x, w, h) => { x.fillStyle = '#f2efe6'; x.fillRect(0, 0, w, h); x.fillStyle = '#b9b2e6'; x.beginPath(); x.moveTo(0, 120); x.lineTo(150, 200); x.lineTo(0, 320); x.fill();
  x.fillStyle = '#9fdc7a'; x.beginPath(); x.moveTo(256, 220); x.lineTo(90, 300); x.lineTo(256, 360); x.fill(); x.fillStyle = '#161616'; x.beginPath(); x.arc(150, 120, 70, 0, 7); x.fill();
  x.strokeStyle = '#38e0c8'; x.lineWidth = 9; x.beginPath(); x.ellipse(120, 70, 60, 40, -0.4, 0, 7); x.stroke(); x.fillStyle = '#f2c230'; x.beginPath(); x.moveTo(150, 100); x.lineTo(230, 80); x.lineTo(160, 140); x.fill(); }); }
function scallop() { return tex(512, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#1f6b4e'; x.fillRect(0, 0, w, 30); for (let i = 0; i < w; i += 32) { x.beginPath(); x.arc(i + 16, 30, 16, 0, Math.PI); x.fill(); } }); }
function kuramaSign() { return tex(512, 112, (x, w, h) => { x.fillStyle = '#f6f6f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#1f6b6b'; x.font = 'bold 70px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('KURAMA', w / 2 + 30, h / 2 + 4);
  x.strokeStyle = '#1f6b6b'; x.lineWidth = 4; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(60, 78, 14 + k * 8, Math.PI, Math.PI * 2); x.stroke(); } }); }
function noren() { return tex(128, 400, (x, w, h) => { x.fillStyle = '#e8432e'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#fff'; x.font = 'bold 72px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; 'ラーメン'.split('').forEach((c, i) => x.fillText(c, w / 2, 70 + i * 86)); }); }
function openNeon() { return tex(64, 160, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#56ff8a'; x.font = 'bold 36px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; 'OPEN'.split('').forEach((c, i) => x.fillText(c, w / 2, 24 + i * 36)); }); }
function bjSign() { return tex(768, 100, (x, w, h) => { x.fillStyle = '#d9eef8'; x.fillRect(0, 0, w, h); x.fillStyle = '#2f6db3'; x.font = '900 64px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('BEN & JERRY’S', w / 2, h / 2 + 4); }); }
function bladeLabel(t, c) { return tex(320, 84, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(5, 5, w - 10, h - 10); x.fillStyle = '#fff'; x.font = '900 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2 + 2); }); }
function neonCone() { return tex(160, 200, (x, w, h) => { x.clearRect(0, 0, w, h); x.lineWidth = 6; x.strokeStyle = '#ff6fb0'; x.beginPath(); x.arc(w / 2, 70, 44, Math.PI, 0); x.stroke(); x.strokeStyle = '#ffb02e'; x.beginPath(); x.moveTo(w / 2 - 40, 82); x.lineTo(w / 2, 188); x.lineTo(w / 2 + 40, 82); x.closePath(); x.stroke(); }); }
function cosmicNeon() { return tex(512, 220, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#35e07a'; x.lineWidth = 8; x.strokeRect(20, 20, w - 40, h - 40); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 66px Georgia, serif';
  x.fillStyle = '#ff5a3c'; x.fillText('COSMIC', w / 2, 80); x.fillStyle = '#35e07a'; x.fillText('CANTINA', w / 2, 152); }); }
let _sgp; function sgPoster() { return _sgp ||= tex(256, 256, (x, w, h) => { x.fillStyle = '#1f5d5a'; x.fillRect(0, 0, w, h); x.fillStyle = '#efe6d8'; x.fillRect(20, 20, w - 40, h - 40);
  const blob = (c, cx, cy, r) => { x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }; blob('#b44a3a', 70, 80, 40); blob('#e9a0b0', 140, 110, 34); blob('#8bb84a', 190, 70, 30); blob('#f0d48a', 170, 190, 40); blob('#8a3a2a', 70, 180, 36); blob('#ffffff', 120, 200, 22);
  x.fillStyle = '#fff'; x.font = 'bold 34px "Nunito", sans-serif'; x.textAlign = 'center'; x.fillText('sweetgreen', w / 2, h / 2 + 10); }); }
function corrugated() { return tex(512, 96, (x, w, h) => { x.fillStyle = '#4f8f9c'; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 8) { x.fillStyle = '#6fb0bc'; x.fillRect(i, 0, 3, h); } x.fillStyle = '#1b1d20'; x.fillRect(0, h - 10, w, 10); }); }
function teamStore() { return tex(512, 64, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 46px "Nunito", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TEAM STORE', w / 2, h / 2 + 2); }); }
function jGrid() { return tex(512, 320, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#6f7680'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10); x.lineWidth = 4; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(i * w / 6, 0); x.lineTo(i * w / 6, h); x.stroke(); } for (let j = 1; j < 4; j++) { x.beginPath(); x.moveTo(0, j * h / 4); x.lineTo(w, j * h / 4); x.stroke(); }
  x.fillStyle = 'rgba(220,235,250,0.85)'; x.font = '34px Georgia, serif'; x.textAlign = 'center'; x.fillText('johnnytshirt.com', w / 2, 52); }); }
function jOval() { return tex(384, 96, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#a8d4ee'; x.beginPath(); x.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('johnny T-shirt', w / 2, h / 2 - 6); x.font = '14px Georgia, serif'; x.fillText('THE CAROLINA STORE', w / 2, h / 2 + 26); }); }
function fcStained() { return tex(320, 256, (x, w, h) => { x.fillStyle = '#6f7680'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8b98a'; x.fillRect(12, 12, w - 24, h - 24); for (let i = 0; i < 26; i++) { x.fillStyle = ['#9cc4c2', '#d9cfa8', '#7aa7a3', '#e6dfc8'][i % 4]; x.beginPath(); x.arc(20 + (i * 47) % (w - 40), 20 + (i * 71) % (h - 40), 14, 0, 7); x.fill(); }
  x.fillStyle = '#2f5f6b'; x.beginPath(); x.arc(w / 2, h / 2, 82, 0, 7); x.fill(); x.fillStyle = '#e9e4d2'; x.beginPath(); x.arc(w / 2, h / 2, 56, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 20px Georgia, serif'; x.textAlign = 'center'; x.fillText('FRANKLIN', w / 2, h / 2 - 62); x.fillText('CENTRE', w / 2, h / 2 + 76);
  x.fillStyle = '#6a7f86'; x.beginPath(); x.ellipse(w / 2, h / 2 - 18, 34, 12, 0, 0, 7); x.fill(); for (let k = -2; k <= 2; k++) x.fillRect(w / 2 + k * 13 - 2, h / 2 - 14, 4, 34); x.fillRect(w / 2 - 34, h / 2 + 18, 68, 6); }); }
function porthole() { return tex(128, 128, (x, w, h) => { x.fillStyle = '#9a5a43'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b3138'; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.fill(); x.fillStyle = '#9fcbe8'; x.fillRect(42, 50, 20, 40); x.fillStyle = '#1d3360'; x.fillRect(66, 50, 20, 40); }); }
function jBalcony() { return tex(256, 320, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#6f7680'; x.beginPath(); x.arc(w / 2, 70, 100, Math.PI, 0); x.fill(); x.fillStyle = '#e8e8e4'; x.beginPath(); x.arc(w / 2, 70, 86, Math.PI, 0); x.fill(); x.strokeStyle = '#9aa0a6'; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; x.beginPath(); x.moveTo(w / 2, 70); x.lineTo(w / 2 + Math.cos(a) * 86, 70 + Math.sin(a) * 86); x.stroke(); }
  x.fillStyle = '#2b3036'; x.fillRect(40, 78, w - 80, 230); x.strokeStyle = '#d8d8d4'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2, 78); x.lineTo(w / 2, 308); x.stroke(); x.strokeStyle = '#141414'; x.lineWidth = 4; x.strokeRect(10, 200, w - 20, 110); for (let i = 18; i < w - 10; i += 16) { x.beginPath(); x.moveTo(i, 200); x.lineTo(i, 310); x.stroke(); } }); }
function ccsSign() { return tex(1024, 120, (x, w, h) => { x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, w, h); x.fillStyle = '#3d4246'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '66px Georgia, serif'; x.fillText('CAROLINA COFFEE SHOP', w / 2, 46); x.font = 'italic 24px Georgia, serif'; x.fillText('• CHAPEL HILL’S OLDEST ORIGINAL RESTAURANT •', w / 2, 98); }); }
function whitePanes() { return tex(256, 320, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#f7f6f2'; x.lineWidth = 12; x.strokeRect(6, 6, w - 12, h - 12); x.lineWidth = 6; for (let i = 1; i < 3; i++) { x.beginPath(); x.moveTo(i * w / 3, 0); x.lineTo(i * w / 3, h); x.stroke(); } for (let j = 1; j < 4; j++) { x.beginPath(); x.moveTo(0, j * h / 4); x.lineTo(w, j * h / 4); x.stroke(); } }); }
function ccsBlade() { return tex(256, 160, (x, w, h) => { x.fillStyle = '#2f3a48'; x.fillRect(0, 0, w, h); x.fillStyle = '#eef0f2'; x.font = 'bold 34px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CAROLINA', w / 2, 70); x.font = '18px Georgia, serif'; x.fillText('COFFEE SHOP', w / 2, 110); }); }
function transomGlass() { return tex(512, 128, (x, w, h) => { x.fillStyle = '#4a4f55'; x.fillRect(0, 0, w, h); x.strokeStyle = '#6b7178'; x.lineWidth = 2; for (let i = 0; i < w; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j < h; j += 16) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
  x.fillStyle = '#c9a77a'; x.fillRect(0, h - 22, w, 22); x.strokeStyle = '#9a7c56'; x.lineWidth = 2; for (let i = 0; i < w; i += 48) x.strokeRect(i + 4, h - 20, 40, 16); }); }
function sign1922() { return tex(384, 240, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#5c646b'; x.beginPath(); const c = 28; x.moveTo(c, 0); x.lineTo(w - c, 0); x.lineTo(w, c); x.lineTo(w, h - c); x.lineTo(w - c, h); x.lineTo(c, h); x.lineTo(0, h - c); x.lineTo(0, c); x.closePath(); x.fill();
  x.strokeStyle = '#e8e8e4'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#f4f4f0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '120px Georgia, serif'; x.fillText('1922', w / 2, 100); x.font = 'bold 22px Georgia, serif'; x.fillText('by CAROLINA COFFEE SHOP', w / 2, 196); }); }
function amberSign() { return tex(512, 72, (x, w, h) => { x.fillStyle = '#1a1a1c'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9b25a'; x.font = 'bold 40px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('AMBER   ALLEY', w / 2, h / 2 + 2); }); }
function skylight() { return tex(128, 256, (x, w, h) => { x.fillStyle = 'rgba(220,235,245,0.7)'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a3c40'; x.lineWidth = 4; for (let i = 0; i <= w; i += 42) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 42) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } }); }
function upWin() { return tex(256, 192, (x, w, h) => { x.fillStyle = '#5c6066'; x.fillRect(0, 0, w, h); x.fillStyle = '#9bb4c6'; for (const [a, b] of [[10, 0.5], [0.5, 1]]) {} x.fillRect(12, 12, w / 2 - 18, h - 24); x.fillRect(w / 2 + 6, 12, w / 2 - 18, h - 24); x.fillStyle = '#5c6066'; x.fillRect(12, h * 0.45, w - 24, 6); x.fillStyle = '#d8d2c2'; x.fillRect(0, h - 10, w, 10); }); }
let _slate; function slate() { return _slate ||= tex(256, 128, (x, w, h) => { const c = ['#6f7276', '#8a7a78', '#7e8890', '#9a8f88', '#62676d']; for (let r = 0; r < 8; r++) for (let k = -1; k < 9; k++) { x.fillStyle = c[(r * 3 + k * 7 + 50) % 5]; x.fillRect(k * 30 + (r % 2) * 15 + 1, r * 16 + 1, 28, 14); } }); }
function tailgateSign() { return tex(256, 168, (x, w, h) => { x.fillStyle = '#1b1b1d'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 30); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(16, 16, w - 32, h - 32, 24); x.fill();
  x.fillStyle = '#7fb6e0'; x.beginPath(); x.ellipse(w / 2, h / 2, 96, 56, 0, 0, 7); x.fill(); x.fillStyle = '#1d3f8a'; x.font = '900 46px "Luckiest Guy", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('TAILGATE', w / 2, h / 2 - 6); x.font = 'italic bold 16px Georgia, serif'; x.fillText('Shrunken Head', w / 2, h / 2 + 30); }); }
function slats() { return tex(128, 128, (x, w, h) => { x.fillStyle = '#b8323a'; x.fillRect(0, 0, w, h); for (let j = 0; j < h; j += 16) { x.fillStyle = '#8c2129'; x.fillRect(0, j + 12, w, 4); x.fillStyle = '#cf4a50'; x.fillRect(0, j, w, 2); } x.fillStyle = '#7a1c22'; x.fillRect(w / 2 - 2, 0, 4, h); }); }
const _ft = {};
// a half-dome (scalloped canvas) awning centred at position a, width w, bottom at height y, sticking out p metres
function makeDome(at, ang, grp) { return (a, w, y, p = 0.75) => { const g = new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI, 0, Math.PI / 2); g.scale(w, w * 0.62, p * 2);
  const m = new THREE.Mesh(g, toon(0x6f625a, { side: THREE.DoubleSide })); const [x, z] = at(a, -0.2); m.position.set(x, y, z); m.rotation.y = ang + Math.PI; m.castShadow = true; grp.add(m); }; }
function customFront(look, R) {
  const { a0, a1, mid, dm, door, Wb, GROUND, H, L, plane, box, at, ang, grp } = R;
  const T = (k, f) => _ft[k] ||= f(), dome = makeDome(at, ang, grp);
  const tables = (list) => { for (const a of list) { box(a - 0.75, a + 0.75, -2.7, -1.9, 0.72, 0.78, '#3c4148', false); for (const d of [-2.95, -1.65]) box(a - 0.75, a + 0.75, d - 0.13, d + 0.13, 0.42, 0.47, '#3c4148', false);
    for (const s of [-0.6, 0.6]) box(a + s - 0.04, a + s + 0.04, -2.9, -1.7, 0, 0.72, '#2b2f34', false); } };
  if (look === 'timeout') {
    // black-and-white striped awning over the window, name on its valance; white grid windows above; picnic tables out front
    const w0 = dm + door / 2 + 0.1, w1 = a1 - 0.3, wm = (w0 + w1) / 2, ww = w1 - w0;
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(ww, 1.5), toon(0xffffff, { map: stripes(['#111', '#f4f4f4']), side: THREE.DoubleSide, noCache: true }));
    const [x, z] = at(wm, -0.62); aw.position.set(x, 2.7, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.15; aw.castShadow = true; grp.add(aw);
    plane(ww, 0.36, new THREE.MeshBasicMaterial({ map: T('tov', timeoutValance), side: THREE.DoubleSide }), wm, -1.32, 2.21, Math.PI);
    if (GROUND - 3.2 > 0.5) plane(Wb - 0.8, GROUND - 3.35, new THREE.MeshBasicMaterial({ map: T('grid', gridWin) }), mid, -0.21, (3.2 + GROUND - 0.15) / 2, Math.PI);
    box(dm - door / 2 - 0.1, dm + door / 2 + 0.1, -0.08, 0.05, 3.05, 3.2, '#e9e9e9', false);
    tables([wm - ww * 0.22, wm + ww * 0.25]);
  } else if (look === 'fourcorners') {
    // full-width black awning (name + Est 1978 on the slope, menu on the valance), gooseneck lamps, gold name band across the glass
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.2, 1.6), new THREE.MeshBasicMaterial({ map: T('fcA', fcAwning), side: THREE.DoubleSide }));
    const [x, z] = at(mid, -0.66); aw.position.set(x, 3.15, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.05; aw.castShadow = true; grp.add(aw);
    plane(Wb - 0.2, 0.42, new THREE.MeshBasicMaterial({ map: T('fcV', fcValance), side: THREE.DoubleSide }), mid, -1.36, 2.6, Math.PI);
    plane(Wb - 1.0, 0.36, new THREE.MeshBasicMaterial({ map: T('fcB', fcBand) }), (dm + door / 2 + a1) / 2, -0.04, 1.95, Math.PI);
    for (const a of [mid - Wb * 0.22, mid + Wb * 0.12]) { box(a - 0.03, a + 0.03, -0.9, 0, 3.95, 4.0, '#2a2c30', false); box(a - 0.14, a + 0.14, -1.0, -0.78, 3.72, 3.92, '#2a2c30', false); }
    if (GROUND - 4.0 > 0.3) plane(Wb * 0.7, Math.min(1.2, GROUND - 4.0), new THREE.MeshBasicMaterial({ map: T('grid', gridWin) }), mid, -0.21, (4.1 + GROUND) / 2, Math.PI);
  } else if (look === 'wf' || look === 'ths') {
    // long straight-front awnings: light blue for the bank, navy for Tarheel Station; ATMs in the open lobby
    const wf = look === 'wf', aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.1, 1.2), toon(wf ? 0x5ea5dc : 0x23306b, { side: THREE.DoubleSide, noCache: true }));
    const [x, z] = at(mid, -0.45); aw.position.set(x, 3.85, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.0; aw.castShadow = true; grp.add(aw);
    plane(Wb - 0.1, 1.05, new THREE.MeshBasicMaterial({ map: T(look, wf ? wfSign : thsSign), side: THREE.DoubleSide }), mid, -0.95, 2.95, Math.PI);
    if (wf) for (const k of [0.3, 0.5]) { const a = a0 + Wb * k; box(a - 0.38, a + 0.38, 1.6, 1.75, 0.6, 2.0, '#e5c75a'); box(a - 0.26, a + 0.26, 1.55, 1.6, 1.15, 1.6, '#2a3038', false); box(a - 0.3, a + 0.3, 1.55, 1.6, 1.75, 1.92, '#b3261e', false); }
  } else if (look === 'hibachi') {
    // black sign band between red-and-white pinstripes, red "Hibachi" with an "& company" tag; window lettering
    plane(Wb - 0.3, 1.25, new THREE.MeshBasicMaterial({ map: T('hib', hibSign) }), mid, -0.21, 3.6, Math.PI);
    plane((dm - door / 2) - a0 - 0.6, 0.9, new THREE.MeshBasicMaterial({ map: T('hibw', hibWin), transparent: true }), (a0 + 0.3 + dm - door / 2) / 2, -0.03, 2.05, Math.PI);
  } else if (look === 'shb') {
    // flat light-blue canopy, name on its edge; white pilasters with blue footprints
    box(a0 + 0.2, a1 - 0.2, -1.2, 0, 3.15, 3.27, '#a9d2ee', false);
    plane(Wb - 0.4, 0.26, new THREE.MeshBasicMaterial({ map: T('shbE', shbEdge), side: THREE.DoubleSide }), mid, -1.21, 3.2, Math.PI);
    for (const a of [a0 + 0.3, a1 - 0.3]) plane(0.55, 2.9, new THREE.MeshBasicMaterial({ map: T('feet', feetPanel) }), a, -0.25, 1.45, Math.PI);
  } else if (look === 'yaya') {
    // dark wood-panel sign band, white lettering; black-framed glass grid
    plane(Wb - 0.3, 1.0, new THREE.MeshBasicMaterial({ map: T('yaya', yayaSign) }), mid, -0.21, 3.55, Math.PI);
    for (let k = 1; k < 4; k++) box(a0 + 0.3 + (Wb - 0.6) * k / 4 - 0.04, a0 + 0.3 + (Wb - 0.6) * k / 4 + 0.04, -0.06, 0.04, 0.4, 3.0, '#1a1a1c', false);
    box(a0 + 0.3, a1 - 0.3, -0.06, 0.04, 1.95, 2.02, '#1a1a1c', false);
  } else if (look === 'starbucks') {
    // brick corner with a frosted glass canopy and white STARBUCKS letters; Top of the Hill's black rooftop pavilion,
    // white balustrade and flag up top
    box(a0 + 0.3, a1 - 0.3, -1.7, -0.17, 3.0, 3.12, '#2a2d31', false);
    plane(Wb - 0.6, 1.5, new THREE.MeshBasicMaterial({ color: 0xe8f0f2, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), mid, -0.95, 3.13, Math.PI); { const cp = grp.children[grp.children.length - 1]; cp.rotation.order = 'YXZ'; cp.rotation.x = -Math.PI / 2; }
    for (let k = 0; k < 6; k++) { const a = a0 + 0.5 + (Wb - 1) * k / 5; box(a - 0.03, a + 0.03, -1.7, -0.17, 3.12, 3.45, '#2a2d31', false); }
    plane(Math.min(Wb - 1, 4.2), Math.min(Wb - 1, 4.2) * 0.14, new THREE.MeshBasicMaterial({ map: T('sbx', sbuxSign), transparent: true }), mid, -0.3, 3.75, Math.PI);
    { const r = Math.min(1.5, H ? H - GROUND - 1.2 : 1.2); if (r > 0.6) plane(r, r, new THREE.MeshBasicMaterial({ map: T('sbxD', sbuxDisc), transparent: true }), mid, -0.24, GROUND + 0.35 + r / 2, Math.PI); }
    box(a0, a1, -0.5, -0.17, GROUND - 0.3, GROUND, '#ece6d8', false);
    if (H) { const rw0 = a0 - 1.6, rw1 = a1 + 1.6;
      plane(rw1 - rw0, 0.95, new THREE.MeshBasicMaterial({ map: T('bal', balustrade), transparent: true, side: THREE.DoubleSide }), (rw0 + rw1) / 2, -0.25, H + 0.48, Math.PI);
      box(rw0, rw1, -0.45, -0.17, H - 0.25, H, '#ece6d8', false);
      box(rw0 + 0.6, rw1 - 0.6, 0.9, 3.6, H, H + 2.6, '#202124');
      plane(rw1 - rw0 - 1.2, 1.3, new THREE.MeshBasicMaterial({ map: T('toth', tothWin) }), (rw0 + rw1) / 2, 0.88, H + 1.25, Math.PI);
      box(rw0 + 0.3, rw1 - 0.3, 0.5, 3.9, H + 2.6, H + 2.75, '#9aa0a5', false);
      plane(rw1 - rw0 - 1.2, 0.55, new THREE.MeshBasicMaterial({ map: T('tothS', tothSign) }), (rw0 + rw1) / 2, 0.86, H + 2.3, Math.PI);
      const [fx, fz] = at((rw0 + rw1) / 2, 2.2); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 5, 8), toon(0xf1f1ee)); pole.position.set(fx, H + 2.75 + 2.5, fz); grp.add(pole);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8), new THREE.MeshBasicMaterial({ map: T('flag', flagTex), side: THREE.DoubleSide })); fl.position.set(fx, H + 2.75 + 4.5, fz); fl.rotation.y = ang + Math.PI / 2; fl.translateX(0.78); grp.add(fl); }
  } else if (look === 'sbuxbay') {
    // the Franklin St side of the same Starbucks: matching dark canopy rail, green badge and the white name
    box(a0 + 0.3, a1 - 0.3, -1.2, -0.17, 3.0, 3.12, '#2a2d31', false);
    for (let k = 0; k < 4; k++) { const a = a0 + 0.5 + (Wb - 1) * k / 3; box(a - 0.03, a + 0.03, -1.2, -0.17, 3.12, 3.4, '#2a2d31', false); }
    const sw = Math.min(Wb - 2, 3.6); plane(sw, sw * 0.14, new THREE.MeshBasicMaterial({ map: T('sbx', sbuxSign), transparent: true }), mid + 0.55, -0.3, 3.75, Math.PI);
    plane(0.95, 0.95, new THREE.MeshBasicMaterial({ map: T('sbxD', sbuxDisc), transparent: true }), mid + 0.55 - sw / 2 - 0.6, -0.3, 3.75, Math.PI);
  } else if (look === 'amber') {
    // Amber Alley, right beside Sutton's: a narrow passage under a black arched AMBER ALLEY sign; the rest is the cream two-storey front continuing from Yaya Tea, with big windows upstairs
    const x0 = 0.15, x1 = 3.1, xm = (x0 + x1) / 2;
    plane(x1 - x0, Math.min(H, 7.5), new THREE.MeshBasicMaterial({ color: 0x2a2622 }), xm, -0.22, Math.min(H, 7.5) / 2, Math.PI);
    box(x0, x1, -0.6, -0.2, 0, 0.04, '#b9876b');
    const arc = new THREE.Mesh(new THREE.TorusGeometry((x1 - x0) / 2 + 0.1, 0.05, 6, 20, Math.PI), toon(0x1a1a1c)); const [ax, az] = at(xm, -0.5); arc.position.set(ax, 3.4, az); arc.rotation.y = ang; grp.add(arc);
    plane(x1 - x0 - 0.2, 0.36, new THREE.MeshBasicMaterial({ map: T('amber', amberSign), transparent: true, side: THREE.DoubleSide }), xm, -0.52, 3.95, Math.PI);
    const r0 = x1 + 0.4; box(r0, L - 0.1, -0.32, -0.17, 3.0, 3.35, '#efe9da'); box(r0, L - 0.1, -0.32, -0.17, H - 0.45, H - 0.1, '#efe9da');
    for (const k of [0.3, 0.72]) plane(Math.min(3, (L - r0) * 0.36), Math.min(2.4, H - 4.6), new THREE.MeshBasicMaterial({ map: T('upw', upWin) }), r0 + (L - r0) * k, -0.2, (3.6 + H - 0.6) / 2, Math.PI);
    box(x1 + 0.1, x1 + 0.12, -0.5, -0.2, 3.85, 3.88, '#5d6368'); box(x1 - 0.2, x1 + 0.15, -0.62, -0.46, 3.65, 3.85, '#5d6368');
  } else if (look === 'tailgate') {
    // Shrowd Building: slate mansard awning with a cream gable over the door, silver-framed glass, a blade sign
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb + 0.2, 1.5), toon(0xffffff, { map: slate(), side: THREE.DoubleSide, noCache: true })); const [x, z] = at(mid, -0.6); aw.position.set(x, 3.65, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -0.75; aw.castShadow = true; grp.add(aw);
    box(a0 - 0.1, a1 + 0.1, -1.15, -0.17, 3.0, 3.15, '#efe6cf', false);
    { const s = new THREE.Shape(); s.moveTo(-1.6, 0); s.lineTo(1.6, 0); s.lineTo(0, 1.3); s.lineTo(-1.6, 0); const gb = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false }), toon(0xefe6cf)); const [gx, gz] = at(dm, -1.15); gb.position.set(gx, 3.15, gz); gb.rotation.y = ang; grp.add(gb); }
    for (const a of [a0 + 0.2, dm - door / 2, dm + door / 2, mid + Wb * 0.25, a1 - 0.2]) box(a - 0.05, a + 0.05, -0.28, -0.18, 0, 3.0, '#b8bcc0', false);
    box(a0 + 0.2, a1 - 0.2, -0.28, -0.18, 2.25, 2.32, '#b8bcc0', false);
    plane(1.0, 0.65, new THREE.MeshBasicMaterial({ map: T('tg', tailgateSign), transparent: true, side: THREE.DoubleSide }), dm - 0.8, -0.9, 3.95, Math.PI / 2);
  } else if (look === 'kurama') {
    // scalloped green awnings, a white KURAMA plate on the first, a red ramen banner on a pole, green OPEN neon
    const n = Math.max(1, Math.round(Wb / 3.2));
    for (let k = 0; k < n; k++) { const p0 = a0 + Wb * k / n + 0.15, p1 = a0 + Wb * (k + 1) / n - 0.15, pm = (p0 + p1) / 2;
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(p1 - p0, 1.2), toon(0x1f6b4e, { side: THREE.DoubleSide, noCache: true })); const [x, z] = at(pm, -0.5); aw.position.set(x, 3.2, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -0.95; aw.castShadow = true; grp.add(aw);
      plane(p1 - p0, 0.22, new THREE.MeshBasicMaterial({ map: T('scal', scallop), transparent: true, side: THREE.DoubleSide }), pm, -1.0, 2.62, Math.PI); }
    plane(Math.min(2.4, Wb / n), 0.5, new THREE.MeshBasicMaterial({ map: T('kur', kuramaSign) }), a1 - Wb / n / 2, -0.24, 3.95, Math.PI);
    const [bx, bz] = at(dm - door / 2 - 0.5, -1.0); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6), toon(0x2a2a2a)); pole.position.set(bx, 1.2, bz); grp.add(pole);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.7), new THREE.MeshBasicMaterial({ map: T('nore', noren), side: THREE.DoubleSide })); const [nx2, nz2] = at(dm - door / 2 - 0.2, -1.0); ban.position.set(nx2, 1.45, nz2); ban.rotation.y = ang + Math.PI; grp.add(ban);
    plane(0.3, 0.75, new THREE.MeshBasicMaterial({ map: T('open', openNeon), transparent: true }), dm - door / 2 - 0.35, -0.03, 1.8, Math.PI);
  } else if (look === 'benjerry') {
    // dark fascia with a light-blue name panel, a stack of hanging blade signs, a neon cone in the window
    box(a0, a1, -0.6, -0.17, 3.0, 3.9, '#2a2b2e', false);
    plane(Math.min(Wb - 0.6, 4.6), 0.6, new THREE.MeshBasicMaterial({ map: T('bj', bjSign) }), mid, -0.61, 3.45, Math.PI);
    ['BEN & JERRY’S|#1b1b1b', 'ICE CREAM|#2f6db3', 'CAKES|#2e8b3d', 'SMOOTHIES|#7b2f8a'].forEach((t, k) => { const [txt, col] = t.split('|'); const p = plane(0.9, 0.24, new THREE.MeshBasicMaterial({ map: T('bjb' + k, () => bladeLabel(txt, col)), side: THREE.DoubleSide }), a0 + 0.6, -0.75, 3.55 - k * 0.3, Math.PI / 2); });
    plane(0.8, 1.0, new THREE.MeshBasicMaterial({ map: T('cone', neonCone), transparent: true }), a0 + Wb * 0.25, -0.03, 1.6, Math.PI);
  } else if (look === 'cosmic') {
    // cream-painted surround with blue window trim and fluted pilasters, a navy soffit overhang, red and green neon in the window, bistro tables
    box(a0, a1, -0.27, -0.17, 3.0, 3.9, '#f2eee2', false); box(a0, a1, -1.1, -0.17, 3.9, 4.05, '#24324e', false);
    for (const a of [a0 + 0.15, dm - door / 2 - 0.15, a1 - 0.15]) box(a - 0.12, a + 0.12, -0.32, -0.17, 0, 3.0, '#f4f1e8', false);
    box(a0 + 0.3, dm - door / 2 - 0.3, -0.24, -0.17, 0.4, 0.55, '#3a5d9a', false); box(a0 + 0.3, dm - door / 2 - 0.3, -0.24, -0.17, 2.75, 2.9, '#3a5d9a', false);
    box(dm - door / 2, dm + door / 2, -0.24, -0.17, 0, 2.6, '#f4f1e8', false);
    plane(Math.min(2.2, (dm - door / 2 - a0) * 0.7), 0.9, new THREE.MeshBasicMaterial({ map: T('cos', cosmicNeon), transparent: true }), (a0 + dm - door / 2) / 2, -0.03, 2.2, Math.PI);
    for (let k = 0; k < 3; k++) { const a = a0 + 0.9 + k * 1.3; if (a > a1 - 0.6) break; const [cx, cz] = at(a, -1.5); const t = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.6), toon(0x9a6b3e)); t.position.set(cx, 0.74, cz); t.rotation.y = ang; grp.add(t);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.5), toon(0x1b1b1b, { wireframe: true })); l.position.set(cx, 0.37, cz); l.rotation.y = ang; grp.add(l); }
  } else if (look === 'sweetgreen') {
    // brick with a teal corrugated band over the shopfront; teal food-photo panels on the windows; teal doors
    plane(Wb - 0.3, 1.0, new THREE.MeshBasicMaterial({ map: T('corr', corrugated) }), mid, -0.23, 3.4, Math.PI);
    box(dm - door / 2, dm + door / 2, -0.24, -0.17, 0, 2.6, '#1f5d5a', false);
    box(a0 + 0.2, a1 - 0.2, -0.26, -0.17, 2.85, 2.95, '#1b1d20', false);
  } else if (look === 'teamstore') {
    // white pilastered surround around a dark display window, TEAM STORE across the bottom of the glass
    box(a0, a1, -0.3, -0.17, 3.0, 3.9, '#f3f1ea', false); for (const a of [a0 + 0.2, a1 - 0.2]) box(a - 0.2, a + 0.2, -0.32, -0.17, 0, 3.0, '#f3f1ea', false);
    plane(Math.min(2.6, dm - door / 2 - a0 - 0.6), 0.32, new THREE.MeshBasicMaterial({ map: T('ts', teamStore), transparent: true }), (a0 + dm - door / 2) / 2, -0.03, 0.9, Math.PI);
  } else if (look === 'johnny') {
    // brick; big grey-framed grid window with the oval johnny T-shirt sign over it; the Franklin Centre passage with its
    // stained-glass panel; a round porthole window; balcony with a fanlight window upstairs; gooseneck lamps
    const wEnd = dm - door / 2 - 0.5;
    plane(wEnd - a0 - 0.3, 2.5, new THREE.MeshBasicMaterial({ map: T('jgrid', jGrid), transparent: true }), (a0 + 0.3 + wEnd) / 2, -0.03, 1.75, Math.PI);
    box(a0 + 0.1, wEnd + 0.15, -0.36, -0.17, 3.0, 3.2, '#6f7680', false);
    plane(1.7, 0.42, new THREE.MeshBasicMaterial({ map: T('joval', jOval), transparent: true }), (a0 + wEnd) / 2, -0.38, 3.45, Math.PI);
    plane(door + 0.8, 2.9, new THREE.MeshBasicMaterial({ color: 0x1a1512 }), dm, -0.21, 1.45, Math.PI);
    box(dm - door / 2 - 0.5, dm + door / 2 + 0.5, -0.9, -0.17, 2.95, 3.1, '#6f7680', false);
    plane(door + 0.6, Math.min(1.2, GROUND - 3.3), new THREE.MeshBasicMaterial({ map: T('fc', fcStained) }), dm, -0.22, (3.2 + GROUND) / 2, Math.PI);
    const pw = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ map: T('port', porthole) })); const [ox, oz] = at(wEnd + 0.25, -0.22); pw.position.set(ox, 1.5, oz); pw.rotation.y = ang + Math.PI; grp.add(pw);
    if (H - GROUND > 2) { plane(1.4, 1.7, new THREE.MeshBasicMaterial({ map: T('jbal', jBalcony), transparent: true }), (a0 + wEnd) / 2, -0.22, GROUND + 1.3, Math.PI); box((a0 + wEnd) / 2 - 0.95, (a0 + wEnd) / 2 + 0.95, -0.7, -0.17, GROUND + 0.35, GROUND + 0.5, '#6f7680', false); }
    for (const a of [dm - 0.7, dm + 0.7]) { box(a - 0.02, a + 0.02, -0.5, -0.2, GROUND - 0.15, GROUND - 0.11, '#5f6b62', false); box(a - 0.15, a + 0.15, -0.6, -0.42, GROUND - 0.32, GROUND - 0.15, '#5f6b62', false); }
  } else if (look === 'ccs') {
    // white storefront: name band with the tagline, white multi-pane windows, wood door, gooseneck lamps, a hanging blade sign, grey planters
    box(a0, a1, -0.3, -0.17, 3.0, 4.1, '#f7f6f2', false);
    plane(Math.min(Wb - 0.6, 5.4), 0.62, new THREE.MeshBasicMaterial({ map: T('ccsS', ccsSign) }), mid, -0.31, 3.6, Math.PI);
    for (const [p0, p1] of [[a0 + 0.3, dm - door / 2], [dm + door / 2, a1 - 0.3]]) if (p1 - p0 > 0.6) plane(p1 - p0, 2.55, new THREE.MeshBasicMaterial({ map: T('ccsW', whitePanes), transparent: true }), (p0 + p1) / 2, -0.03, 1.73, Math.PI);
    box(dm - door / 2 + 0.05, dm + door / 2 - 0.05, -0.24, -0.17, 0, 2.6, '#7a4a2c', false);
    for (const a of [a0 + 1.2, mid, a1 - 1.2]) { box(a - 0.02, a + 0.02, -0.55, -0.3, 4.15, 4.19, '#2d3436', false); box(a - 0.16, a + 0.16, -0.66, -0.46, 3.95, 4.15, '#2d3436', false); }
    plane(0.9, 0.55, new THREE.MeshBasicMaterial({ map: T('ccsB', ccsBlade), side: THREE.DoubleSide }), a0 + 0.2, -0.75, 4.4, Math.PI / 2);
    for (const a of [a0 + 0.9, a1 - 0.9]) { box(a - 0.6, a + 0.6, -2.2, -1.6, 0, 0.6, '#5f6b74'); const [sx, sz] = at(a, -1.9); const sh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), toon(0x3f7a3a)); sh.position.set(sx, 0.85, sz); sh.scale.set(1.3, 0.75, 0.7); grp.add(sh); }
  } else if (look === 'n1922') {
    // cream building; dark green storefront frame under a patterned glass transom; grey clipped-corner 1922 plate; plain windows; gooseneck lamps
    plane(Wb - 0.3, Math.min(1.2, GROUND - 3.1), new THREE.MeshBasicMaterial({ map: T('trans', transomGlass) }), mid, -0.22, (3.1 + GROUND) / 2, Math.PI);
    box(a0 + 0.15, a1 - 0.15, -0.3, -0.17, 2.95, 3.1, '#3f5b48', false); for (const a of [a0 + 0.2, a1 - 0.2]) box(a - 0.07, a + 0.07, -0.3, -0.17, 0, 3.0, '#3f5b48', false);
    plane(1.5, 0.95, new THREE.MeshBasicMaterial({ map: T('n1922', sign1922), transparent: true }), mid + Wb * 0.12, -0.32, 3.75, Math.PI);
    for (const a of [a1 - 0.8, a1 - 2.2]) { box(a - 0.02, a + 0.02, -0.55, -0.3, GROUND - 0.2, GROUND - 0.16, '#3d4246', false); box(a - 0.17, a + 0.17, -0.66, -0.46, GROUND - 0.42, GROUND - 0.2, '#3d4246', false); }
    for (let k = 0; k < 2; k++) { const [cx, cz] = at(a0 + 1.2 + k * 1.8, -1.6); const t = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), toon(0x55595e)); t.position.set(cx, 0.74, cz); t.rotation.y = ang; grp.add(t); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), toon(0x55595e)); l.position.set(cx, 0.36, cz); grp.add(l); }
  } else if (look === 'pulp' || look === 'pulpside') {
    // dark brick, black straight awnings over warm-lit windows with an orange bench rail; red neon PULP over the corner bay;
    // on the corner a wooden pole with a walk signal and a painted utility box
    const bays = look === 'pulp' ? [[a0 + 0.2, a1 - 0.2]] : (n => Array.from({ length: n }, (_, k) => [a0 + Wb * k / n + 0.4, a0 + Wb * (k + 1) / n - 0.4]))(Math.max(1, Math.round(Wb / 6)));
    for (const [p0, p1] of bays) { const pm = (p0 + p1) / 2, aw = new THREE.Mesh(new THREE.PlaneGeometry(p1 - p0, 1.3), toon(0x17181b, { side: THREE.DoubleSide, noCache: true }));
      const [x, z] = at(pm, -0.55); aw.position.set(x, 3.25, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.1; aw.castShadow = true; grp.add(aw);
      box(p0, p1, -1.12, -1.05, 2.72, 3.0, '#17181b', false); box(p0 + 0.1, p1 - 0.1, -0.26, -0.18, 0.55, 0.75, '#e8622c', false); }
    if (look === 'pulp') {
      plane(Math.min(2.4, Wb * 0.5), Math.min(2.4, Wb * 0.5) * 0.45, new THREE.MeshBasicMaterial({ map: T('pulp', pulpSign), transparent: true }), a0 + Math.min(2.0, Wb * 0.35), -0.22, 3.95, Math.PI);
      const [px, pz] = at(-1.6, -2.8); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 9, 10), toon(0x6b5a48)); pole.position.set(px, 4.5, pz); pole.castShadow = true; grp.add(pole);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.22), toon(0x1e1f22)); ws.position.set(px, 2.9, pz); ws.rotation.y = ang; grp.add(ws);
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ map: T('hand', handTex) })); const [hx, hz] = at(-1.6, -2.95); wf.position.set(hx, 2.9, hz); wf.rotation.y = ang + Math.PI; grp.add(wf);
      const ub = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.3, 0.6), [0, 1, 2, 3, 4, 5].map(k => k === 2 || k === 3 ? toon(0x3c4a3a) : new THREE.MeshBasicMaterial({ map: T('ubox', utilArt) })));
      const [bx, bz] = at(-0.6, -2.4); ub.position.set(bx, 0.65, bz); ub.rotation.y = ang; ub.castShadow = true; grp.add(ub);
    } else box(a0, a1, -0.27, -0.18, 3.45, 3.75, '#2a1e1a', false);
  } else if (look === 'canes') {
    // dark brick corner, black canopy with RAISING CANE'S in white, dark window frames, a red Cane's panel and a neon blade upstairs
    box(a0 + 0.2, a1 - 0.2, -1.0, -0.17, 3.05, 3.35, '#151517', false);
    plane(Math.min(Wb * 0.55, 4.2), Math.min(Wb * 0.55, 4.2) * 0.17, new THREE.MeshBasicMaterial({ map: T('cn', canesSign), transparent: true }), a0 + Wb * 0.35, -0.6, 3.75, Math.PI);
    plane(1.5, 1.0, new THREE.MeshBasicMaterial({ map: T('cnr', canesPanel) }), a0 + 1.1, -0.2, 1.6, Math.PI);
    for (let k = 0; k < 4; k++) { const a = a0 + 2.0 + (a1 - a0 - 2.4) * k / 3; box(a - 0.06, a + 0.06, -0.26, -0.17, 0, 3.0, '#1c1c1e', false); }
    plane(0.5, 1.8, new THREE.MeshBasicMaterial({ map: T('cnb', canesBlade), side: THREE.DoubleSide }), a1 - 1.2, -0.7, GROUND + 1.2, Math.PI / 2);
  } else if (look === 'supdogs') {
    // from the photo: terracotta wall with the SUP DOGS letters mounted on it, a flat white canopy whose silver fascia carries the menu,
    // and white tie rods angling up from the canopy edge to the wall
    const top = Math.max(GROUND, 4.6);
    box(a0, a1, -0.25, -0.17, 3.0, top, '#bf5a43', false);
    const sw = Math.min(Wb - 0.4, 4.6); plane(sw, sw * 0.254, new THREE.MeshBasicMaterial({ map: T('sd', supSign), transparent: true }), mid, -0.27, 3.35 + sw * 0.127 + 0.05, Math.PI);
    const CD = -1.5; box(a0 - 0.05, a1 + 0.05, CD, -0.17, 2.98, 3.06, '#f1f1ef', false);
    plane(Wb + 0.1, 0.34, new THREE.MeshBasicMaterial({ map: T('sdm', () => supMenu((Wb + 0.1) / 0.34)) }), mid, CD - 0.01, 3.17, Math.PI);
    box(a0 - 0.05, a1 + 0.05, CD + 0.02, CD + 0.06, 3.0, 3.34, '#d9dde1', false);
    const rodM = toon(0xf4f4f2);
    for (const k of [0.07, 0.24, 0.76, 0.93]) { const a = a0 + Wb * k, [x0, z0] = at(a, CD + 0.12), [x1, z1] = at(a + (k < 0.5 ? -0.25 : 0.25), -0.2);
      const p0 = new THREE.Vector3(x0, 3.3, z0), p1 = new THREE.Vector3(x1, Math.min(top + 0.4, 4.9), z1), dv = p1.clone().sub(p0), len = dv.length();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 6), rodM); rod.position.copy(p0).addScaledVector(dv, 0.5); rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); grp.add(rod);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.04), rodM); pl.position.copy(p1); pl.rotation.y = ang; grp.add(pl); }
  } else if (look === 'epilogue' || look === 'prologue') {
    // cream-painted block: arched entry with a dome awning and a white column, a sign board, dome awnings over the upstairs windows
    const ep = look === 'epilogue';
    box(a0, a1, -0.26, -0.17, 3.0, GROUND, '#ecece3', false);
    dome(dm, Math.max(1.6, door + 0.4), 2.7);
    box(dm + door / 2 + 0.25, dm + door / 2 + 0.45, -0.45, -0.25, 0, 2.7, '#f4f4ef', false);
    const sx0 = dm + door / 2 + 0.6, sx1 = a1 - 0.3; plane(sx1 - sx0, Math.min(0.75, (sx1 - sx0) * 0.18), new THREE.MeshBasicMaterial({ map: T(look, ep ? epSign : proSign) }), (sx0 + sx1) / 2, -0.28, 3.45, Math.PI);
    if (H - GROUND > 2) for (const k of [0.25, 0.75]) { const a = a0 + Wb * k; plane(0.95, 1.7, new THREE.MeshBasicMaterial({ map: T('balw', balconyWin) }), a, -0.21, GROUND + 1.4, Math.PI); dome(a, 1.15, GROUND + 2.35, 0.55); }
  } else if (look === 'cms') {
    // grey stucco, dark brown name plate high up, a dark peaked awning with the name on its valance
    plane(Math.min(Wb - 0.4, 3.4), 0.7, new THREE.MeshBasicMaterial({ map: T('cmsP', cmsPlate) }), mid, -0.21, Math.min(H - 0.7, 4.7), Math.PI);
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.2, 1.2), toon(0x3a2f2b, { side: THREE.DoubleSide, noCache: true })); const [x, z] = at(mid, -0.5); aw.position.set(x, 3.3, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.05; aw.castShadow = true; grp.add(aw);
    plane(Wb - 0.2, 0.36, new THREE.MeshBasicMaterial({ map: T('cmsV', cmsVal), side: THREE.DoubleSide }), mid, -1.02, 2.85, Math.PI);
  } else if (look === 'chs') {
    // red brick with white pilasters; three tall bays of multi-pane windows under fanlight arches; white sign band with
    // CHAPEL HILL / diamond / SPORTSWEAR in navy; the Varsity Alley arch in the gap to the east
    box(a0, a1, -0.27, -0.17, 3.0, 3.95, '#f2f2f0', false);
    for (let k = 0; k <= 3; k++) { const a = a0 + 0.15 + (Wb - 0.3) * k / 3; box(a - 0.17, a + 0.17, -0.34, -0.17, 0, H - 0.8, '#f4f4f2', false); }
    if (H - GROUND > 2) for (let k = 0; k < 3; k++) { const a = a0 + 0.15 + (Wb - 0.3) * (k + 0.5) / 3, ww = (Wb - 0.3) / 3 - 0.45; plane(ww, H - GROUND - 0.9, new THREE.MeshBasicMaterial({ map: T('arch', archGrid) }), a, -0.22, (GROUND - 0.4 + H - 0.9) / 2 + 0.25, Math.PI); }
    const bw = (Wb - 0.3) / 3;
    plane(bw - 0.6, 0.45, new THREE.MeshBasicMaterial({ map: T('chsL', () => chsWord('CHAPEL HILL')) }), a0 + 0.15 + bw * 0.5, -0.28, 3.45, Math.PI);
    plane(bw - 0.6, 0.45, new THREE.MeshBasicMaterial({ map: T('chsR', () => chsWord('SPORTSWEAR')) }), a0 + 0.15 + bw * 2.5, -0.28, 3.45, Math.PI);
    plane(1.4, 1.0, new THREE.MeshBasicMaterial({ map: T('chsD', chsDiamond), transparent: true }), mid, -0.3, 3.45, Math.PI);
    if (L - a1 < 2) { // Varsity Alley arch just past the end of this front
      const aa = L + 1.35, M = toon(0x1d1f22);
      for (const sd of [-1, 1]) box(aa + sd * 1.15 - 0.06, aa + sd * 1.15 + 0.06, -0.06, 0.06, 0, 3.0, '#1d1f22', false);
      const ar = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.13, 6, 24, Math.PI), M); const [x, z] = at(aa, 0); ar.position.set(x, 3.0, z); ar.rotation.y = ang; grp.add(ar);
      const tp = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.36), new THREE.MeshBasicMaterial({ map: T('valley', varsityAlley), transparent: true, side: THREE.DoubleSide })); const [tx, tz] = at(aa, -0.02); tp.position.set(tx, 3.75, tz); tp.rotation.y = ang + Math.PI; grp.add(tp);
    }
  } else if (look === 'coldstone') {
    // black sign panel with the red name and a white CREAMERY band, coral awning, bistro tables
    box(a0 + 0.1, a1 - 0.1, -0.26, -0.17, 3.6, Math.min(GROUND + 0.9, 5.4), '#151517', false);
    plane(Wb - 0.8, (Wb - 0.8) * 0.2, new THREE.MeshBasicMaterial({ map: T('cs', csSign) }), mid, -0.27, Math.min(GROUND + 0.9, 5.4) / 2 + 1.85, Math.PI);
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.2, 1.4), toon(0xe8555a, { side: THREE.DoubleSide, noCache: true })); const [x, z] = at(mid, -0.55); aw.position.set(x, 3.25, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.05; aw.castShadow = true; grp.add(aw);
    box(a0 + 0.1, a1 - 0.1, -1.24, -1.18, 2.3, 2.75, '#e8555a', false);
    for (const a of [a0 + Wb * 0.2, a1 - Wb * 0.2]) { const [cx, cz] = at(a, -1.6); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 14), toon(0xd8a35a)); t.position.set(cx, 0.74, cz); grp.add(t); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.72, 6), toon(0x1c1c1c)); l.position.set(cx, 0.36, cz); grp.add(l); }
  } else if (look === 'lightyears' || look === 'bluehorn') {
    // black dome awnings with white serif names
    const ly = look === 'lightyears', aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.2, 1.5), toon(0x17171a, { side: THREE.DoubleSide, noCache: true }));
    const [x, z] = at(mid, -0.6); aw.position.set(x, 3.4, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -0.95; aw.castShadow = true; grp.add(aw);
    plane(Wb - 0.2, 0.42, new THREE.MeshBasicMaterial({ map: T(look, ly ? lySign : bhSign), side: THREE.DoubleSide }), mid, -1.22, 2.72, Math.PI);
  } else if (look === 'varsity') {
    // marquee: letter boards on three faces, two "Varsity" script signs on top; red trim and the SORRELL balustrade on the parapet
    const mw = Math.min(Wb + 0.6, 4.6), md = 1.9;
    box(mid - mw / 2, mid + mw / 2, -md, -0.2, 3.05, 4.35, '#f4f2ec', false);
    plane(mw - 0.3, 1.0, new THREE.MeshBasicMaterial({ map: T('mq1', () => marqueeTex(['NOW SHOWING', 'TAR HEEL CLASSICS'])) }), mid, -md - 0.01, 3.7, Math.PI);
    for (const sd of [-1, 1]) { const m = plane(md - 0.4, 1.0, new THREE.MeshBasicMaterial({ map: T('mq2', () => marqueeTex(['STUDENT', 'NIGHT TUES'])) }), mid + sd * (mw / 2 + 0.01), -md / 2 - 0.1, 3.7, Math.PI + sd * Math.PI / 2); }
    box(mid - mw / 2 - 0.05, mid + mw / 2 + 0.05, -md - 0.05, -0.15, 2.95, 3.07, '#d9d6cc', false);
    for (const sd of [-1, 1]) { const vs = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.85), new THREE.MeshBasicMaterial({ map: T('vsign', varsitySign), side: THREE.DoubleSide })); const [x, z] = at(mid + sd * mw * 0.27, -md * 0.55);
      vs.position.set(x, 4.8, z); vs.rotation.y = ang + Math.PI + sd * 0.45; grp.add(vs); }
    if (H) { box(0, L, -0.3, -0.17, H - 1.35, H - 1.15, '#9b2a2e', false); plane(L, 0.9, new THREE.MeshBasicMaterial({ map: T('sorrell', sorrellRail), transparent: true }), L / 2, -0.24, H + 0.35, Math.PI); box(0, L, -0.3, -0.17, H - 0.15, H - 0.05, '#9b2a2e', false); }
  } else if (look === 'ugp') {
    // white-framed corner glass storefront, blue base strip, small square UGP blade sign
    box(a0 + 0.1, a1 - 0.1, -0.3, -0.17, 3.0, 3.6, '#f4f4f2', false); box(a0 + 0.25, a1 - 0.25, -0.3, -0.17, 0, 0.45, '#5a9bd5', false);
    for (const a of [a0 + 0.3, a1 - 0.3]) box(a - 0.07, a + 0.07, -0.3, -0.17, 0, 3.0, '#f4f4f2', false);
    const [x, z] = at(a0 + 0.45, -0.55); const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.6), new THREE.MeshBasicMaterial({ map: T('ugp', ugpSign), side: THREE.DoubleSide })); sg.position.set(x, 3.3, z); sg.rotation.y = ang + Math.PI / 2; grp.add(sg);
  } else if (look === 'launch') {
    // narrow entrance between brick piers: dark door under a blue awning
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(Wb - 0.2, 2.6), 1.1), toon(0x2f6fd0, { side: THREE.DoubleSide, noCache: true }));
    const [x, z] = at(dm, -0.45); aw.position.set(x, 2.95, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.1; aw.castShadow = true; grp.add(aw);
    plane(Math.min(Wb - 0.2, 2.6), 0.3, new THREE.MeshBasicMaterial({ map: T('lnch', launchVal), side: THREE.DoubleSide }), dm, -0.95, 2.5, Math.PI);
    box(dm - door / 2, dm + door / 2, -0.24, -0.17, 0, 2.6, '#2a2624', false);
  } else if (look === 'julians') {
    // white painted surround and sign band with JULIAN'S, three gooseneck lamps, recessed purple door
    box(a0 + 0.15, a1 - 0.15, -0.3, -0.17, 3.0, 3.95, '#f4f3ee', false);
    for (const a of [a0 + 0.15, a1 - 0.15]) box(a - 0.15, a + 0.15, -0.3, -0.17, 0, 3.0, '#f4f3ee', false);
    box(a0 + 0.3, a1 - 0.3, -0.3, -0.17, 0, 0.5, '#f4f3ee', false);
    plane(Math.min(3.2, Wb - 1), 0.55, new THREE.MeshBasicMaterial({ map: T('jul', julSign) }), mid, -0.31, 3.42, Math.PI);
    for (const k of [-1, 0, 1]) { const a = mid + k * 0.8; box(a - 0.025, a + 0.025, -0.65, -0.3, 3.88, 3.92, '#ececea', false); box(a - 0.11, a + 0.11, -0.72, -0.55, 3.76, 3.86, '#ececea', false); }
    box(dm - door / 2, dm + door / 2, 0.6, 0.7, 0, 2.7, '#4b3a8c', false);
  } else if (look === 'rally') {
    // modern block: glass curtain wall upstairs, recessed entry under a RALLY HOUSE sign on a wood panel,
    // blue vertical RALLY blades, display windows with blue diamond trim, a concrete base ledge
    if (H - GROUND > 1) plane(Wb - 0.2, H - GROUND - 0.5, new THREE.MeshBasicMaterial({ map: T('curtain', curtainTex) }), mid, -0.21, (GROUND + H - 0.5) / 2, Math.PI);
    box(a0, a1, -0.5, -0.17, 3.05, GROUND, '#c4c7c9', false); // soffit band
    const e0 = dm - door / 2 - 0.4, e1 = dm + door / 2 + 0.4;
    box(e0, e1, -0.32, -0.24, 3.15, 4.15, '#b98b5a', false);
    plane(e1 - e0 - 0.3, 0.6, new THREE.MeshBasicMaterial({ map: T('rally', rallySign) }), dm, -0.33, 3.65, Math.PI);
    for (const [p0, p1] of [[e1 + 0.5, mid + Wb * 0.18], [mid + Wb * 0.22, a1 - 0.4]]) { if (p1 - p0 < 1) continue; const pm = (p0 + p1) / 2;
      plane(p1 - p0, 2.4, new THREE.MeshBasicMaterial({ map: T('rtrim', rallyTrim), transparent: true }), pm, -0.24, 1.75, Math.PI); }
    box(e1 + 0.3, a1 - 0.3, -0.45, -0.17, 0, 0.5, '#d9d9d6', false);
    for (const a of [mid + Wb * 0.05, a1 - 1.2]) { const bl = plane(0.55, 2.4, new THREE.MeshBasicMaterial({ map: T('rblade', rallyBlade), side: THREE.DoubleSide }), a, -0.75, GROUND + 1.8, Math.PI / 2); }
  } else if (look === 'wheat') {
    // white siding band with the WHEAT 麦茶 name and a wheat-in-a-bowl mark; dark glass
    box(a0, a1, -0.24, -0.17, 3.0, GROUND, '#f4f3ee', false);
    plane(Wb - 0.3, (Wb - 0.3) * 0.22, new THREE.MeshBasicMaterial({ map: T('wheat', wheatSign) }), mid, -0.26, 3.55, Math.PI);
  } else if (look === 'insom') {
    // mauve awning with the name, white-framed windows, window lettering
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.1, 1.2), toon(0x8c5a83, { side: THREE.DoubleSide, noCache: true }));
    const [x, z] = at(mid, -0.45); aw.position.set(x, 3.85, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.0; aw.castShadow = true; grp.add(aw);
    plane(Wb - 0.1, 0.85, new THREE.MeshBasicMaterial({ map: T('ins', insomSign), side: THREE.DoubleSide }), mid, -0.95, 3.05, Math.PI);
    plane(Math.min(1.6, dm - door / 2 - a0 - 0.8), 0.9, new THREE.MeshBasicMaterial({ map: T('insw', insomWin), transparent: true }), (dm - door / 2 + a0) / 2 + 0.3, -0.03, 1.75, Math.PI);
    for (const a of [a0 + 0.3, (a0 + dm - door / 2) / 2, dm - door / 2]) box(a - 0.06, a + 0.06, -0.26, -0.17, 0, 3.0, '#f4f4f4', false);
  } else if (look === 'moge') {
    // dark grey brick shopfront under pink-painted brick; chrome box letters on a grey plate
    for (const [p0, p1] of [[a0, a0 + 0.35], [a1 - 0.35, a1]]) box(p0, p1, -0.24, -0.17, 0, GROUND, '#3a3b40', false);
    box(a0, a1, -0.24, -0.17, 3.0, GROUND, '#3a3b40', false); box(a0 + 0.25, a1 - 0.25, -0.3, -0.24, 3.15, 3.5, '#2a2b30', false);
    plane(Math.min(Wb - 1.2, 4.2), 0.75, new THREE.MeshBasicMaterial({ map: T('moge', mogeSign) }), mid + Wb * 0.08, -0.22, GROUND + 0.75, Math.PI);
  } else if (look === 'goodf') {
    // maroon band with a round gold sign, stone piers, wooden door
    box(a0, a1, -0.24, -0.17, 3.0, GROUND, '#6e1f2b', false);
    const sg = new THREE.Mesh(new THREE.CircleGeometry(0.62, 28), new THREE.MeshBasicMaterial({ map: T('gf', goodfSign) })); const [x, z] = at(a0 + Math.min(1.0, Wb * 0.35), -0.27); sg.position.set(x, 3.7, z); sg.rotation.y = ang + Math.PI; grp.add(sg);
    for (const [p0, p1] of [[a0, a0 + 0.45], [a1 - 0.45, a1]]) plane(p1 - p0, 3.0, new THREE.MeshBasicMaterial({ map: T('stone', stoneTex) }), (p0 + p1) / 2, -0.21, 1.5, Math.PI);
  } else if (look === 'vacant') {
    // empty storefront: white door, fieldstone pier, green double doors and window frame; green dormer awnings upstairs
    plane(0.55, 3.0, new THREE.MeshBasicMaterial({ map: T('stone', stoneTex) }), dm + door / 2 + 0.3, -0.21, 1.5, Math.PI);
    box(dm + door / 2 + 0.6, a1 - 0.2, -0.26, -0.17, 2.95, 3.25, '#4b6a3e', false); box(dm + door / 2 + 0.6, dm + door / 2 + 0.7, -0.26, -0.17, 0, 3.0, '#4b6a3e', false); box(a1 - 0.3, a1 - 0.2, -0.26, -0.17, 0, 3.0, '#4b6a3e', false); box(dm - door / 2 - 0.1, dm + door / 2 + 0.1, -0.24, -0.17, 0, 3.0, '#f7f6f2', false);
    box(a0 + 0.3, a1 - 0.3, -0.3, -0.18, 3.5, 4.1, '#f7f6f2', false);
    for (let k = 0; k < 3; k++) { const a = a0 + Wb * (0.2 + k * 0.3); plane(0.9, 1.1, new THREE.MeshBasicMaterial({ map: T('dorw', dormerWin) }), a, -0.21, GROUND + 1.6, Math.PI);
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.9), toon(0x6f8f5a, { side: THREE.DoubleSide })); const [x, z] = at(a, -0.4); aw.position.set(x, GROUND + 2.45, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -0.35; grp.add(aw); }
  } else if (look === 'grk') {
    // white box sign with red Greek-style lettering, white frame round the window
    box(a0 + 0.25, a1 - 0.25, -0.3, 0, 2.85, 3.95, '#eeeeea', false);
    plane(Wb - 0.7, 0.9, new THREE.MeshBasicMaterial({ map: T('grk', grkSign) }), mid, -0.31, 3.4, Math.PI);
  } else if (look === 'classic') {
    // Carolina-blue awning with the name, argyle panels flanking the windows, blue window frames
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.3, 1.3), toon(0x56a0d3, { side: THREE.DoubleSide, noCache: true }));
    const [x, z] = at(mid, -0.5); aw.position.set(x, 3.75, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.0; aw.castShadow = true; grp.add(aw);
    plane(Wb - 0.3, 0.95, new THREE.MeshBasicMaterial({ map: T('cc', ccSign), side: THREE.DoubleSide }), mid, -1.05, 2.85, Math.PI);
    for (const a of [a0 + 0.3, a1 - 0.3]) plane(0.5, 2.6, new THREE.MeshBasicMaterial({ map: T('arg', argyle) }), a, -0.25, 1.3, Math.PI);
  } else if (look === 'bonchon') {
    // centred double door under a black canopy, script sign above, red slatted awnings over the big windows
    box(dm - door / 2 - 0.3, dm + door / 2 + 0.3, -1.0, 0, 2.95, 3.08, '#1c1d20', false);
    plane(Math.min(3.6, Wb * 0.42), Math.min(3.6, Wb * 0.42) * 0.31, new THREE.MeshBasicMaterial({ map: T('bon', bonchonSign), transparent: true, side: THREE.DoubleSide }), dm, -0.22, 3.62, Math.PI);
    for (const [p0, p1] of [[a0 + 0.4, dm - door / 2 - 0.45], [dm + door / 2 + 0.45, a1 - 0.4]]) {
      if (p1 - p0 < 0.8) continue; const pm = (p0 + p1) / 2, pw = p1 - p0;
      const mt = toon(0xffffff, { map: T('slat', slats), side: THREE.DoubleSide, noCache: true });
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(pw, 1.0), mt); const [x, z] = at(pm, -0.42); aw.position.set(x, 2.7, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -0.55; aw.castShadow = true; grp.add(aw);
      box(p0, p1, -0.85, -0.7, 2.18, 2.3, '#2a2c30', false); // dark rail along the awning's lower edge
      const up = new THREE.Mesh(new THREE.PlaneGeometry(pw, 0.7), mt); const [ux, uz] = at(pm, -0.3); up.position.set(ux, 3.75, uz); up.rotation.order = 'YXZ'; up.rotation.y = ang + Math.PI; up.rotation.x = -0.45; grp.add(up);
    }
    tables([a0 + Wb * 0.22, a0 + Wb * 0.78]);
  }
}
// a storefront dressed onto one chosen wall of a building (Starbucks + Top of the Hill on the chamfered Franklin/Columbia corner)
export function cornerFront(scene, b, look, i) {
  const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]), ex = (B[0] - A[0]) / L, ez = (B[1] - A[1]) / L;
  let nx = ez, nz = -ex; const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2; if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
  const fx = -nx, fz = -nz, at = (a, d) => [A[0] + ex * a + fx * d, A[1] + ez * a + fz * d], ang = Math.atan2(fx, fz);
  const g = new GeoBuf(), grp = new THREE.Group(), C = c => new THREE.Color(c);
  const box = (a0, a1, d0, d1, y0, y1, col) => g.block([at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)], y0, y1, C(col));
  const plane = (w, h, mat, a, d, y, rotY = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); const [x, z] = at(a, d); m.position.set(x, y, z); m.rotation.y = ang + rotY; grp.add(m); return m; };
  const GROUND = b.h >= 6 ? Math.min(4.4, b.h - 1.2) : b.h - 0.4, a0 = 0.3, a1 = L - 0.3, mid = L / 2, door = 1.7;
  // glass storefront with white frames and a centred double door
  if (look !== 'amber') {
  plane(a1 - a0 - 0.4, 2.7, new THREE.MeshBasicMaterial({ color: 0x1e2830, transparent: true, opacity: 0.85 }), mid, -0.2, 1.65, Math.PI);
  for (const a of [a0 + 0.2, mid - door / 2, mid + door / 2, a1 - 0.2]) box(a - 0.07, a + 0.07, -0.3, -0.18, 0.1, 3.0, '#f4f4f2');
  box(a0 + 0.2, a1 - 0.2, -0.3, -0.18, 2.95, 3.05, '#f4f4f2'); box(a0 + 0.2, a1 - 0.2, -0.3, -0.18, 0, 0.12, '#d8d4cc');
  }
  customFront(look, { a0, a1, mid, dm: mid, door, Wb: a1 - a0, GROUND, H: b.h, L, plane, box: (p0, p1, d0, d1, y0, y1, col) => box(p0, p1, d0, d1, y0, y1, col), at, ang, grp });
  grp.add(g.mesh(toon(0xffffff, { vertexColors: true, emissive: 0x2a2a2a, side: THREE.DoubleSide, noCache: true }))); scene.add(grp);
}
// painted Cane's mural on the side wall facing Columbia St (from the user's photo)
export function canesMural(THREE_, scene, b) {
  let best = null; const cx = b.p.reduce((a, q) => a + q[0], 0) / b.p.length, cz = b.p.reduce((a, q) => a + q[1], 0) / b.p.length;
  for (let i = 0; i < b.p.length; i++) { const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 6) continue;
    let nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L; const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2; if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    if (nx < -0.6 && (!best || nx < best.nx)) best = { mx, mz, nx, nz, L }; } // the most west-facing long wall
  if (!best) return;
  const w = Math.min(best.L - 1.5, 7.5), m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.42), new THREE.MeshBasicMaterial({ map: canesMuralTex() }));
  m.position.set(best.mx + best.nx * 0.22, 2.3, best.mz + best.nz * 0.22); m.rotation.y = Math.atan2(best.nx, best.nz); scene.add(m);
  (W.clearZones ||= []).push({ x: best.mx + best.nx * 5, z: best.mz + best.nz * 5, r: 7 });
}
function canesMuralTex() { return tex(1024, 430, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e2452f'); g.addColorStop(1, '#c4281f'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#f3c24a'; x.lineWidth = 10; x.strokeRect(14, 14, w - 28, h - 28); x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#fff'; x.font = 'italic bold 54px Georgia, serif'; x.fillText('Raising', w / 2 - 170, 82); x.font = 'italic 900 190px Georgia, serif'; x.fillText('Cane’s', w / 2, 190);
  x.fillStyle = '#f3c24a'; x.beginPath(); x.roundRect(w / 2 - 190, 278, 380, 52, 10); x.fill(); x.fillStyle = '#c4281f'; x.font = 'bold 34px "Nunito", sans-serif'; x.fillText('CHICKEN FINGERS', w / 2, 305);
  x.fillStyle = '#fff'; x.font = 'bold 34px "Nunito", sans-serif'; x.textAlign = 'left'; x.fillText('CHAPEL HILL', 60, 380); x.textAlign = 'right'; x.font = 'italic bold 40px Georgia, serif'; x.fillText('One Love', w - 60, 380); }); }
let _soon;
function soonTex() { return _soon ||= tex(512, 144, (x, w, h) => { x.fillStyle = '#f2c230'; x.fillRect(0, 0, w, h); x.strokeStyle = '#13294b'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16);
  x.fillStyle = '#13294b'; x.font = '64px "Luckiest Guy", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COMING SOON', w / 2, h / 2 + 4); }); }
function bladeTex(name, st) {
  return tex(512, 256, (x, w, h) => {
    x.fillStyle = st.bg; x.fillRect(0, 0, w, h); x.strokeStyle = st.fg; x.lineWidth = 8; x.strokeRect(10, 10, w - 20, h - 20);
    const words = name.split(' '), lines = [];
    if (words.length > 2) { const half = Math.ceil(words.length / 2); lines.push(words.slice(0, half).join(' '), words.slice(half).join(' ')); } else lines.push(name);
    let fs = 80; x.font = `${fs}px "Alfa Slab One", Georgia, serif`;
    while (lines.some(l => x.measureText(l).width > w * 0.86) && fs > 24) { fs -= 4; x.font = `${fs}px "Alfa Slab One", Georgia, serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = st.fg;
    lines.forEach((l, i) => x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.05));
  });
}
function stripes(cols) { return tex(256, 64, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(i * 16, 0, 16, 64); } }); }
function menuTex(st) {
  return tex(512, 256, (x, w, h) => {
    x.fillStyle = '#1d1d1d'; x.fillRect(0, 0, w, h); x.fillStyle = st.fg === '#fff' ? '#ffd54f' : st.fg;
    x.font = 'bold 40px Georgia, serif'; x.textAlign = 'center'; x.fillText('MENU', w / 2, 52);
    x.fillStyle = '#ddd'; for (let i = 0; i < 6; i++) { x.fillRect(40, 80 + i * 28, 260 + Math.random() * 60, 10); x.fillRect(w - 110, 80 + i * 28, 60, 10); }
  });
}

// which building and which wall each business belongs to
export function assignShops(map, excluded) {
  const fr = []; for (const r of map.roads) if (r.n.includes('Franklin')) for (const q of r.p) fr.push(q);
  const nearFr = (x, z) => { let bd = 1e9, bp = null; for (const q of fr) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; bp = q; } } return [bd, bp]; };
  const byB = new Map();
  for (const s of map.shops || []) {
    let b = map.buildings.find(bb => pointInPoly(s.x, s.z, bb.p));
    if (!b) { // nearest outline within 12 m
      let bd = 12;
      for (const bb of map.buildings) for (let i = 0; i < bb.p.length; i++) {
        const a = bb.p[i], c = bb.p[(i + 1) % bb.p.length], ex = c[0] - a[0], ez = c[1] - a[1], L = ex * ex + ez * ez || 1;
        let t = ((s.x - a[0]) * ex + (s.z - a[1]) * ez) / L; t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(s.x - a[0] - ex * t, s.z - a[1] - ez * t); if (d < bd) { bd = d; b = bb; }
      }
    }
    if (!b || excluded(b) || b.h < 3.5) continue;
    if (!byB.has(b)) byB.set(b, []); byB.get(b).push(s);
  }
  const out = new Map();
  for (const [b, list] of byB) {
    let best = null, bs = 1e9;
    const mx = list.reduce((a, s) => a + s.x, 0) / list.length, mz = list.reduce((a, s) => a + s.z, 0) / list.length;
    for (let i = 0; i < b.p.length; i++) {
      const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 4) continue;
      const cx = (A[0] + B[0]) / 2, cz = (A[1] + B[1]) / 2;
      let nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L; if (pointInPoly(cx + nx * 0.4, cz + nz * 0.4, b.p)) { nx = -nx; nz = -nz; }
      const [fd, fp] = nearFr(cx, cz); if (!fp) continue;
      const tx = fp[0] - cx, tz = fp[1] - cz, tl = Math.hypot(tx, tz) || 1;
      if ((nx * tx + nz * tz) / tl < 0.45) continue;
      const sc = fd + Math.hypot(cx - mx, cz - mz) * 0.3;
      if (sc < bs) { bs = sc; best = { A, B, L, nx, nz }; }
    }
    if (best) out.set(b, { edge: best, shops: list });
  }
  return out;
}

// depth from the storefront wall into the building at position a
function depthAt(b, at, a) {
  const [ox, oz] = at(a, 0.05), [px, pz] = at(a, 1.05), dx = px - ox, dz = pz - oz;
  let best = 1e9; const P = b.p;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ax = P[j][0], az = P[j][1], ex = P[i][0] - ax, ez = P[i][1] - az, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((ax - ox) * ez - (az - oz) * ex) / den, u = ((ax - ox) * dz - (az - oz) * dx) / den;
    if (t > 0.3 && u >= 0 && u <= 1 && t < best) best = t;
  }
  return best;
}

export function buildShopRow(b, row, scene, bufs, wallC, roofC) {
  const { A, B, L, nx, nz } = row.edge, ex = (B[0] - A[0]) / L, ez = (B[1] - A[1]) / L, fx = -nx, fz = -nz;
  const at = (a, d) => [A[0] + ex * a + fx * d, A[1] + ez * a + fz * d];
  const ang = Math.atan2(fx, fz); // local +z -> inward
  const GROUND = b.h >= 6 ? Math.min(4.4, b.h - 1.2) : b.h - 0.4;
  const g = new GeoBuf(), grp = new THREE.Group(), C = c => new THREE.Color(c);
  const box = (a0, a1, d0, d1, y0, y1, col, coll = true) => {
    const cs = [at(a0, d0), at(a1, d0), at(a1, d1), at(a0, d1)]; g.block(cs, y0, y1, C(col)); if (coll) addPoly(cs, y1, { y0 });
  };
  const wall = (a0, d0, a1, d1, y0, y1, t, col, buf = g, coll = true) => { const p = at(a0, d0), q = at(a1, d1); buf.wall(p[0], p[1], q[0], q[1], y0, y1, t, C(col)); if (coll) addSeg(p[0], p[1], q[0], q[1], y0, y1, t / 2); };
  const plane = (w, h, mat, a, d, y, rotY = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); const [x, z] = at(a, d); m.position.set(x, y, z); m.rotation.y = ang + rotY; grp.add(m); return m; };
  const glass = new THREE.MeshBasicMaterial({ color: 0xbcd9e8, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
  const darkGlass = new THREE.MeshBasicMaterial({ color: 0x1e2830, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const papered = new THREE.MeshBasicMaterial({ color: 0xd9ccb0, side: THREE.DoubleSide }); // brown paper over the windows of a shop that hasn't opened yet

  // bays: one per business, split halfway between neighbours
  const list = row.shops.map(s => ({ s, a: Math.max(1.5, Math.min(L - 1.5, (s.x - A[0]) * ex + (s.z - A[1]) * ez)) })).sort((p, q) => p.a - q.a);
  const bays = [], pending = [];
  for (let i = 0; i < list.length; i++) {
    const a0 = i === 0 ? 0.35 : (list[i - 1].a + list[i].a) / 2, a1 = i === list.length - 1 ? L - 0.35 : (list[i].a + list[i + 1].a) / 2;
    if (a1 - a0 < 2.1 && !(i === list.length - 1 && !bays.length)) { // too narrow for its own front: hang a projecting sign with its name instead
      if (bays.length) { bays[bays.length - 1].a1 = a1; bays[bays.length - 1].extra.push(list[i]); } else pending.push(list[i]);
      continue;
    }
    bays.push({ a0, a1, s: list[i].s, extra: pending.splice(0) });
  }
  // keep the façade solid where no bay covers it
  const covered0 = bays.length ? bays[0].a0 : L, covered1 = bays.length ? bays[bays.length - 1].a1 : 0;
  if (covered0 > 0.1) wall(0, 0, covered0, 0, 0, GROUND, 0.36, wallC.getStyle(), bufs.ext);
  if (covered1 < L - 0.1) wall(covered1, 0, L, 0, 0, GROUND, 0.36, wallC.getStyle(), bufs.ext);
  // other outside walls of the ground storey
  for (let i = 0; i < b.p.length; i++) {
    const p = b.p[i], q = b.p[(i + 1) % b.p.length];
    if ((p === A && q === B) || (p === B && q === A)) continue;
    bufs.ext.wall(p[0], p[1], q[0], q[1], 0, GROUND + (i % 3) * 0.004, 0.36 + (i % 3) * 0.012, wallC); addSeg(p[0], p[1], q[0], q[1], 0, GROUND, 0.18);
  }
  // upper storeys stay solid
  if (b.h - GROUND > 0.3) {
    const shape = new THREE.Shape(b.p.map(([x, z]) => new THREE.Vector2(x, -z)));
    const up = new THREE.ExtrudeGeometry(shape, { depth: b.h - GROUND, bevelEnabled: false }); up.rotateX(-Math.PI / 2); up.translate(0, GROUND, 0);
    { const uvA = up.attributes.uv; for (let k = 0; k < uvA.count; k++) uvA.setY(k, uvA.getY(k) / 3.7); }
    const m = new THREE.Mesh(up, [toon(roofC.getHex()), toon(wallC.getHex(), { map: bufs.wtex })]); m.castShadow = true; grp.add(m);
  }
  addPoly(b.p, b.h, { y0: GROUND, name: b.n }); addSlab(b.p, [], GROUND + 0.25); addFootprint(b.p, b.h, { name: b.n, b });

  bays.forEach((bay, bi) => {
    const { a0, a1, s } = bay, kind = kindOf(s), st = STYLE[kind];
    let Db = Math.min(depthAt(b, at, a0 + 0.4), depthAt(b, at, (a0 + a1) / 2), depthAt(b, at, a1 - 0.4)) - 0.35;
    Db = Math.max(3.2, Math.min(Db, 16));
    const mid = (a0 + a1) / 2, Wb = a1 - a0, look = s.look, door = look === 'bonchon' ? 2.0 : Math.min(1.7, Wb * 0.3), dm = look === 'tailgate' ? mid - Wb * 0.08 : look === 'kurama' || look === 'cosmic' ? a1 - 0.5 - door / 2 : look === 'johnny' ? a1 - 1.3 - door / 2 : look === 'ccs' ? mid + Wb * 0.12 : look === 'canes' ? a1 - 0.6 - door / 2 : look === 'supdogs' ? mid : look === 'epilogue' ? a0 + 0.5 + door / 2 : look === 'prologue' ? a0 + 0.6 + door / 2 : look === 'cms' ? a0 + 0.35 + door / 2 : look === 'lightyears' ? a0 + 0.4 + door / 2 : look === 'bluehorn' ? a1 - 0.4 - door / 2 : look === 'launch' ? mid : look === 'ugp' ? a1 - 0.45 - door / 2 : look === 'rally' ? a0 + Math.min(2.4, Wb * 0.18) : look === 'timeout' || look === 'fourcorners' || look === 'wheat' ? a0 + 0.45 + door / 2 : look === 'grk' || look === 'ths' || look === 'shb' || look === 'moge' || look === 'insom' ? a1 - 0.4 - door / 2 : look === 'vacant' ? a0 + 0.9 + door / 2 : look === 'hibachi' ? a0 + Wb * 0.42 : mid;
    if (!s.vacant) { const [cx, cz] = at(mid, 0); (W.shopFronts ||= []).push({ n: s.n, k: kind, x: cx, z: cz, nx, nz }); }
    // façade: piers, glass, door, transom
    wall(a0, 0, a0 + 0.3, 0, 0, GROUND, 0.36, wallC.getStyle(), bufs.ext); wall(a1 - 0.3, 0, a1, 0, 0, GROUND, 0.36, wallC.getStyle(), bufs.ext);
    wall(a0 + 0.3, 0, a1 - 0.3, 0, 3.05, GROUND, 0.36, wallC.getStyle(), bufs.ext);
    for (const [p0, p1] of [[a0 + 0.3, dm - door / 2], [dm + door / 2, a1 - 0.3]]) {
      if (p1 - p0 < 0.1) continue;
      if (look === 'bluehorn' && p0 < dm) { box(p0, p1, -0.24, -0.17, 0, 3.0, '#e9eef0', false); plane(p1 - p0 - 0.2, 1.2, new THREE.MeshBasicMaterial({ map: blueHornPanel() }), (p0 + p1) / 2, -0.25, 1.9, Math.PI); { const p = at(p0, 0), q = at(p1, 0); addSeg(p[0], p[1], q[0], q[1], 0, 3.05, 0.05); } continue; }
      if (look === 'launch') { wall(p0, 0, p1, 0, 0, 3.05, 0.36, wallC.getStyle(), bufs.ext); continue; } // brick either side of the narrow door
      if (look === 'wf') { // open walk-in ATM lobby on the left, brick pier with a walk-up ATM on the right
        if (p0 < dm) continue;
        const pr = p0 + (p1 - p0) * 0.35; wall(pr, 0, p1, 0, 0, 3.05, 0.36, wallC.getStyle(), bufs.ext);
        box(pr + 0.25, Math.min(p1 - 0.2, pr + 1.35), -0.12, 0.05, 0, 2.35, '#e8eaec', false); box(pr + 0.45, Math.min(p1 - 0.4, pr + 1.15), -0.14, 0.05, 1.1, 1.65, '#5b6670', false); continue; }
      if (look === 'ths' && p0 < dm) { box(p0, p1, -0.04, 0.1, 0, 0.85, '#8a4c35'); plane(p1 - p0, 1.45, darkGlass, (p0 + p1) / 2, 0, 1.6, Math.PI); { const p = at(p0, 0), q = at(p1, 0); addSeg(p[0], p[1], q[0], q[1], 0, 3.05, 0.05); } continue; }
      if (look === 'grk' && p0 < dm) { box(p0, p1, -0.04, 0.1, 0, 0.75, '#8e4f36'); plane(p1 - p0, 1.75, new THREE.MeshBasicMaterial({ map: grkPosters() }), (p0 + p1) / 2, -0.02, 1.68, Math.PI); { const p = at(p0, 0), q = at(p1, 0); addSeg(p[0], p[1], q[0], q[1], 0, 3.05, 0.05); } continue; }
      if (look === 'timeout' && p0 < dm) { wall(p0, 0, p1, 0, 0, 3.05, 0.36, wallC.getStyle(), bufs.ext); continue; } // brick pier left of the door
      plane(p1 - p0, 2.6, s.soon ? papered : look === 'vacant' ? new THREE.MeshBasicMaterial({ map: blindsTex() }) : ['bonchon', 'fourcorners', 'hibachi', 'yaya', 'moge', 'goodf', 'wheat', 'rally', 'coldstone', 'varsity', 'epilogue', 'prologue', 'cms', 'chs', 'canes', 'starbucks', 'sbuxbay', 'pulp', 'kurama', 'benjerry', 'cosmic', 'n1922', 'teamstore', 'johnny', 'ccs', 'tailgate'].includes(look) ? darkGlass : look === 'sweetgreen' ? new THREE.MeshBasicMaterial({ map: sgPoster() }) : glass, (p0 + p1) / 2, 0, 1.75, Math.PI); { const p = at(p0, 0), q = at(p1, 0); addSeg(p[0], p[1], q[0], q[1], 0, 3.05, 0.05); }
      box(p0, p1, -0.06, 0.1, 0, 0.45, '#8f979e', false);
    }
    for (const a of [dm - door / 2, dm + door / 2]) box(a - 0.05, a + 0.05, -0.05, 0.07, 0, 3.05, '#5f6a72', false);
    box(a0 + 0.3, a1 - 0.3, -0.05, 0.07, 2.95, 3.05, '#5f6a72', false);
    // sign and maybe an awning
    const font = pick(FONTS);
    if (look) customFront(look, { a0, a1, mid, dm, door, Wb, GROUND, H: b.h, L, plane, box, at, ang, grp });
    else plane(Wb - 0.7, Math.min(0.9, (Wb - 0.7) * 0.18 + 0.3), new THREE.MeshBasicMaterial({ map: signTex(s.n, st, kind, font) }), mid, -0.2, 3.7, Math.PI);
    if (!look && (Math.random() < 0.65 || kind === 'barber')) {
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(Wb - 0.6, 1.5), toon(0xffffff, { map: stripes(st.aw), side: THREE.DoubleSide, noCache: true }));
      const [x, z] = at(mid, -0.62); aw.position.set(x, 2.7, z); aw.rotation.order = 'YXZ'; aw.rotation.y = ang + Math.PI; aw.rotation.x = -1.15; aw.castShadow = true; grp.add(aw);
    }
    // inside: side walls, back wall, floor, ceiling, lights
    if (bi === 0) wall(a0 + 0.12, 0.2, a0 + 0.12, Db, 0, GROUND, 0.2, '#efe8d8');
    wall(a1 - (bi === bays.length - 1 ? 0.12 : 0), 0.2, a1 - (bi === bays.length - 1 ? 0.12 : 0), Db, 0, GROUND, 0.2, '#efe8d8');
    wall(a0, Db, a1, Db, 0, GROUND, 0.2, '#efe8d8');
    box(a0 + 0.1, a1 - 0.1, 0.18, Db, 0.04, 0.09, st.floor, false);
    box(a0 + 0.1, a1 - 0.1, 0.18, Db, GROUND - 0.08, GROUND - 0.02, '#f1ede6', false);
    for (let d = 1.2; d < Db - 1; d += 3) box(mid - 0.12, mid + 0.12, d, d + 2, GROUND - 0.12, GROUND - 0.08, '#ffffff', false);
    if (s.vacant) { }
    else if (s.soon) { const cs = Math.min(Wb - 1, 3.2); plane(cs, cs * 0.28, new THREE.MeshBasicMaterial({ map: soonTex(), side: THREE.DoubleSide }), mid - door / 2 - (Wb / 2 - door / 2) / 2 + 0.15, -0.03, 1.9, Math.PI); }
    else furnish(kind, s, { a0: a0 + 0.35, a1: a1 - 0.35, d0: 0.5, d1: Db - 0.25, mid, box, plane, at, grp, st });
    // businesses sharing this front get projecting blade signs at their own spot
    bay.extra.forEach((e, k) => {
      const a = Math.max(a0 + 0.4, Math.min(a1 - 0.4, e.a + (k % 2 ? 0.3 : -0.3))), ek = kindOf(e.s);
      plane(1.25, 0.62, new THREE.MeshBasicMaterial({ map: bladeTex(e.s.n, STYLE[ek]), side: THREE.DoubleSide }), a, -0.75, 3.05 - (k % 2) * 0.05, Math.PI / 2);
      box(a - 0.03, a + 0.03, -1.45, 0, 3.4, 3.46, '#222', false);
      (W.shopFronts ||= []).push({ n: e.s.n, k: ek, ...(([x, z]) => ({ x, z }))(at(a, 0)), nx, nz });
    });
    // loot
    const [lx, lz] = at(mid + rand(-Wb / 5, Wb / 5), Db * 0.6); W.spots.push({ x: lx, y: 0.09, z: lz, level: 0, bid: b });
  });
  const mesh = g.mesh(toon(0xffffff, { vertexColors: true, emissive: 0x2a2a2a, side: THREE.DoubleSide, noCache: true }));
  mesh.receiveShadow = false; grp.add(mesh); scene.add(grp);
  return true;
}

// type-matched interiors. Tables and chairs are walk-through; counters, shelves, booths and racks are solid
function furnish(kind, s, R) {
  const { a0, a1, d0, d1, mid, box, plane, at, grp, st } = R, W_ = a1 - a0, D_ = d1 - d0;
  const counterBack = (top = '#c98b3e', body = '#8a5a3c') => {
    const dc = Math.max(d0 + 2, d1 - 2.4);
    box(a0, a1 - 1.0, dc, dc + 0.7, 0, 1.0, body); box(a0, a1 - 1.0, dc - 0.05, dc + 0.75, 1.0, 1.06, top, false);
    box(a0, a1, d1 - 0.5, d1, 0, 2.1, '#d7d2c8');
    for (let a = a0 + 0.1; a < a1 - 0.4; a += 0.5) for (const y of [0.7, 1.4]) box(a, a + 0.35, d1 - 0.6, d1 - 0.5, y, y + 0.28, pick(['#ffffff', '#c62828', '#f2c94c', '#4b9cd3', '#8d6e63']), false);
    plane(Math.min(2.6, W_ - 0.6), 1.3, new THREE.MeshBasicMaterial({ map: menuTex(st) }), mid, d1 - 0.05, 2.75, Math.PI);
    return dc;
  };
  const tables = (dA, dB, col = '#c98b3e', chairs = '#2b2b2b', tall = false) => {
    for (let d = dA; d < dB - 0.8; d += 2.2) for (let a = a0 + 0.9; a < a1 - 0.8; a += 2.2) {
      const h = tall ? 1.05 : 0.76; box(a - 0.4, a + 0.4, d, d + 0.8, h - 0.05, h, col, false); box(a - 0.05, a + 0.05, d + 0.35, d + 0.45, 0, h - 0.05, '#333', false);
      for (const [ca, cd] of [[a - 0.65, d + 0.4], [a + 0.65, d + 0.4]]) box(ca - 0.2, ca + 0.2, cd - 0.2, cd + 0.2, tall ? 0.7 : 0.42, tall ? 0.78 : 0.47, chairs, false);
    }
  };
  if (kind === 'cafe' || kind === 'ice_cream' || kind === 'fast_food' || s.s === 'confectionery') {
    const dc = counterBack(kind === 'ice_cream' ? '#f8bbd0' : '#c98b3e', kind === 'fast_food' ? '#b3261e' : '#8a5a3c');
    if (kind === 'ice_cream') box(a0 + 0.3, a1 - 1.3, dc - 0.05, dc + 0.4, 1.06, 1.45, '#b3e5fc', false);
    tables(d0 + 1.2, dc - 0.6);
  } else if (kind === 'restaurant') {
    const dc = counterBack();
    for (let d = d0 + 1; d < dc - 1.8; d += 2.1) { box(a0, a0 + 0.55, d, d + 1.7, 0, 0.45, pick(['#b3261e', '#5fa39a'])); box(a0, a0 + 0.15, d, d + 1.7, 0.45, 1.1, '#5d4037'); box(a0 + 0.6, a0 + 1.4, d + 0.3, d + 1.4, 0.72, 0.78, '#c98b3e', false); }
    if (W_ > 4) tables(d0 + 1.2, dc - 0.6);
  } else if (kind === 'bar' || kind === 'pub') {
    const ba = a0 + 1.6;
    box(ba, ba + 0.7, d0 + 1.5, d1 - 0.8, 0, 1.05, '#4e342e'); box(ba - 0.05, ba + 0.75, d0 + 1.45, d1 - 0.75, 1.05, 1.12, '#a1887f', false);
    box(a0, a0 + 0.4, d0 + 1.5, d1 - 0.8, 0, 2.0, '#3e2723');
    for (let d = d0 + 1.7; d < d1 - 0.9; d += 0.25) box(a0 + 0.05, a0 + 0.35, d, d + 0.12, 1.2, 1.55, pick(['#2e7d32', '#6d4c41', '#f9a825', '#b0bec5']), false);
    for (let d = d0 + 1.8; d < d1 - 1; d += 0.9) { const [x, z] = at(ba + 1.05, d); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10), toon(0x1e1e1e)); c.position.set(x, 0.78, z); grp.add(c); box(ba + 1.0, ba + 1.1, d - 0.05, d + 0.05, 0, 0.74, '#777', false); addCircle(x, z, 0.2, 0.83); }
    if (W_ > 4.5) for (let d = d0 + 1.5; d < d1 - 1.5; d += 2.4) { const a = a1 - 0.8; box(a - 0.35, a + 0.35, d, d + 0.7, 1.0, 1.06, '#a1887f', false); box(a - 0.05, a + 0.05, d + 0.3, d + 0.4, 0, 1.0, '#333', false); }
    plane(Math.min(2, W_ - 1), 1, new THREE.MeshBasicMaterial({ color: 0x111111 }), a1 - 0.02, (d0 + d1) / 2, 2.6, -Math.PI / 2);
  } else if (kind === 'cinema') {
    box(a0, a1 - 1.6, d0 + 1.8, d0 + 2.5, 0, 1.05, '#b71c1c'); box(a0, a1 - 1.6, d0 + 1.75, d0 + 2.55, 1.05, 1.1, '#ffd54f', false);
    box(a0 + 0.3, a0 + 0.9, d0 + 1.9, d0 + 2.4, 1.1, 1.8, '#fff59d', false); // popcorn machine
    for (let d = d0 + 4.2; d < d1 - 1.5; d += 1.15) box(a0 + 0.2, a1 - 1.3, d, d + 0.55, 0, 0.95, '#8e1b1b');
    plane(W_ - 0.6, Math.min(2.4, D_ * 0.2), new THREE.MeshBasicMaterial({ color: 0xf5f5f5 }), mid, d1 - 0.03, 2.6, Math.PI);
  } else if (kind === 'pharmacy') {
    for (let a = a0 + 0.6; a < a1 - 0.6; a += 1.9) { box(a - 0.35, a + 0.35, d0 + 2.2, d1 - 2.5, 0, 1.6, '#eceff1'); for (let d = d0 + 2.3; d < d1 - 2.6; d += 0.45) for (const y of [0.4, 0.9, 1.35]) box(a - 0.38, a + 0.38, d, d + 0.3, y, y + 0.2, pick(['#c62828', '#fff', '#4b9cd3', '#f2c94c', '#43a047']), false); }
    box(a0, a1, d1 - 1.4, d1 - 0.8, 0, 1.05, '#fff'); box(a0 + 0.4, a0 + 1.2, d0 + 0.6, d0 + 1.4, 0, 1.0, '#c62828');
  } else if (kind === 'bank' || kind === 'post_office') {
    const dt = d0 + D_ * 0.55;
    box(a0, a1, dt, dt + 0.7, 0, 1.1, '#5d4037'); box(a0, a1, dt - 0.05, dt + 0.75, 1.1, 1.16, '#d7ccc8', false);
    plane(W_, 1.2, new THREE.MeshBasicMaterial({ color: 0xbcd9e8, transparent: true, opacity: 0.3, side: THREE.DoubleSide }), mid, dt + 0.35, 1.8, 0);
    for (let a = a0 + 0.5; a < a1 - 0.5; a += 0.8) box(a - 0.25, a + 0.25, d0 + 1, d0 + 1.45, 0.42, 0.47, '#13294b', false);
  } else if (kind === 'barber') {
    for (let d = d0 + 1.5; d < d1 - 1; d += 1.8) { box(a0 + 0.6, a0 + 1.3, d, d + 0.7, 0, 1.1, '#c62828'); box(a0 + 0.6, a0 + 0.75, d, d + 0.7, 1.1, 1.6, '#c62828', false); }
    plane(Math.min(D_ - 1, 6), 1.2, new THREE.MeshBasicMaterial({ color: 0xcfe8f7 }), a0 + 0.02, (d0 + d1) / 2, 1.9, Math.PI / 2);
    box(a1 - 0.6, a1, d0 + 1, d0 + 3, 0, 0.45, '#5d4037');
  } else { // shops: checkout by the door, clothes racks, wall shelving
    box(a1 - 1.3, a1, d0 + 0.7, d0 + 2.1, 0, 1.0, '#8a5a3c'); box(a1 - 1.35, a1, d0 + 0.65, d0 + 2.15, 1.0, 1.05, '#c98b3e', false);
    box(a0, a0 + 0.45, d0 + 0.8, d1 - 0.3, 0, 2.0, '#d7ccc8');
    for (let d = d0 + 0.9; d < d1 - 0.4; d += 0.45) for (const y of [0.5, 1.1, 1.6]) box(a0 + 0.45, a0 + 0.5, d, d + 0.35, y, y + 0.3, pick(['#4b9cd3', '#fff', '#13294b', '#c62828', '#f2c94c', '#9e9e9e']), false);
    const clothes = ['clothes', 'gift', 'jewelry', ''].includes(s.s) || s.k === 'shop';
    for (let d = d0 + 3; d < d1 - 1.2; d += 2.4) {
      const a = (a0 + a1) / 2 + 0.3;
      box(a - 0.9, a + 0.9, d, d + 0.5, 1.4, 1.5, '#9e9e9e'); box(a - 0.9, a + 0.9, d, d + 0.5, 0, 0.08, '#9e9e9e', false);
      if (clothes) for (let k = -0.8; k < 0.8; k += 0.2) box(a + k, a + k + 0.15, d + 0.05, d + 0.45, 0.6, 1.4, pick(['#4b9cd3', '#fff', '#13294b', '#c62828', '#7fb3d5', '#e0e0e0']), false);
      else box(a - 0.8, a + 0.8, d + 0.05, d + 0.45, 0.2, 1.3, pick(['#8d6e63', '#a1887f', '#6d4c41']), false);
    }
  }
}
