// Parties: play with friends by sharing a 5-letter code (no links). The leader picks Rivals, Duos or Squads and starts;
// everyone in the party is then sent into the same match (as teammates in Duos/Squads).
export const PARTY = { ws: null, code: null, me: null, leader: null, mode: 'rivals', members: [] };

export function partyConnect({ code = null, name, look }, h) {
  partyLeave();
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const q = new URLSearchParams({ name, look: JSON.stringify(look) }); if (code) q.set('code', code); else q.set('new', '1');
  const ws = new WebSocket(`${proto}://${location.host}/api/party?${q}`); PARTY.ws = ws;
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (m[0] === 'you') PARTY.me = m[1];
    else if (m[0] === 'party') { Object.assign(PARTY, m[1]); h.update?.(); }
    else if (m[0] === 'go') h.go?.(m[1]);
    else if (m[0] === 'err') h.error?.(m[1]); };
  ws.onclose = () => { if (PARTY.ws === ws) { Object.assign(PARTY, { ws: null, code: null, me: null, leader: null, members: [] }); h.update?.(); } };
  ws.onerror = () => h.error?.('Could not reach the party server');
}
export function partyLeave() { const ws = PARTY.ws; PARTY.ws = null; Object.assign(PARTY, { code: null, me: null, leader: null, members: [] }); try { ws?.close(); } catch (e) { } }
export const inParty = () => !!(PARTY.ws && PARTY.code);
export const isLeader = () => inParty() && PARTY.me === PARTY.leader;
const send = m => { if (PARTY.ws?.readyState === 1) PARTY.ws.send(JSON.stringify(m)); };
export const partyMode = mode => send({ k: 'mode', mode });
export const partyPlay = () => send({ k: 'play' });
export const partyReady = on => send({ k: 'ready', on });
export const partyLook = look => send({ k: 'look', look }); /* your skin, for the others' pedestals */ /* everyone readies up; the match starts when all are */
export const myReady = () => !!PARTY.members.find(m => m.pid === PARTY.me)?.ready;
export const readyCount = () => PARTY.members.filter(m => m.ready).length;
