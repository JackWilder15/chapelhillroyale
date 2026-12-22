// Player-made structures: walls, floors and ramps on a 4 m grid
import { THREE, G, toon, CAROLINA, sfx } from './core.js';

export const GS = 4;
export const BUILD_COST = 10;
export const BUILD_HP = 150;
export const BUILDSTATE = {}; const pieces = new Map();   // key -> piece
const cells = new Map();    // "ix,iz" -> [pieces]
BUILDSTATE.pieces = pieces; BUILDSTATE.cells = cells; BUILDSTATE.keyOf = s => keyOf(s);
export const buildGroup = new THREE.Group();
// builds snap to a grid turned to line up with the campus buildings (set from the map at load)
let ANG = 0, CA = 1, SA = 0;
const ghostGroup = new THREE.Group();
export function setGridAngle(a) { ANG = a; CA = Math.cos(a); SA = Math.sin(a); buildGroup.rotation.y = a; ghostGroup.rotation.y = a; }
const toL = (x, z) => [x * CA - z * SA, x * SA + z * CA];
const toW = (x, z) => [x * CA + z * SA, -x * SA + z * CA];
const ray = new THREE.Raycaster();

let woodMat, geo = {};
function plankTex() { // horizontal pine planks: grain lines, a few knots, nail heads, dark seams; no cross brace
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const tones = ['#c99459', '#d4a066', '#bf8a50', '#cf9a5e'];
  for (let i = 0; i < 5; i++) { const y0 = i * 51.2; x.fillStyle = tones[i % 4]; x.fillRect(0, y0, 256, 51.2);
    x.strokeStyle = 'rgba(120,78,40,0.35)'; x.lineWidth = 1.5;
    for (let k = 0; k < 6; k++) { const yy = y0 + 6 + k * 7.5 + Math.sin(i * 3 + k) * 2; x.beginPath(); x.moveTo(0, yy); for (let xx = 0; xx <= 256; xx += 16) x.lineTo(xx, yy + Math.sin(xx * 0.03 + i * 2 + k) * 1.8); x.stroke(); }
    if (i % 2 === 0) { const kx = 40 + i * 47 % 170; x.fillStyle = 'rgba(110,70,35,0.6)'; x.beginPath(); x.ellipse(kx, y0 + 25, 7, 4, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(110,70,35,0.35)'; x.beginPath(); x.ellipse(kx, y0 + 25, 12, 7, 0, 0, 7); x.stroke(); }
    x.fillStyle = '#6e4826'; x.fillRect(0, y0 + 49.2, 256, 2.4);
    x.fillStyle = '#5a5a5a'; for (const nx of [10, 246]) { x.beginPath(); x.arc(nx, y0 + 25, 2.2, 0, 7); x.fill(); } }
  x.strokeStyle = '#7a5230'; x.lineWidth = 6; x.strokeRect(3, 3, 250, 250);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function init() {
  if (woodMat) return;
  woodMat = toon(0xffffff, { map: plankTex(), noCache: true });
  geo.wall = new THREE.BoxGeometry(GS, GS, 0.25);
  geo.floor = new THREE.BoxGeometry(GS, 0.25, GS);
  geo.ramp = new THREE.BoxGeometry(GS, 0.25, GS * Math.SQRT2);
}
const keyOf = s => `${s.type},${s.ix},${s.iy},${s.iz},${s.dir || 0}`;
const ck = (ix, iz) => ix * 8192 + iz;

function xform(s) {
  if (s.type === 'wall') return s.dir === 0 ? [s.ix * GS, s.iy * GS + GS / 2, s.iz * GS + GS / 2, Math.PI / 2, 0] : [s.ix * GS + GS / 2, s.iy * GS + GS / 2, s.iz * GS, 0, 0];
  if (s.type === 'floor') return [s.ix * GS + GS / 2, s.iy * GS, s.iz * GS + GS / 2, 0, 0];
  return [s.ix * GS + GS / 2, s.iy * GS + GS / 2, s.iz * GS + GS / 2, [Math.PI / 2, 0, -Math.PI / 2, Math.PI][s.dir], -Math.PI / 4];
}
function applyX(g, m, s) { const [x, y, z, ry, rx] = xform(s); g.position.set(x, y, z); g.rotation.y = ry; m.rotation.x = rx; }
function makeMesh(s, mat) {
  init();
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo[s.type], mat); g.add(m);
  applyX(g, m, s);
  return { g, m };
}

// where a piece of `type` would go for an actor
export function placement(a0, type) {
  const [lx, lz] = toL(a0.pos.x, a0.pos.z), yaw = a0.yaw - ANG;
  const a = { pos: { x: lx, y: a0.pos.y, z: lz }, yaw, standingOn: a0.standingOn };
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), feet = a.pos.y;
  const axisX = Math.abs(fx) > Math.abs(fz);
  let iy = Math.floor((feet + 1.6) / GS);
  if (type === 'wall') {
    iy = Math.floor((feet + 0.6) / GS);
    const ix = Math.floor(a.pos.x / GS), iz = Math.floor(a.pos.z / GS);
    return axisX ? { type, ix: fx > 0 ? ix + 1 : ix, iy, iz, dir: 0 } : { type, ix, iy, iz: fz > 0 ? iz + 1 : iz, dir: 1 };
  }
  if (type === 'floor' && a0.pitch < -0.8) { /* looking down: the floor goes right under you, at the grid level just below your feet (jump + floor) */
    return { type, ix: Math.floor(a.pos.x / GS), iy: Math.max(0, Math.floor((feet + 0.3) / GS)), iz: Math.floor(a.pos.z / GS), dir: 0 };
  }
  const reach = type === 'ramp' ? 2.6 : 3;
  const ix = Math.floor((a.pos.x + fx * reach) / GS), iz = Math.floor((a.pos.z + fz * reach) / GS);
  const on = a.standingOn;
  if (on && on.type === 'ramp' && (on.ix !== ix || on.iz !== iz)) iy = on.iy + 1;
  if (on && on.type === 'floor' && (on.ix !== ix || on.iz !== iz)) iy = type === 'ramp' ? on.iy : on.iy;
  const dir = axisX ? (fx > 0 ? 0 : 2) : (fz > 0 ? 1 : 3);
  return { type, ix, iy: Math.max(0, iy), iz, dir: type === 'ramp' ? dir : 0 };
}
export const exists = s => pieces.has(keyOf(s));

export function place(s, owner) {
  if (exists(s)) return null;
  const { g, m } = makeMesh(s, woodMat || (init(), woodMat));
  const p = { ...s, hp: BUILD_HP, g, m, owner, key: keyOf(s), born: G.time };
  m.userData.piece = p; m.castShadow = m.receiveShadow = true;
  m.material = woodMat.clone(); // per-piece so damage can tint it
  g.scale.setScalar(0.2); // pop-in animation
  buildGroup.add(g); pieces.set(p.key, p);
  const cl = [[s.ix, s.iz]];
  if (s.type === 'wall') cl.push(s.dir === 0 ? [s.ix - 1, s.iz] : [s.ix, s.iz - 1]);
  p.cells = cl.map(([a, b]) => ck(a, b));
  for (const c of p.cells) { let l = cells.get(c); if (!l) cells.set(c, l = []); l.push(p); }
  { const at = g.getWorldPosition(new THREE.Vector3()); sfx('build', 0.35, at); sfx('thunk', 0.6, at); }
  return p;
}
export function damagePiece(p, dmg) {
  if (!pieces.has(p.key)) return;
  if (G.net && !BUILDSTATE.netApply) { G.net.bdmg(p.key, dmg); return; } // online: the server owns every build's health
  p.hp -= dmg;
  const k = Math.max(0.35, p.hp / BUILD_HP); p.m.material.color.setRGB(1, k * 0.9 + 0.1, k * 0.8 + 0.2);
  if (p.hp <= 0) removePiece(p);
}
// every build piece within r of a point (blast damage): distance is measured to the nearest point of the piece, not its centre
const _bb = new THREE.Box3();
export function blastBuilds(pos, r, dmg) {
  for (const p of [...pieces.values()]) { _bb.setFromObject(p.m); const d = _bb.distanceToPoint(pos); if (d <= r) damagePiece(p, dmg * (1 - 0.5 * d / r)); }
}
export function removePiece(p) {
  pieces.delete(p.key); buildGroup.remove(p.g); p.m.material.dispose();
  for (const c of p.cells) { const l = cells.get(c); if (l) { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); } }
  const wp = p.g.getWorldPosition(new THREE.Vector3()); sfx('break', 0.4, wp);
  G.fx.push({ kind: 'debris', pos: wp, t: 0 });
}
export function clearBuilds() { for (const p of [...pieces.values()]) { pieces.delete(p.key); buildGroup.remove(p.g); } cells.clear(); }
/* pop-in: the piece springs up from small, overshoots a touch and settles, in about a quarter second */
const popIn = k => k >= 1 ? 1 : 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
export function updateBuilds(dt) { for (const p of pieces.values()) if (!p.popped) { const k = Math.min(1, (G.time - p.born) / 0.24); p.g.scale.setScalar(Math.max(0.05, popIn(k))); if (k >= 1) p.popped = true; } }

