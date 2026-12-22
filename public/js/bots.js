// Scripted bot opponents
import { THREE, G, rand, randi, pick, clamp, angleDiff } from './core.js';
import { Actor, physics, fireWeapon, startReload, tickWeapon, tickUse, takeItem, openChest, loot, throwGrenade, THROWS, WEAPONS, USES } from './actors.js';
import { lineOfSight, W, insideBuilding, inPlay } from './world.js';
import { placement, place, exists, BUILD_COST } from './builds.js';

// pool of 101 UNC faculty, leaders and head coaches; each game draws 99 of them at random


const SHIRTS = [0xe53935, 0xfb8c00, 0xfdd835, 0x43a047, 0x00897b, 0x8e24aa, 0xd81b60, 0x6d4c41, 0x546e7a, 0xffffff, 0x1e88e5, 0x3949ab, 0xc0ca33, 0x00acc1];
const DIFF = {
  peaceful: { spread: 0.085, react: 0.95, burst: 0.55, build: 0.15, see: 55 },
  chill: { spread: 0.085, react: 0.95, burst: 0.55, build: 0.15, see: 55 },
  normal: { spread: 0.05, react: 0.55, burst: 0.75, build: 0.4, see: 75 },
  sweaty: { spread: 0.026, react: 0.28, burst: 0.92, build: 0.8, see: 95 },
};

// skill ladder: every bot gets its own level from 0 (barely hits you) to 1 (solid, accurate player).
// The menu's Bot skill setting slides the whole ladder down or up a bit.
const WEAK = { spread: 0.14, react: 1.5, burst: 0.4, build: 0.03, see: 45 };
const STRONG = { spread: 0.02, react: 0.24, burst: 0.94, build: 0.8, see: 100 };
function skillProfile(k) {
  k = Math.min(1, Math.max(0, k + ({ peaceful: -0.18, chill: -0.18, normal: 0, sweaty: 0.15 }[G.settings.difficulty] || 0)));
  const L = (a, c) => a + (c - a) * k;
  // everyone a touch less sharp: ~12% wider aim and ~10% slower to react
  return { k, spread: L(WEAK.spread, STRONG.spread) * 1.12, react: L(WEAK.react, STRONG.react) * 1.1, burst: L(WEAK.burst, STRONG.burst), build: L(WEAK.build, STRONG.build), see: L(WEAK.see, STRONG.see) };
}
// bots have made-up names, so there are no ratings or departments to show for them
export const RMP = {};
export const deptOf = () => null;
// floating name over each bot's head (hidden by walls, fades out far away)
export function nameTag(name, bg = 'rgba(19,41,75,.72)') { // green for teammates
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '800 40px Nunito, Arial, sans-serif';
  const w = Math.ceil(x.measureText(name).width) + 36; c.width = w; c.height = 60;
  x.font = '800 40px Nunito, Arial, sans-serif'; x.fillStyle = bg; x.beginPath(); x.roundRect(0, 4, w, 52, 14); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, 31);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(w / 60 * 0.42, 0.42, 1); s.position.y = 2.55; s.renderOrder = 4; return s;
}
// random gamer-style bot names (no real people): Adjective + Noun, sometimes with a number
const ADJ = ['Swift', 'Sneaky', 'Lucky', 'Turbo', 'Silent', 'Rapid', 'Fuzzy', 'Mega', 'Crispy', 'Salty', 'Sleepy', 'Cosmic', 'Frosty', 'Spicy', 'Rusty', 'Pixel', 'Noisy', 'Brave', 'Shady', 'Jolly',
  'Wobbly', 'Grumpy', 'Electric', 'Tiny', 'Hyper', 'Stealthy', 'Bouncy', 'Golden', 'Crimson', 'Midnight', 'Rogue', 'Cheesy', 'Breezy', 'Zesty', 'Clumsy', 'Atomic', 'Neon', 'Dizzy', 'Mighty', 'Chill'];
