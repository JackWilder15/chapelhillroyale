// One online match, run by the game server: the game's own bots, loot, storm, grenades and combat rules, with human
// players as actors whose movement comes from their browsers. No drawing (shim.js stands in for the browser).
import './shim.js';
import { G, THREE } from '../public/js/core.js';
import { W } from '../public/js/world.js';
import { SIMSTATE } from '../public/js/actors.js';
import { BUILDSTATE } from '../public/js/builds.js';
import { Actor, spawnLoot, loot, damage, openChest, removeItem, dropItem, tickRegen, updateGrenades, throwGrenade, USES, WEAPONS } from '../public/js/actors.js';
import { makeBots, updateBot } from '../public/js/bots.js';
import { newStorm, stepStorm, newBus, stepBus, leaveBus } from '../public/js/match.js';

export const TICK = 1 / 30, MAX_ACTORS = 100;
const r2 = v => Math.round(v * 100) / 100;
const STATE = { bus: 0, fall: 1, glide: 2, ground: 3, dead: 4 };

// the baked world (server/bake.mjs) -> the collision grid and spots the game code reads from W
export function loadWorld(B, map) {
  for (const o of B.obs) o.s = 0;
  W.grid = new Map(B.grid.map(([k, l]) => [k, l.map(i => B.obs[i])]));
  W.polys = B.polys.map(i => B.obs[i]); W.circles = B.circles.map(i => B.obs[i]); W.footprints = B.footprints.map(i => B.obs[i]);
  W.spots = B.spots.map(sp => ({ ...sp, bid: sp.bi >= 0 ? B.btab[sp.bi] : undefined }));
  for (const k of ['fixedChests', 'roofChests', 'kenan', 'bounds', 'play']) W[k] = B[k];
  for (const k of ['wellTop', 'bellTop', 'kenanBoardTop']) if (B[k]) W[k] = new THREE.Vector3(B[k].x, B[k].y, B[k].z);
  G.map = map; G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(); G.renderer = { capabilities: { getMaxAnisotropy: () => 1 } };
}

