// One online match, run by the game server: the game's own bots, characters, loot, storm, grenades, builds, breakable
// world and combat rules, with human players as actors whose movement comes from their browsers (checked here).
// No drawing: shim.js stands in for the browser.
import './shim.js';
import { G, THREE } from '../public/js/core.js';
import { W, rayWorld, damageWall, damageTree, breakGlass } from '../public/js/world.js';
import { revive } from '../public/js/actors.js';
import { SIMSTATE, Actor, spawnLoot, loot, damage, openChest, removeItem, dropItem, tickRegen, updateGrenades, throwGrenade, USES, WEAPONS } from '../public/js/actors.js';
import { BUILDSTATE, place, damagePiece, setGridAngle } from '../public/js/builds.js';
import { makeBots, updateBot } from '../public/js/bots.js';
import { makeNPCs, placeNPCs, updateNPC, talkTo, onNPCKilled } from '../public/js/npcs.js';
import { newStorm, stepStorm, newBus, stepBus, leaveBus } from '../public/js/match.js';

export const TICK = 1 / 30, MAX_ACTORS = 100;
const r2 = v => Math.round(v * 100) / 100;
const STATE = { bus: 0, fall: 1, glide: 2, ground: 3, dead: 4 };

// ---- the baked world (server/bake.mjs) -> what the game code reads from W ----
const INDEX = { w: null, g: null, t: null };
export const LISTS = { w: () => W.wallPieces, g: () => W.glassList, t: () => W.treeList };
export function loadWorld(B) {
  for (const o of B.obs) o.s = 0;
  W.grid = new Map(B.grid.map(([k, l]) => [k, l.map(i => B.obs[i])]));
  W.polys = B.polys.map(i => B.obs[i]); W.circles = B.circles.map(i => B.obs[i]); W.footprints = B.footprints.map(i => B.obs[i]);
  W.spots = B.spots.map(sp => ({ ...sp, bid: sp.bi >= 0 ? B.btab[sp.bi] : undefined }));
  for (const k of ['fixedChests', 'roofChests', 'kenan', 'bounds', 'play']) W[k] = B[k];
  for (const k of ['wellTop', 'bellTop', 'kenanBoardTop']) if (B[k]) W[k] = new THREE.Vector3(B[k].x, B[k].y, B[k].z);
  // breakable walls, windows and trees: the same lists, in the same order, as every browser builds
  W.wallPieces = B.pieces.map((p, i) => { const pc = { hp: p.hp, mid: p.mid, obs: p.obs.map(i => B.obs[i]), _i: i }; if (p.roof) pc.roof = true; for (const ob of pc.obs) ob.piece = pc; return pc; }); B.pieces = null; // (lean: there are ~90k)
  W.glassList = B.glass.map(i => B.obs[i]); W.treeList = B.trees.map(i => B.obs[i]); W.damageWall = damageWall;
  Object.assign(W, B.npc); // where the characters stand
  G.map = B.map; G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(); G.renderer = { capabilities: { getMaxAnisotropy: () => 1 } };
  setGridAngle(-B.gridAng * Math.PI / 180);
  W.glassList.forEach((o, i) => { o._gi = i; }); W.treeList.forEach((o, i) => { o._ti = i; }); // each breakable thing knows its own number (no big lookup tables)
}