function rampHeight(p, x, z) {
  const fx = (x - p.ix * GS) / GS, fz = (z - p.iz * GS) / GS;
  const f = [fx, fz, 1 - fx, 1 - fz][p.dir];
  return p.iy * GS + Math.max(0, Math.min(1, f)) * GS;
}
// highest walkable build surface under (x,z) not above feet+step
export function buildSurface(x0, z0, feet, step) {
  const [x, z] = toL(x0, z0);
  const l = cells.get(ck(Math.floor(x / GS), Math.floor(z / GS)));
  let h = -1, on = null; if (!l) return { h, on };
  for (const p of l) {
    let s;
    if (p.type === 'floor') s = p.iy * GS + 0.12;
    else if (p.type === 'ramp') s = rampHeight(p, x, z) + 0.15;
    else continue;
    if (s <= feet + step && s > h) { h = s; on = p; }
  }
  return { h, on };
}
// ceiling above the head (floors), used to stop jumps through floors
export function buildCeiling(x0, z0, head) {
  const [x, z] = toL(x0, z0);
  const l = cells.get(ck(Math.floor(x / GS), Math.floor(z / GS))); let c = 1e9;
  if (l) for (const p of l) if (p.type === 'floor') { const y = p.iy * GS - 0.15; if (y >= head - 0.4 && y < c) c = y; }
  return c;
}
// prev = where the mover stood before this frame's step: walls always push back to that side, so nothing can slip
// through a wall by covering more than its thickness in one frame (backing up, sprinting, a slow frame)
export function collideBuilds(wpos, r, feet, head, prev) {
  const [lx0, lz0] = toL(wpos.x, wpos.z), pos = { x: lx0, z: lz0 };
  const pv = prev ? (([x, z]) => ({ x, z }))(toL(prev.x, prev.z)) : null;
  const res = collideLocal(pos, r, feet, head, pv);
  if (res) { const [x, z] = toW(pos.x, pos.z); wpos.x = x; wpos.z = z; }
  return res;
}
function collideLocal(pos, r, feet, head, pv) {
  const ix = Math.floor(pos.x / GS), iz = Math.floor(pos.z / GS); let hit = false;
  /* standing on a ramp: a wall whose top is within a step of your feet is the lip where the ramp meets it, so you walk over it */
  let onRamp = false; for (const p of cells.get(ck(ix, iz)) || []) if (p.type === 'ramp' && Math.abs(rampHeight(p, pos.x, pos.z) + 0.15 - feet) < 0.35) onRamp = true;
  const clear = onRamp ? 0.75 : 0.3;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const l = cells.get(ck(ix + a, iz + b)); if (!l) continue;
    for (const p of l) {
      if (p.type !== 'wall') continue;
      const y0 = p.iy * GS, y1 = y0 + GS; if (feet >= y1 - clear || head <= y0) continue;
      let ax, az, bx, bz;
      if (p.dir === 0) { ax = bx = p.ix * GS; az = p.iz * GS; bz = az + GS; } else { az = bz = p.iz * GS; ax = p.ix * GS; bx = ax + GS; }
      const ex = bx - ax, ez = bz - az, L = ex * ex + ez * ez;
      let t = ((pos.x - ax) * ex + (pos.z - az) * ez) / L; t = Math.max(0, Math.min(1, t));
      const m = r + 0.13;
      if (pv) { // along the wall's length: hold the mover on the side it came from
        const raw = ((pos.x - ax) * ex + (pos.z - az) * ez) / L, nx = p.dir === 0 ? 1 : 0, nz = 1 - nx;
        const dNow = (pos.x - ax) * nx + (pos.z - az) * nz, dPrev = (pv.x - ax) * nx + (pv.z - az) * nz, side = Math.abs(dPrev) > 1e-4 ? Math.sign(dPrev) : (Math.sign(dNow) || 1);
        if (raw > 0 && raw < 1 && dNow * side < m) { if (nx) pos.x = ax + side * m; else pos.z = az + side * m; hit = true; continue; }
      }
      const cx = ax + ex * t, cz = az + ez * t; let dx = pos.x - cx, dz = pos.z - cz; const d = Math.hypot(dx, dz);
      if (d < m) { if (d < 1e-4) { dx = p.dir === 0 ? 1 : 0; dz = 1 - dx; } else { dx /= d; dz /= d; } pos.x = cx + dx * m; pos.z = cz + dz * m; hit = true; }
    }
  }
  /* ramps: the slope blocks the body wherever it cuts across it (above step height, below the head), so you slide along
     a ramp's side or high end instead of walking through it; the space under a high ramp stays open */
  if (rampCuts(pos.x, pos.z, r, feet, head)) {
    if (pv && !rampCuts(pv.x, pos.z, r, feet, head)) pos.x = pv.x;
    else if (pv && !rampCuts(pos.x, pv.z, r, feet, head)) pos.z = pv.z;
    else if (pv) { pos.x = pv.x; pos.z = pv.z; }
    hit = true;
  }
  return hit;
}
export function rampCuts(x, z, r, feet, head) {
  const ix = Math.floor(x / GS), iz = Math.floor(z / GS);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const l = cells.get(ck(ix + a, iz + b)); if (!l) continue;
    for (const p of l) {
      if (p.type !== 'ramp') continue;
      const cx0 = p.ix * GS, cz0 = p.iz * GS;
      { const nx = Math.min(cx0 + GS, Math.max(cx0, x)), nz = Math.min(cz0 + GS, Math.max(cz0, z)); if (feet > rampHeight(p, nx, nz) - 1.0) continue; } // the slope where you meet it is at (or below) your feet: you walk up onto it, it doesn't block you
      for (const [sx, sz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * 0.7, r * 0.7], [-r * 0.7, r * 0.7], [r * 0.7, -r * 0.7], [-r * 0.7, -r * 0.7]]) {
        const qx = x + sx, qz = z + sz; if (qx <= cx0 || qx >= cx0 + GS || qz <= cz0 || qz >= cz0 + GS) continue;
        const h = rampHeight(p, qx, qz) + 0.15; if (h > feet + 0.75 && h - 0.35 < head) return true;
      }
    }
  }
  return false;
}
export function rayBuilds(o, d, maxT) {
  if (!buildGroup.children.length) return null;
  ray.set(o, d); ray.far = maxT;
  const h = ray.intersectObjects(buildGroup.children, true)[0];
  return h ? { t: h.distance, piece: h.object.userData.piece, point: h.point } : null;
}

// translucent preview
let ghost = null, ghostSpec = null;
export function showGhost(spec, ok) {
  if (!spec) { if (ghost) ghost.visible = false; return; }
  init();
  if (!ghost || !ghostSpec || ghostSpec.type !== spec.type) {
    if (ghost) ghostGroup.remove(ghost);
    ghost = makeMesh(spec, new THREE.MeshBasicMaterial({ color: CAROLINA, transparent: true, opacity: 0.45, depthWrite: false })).g;
    ghostGroup.add(ghost); if (!ghostGroup.parent) G.scene.add(ghostGroup);
  }
  applyX(ghost, ghost.children[0], spec);
  ghost.children[0].material.color.set(ok ? CAROLINA : 0xe04848);
  ghost.visible = true; ghostSpec = spec;
}
