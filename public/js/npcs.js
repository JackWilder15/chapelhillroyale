// Bosses and friendly NPCs.
//  - The Duke Devil (boss): a huge rival who guards the quad. Red glow. Drops the Duke AR when eliminated.
//  - Marta (friendly): stands inside and outside Sutton's; press E to get a heal now and then. Green glow, can't be hurt.
import { THREE, G, rand, pick, sfx } from './core.js';
import { Actor, physics, fireWeapon, tickWeapon, dropItem, WEAPONS } from './actors.js';
import { lineOfSight, W, southRoadCrosswalks } from './world.js';

const glowTex = (() => { let t = null; return () => { if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.45, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return t = new THREE.CanvasTexture(c); }; })();

// soft coloured aura + a ring on the ground
function addGlow(a, color, size) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.set(size * 1.3, size * 1.9, 1); sp.position.y = size * 0.75; a.model.add(sp);
  const ring = new THREE.Mesh(new THREE.RingGeometry(size * 0.45, size * 0.62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.position.y = 0.06; a.model.add(ring); a.glow = { sp, ring };
}
function tag(a, text, bg) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '900 42px Nunito, Arial, sans-serif';
  const w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = 64;
  x.font = '900 42px Nunito, Arial, sans-serif'; x.fillStyle = bg; x.beginPath(); x.roundRect(0, 4, w, 56, 16); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(w / 64 * 0.48, 0.48, 1); s.renderOrder = 4; return s;
}

export function quadCenter() {
  const wb = G.map.buildings.find(b => b.n === 'Louis Round Wilson Library'), w = W.wellTop;
  if (!wb || !w) return w ? { x: w.x, z: w.z + 40 } : { x: 0, z: 0 };
  const e = wb.e[0]; return { x: w.x + (e[0] - w.x) * 0.45, z: w.z + (e[1] - w.z) * 0.45 };
}

