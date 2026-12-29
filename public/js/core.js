// Shared constants, state and helpers for Chapel Hill Royale
import * as THREE from '../vendor/three.module.min.js'; // bundled with the game (no outside servers)
export { THREE };

export const CAROLINA = 0x4b9cd3;
export const NAVY = 0x13294b;
export const GRAVITY = 26;
export const PLAYER_R = 0.45;
export const PLAYER_H = 1.85;

// game-wide mutable state
export const G = {
  scene: null, camera: null, renderer: null,
  map: null, actors: [], player: null,
  time: 0, phase: 'menu', // menu | bus | play | over
  settings: { sens: 1, difficulty: 'normal', shadows: true, volume: 0.6, input: 'trackpad' },
  storm: null, loot: null, builds: null,
  killFeed: [], fx: [],
  paused: false,
};

export const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const angleDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// three-tone cartoon shading
let _grad;
export function toonGradient() {
  if (_grad) return _grad;
  const d = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
  _grad = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  _grad.minFilter = _grad.magFilter = THREE.NearestFilter;
  _grad.needsUpdate = true;
  return _grad;
}
// Classic look: smooth, soft sunlight on the world (the old banded cel patch is gone; characters keep their own toon ramp)
const matCache = new Map();
export function toon(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!opts.noCache && matCache.has(key)) return matCache.get(key);
  const { noCache, ...rest } = opts;
  // smooth, softly lit stylized surfaces (matte paint / brick / plastic), not flat cel bands
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...rest });
  if (!opts.noCache) matCache.set(key, m);
  return m;
}

// text on a canvas -> texture
export function textTexture(text, { font = '64px "Luckiest Guy", sans-serif', color = '#fff', bg = null, stroke = '#13294b', w = 512, h = 128, strokeW = 10 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (stroke) { x.lineJoin = 'round'; x.lineWidth = strokeW; x.strokeStyle = stroke; x.strokeText(text, w / 2, h / 2 + 4); }
  x.fillStyle = color; x.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------- tiny synthesized audio ----------
let ac, master;
export function audioInit() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = G.settings.volume; master.connect(ac.destination);
    loadSamples();
  } catch (e) { ac = null; }
}
// recorded sounds (public/sfx/): used once loaded; until then, or if one fails, the built-in synth sound plays instead
const SAMPLES = { kill: ['sfx/kill.mp3', 0.5, 'elim'], sniper: ['sfx/sniper.mp3', 0.75, 'sniper'], shotgun: ['sfx/shotgun.mp3', 0.7, 'shotgun'], shot: ['sfx/ar.mp3', 0.6, 'shot'], smg: ['sfx/smg.mp3', 0.55, 'smg'], busmusic: ['sfx/busmusic.mp3', 1.1, null], wind: ['sfx/wind.mp3', 1.3, null] /* skydiving rush, looped */, pop1: ['sfx/pop1.wav', 0.8, 'pickup'], pop2: ['sfx/pop2.wav', 0.8, 'pickup'], pop3: ['sfx/pop3.wav', 0.8, 'pickup'], pop4: ['sfx/pop4.wav', 0.8, 'pickup'], pop5: ['sfx/pop5.wav', 0.8, 'pickup'] /* auto-pickup pops */, glass1: ['sfx/glass1.wav', 0.9, 'glass'], glass2: ['sfx/glass2.wav', 0.9, 'glass'], glass3: ['sfx/glass3.wav', 0.9, 'glass'], glass4: ['sfx/glass4.wav', 0.9, 'glass'] /* window smashes */, lobbymusic: ['sfx/lobbymusic.mp3', 0.35, null], busjump: ['sfx/busjump.mp3', 0.9, 'jump'] }; // 'shot' = the AR and the Duke AR // name: [file, volume, fallback synth sound]
const bufs = {};
function loadSamples() {
  for (const [k, [url]] of Object.entries(SAMPLES)) fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).then(buf => { bufs[k] = buf; }).catch(() => { });
}
export function setVolume(v) { G.settings.volume = v; if (master) master.gain.value = v; }
let noiseBuf;
function noise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
// looping music: fades in when wanted, fades out when not (on the bus: out fast as you jump)
function musicLoop(key, fadeIn, fadeOut) {
  let cur = null;
  return on => {
    if (!ac) return;
    const t = ac.currentTime;
    if (on && !cur && bufs[key]) {
      const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = bufs[key]; src.loop = true;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(SAMPLES[key][1], t + fadeIn); src.connect(g); g.connect(master); src.start(); cur = { src, g };
    } else if (!on && cur) {
      const { src, g } = cur; cur = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fadeOut); src.stop(t + fadeOut + 0.05);
    }
  };
}
export const busMusic = musicLoop('busmusic', 0.4, 0.5);
/* skydiving wind: full volume while diving, dips to 40% while the glider is open, fades out when you land.
   mode: 'dive' | 'glide' | 'stop' */
