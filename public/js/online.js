// Online play: talks to the game server (server/worker.js). The server runs the match; this browser runs only its own
// player's movement, and draws everyone else from the server's snapshots, a tenth of a second behind so motion is smooth.
import { THREE, G } from './core.js';
import { W } from './world.js';

export const STATES = ['bus', 'fall', 'glide', 'ground', 'dead'];
export const NET = { ws: null, pid: null, me: 0, open: false, serverT: 0, recvT: 0, lastSend: 0 };
// smooth play over a bumpy connection: a steady estimate of the server's clock, and a delay that grows only as much as
// the arrival jitter needs (snapshots come ~15 a second)
let INTERP = 0.1, off = null, jit = 0.01, lastArr = 0, lastSrv = 0;
function clockSample(srvT) { const now = performance.now() / 1000, o = srvT - now;
  if (off === null || Math.abs(o - off) > 1) off = o; // first sample, or a big jump (tab was asleep): snap to it
  else off = o > off ? off + (o - off) * 0.5 : off + (o - off) * 0.05; // fast to catch up, slow to drift back
  if (lastArr) { const gap = Math.abs((now - lastArr) - (srvT - lastSrv)); jit += (gap - jit) * 0.1; }
  lastArr = now; lastSrv = srvT; INTERP = Math.max(0.08, Math.min(0.25, 0.075 + jit * 2.5)); }
export const serverNow = () => performance.now() / 1000 + (off ?? 0);

// is there a game server here? (the live site has one; a plain file host or the test page doesn't)
export async function onlineAvailable() {
  try { const c = new AbortController(), t = setTimeout(() => c.abort(), 2500); const r = await fetch('/api/status', { cache: 'no-store', signal: c.signal }); clearTimeout(t);
    return r.ok && (r.headers.get('content-type') || '').includes('json'); } catch (e) { return false; }
}

export function connect(name, look, h, opt = {}) { // opt: { m: a party's match, mode, team }
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/api/play?name=${encodeURIComponent(name)}&look=${encodeURIComponent(JSON.stringify(look))}` + (opt.m ? `&m=${opt.m}&mode=${opt.mode || 'solo'}` + (opt.team ? `&team=${opt.team}` : '') : ''));
  let lastInv = '', invT = 0;
  NET.ws = ws; NET.open = false;
  const send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  ws.onopen = () => { NET.open = true; };
  ws.onclose = () => { NET.open = false; if (G.net === net) G.net = null; h.closed?.(); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    const k = m[0];
    if (k === 'hello') { NET.pid = m[1]; h.waiting?.([name], m[2]); }
    else if (k === 'lobby') h.waiting?.(m[1], m[2]);
    else if (k === 'start') { NET.me = m[1].actors.find(a => a[3] === NET.pid)?.[0] || 0; G.net = net; h.start(m[1]); }
    else if (k === 'snap') { NET.serverT = m[1]; NET.recvT = performance.now() / 1000; clockSample(m[1]); h.snap(m); }
    else if (k === 'full') h.full?.();
    else if (k === 'fix') h.fix?.(m[1]);
    else if (k === 'say') h.say?.(m[1]);
  };
  // what the shared game code calls while online (see actors.js)
  const net = {
    hit: (t, amt, head) => send({ k: 'hit', t: t.id, d: amt, h: head ? 1 : 0 }),
    chest: c => send({ k: 'chest', id: c.id }),
    take: id => send({ k: 'take', id }),
    drop: (it, p) => send({ k: 'drop', it, p }),
    use: id => send({ k: 'use', id }),
    nade: (dir, power) => send({ k: 'nade', d: [dir.x, dir.y, dir.z], pw: power }),
    state: p => { const m = { k: 's', p: [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z)], yw: r2(p.yaw), pt: r2(p.pitch), st: Math.max(0, STATES.indexOf(p.state)), it: p.item?.id || null };
      // the inventory only goes up when it changes (and once a second anyway), so each update stays small
      const inv = JSON.stringify([p.slots, p.ammo, p.wood]), now = performance.now(); if (inv !== lastInv || now - invT > 1000) { lastInv = inv; invT = now; m.inv = p.slots; m.am = p.ammo; m.wd = p.wood; }
      send(m); },
    reviving: id => send({ k: 'reviving', id }),
    revive: id => send({ k: 'revive', id }),
    world: (kind, ob, amt) => { const i = worldIndex(kind, ob); if (i >= 0) send({ k: 'wdmg', w: kind, i, d: Math.round(amt) }); },
    bdmg: (key, d) => send({ k: 'bdmg', key, d: Math.round(d) }),
    build: s => send({ k: 'build', s: { type: s.type, ix: s.ix, iy: s.iy, iz: s.iz, dir: s.dir || 0 } }),
    talk: npc => send({ k: 'talk', id: npc.id }),
    leave: () => { try { ws.close(); } catch (e) { } },
  };
  return net;
}
const r2 = v => Math.round(v * 100) / 100;

// remote actors: keep a short history of server positions and draw each one INTERP seconds in the past
export function pushSample(a, t, x, y, z, yaw, st) {
  const h = a.net ||= []; h.push([t, x, y, z, yaw, st]); if (h.length > 12) h.shift();
}
const _v = new THREE.Vector3();
export function interpolate(a, dt) {
  const h = a.net; if (!h || !h.length) return;
  const now = serverNow() - INTERP;
  let i = h.length - 1; while (i > 0 && h[i - 1][0] > now) i--;
  const b = h[i], p = h[i - 1] || b, span = b[0] - p[0], k = span > 0 ? Math.max(0, Math.min(1, (now - p[0]) / span)) : 1;
  _v.set(p[1] + (b[1] - p[1]) * k, p[2] + (b[2] - p[2]) * k, p[3] + (b[3] - p[3]) * k);
  if (dt > 0) a.vel.subVectors(_v, a.pos).divideScalar(dt); // for the walk / fall animation
  a.pos.copy(_v);
  let dy = b[4] - p[4]; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2; a.yaw = p[4] + dy * k;
  a.state = STATES[b[5]] || 'ground'; a.onGround = a.state === 'ground';
}

// walls, windows and trees are named by their place in lists every machine builds identically (see buildWorld)
const IDX = {};
const LIST = { w: () => W.wallPieces, g: () => W.glassList, t: () => W.treeList };
export function worldIndex(kind, ob) { if (!IDX[kind]) IDX[kind] = new Map((LIST[kind]() || []).map((o, i) => [o, i])); return IDX[kind].get(ob) ?? -1; }
export const worldAt = (kind, i) => (LIST[kind]() || [])[i];