const NOUN = ['Panda', 'Falcon', 'Noodle', 'Badger', 'Comet', 'Waffle', 'Otter', 'Pickle', 'Ninja', 'Llama', 'Tiger', 'Biscuit', 'Squirrel', 'Raccoon', 'Taco', 'Moose', 'Wizard', 'Goose', 'Potato', 'Fox',
  'Pretzel', 'Shark', 'Muffin', 'Gecko', 'Rocket', 'Walrus', 'Bagel', 'Hawk', 'Turtle', 'Dumpling', 'Yeti', 'Penguin', 'Cactus', 'Hamster', 'Viking', 'Koala', 'Nugget', 'Phantom', 'Beaver', 'Sloth'];
export function botNames(n) {
  const used = new Set(), out = [];
  while (out.length < n) { let nm = pick(ADJ) + pick(NOUN); if (Math.random() < 0.5) nm += Math.floor(Math.random() * 99) + 1; if (!used.has(nm)) { used.add(nm); out.push(nm); } }
  return out;
}
export function makeBots(n) {
  const names = botNames(n); // random made-up bot names, fresh every game
  const bots = [];
  for (let i = 0; i < n; i++) {
    const nm = names[i], b = new Actor(nm, true, pick(SHIRTS), { female: Math.random() < 0.45 });
    b.model.add(b.tag = nameTag(b.name));
    b.skill = n > 1 ? i / (n - 1) : 0.5; // evenly spread from weakest to strongest
    b.ai = { mode: 'drop', goal: null, think: rand(0, 0.3), stuck: 0, last: new THREE.Vector3(), detour: 0, detourA: 0, react: 0, strafe: 1, strafeT: 0, buildCd: 0, jumpAt: rand(0.15, 0.75), seen: null, fireHold: 0 };
    bots.push(b);
  }
  // shuffle who gets which skill so the names don't predict it
  const ks = bots.map(x => x.skill).sort(() => Math.random() - 0.5); bots.forEach((x, i) => { x.skill = ks[i]; x.ai.D = skillProfile(x.skill); });
  return bots;
}

function hasGun(b) { return b.slots.some(s => s && WEAPONS[s.id] && s.id !== 'pickaxe' && (s.mag > 0 || (b.ammo[s.id] || 0) > 0)); }
function bestSlotFor(b, d) {
  let best = 0, score = -1;
  b.slots.forEach((s, i) => {
    if (!s || !WEAPONS[s.id] || s.id === 'pickaxe') return;
    if (s.mag <= 0 && !(b.ammo[s.id] > 0)) return;
    const pref = { shotgun: d < 12 ? 10 : d < 20 ? 4 : 0, smg: d < 28 ? 7 : 2, ar: d < 90 ? 8 : 5, sniper: d > 55 ? 9 : 1 }[s.id];
    const sc = pref + s.r * 0.6; if (sc > score) { score = sc; best = i; }
  });
  return best;
}
function healSlot(b) {
  return b.slots.findIndex(s => s && USES[s.id] && (USES[s.id].heal ? b.hp < USES[s.id].cap : b.shield < USES[s.id].cap));
}
function pointInSafe() {
  const s = G.storm, tgt = s.next || s.cur, b = W.bounds;
  for (let k = 0; k < 20; k++) {
    const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * tgt.r * 0.75;
    const x = clamp(tgt.x + Math.cos(a) * r, b[0] + 5, b[2] - 5), z = clamp(tgt.z + Math.sin(a) * r, b[1] + 5, b[3] - 5);
    if (!insideBuilding(x, z) && inPlay(x, z)) return { x, z };
  }
  return { x: tgt.x, z: tgt.z };
}
function findEnemy(b, D) {
  let best = null, bd = 1e9; const e1 = b.eye(), e2 = new THREE.Vector3();
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  for (const a of G.actors) {
    if (a === b || !a.alive || a.state === 'bus' || a.state === 'fall' || a.npc === 'nice') continue;
    if (a.team && a.team === b.team) continue; // never a teammate
    if (a === G.player && G.settings.difficulty === 'peaceful') continue; // peaceful: bots leave you alone
    const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dz), human = a.human || a === G.player, landed = G.time - (b.landT ?? -1e9);
    // after landing, bots loot first: no fights for a while unless someone shoots them
    if (a !== b.lastHitBy) { if (human ? landed < 20 : landed < 150) continue; if (!human && d > 14) continue; } // other bots: only if they bump into each other, later on (or fire back)
    const score = human ? d * 0.5 : d; // real players come first
    if (d > D.see || score > bd) continue;
    const facing = (dx * fx + dz * fz) / (d || 1) > 0.2 || d < 18 || a === b.lastHitBy;
    if (!facing) continue;
    if (!lineOfSight(e1, a.eye(e2))) continue;
    best = a; bd = score;
  }
  return best;
}