export function makeNPCs() {
  const out = [];
  // ---- boss ----
  const home = quadCenter();
  const boss = new Actor('The Duke Devil', true, 0x0b2a6f, { devil: true, horns: true, bald: true, skin: 0x3d74d9 });
  boss.npc = 'boss'; boss.home = home; boss.hp = 450; boss.shield = 300; boss.maxHp = 750; // 1.5x tougher
  boss.model.scale.setScalar(1.45); boss.hitScale = 1.45;
  boss.slots[1] = { id: 'ar', r: 2, mag: 30 }; boss.ammo.ar = 9999; boss.select(1);
  boss.ai = { t: 0, wander: null, target: null, burst: 0 };
  addGlow(boss, 0xff2a2a, 2.6); const bt = tag(boss, 'The Duke Devil', 'rgba(150,20,20,.85)'); bt.position.y = 2.7; boss.model.add(bt); boss.tag = bt;
  out.push(boss);
  // ---- Madison Perry: very tall, bald, on the Study Center lawn; shares a Bible verse and 100 shield ----
  if (W.madisonSpot) {
    const md = new Actor('Madison Perry', true, 0x13294b, { bald: true, skin: 0xffdbac });
    md.npc = 'nice'; md.talk = 'madison'; md.spot = W.madisonSpot; md.cooldown = 0; md.model.scale.setScalar(2); md.bible = true; md.model.userData.gunId = null; md.refreshGun();
    addGlow(md, 0x3dff6a, 1.9); const mt = tag(md, 'Madison Perry', 'rgba(20,110,50,.85)'); mt.position.y = 2.35; mt.scale.multiplyScalar(0.6); md.model.add(mt); md.tag = mt;
    out.push(md);
  }
  // ---- Chancellor Lee Roberts: dark suit and tie, outside South Building; he shakes your hand. That's it. ----
  const sb = (W.signs || []).find(s => s.n === 'South Building');
  if (sb) {
    const cr = new Actor('Chancellor Lee Roberts', true, 0x2b2f38, { suit: 0x2b2f38, tie: 0x4b9cd3, noCap: true, hair: 0x9a9a9a, skin: 0xffdbac });
    cr.noGun = true; cr.npc = 'nice'; cr.talk = 'chancellor'; cr.cooldown = 0; cr.spot = { x: sb.x + sb.nx * 3, z: sb.z + sb.nz * 3, yaw: Math.atan2(-sb.nx, -sb.nz) };
    addGlow(cr, 0x3dff6a, 1.9); const ct = tag(cr, 'Chancellor Lee Roberts', 'rgba(20,110,50,.85)'); ct.position.y = 2.45; cr.model.add(ct); cr.tag = ct;
    out.push(cr);
  }
  // ---- crossing guards on South Road: Whizthakid (by the Bell Tower & Wilson) and Rita (by Student Stores & the Rec) ----
  const cen = nm => { const b = G.map.buildings.find(q => q.n === nm); if (!b) return null; let x = 0, z = 0; b.p.forEach(q => { x += q[0]; z += q[1]; }); return [x / b.p.length, z / b.p.length]; };
  const bell = G.map.pois.find(q => q.k === 'bell');
  const guardSpot = (a, c) => { if (!a || !c) return null;
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; let best = null, bd = 1e9;
    for (const r of G.map.roads) if (r.n === 'South Road') for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((mx - ax) * ex + (mz - az) * ez) / L2));
      const px = ax + ex * t, pz = az + ez * t, d = Math.hypot(px - mx, pz - mz); if (d < bd) { bd = d; best = { px, pz, w: r.w }; } }
    if (!best) return null;
    const dx = mx - best.px, dz = mz - best.pz, dl = Math.hypot(dx, dz) || 1, o = best.w / 2 - 0.6; // at the curb, in the road
    const x = best.px + dx / dl * o, z = best.pz + dz / dl * o; return { x, z, yaw: Math.atan2(dx / dl, dz / dl) }; // facing the traffic
  };
  // they stand in their crosswalks (from the aerial photos), at the curb on the near side, facing across the road
  const cw = k => { const c = southRoadCrosswalks(G.map).find(q => q.who === k); return c && { x: c.x + c.nx * (c.w / 2 - 1.4), z: c.z + c.nz * (c.w / 2 - 1.4), yaw: Math.atan2(c.nx, c.nz) }; };
  const GUARDS = [
    ['Whizthakid', 'whiz', cw('whiz') || guardSpot(bell && [bell.x, bell.z], cen('Louis Round Wilson Library')), { locs: true, hair: 0x1a1410 }],
    ['Miss Rita', 'rita', cw('rita') || guardSpot(cen('UNC Student Stores'), cen('Student Recreation Center')), { female: true, femHair: 'pony', hair: 0x111111 }],
  ];
  for (const [name, talk, spot, extra] of GUARDS) if (spot) {
    const gd = new Actor(name, true, 0x26282d, { suit: 0x1f2125, vest: true, noCap: true, skin: 0x8d5524, ...extra });
    gd.npc = 'nice'; gd.talk = talk; gd.spot = spot; gd.cooldown = 0; gd.mic = true; gd.model.userData.gunId = null; gd.refreshGun();
    addGlow(gd, 0x3dff6a, 1.9); const tt = tag(gd, name, 'rgba(20,110,50,.85)'); tt.position.y = 2.45; gd.model.add(tt); gd.tag = tt;
    out.push(gd);
  }
  // ---- friendly NPCs ----
  for (const sp of (W.martaSpots || []).slice(0, 1)) { // one Marta, inside Sutton's
    const m = new Actor('Marta', true, 0x2e7d32, { skin: 0xc68642, hair: 0x1f140e, longHair: true, noCap: true });
    m.npc = 'nice'; m.spot = sp; m.cooldown = 0;
    addGlow(m, 0x3dff6a, 1.9); const mt = tag(m, 'Marta', 'rgba(20,110,50,.85)'); mt.position.y = 2.45; m.model.add(mt); m.tag = mt;
    out.push(m);
  }
  return out;
}

