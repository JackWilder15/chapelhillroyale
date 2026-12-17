import './shim-canvas.mjs';
import { readFileSync } from 'node:fs';
const root = new URL('../public/js/', import.meta.url).href;
const core = await import(root + 'core.js'); const world = await import(root + 'world.js');
const map = JSON.parse(readFileSync(new URL('../public/map.json', import.meta.url), 'utf8'));
core.G.scene = new core.THREE.Scene(); core.G.map = map; core.G.renderer = { capabilities: { getMaxAnisotropy: () => 1 } }; core.G.camera = new core.THREE.PerspectiveCamera();
world.W.bounds = map.bounds; world.W.play = map.play || null; world.buildWorld(map, core.G.scene, process.argv[2] === 'hi');
console.log('PRINT', JSON.stringify(world.worldPrint()));
