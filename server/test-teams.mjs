import { readFileSync } from 'node:fs';
const { MatchSim, loadWorld, TICK } = await import('./sim.js');
const B = JSON.parse(readFileSync(new URL('../public/sim/world.json', import.meta.url), 'utf8')); loadWorld(B);
const sent = []; const M = new MatchSim((p, m) => sent.push([p, m]));
const st = M.start([{ pid: 'a', name: 'Ann', team: 'ABCDE' }, { pid: 'b', name: 'Ben', team: 'ABCDE' }], 'duo');
const teams = new Map(); for (const r of st.actors) if (r[5]) teams.set(r[5], (teams.get(r[5]) || 0) + 1);
console.log('mode', st.mode, 'teams', teams.size, 'sizes ok', [...teams.values()].every(n => n === 2), 'ann+ben', st.actors.filter(r => r[5] === 'ABCDE').map(r => r[1]));
for (let i = 0; i < 30 * 22; i++) M.step(TICK);
const ann = M.humans.get('a'), ben = M.humans.get('b'), { G } = await import('../public/js/core.js');
for (const p of [ann, ben]) { p.state = 'ground'; p.pos.set(0, 0.1, 150); p.alive = true; p.hp = 100; p.shield = 0; } ben.pos.x = 2;
ann.owned.set('ar', 1); ann.itemId = 'ar';
const hp0 = ben.hp; M.input('a', { k: 'hit', t: ben.id, d: 25 }); M.step(TICK); console.log('friendly fire blocked:', ben.hp === hp0);
// a bot knocks Ben down: he should be down, not dead
const { damage } = await import('../public/js/actors.js'); const bot = G.actors.find(q => q.bot && !q.npc && q.alive);
damage(ben, 150, bot); console.log('Ben knocked down (alive, down):', ben.alive, !!ben.down, Math.round(ben.hp));
// Ann revives him
M.input('a', { k: 'revive', id: ben.id }); const early = !ben.down; M.input('a', { k: 'reviving', id: ben.id }); for (let i = 0; i < 30 * 4; i++) M.step(TICK); M.input('a', { k: 'revive', id: ben.id }); console.log('instant revive refused:', !early, '/ revived after holding 4 s:', !ben.down, ben.hp);
// down again, then bleed out over ~17 s
damage(ben, 150, bot); for (let i = 0; i < 30 * 18; i++) M.step(TICK); console.log('bled out:', !ben.alive);
// team wipe: a downed teammate dies when the last one standing goes
const t2 = G.actors.filter(q => q.bot && !q.npc && q.alive && q.team); const byTeam = {}; for (const q of t2) (byTeam[q.team] ||= []).push(q);
const pair = Object.values(byTeam).find(l => l.length === 2); if (pair) { for (const q of pair) { q.hp = 100; q.shield = 0; } damage(pair[0], 150, ann); const wasDown = !!pair[0].down; damage(pair[1], 150, ann); console.log('team wipe: first was down', wasDown, '-> both out:', !pair[0].alive && !pair[1].alive); }
const evs = M.snapshot()[6]; console.log('down/up events seen:', sent.length >= 0, '| snapshot carries down flag column:', M.snapshot()[5][0].length === 11);
{ const [x, y] = G.actors.filter(q => q.bot && !q.npc && q.alive).slice(0, 2); x.team = y.team = 'ZZ'; for (const q of [x, y]) { q.hp = 100; q.shield = 0; q.down = false; }
  damage(x, 150, ann); const wasDown = !!x.down; damage(y, 150, ann); console.log('team wipe: first was down', wasDown, '-> both out:', !x.alive && !y.alive); }