// place NPCs on the map at match start (they skip the bus)
export function placeNPCs() {
  for (const a of G.actors) if (a.npc) {
    a.state = 'ground'; a.model.visible = true; a.model.userData.glider.visible = false; a.vel.set(0, 0, 0);
    if (a.npc === 'boss') { a.pos.set(a.home.x, 0, a.home.z); }
    else { a.pos.set(a.spot.x, 0, a.spot.z); a.yaw = a.spot.yaw; }
    if (a.talk === 'madison') a.hitScale = 2;
  }
}

export function updateNPC(a, dt) {
  if (a.state === 'bus') return;
  if (a.npc === 'nice') {
    a.cooldown = Math.max(0, a.cooldown - dt);
    const p = G.player, d = Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z);
    if (p.alive && d < 7) a.yaw = Math.atan2(-(p.pos.x - a.pos.x), -(p.pos.z - a.pos.z)); // turn to face you
    physics(a, 0, 0, false, dt);
    if (a.glow) a.glow.sp.material.opacity = 0.45 + Math.sin(G.time * 3) * 0.12;
    return;
  }
  // boss: hunt anyone who comes onto the quad, otherwise patrol it; never strays far from home
  tickWeapon(a, dt); a.botSpread = 0.03;
  const ai = a.ai; ai.t -= dt;
  if (ai.t <= 0) {
    ai.t = 0.3; ai.target = null; let bd = 42;
    const eye = a.pos.clone(); eye.y += 2.4;
    for (const o of G.actors) {
      if (o === a || o.npc || !o.alive || o.state !== 'ground' && o.state !== 'glide') continue;
      if (o === G.player && G.settings.difficulty === 'peaceful') continue;
      const d = Math.hypot(o.pos.x - a.pos.x, o.pos.z - a.pos.z);
      if (d < bd && Math.hypot(o.pos.x - a.home.x, o.pos.z - a.home.z) < 60 && lineOfSight(eye, new THREE.Vector3(o.pos.x, o.pos.y + 1.4, o.pos.z))) { bd = d; ai.target = o; }
    }
    if (!ai.target && (!ai.wander || Math.hypot(ai.wander.x - a.pos.x, ai.wander.z - a.pos.z) < 2)) ai.wander = { x: a.home.x + rand(-18, 18), z: a.home.z + rand(-18, 18) };
  }
  let wx = 0, wz = 0;
  const t = ai.target;
  if (t && t.alive) {
    const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
    a.yaw = Math.atan2(-dx, -dz);
    const side = Math.sin(G.time * 0.9) > 0 ? 1 : -1, sp = d > 14 ? 5.5 : 2.5;   // stalk in, strafe while shooting
    wx = dx / d * (d > 10 ? sp : 0) + (-dz / d) * side * 2.5; wz = dz / d * (d > 10 ? sp : 0) + (dx / d) * side * 2.5;
    ai.burst -= dt;
    if (ai.burst > -0.6) {
      const o = a.pos.clone(); o.y += 2.2;
      const dir = new THREE.Vector3(t.pos.x, t.pos.y + 1.15, t.pos.z).sub(o).normalize();
      fireWeapon(a, o.clone().addScaledVector(dir, 0.9), dir, o.clone().addScaledVector(dir, 1.2));
    } else if (ai.burst < -1.4) ai.burst = 1.4;
  } else if (ai.wander) {
    const dx = ai.wander.x - a.pos.x, dz = ai.wander.z - a.pos.z, d = Math.hypot(dx, dz) || 1;
    wx = dx / d * 3.5; wz = dz / d * 3.5; a.yaw = Math.atan2(-dx, -dz);
  }
  const hd = Math.hypot(a.pos.x - a.home.x, a.pos.z - a.home.z);
  if (hd > 30) { wx = (a.home.x - a.pos.x) / hd * 6; wz = (a.home.z - a.pos.z) / hd * 6; }
  physics(a, wx, wz, false, dt);
  if (a.glow) a.glow.sp.material.opacity = 0.5 + Math.sin(G.time * 4) * 0.15;
}

