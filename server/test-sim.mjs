// Server logic tests without Cloudflare: two matches side by side, builds, world damage isolation, cheat checks, NPCs
import { readFileSync } from 'node:fs';
const { MatchSim, loadWorld, TICK, LISTS } = await import('./sim.js');
const { W } = await import('../public/js/world.js');
const B = JSON.parse(readFileSync(new URL('../public/sim/world.json', import.meta.url), 'utf8')); loadWorld(B);
const sent = [];
const A = new MatchSim((pid, m) => sent.push([pid, m])), Bm = new MatchSim((pid, m) => sent.push([pid, m]));
const sa = A.start([{ pid: 'a1', name: 'Alice', look: {} }]), sb = Bm.start([{ pid: 'b1', name: 'Bob', look: {} }]);
const npcRows = sa.actors.filter(r => r[4] && r[4].npc).map(r => r[1]);
console.log('actors', sa.actors.length, 'npcs', JSON.stringify(npcRows));
// run both through the bus
let evA = [], evB = [];
for (let i = 0; i < 30 * 22; i++) { A.step(TICK); Bm.step(TICK); if (i % 2) { evA.push(...A.snapshot()[6]); evB.push(...Bm.snapshot()[6]); } }
// put Alice on the ground next to a wall piece, then hack it down with the pickaxe (within the allowed rate)
const pcI = W.wallPieces.findIndex(p => !p.roof && p.hp < 200 && p.mid[1] < 3);
const pc = W.wallPieces[pcI]; const alice = A.humans.get('a1');
A.input('a1', { k: 's', p: [alice.pos.x, alice.pos.y, alice.pos.z], st: 3 }); // (state sync)
alice.pos.set(pc.mid[0] + 1.2, 0.1, pc.mid[2]); alice.lastS = 0; alice.state = 'ground';
let broke = false;
for (let i = 0; i < 30 * 20 && !broke; i++) { if (i % 18 === 0) A.input('a1', { k: 'wdmg', w: 'w', i: pcI, d: 20 }); A.step(TICK); const ev = A.snapshot()[6]; if (ev.some(e => e[0] === 'wb' && e[1] === 'w' && e[2] === pcI)) broke = true; }
console.log('wall broken in A:', broke);
Bm.step(TICK); // switch to B: is that wall whole there?
console.log('same wall in B: dead =', !!W.wallPieces[pcI].dead, 'hp', W.wallPieces[pcI].hp);
A.step(TICK); console.log('back in A: dead =', !!W.wallPieces[pcI].dead);
// cheat checks
const tp = sent.length; A.input('a1', { k: 's', p: [alice.pos.x + 300, 0.1, alice.pos.z], st: 3 }); console.log('teleport answered with fix:', sent.slice(tp).some(([p, m]) => m[0] === 'fix'));
const target = A.ctx.G.actors.find(q => q.bot && q.alive); const hp0 = target.hp + target.shield;
A.input('a1', { k: 'hit', t: target.id, d: 9999 }); A.step(TICK); console.log('9999 damage rejected:', target.hp + target.shield === hp0);
A.input('a1', { k: 'use', id: 'bigtea' }); console.log('heal without owning it rejected:', alice.shield === 0);
// builds
alice.wood = 50; A.input('a1', { k: 'build', s: { type: 'wall', ix: Math.floor(alice.pos.x / 4), iy: 0, iz: Math.floor(alice.pos.z / 4), dir: 0 } }); A.step(TICK);
console.log('build broadcast:', A.snapshot()[6].filter(e => e[0] === 'bp').length > 0 || evA.some(e => e[0] === 'bp'));
console.log('npcs in snapshot:', A.snapshot()[5].filter(r => sa.actors.find(x => x[0] === r[0])?.[4]?.npc).length);
console.log('bot builds seen during the match:', evA.filter(e => e[0] === 'bp').length, '| world breaks:', evA.filter(e => e[0] === 'wb').length);
// honest play must pass: sprinting, a real AR hit at 30 m with a clear view, a heal they own
{ const sent0 = sent.length; alice.alive = true; alice.state = 'ground';
  let x = alice.pos.x, z = alice.pos.z; for (let i = 0; i < 30; i++) { x += 11 / 15; A.step(TICK); A.step(TICK); A.input('a1', { k: 's', p: [x, alice.pos.y, z], st: 3 }); }
  console.log('sprinting accepted (no fix):', !sent.slice(sent0).some(([p, m]) => m[0] === 'fix'), 'moved to', Math.round(alice.pos.x - (x - 22)));
  alice.owned.set('ar', 1); A.input('a1', { k: 's', p: [alice.pos.x, alice.pos.y, alice.pos.z], st: 3, it: 'ar' });
  const { rayWorld } = await import('../public/js/world.js'); const THREE = (await import('../public/js/core.js')).THREE;
  let tgt = null; for (const q of A.ctx.G.actors) { if (!q.bot || !q.alive || q.npc) continue; const d = q.pos.distanceTo(alice.pos); if (d > 60) continue;
    const eye = alice.pos.clone().setY(alice.pos.y + 1.6), dir = q.pos.clone().setY(q.pos.y + 1).sub(eye), L = dir.length(); if (rayWorld(eye, dir.normalize(), L) >= L - 1.5) { tgt = q; break; } }
  if (!tgt) { tgt = A.ctx.G.actors.find(q => q.bot && q.alive && !q.npc); tgt.pos.set(alice.pos.x + 20, alice.pos.y, alice.pos.z); }
  const h0 = tgt.hp + tgt.shield; A.input('a1', { k: 'hit', t: tgt.id, d: 25 }); console.log('real AR hit accepted:', tgt.hp + tgt.shield === h0 - 25);
  alice.owned.set('bowl', 1); const hp = alice.hp = 50; A.input('a1', { k: 'use', id: 'bowl' }); console.log('owned heal accepted:', alice.hp > hp); }
