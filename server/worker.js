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
    if (url.pathname === '/api/play') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket expected', { status: 426 });
      const lobby = env.LOBBY.get(env.LOBBY.idFromName('global'));
      const { match } = await (await lobby.fetch('https://lobby/join', { method: 'POST' })).json();
      const u = new URL(req.url); u.searchParams.set('mid', match); return env.MATCH.get(env.MATCH.idFromName(match)).fetch(new Request(u, req));
    }
    if (url.pathname === '/api/status') { const lobby = env.LOBBY.get(env.LOBBY.idFromName('global')); return lobby.fetch('https://lobby/status'); }
    return env.ASSETS.fetch(req);
  },
};

export class Lobby extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.cur = null; this.counts = new Map(); } // cur: the match filling up { id, until, n }; counts: matchId -> { n, t }
  async fetch(req) {
    const url = new URL(req.url), now = Date.now();
    if (url.pathname === '/count') { const { match, n } = await req.json(); if (n > 0) this.counts.set(match, { n, t: now }); else this.counts.delete(match); return new Response('ok'); }
    let online = 0; for (const [id, c] of this.counts) { if (now - c.t > 45000) this.counts.delete(id); else online += c.n; } // matches report every ~15 s
    if (url.pathname === '/status') return Response.json({ online, filling: this.cur && now < this.cur.until ? { players: this.cur.n, startsIn: Math.ceil((this.cur.until - now) / 1000) } : null });
    if (!this.cur || now >= this.cur.until - 1500 || this.cur.n >= MAX_HUMANS) this.cur = { id: crypto.randomUUID(), until: now + FILL * 1000, n: 0 };
    this.cur.n++;
    return Response.json({ match: this.cur.id, startsAt: this.cur.until });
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
  }
  async fetch(req) {
    const url = new URL(req.url);
    const [client, server] = Object.values(new WebSocketPair()); server.accept();
    const pid = crypto.randomUUID().slice(0, 8); this.mid ||= url.searchParams.get('mid') || 'm';
    const name = (url.searchParams.get('name') || 'Player').slice(0, 18);
    let look = {}; try { look = JSON.parse(url.searchParams.get('look') || '{}'); } catch (e) { }
    if (this.sim && this.sim.phase !== 'lobby') { server.send(JSON.stringify(['full'])); server.close(1000, 'started'); return new Response(null, { status: 101, webSocket: client }); }
    this.socks.set(pid, { ws: server, name, look });
    server.addEventListener('message', e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (this.sim && this.sim.phase !== 'lobby') this.sim.input(pid, m); });
    const bye = () => { this.socks.delete(pid); this.report(); if (this.sim && this.sim.phase !== 'lobby') this.sim.leave(pid); if (!this.socks.size) this.stop(); };
    server.addEventListener('close', bye); server.addEventListener('error', bye);
    if (!this.startAt) { this.startAt = Date.now() + FILL * 1000; await world(this.env); this.sim = new MatchSim((p, msg) => this.to(p, msg)); this.go(); }
    server.send(JSON.stringify(['hello', pid, this.startAt - Date.now()])); this.report();
    this.lobbyInfo();
    return new Response(null, { status: 101, webSocket: client });
  }
  // tell the lobby how many people are in this match (for the "online" count on the home screen)
  report() { if (!this.mid) return; this.lastReport = Date.now(); const lobby = this.env.LOBBY.get(this.env.LOBBY.idFromName('global'));
    this.ctx.waitUntil(lobby.fetch('https://lobby/count', { method: 'POST', body: JSON.stringify({ match: this.mid, n: this.socks.size }) }).catch(() => { })); }
  to(pid, msg) { const s = this.socks.get(pid); if (s) try { s.ws.send(JSON.stringify(msg)); } catch (e) { } }
  all(msg) { const t = JSON.stringify(msg); for (const s of this.socks.values()) try { s.ws.send(t); } catch (e) { } }
  lobbyInfo() { this.all(['lobby', [...this.socks.values()].map(s => s.name), Math.max(0, this.startAt - Date.now())]); }
  go() {
    let acc = 0, last = Date.now(), k = 0, lastInfo = 0;
    this.loop = setInterval(() => {
      const now = Date.now(); if (now - (this.lastReport || 0) > 15000) this.report();
      if (this.sim.phase === 'lobby') {
        if (now - lastInfo > 1000) { lastInfo = now; this.lobbyInfo(); }
        if (now >= this.startAt) { const start = this.sim.start([...this.socks].map(([pid, s]) => ({ pid, name: s.name, look: s.look }))); this.all(['start', start]); last = now; }
        return;
      }
      acc += Math.min(0.25, (now - last) / 1000); last = now;
      while (acc >= TICK) { this.sim.step(TICK); acc -= TICK; if (++k % SNAP_EVERY === 0) this.all(this.sim.snapshot()); }
      if (this.sim.phase === 'over' && !this.endAt) this.endAt = now + 15000;
      if (this.endAt && now > this.endAt) { for (const s of this.socks.values()) try { s.ws.close(1000, 'match over'); } catch (e) { } this.stop(); }
    }, 1000 * TICK);
  }
  stop() { clearInterval(this.loop); this.loop = null; this.sim?.done(); this.report(); }
}