// The game modules keep one match's state in shared objects (G, the loot lists, grenades, builds). Several matches can run
// in one server process, so each match swaps its own copy in before doing anything and back out afterwards.
const GKEYS = ['actors', 'player', 'time', 'storm', 'fx', 'phase', 'onKill', 'onDamage', 'onStat'];
let active = null;
function swapIn(m) {
  if (active === m) return; if (active) swapOut(active);
  for (const k of GKEYS) G[k] = m.ctx.G[k];
  SIMSTATE.loot.items.length = 0; SIMSTATE.loot.items.push(...m.ctx.items); SIMSTATE.loot.chests.length = 0; SIMSTATE.loot.chests.push(...m.ctx.chests);
  SIMSTATE.nades.length = 0; SIMSTATE.nades.push(...m.ctx.nades);
  BUILDSTATE.pieces.clear(); for (const [k, v] of m.ctx.pieces) BUILDSTATE.pieces.set(k, v); BUILDSTATE.cells.clear(); for (const [k, v] of m.ctx.cells) BUILDSTATE.cells.set(k, v);
  active = m;
}
function swapOut(m) {
  for (const k of GKEYS) m.ctx.G[k] = G[k];
  m.ctx.items = [...SIMSTATE.loot.items]; m.ctx.chests = [...SIMSTATE.loot.chests]; m.ctx.nades = [...SIMSTATE.nades];
  m.ctx.pieces = new Map(BUILDSTATE.pieces); m.ctx.cells = new Map(BUILDSTATE.cells); active = null;
}
export class MatchSim {
  constructor(send) { this.send = send; this.humans = new Map(); this.events = []; this.phase = 'lobby'; this.t = 0; this.nextId = 1;
    this.ctx = { G: { actors: [], player: null, time: 0, storm: null, fx: [], phase: 'play' }, items: [], chests: [], nades: [], pieces: new Map(), cells: new Map() }; }
  done() { if (active === this) active = null; } // the match is over: forget it
  // humans: [{ pid, name, look }]
  start(humans) {
    swapIn(this);
    G.time = 0; G.actors = []; G.fx = []; loot.items.length = 0; loot.chests.length = 0;
    G.player = new Actor('-', false, 0, {}); G.player.alive = false; // nobody is "the" player on the server
    spawnLoot(G.map);
    const hs = humans.map(h => { const a = new Actor(h.name, false, h.look?.shirt ?? 0x4b9cd3, {}); a.pid = h.pid; a.look = h.look || {}; a.human = true; return a; });
    const bots = makeBots(Math.max(0, MAX_ACTORS - hs.length));
    G.actors = [...hs, ...bots];
    for (const a of G.actors) { a.id = this.nextId++; a.state = 'bus'; }
    for (const a of hs) this.humans.set(a.pid, a);
    newStorm(); this.bus = newBus(); this.phase = 'bus';
    G.onKill = (t, src, cause) => this.events.push(['kill', t.id, src?.id ?? 0, t.killer === 'storm' ? 'storm' : cause || '']);
    G.onDamage = (t, amt, src, head, sh) => { if (src?.human) this.events.push(['hit', src.pid, t.id, amt, head ? 1 : 0, sh ? 1 : 0]); };
    this.lootSeen = new Set(loot.items.map(e => e.id)); this.chestSeen = new Set();
    return {
      bus: { a: v3(this.bus.a), b: v3(this.bus.b), dur: this.bus.dur },
      actors: G.actors.map(a => [a.id, a.name, a.human ? 1 : 0, a.pid || '', a.human ? a.look : { shirt: a.shirt, female: !!a.opt?.female }]),
      loot: loot.items.map(lootRow), chests: loot.chests.map(c => [c.id, r2(c.pos.x), r2(c.pos.y), r2(c.pos.z), r2(c.yaw), c.open ? 1 : 0]),
      storm: stormRow(),
    };
  }
  // ---- messages from a human's browser ----
  input(pid, m) {
    const a = this.humans.get(pid); if (!a) return; swapIn(this);
    if (m.k === 's') { // own state, ~15 times a second: trusted for now, but kept inside sane bounds
      if (!a.alive) return;
      if (a.state === 'bus') { if (m.st === STATE.fall && this.bus) { leaveBus(this.bus, a); } return; }
      const [x, y, z] = m.p; if (![x, y, z].every(Number.isFinite)) return;
      a.pos.set(x, y, z); a.yaw = m.yw || 0; a.pitch = m.pt || 0; a.state = Object.keys(STATE).find(k => STATE[k] === m.st) || a.state;
      a.itemId = m.it || null; if (Array.isArray(m.inv)) a.slots = m.inv.slice(0, 6); if (m.am) a.ammo = m.am; if (typeof m.wd === 'number') a.wood = m.wd;
    } else if (m.k === 'hit') { const t = G.actors.find(q => q.id === m.t); if (t && t !== a && a.alive) damage(t, Math.min(150, Math.max(0, +m.d || 0)), a, !!m.h); }
    else if (m.k === 'take') { const e = loot.items.find(q => q.id === m.id); if (e && a.pos.distanceTo(e.pos) < 5) { removeItem(e); this.send(pid, ['took', e.id, e.it]); } }
    else if (m.k === 'chest') { const c = loot.chests.find(q => q.id === m.id); if (c && !c.open && a.pos.distanceTo(c.pos) < 5) openChest(c, a); }
    else if (m.k === 'drop') { if (m.it && Array.isArray(m.p)) dropItem(m.it, m.p[0], m.p[1], m.p[2]); }
    else if (m.k === 'use') { const u = USES[m.id]; if (u && a.alive) { if (u.regen) a.regen = Math.min(100, (a.regen || 0) + u.heal); else if (u.heal) a.hp = Math.min(u.cap, a.hp + u.heal); else a.shield = Math.min(u.cap, a.shield + u.shield); } }
    else if (m.k === 'nade') { if (a.alive && Array.isArray(m.d)) { // the browser already took it out of its inventory: throw a server-side copy
      const keep = [a.slots, a.sel, a.fireCd]; a.slots = [{ id: 'grenade', n: 1 }]; a.sel = 0; a.fireCd = 0;
      throwGrenade(a, new THREE.Vector3(m.d[0], m.d[1], m.d[2]).normalize(), Math.min(1.2, m.pw || 1)); [a.slots, a.sel, a.fireCd] = keep; } }
  }
  leave(pid) { swapIn(this); const a = this.humans.get(pid); if (a && a.alive) { damage(a, 1e6, null, false, true); a.killer = 'left'; } this.humans.delete(pid); }
  // ---- one tick of the match ----
  step(dt = TICK) {
    if (this.phase === 'over' || this.phase === 'lobby') return;
    swapIn(this); G.time += dt; this.t += dt;
    if (this.phase === 'bus') { stepBus(this.bus, dt); if (G.actors.every(a => a.state !== 'bus')) this.phase = 'play'; }
    for (const a of G.actors) if (a.bot && a.alive && a.state !== 'bus') updateBot(a, dt);
    for (const a of G.actors) tickRegen(a, dt);
    if (this.phase === 'play') { if (stepStorm(dt) === 'closing') this.events.push(['storm']); }
    updateGrenades(dt);
    // shots and blasts the bots fire, for the browsers to draw
    for (const f of G.fx) if (f.kind === 'tracer') this.events.push(['tr', r2(f.a.x), r2(f.a.y), r2(f.a.z), r2(f.b.x), r2(f.b.y), r2(f.b.z)]); else if (f.kind === 'boom') this.events.push(['boom', r2(f.pos.x), r2(f.pos.y), r2(f.pos.z), f.r]);
    G.fx.length = 0;
    // loot that appeared or went, chests that opened
    const now = new Set(); for (const e of loot.items) { now.add(e.id); if (!this.lootSeen.has(e.id)) this.events.push(['la', ...lootRow(e)]); }
    for (const id of this.lootSeen) if (!now.has(id)) this.events.push(['lr', id]); this.lootSeen = now;
    for (const c of loot.chests) if (c.open && !this.chestSeen.has(c.id)) { this.chestSeen.add(c.id); this.events.push(['co', c.id]); }
    // the winner
    const alive = G.actors.filter(a => a.alive && !a.npc);
    if (this.phase === 'play' && alive.length <= 1) { this.phase = 'over'; this.events.push(['over', alive[0]?.id ?? 0]); }
  }
  // what every browser gets ~15 times a second: every living actor, the storm, and what happened since last time
  snapshot() {
    swapIn(this);
    const acts = []; for (const a of G.actors) if (a.alive) acts.push([a.id, r2(a.pos.x), r2(a.pos.y), r2(a.pos.z), r2(a.yaw || 0), STATE[a.state] ?? 3, Math.round(a.hp), Math.round(a.shield), a.human ? a.itemId : a.item?.id || null, a.kills]);
    const ev = this.events; this.events = [];
    return ['snap', r2(this.t), this.phase, this.bus ? r2(this.bus.t) : 1, stormRow(), acts, ev];
  }
}
const v3 = v => [r2(v.x), r2(v.y), r2(v.z)];
const lootRow = e => [e.id, e.it, r2(e.pos.x), r2(e.pos.y), r2(e.pos.z)];
function stormRow() { const s = G.storm; return s ? [r2(s.cur.x), r2(s.cur.z), r2(s.cur.r), s.next ? r2(s.next.x) : null, s.next ? r2(s.next.z) : null, s.next ? r2(s.next.r) : null, r2(s.timer), s.shrinking ? 1 : 0, s.phase] : null; }