// Marta hands out a heal every 40 s
// ten of the best-known Bible verses (King James Version), handed out at random (never the same one twice in a row, even after a reload)
const VERSES = [
  ['John 3:16', 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.'],
  ['Philippians 4:13', 'I can do all things through Christ which strengtheneth me.'],
  ['Jeremiah 29:11', 'For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end.'],
  ['Psalm 23:1', 'The LORD is my shepherd; I shall not want.'],
  ['Proverbs 3:5', 'Trust in the LORD with all thine heart; and lean not unto thine own understanding.'],
  ['Romans 8:28', 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.'],
  ['Joshua 1:9', 'Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.'],
  ['Isaiah 40:31', 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles.'],
  ['Matthew 11:28', 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.'],
  ['Psalm 46:1', 'God is our refuge and strength, a very present help in trouble.'],
];
function nextVerse() {
  let last = -1; try { last = +(localStorage.getItem('chr_verse') ?? -1); } catch (e) {}
  let i = Math.floor(Math.random() * VERSES.length); if (i === last) i = (i + 1 + Math.floor(Math.random() * (VERSES.length - 1))) % VERSES.length;
  try { localStorage.setItem('chr_verse', String(i)); } catch (e) {}
  return VERSES[i];
}
const WHIZ = ['Have a magnificent Monday!', 'Have a terrific Tuesday!', 'Have a wonderful Wednesday!', 'Have a thankful Thursday!', 'Have a fantastic Friday!', 'You not from Durham, for real', 'You prolly from Mebane'];
const RITA = ['Go ahead, sweetie!', 'How you doing, baby?'];
const said = {}; // a random line each time, never the same one twice in a row
const line = (k, L) => { let i; do i = Math.floor(Math.random() * L.length); while (L.length > 1 && i === said[k]); said[k] = i; return L[i]; };
export function talkTo(npc) {
  if (npc.talk === 'whiz' || npc.talk === 'rita') (G.metGuards ||= new Set()).add(npc.talk); // for the Crossing Guard challenge
  if (npc.talk === 'whiz') { npc.shakeT = 0.8; return `Whizthakid: "${line('whiz', WHIZ)}"`; }
  if (npc.talk === 'rita') { npc.shakeT = 0.8; return `Miss Rita: "${line('rita', RITA)}"`; }
  if (npc.talk === 'chancellor') { npc.shakeT = 1.2; G.player.shakeT = 1.2; return 'Chancellor Lee Roberts shakes your hand.'; } return npc.talk === 'madison' ? talkToMadison(npc) : talkToMarta(npc); }
function talkToMadison(m) {
  if (m.cooldown > 0) return `Madison: "Come back in ${Math.ceil(m.cooldown)}s."`;
  const p = G.player, [ref, txt] = nextVerse();
  p.shield = 100; m.cooldown = 45; sfx('heal', 0.6);
  return `Madison: "${txt}" (${ref} KJV)  +100 shield`;
}
export function talkToMarta(m) {
  if (m.cooldown > 0) return `Marta: "Vuelve en ${Math.ceil(m.cooldown)} segundos, mi amor."`;
  const id = pick(['tea', 'bandage', 'bowl', 'bigtea']);
  const n = { tea: 2, bandage: 1, bowl: 2, bigtea: 1 }[id];
  const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
  dropItem({ id, n }, m.pos.x + fx * 1.2, m.pos.y, m.pos.z + fz * 1.2);
  m.cooldown = 40; sfx('chest', 0.5);
  return pick([`Marta: "¡Aquí tienes, cuídate mucho!"`, `Marta: "¡Toma, mijo! Ten cuidado allá afuera."`, `Marta: "Para ti. ¡Que te vaya bien!"`, `Marta: "¡Come algo y sigue adelante!"`]);
}

// when the boss goes down he leaves the Duke AR (and lots of ammo) behind
export function onNPCKilled(a) {
  if (a.npc !== 'boss' || (G.net && !a.serverSide)) return; // online: the server drops the Duke AR
  dropItem({ id: 'dukear', r: 3, mag: WEAPONS.dukear.mag }, a.pos.x, a.pos.y, a.pos.z);
}
