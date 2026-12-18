// Match rules shared by the browser (single player) and the game server (online): the storm's phases and the bus route.
// No drawing here: main.js draws the storm wall and the bus from this state.
import { THREE, G, rand } from './core.js';
import { W, inPlay, nearestPlay } from './world.js';
import { damage } from './actors.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

export const PHASES = [
  { wait: 55, shrink: 35, r: 470, dmg: 1 }, { wait: 40, shrink: 30, r: 290, dmg: 2 }, { wait: 35, shrink: 25, r: 160, dmg: 4 }, // same speed, but the
  { wait: 30, shrink: 22, r: 75, dmg: 6 }, { wait: 25, shrink: 18, r: 28, dmg: 8 }, { wait: 20, shrink: 20, r: 0, dmg: 12 },          // early circles stay much bigger
];

export function newStorm() {
  const B = W.bounds, s = { phase: -1, cur: { x: (B[0] + B[2]) / 2, z: (B[1] + B[3]) / 2, r: Math.ceil(Math.hypot(B[2] - B[0], B[3] - B[1]) / 2) + 15 }, next: null, timer: 0, shrinking: false, from: null, dmg: 1 };
  G.storm = s; nextPhase(s); return s;
}
export function nextPhase(s) {
  s.phase++;
  if (s.phase >= PHASES.length) { s.next = null; s.timer = 1e9; return; }
  const P = PHASES[s.phase], room = Math.max(0, s.cur.r - P.r) * 0.9, a = rand(0, 6.28), d = Math.sqrt(Math.random()) * room;
  let x = s.cur.x + Math.cos(a) * d, z = s.cur.z + Math.sin(a) * d;
  const b = W.bounds, m = Math.min(P.r * 0.4, 200);
  x = clamp(x, b[0] + m, b[2] - m); z = clamp(z, b[1] + m, b[3] - m);
  for (let k = 0; k < 40 && !inPlay(x, z); k++) { const a2 = rand(0, 6.28), d2 = Math.sqrt(Math.random()) * room; x = clamp(s.cur.x + Math.cos(a2) * d2, b[0] + m, b[2] - m); z = clamp(s.cur.z + Math.sin(a2) * d2, b[1] + m, b[3] - m); }
  if (!inPlay(x, z)) [x, z] = nearestPlay(x, z); // the circle always closes on somewhere you can stand
  s.next = { x, z, r: P.r }; s.timer = P.wait * (G.settings.difficulty === 'peaceful' ? 2 : 1); s.shrinking = false;
}
// advances the circle and burns anyone outside it once a second; returns 'closing' on the tick it starts to shrink
export function stepStorm(dt) {
  const s = G.storm; if (!s) return null; let ev = null;
  s.timer -= dt;
  if (s.next && s.timer <= 0) {
    if (!s.shrinking) { s.shrinking = true; s.from = { ...s.cur }; ev = 'closing'; s.timer = Math.max(PHASES[s.phase].shrink, ((s.from.r - s.next.r) + Math.hypot(s.next.x - s.from.x, s.next.z - s.from.z)) / (G.settings.difficulty === 'peaceful' ? 3 : 9.5)); s.dur = s.timer; /* the edge moves ~9.5 m/s: just under sprint speed (11) */ s.dmg = PHASES[s.phase].dmg; }
    else { s.cur = { ...s.next }; nextPhase(s); }
  }
  if (s.shrinking && s.next) {
    const k = 1 - clamp(s.timer / s.dur, 0, 1);
    s.cur.x = lerp(s.from.x, s.next.x, k); s.cur.z = lerp(s.from.z, s.next.z, k); s.cur.r = lerp(s.from.r, s.next.r, k);
  }
  s.tick = (s.tick || 0) + dt;
  if (s.tick >= 1) {
    s.tick = 0;
    for (const a of G.actors) if (a.alive && a.state === 'ground' && Math.hypot(a.pos.x - s.cur.x, a.pos.z - s.cur.z) > s.cur.r) {
      damage(a, s.dmg, null, false, true); if (!a.alive) a.killer = 'storm';
    }
  }
  return ev;
}

// the bus: a straight line across the middle of the play area at 230 m, 20 s end to end
export function newBus(keep) {
  const a = rand(0, Math.PI * 2), off = rand(-150, 150), B = W.bounds, mx = (B[0] + B[2]) / 2, mz = (B[1] + B[3]) / 2;
  const dx = Math.cos(a), dz = Math.sin(a), px = mx - dz * off, pz = mz + dx * off, L = 760;
  return { ...(keep || {}), a: new THREE.Vector3(px - dx * L, 230, pz - dz * L), b: new THREE.Vector3(px + dx * L, 230, pz + dz * L), t: 0, dur: 20 / 0.75, seen: false, yaw: Math.atan2(-dx, -dz) };
}
export const busPos = (bus, t, v = new THREE.Vector3()) => v.lerpVectors(bus.a, bus.b, t);
const _bp = new THREE.Vector3();
export function busOverMap(bus) { const p = busPos(bus, bus.t, _bp), b = W.bounds; return p.x > b[0] + 20 && p.x < b[2] - 20 && p.z > b[1] + 20 && p.z < b[3] - 20; }
export function leaveBus(bus, a) { a.state = 'fall'; a.jumpT = G.time; busPos(bus, bus.t, a.pos); a.pos.y -= 7.5; a.vel.set(0, -5, 0); }
// moves the bus on and drops bots at their chosen moment (and everyone at the end of the route); returns who jumped
export function stepBus(bus, dt) {
  const out = []; bus.t += dt / bus.dur;
  const over = busOverMap(bus); if (over) bus.seen = true;
  for (const a of G.actors) if (a.state === 'bus' && ((a.bot && over && bus.t > a.ai.jumpAt) || (bus.seen && !over) || bus.t >= 1)) { leaveBus(bus, a); out.push(a); }
  return out;
}
