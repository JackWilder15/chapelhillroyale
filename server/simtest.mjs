import './shim.mjs';
import { readFileSync } from 'node:fs';
const root = new URL('../public/js/', import.meta.url).href;
const t0 = performance.now();
const core = await import(root + 'core.js'); const world = await import(root + 'world.js');
const A = await import(root + 'actors.js'); const Bm = await import(root + 'bots.js');
const { G, THREE } = core, W = world.W;
const map = JSON.parse(readFileSync(new URL('../public/map.json', import.meta.url), 'utf8'));
const B = JSON.parse(readFileSync(new URL('../public/sim/world.json', import.meta.url), 'utf8'));
G.scene = new THREE.Scene(); G.map = map; G.renderer = { capabilities: { getMaxAnisotropy: () => 1 } }; G.camera = new THREE.PerspectiveCamera();
for (const o of B.obs) o.s = 0;
W.grid = new Map(B.grid.map(([k, l]) => [k, l.map(i => B.obs[i])]));
W.polys = B.polys.map(i => B.obs[i]); W.circles = B.circles.map(i => B.obs[i]); W.footprints = B.footprints.map(i => B.obs[i]);
W.spots = B.spots.map(sp => ({ ...sp, bid: sp.bi >= 0 ? B.btab[sp.bi] : undefined }));
for (const k of ['fixedChests', 'roofChests', 'kenan', 'kenanBoardTop', 'wellTop', 'bellTop', 'bounds', 'play']) W[k] = B[k];
for (const k of ['wellTop', 'bellTop', 'kenanBoardTop']) if (W[k]) W[k] = new THREE.Vector3(W[k].x, W[k].y, W[k].z);
const t1 = performance.now();
A.spawnLoot(map);
const p = new A.Actor('Host', false, 0x4b9cd3, {}); G.player = p; G.actors = [p, ...Bm.makeBots(99)];
for (const a of G.actors) { const s = W.spots[Math.floor(Math.random() * W.spots.length)]; a.pos.set(s.x ?? s[0], (s.y ?? 0) + 0.1, s.z ?? s[1]); a.state = 'ground'; a.alive = true; if (a.ai) a.ai.mode = 'loot'; }
G.phase = 'play'; G.storm = G.storm || { cur: { x: 0, z: 0, r: 470 }, next: { x: 0, z: 0, r: 290 } };
const dt = 1 / 30; let worst = 0, total = 0, n = 0, errs = 0;
for (let k = 0; k < 900; k++) { const s0 = performance.now(); G.time += dt;
  try { for (const a of G.actors) if (a.bot && a.alive) Bm.updateBot(a, dt); for (const a of G.actors) A.tickRegen(a, dt); } catch (e) { if (errs++ < 2) console.log('ERR', e.message, e.stack.split('\n')[1]); }
  const ms = performance.now() - s0; if (k > 30) { total += ms; n++; worst = Math.max(worst, ms); } }
globalThis.gc?.();
const moved = G.actors.filter(a => a.bot).reduce((s, a) => s + (a.ai?.mode || '') + ',', '').split(',').reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
console.log(JSON.stringify({ loadMs: Math.round(t1 - t0), avgMsPerTick: +(total / n).toFixed(2), worstMs: +worst.toFixed(1), alive: G.actors.filter(a => a.alive).length, heapMB: Math.round(process.memoryUsage().heapUsed / 1e6), rssMB: Math.round(process.memoryUsage().rss / 1e6), errs, modes: moved }));