export function updateBot(b, dt) {
  const ai = b.ai, D = ai.D || DIFF[G.settings.difficulty];
  b.botSpread = D.spread;
  tickWeapon(b, dt);
  if (b.state === 'bus') return;
  let wx = 0, wz = 0, jump = false;
  const speedRun = 7.6;

  if (b.state === 'fall' || b.state === 'glide') {
    if (!ai.goal) ai.goal = dropTarget(b);
    const dx = ai.goal.x - b.pos.x, dz = ai.goal.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
    const sp = b.state === 'fall' ? 22 : 13;
    wx = dx / d * Math.min(sp, d * 2); wz = dz / d * Math.min(sp, d * 2);
    b.yaw = Math.atan2(-dx, -dz);
    physics(b, wx, wz, false, dt);
    if (b.state === 'ground') { ai.mode = 'loot'; ai.goal = null; b.landT = G.time; }
    return;
  }

  ai.think -= dt; ai.buildCd -= dt; ai.react -= dt;
  if (ai.think <= 0) { ai.think = 0.25; think(b, D); }

  let goal = ai.goal, wantYaw = null, firing = false;
  if (ai.mode === 'fight' && ai.target && ai.target.alive) {
    const t = ai.target, dx = t.pos.x - b.pos.x, dz = t.pos.z - b.pos.z, d = Math.hypot(dx, dz);
    const slot = bestSlotFor(b, d); if (slot !== b.sel && b.reloadT <= 0) b.select(slot);
    const w = b.weapon;
    const pref = w ? ({ shotgun: 5, smg: 14, ar: 28, dukear: 30, sniper: 70, pickaxe: 1.5 }[b.item.id] || 20) : 2;
    // strafe & keep preferred range
    ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = rand(0.6, 1.8); ai.strafe = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.25) jump = true; }
    const nx = dx / (d || 1), nz = dz / (d || 1);
    const radial = d > pref * 1.2 ? 1 : d < pref * 0.6 ? -0.8 : 0;
    wx = (nx * radial + -nz * ai.strafe * 0.8) * speedRun; wz = (nz * radial + nx * ai.strafe * 0.8) * speedRun;
    if (b.item?.id === 'sniper') { wx *= 0.3; wz *= 0.3; }
    // aim
    const aimY = t.pos.y + 1.2 - (b.pos.y + 1.6);
    wantYaw = Math.atan2(-dx, -dz);
    b.pitch = Math.atan2(aimY, d);
    const err = Math.abs(angleDiff(b.yaw, wantYaw));
    if (ai.react <= 0 && err < 0.18 && w) {
      ai.fireHold -= dt;
      if (ai.fireHold <= 0) { ai.fireHold = Math.random() < D.burst ? 0 : rand(0.3, 0.8); firing = true; }
    }
    if (w && w.mag && b.item.mag <= 0) startReload(b);
    // panic-build a wall when hurt
    if (b.lastHitT && G.time - b.lastHitT < 0.6 && ai.buildCd <= 0 && b.wood >= BUILD_COST && Math.random() < D.build) {
      const keep = b.yaw; b.yaw = wantYaw; const s = placement(b, Math.random() < 0.7 ? 'wall' : 'ramp'); b.yaw = keep;
      if (!exists(s)) { place(s, b); b.wood -= BUILD_COST; }
      ai.buildCd = rand(1.2, 3);
    }
    goal = null;
  } else if (ai.mode === 'heal') {
    const hs = healSlot(b); if (hs < 0) ai.mode = 'roam'; else { b.select(hs); tickUse(b, dt, true); }
  }
  if (ai.mode !== 'heal' && b.useT > 0) tickUse(b, dt, false);

  if (goal && ai.mode !== 'fight') {
    const dx = goal.x - b.pos.x, dz = goal.z - b.pos.z, d = Math.hypot(dx, dz);
    if (d < 1.2) { ai.goal = null; if (ai.mode === 'roam') ai.idle = rand(0.5, 2.5); }
    else {
      let ang = Math.atan2(dx, dz);
      if (ai.detour > 0) { ai.detour -= dt; ang += ai.detourA; }
      const sp = ai.mode === 'storm' ? 10 : speedRun;
      wx = Math.sin(ang) * sp; wz = Math.cos(ang) * sp;
      wantYaw = Math.atan2(-wx, -wz);
    }
  }
  // stuck detection -> detour
  if (Math.hypot(wx, wz) > 1) {
    ai.stuck += dt;
    if (ai.stuck > 0.8) {
      if (b.pos.distanceTo(ai.last) < 1.5) { ai.detour = rand(0.8, 1.6); ai.detourA = (Math.random() < 0.5 ? -1 : 1) * rand(1.0, 1.7); jump = Math.random() < 0.5; }
      ai.stuck = 0; ai.last.copy(b.pos);
    }
  }
  if (wantYaw !== null) b.yaw += angleDiff(b.yaw, wantYaw) * Math.min(1, dt * (ai.mode === 'fight' ? 7 : 6));
  physics(b, wx, wz, jump, dt);

  // now and then lob a grenade at a mid-range target
  if (ai.mode === 'fight' && ai.target?.alive && b.state === 'ground' && Math.random() < dt * 0.25) {
    const gs = b.slots.findIndex(s => s && THROWS[s.id]), t = ai.target, d = Math.hypot(t.pos.x - b.pos.x, t.pos.z - b.pos.z);
    if (gs > 0 && d > 9 && d < 26) {
      const prev = b.sel; b.select(gs); b.fireCd = 0;
      const dir = new THREE.Vector3(t.pos.x - b.pos.x, 0, t.pos.z - b.pos.z).normalize(); dir.y = 0.45; dir.normalize();
      throwGrenade(b, dir, Math.min(1, Math.max(0.3, Math.sqrt(d / 62))));
      if (b.slots[prev]) b.select(prev); else b.select(0);
    }
  }
  if (firing) {
    const o = b.eye(), t = ai.target;
    const tp = new THREE.Vector3(t.pos.x, t.pos.y + 1.15, t.pos.z);
    const dir = tp.sub(o).normalize();
    const muzzle = o.clone().addScaledVector(dir, 0.8);
    fireWeapon(b, o.addScaledVector(dir, 0.5), dir, muzzle);
  }
  // grab nearby loot / chests
  for (const e of loot.items) {
    if (Math.abs(e.pos.x - b.pos.x) > 2 || Math.abs(e.pos.z - b.pos.z) > 2 || Math.abs(e.pos.y - b.pos.y) > 1.5) continue;
    if (wantsItem(b, e.it)) { takeItem(b, e); break; }
  }
  for (const c of loot.chests) if (!c.open && Math.abs(c.pos.x - b.pos.x) < 2.2 && Math.abs(c.pos.z - b.pos.z) < 2.2 && Math.abs(c.pos.y - b.pos.y) < 1.5) openChest(c, b);
}

