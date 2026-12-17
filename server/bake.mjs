// Bake everything the match simulation needs from the real world build: collision shapes + grid, spawn spots, chest spots, landmarks
import './shim.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const root = new URL('../public/js/', import.meta.url).href;
const core = await import(root + 'core.js'); const world = await import(root + 'world.js');
const map = JSON.parse(readFileSync(new URL('../public/map.json', import.meta.url), 'utf8'));
const scene = new core.THREE.Scene(); core.G.scene = scene; core.G.map = map; core.G.renderer = { capabilities: { getMaxAnisotropy: () => 1 } }; core.G.camera = new core.THREE.PerspectiveCamera();
world.W.bounds = map.bounds; world.W.play = map.play || null; world.buildWorld(map, scene, false);
const W = world.W, idx = new Map(), obs = [];
const plainOb = o => { const r = {}; for (const [k, v] of Object.entries(o)) { if (k === 's') continue; if (v === null || ['number', 'string', 'boolean'].includes(typeof v)) r[k] = v; else if (Array.isArray(v) && v.every(q => typeof q === 'number' || (Array.isArray(q) && q.every(n => typeof n === 'number')))) r[k] = v; else if (k === 'tree') r.tree = { hp: v.hp, max: v.max }; else if (k === 'holes') r.holes = v; } return r; };
const id = o => { if (!idx.has(o)) { idx.set(o, obs.length); obs.push(plainOb(o)); } return idx.get(o); };
const grid = []; for (const [k, list] of W.grid) grid.push([k, list.map(id)]);
const pick = (o, d = 0) => { if (o == null || typeof o !== 'object') return o; if (o.isVector3) return { x: o.x, y: o.y, z: o.z }; if (o.isObject3D || o.isMaterial || o.isBufferGeometry || d > 3) return undefined;
  if (Array.isArray(o)) return o.map(q => pick(q, d + 1)); const r = {}; for (const [k, v] of Object.entries(o)) { const q = pick(v, d + 1); if (q !== undefined) r[k] = q; } return r; };
const bids = new Map(), btab = []; const bi = b => { if (!bids.has(b)) { bids.set(b, btab.length); btab.push({ p: b.p, lm: b.lm || null, n: b.n || null }); } return bids.get(b); };
const spots = W.spots.map(sp => ({ x: sp.x, y: sp.y, z: sp.z, level: sp.level, chest: sp.chest || null, bi: sp.bid ? bi(sp.bid) : -1 }));
const out = { btab, obs, grid, polys: W.polys.map(id), circles: W.circles.map(id), footprints: W.footprints.map(id), spots, fixedChests: pick(W.fixedChests), roofChests: pick(W.roofChests), kenan: pick(W.kenan), kenanBoardTop: pick(W.kenanBoardTop), wellTop: pick(W.wellTop), bellTop: pick(W.bellTop), bounds: W.bounds, play: W.play };
import { mkdirSync } from 'node:fs';
const js = JSON.stringify(out, (k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v); // centimetres are plenty
mkdirSync(new URL('../public/sim/', import.meta.url), { recursive: true }); writeFileSync(new URL('../public/sim/world.json', import.meta.url), js);
console.log(JSON.stringify({ obs: obs.length, MB: (js.length / 1e6).toFixed(1), gzMB: (gzipSync(js).length / 1e6).toFixed(2) }));