// ---- several matches can share this process: each keeps its own copy of the game modules' state ----
// Containers (actors, loot, grenades, builds) are swapped wholesale. The world (walls, windows, trees) is shared data, so
// every change a match makes is journalled: on the way out the world goes back to new, on the way in that match's
// changes are put back. So damage in one match never shows up in another.
const GKEYS = ['actors', 'player', 'time', 'storm', 'fx', 'phase', 'onKill', 'onDamage', 'onStat'];
const PRISTINE = new Map(); // object -> its fields before any match touched it
const fields = o => { const c = {}; for (const k in o) { const v = o[k]; if (v === null || typeof v !== 'object') c[k] = v; } return c; };
// put an object back exactly as a snapshot had it (fields added since are removed too)
const restore = (o, snap) => { for (const k in o) { const v = o[k]; if ((v === null || typeof v !== 'object') && !(k in snap)) delete o[k]; } Object.assign(o, snap); };
let active = null;
W.onTouch = o => { if (!active) return; if (!PRISTINE.has(o)) PRISTINE.set(o, fields(o)); active.ctx.touched.add(o); };
W.onBreak = (kind, o) => { if (active) { const i = kind === 'w' ? o._i : kind === 'g' ? o._gi : o._ti; if (i != null) active.events.push(['wb', kind, i]); } };
function swapIn(m) {
  if (active === m) return; if (active) swapOut(active);
  for (const k of GKEYS) G[k] = m.ctx.G[k];
  const L = SIMSTATE.loot; L.items.length = 0; L.items.push(...m.ctx.items); L.chests.length = 0; L.chests.push(...m.ctx.chests);
  SIMSTATE.nades.length = 0; SIMSTATE.nades.push(...m.ctx.nades);
  BUILDSTATE.pieces.clear(); for (const [k, v] of m.ctx.pieces) BUILDSTATE.pieces.set(k, v); BUILDSTATE.cells.clear(); for (const [k, v] of m.ctx.cells) BUILDSTATE.cells.set(k, v);
  for (const [o, st] of m.ctx.world) { restore(o, st); m.ctx.touched.add(o); }
  active = m;
}
function swapOut(m) {
  for (const k of GKEYS) m.ctx.G[k] = G[k];
  m.ctx.items = [...SIMSTATE.loot.items]; m.ctx.chests = [...SIMSTATE.loot.chests]; m.ctx.nades = [...SIMSTATE.nades];
  m.ctx.pieces = new Map(BUILDSTATE.pieces); m.ctx.cells = new Map(BUILDSTATE.cells);
  for (const o of m.ctx.touched) { m.ctx.world.set(o, fields(o)); restore(o, PRISTINE.get(o)); }
  m.ctx.touched.clear(); active = null;
}

// ---- cheat checks ----
const MAXV = { ground: 14, fall: 34, glide: 34 }, SCOOT = 27; // m/s across the ground (sprint 11, scooter 23.4), with slack
const dmgCap = w => w.melee ? 30 : Math.max(...[].concat(w.dmg)) * 1.7; // one hit: a headshot at most (x1.3, sniper x1.6)
const dps = w => (w.melee ? 30 * w.rate : Math.max(...[].concat(w.dmg)) * w.rate * (w.pellets || 1) * 2.1) * 1.25;

export class MatchSim {
  constructor(send) { this.send = send; this.humans = new Map(); this.events = []; this.phase = 'lobby'; this.t = 0; this.nextId = 1;
    this.ctx = { G: { actors: [], player: null, time: 0, storm: null, fx: [], phase: 'play' }, items: [], chests: [], nades: [], pieces: new Map(), cells: new Map(), world: new Map(), touched: new Set() }; }
  done() { if (active === this) swapOut(this); this.ctx.world.clear(); } // the match is over: its world changes are dropped