function wantsItem(b, it) {
  if (it.kind) return true;
  if (it.id === 'scooter' || it.id === 'jordans') return false; // specials are for players
  if (USES[it.id]) return b.slots.some((s, i) => i > 0 && (!s || (s.id === it.id && s.n < USES[it.id].stack)));
  if (b.slots.some(s => s && s.id === it.id)) return false;
  return b.slots.some((s, i) => i > 0 && !s);
}

function think(b, D) {
  const ai = b.ai, s = G.storm;
  // fight?
  const enemy = hasGun(b) || Math.random() < 0.3 ? findEnemy(b, D) : null;
  if (enemy) {
    if (ai.target !== enemy) { ai.react = D.react * rand(0.7, 1.3); }
    ai.target = enemy; ai.mode = 'fight'; return;
  }
  if (ai.mode === 'fight') { ai.mode = 'roam'; ai.target = null; ai.goal = null; }
  // storm
  const tgt = s.next || s.cur;
  const dOut = Math.hypot(b.pos.x - tgt.x, b.pos.z - tgt.z);
  if (dOut > tgt.r * 0.92 && (s.shrinking || s.timer < 25 || Math.hypot(b.pos.x - s.cur.x, b.pos.z - s.cur.z) > s.cur.r)) {
    if (ai.mode !== 'storm' || !ai.goal) { ai.mode = 'storm'; ai.goal = pointInSafe(); }
    return;
  }
  // heal
  if (b.hp + b.shield < 130 && healSlot(b) >= 0 && (!b.lastHitT || G.time - b.lastHitT > 3)) { ai.mode = 'heal'; ai.goal = null; return; }
  if (ai.mode === 'heal') ai.mode = 'roam';
  // mid-game (a quarter to half of the field gone): a few armed bots drift toward real players so the middle of a match isn't empty
  const h = huntTarget(b);
  if (h) { ai.hunt = h;
    if (ai.mode !== 'hunt' || !ai.goal || G.time > (ai.huntT || 0)) { ai.mode = 'hunt'; ai.huntT = G.time + rand(3, 5);
      let g = null; for (let k = 0; k < 6 && !g; k++) { const a = rand(0, 6.28), r = rand(10, 30), x = h.pos.x + Math.cos(a) * r, z = h.pos.z + Math.sin(a) * r; if (!insideBuilding(x, z) && inPlay(x, z)) g = { x, z }; }
      ai.goal = g || { x: h.pos.x, z: h.pos.z }; }
    return; }
  ai.hunt = null; if (ai.mode === 'hunt') { ai.mode = 'roam'; ai.goal = null; }
  // loot
  const needs = !hasGun(b) || b.slots.filter(Boolean).length < 4;
  if (needs && (ai.mode !== 'loot' || !ai.goal || ai.goalObj?.open || (ai.goalObj?.it && !loot.items.includes(ai.goalObj)))) {
    let best = null, bd = 1e9;
    for (const c of loot.chests) if (!c.open && c.botOk && Math.abs(c.pos.y - b.pos.y) < 2) { const d = Math.hypot(c.pos.x - b.pos.x, c.pos.z - b.pos.z); if (d < bd && d < 110) { bd = d; best = c; } }
    for (const e of loot.items) { if (Math.abs(e.pos.y - b.pos.y) > 2 || !wantsItem(b, e.it) || (e.indoor ??= insideBuilding(e.pos.x, e.pos.z))) continue; const d = Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) * (e.it.kind ? 2 : 1); if (d < bd && d < 80) { bd = d; best = e; } }
    if (best) { ai.mode = 'loot'; ai.goalObj = best; ai.goal = { x: best.pos.x, z: best.pos.z }; return; }
  }
  if (ai.mode === 'loot' && ai.goal && !(ai.goalObj?.open)) return;
  // roam
  if (ai.idle > 0) { ai.idle -= 0.25; ai.goal = null; return; }
  if (ai.mode !== 'roam' || !ai.goal) { ai.mode = 'roam'; ai.goal = pointInSafe(); }
}

