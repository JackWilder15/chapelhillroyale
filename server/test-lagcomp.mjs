import { readFileSync } from 'node:fs';
const { MatchSim, loadWorld, TICK } = await import('./sim.js');
loadWorld(JSON.parse(readFileSync(new URL('../public/sim/world.json', import.meta.url), 'utf8')));
const M = new MatchSim(() => {}); M.start([{ pid: 'a', name: 'Ann' }, { pid: 'b', name: 'Ben' }]);
for (let i = 0; i < 30 * 22; i++) M.step(TICK);
const ann = M.humans.get('a'), ben = M.humans.get('b');
// a clear spot: Ann stands still, Ben sprints sideways 30 m in front of her
for (const p of [ann, ben]) { p.state = 'ground'; p.alive = true; p.hp = 100; p.shield = 0; }
ann.pos.set(0, 0.1, 150); ben.pos.set(-6, 0.1, 120); ann.owned.set('ar', 1); ann.itemId = 'ar';
const t0 = M.t; for (let i = 0; i < 9; i++) { ben.pos.x += 11 * TICK * 1; M.step(TICK); } // 0.3 s of running
const seen = M.t - 0.25; // what Ann's screen showed
const hp0 = ben.hp; ann.bucket = 1e3; M.input('a', { k: 'hit', t: ben.id, d: 20, at: seen }); console.log('hit where Ann saw him (0.25 s ago): counted =', ben.hp < hp0);