  // humans: [{ pid, name, look, team }]; mode: solo | duo | squad
  start(humans, mode = 'solo') {
    this.mode = mode; const size = mode === 'duo' ? 2 : mode === 'squad' ? 4 : 0;
    swapIn(this);
    G.time = 0; G.actors = []; G.fx = []; loot.items.length = 0; loot.chests.length = 0;
    G.player = new Actor('-', false, 0, {}); G.player.alive = false; // nobody is "the" player on the server
    spawnLoot(G.map);
    const hs = humans.map(h => { const a = new Actor(h.name, false, h.look?.shirt ?? 0x4b9cd3, {}); a.pid = h.pid; a.look = h.look || {}; a.human = true;
      a.owned = new Map([['pickaxe', 1]]); a.bucket = 0; a.lastS = 0; a.lastUse = {}; a.lastBuild = 0; return a; });
    const npcs = makeNPCs();
    const bots = makeBots(Math.max(0, MAX_ACTORS - hs.length));
    G.actors = [...hs, ...bots, ...npcs];
    for (const a of G.actors) { a.id = this.nextId++; a.state = 'bus'; }
    hs.forEach((a, i) => { a.party = humans[i].team || null; });
    if (size) { // teams: each party is a team (a player on their own is a team of one); bots are dealt into teams of the same size
      hs.forEach((a, i) => { a.team = humans[i].team || 'p' + a.pid; });
      bots.forEach((b, i) => { b.team = 'b' + Math.floor(i / size); }); }
    placeNPCs(); // the boss and friendly characters are already on the map
    for (const a of hs) this.humans.set(a.pid, a);
    newStorm(); this.bus = newBus(); this.phase = 'bus';
    G.onKill = (t, src, cause) => { onNPCKilled(t); this.events.push(['kill', t.id, src?.id ?? 0, t.killer === 'storm' ? 'storm' : cause || '']); };
    G.onDown = (t, src) => this.events.push(['down', t.id, src?.id ?? 0]); G.onRevive = t => this.events.push(['up', t.id]);
    G.onDamage = (t, amt, src, head, sh) => { if (src?.human) this.events.push(['hit', src.pid, t.id, amt, head ? 1 : 0, sh ? 1 : 0]); };
    this.lootSeen = new Set(loot.items.map(e => e.id)); this.chestSeen = new Set(); this.buildSeen = new Map();
    return {
      bus: { a: v3(this.bus.a), b: v3(this.bus.b), dur: this.bus.dur },
      mode, actors: G.actors.map(a => [a.id, a.name, a.human ? 1 : 0, a.pid || '', a.human ? a.look : a.npc ? { npc: a.npc } : { shirt: a.shirt, female: !!a.opt?.female }, a.team || null, a.party || null]),
      loot: loot.items.map(lootRow), chests: loot.chests.map(c => [c.id, r2(c.pos.x), r2(c.pos.y), r2(c.pos.z), r2(c.yaw), c.open ? 1 : 0]),
      storm: stormRow(),
    };
  }