export const windLoop = (() => { let cur = null, last = 'stop';
  return mode => { if (!ac || mode === last && (cur || mode === 'stop')) return; const t = ac.currentTime, full = SAMPLES.wind[1];
    if (mode === 'stop') { if (cur) { const { src, g } = cur; cur = null; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.15); src.stop(t + 0.2); } last = mode; return; }
    if (!cur) { if (!bufs.wind) return; const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = bufs.wind; src.loop = true; g.gain.setValueAtTime(0, t); src.connect(g); g.connect(master); src.start(t); cur = { src, g }; }
    const to = mode === 'glide' ? full * 0.4 : full; cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(cur.g.gain.value, t); cur.g.gain.linearRampToValueAtTime(to, t + 0.3); last = mode; }; })();
export const lobbyMusic = musicLoop('lobbymusic', 1.2, 0.6);
/* walking over an item: one of five pops, a different one from last time */
let lastPop = 0;
/* a window breaking: one of four recorded smashes, never the same one twice running */
let lastGlass = 0;
export function glassSfx(vol = 1, pos = null) { let k; do k = 1 + Math.floor(Math.random() * 4); while (k === lastGlass); lastGlass = k; sfx('glass' + k, vol, pos); }
export function popSfx(vol = 1) { let k; do k = 1 + Math.floor(Math.random() * 5); while (k === lastPop); lastPop = k; sfx('pop' + k, vol); }
export function sfx(kind, vol = 1, pos = null) {
  if (!ac || vol <= 0.01) return;
  if (pos && G.player) {
    const d = G.camera.position.distanceTo(pos);
    vol *= clamp(1 - d / 160, 0, 1) ** 1.6;
    if (vol < 0.02) return;
  }
  if (SAMPLES[kind]) {
    if (bufs[kind]) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = bufs[kind]; g.gain.value = vol * SAMPLES[kind][1]; s.connect(g); g.connect(master); s.start(); return; }
    kind = SAMPLES[kind][2];
  }
  const t = ac.currentTime;
  const g = ac.createGain(); g.connect(master);
  const env = (a, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a * vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  if (['shot', 'shotgun', 'sniper', 'smg', 'pistol', 'boom', 'glass'].includes(kind)) {
    const s = ac.createBufferSource(); s.buffer = noise();
    const f = ac.createBiquadFilter(); f.type = 'lowpass';
    const cfg = { shot: [1800, 0.18, 0.5], smg: [2400, 0.1, 0.35], pistol: [2000, 0.14, 0.4], shotgun: [900, 0.35, 0.8], sniper: [1200, 0.5, 0.9], boom: [420, 1.1, 1.2], glass: [7000, 0.35, 0.55] }[kind];
    f.frequency.setValueAtTime(cfg[0], t); f.frequency.exponentialRampToValueAtTime(200, t + cfg[1]);
    s.connect(f); f.connect(g); env(cfg[2], cfg[1]); s.start(t); s.stop(t + cfg[1] + 0.05);
    return;
  }
  const o = ac.createOscillator(); o.connect(g);
  const tones = {
    hit: ['square', 1400, 1400, 0.06, 0.15], head: ['square', 2000, 2400, 0.09, 0.18],
    build: ['triangle', 220, 110, 0.12, 0.4], pickup: ['sine', 660, 990, 0.12, 0.25],
    chest: ['triangle', 520, 1040, 0.3, 0.3], swing: ['sawtooth', 160, 80, 0.08, 0.15],
    hurt: ['sawtooth', 200, 90, 0.2, 0.3], break: ['square', 180, 60, 0.18, 0.3],
    elim: ['triangle', 880, 1320, 0.25, 0.3], empty: ['square', 300, 300, 0.03, 0.1],
    jump: ['sine', 300, 500, 0.12, 0.15], heal: ['sine', 500, 800, 0.2, 0.15],
    crit: ['triangle', 990, 1480, 0.12, 0.32], thunk: ['sine', 150, 62, 0.13, 0.55], win: ['triangle', 523, 1046, 0.5, 0.35],
  }[kind];
  if (!tones) return;
  o.type = tones[0]; o.frequency.setValueAtTime(tones[1], t); o.frequency.exponentialRampToValueAtTime(tones[2], t + tones[3]);
  env(tones[4], tones[3] + 0.04); o.start(t); o.stop(t + tones[3] + 0.08);
}

// building names, one style everywhere (as on Swain Hall): widely letter-spaced serif capitals, dark slate, carved into a
// pale stone band. Fills a canvas region w x h on context x, shrinking the type to fit.
export function nameText(x, txt, w, h, fg = '#4a4b4f', y = h * 0.53) {
  const t = txt.toUpperCase(); let fs = Math.round(h * 0.56), sp = fs * 0.32;
  const set = () => { x.font = `700 ${fs}px Georgia, "Times New Roman", serif`; x.letterSpacing = sp + 'px'; };
  set(); while (x.measureText(t).width > w * 0.9 && fs > 8) { fs -= 1; sp = fs * 0.32; set(); }
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(255,255,255,.35)'; x.fillText(t, w / 2 + sp / 2 + 1, y + 1.5); // a lit lower edge, as if cut into the stone
  x.fillStyle = fg; x.fillText(t, w / 2 + sp / 2, y); x.letterSpacing = '0px';
}