/* the real player this bot should head toward, if any: only between a quarter and half of the field being gone, only armed
   bots, only within 260 m, and never more than three bots on the same player */
function huntTarget(b) {
  if (!hasGun(b)) return null;
  let total = 0, alive = 0; const humans = [];
  for (const a of G.actors) { if (a.npc) continue; total++; if (a.alive) { alive++; if (!a.bot) humans.push(a); } }
  const f = alive / (total || 1); if (f > 0.76 || f < 0.5 || !humans.length) return null;
  let best = null, bd = 260;
  for (const h of humans) { const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z); if (d >= bd) continue;
    if (b.ai.hunt !== h) { let n = 0; for (const x of G.actors) if (x !== b && x.bot && x.alive && x.ai?.hunt === h) n++; if (n >= 3) continue; }
    bd = d; best = h; }
  return best;
}
function dropTarget(b) {
  // land near a random unopened ground chest close to where we jumped
  const near = loot.chests.filter(c => c.botOk && Math.hypot(c.pos.x - b.pos.x, c.pos.z - b.pos.z) < 220);
  const c = near.length ? pick(near) : pick(loot.chests);
  return c ? { x: c.pos.x + rand(-4, 4), z: c.pos.z + rand(-4, 4) } : { x: rand(-300, 300), z: rand(-300, 300) };
}