  // ---- messages from a human's browser ----
  input(pid, m) {
    const a = this.humans.get(pid); if (!a || !m || typeof m !== 'object') return; swapIn(this);
    const now = G.time;
    if (m.k === 's') { // own state, ~15 times a second
      if (!a.alive) return;
      if (a.state === 'bus') { if (m.st === STATE.fall && this.bus) { leaveBus(this.bus, a); a.lastS = now; } return; }
      const p = m.p; if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) return;
      const st = Object.keys(STATE).find(k => STATE[k] === m.st) || 'ground', dt = Math.max(0.05, now - (a.lastS || now)) + 0.25;
      const vmax = st === 'ground' && a.owned.get('scooter') ? SCOOT : MAXV[st] || 34;
      const dh = Math.hypot(p[0] - a.pos.x, p[2] - a.pos.z), up = p[1] - a.pos.y;
      if (dh > vmax * dt || up > 26 * dt + 2 || !inBounds(p[0], p[2])) { this.send(pid, ['fix', [r2(a.pos.x), r2(a.pos.y), r2(a.pos.z)]]); return; } // too fast / off the map: put them back
      a.pos.set(p[0], p[1], p[2]); a.lastS = now; a.yaw = +m.yw || 0; a.pitch = +m.pt || 0; a.state = st === 'bus' || st === 'dead' ? 'ground' : st;
      a.itemId = typeof m.it === 'string' && (a.owned.get(m.it) > 0 || m.it === 'pickaxe') ? m.it : 'pickaxe';
      if (Array.isArray(m.inv)) a.slots = m.inv.slice(0, 6).map(s => s && typeof s.id === 'string' && (s.id === 'pickaxe' || a.owned.get(s.id) > 0) ? s : null); // only things they really picked up
      if (typeof m.wd === 'number') a.wood = Math.max(0, Math.min(500, m.wd)); if (m.am && typeof m.am === 'object') a.ammo = m.am;
    }
    else if (a.down && ['hit', 'wdmg', 'build', 'use', 'nade', 'chest', 'revive', 'reviving'].includes(m.k)) return; // knocked down: crawl and wait
    else if (m.k === 'hit') { const t = G.actors.find(q => q.id === m.t); const d = +m.d || 0; if (!t || t === a || !t.alive) return;
      // the shooter saw everyone a moment in the past: check the shot against where the target was on their screen (up to 0.35 s back)
      const at = Math.max(this.t - 0.35, Math.min(this.t, +m.at || this.t)), was = posAt(t, at);
      if (this.canHit(a, was.setY(was.y + 1), d, 2.5)) damage(t, d, a, !!m.h); }
    else if (m.k === 'wdmg') { const list = LISTS[m.w]?.(), o = list?.[m.i]; if (!o) return; const d = +m.d || 0;
      const at = m.w === 'w' ? new THREE.Vector3(o.mid[0], o.mid[1], o.mid[2]) : m.w === 't' ? new THREE.Vector3(o.x, 1.5, o.z) : new THREE.Vector3((o.ax + o.bx) / 2, (o.gy0 + o.gy1) / 2, (o.az + o.bz) / 2);
      if (!this.canHit(a, at, d, 8, true)) return;
      if (m.w === 'w') damageWall(o, d); else if (m.w === 't') damageTree(o, d); else breakGlass(o); }
    else if (m.k === 'take') { const e = loot.items.find(q => q.id === m.id); if (e && a.alive && a.pos.distanceTo(e.pos) < 5) { removeItem(e); if (!e.it.kind) a.owned.set(e.it.id, (a.owned.get(e.it.id) || 0) + (e.it.n || 1)); this.send(pid, ['took', e.id]); } }
    else if (m.k === 'chest') { const c = loot.chests.find(q => q.id === m.id); if (c && !c.open && a.alive && a.pos.distanceTo(c.pos) < 5) openChest(c, a); }
    else if (m.k === 'drop') { const it = m.it; if (!it || typeof it.id !== 'string' || !Array.isArray(m.p)) return; // you can only drop what you picked up
      if (!it.kind) { const n = a.owned.get(it.id) || 0; if (n <= 0) return; a.owned.set(it.id, n - (it.n || 1)); }
      else if (it.kind === 'wood' && !(it.n <= a.wood)) return;
      dropItem(it, a.pos.x + Math.max(-3, Math.min(3, m.p[0] - a.pos.x)), a.pos.y + 0.05, a.pos.z + Math.max(-3, Math.min(3, m.p[2] - a.pos.z))); }
    else if (m.k === 'use') { const u = USES[m.id], n = a.owned.get(m.id) || 0; if (!u || !a.alive || n <= 0 || now - (a.lastUse[m.id] ?? -99) < u.time * 0.8) return;
      a.owned.set(m.id, n - 1); a.lastUse[m.id] = now;
      if (u.regen) a.regen = Math.min(100, (a.regen || 0) + u.heal); else if (u.heal) a.hp = Math.min(u.cap, a.hp + u.heal); else a.shield = Math.min(u.cap, a.shield + u.shield); }
    else if (m.k === 'nade') { const n = a.owned.get('grenade') || 0; if (!a.alive || n <= 0 || !Array.isArray(m.d)) return; a.owned.set('grenade', n - 1);
      const keep = [a.slots, a.sel, a.fireCd]; a.slots = [{ id: 'grenade', n: 1 }]; a.sel = 0; a.fireCd = 0;
      throwGrenade(a, new THREE.Vector3(+m.d[0] || 0, +m.d[1] || 0, +m.d[2] || 1).normalize(), Math.min(1.2, +m.pw || 1)); [a.slots, a.sel, a.fireCd] = keep; }
    else if (m.k === 'build') { const s = m.s; if (!a.alive || !s || !['wall', 'floor', 'ramp'].includes(s.type) || ![s.ix, s.iy, s.iz, s.dir || 0].every(Number.isInteger) || now - a.lastBuild < 0.08 || a.wood < 10) return;
      a.lastBuild = now; if (place({ type: s.type, ix: s.ix, iy: s.iy, iz: s.iz, dir: s.dir || 0 }, a)) a.wood -= 10; }
    else if (m.k === 'bdmg') { const p = BUILDSTATE.pieces.get(m.key); const d = +m.d || 0; if (!p) return;
      const at = p.g ? p.g.getWorldPosition(new THREE.Vector3()) : a.pos; if (!this.canHit(a, at, d, 8, true)) return;
      BUILDSTATE.netApply = true; try { damagePiece(p, d); } finally { BUILDSTATE.netApply = false; } }
    else if (m.k === 'reviving' || m.k === 'revive') { const t = G.actors.find(q => q.id === m.id);
      if (!(t && t.down && t.alive && a.alive && t.team && t.team === a.team && Math.hypot(a.pos.x - t.pos.x, a.pos.z - t.pos.z) < 4.5)) { a.revT = null; return; }
      if (m.k === 'reviving') { a.revT = this.t; a.revId = t.id; } else if (a.revId === t.id && a.revT != null && this.t - a.revT >= 3.6) { a.revT = null; revive(t); } } // a revive takes 4 s of holding E
    else if (m.k === 'ping') { // a teammate's marker: only your own team hears about it
      if (!a.team || !a.alive || this.t - (a.pingT ?? -9) < 0.6 || !Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(Number.isFinite)) return; a.pingT = this.t;
      const t = G.actors.find(q => q.id === m.t && q.alive && q.team !== a.team), msg = ['ping', a.id, r2(m.p[0]), r2(m.p[1]), r2(m.p[2]), t ? t.id : 0];
      for (const [hp, h] of this.humans) if (h.team === a.team) this.send(hp, msg); }
    else if (m.k === 'talk') { const n = G.actors.find(q => q.id === m.id && q.npc === 'nice' && q.talk); if (!n || !a.alive || a.pos.distanceTo(n.pos) > 6) return;
      const keep = G.player; G.player = a; let text = ''; try { text = talkTo(n); } finally { G.player = keep; } this.send(pid, ['say', text]); }
  }
  // is this hit believable? alive, holding a weapon they picked up, damage within that weapon's limits and rate, in range,
  // and (for hits on people) not straight through a wall
  canHit(a, to, d, slack, world = false) {
    if (!a.alive || a.state === 'bus' || !(d > 0)) return false;
    const w = WEAPONS[a.itemId || 'pickaxe'] || WEAPONS.pickaxe, k = world ? 4 : 1; if (d > dmgCap(w) * k) return false;
    const now = G.time; a.bucket = Math.min(dps(w) * k * 1.5, (a.bucket || 0) + (now - (a.bucketT ?? now)) * dps(w) * k); a.bucketT = now;
    if (d > a.bucket + 1) return false; a.bucket -= d;
    const eye = new THREE.Vector3(a.pos.x, a.pos.y + 1.6, a.pos.z), dir = new THREE.Vector3().subVectors(to, eye), dist = dir.length();
    if (dist > (w.melee ? w.range + 2 : (w.range || 100) + 8) + slack) return false;
    if (!world && dist > 2 && rayWorld(eye, dir.normalize(), dist) < dist - 1.5) return false;
    return true;
  }
  leave(pid) { swapIn(this); const a = this.humans.get(pid); if (a && a.alive) { damage(a, 1e6, null, false, true); a.killer = 'left'; } this.humans.delete(pid); }

  // ---- one tick of the match ----
  step(dt = TICK) {
    if (this.phase === 'over' || this.phase === 'lobby') return;
    swapIn(this); G.time += dt; this.t += dt;
    if (this.phase === 'bus') { stepBus(this.bus, dt); if (G.actors.every(a => a.state !== 'bus')) this.phase = 'play'; }
    for (const a of G.actors) if (a.bot && a.alive && !a.down && a.state !== 'bus') (a.npc ? updateNPC : updateBot)(a, dt);
    for (const a of G.actors) tickRegen(a, dt);
    for (const a of G.actors) if (a.alive) { const h = a.hist ||= []; h.push([this.t, a.pos.x, a.pos.y, a.pos.z]); if (h.length > 24) h.shift(); } // ~0.8 s of where everyone was
    if (this.phase === 'play') { if (stepStorm(dt) === 'closing') this.events.push(['storm']); }
    updateGrenades(dt);
    for (const f of G.fx) if (f.kind === 'tracer') this.events.push(['tr', r2(f.a.x), r2(f.a.y), r2(f.a.z), r2(f.b.x), r2(f.b.y), r2(f.b.z)]); else if (f.kind === 'boom') this.events.push(['boom', r2(f.pos.x), r2(f.pos.y), r2(f.pos.z), f.r]);
    G.fx.length = 0;
    // loot that appeared or went, chests that opened
    const now = new Set(); for (const e of loot.items) { now.add(e.id); if (!this.lootSeen.has(e.id)) this.events.push(['la', ...lootRow(e)]); }
    for (const id of this.lootSeen) if (!now.has(id)) this.events.push(['lr', id]); this.lootSeen = now;
    for (const c of loot.chests) if (c.open && !this.chestSeen.has(c.id)) { this.chestSeen.add(c.id); this.events.push(['co', c.id]); }
    // builds that went up, took damage or came down (players' and bots')
    const seen = new Map();
    for (const [k, p] of BUILDSTATE.pieces) { seen.set(k, p.hp); const was = this.buildSeen.get(k);
      if (was === undefined) this.events.push(['bp', p.type, p.ix, p.iy, p.iz, p.dir || 0, Math.round(p.hp)]); else if (was !== p.hp) this.events.push(['bh', k, Math.round(p.hp)]); }
    for (const k of this.buildSeen.keys()) if (!seen.has(k)) this.events.push(['bx', k]); this.buildSeen = seen;
    // the winner
    const alive = G.actors.filter(a => a.alive && !a.npc), sides = new Set(alive.map(a => a.team || 'a' + a.id));
    if (this.phase === 'play' && sides.size <= 1) { this.phase = 'over'; this.events.push(['over', alive[0]?.id ?? 0, alive[0]?.team || null]); }
  }
  // what every browser gets ~15 times a second: every living actor, the storm, and what happened since last time
  snapshot() {
    swapIn(this);
    const acts = []; for (const a of G.actors) if (a.alive) acts.push([a.id, r2(a.pos.x), r2(a.pos.y), r2(a.pos.z), r2(a.yaw || 0), STATE[a.state] ?? 3, Math.round(a.hp), Math.round(a.shield), a.human ? a.itemId : a.item?.id || null, a.kills, a.down ? 1 : 0]);
    const ev = this.events; this.events = [];
    return ['snap', r2(this.t), this.phase, this.bus ? r2(this.bus.t) : 1, stormRow(), acts, ev];
  }
}
const v3 = v => [r2(v.x), r2(v.y), r2(v.z)];
function posAt(a, t) { const h = a.hist; if (!h || !h.length || t >= h[h.length - 1][0]) return a.pos.clone();
  let i = h.length - 1; while (i > 0 && h[i - 1][0] > t) i--; const b = h[i], p = h[i - 1] || b, span = b[0] - p[0], k = span > 0 ? Math.max(0, Math.min(1, (t - p[0]) / span)) : 1;
  return new THREE.Vector3(p[1] + (b[1] - p[1]) * k, p[2] + (b[2] - p[2]) * k, p[3] + (b[3] - p[3]) * k); }
const lootRow = e => [e.id, e.it, r2(e.pos.x), r2(e.pos.y), r2(e.pos.z)];
function stormRow() { const s = G.storm; return s ? [r2(s.cur.x), r2(s.cur.z), r2(s.cur.r), s.next ? r2(s.next.x) : null, s.next ? r2(s.next.z) : null, s.next ? r2(s.next.r) : null, r2(s.timer), s.shrinking ? 1 : 0, s.phase] : null; }
function inBounds(x, z) { const b = W.bounds; return x > b[0] - 30 && x < b[2] + 30 && z > b[1] - 30 && z < b[3] + 30; }
