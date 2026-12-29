// Cloudflare Worker for chapelhillroyale.com: serves the game (public/) and runs online matches.
//   GET /api/play (WebSocket)  -> the Lobby puts you in the match that's filling up, then you're connected to that Match
// Lobby: one for the whole site. Groups everyone who presses Play within FILL seconds of the first into one match.
// Match: one per match. Loads the baked world, waits out the fill window, then runs the match at 30 ticks/s with bots
//        topping it up to 100, and streams state to every player ~15 times a second.
import { DurableObject } from 'cloudflare:workers';
import { MatchSim, loadWorld, TICK } from './sim.js';

const FILL = 15, MAX_HUMANS = 40, SNAP_EVERY = 2; // seconds to gather players; humans per match; ticks per snapshot

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/party') { // a party: create one (new=1) or join one by its code
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket expected', { status: 426 });
      let code = (url.searchParams.get('code') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
      const fresh = url.searchParams.get('new') === '1'; if (fresh) code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
      if (code.length !== 5) return new Response('bad code', { status: 400 });
      const u = new URL(req.url); u.searchParams.set('code', code); if (fresh) u.searchParams.set('new', '1');
      return env.PARTY.get(env.PARTY.idFromName('party:' + code)).fetch(new Request(u, req));
    }
    if (url.pathname === '/api/play') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket expected', { status: 426 });
      const reserved = url.searchParams.get('m'); // a party's match: the lobby already counted these players
      if (reserved && /^[0-9a-f-]{36}$/.test(reserved)) { const u = new URL(req.url); u.searchParams.set('mid', reserved); return env.MATCH.get(env.MATCH.idFromName(reserved)).fetch(new Request(u, req)); }
      const lobby = env.LOBBY.get(env.LOBBY.idFromName('global'));
      const { match } = await (await lobby.fetch('https://lobby/join', { method: 'POST', body: JSON.stringify({ mode: 'solo', n: 1 }) })).json();
      const u = new URL(req.url); u.searchParams.set('mid', match); return env.MATCH.get(env.MATCH.idFromName(match)).fetch(new Request(u, req));
    }
    if (url.pathname === '/api/status') { const lobby = env.LOBBY.get(env.LOBBY.idFromName('global')); return lobby.fetch('https://lobby/status?' + url.searchParams); } /* id + name: you're on the menu */
    return env.ASSETS.fetch(req);
  },
};

export class Lobby extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.cur = {}; this.counts = new Map(); this.menu = new Map(); } // menu: people on the home screen, id -> { name, t } // cur: the match filling up { id, until, n }; counts: matchId -> { n, t }
  async fetch(req) {
    const url = new URL(req.url), now = Date.now();
    if (url.pathname === '/count') { const { match, n, names } = await req.json(); if (n > 0) this.counts.set(match, { n, t: now, names: Array.isArray(names) ? names.slice(0, 60) : [] }); else this.counts.delete(match); return new Response('ok'); }
    const clean = v => String(v || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 18);
    if (url.pathname === '/status') { const id = (url.searchParams.get('id') || '').slice(0, 24); if (id) this.menu.set(id, { name: clean(url.searchParams.get('name')), t: now }); }
    let online = 0; const names = []; for (const [id, c] of this.counts) { if (now - c.t > 45000) this.counts.delete(id); else { online += c.n; for (const nm of c.names || []) names.push(clean(nm)); } } // matches report every ~15 s
    for (const [id, m] of this.menu) { if (now - m.t > 25000) this.menu.delete(id); else { online++; names.push(m.name); } } // menus check in every 10 s
    const solo = this.cur.solo;
    if (url.pathname === '/status') return Response.json({ online, names: names.filter(Boolean).slice(0, 80), filling: solo && now < solo.until ? { players: solo.n, startsIn: Math.ceil((solo.until - now) / 1000) } : null });
    let want = { mode: 'solo', n: 1 }; try { want = { ...want, ...(await req.json()) }; } catch (e) { }
    if (!this.loaded) { this.cur = (await this.ctx.storage.get('cur')) || {}; this.loaded = true; } // (the lobby can be unloaded between players: keep the filling matches)
    const mode = ['solo', 'duo', 'squad'].includes(want.mode) ? want.mode : 'solo', n = Math.max(1, Math.min(4, want.n | 0));
    let c = this.cur[mode]; // the match of this mode that's filling up; a party only joins one it fits in, with time to connect
    if (!c || now >= c.until - 3000 || c.n + n > MAX_HUMANS) c = this.cur[mode] = { id: crypto.randomUUID(), until: now + FILL * 1000, n: 0 };
    c.n += n; await this.ctx.storage.put('cur', this.cur); // so the next player joins this one, even if the lobby was unloaded in between
    return Response.json({ match: c.id, mode, startsAt: c.until });
  }
}

