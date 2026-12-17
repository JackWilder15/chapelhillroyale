import './shim-canvas.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../public/js/', import.meta.url).href;
const core = await import(root + 'core.js'); const world = await import(root + 'world.js');
const map = JSON.parse(readFileSync(new URL('../public/map.json', import.meta.url), 'utf8'));
core.G.scene = new core.THREE.Scene(); core.G.map = map; core.G.renderer = { capabilities: { getMaxAnisotropy: () => 1 } }; core.G.camera = new core.THREE.PerspectiveCamera();
world.W.bounds = map.bounds; world.W.play = map.play || null; world.buildWorld(map, core.G.scene, true);
const W = world.W; writeFileSync('/tmp/node_dump.json', JSON.stringify({ spots: W.spots.map(s => [Math.round(s.x * 10), Math.round(s.z * 10)]), circles: W.circles.map(c => [Math.round(c.x * 10), Math.round(c.z * 10), Math.round(c.r * 100), c.rc]), polys: W.polys.map(o => [Math.round(o.x0 * 10), Math.round(o.z0 * 10), Math.round((o.h || 0) * 10)]), pieces: (W.wallPieces || []).map(p => p.mid.map(v => Math.round(v * 10)).concat([p.roof ? 1 : 0])), glass: (W.glassList || []).map(g => [Math.round(g.ax * 10), Math.round(g.az * 10), Math.round(g.gy0 * 10)]) }));