let WORLD = null; // the baked world, shared by every match running in this isolate
async function world(env) {
  if (!WORLD) {
    const B = await (await env.ASSETS.fetch(new Request('https://assets.local/sim/world.json'))).json();
    loadWorld(B); WORLD = true;
  }
}

export class Match extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.env = env; this.socks = new Map(); this.sim = null; this.startAt = 0; this.loop = null; this.n = 0;
    this.away = new Map(); this.log = []; // players whose connection dropped (kept 30 s so they can come back); recent snapshot events to replay to them
  }
  async fetch(req) {
    const url = new URL(req.url);
    const [client, server] = Object.values(new WebSocketPair()); server.accept();
    const pid = crypto.randomUUID().slice(0, 8); this.mid ||= url.searchParams.get('mid') || 'm';
    const name = (url.searchParams.get('name') || 'Player').slice(0, 18);
    let look = {}; try { look = JSON.parse(url.searchParams.get('look') || '{}'); } catch (e) { }
    this.mode ||= ['solo', 'duo', 'squad'].includes(url.searchParams.get('mode')) ? url.searchParams.get('mode') : 'solo';
    const team = (url.searchParams.get('team') || '').replace(/[^A-Z]/g, '').slice(0, 5) || null;
    // coming back after a dropped connection: same player, same character, plus everything that happened meanwhile
    const rj = url.searchParams.get('rejoin');
    if (rj) { const s = this.away.get(rj);
      if (!s || s.tok !== url.searchParams.get('tok') || !this.sim || this.sim.phase === 'over') { server.send(JSON.stringify(['gone'])); server.close(1000, 'gone'); return new Response(null, { status: 101, webSocket: client }); }
      clearTimeout(s.timer); this.away.delete(rj); this.socks.set(rj, { ...s, ws: server, timer: null }); this.wire(rj, server);
      const since = +url.searchParams.get('since') || 0; server.send(JSON.stringify(['rejoined', this.log.filter(e => e[0] > since).flatMap(e => e[1])])); this.report();
      return new Response(null, { status: 101, webSocket: client }); }
    if (this.sim && this.sim.phase !== 'lobby') { server.send(JSON.stringify(['full'])); server.close(1000, 'started'); return new Response(null, { status: 101, webSocket: client }); }
    const tok = crypto.randomUUID();
    this.socks.set(pid, { ws: server, name, look, team, tok }); this.wire(pid, server);
    if (!this.startAt) { this.startAt = Date.now() + FILL * 1000; await world(this.env); this.sim = new MatchSim((p, msg) => this.to(p, msg)); this.go(); }
    server.send(JSON.stringify(['hello', pid, this.startAt - Date.now(), this.mid, tok])); this.report();
    this.lobbyInfo();
    return new Response(null, { status: 101, webSocket: client });
  }
  wire(pid, ws) {
    ws.addEventListener('message', e => { if (this.socks.get(pid)?.ws !== ws) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (this.sim && this.sim.phase !== 'lobby') this.sim.input(pid, m); });
    const bye = () => { const s = this.socks.get(pid); if (!s || s.ws !== ws) return; this.socks.delete(pid); this.report(); // (an old socket closing after a rejoin changes nothing)
      if (this.sim && (this.sim.phase === 'bus' || this.sim.phase === 'play')) { // hold their place for 30 s in case they come back
        s.timer = setTimeout(() => { this.away.delete(pid); this.sim?.leave(pid); if (!this.socks.size && !this.away.size) this.stop(); }, 30000); this.away.set(pid, s); return; }
      if (this.sim && this.sim.phase !== 'lobby') this.sim.leave(pid); if (!this.socks.size && !this.away.size) this.stop(); };
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
  }
  // tell the lobby how many people are in this match (for the "online" count on the home screen)
  report() { if (!this.mid) return; this.lastReport = Date.now(); const lobby = this.env.LOBBY.get(this.env.LOBBY.idFromName('global'));
    this.ctx.waitUntil(lobby.fetch('https://lobby/count', { method: 'POST', body: JSON.stringify({ match: this.mid, n: this.socks.size, names: [...this.socks.values()].map(s => s.name) }) }).catch(() => { })); }
  to(pid, msg) { const s = this.socks.get(pid); if (s) try { s.ws.send(JSON.stringify(msg)); } catch (e) { } }
  all(msg) { const t = JSON.stringify(msg); for (const s of this.socks.values()) try { s.ws.send(t); } catch (e) { } }
  lobbyInfo() { this.all(['lobby', [...this.socks.values()].map(s => s.name), Math.max(0, this.startAt - Date.now())]); }
  go() {
    let acc = 0, last = Date.now(), k = 0, lastInfo = 0; this.snapN = 0;
    this.loop = setInterval(() => {
      const now = Date.now(); if (now - (this.lastReport || 0) > 15000) this.report();
      if (this.sim.phase === 'lobby') {
        if (now - lastInfo > 1000) { lastInfo = now; this.lobbyInfo(); }
        if (now >= this.startAt) { const start = this.sim.start([...this.socks].map(([pid, s]) => ({ pid, name: s.name, look: s.look, team: s.team })), this.mode); this.all(['start', start]); last = now; }
        return;
      }
      acc += Math.min(0.25, (now - last) / 1000); last = now;
      let due = false; while (acc >= TICK) { this.sim.step(TICK); acc -= TICK; if (++k % SNAP_EVERY === 0) due = true; }
      if (due) this.sendSnap(++this.snapN); // one snapshot per send, even after a slow tick that had to catch up
      if (this.sim.phase === 'over' && !this.endAt) this.endAt = now + 15000;
      if (this.endAt && now > this.endAt) { for (const s of this.socks.values()) try { s.ws.close(1000, 'match over'); } catch (e) { } this.stop(); }
    }, 1000 * TICK);
  }
  // less to send: everyone within 180 m every time, people further off every third snapshot (they're specks at that range)
  sendSnap(n) {
    const snap = this.sim.snapshot(); snap.push(n); // n: lets a player who drops out say what they last saw
    if (snap[6].length) { this.log.push([n, snap[6]]); while (this.log.length && this.log[0][0] < n - 400) this.log.shift(); } // ~50 s of events to replay
    const all = JSON.stringify(snap); if (n % 3 === 0) { for (const s of this.socks.values()) try { s.ws.send(all); } catch (e) { } return; }
    const acts = snap[5], party = new Map(); /* your party is always sent, however far away: their health bars and map arrows stay live */
    for (const h of this.sim.humans?.values() || []) if (h.party) { if (!party.has(h.party)) party.set(h.party, new Set()); party.get(h.party).add(h.id); }
    for (const [pid, s] of this.socks) { const me = this.sim.humans?.get(pid);
      let msg = all; if (me && me.alive && me.state !== 'bus') { const x = me.pos.x, z = me.pos.z, mine = me.party && party.get(me.party);
        snap[5] = acts.filter(r => r[0] === me.id || (mine && mine.has(r[0])) || (r[1] - x) * (r[1] - x) + (r[3] - z) * (r[3] - z) < 180 * 180); msg = JSON.stringify(snap); }
      try { s.ws.send(msg); } catch (e) { } }
    snap[5] = acts; }
  stop() { for (const s of this.away.values()) clearTimeout(s.timer); this.away.clear(); clearInterval(this.loop); this.loop = null; this.sim?.done(); this.report(); }
}


// A party: up to 4 friends who joined with the same 5-letter code. The leader picks Rivals (one match, everyone for
// themselves), Duos or Squads (teammates), then presses Play: the lobby reserves room in a filling match of that mode and
// everyone is sent there together. Everyone has to ready up first (the leader too): the match starts once all are ready.
export class Party extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.members = new Map(); this.leader = null; this.mode = 'rivals'; this.code = ''; this.made = false; }
  async fetch(req) {
    const url = new URL(req.url), [client, server] = Object.values(new WebSocketPair()); server.accept();
    const reply = msg => { try { server.send(JSON.stringify(msg)); } catch (e) { } };
    this.code ||= url.searchParams.get('code');
    if (url.searchParams.get('new') === '1') this.made = true;
    if (!this.made || !this.members.size && url.searchParams.get('new') !== '1') { reply(['err', 'No party with that code']); server.close(1000, 'no party'); return new Response(null, { status: 101, webSocket: client }); }
    if (this.members.size >= 4) { reply(['err', 'That party is full (4 players)']); server.close(1000, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    const pid = crypto.randomUUID().slice(0, 8); let look = {}; try { look = JSON.parse(url.searchParams.get('look') || '{}'); } catch (e) { }
    this.members.set(pid, { ws: server, name: (url.searchParams.get('name') || 'Player').slice(0, 18), look, ready: false });
    if (!this.leader) this.leader = pid;
    server.addEventListener('message', async e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      const me = this.members.get(pid); if (!me) return;
      if (m.k === 'ready' || (m.k === 'play' && pid === this.leader)) { me.ready = m.k === 'play' ? true : !!m.on; this.share(); /* everyone readies up; when all are, the party goes */
        if (!this.starting && [...this.members.values()].every(q => q.ready)) { this.starting = true; try { await this.play(); } finally { for (const q of this.members.values()) q.ready = false; this.starting = false; this.share(); } }
        return; }
      if (m.k === 'look' && m.look && typeof m.look === 'object' && JSON.stringify(m.look).length < 400) { me.look = m.look; this.share(); return; } /* changed skin on the menu: the others' pedestals follow */
      if (pid !== this.leader) return; // only the leader picks the mode
      if (m.k === 'mode' && ['rivals', 'duos', 'squads'].includes(m.mode)) { this.mode = m.mode; for (const q of this.members.values()) q.ready = false; this.share(); } });
    const bye = () => { this.members.delete(pid); if (this.leader === pid) this.leader = this.members.keys().next().value || null; if (!this.members.size) this.made = false; this.share(); };
    server.addEventListener('close', bye); server.addEventListener('error', bye);
    reply(['you', pid]); this.share();
    return new Response(null, { status: 101, webSocket: client });
  }
  share() { const info = ['party', { code: this.code, leader: this.leader, mode: this.mode, members: [...this.members].map(([pid, m]) => ({ pid, name: m.name, look: m.look, ready: !!m.ready })) }];
    const t = JSON.stringify(info); for (const m of this.members.values()) try { m.ws.send(t); } catch (e) { } }
  async play() {
    const n = this.members.size; if (!n) return;
    let mode = this.mode === 'duos' ? 'duo' : this.mode === 'squads' ? 'squad' : 'solo';
    if (mode === 'duo' && n > 2) mode = 'squad'; // a party of 3-4 can't be one duo: play Squads
    const lobby = this.env.LOBBY.get(this.env.LOBBY.idFromName('global'));
    const r = await (await lobby.fetch('https://lobby/join', { method: 'POST', body: JSON.stringify({ mode, n }) })).json();
    const go = JSON.stringify(['go', { match: r.match, mode: r.mode, team: this.code }]); // in Rivals too: not a team, but the game knows who your party is (to spectate them)
    for (const m of this.members.values()) try { m.ws.send(go); } catch (e) { }
  }
}
