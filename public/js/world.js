// Map: ground, buildings, landmarks, trees, collision and ray tests
import { nameText, THREE, G, toon, textTexture, CAROLINA, NAVY, rand, pick, sfx, glassSfx } from './core.js';
import { GeoBuf, ChunkBuf, buildHollow, indoorPlan } from './interiors.js';
import { buildSuttons } from './suttons.js';
import { makeCustomBreakable } from './breakable.js';
import { buildPostOffice } from './postoffice.js';
import { buildSouthBuilding } from './southbuilding.js';
import { canesMural, cornerFront } from './shops.js';
import { buildSundial } from './sundial.js';
import { buildTennis, buildDeck } from './cobb.js';
import { buildKenan } from './kenan.js';
import { buildLabs } from './labs.js';
import { buildLoudermilk } from './loudermilk.js';
import { barkMaterial, barkGeometry, leafClumpGeometry, leafMaterials, buildBladeGrass, buildBushes, foliageWind, tileInstances, farLeafGeometry, farBarkGeometry, buildGrassFlowers } from './foliage.js';
import { buildRoadFurniture } from './roads.js';
import { buildCarMeshes } from './cars.js';
import { buildUnion, buildUnionSouth, buildPaulGreen } from './union_pg.js';
import { buildSRC } from './src.js';
import { buildCemetery } from './cemetery.js';
import { buildCarmichael } from './carmichael.js';
import { buildROTC } from './rotc.js';
import { buildChase, buildRamsHead, buildRamsCourtyard } from './ramshead.js';
import { buildSASB, buildKouryPergola, buildManningRidge, hipRoofPoly } from './southcampus.js';
import { buildBoshamer, buildKarenShelton, buildPracticeFields, buildVolleyball } from './fields2.js';
import { buildDorrance, buildHooker } from './fields.js';
import { buildOldEast } from './oldeast.js';
import { buildHintonCourts } from './courts.js';
import { buildCarroll } from './carroll.js';
import { buildMemorial } from './memorial.js';
import { buildPhillips } from './phillips.js';
import { buildPeabody } from './peabody.js';
import { buildNewEast } from './neweast.js';
import { buildDavie, buildHenryOwl } from './davie_owl.js';
import { buildQuadDorm, buildSwain } from './quaddorms.js';
import { buildMorehead } from './morehead.js';
import { assignShops, buildShopRow } from './shops.js';
import { buildStudyCenter } from './studycenter.js';
import { buildParkPlace } from './parkplace.js';
import { buildCrispGround, macroCanvas } from './ground.js';
import { buildWilson, wilsonFacade } from './wilson.js';
import { buildStores, storesFacade, buildLenoir } from './stores.js';
import { prepFrats, buildSigmaNu, buildFratHouse, FRAT_STYLES } from './frats.js';
import { prepGenome, buildGenome } from './genome.js';
import { buildBusShelter } from './busstop.js';
import { PAINTINGS, POSTERS, paintingTexture, posterTexture, disposeArt } from './art.js';

const CELL = 10;
export const W = { polys: [], circles: [], footprints: [], spots: [], grid: new Map(), bounds: null, mapCanvas: null, size: 2400, stamp: 0 }; // ground / map square, centred on the origin: covers the play area out to Park Place (x 700)

function key(ix, iz) { return ix * 4096 + iz; }
function addToGrid(ob, x0, z0, x1, z1) {
  for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++)
    for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
      const k = key(ix, iz); let c = W.grid.get(k); if (!c) W.grid.set(k, c = []); c.push(ob);
    }
}
export function addPoly(poly, h, extra = {}) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const ob = { kind: 'poly', p: poly, h, y0: 0, x0, z0, x1, z1, s: 0, ...extra };
  W.polys.push(ob); addToGrid(ob, x0, z0, x1, z1); return ob;
}
export function addCircle(x, z, r, h) {
  const ob = { kind: 'circle', x, z, r, h, s: 0 };
  W.circles.push(ob); addToGrid(ob, x - r, z - r, x + r, z + r); return ob;
}
// building outlines, used only for "is this point inside a building?"
export function addFootprint(poly, h, extra = {}) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const ob = { kind: 'fp', p: poly, h, x0, z0, x1, z1, s: 0, ...extra }; W.footprints.push(ob); addToGrid(ob, x0, z0, x1, z1); return ob;
}
// thin vertical wall between heights y0..y1, half-thickness r
export function addSeg(ax, az, bx, bz, y0, y1, r) {
  const ob = { kind: 'seg', ax, az, bx, bz, y0, y1, r, s: 0 };
  addToGrid(ob, Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r); return ob;
}
// walkable floor plate at height y, with rectangular holes (stairwells)
export function addSlab(p, holes, y) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const ob = { kind: 'slab', p, holes, y, x0, z0, x1, z1, s: 0 }; addToGrid(ob, x0, z0, x1, z1); return ob;
}
export function addStair(st) {
  const ob = { kind: 'stair', ...st, s: 0 };
  const xs = [st.ox, st.ox + st.ux * st.len, st.ox + st.vx * st.wid, st.ox + st.ux * st.len + st.vx * st.wid];
  const zs = [st.oz, st.oz + st.uz * st.len, st.oz + st.vz * st.wid, st.oz + st.uz * st.len + st.vz * st.wid];
  addToGrid(ob, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); return ob;
}
export function pointInPoly(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function inSlab(ob, x, z) {
  if (x < ob.x0 || x > ob.x1 || z < ob.z0 || z > ob.z1 || !pointInPoly(x, z, ob.p)) return false;
  for (const h of ob.holes) if (pointInPoly(x, z, h)) return false;
  return true;
}
function stairH(ob, x, z) {
  const dx = x - ob.ox, dz = z - ob.oz, s = dx * ob.ux + dz * ob.uz, w = dx * ob.vx + dz * ob.vz;
  if (s < -0.05 || s > ob.len + 0.05 || w < -0.05 || w > ob.wid + 0.05) return null;
  return ob.y0 + (ob.y1 - ob.y0) * Math.max(0, Math.min(1, s / ob.len));
}
function near(x, z, r, fn) {
  const st = ++W.stamp;
  for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++)
    for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
      const c = W.grid.get(key(ix, iz)); if (!c) continue;
      for (const ob of c) { if (ob.s === st) continue; ob.s = st; fn(ob); }
    }
}
// highest walkable surface under (x,z) that the feet can reach: roofs, floors, stairs, furniture
export function surfaceAt(x, z, feet, step = 0.7) {
  let best = 0;
  near(x, z, 0.1, ob => {
    let h;
    if (ob.kind === 'poly') { if (ob.h > feet + step || ob.h <= best || x < ob.x0 || x > ob.x1 || z < ob.z0 || z > ob.z1 || !pointInPoly(x, z, ob.p)) return; h = ob.h; }
    else if (ob.kind === 'slab') { if (ob.y > feet + step || ob.y <= best || !inSlab(ob, x, z)) return; h = ob.y; }
    else if (ob.kind === 'stair') { h = stairH(ob, x, z); if (h === null || h > feet + step) return; }
    else return;
    if (h > best) best = h;
  });
  return best;
}
export const roofAt = surfaceAt;
// lowest floor plate above the head
export function ceilingAt(x, z, head) {
  let c = 1e9;
  near(x, z, 0.1, ob => { if (ob.kind === 'slab' && ob.y - 0.25 >= head - 0.5 && ob.y - 0.25 < c && inSlab(ob, x, z)) c = ob.y - 0.25; });
  return c;
}
export function insideBuilding(x, z) {
  let r = false;
  near(x, z, 0.1, ob => { if (!r && (ob.kind === 'fp' || (ob.kind === 'poly' && ob.y0 === 0 && ob.h > 2)) && x >= ob.x0 && x <= ob.x1 && z >= ob.z0 && z <= ob.z1 && pointInPoly(x, z, ob.p)) r = true; });
  return r;
}
export function insideFootprint(x, z) { // real building outlines only (not a landmark's own solid pieces)
  let r = false;
  near(x, z, 0.1, ob => { if (!r && ob.kind === 'fp' && x >= ob.x0 && x <= ob.x1 && z >= ob.z0 && z <= ob.z1 && pointInPoly(x, z, ob.p)) r = true; });
  return r;
}
export function buildingAt(x, z) {
  let r = null;
  near(x, z, 0.1, ob => { if (!r && ob.kind === 'fp' && x >= ob.x0 && x <= ob.x1 && z >= ob.z0 && z <= ob.z1 && pointInPoly(x, z, ob.p)) r = ob; });
  return r;
}
// push a circle at pos out of walls, buildings and trees. returns true if it hit something
export function collide(pos, r, feet) {
  let hit = false;
  const head = feet + 1.85;
  near(pos.x, pos.z, r + 0.5, ob => {
    if (ob.kind === 'circle') {
      if (feet > ob.h) return;
      const dx = pos.x - ob.x, dz = pos.z - ob.z, d = Math.hypot(dx, dz), m = r + ob.r;
      if (d < m && d > 1e-4) { pos.x = ob.x + dx / d * m; pos.z = ob.z + dz / d * m; hit = true; }
      return;
    }
    if (ob.kind === 'seg') {
      if (feet >= ob.y1 - 0.4 || head <= ob.y0) return;
      const ex = ob.bx - ob.ax, ez = ob.bz - ob.az, L = ex * ex + ez * ez || 1;
      let t = ((pos.x - ob.ax) * ex + (pos.z - ob.az) * ez) / L; t = Math.max(0, Math.min(1, t));
      const cx = ob.ax + ex * t, cz = ob.az + ez * t; let dx = pos.x - cx, dz = pos.z - cz; const d = Math.hypot(dx, dz), m = r + ob.r;
      if (d < m) { if (d < 1e-4) { dx = -ez; dz = ex; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } else { dx /= d; dz /= d; } pos.x = cx + dx * m; pos.z = cz + dz * m; hit = true; }
      return;
    }
    if (ob.kind !== 'poly') return;
    if (feet >= ob.h - 0.72 || head <= ob.y0) return; // anything you can step onto (≤0.7 m, same as surfaceAt) never blocks — no jumping out of doorways
    if (pos.x < ob.x0 - r || pos.x > ob.x1 + r || pos.z < ob.z0 - r || pos.z > ob.z1 + r) return;
    const p = ob.p; let bd = 1e9, bx = 0, bz = 0;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const ax = p[j][0], az = p[j][1], ex = p[i][0] - ax, ez = p[i][1] - az;
      const L = ex * ex + ez * ez || 1;
      let t = ((pos.x - ax) * ex + (pos.z - az) * ez) / L; t = Math.max(0, Math.min(1, t));
      const cx = ax + ex * t, cz = az + ez * t, d = Math.hypot(pos.x - cx, pos.z - cz);
      if (d < bd) { bd = d; bx = cx; bz = cz; }
    }
    const inside = pointInPoly(pos.x, pos.z, p);
    if (inside || bd < r) {
      let nx = pos.x - bx, nz = pos.z - bz; const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
      if (inside) { nx = -nx; nz = -nz; }
      pos.x = bx + nx * r; pos.z = bz + nz * r; hit = true;
    }
  });
  const b = W.bounds;
  if (pos.x < b[0]) { pos.x = b[0]; hit = true; } if (pos.x > b[2]) { pos.x = b[2]; hit = true; }
  if (pos.z < b[1]) { pos.z = b[1]; hit = true; } if (pos.z > b[3]) { pos.z = b[3]; hit = true; }
  if (!inPlay(pos.x, pos.z)) { const q = nearestPlay(pos.x, pos.z); pos.x = q[0]; pos.z = q[1]; hit = true; } // the play area is the old campus plus South Campus
  return hit;
}
/* the play area: a union of polygons (old campus rectangle + South Campus); everything else in the bounds box is off-limits */
export function inPlay(x, z) { const P = W.play; if (!P) return true; for (const p of P) if (pointInPoly(x, z, p)) return true; return false; }
export function nearestPlay(x, z) { let best = null, bd = 1e18;
  for (const p of W.play) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const ax = p[j][0], az = p[j][1], ex = p[i][0] - ax, ez = p[i][1] - az, L = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L)), qx = ax + ex * t, qz = az + ez * t, d = (qx - x) ** 2 + (qz - z) ** 2;
    if (d < bd) { bd = d; best = [qx, qz, p]; } }
  // step a little inside
  const [qx, qz, p] = best; let cx = 0, cz = 0; p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= p.length; cz /= p.length; const L = Math.hypot(cx - qx, cz - qz) || 1;
  return [qx + (cx - qx) / L * 0.05, qz + (cz - qz) / L * 0.05]; }
// ray vs buildings, walls, floors, trunks and ground. returns distance or maxT
export function rayWorld(o, d, maxT) {
  let best = maxT, cur = null, hitOb = null;
  if (d.y < -1e-6) { const t = -o.y / d.y; if (t > 0 && t < best) best = t; }
  const dl = Math.hypot(d.x, d.z);
  const st = ++W.stamp;
  const edge = (ax, az, ex, ez, y0, y1) => {
    const den = d.x * ez - d.z * ex; if (Math.abs(den) < 1e-9) return;
    const t = ((ax - o.x) * ez - (az - o.z) * ex) / den, u = ((ax - o.x) * d.z - (az - o.z) * d.x) / den;
    if (t > 1e-3 && t < best && u >= 0 && u <= 1) { const y = o.y + d.y * t; if (y < y1 && y > y0) { best = t; hitOb = cur; } }
  };
  const test = ob => {
    if (ob.s === st) return; ob.s = st; cur = ob;
    if (ob.kind === 'circle') {
      const fx = o.x - ob.x, fz = o.z - ob.z, a = d.x * d.x + d.z * d.z; if (a < 1e-9) return;
      const b = 2 * (fx * d.x + fz * d.z), c = fx * fx + fz * fz - ob.r * ob.r, disc = b * b - 4 * a * c;
      if (disc < 0) return; const t = (-b - Math.sqrt(disc)) / (2 * a);
      if (t > 0 && t < best && o.y + d.y * t < ob.h) { best = t; hitOb = ob; } return;
    }
    if (ob.kind === 'seg') { edge(ob.ax, ob.az, ob.bx - ob.ax, ob.bz - ob.az, ob.y0, ob.y1); return; }
    if (ob.kind === 'slab') {
      if (Math.abs(d.y) < 1e-6) return;
      for (const y of [ob.y, ob.y - 0.25]) { const t = (y - o.y) / d.y; if (t > 1e-3 && t < best && inSlab(ob, o.x + d.x * t, o.z + d.z * t)) { best = t; hitOb = ob; } } /* record the slab, so roofs take hits */
      return;
    }
    if (ob.kind !== 'poly') return;
    const p = ob.p;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) edge(p[j][0], p[j][1], p[i][0] - p[j][0], p[i][1] - p[j][1], ob.y0 - 0.01, ob.h);
    if (d.y < 0 && o.y > ob.h) { const t = (ob.h - o.y) / d.y; if (t < best && pointInPoly(o.x + d.x * t, o.z + d.z * t, p)) { best = t; hitOb = ob; } }
  };
  const steps = Math.ceil(Math.min(best, maxT) * dl / CELL) + 1;
  let lx = 1e9, lz = 1e9;
  for (let s = 0; s <= steps; s++) {
    const t = Math.min(best, s * CELL / Math.max(dl, 1e-6));
    const ix = Math.floor((o.x + d.x * t) / CELL), iz = Math.floor((o.z + d.z * t) / CELL);
    if (ix === lx && iz === lz) continue; lx = ix; lz = iz;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = W.grid.get(key(ix + a, iz + b)); if (c) c.forEach(test); }
    if (s * CELL / Math.max(dl, 1e-6) > best) break;
  }
  W.rayHit = best < maxT ? hitOb : null;
  return best;
}

/* a real window for hand-built facades: the same paned, see-through glass as every other window, a white frame, and a pane
   that blocks you and breaks when shot (the wall under the sill stays solid) — no painted-on windows anywhere */
export function addRealWindow(scene, ax, az, bx, bz, y0, y1, { frame = 0xf4f1ea, sillFrom = null, backing = false, nx = 0, nz = 0 } = {}) {
  const L = Math.hypot(bx - ax, bz - az); if (L < 0.2) return null; const dx = (bx - ax) / L, dz = (bz - az) / L, mx = (ax + bx) / 2, mz = (az + bz) / 2, ry = Math.atan2(-dz, dx);
  const m = { i: (W.realPanes ||= []).length, x: mx, y: (y0 + y1) / 2, z: mz, ry, w: L, h: y1 - y0 }; W.realPanes.push(m); // drawn together as one instanced mesh
  const fm = toon(frame), bar = (w, h, ox, oy) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), fm); b.position.set(mx + dx * ox, oy, mz + dz * ox); b.rotation.y = ry; scene.add(b); };
  if (backing) { const bk = new THREE.Mesh(new THREE.PlaneGeometry(L, y1 - y0), toon(0x26313a)); bk.position.set(mx - nx * 0.012, (y0 + y1) / 2, mz - nz * 0.012); bk.rotation.y = Math.atan2(nx, nz); scene.add(bk); } // a dark room behind where the wall is solid
  bar(L + 0.24, 0.12, 0, y1 + 0.06); bar(L + 0.3, 0.14, 0, y0 - 0.07); bar(0.12, y1 - y0, -L / 2 - 0.06, (y0 + y1) / 2); bar(0.12, y1 - y0, L / 2 + 0.06, (y0 + y1) / 2);
  const ob = addSeg(ax, az, bx, bz, sillFrom ?? y0, y1, 0.06); ob.glass = -1; ob.gy0 = y0; ob.gy1 = y1; ob.pane = m.i; (W.glassList ||= []).push(ob);
  return m;
}



/* facade tidy-up: signs, plaques, banners and trim that landmark modules hang on a wall often sit in the same plane as a
   generic window (flicker) or cut through its frame. Every thin upright piece that overlaps a window opening is pushed out
   so it hangs clear in front of the frame instead of fighting with it. */
function declutterFacades(roots) {
  const wins = W._wins || []; if (!wins.length) return 0;
  const grid = new Map(), K = 8, key = (i, j) => i + ',' + j;
  wins.forEach(w => { const L = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1; w._d = [(w.bx - w.ax) / L, (w.bz - w.az) / L]; w._n = [-w._d[1], w._d[0]]; w._L = L;
    const i = Math.floor((w.ax + w.bx) / 2 / K), j = Math.floor((w.az + w.bz) / 2 / K); (grid.get(key(i, j)) || grid.set(key(i, j), []).get(key(i, j))).push(w); });
  const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), ax = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; let moved = 0;
  for (const root of roots) { root.updateMatrixWorld(true); root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.parent || o.userData.isOutline) return; const gp = o.geometry.parameters || {}; let w, h, t;
    if (o.geometry.type === 'PlaneGeometry') { w = gp.width; h = gp.height; t = 0; } else if (o.geometry.type === 'BoxGeometry') { w = gp.width; h = gp.height; t = gp.depth; } else return;
    o.matrixWorld.decompose(V, Q, S); ax[0].set(1, 0, 0).applyQuaternion(Q); ax[1].set(0, 1, 0).applyQuaternion(Q); ax[2].set(0, 0, 1).applyQuaternion(Q);
    const dims = [w * S.x, h * S.y, (t || 0) * S.z]; let up = -1; for (let i = 0; i < 3; i++) if (Math.abs(ax[i].y) > 0.95) up = i; if (up < 0) return;
    const hor = [0, 1, 2].filter(i => i !== up); let wi = hor[0], ti = hor[1]; if (dims[wi] < dims[ti]) { wi = hor[1]; ti = hor[0]; }
    const Wd = dims[wi], Hd = dims[up], T = dims[ti]; if (T > 0.5 || Wd > 12 || Hd > 8 || Wd < 0.25) return;
    const n = ax[ti], ci = Math.floor(V.x / K), cj = Math.floor(V.z / K);
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const wn of grid.get(key(ci + di, cj + dj)) || []) {
      if (Math.abs(n.x * wn._n[0] + n.z * wn._n[1]) < 0.95) continue;
      const dist = (V.x - wn.ax) * wn._n[0] + (V.z - wn.az) * wn._n[1]; if (Math.abs(dist) > 0.45) continue;
      const s = (V.x - wn.ax) * wn._d[0] + (V.z - wn.az) * wn._d[1]; if (s + Wd / 2 < 0.05 || s - Wd / 2 > wn._L - 0.05) continue;
      if (V.y + Hd / 2 < wn.y0 + 0.05 || V.y - Hd / 2 > wn.y1 - 0.05) continue;
      const sg = dist >= 0 ? 1 : -1, want = 0.24 + T / 2; if (Math.abs(dist) >= want) continue;
      const push = (want - Math.abs(dist)) * sg, wp = V.clone().add(new THREE.Vector3(wn._n[0] * push, 0, wn._n[1] * push));
      o.parent.updateMatrixWorld(true); o.position.copy(o.parent.worldToLocal(wp)); o.updateMatrixWorld(true); V.copy(wp); moved++; }
  }); }
  return moved;
}

function finishRealPanes(scene) {
  const P = W.realPanes || []; if (!P.length) return;
  const mat = W.paneMat || new THREE.MeshStandardMaterial({ color: 0x3f5f78, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, P.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  P.forEach((p, i) => { M.compose(new THREE.Vector3(p.x, p.y, p.z), Q.setFromAxisAngle(Y, p.ry), new THREE.Vector3(p.w, p.h, 1)); im.setMatrixAt(i, M); });
  im.renderOrder = 3; im.frustumCulled = false; scene.add(im); W.realPaneMesh = im;
}

/* every painted / dark-glass window on the hand-built facades becomes a real window: found by its glass colour (or a
   paned texture), split into window-sized panes, each with the standard glass, frame, collision and breaking */
function realizeFakeWindows(scene, roots, map) {
  const FB = (map ? map.buildings : []).map(b => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of b.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { p: b.p, x0, z0, x1, z1 }; });
  const inFoot = (x, z) => insideBuilding(x, z) || FB.some(f => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && pointInPoly(x, z, f.p)); // hollow buildings count too
  const isGlassHex = h => { const r = (h >> 16) & 255, g = (h >> 8) & 255, b = h & 255, mx = Math.max(r, g, b); return mx > 20 && mx < 160 && b > r + 8 && b >= g - 4; };
  const texGlass = t => { const im = t && t.image; if (!im || !im.getContext) return false; try { const x = im.getContext('2d'), W2 = im.width, H2 = im.height; let n = 0;
    for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.25, 0.5, 0.75]) { const d = x.getImageData(Math.floor(W2 * fx), Math.floor(H2 * fy), 1, 1).data; if (isGlassHex((d[0] << 16) | (d[1] << 8) | d[2])) n++; } return n >= 5; } catch (e) { return false; } };
  const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), ax = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], todo = [];
  for (const root of roots) { root.updateMatrixWorld(true); root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.isOutline || Array.isArray(o.material) || !o.visible) return; const m = o.material; if (m.isMeshBasicMaterial || m.isShaderMaterial) return;
    const glass = (m.color && isGlassHex(m.color.getHex()) && !m.map) || (m.map && texGlass(m.map)); if (!glass) return;
    const gp = o.geometry.parameters || {}; let w, h, t; if (o.geometry.type === 'PlaneGeometry') { w = gp.width; h = gp.height; t = 0; } else if (o.geometry.type === 'BoxGeometry') { w = gp.width; h = gp.height; t = gp.depth; } else return;
    o.matrixWorld.decompose(V, Q, S); ax[0].set(1, 0, 0).applyQuaternion(Q); ax[1].set(0, 1, 0).applyQuaternion(Q); ax[2].set(0, 0, 1).applyQuaternion(Q);
    const dims = [w * S.x, h * S.y, (t || 0) * S.z]; let up = -1; for (let i = 0; i < 3; i++) if (Math.abs(ax[i].y) > 0.95) up = i; if (up < 0) return; // only upright glass
    const hor = [0, 1, 2].filter(i => i !== up); let wi = hor[0], ti = hor[1]; if (dims[wi] < dims[ti]) { wi = hor[1]; ti = hor[0]; }
    if (dims[ti] > 0.25 || dims[wi] < 0.4 || dims[up] < 0.5) return; // thin, and big enough to be a window
    todo.push({ o, c: V.clone(), u: ax[wi].clone(), n: ax[ti].clone(), W: dims[wi], H: dims[up], T: dims[ti] }); }); }
  let made = 0; for (const { o, c, u, n, W: Wd, H: Hd, T } of todo) {
    if (!inFoot(c.x + n.x * 1.2, c.z + n.z * 1.2) && !inFoot(c.x - n.x * 1.2, c.z - n.z * 1.2) && !inFoot(c.x, c.z)) continue; // only on buildings (not fence windscreens or signs)
    o.parent.remove(o); made++;
    if (inFoot(c.x + n.x * 1.2, c.z + n.z * 1.2) && !inFoot(c.x - n.x * 1.2, c.z - n.z * 1.2)) n.negate(); // face out of the building
    const nc = Math.max(1, Math.round(Wd / 1.7)), nr = Hd > 4.6 ? Math.round(Hd / 3.3) : 1, cw = Wd / nc, rh = Hd / nr, off = T / 2 + 0.02;
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) { const s0 = -Wd / 2 + i * cw + 0.06, s1 = s0 + cw - 0.12, y0 = c.y - Hd / 2 + j * rh + 0.06, y1 = y0 + rh - 0.12;
      addRealWindow(scene, c.x + u.x * s0 + n.x * off, c.z + u.z * s0 + n.z * off, c.x + u.x * s1 + n.x * off, c.z + u.z * s1 + n.z * off, y0, y1, { backing: true, nx: n.x, nz: n.z }); } }
  return made;
}
// ---------------- breakable windows ----------------
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);
// Online: every change to the world (glass, walls, trees) is made by the game server. In a browser these functions then
// just ask the server (W.netApply is set while applying what the server says). W.onTouch lets the server keep each
// match's damage separate; W.onBreak reports what broke so the server can tell every browser.
const netAsk = (kind, ob, amt) => { if (G.net && !W.netApply) { G.net.world(kind, ob, amt); return true; } return false; };
export function breakGlass(ob) {
  if (!ob || ob.glass === undefined || ob.broken) return false;
  if (netAsk('g', ob, 1)) return false;
  W.onTouch?.(ob); W.onBreak?.('g', ob);
  ob.broken = true; if (ob.gy0 - ob.y0 > 0.15) ob.y1 = ob.gy0; else { ob.y0 = -20; ob.y1 = -10; } // the opening is clear, but the wall under the sill still blocks
  if (ob.pane != null) { if (W.realPaneMesh) { W.realPaneMesh.setMatrixAt(ob.pane, ZERO_M); W.realPaneMesh.instanceMatrix.needsUpdate = true; } } else if (W.glassMesh) { W.glassMesh.setMatrixAt(ob.glass, ZERO_M); W.glassMesh.instanceMatrix.needsUpdate = true; }
  if (W.frameMesh && ob.frameGone) { W.frameMesh.setMatrixAt(ob.glass, ZERO_M); W.frameMesh.instanceMatrix.needsUpdate = true; }
  const pos = new THREE.Vector3((ob.ax + ob.bx) / 2, (ob.gy0 + ob.gy1) / 2, (ob.az + ob.bz) / 2);
  G.fx.push({ kind: 'shards', pos, t: 0 }); glassSfx(0.7, pos);
  return true;
}
// ---------------- breakable building walls & roofs ----------------
// every wall piece / roof of a walk-in building has hit points; at 0 it collapses (geometry and collision removed)
// a damaged wall piece reddens/darkens as its hit points run out (it keeps its size), then breaks
/* pieces with no colours of their own (the landmarks' breakable chunks and roof tiles) get a dark-red skin over them that
   deepens with each hit, so every wall shows it's about to give */
const DMG_MAT = new THREE.MeshBasicMaterial({ color: 0x5a1408, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
function damageSkin(pc, k) {
  const ob = pc.obs && pc.obs[0]; if (!ob || !W.scene || globalThis.HEADLESS) return;
  if (!pc.skin) { let geo, m;
    if (ob.kind === 'seg') { const L = Math.hypot(ob.bx - ob.ax, ob.bz - ob.az), t = (ob.r || 0.2) * 2 + 0.06; geo = new THREE.BoxGeometry(L + 0.04, ob.y1 - ob.y0 + 0.04, t);
      m = new THREE.Mesh(geo, DMG_MAT.clone()); m.position.set((ob.ax + ob.bx) / 2, (ob.y0 + ob.y1) / 2, (ob.az + ob.bz) / 2); m.rotation.y = -Math.atan2(ob.bz - ob.az, ob.bx - ob.ax); }
    else if (ob.kind === 'slab') { geo = new THREE.BoxGeometry(ob.x1 - ob.x0 + 0.04, 0.12, ob.z1 - ob.z0 + 0.04); m = new THREE.Mesh(geo, DMG_MAT.clone()); m.position.set((ob.x0 + ob.x1) / 2, ob.y - 0.02, (ob.z0 + ob.z1) / 2); }
    else return;
    m.renderOrder = 3; W.scene.add(m); pc.skin = m; }
  pc.skin.material.opacity = 0.25 + 0.5 * (1 - k); pc.skin.visible = true;
}
function crumble(pc) {
  if (!(pc.ranges || []).some(([buf]) => buf.geo?.attributes.color)) { damageSkin(pc, Math.max(0, pc.hp / pc.maxHp)); return; }
  const k = Math.max(0, pc.hp / pc.maxHp), sh = 1, tint = [1, 0.45 + 0.55 * k, 0.4 + 0.6 * k], dk = 0.3 + 0.7 * Math.pow(k, 1.5); /* clearly darker and redder with every hit */
  for (const [buf, s, e] of pc.ranges || []) {
    const g = buf.geo; if (!g) continue;
    const P = g.attributes.position, Cl = g.attributes.color;
    if (!pc.base) pc.base = new Map();
    let b = pc.base.get(g); if (!b) { b = { p: P.array.slice(s * 3, e * 3), c: Cl ? Cl.array.slice(s * 3, e * 3) : null }; pc.base.set(g, b); }
    const [mx, my, mz] = pc.mid;
    for (let i = 0; i < e - s; i++) {
      const j = (s + i) * 3, q = i * 3;
      P.array[j] = mx + (b.p[q] - mx) * sh; P.array[j + 1] = my + (b.p[q + 1] - my) * sh; P.array[j + 2] = mz + (b.p[q + 2] - mz) * sh;
      if (Cl) { Cl.array[j] = b.c[q] * tint[0] * dk; Cl.array[j + 1] = b.c[q + 1] * tint[1] * dk; Cl.array[j + 2] = b.c[q + 2] * tint[2] * dk; }
    }
    P.needsUpdate = true; if (Cl) Cl.needsUpdate = true;
  }
}
// trees can be chopped down: hits shake them and darken the leaves a little; at 0 hit points the whole tree disappears in a burst of wood and leaves
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
export function damageTree(ob, amt) {
  const t = ob && ob.tree; if (!t || t.hp <= 0) return false;
  if (netAsk('t', ob, amt)) return false;
  W.onTouch?.(t); W.onTouch?.(ob);
  t.hp -= amt; const M = W.treeMeshes;
  if (!M) { if (t.hp > 0) return false; ob.h = -1; ob.r = 0; W.onBreak?.('t', ob); return true; } // game server: no meshes, just the collider
  if (t.hp > 0) { // like walls and builds: the tree reddens as it is chopped (leaves, trunk and limbs)
    const k = Math.max(0, t.hp / t.max), tint = new THREE.Color(1, 0.5 + 0.5 * k, 0.45 + 0.55 * k), c = new THREE.Color();
    if (!t.leafBase) { t.leafBase = []; for (let j = t.leaves[0]; j < t.leaves[1]; j++) { M.leaf.getColorAt(j, c); t.leafBase.push(c.clone()); } }
    for (let j = t.leaves[0]; j < t.leaves[1]; j++) M.leaf.setColorAt(j, c.copy(t.leafBase[j - t.leaves[0]]).multiply(tint).lerp(tint, 0.25 * (1 - k)));
    if (M.leaf.instanceColor) M.leaf.instanceColor.needsUpdate = true;
    for (const [mesh, a, b] of [[M.trunk, t.i, t.i + 1], [M.limb, t.limbs[0], t.limbs[1]]]) { if (!mesh.instanceColor) { for (let j = 0; j < mesh.count; j++) mesh.setColorAt(j, c.set(1, 1, 1)); }
      for (let j = a; j < b; j++) mesh.setColorAt(j, tint); mesh.instanceColor.needsUpdate = true; }
    return false; }
  M.trunk.setMatrixAt(t.i, _zero); M.trunk.instanceMatrix.needsUpdate = true;
  for (const [mesh, r] of [[M.limb, t.limbs], [M.leaf, t.leaves], [M.pine, t.pines]]) { for (let j = r[0]; j < r[1]; j++) mesh.setMatrixAt(j, _zero); mesh.instanceMatrix.needsUpdate = true; }
  if (t.litter >= 0) { M.litter.setMatrixAt(t.litter, _zero); M.litter.instanceMatrix.needsUpdate = true; }
  ob.h = -1; ob.r = 0; // collision gone
  W.onBreak?.('t', ob);
  const pos = new THREE.Vector3(ob.x, 1.5, ob.z); for (let k = 0; k < 3; k++) G.fx.push({ kind: 'debris', pos: pos.clone().add(new THREE.Vector3(rand(-1.5, 1.5), rand(0, 3), rand(-1.5, 1.5))), t: 0 });
  sfx('break', 0.6, pos); return true;
}
export function damageWall(pc, amt, quiet = false) {
  if (!pc || pc.dead) return false;
  if (!quiet && netAsk('w', pc, amt)) return false; // (quiet: doorway openings made while building the world, the same everywhere)
  W.onTouch?.(pc); for (const ob of pc.obs || []) W.onTouch?.(ob);
  if (!pc.maxHp) pc.maxHp = pc.hp;
  pc.hp -= amt;
  if (pc.hp > 0) { crumble(pc); return false; }
  pc.dead = true; if (!quiet) W.onBreak?.('w', pc); if (pc.skin) { pc.skin.parent?.remove(pc.skin); pc.skin.geometry.dispose(); pc.skin.material.dispose(); pc.skin = null; }
  for (const [buf, s, e] of pc.ranges || []) {
    const g = buf.geo; if (!g) continue; const a = g.attributes.position.array, bx = a[s * 3], by = a[s * 3 + 1], bz = a[s * 3 + 2];
    for (let i = s; i < e; i++) { a[i * 3] = bx; a[i * 3 + 1] = by; a[i * 3 + 2] = bz; }
    g.attributes.position.needsUpdate = true;
  }
  for (const ob of pc.obs || []) { if (ob.kind === 'slab') ob.y = -1000; else if (ob.kind === 'stair') { ob.y0 = -1000; ob.y1 = -1000; } else { ob.y0 = -20; ob.y1 = -10; } }
  for (const m of pc.meshes || []) m.visible = false; // pitched roofs, domes, chimneys added on top go with the roof
  // windows set in a wall that came down go with it (glass and frame)
  if (!pc.roof) for (const g of W.glassList || []) if (Math.hypot((g.ax + g.bx) / 2 - pc.mid[0], (g.az + g.bz) / 2 - pc.mid[2]) < 2.2 && Math.abs((g.gy0 + g.gy1) / 2 - pc.mid[1]) < 3) { W.onTouch?.(g); g.frameGone = true; if (g.broken) { W.frameMesh.setMatrixAt(g.glass, ZERO_M); W.frameMesh.instanceMatrix.needsUpdate = true; } else breakGlass(g); }
  if (quiet) return true;
  const pos = new THREE.Vector3(...pc.mid);
  for (let k = 0; k < (pc.roof ? 3 : 1); k++) G.fx.push({ kind: 'debris', pos: pos.clone().add(new THREE.Vector3(rand(-2, 2), 0, rand(-2, 2))), t: 0 });
  sfx('build', 0.6, pos);
  return true;
}
// a doorway that opens straight onto a neighbouring building's wall: open that bit of the neighbour too, so every door is a real way through
export function openDoorways(map) {
  for (const b of map.buildings) for (const [gx, gz] of b._gaps || []) near(gx, gz, 1.2, ob => {
    if (ob.kind !== 'seg' || !ob.piece || ob.y0 > 2 || ob.y1 < 1) return;
    const ex = ob.bx - ob.ax, ez = ob.bz - ob.az, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((gx - ob.ax) * ex + (gz - ob.az) * ez) / L2));
    if (Math.hypot(gx - ob.ax - ex * t, gz - ob.az - ez * t) < 0.55) damageWall(ob.piece, 1e9, true);
  });
}
/* landmark modules hang their roof meshes (and any roof collision) on the building's breakable roof piece */
export function attachToRoof(b, meshes, obs = []) { for (const m of meshes) if (m) m.traverse(o => { o.userData.roofAtt = true; }); const pc = b && b._roofPiece; if (!pc) return false; (pc.meshes ||= []).push(...meshes.filter(Boolean)); pc.obs.push(...obs.filter(Boolean)); return true; }
export function damageWallsNear(p, r, amt) { for (const pc of W.wallPieces || []) if (!pc.dead && Math.hypot(pc.mid[0] - p.x, pc.mid[1] - p.y, pc.mid[2] - p.z) < r + (pc.roof ? 6 : 1.5)) damageWall(pc, amt); }
export function breakGlassNear(p, r) { for (const ob of W.glassList || []) if (!ob.broken && Math.hypot((ob.ax + ob.bx) / 2 - p.x, (ob.az + ob.bz) / 2 - p.z) < r && Math.abs((ob.gy0 + ob.gy1) / 2 - p.y) < r) breakGlass(ob); }
export function lineOfSight(a, b) {
  const d = new THREE.Vector3().subVectors(b, a); const L = d.length(); d.divideScalar(L);
  return rayWorld(a, d, L) >= L - 0.3;
}


/* Landmark modules build out of hundreds of small boxes and planes, each its own draw call. Once they're built, fold every group of
   static meshes that share a material into one mesh (world transforms baked in), so a stadium is a few dozen draw calls instead of
   thousands. Meshes hung on a breakable roof stay separate so they can still be hidden when it breaks. */
export function mergeStatic(scene, roots) {
  const buckets = new Map(), M = new THREE.Matrix4(), N = new THREE.Matrix3();
  for (const root of roots) { root.updateMatrixWorld(true);
    root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.roofAtt || o.userData.keep || o.userData.isOutline || Array.isArray(o.material) || !o.visible || o.children.length) return;
      const g = o.geometry; if (!g.attributes.position || !g.attributes.normal || g.morphAttributes?.position) return;
      for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
      const key = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '') + (g.attributes.color ? 'v' : '') + (o.renderOrder || 0);
      let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push(o); }); }
  let saved = 0;
  for (const list of buckets.values()) { if (list.length < 2) continue;
    let n = 0; const geos = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); n += g.attributes.position.count; return g; });
    const hasCol = !!geos[0].attributes.color, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = hasCol ? new Float32Array(n * 3) : null; let k = 0;
    list.forEach((o, i) => { const g = geos[i]; M.copy(o.matrixWorld); N.getNormalMatrix(M); g.applyMatrix4(M);
      const P = g.attributes.position, Q = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, c = P.count;
      pos.set(P.array.subarray(0, c * 3), k * 3); nor.set(Q.array.subarray(0, c * 3), k * 3); if (U && U.itemSize === 2) uv.set(U.array.subarray(0, c * 2), k * 2); if (col && C && C.itemSize === 3) col.set(C.array.subarray(0, c * 3), k * 3);
      k += c; g.dispose(); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    const o0 = list[0], mm = new THREE.Mesh(g, o0.material); mm.castShadow = o0.castShadow; mm.receiveShadow = o0.receiveShadow; mm.renderOrder = o0.renderOrder; mm.userData.merged = true;
    scene.add(mm); for (const o of list) o.parent.remove(o); saved += list.length - 1; }
  return saved;
}

// ---------------- building the scene ----------------
const PAL = {
  grass: '#5a9f3a', grass2: '#62a940', garden: '#589e37', flower: '#e57fa8', pitch: '#56a83a', wood: '#4b8a33',
  water: '#4fb0e6', parking: '#6e737a', dirt: '#c8a06a', plaza: '#c98163', road: '#555a62', walk: '#d8d3c8', brick: '#c4674a',
};
function drawPoly(x, p, tf) { x.beginPath(); p.forEach((q, i) => { const [a, b] = tf(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath(); }

function makeGroundCanvas(map, px, withBuildings) {
  const S = W.size, c = document.createElement('canvas'); c.width = c.height = px;
  const x = c.getContext('2d'), k = px / S, tf = q => [(q[0] + S / 2) * k, (q[1] + S / 2) * k];
  x.fillStyle = PAL.grass; x.fillRect(0, 0, px, px);
  // gentle mottling so big lawns don't look flat
  // soft light/dark patches so lawns read as lush, uneven turf
  const mottle = () => { for (let i = 0; i < 1400; i++) { const cx = Math.random() * px, cy = Math.random() * px, r = rand(5, 30) * k, g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    const light = Math.random() < .5; g.addColorStop(0, light ? 'rgba(160,220,90,.22)' : 'rgba(30,90,20,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); } };
  if (!withBuildings) mottle();
  const order = ['grass', 'dirt', 'wood', 'pitch', 'garden', 'parking', 'plaza', 'flower', 'water'];
  for (const kind of order) for (const a of map.areas) if (a.k === kind) {
    x.fillStyle = kind === 'grass' || (kind === 'wood' && withBuildings) ? PAL.grass2 : PAL[kind]; drawPoly(x, a.p, tf); x.fill(); /* no dark woods on the map */
    if (kind === 'parking' || kind === 'pitch') {
      // stripes across the long axis: parking stalls, or mowing stripes + white lines on sports fields
      let L = 0, ang = 0; for (let i = 0; i < a.p.length; i++) { const p = a.p[i], q = a.p[(i + 1) % a.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
      let cx = 0, cz = 0; a.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= a.p.length; cz /= a.p.length;
      x.save(); drawPoly(x, a.p, tf); x.clip();
      const [ox, oy] = tf([cx, cz]); x.translate(ox, oy); x.rotate(ang);
      if (kind === 'parking') { /* stall lines are real meshes now (paintStalls) */ }
      else { for (let u = -150, i = 0; u < 150; u += 5, i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,40,0,.07)'; x.fillRect(u * k, -150 * k, 5 * k, 300 * k); } }
      x.restore();
      if (kind === 'pitch') { x.save(); drawPoly(x, a.p, tf); x.clip(); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 0.6 * k; drawPoly(x, a.p, tf); x.stroke();
        x.translate(ox, oy); x.rotate(ang); x.beginPath(); x.moveTo(0, -60 * k); x.lineTo(0, 60 * k); x.stroke(); x.beginPath(); x.arc(0, 0, 6 * k, 0, 7); x.stroke(); x.restore(); }
      if (kind === 'parking') { x.strokeStyle = '#cfcac0'; x.lineWidth = 0.5 * k; drawPoly(x, a.p, tf); x.stroke(); }
    }
  }
  x.lineCap = 'round'; x.lineJoin = 'round';
  const line = (r, w, col) => { x.strokeStyle = col; x.lineWidth = w * k; x.beginPath(); r.p.forEach((q, i) => { const [a, b] = tf(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); };
  const small = map.roads.filter(r => r.w < 4), big = map.roads.filter(r => r.w >= 4);
  for (const r of small) if (r.t !== 'gravel') line(r, r.w, r.t === 'steps' ? '#b8b0a2' : PAL.brick);
  for (const r of big) if (r.w > 6) line(r, r.w + 4, PAL.walk);
  for (const r of big) line(r, r.w, r.t === 'pedestrian' ? PAL.plaza : PAL.road);
  for (const r of small) if (r.t === 'gravel') { line(r, r.w + 0.9, '#a8553a'); line(r, r.w, '#dcc58e'); } // Study Center walk, drawn over the driveway
  x.setLineDash([3 * k, 3 * k]);
  for (const r of big) if (r.w >= 9) line(r, 0.35, '#f4d03f');
  x.setLineDash([]);
  // landmark ground: The Pit brick plaza, Bell Tower lawn ring, Old Well plaza
  for (const p of map.pois) {
    const [cx, cz] = tf([p.x, p.z]);
    if (p.k === 'pit') { x.fillStyle = '#b5654a'; x.beginPath(); x.ellipse(cx, cz, 30 * k, 24 * k, 0, 0, 7); x.fill(); x.strokeStyle = '#8e4a35'; x.lineWidth = 1.2 * k; x.stroke(); }
    if (p.k === 'well') { x.fillStyle = PAL.brick; x.beginPath(); x.arc(cx, cz, 10 * k, 0, 7); x.fill(); }
    if (p.k === 'bell') { x.fillStyle = PAL.brick; x.fillRect(cx - 8 * k, cz - 8 * k, 16 * k, 16 * k); }
    if (p.k === 'battle') { x.fillStyle = PAL.walk; x.fillRect(cx - 9 * k, cz - 8 * k, 18 * k, 16 * k); }
  }
  if (withBuildings) {
    for (const b of map.buildings) { x.fillStyle = b.t === 'retail' ? '#c9b18a' : '#b0624a'; drawPoly(x, b.p, tf); x.fill(); x.strokeStyle = '#13294b'; x.lineWidth = 1; x.stroke(); }
  }
  return c;
}

// one 3.6 m x 3.7 m bay of wall: courses + a trimmed, muntined window with sill and lintel
function bayTexture(kind) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  if (kind === 'stone') {
    x.fillStyle = '#d6ccba'; x.fillRect(0, 0, S, S);                       // warm limestone ashlar
    const rh = S / 6;
    for (let r = 0; r < 6; r++) for (let k = -1; k < 4; k++) { const v = Math.random(); x.fillStyle = v < .5 ? '#f0e8d8' : v < .8 ? '#ebe2d0' : '#f4eee2'; x.fillRect(k * 96 + (r % 2) * 48 + 1.5, r * rh + 1.5, 93, rh - 3); }
  } else if (kind === 'siding') { /* painted wood lap siding (white here, tinted per house): narrow boards, each with a shadow under its lower edge */
    x.fillStyle = '#f7f6f2'; x.fillRect(0, 0, S, S); const bh = S / 18;
    for (let r = 0; r < 18; r++) { const y = r * bh; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(0, y + 1, S, 1.5); x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(0, y + bh * 0.55, S, bh * 0.45 - 2.5); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, y + bh - 2.5, S, 2.5); }
  } else if (kind === 'tanbrick') { /* pale tan brick (Abernathy Hall); its own little random sequence so the world's stays put */
    let q = 99; const rr = () => (q = (q * 16807) % 2147483647) / 2147483647;
    x.fillStyle = '#e9e2d6'; x.fillRect(0, 0, S, S); const bh = S / 26;
    for (let r = 0; r < 26; r++) for (let k = -1; k < 9; k++) { const bx = k * 32 + (r % 2) * 16, v = rr();
      x.fillStyle = v < 0.33 ? '#c7ad93' : v < 0.66 ? '#bda287' : v < 0.9 ? '#d2b99f' : '#b2967c'; x.fillRect(bx + 1, r * bh + 1, 30, bh - 1.6); }
  } else if (kind === 'brick') {
    x.fillStyle = '#e2d5c2'; x.fillRect(0, 0, S, S);                       // mortar
    const bh = S / 26;
    for (let r = 0; r < 26; r++) for (let k = -1; k < 9; k++) {
      const bx = k * 32 + (r % 2) * 16, v = Math.random();
      x.fillStyle = v < 0.33 ? '#b4513a' : v < 0.66 ? '#c25c42' : v < 0.9 ? '#a94a35' : '#cf6c4f';
      x.fillRect(bx + 1, r * bh + 1, 30, bh - 1.6);
    }
  } else {
    x.fillStyle = '#f7f5f0'; x.fillRect(0, 0, S, S);                       // smooth painted render, tinted per building
    for (let r = 0; r < S; r += 11) { x.fillStyle = 'rgba(0,0,0,.035)'; x.fillRect(0, r, S, 1.5); }
  }
  // (no painted windows: every window you see is a real, breakable opening)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / 3.6, 1); t.anisotropy = 8; return t; // UV v is pre-scaled to one bay per storey
}
const windowTexture = () => bayTexture('paint');
function roofTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#e2e1dc'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 2500; i++) { const g = 190 + Math.random() * 60 | 0; x.fillStyle = `rgb(${g},${g},${g - 6})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(0.25, 0.25); return t;
}

function mergeGeoms(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    col.set(g.attributes.color.array, o * 3); o += c;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  m.computeBoundingSphere(); return m;
}
function subGeom(g, start, count, color) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.attributes[name]; out.setAttribute(name, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  }
  const col = new Float32Array(count * 3); for (let i = 0; i < count; i++) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); return out;
}

const BRICKS = ['#ffffff', '#f6ebe6', '#efe2da', '#fff6f0', '#f2e6e2']; // tints over the baked brick texture
const SHOPS = ['#f0c77e', '#8cc0e2', '#ee9f86', '#b9dc9a', '#f5e3b5', '#c9a6da', '#f3f1ea', '#9fd8c9', '#f2b36b'];
const HOUSES = ['#f7f3ea', '#efdcb8', '#d3e5f0', '#f3dcc6', '#dfe9d0'];

function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return Math.abs(a / 2); }
// the storefront for Sutton's: building edge near the POI facing East Franklin St
function pickSuttons(map) {
  const p = map.pois.find(q => q.k === 'suttons');
  let fx = 0, fz = 0, fd = 1e9;
  for (const r of map.roads) if (r.n === 'East Franklin Street') for (const q of r.p) { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d < fd) { fd = d; fx = q[0]; fz = q[1]; } }
  let best = null, bd = 1e9;
  for (const b of map.buildings) {
    const P = b.p;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const ax = P[j][0], az = P[j][1], ex = P[i][0] - ax, ez = P[i][1] - az, L = Math.hypot(ex, ez);
      if (L < 5) continue;
      const cx = ax + ex / 2, cz = az + ez / 2; if (Math.hypot(cx - p.x, cz - p.z) > 25) continue;
      let nx = ez / L, nz = -ex / L; if (pointInPoly(cx + nx * 0.5, cz + nz * 0.5, P)) { nx = -nx; nz = -nz; }
      const tx = fx - cx, tz = fz - cz, tl = Math.hypot(tx, tz) || 1;
      if ((nx * tx + nz * tz) / tl < 0.6) continue;
      const d = Math.hypot(cx - p.x, cz - p.z) + tl * 0.5;
      if (d < bd) { bd = d; best = { cx, cz, L, nx, nz, b }; }
    }
  }
  return best;
}
// name carved into stone: dark serif capitals with a light lower edge, like engraved lettering
function engraved(text) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 768; c.height = 140;
  x.fillStyle = '#e9e1d0'; x.fillRect(0, 0, c.width, c.height);
  nameText(x, text, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// semicircular sunburst window: radiating muntins and a small inner arc
function fanlightTex() {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 256;
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5f86a8'); g.addColorStop(1, '#2c4660'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#fbfaf6'; x.lineWidth = 7;
  for (let k = 0; k <= 8; k++) { const a = Math.PI + k / 8 * Math.PI; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(a) * 130, 128 + Math.sin(a) * 130); x.stroke(); }
  x.beginPath(); x.arc(128, 128, 44, Math.PI, 0); x.stroke(); x.beginPath(); x.arc(128, 128, 88, Math.PI, 0); x.lineWidth = 4; x.stroke();
  x.beginPath(); x.arc(128, 128, 122, Math.PI, 0); x.lineWidth = 9; x.stroke(); x.fillStyle = '#fbfaf6'; x.fillRect(0, 122, 256, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function plaque(name) {
  const txt = name.toUpperCase(), c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = '700 64px Georgia, serif'; x.letterSpacing = '20px'; const tw = Math.max(x.measureText(txt).width, 320); x.letterSpacing = '0px';
  c.width = Math.min(2048, Math.ceil(tw + 90)); c.height = 100;
  x.fillStyle = '#e9e2d2'; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#b9ae96'; x.lineWidth = 6; x.strokeRect(6, 6, c.width - 12, c.height - 12);
  nameText(x, txt, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, aspect: c.width / c.height };
}
const SOLID_T = new Set(['parking', 'roof', 'garage', 'shed', 'service', 'guardhouse', 'bridge']);
function buildBuildings(map, scene) {
  const sides = [], caps = [], lines = [];
  const sutt = pickSuttons(map); if (sutt) sutt.b.solid = true; W.suttons = sutt;
  const wtex = windowTexture(), btex = bayTexture('brick'), stex = bayTexture('stone'), rtex = roofTexture();
  const trim = new GeoBuf(), extB = new GeoBuf(), extP = new GeoBuf(), extS = new GeoBuf(), extT = new GeoBuf(), extW = new GeoBuf(), sidesB = [], extSolid = [], blankB = [];
  const southB = map.buildings.find(q => q.n === 'South Building'), wilsonB = map.buildings.find(q => q.n === 'Louis Round Wilson Library');
  let wilsonF = null;
  for (const b of map.buildings) if (b.n === 'Walter Royal Davis Library') b.h = 8 * 4.35; // Davis: 8 storeys
  try { prepGenome(map); } catch (e) { console.warn('genome', e); }
  const frats = prepFrats(map); // Big Frat Court: every house's front door faces the court
  /* the S Columbia St bus shelter is mapped as a tiny 10 m-tall "building": take it out, and build a proper shelter in its place below */
  let shelter = null;
  { const i = map.buildings.findIndex(q => { if (q.n) return false; let x = 0, z = 0; for (const [a, c] of q.p) { x += a; z += c; } return Math.hypot(x / q.p.length + 330.8, z / q.p.length - 72.3) < 1.5; });
    if (i >= 0) { const q = map.buildings.splice(i, 1)[0]; let x = 0, z = 0, best = 0, dx = 1, dz = 0; for (const [a, c] of q.p) { x += a; z += c; } x /= q.p.length; z /= q.p.length;
      for (let k = 0; k < q.p.length; k++) { const p0 = q.p[k], p1 = q.p[(k + 1) % q.p.length], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (L > best) { best = L; dx = (p1[0] - p0[0]) / L; dz = (p1[1] - p0[1]) / L; } }
      shelter = { A: [x - dx * best / 2, z - dz * best / 2], B: [x + dx * best / 2, z + dz * best / 2] }; } }
  if (wilsonB && southB) { let sx = 0, sz = 0; southB.p.forEach(q => { sx += q[0]; sz += q[1]; }); wilsonF = wilsonFacade(wilsonB, [sx / southB.p.length, sz / southB.p.length]); W.wilsonF = wilsonF; if (wilsonF) { wilsonB.e = [[wilsonF.mx, wilsonF.mz], ...(wilsonB.e || [])]; wilsonB._signs = 99; wilsonB.lib = true; } }
  const extI = new GeoBuf();
  const bufs = { ext: extP, extInner: extI, innerC: new THREE.Color('#efe9df'), int: new GeoBuf(), floor: new GeoBuf(), ceil: new GeoBuf(), roof: new GeoBuf(), stairs: new GeoBuf(), furn: new ChunkBuf(), spots: W.spots, ceilC: new THREE.Color('#e9e4da') };
  let hollow = 0, shopsBuilt = 0;
  bufs.wtex = wtex; bufs.art = []; bufs.signs = []; bufs.blockers = map.buildings.map(b => b.p); bufs.windows = []; bufs.pieces = [];
  const rows = assignShops(map, b => (sutt && b === sutt.b) || b.lm || b.su);
  // what each building is actually used for (UNC housing list, the registrar's classroom buildings, unchistory.web.unc.edu,
  // the campus map index): the interior is furnished to match — beds, classrooms, labs, stacks, offices, seats, courts…
  const USES = [
    [/Residence Hall|^Old East$|^Old West$|^(Alpha|Beta|Delta|Kappa|Lambda|Phi|Pi|Sigma|Zeta)\b|^St\. Anthony Hall$/, 'dorm'],
    [/^(The Carolina Inn|University of North Carolina Presidents Residence)$/, 'home'],            // hotel rooms / a house: beds
    [/^(Walter Royal Davis Library|House Undergraduate Library|Louis Round Wilson Library)$/, 'library'],
    [/^(UNC Student Stores)$/, 'store'],
    [/^(Venable Hall|W\. Lowry and Susan S\. Caudill Labs|William Rand Kenan Junior Laboratory|Morehead Laboratory|Murray Hall|Chapman Hall)$/, 'lab'],
    [/^Memorial Hall$/, 'memorial'],
    [/^(Gerrard Hall|Historic Playmakers Theater|University Baptist Church|University Methodist Church|Newman Center Church|Newman Activity Center)$/, 'hall'],
    [/^Student Recreation Center$/, 'weights'],
    [/^(Woollen Gymnasium|Fetzer Gymnasium|Carmichael Auditorium|McCaskill Soccer Center|Stalling Evans Sports Medicine Centre)$/, 'gym'],
    [/^(Ackland Art Museum|Morehead Planetarium)$/, 'museum'],
    [/^(Graham Student Union|Campus Y|Love House and Hutchins Forum)$/, 'lounge'],
    [/^(Lenoir Hall|Chase Dining Hall)$/, 'dining'],
    [/^(South Building|Jackson Hall|Bynum Hall|Steele Building|Battle Hall|Vance Hall|Pettigrew Hall|Abernathy Hall|Hickerson House|Henry Owl Building|Evergreen Hall|Whitehead Hall|Hyde Institute for Humanities|Coates Building|ROTC|Kuralt Building|Porthole Building|Sorrel Building|Chapel Hill Courthouse|Franklin Street Post Office)$/, 'office'],
    // classroom halls: Bingham, Caldwell, Carolina, Carroll, Dey, Gardner, Graham Memorial, Greenlaw, Hamilton, Howell, Manning, Murphey,
    // New East, New West, Peabody, Phillips, Sitterson, Brooks, Swain, Hanes, Davie, Alumni, Hill, Kenan Music, Hanes Art, Mary Ann Smith, Curtis…
    [/^(Bingam Hall|Caldwell Hall|Carolina Hall|Carroll Hall|Dey Hall|Gardner Hall|Graham Memorial Hall|Greenlaw Hall|Hamilton Hall|Howell Hall|Manning Hall|Murphey Hall|New East|New West Building|Peabody Hall|Phillips Hall|Sitterson Hall|Brooks Hall|Swain Hall|Hanes Hall|Davie Hall|Davie Hall Annex|Alumni Hall|Hill Hall|Kenan Music Center|Hanes Art Center|Mary Anne Smith Building|Curtis Media Center|Pearson Hall)$/, 'class'],
  ];
  for (const b of map.buildings) {
    const hit = b.n && USES.find(([re]) => re.test(b.n));
    b.use = hit ? hit[1] : b.t === 'dormitory' ? 'dorm' : (b.n && ['university', 'school'].includes(b.t)) ? 'class' : (b.n && b.t === 'yes' && !/Dogs|Metalsmiths|Apparel|Sportswear|Coffee|Shrowd|Parking/.test(b.n)) ? 'office' : null;
  }
  /* unnamed buildings have no use to look up: each takes one from its neighbourhood (a vote of the three nearest buildings that have one,
     unnamed houses counting as homes) so its rooms are furnished instead of left bare: houses among houses and frats, offices downtown
     and on campus, a lounge next to dining halls and stores; an unnamed university building gets classrooms (or offices if it's small) */
  { const HOUSE = /^(house|residential|detached|apartments|dormitory)$/, cen = b => { let x = 0, z = 0; for (const q of b.p) { x += q[0]; z += q[1]; } return [x / b.p.length, z / b.p.length]; };
    const area = P => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(a) / 2; };
    const kind = b => b.use ? b.use : HOUSE.test(b.t || '') ? 'home' : null;
    const known = map.buildings.filter(kind).map(b => [b, cen(b), kind(b)]);
    for (const b of map.buildings) {
      if (b.use || b.n || HOUSE.test(b.t || '') || /^(office|commercial)$/.test(b.t || '') || !/^(yes|university|school|college|building)$/.test(b.t || '')) continue;
      if (/^(university|school|college)$/.test(b.t)) { b.use = area(b.p) >= 300 ? 'class' : 'office'; continue; }
      const [x, z] = cen(b), near = known.map(([q, c, k]) => [Math.hypot(c[0] - x, c[1] - z), k]).filter(q => q[0] < 120).sort((p, q) => p[0] - q[0]).slice(0, 3);
      const vote = {}; for (const [, k] of near) { const v = k === 'dorm' || k === 'home' ? 'home' : k === 'dining' || k === 'lounge' || k === 'store' ? 'lounge' : 'office'; vote[v] = (vote[v] || 0) + 1; }
      let best = near.length ? (near[0][1] === 'dorm' || near[0][1] === 'home' ? 'home' : 'office') : 'office'; for (const v in vote) if (vote[v] >= 2) best = v;
      b.use = best; } }
  let bIdx = 0;
  for (const b of map.buildings) {
    W.reseed?.('bld' + (bIdx++) + (b.n || '') + b.p[0]); // each building draws from its own random sequence
    if (sutt && b === sutt.b) continue; // custom-built in suttons.js
    if (b.lm === 'battle' || b.lm === 'parkpl' || b.lm === 'cemhouse' || b.lm === 'cempav') continue; // cemetery's brick house & pavilion: cemetery.js // custom-built in studycenter.js / parkplace.js
    if (b.t === 'grandstand' && (b.n === 'Grandstands & Pressbox' || b.p.some(q => q[0] > 540 && q[0] < 655 && q[1] > 395 && q[1] < 440))) continue; // Dorrance's stands are built in fields.js
    if (b.n === 'Cobb Parking Deck') continue; // built open, level by level, in cobb.js
    if (b.n === 'Boshamer Stadium' || (b.t === 'stadium' && b.p.some(q => Math.hypot(q[0] - 760, q[1] - 684) < 30)) || (b.t === 'grandstand' && b.p.some(q => Math.hypot(q[0] - 615, q[1] - 735) < 35))) continue; // built in fields2.js
    if (b.lm === 'pergola') continue; // built as a brick-and-timber pergola in southcampus.js
    if (b.t === 'roof') { /* a porch roof / canopy: a thin slab on corner posts, open underneath (not a solid block) */
      const sh = new THREE.Shape(b.p.map(([x, z]) => new THREE.Vector2(x, -z)));
      const cg = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); cg.rotateX(-Math.PI / 2); cg.translate(0, 3.4, 0);
      const cm = new THREE.Mesh(cg, toon(0x8c8f93)); cm.castShadow = cm.receiveShadow = true; scene.add(cm);
      for (const [x, z] of b.p) { const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.4, 8), toon(0xeeeeea)); pm.position.set(x, 1.7, z); pm.castShadow = true; scene.add(pm); addCircle(x, z, 0.14, 3.4); }
      addPoly(b.p, 3.7, { y0: 3.4 });
      continue;
    }
    const wallC = new THREE.Color(b.wallC ? b.wallC : b.lm === 'battle' ? '#f4efe6' : b.t === 'retail' || b.t === 'commercial' ? pick(SHOPS) : ['detached', 'house', 'residential', 'garage', 'shed'].includes(b.t) ? pick(HOUSES) : pick(BRICKS));
    const roofC = new THREE.Color(pick(['#8e9296', '#9a9890', '#868b91', '#a3a199']));
    const brick = !b.paint && b.n === 'Lenoir Hall' || !b.paint && !(b.t === 'retail' || b.t === 'commercial' || ['detached', 'house', 'residential', 'garage', 'shed'].includes(b.t));
    const stone = b === wilsonB && wilsonF;
    bufs.ext = stone ? extS : b.siding ? extW : brick && b.tanBrick ? extT : brick ? extB : extP;
    if (brick && b.tanBrick) wallC.set('#ffffff');
    if (stone) wallC.set('#ffffff');
    // stone cornice at the roofline and belt courses between floors (warm cream on brick, white on painted)
    if (b.h > 3.5) {
      const tc = new THREE.Color(stone ? '#ece6da' : brick ? '#efe4cf' : '#ffffff'), nF = Math.max(1, Math.floor(b.h / 4.3));
      /* one mitred ring per band: corners join cleanly, nothing overlaps, so nothing flickers */
      trim.ring(b.p, b.h - 0.5, b.h + 0.15, 0.8, tc);
      if (brick && !rows.has(b)) for (let f = 1; f < nF; f++) trim.ring(b.p, f * b.h / nF - 0.12, f * b.h / nF + 0.08, 0.5, tc);
      if (polyArea(b.p) > 250) { // rooftop units
        let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
        for (let k = 0; k < 2; k++) { const ox = cx + rand(-3, 3), oz = cz + rand(-3, 3); if (!pointInPoly(ox, oz, b.p)) continue; const r = rand(0.9, 1.5); bufs.roof.block([[ox - r, oz - r * 0.7], [ox + r, oz - r * 0.7], [ox + r, oz + r * 0.7], [ox - r, oz + r * 0.7]], b.h, b.h + rand(0.9, 1.4), new THREE.Color('#b7bcc0')); }
      }
    }
    if (rows.has(b)) {
      for (let i = 0; i < b.p.length; i++) { const [x, z] = b.p[i], [x2, z2] = b.p[(i + 1) % b.p.length]; lines.push(x, b.h, z, x2, b.h, z2, x, 0, z, x, b.h, z); }
      try { buildShopRow(b, rows.get(b), scene, bufs, wallC, roofC); shopsBuilt += rows.get(b).shops.length; continue; } catch (e) { console.warn('shop row failed', b.n, e); }
    }
    const solid = b.solid || b.lm || SOLID_T.has(b.t) || b.h < 4.5 || polyArea(b.p) < 45;
    // outline for the cartoon look
    for (let i = 0; i < b.p.length; i++) { const [x, z] = b.p[i], [x2, z2] = b.p[(i + 1) % b.p.length]; lines.push(x, b.h, z, x2, b.h, z2, x, 0, z, x2, 0, z2, x, 0, z, x, b.h, z); }
    if (solid) {
      const shape = new THREE.Shape(b.p.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: b.h, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      const gc = g.groups.find(q => q.materialIndex === 0), gs = g.groups.find(q => q.materialIndex === 1);
      caps.push(subGeom(g, gc.start, gc.count, roofC));
      const sg = subGeom(g, gs.start, gs.count, wallC), nS = Math.max(1, Math.round(b.h / 3.8)), uvA = sg.attributes.uv;
      for (let k = 0; k < uvA.count; k++) uvA.setY(k, uvA.getY(k) / (b.h / nS)); // one window bay per storey
      (b.blank ? blankB : brick ? sidesB : sides).push(sg);
      addPoly(b.p, b.h, { name: b.n });
      g.dispose();
    } else {
      bufs.wallC = wallC; bufs.roofC = roofC;
      try { buildHollow(b, bufs, b.su ? indoorPlan(b, map.indoor) : null); hollow++; }
      catch (e) { console.warn('interior failed', b.n, e); addPoly(b.p, b.h, { name: b.n }); }
      for (const [gx, gz, nx, nz] of b._gaps || []) for (const s of [1.4, 3.4]) (W.clearZones ||= []).push({ x: gx + nx * s, z: gz + nz * s, r: 2.2 }); // no trees in front of a doorway
      addFootprint(b.p, b.h, { name: b.n, b });
    }
  }
  const sideMesh = new THREE.Mesh(mergeGeoms(sides), toon(0xffffff, { vertexColors: true, map: wtex, noCache: true }));
  const sideMeshB = new THREE.Mesh(mergeGeoms(sidesB.length ? sidesB : sides.slice(0, 1)), toon(0xffffff, { vertexColors: true, map: btex, noCache: true }));
  const capMesh = new THREE.Mesh(mergeGeoms(caps), toon(0xffffff, { vertexColors: true, map: rtex, noCache: true }));
  if (blankB.length) { // plain brick, no windows (walls the user asked to be blank)
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#d8d2c8'; x.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 4; k++) { const v = 205 + ((r * 7 + k * 13) % 5) * 10; x.fillStyle = `rgb(${v},${v - 8},${v - 14})`; x.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
    const bm = new THREE.Mesh(mergeGeoms(blankB), toon(0xffffff, { vertexColors: true, map: t, noCache: true })); bm.castShadow = bm.receiveShadow = true; scene.add(bm); }
  for (const m of [sideMesh, sideMeshB, capMesh]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
  const trimMesh = trim.mesh(toon(0xffffff, { vertexColors: true, roughness: 0.7, noCache: true })); scene.add(trimMesh);
  // interiors: lit evenly (no roof shadow) with a little self-light so rooms aren't gloomy
  const vc = { vertexColors: true, noCache: true }, glow = { ...vc, emissive: 0x161616 };
  const ext = extP.mesh(toon(0xffffff, { ...vc, map: wtex })), extBm = extB.mesh(toon(0xffffff, { ...vc, map: btex })); extBm.receiveShadow = true; scene.add(extBm);
  if (extS.pos.length) { const sm = extS.mesh(toon(0xffffff, { ...vc, map: stex })); sm.receiveShadow = true; scene.add(sm); }
  if (extW.pos.length) { const wm = extW.mesh(toon(0xffffff, { ...vc, map: bayTexture('siding') })); wm.receiveShadow = true; scene.add(wm); }
  if (extT.pos.length) { const tm = extT.mesh(toon(0xffffff, { ...vc, map: bayTexture('tanbrick') })); tm.receiveShadow = true; scene.add(tm); }
  W.wallPieces = bufs.pieces; W.damageWall = damageWall;
  // glass panes: one instanced, see-through mesh; each pane is also a thin collision wall until it is broken
  W._wins = bufs.windows;
  if (bufs.windows.length) {
    /* sash windows: see-through glass divided into panes by white muntins (3 across, 2 rows in each sash) and a meeting rail */
    const paneTex = (() => { const c = document.createElement('canvas'); c.width = 96; c.height = 128; const x = c.getContext('2d');
      x.fillStyle = 'rgba(63,95,120,0.55)'; x.fillRect(0, 0, 96, 128); x.fillStyle = 'rgba(190,215,235,0.18)'; x.fillRect(0, 0, 96, 40);
      x.fillStyle = '#f4f1ea'; for (const cx of [31, 63]) x.fillRect(cx, 0, 3, 128); for (const cy of [31, 95]) x.fillRect(0, cy, 96, 3); x.fillRect(0, 61, 96, 6);
      x.fillRect(0, 0, 96, 3); x.fillRect(0, 125, 96, 3); x.fillRect(0, 0, 3, 128); x.fillRect(93, 0, 3, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
    const n = bufs.windows.length, gm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: paneTex, color: 0xffffff, transparent: true, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false }), n);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), UPv = new THREE.Vector3(0, 1, 0);
    W.glassList = [];
    bufs.windows.forEach((wd, i) => {
      const L = Math.hypot(wd.bx - wd.ax, wd.bz - wd.az), dx = (wd.bx - wd.ax) / L, dz = (wd.bz - wd.az) / L;
      M.compose(V.set((wd.ax + wd.bx) / 2, (wd.y0 + wd.y1) / 2, (wd.az + wd.bz) / 2), Q.setFromAxisAngle(UPv, Math.atan2(-dz, dx)), Sc.set(L, wd.y1 - wd.y0, 1));
      gm.setMatrixAt(i, M);
      const ob = addSeg(wd.ax, wd.az, wd.bx, wd.bz, wd.cy0 ?? wd.y0, wd.y1, 0.06); ob.glass = i; ob.gy0 = wd.y0; ob.gy1 = wd.y1; W.glassList.push(ob);
    });
    gm.renderOrder = 3; gm.frustumCulled = false; scene.add(gm); W.glassMesh = gm; W.paneMat = gm.material;
    // white window frames: a lining around each opening (through the wall's thickness) plus a sill
    const fb = new GeoBuf(), F = new THREE.Color('#f4f1ea');
    const bar = (x0, x1, y0, y1, z0, z1) => fb.block([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, F);
    const fw = 0.06, D = 0.24;
    bar(-0.5, 0.5, -0.5, -0.5 + fw, -D, D); bar(-0.5, 0.5, 0.5 - fw, 0.5, -D, D);           // bottom, top
    bar(-0.5, -0.5 + fw * 0.6, -0.5, 0.5, -D, D); bar(0.5 - fw * 0.6, 0.5, -0.5, 0.5, -D, D); // sides
    bar(-0.56, 0.56, -0.56, -0.5, -0.32, 0.32);                                                // sill
    const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fb.pos, 3)); fgeo.setAttribute('normal', new THREE.Float32BufferAttribute(fb.nor, 3));
    const fm = new THREE.InstancedMesh(fgeo, toon(0xf4f1ea, { roughness: 0.6 }), n); const M2 = new THREE.Matrix4();
    for (let k = 0; k < n; k++) { gm.getMatrixAt(k, M2); fm.setMatrixAt(k, M2); }
    fm.frustumCulled = false; fm.castShadow = false; fm.receiveShadow = true; scene.add(fm); W.frameMesh = fm;
  }
  if (extI.pos.length) { const im = extI.mesh(toon(0xffffff, { ...vc, emissive: 0x161616 })); im.receiveShadow = false; scene.add(im); } // plaster inner faces
  if (wilsonB && wilsonF) buildWilson(scene, wilsonB, wilsonF);
  { const sb = map.buildings.find(q => q.n === 'UNC Student Stores'), pit = map.pois.find(q => q.k === 'pit');
    if (sb && pit) { const SF = storesFacade(sb, [pit.x, pit.z]); if (SF) buildStores(scene, sb, SF); } }
  if (frats && frats['Sigma Nu']) buildSigmaNu(scene, frats['Sigma Nu'].b, frats['Sigma Nu'].F, bufs.windows);
  if (frats) for (const [n, st] of Object.entries(FRAT_STYLES)) if (frats[n]) try { const F = frats[n].F; (W.fratFronts ||= {})[n] = [F.mx, F.mz, F.nx, F.nz]; buildFratHouse(scene, frats[n].b, frats[n].F, bufs.windows, st, { addRealWindow, hipRoofPoly }); } catch (e) { console.warn('frat', n, e); }
  if (shelter) try { let rp = null, bd = 1e9; const [mx, mz] = [(shelter.A[0] + shelter.B[0]) / 2, (shelter.A[1] + shelter.B[1]) / 2];
    for (const r of map.roads) if (r.n === 'South Columbia Street') for (const q of r.p) { const d = Math.hypot(q[0] - mx, q[1] - mz); if (d < bd) { bd = d; rp = q; } }
    buildBusShelter(scene, shelter.A, shelter.B, rp || [mx - 10, mz]); } catch (e) { console.warn('bus shelter', e); }
  { const lb = map.buildings.find(q => q.n === 'Lenoir Hall'), pit = map.pois.find(q => q.k === 'pit');
    if (lb && pit) { const LF = storesFacade(lb, [pit.x, pit.z]); if (LF) buildLenoir(scene, lb, LF); } }
  // big brass chandeliers in Wilson's reading hall
  for (const c of bufs.chandeliers || []) {
    const g = new THREE.Group(), brass = toon(0xc9a227, { metalness: 0.4, roughness: 0.4 }), glow = new THREE.MeshBasicMaterial({ color: 0xfff1c4 });
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, c.top - c.y, 6), brass); chain.position.y = (c.top - c.y) / 2; g.add(chain);
    for (const [r, y, n] of [[1.6, 0, 12], [1.0, 0.7, 8], [0.5, 1.3, 6]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 6, 28), brass); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.12, 8), brass); cup.position.set(cx, y + 0.08, cz); g.add(cup);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow); bulb.scale.y = 1.6; bulb.position.set(cx, y + 0.26, cz); g.add(bulb); }
    }
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), brass); boss.position.y = -0.25; g.add(boss);
    g.position.set(c.x, c.y, c.z); scene.add(g);
  }
  const inner = [bufs.int.mesh(toon(0xffffff, glow)), bufs.floor.mesh(toon(0xffffff, glow)), bufs.ceil.mesh(toon(0xffffff, { ...vc, side: THREE.DoubleSide, emissive: 0x2a2a2a })),
    bufs.stairs.mesh(toon(0xffffff, { ...glow, side: THREE.DoubleSide })), bufs.furn.mesh(toon(0xffffff, { ...glow, side: THREE.DoubleSide }))];
  ext.receiveShadow = true; inner.forEach(m => { m.receiveShadow = false; m.castShadow = false; }); /* interiors don't cast sun shadows: the shell does */
  W.furnChunks = inner[4].userData.chunks || [];
  { const rm = bufs.roof.mesh(toon(0xffffff, { ...vc, map: rtex })); scene.add(ext, rm, ...inner); }
  // carved-stone entryways at named buildings' doors: columns, name band, fanlight, pediment (all merged)
  const entS = new GeoBuf(), entF = new GeoBuf(), entG = new GeoBuf(), nameTex = new Map(), stoneC = new THREE.Color('#e9e1d0'), whiteC = new THREE.Color('#fbfaf6');
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
  const put = (buf, geo, col, lx, ly, lz, frame) => { geo.applyMatrix4(new THREE.Matrix4().makeTranslation(lx, ly, lz)); geo.applyMatrix4(frame); buf.addGeometry(geo, col); geo.dispose(); };
  const tri = (() => { const s = new THREE.Shape([new THREE.Vector2(-1.8, 0), new THREE.Vector2(1.8, 0), new THREE.Vector2(0, 0.8)]); return () => { const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false }); g.translate(0, 0, -0.18); return g; }; })();
  hangPaintings(scene, bufs.art);
  W.signs = bufs.signs; const namedPlain = new Set();
  for (const sg of bufs.signs) {
    if (!sg.use && sg.n === 'Louis Round Wilson Library') { /* Wilson has its own columned front; no generic glass doors */ }
    else if (!sg.use) { // regular door: plain frame, glass double doors, no carved name
      const frame = M4.clone().compose(V.set(sg.x - sg.nx * 0.02, 0, sg.z - sg.nz * 0.02), Q.setFromAxisAngle(UP, Math.atan2(sg.nx, sg.nz)), S1);
      const darkC = new THREE.Color('#3c4248'), glassC = new THREE.Color('#9fc4dc');
      // the frame lines the edges of the 2.8 m wall opening: nothing (no sidelights, no glass) stands in the doorway itself
      for (const s of [-1, 1]) put(entS, new THREE.BoxGeometry(0.12, 3.0, 0.14), darkC, s * 1.42, 1.5, 0.05, frame);
      put(entS, new THREE.BoxGeometry(2.96, 0.16, 0.14), darkC, 0, 2.92, 0.05, frame); // top bar meets the brick lintel (the opening is 3.0 m tall): no gap above it
      void glassC;
      put(entS, new THREE.BoxGeometry(3.0, 0.1, 0.8), new THREE.Color('#bdb8ae'), 0, 0.05, 0.45, frame);  // step
      if (sg.n && sg.n !== 'UNC Student Stores' && sg.n !== 'Franklin Street Post Office') { /* the post office has its carved frieze instead */ // engraved name band over every door of the building
        // the engraved stone name band (same lettering as the carved entries), set over the door frame
        const nm = sg.n.replace('Louis Round ', '').replace('Walter Royal ', '').toUpperCase();
        if (!nameTex.has('p:' + nm)) nameTex.set('p:' + nm, engraved(nm));
        const bw = Math.min(6, Math.max(2.8, 0.9 + nm.length * 0.17));
        put(entS, new THREE.BoxGeometry(bw + 0.2, 0.66, 0.18), stoneC, 0, 3.45, 0.07, frame);
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(bw, 0.56), new THREE.MeshBasicMaterial({ map: nameTex.get('p:' + nm) }));
        const pos = new THREE.Vector3(0, 3.45, 0.165).applyMatrix4(frame); pm.position.copy(pos); pm.rotation.y = Math.atan2(sg.nx, sg.nz); scene.add(pm);
      }
      continue;
    }
    const name = sg.n.replace('Louis Round ', '').replace('Walter Royal ', '').replace(' Residence Hall', '').replace(' Hall', '').toUpperCase();
    const frame = M4.clone().compose(V.set(sg.x - sg.nx * 0.02, 0, sg.z - sg.nz * 0.02), Q.setFromAxisAngle(UP, Math.atan2(sg.nx, sg.nz)), S1);
    for (const s of [-1, 1]) {
      // columns stand just outside the 2.8 m opening, the white frame lines its edge: the doorway itself is wide open
      put(entS, new THREE.CylinderGeometry(0.17, 0.19, 2.9, 14), stoneC, s * 1.66, 1.75, 0.12, frame);      // column
      put(entS, new THREE.BoxGeometry(0.52, 0.3, 0.42), stoneC, s * 1.66, 0.15, 0.12, frame);                // base
      put(entS, new THREE.BoxGeometry(0.56, 0.32, 0.44), stoneC, s * 1.66, 3.36, 0.12, frame);               // capital
      put(entS, new THREE.BoxGeometry(0.1, 2.42, 0.12), whiteC, s * 1.42, 1.21, 0.06, frame);                // white door frame
    }
    put(entS, new THREE.BoxGeometry(2.94, 0.1, 0.12), whiteC, 0, 2.42, 0.06, frame);                          // transom bar
    put(entS, new THREE.BoxGeometry(3.1, 0.58, 0.2), stoneC, 0, 2.76, 0.1, frame);                            // name band
    put(entS, new THREE.TorusGeometry(1.08, 0.13, 6, 24, Math.PI), stoneC, 0, 3.05, 0.12, frame);            // arch around the fanlight
    put(entS, new THREE.BoxGeometry(0.26, 0.4, 0.3), stoneC, 0, 4.15, 0.14, frame);                           // keystone
    put(entS, new THREE.BoxGeometry(4.3, 0.2, 0.5), stoneC, 0, 4.42, 0.15, frame);                            // cornice (wider: the columns moved out)
    put(entS, tri(), stoneC, 0, 4.52, 0.15, frame);                                                           // pediment
    put(entS, new THREE.BoxGeometry(3.0, 0.12, 0.8), new THREE.Color('#cfc7b5'), 0, 0.06, 0.5, frame);       // step
    put(entF, new THREE.CircleGeometry(0.98, 24, 0, Math.PI), whiteC, 0, 3.05, 0.04, frame);                  // fanlight
    if (!nameTex.has(name)) nameTex.set(name, engraved(name));
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.42), new THREE.MeshBasicMaterial({ map: nameTex.get(name) }));
    nm.position.set(0, 2.76, 0.205).applyMatrix4(frame); nm.rotation.y = Math.atan2(sg.nx, sg.nz); scene.add(nm);
  }
  if (entG.pos.length) { const gm = entG.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.3, depthWrite: false })); gm.renderOrder = 2; scene.add(gm); }
  if (entS.pos.length) {
    const sm = entS.mesh(toon(0xffffff, { vertexColors: true, roughness: 0.8, noCache: true })); scene.add(sm);
    const fm = entF.mesh(new THREE.MeshStandardMaterial({ map: fanlightTex(), roughness: 0.3, side: THREE.DoubleSide })); fm.castShadow = false; scene.add(fm);
  }
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));

  W.reseed?.('roof chests');
  { // a few chests up on flat roofs (big, tall-ish non-house buildings), a reward for building up or gliding in
    const HOUSE = new Set(['detached', 'house', 'residential', 'garage', 'shed', 'church']);
    const cand = map.buildings.filter(b => b.h >= 6 && b.h <= 16 && !HOUSE.has(b.t) && polyArea(b.p) > 220 && !b.lm && !b.corner).sort(() => Math.random() - 0.5);
    let n = 0; for (const b of cand) { if (n >= 8) break; let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
      if (!pointInPoly(cx, cz, b.p)) continue; W.spots.push({ x: cx, y: b.h + 0.02, z: cz, level: 9, bid: b, chest: true, roof: true }); n++; }
    W.roofChests = n; }
  console.log('buildings', map.buildings.length, 'hollow', hollow, 'shops', shopsBuilt, 'in', rows.size, 'buildings', 'rooms', W.spots.length);
}

function shadowy(o) { o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = !m.userData.noRecv; } }); return o; }
const WHITE = 0xf7f5ef, BRICK = 0xb5543c;

function bellTower(p) {
  // Morehead-Patterson Bell Tower, from the photo: arcaded stone-and-brick pavilion with a balustrade roof and wide steps,
  // tall brick shaft with paired small windows and clocks, stone belfry with arches + corner urns, round colonnade, slate cone.
  const g = new THREE.Group(), STONE = 0xe6dccb, STONE2 = 0xd3c8b4, BR = 0xa8604a, SLATE = 0x8fa39a;
  const box = (w, h, d, c, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c)); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  const cyl = (r0, r1, h, c, x, y, z, seg = 12) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), toon(c)); m.position.set(x, y, z); g.add(m); return m; };
  const S = 6.2, PH = 5.4;              // pavilion half-size and height
  const TR = 0.448, SX = 1.12, SY = 1.22; // square to South Road, a little bigger and taller than life
  const toW = (u, v) => [p.x + (u * Math.cos(TR) + v * Math.sin(TR)) * SX, p.z + (-u * Math.sin(TR) + v * Math.cos(TR)) * SX];
  const lrect = (u0, v0, u1, v1) => [toW(u0, v0), toW(u1, v0), toW(u1, v1), toW(u0, v1)];
  // a square frame of four boxes (outer half-size, inner half-size): used wherever a slab would otherwise close off the shaft
  const ringBox = (ho, hi, h, c, y) => { box(2 * ho, h, ho - hi, c, 0, y, (ho + hi) / 2); box(2 * ho, h, ho - hi, c, 0, y, -(ho + hi) / 2); box(ho - hi, h, 2 * hi, c, (ho + hi) / 2, y, 0); box(ho - hi, h, 2 * hi, c, -(ho + hi) / 2, y, 0); };
  // steps all round, rebuilt: three tiers that never overlap or share a face with anything (two rings of four boxes and a
  // solid top platform), each a distinct shade, and the platform top (0.5) sits just below the arch sills (0.53)
  const TOPP = 0.5, SILL = 0.53;
  { const tiers = [[S + 1.6, S + 1.1, 0.17, 0xd6d0c3], [S + 1.1, S + 0.6, 0.34, 0xcec7b8]];
    for (const [ho, hi, h, c] of tiers) { ringBox(ho, hi, h, c, h / 2); addPoly(lrect(-ho, -ho, ho, ho), h * SY); }
    box(2 * (S + 0.6), TOPP, 2 * (S + 0.6), 0xc8c1b2, 0, TOPP / 2, 0); addPoly(lrect(-(S + 0.6), -(S + 0.6), S + 0.6, S + 0.6), TOPP * SY);
    for (const [ho, h] of [[S + 1.6, 0.17], [S + 1.1, 0.34], [S + 0.6, TOPP]]) ringBox(ho + 0.03, ho - 0.06, 0.05, 0xeae5da, h - 0.01); } // pale stone nosing on each step edge (sits proud, no shared faces)
  // pavilion: each face is a brick wall with three arched openings, stone pilasters and archivolts
  const arch = (w, h) => { const s = new THREE.Path(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s; };
  for (let f = 0; f < 4; f++) {
    const ry = f * Math.PI / 2, nx = Math.sin(ry), nz = Math.cos(ry);
    const sh = new THREE.Shape(); sh.moveTo(-S, 0); sh.lineTo(S, 0); sh.lineTo(S, PH - 1.1); sh.lineTo(-S, PH - 1.1); sh.lineTo(-S, 0);
    for (const u of [-3.6, 0, 3.6]) { const h = arch(2.3, 3.6); h.getPoints(16).forEach(() => {}); const hp = new THREE.Path(arch(2.3, 3.6).getPoints(20).map(v => new THREE.Vector2(v.x + u, v.y + SILL))); sh.holes.push(hp); }
    const wg = new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: false, curveSegments: 16 }); wg.translate(0, 0, -0.35);
    const wm = new THREE.Mesh(wg, toon(BR)); wm.position.set(nx * (S - 0.35), 0, nz * (S - 0.35)); wm.rotation.y = ry; g.add(wm);
    // archivolts + pilasters + medallions (stone)
    for (const u of [-3.6, 0, 3.6]) {
      const ring = new THREE.Shape(); ring.absarc(0, 0, 1.45, 0, Math.PI, false); ring.lineTo(-1.15, 0); ring.absarc(0, 0, 1.15, Math.PI, 0, true); ring.lineTo(1.45, 0);
      const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.12, bevelEnabled: false, curveSegments: 14 });
      const rm = new THREE.Mesh(rg, toon(STONE)); rm.position.set(nx * (S + 0.01) + Math.cos(ry) * u, SILL + 3.6 - 1.15, nz * (S + 0.01) - Math.sin(ry) * u); rm.rotation.y = ry; g.add(rm);
      for (const sd of [-1, 1]) { const px = u + sd * 1.3; const pm = box(0.3, 3.0, 0.14, STONE, nx * (S + 0.02) + Math.cos(ry) * px, TOPP + 1.5, nz * (S + 0.02) - Math.sin(ry) * px, ry); }
      const med = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), toon(STONE)); med.position.set(nx * (S + 0.04) + Math.cos(ry) * (u + 1.8), 3.75, nz * (S + 0.04) - Math.sin(ry) * (u + 1.8)); med.rotation.y = ry; g.add(med);
    }
    for (const u of [-5.4, -1.8, 1.8, 5.4]) box(0.5, PH - 1.1 - TOPP, 0.2, STONE, nx * (S + 0.05) + Math.cos(ry) * u, TOPP + (PH - 1.1 - TOPP) / 2, nz * (S + 0.05) - Math.sin(ry) * u, ry); // pilasters
    // collision: the piers between the arches
    for (const u of [-5.5, -1.8, 1.8, 5.5]) { const cu = nx * (S - 0.35) + Math.cos(ry) * u, cv = nz * (S - 0.35) - Math.sin(ry) * u, hw = 0.55;
      addPoly(lrect(cu - hw, cv - hw, cu + hw, cv + hw), (PH - 1.1) * SY); }
  }
  // entablature, cornice and roof balustrade of the pavilion
  ringBox(S + 0.15, 2.7, 0.75, STONE, PH - 0.72); /* inner edge buried in the shaft wall: no stone strip fighting the wall inside */
  ringBox(S + 0.4, 2.7, 0.3, STONE2, PH - 0.2);
  const balustrade = (half, y, h = 0.9) => {
    for (let f = 0; f < 4; f++) { const ry = f * Math.PI / 2, nx = Math.sin(ry), nz = Math.cos(ry);
      box(2 * half, 0.16, 0.34, STONE, nx * half, y + h, nz * half, ry); box(2 * half, 0.14, 0.3, STONE, nx * half, y + 0.07, nz * half, ry);
      for (let u = -half + 0.25; u <= half - 0.2; u += 0.42) cyl(0.08, 0.11, h - 0.2, STONE, nx * half + Math.cos(ry) * u, y + h / 2 + 0.02, nz * half - Math.sin(ry) * u, 6);
      for (const u of [-half, 0, half]) box(0.36, h + 0.1, 0.36, STONE, nx * half + Math.cos(ry) * u, y + h / 2, nz * half - Math.sin(ry) * u, ry);
    }
  };
  balustrade(S + 0.2, PH);
  // inner core room under the shaft (closed doors)
  // the core room under the shaft is hollow now, with an open doorway on one side and stairs inside up to the belfry
  const brD = toon(BR, { noCache: true }), lin = toon(0xc4bfb5, { emissive: 0x2a2a2a, noCache: true }); /* brick outside; inside, a pale plaster liner (no brown) */ // a little self-light so the inside of the shaft isn't pitch dark
  { const cb = (wd, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(wd, h, d), lin); m.position.set(x, y, z); m.userData.noRecv = true; g.add(m); }; /* enclosed: lit by its own glow, no noisy sun shadows */
    const ch = PH - 1.1 - TOPP, cy0 = TOPP + 0.002; cb(5.6, ch, 0.3, 0, cy0 + ch / 2, -2.75); cb(0.3, ch, 5.6, -2.75, cy0 + ch / 2, 0); cb(0.3, ch, 5.6, 2.75, cy0 + ch / 2, 0);
    { const lm = (wd, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(wd, h, d), lin); m.position.set(x, y, z); m.userData.noRecv = true; g.add(m); }; lm(5.0, ch, 0.02, 0, cy0 + ch / 2, -2.59); lm(0.02, ch, 5.0, -2.59, cy0 + ch / 2, 0); lm(0.02, ch, 5.0, 2.59, cy0 + ch / 2, 0); lm(1.6, ch, 0.02, -1.8, cy0 + ch / 2, 2.59); lm(1.6, ch, 0.02, 1.8, cy0 + ch / 2, 2.59);
    } // pale walls; the floor is the platform itself
    cb(2.0, ch, 0.3, -1.8, cy0 + ch / 2, 2.75); cb(2.0, ch, 0.3, 1.8, cy0 + ch / 2, 2.75); cb(1.6, ch - 2.7, 0.3, 0, cy0 + 2.7 + (ch - 2.7) / 2, 2.75);
    for (let f = 1; f < 4; f++) { const ry = f * Math.PI / 2; box(1.3, 2.4, 0.06, 0x6b7177, Math.sin(ry) * 2.96, TOPP + 1.25, Math.cos(ry) * 2.96, ry); } }
  // the shaft
  const W2 = 2.8, T0 = PH, T1 = 32.5;
  { const sw = (wd, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(wd, T1 - T0 + 1.2, d), brD); m.position.set(x, (T0 + T1) / 2 - 0.6, z); m.userData.noRecv = true; g.add(m); };
    sw(2 * W2, 0.3, 0, W2 - 0.15); sw(2 * W2, 0.3, 0, -(W2 - 0.15)); sw(0.3, 2 * W2 - 0.6, W2 - 0.15, 0); sw(0.3, 2 * W2 - 0.6, -(W2 - 0.15), 0);
    const ln = (wd, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(wd, T1 - T0 + 1.2, d), lin); m.position.set(x, (T0 + T1) / 2 - 0.6, z); m.userData.noRecv = true; g.add(m); };
    const I = W2 - 0.25; ln(2 * I + 0.06, 0.12, 0, I); ln(2 * I + 0.06, 0.12, 0, -I); ln(0.12, 2 * I + 0.06, I, 0); ln(0.12, 2 * I + 0.06, -I, 0); } /* thick enough to cover the shaft walls' brick underside where they sit on the core room */ // hollow: nothing inside but the stairs
  for (let f = 0; f < 4; f++) { const ry = f * Math.PI / 2, nx = Math.sin(ry), nz = Math.cos(ry);
    for (const y of [10.5, 16.5, 22.5]) for (const u of [-0.75, 0.75]) {
      box(0.5, 0.85, 0.08, STONE, nx * (W2 + 0.02) + Math.cos(ry) * u, y, nz * (W2 + 0.02) - Math.sin(ry) * u, ry);
      box(0.34, 0.66, 0.06, 0x2c3e50, nx * (W2 + 0.05) + Math.cos(ry) * u, y, nz * (W2 + 0.05) - Math.sin(ry) * u, ry);
    }
    // clock with a stone surround
    const sur = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28), toon(STONE2)); sur.position.set(nx * (W2 + 0.03), 28.6, nz * (W2 + 0.03)); sur.rotation.y = ry; g.add(sur);
    const c = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), new THREE.MeshBasicMaterial({ map: clockTex() })); c.position.set(nx * (W2 + 0.06), 28.6, nz * (W2 + 0.06)); c.rotation.y = ry; g.add(c);
  }
  // belfry: stone stage with an arched opening each side, small side openings, bells inside
  ringBox(W2 + 0.45, W2, 0.45, STONE, T1 + 0.225); // top flush with the belfry floor: one level ledge to walk out on
  const B0 = T1 + 0.45, B1 = B0 + 5.6;
  for (let f = 0; f < 4; f++) {
    const ry = f * Math.PI / 2, nx = Math.sin(ry), nz = Math.cos(ry);
    // the arch and the two side slots run all the way down to the floor, so nothing blocks the view out
    const sh = new THREE.Shape(), HB = B1 - B0; sh.moveTo(-W2, 0); sh.lineTo(-2.38, 0); sh.lineTo(-2.38, 3.6); sh.lineTo(-1.72, 3.6); sh.lineTo(-1.72, 0); sh.lineTo(-0.8, 0);
    sh.lineTo(-0.8, 4.0); sh.absarc(0, 4.0, 0.8, Math.PI, 0, true); sh.lineTo(0.8, 0); sh.lineTo(1.72, 0); sh.lineTo(1.72, 3.6); sh.lineTo(2.38, 3.6); sh.lineTo(2.38, 0);
    sh.lineTo(W2, 0); sh.lineTo(W2, HB); sh.lineTo(-W2, HB); sh.lineTo(-W2, 0);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false, curveSegments: 14 }); fg.translate(0, 0, -0.25);
    const fm = new THREE.Mesh(fg, toon(STONE)); fm.position.set(nx * (W2 - 0.25), B0, nz * (W2 - 0.25)); fm.rotation.y = ry; g.add(fm);
    for (const u of [-1.15, 1.15]) box(0.22, 4.4, 0.12, STONE2, nx * (W2 + 0.02) + Math.cos(ry) * u, B0 + 2.2, nz * (W2 + 0.02) - Math.sin(ry) * u, ry);
  }
  box(2 * W2 + 0.5, 0.5, 2 * W2 + 0.5, STONE, 0, B1 + 0.25, 0);
  balustrade(W2 + 0.15, B1 + 0.5, 0.75);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { cyl(0.16, 0.22, 0.4, STONE, sx * (W2 + 0.15), B1 + 1.45, sz * (W2 + 0.15), 8);
    const urn = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), toon(STONE)); urn.scale.y = 1.35; urn.position.set(sx * (W2 + 0.15), B1 + 1.9, sz * (W2 + 0.15)); g.add(urn); }
  // round brick drum, ring of columns, entablature, slate cone and finial
  const D0 = B1 + 0.5; cyl(2.0, 2.15, 2.2, BR, 0, D0 + 1.1, 0, 20); cyl(2.25, 2.25, 0.3, STONE, 0, D0 + 2.3, 0, 20);
  const C0 = D0 + 2.45;
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; cyl(0.17, 0.2, 3.6, STONE, Math.cos(a) * 1.85, C0 + 1.8, Math.sin(a) * 1.85, 8);
    box(0.42, 0.22, 0.42, STONE, Math.cos(a) * 1.85, C0 + 3.7, Math.sin(a) * 1.85); }
  cyl(1.35, 1.35, 3.6, 0x2f3a33, 0, C0 + 1.8, 0, 14);
  cyl(2.35, 2.2, 0.55, STONE, 0, C0 + 4.0, 0, 22); cyl(2.6, 2.6, 0.25, STONE2, 0, C0 + 4.4, 0, 22);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.45, 9.5, 22), toon(SLATE)); cone.position.y = C0 + 4.5 + 4.75; g.add(cone);
  cyl(0.12, 0.2, 0.7, 0x4f7a6a, 0, C0 + 14.2, 0, 8);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), toon(0x4f7a6a)); ball.position.y = C0 + 14.65; g.add(ball);
  // square to South Road and the walks around it (as in the aerial), and a little bigger and taller than before
  g.position.set(p.x, 0, p.z); g.rotation.y = TR; g.scale.set(SX, SY, SX);
  const sq = r => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([u, v]) => [p.x + (u * Math.cos(TR) + v * Math.sin(TR)) * SX, p.z + (-u * Math.sin(TR) + v * Math.cos(TR)) * SX]);

  // collision: the shaft is a hollow brick box (doorway on the +z side), the pavilion roof is a ring you can stand on,
  // a square spiral of stair flights climbs the inside to the belfry floor, where a Rare sniper waits
  const TOP = (T1 + 0.45) * SY, WR = W2;
  const wseg = (a, b, y0, y1) => { const A = toW(...a), B = toW(...b); addSeg(A[0], A[1], B[0], B[1], y0, y1, 0.2); };
  wseg([-WR, -WR], [WR, -WR], 0, TOP); wseg([WR, -WR], [WR, WR], 0, TOP); wseg([-WR, WR], [-WR, -WR], 0, TOP);
  wseg([-WR, WR], [-0.8, WR], 0, TOP); wseg([0.8, WR], [WR, WR], 0, TOP); wseg([-0.8, WR], [0.8, WR], 3.2 * SY, TOP);
  // belfry: only the brick piers between the openings are solid, so you can walk straight out of any arch or slot onto the ledge
  for (let f = 0; f < 4; f++) { const ry = f * Math.PI / 2, nx = Math.sin(ry), nz = Math.cos(ry), lx = Math.cos(ry), lz = -Math.sin(ry);
    for (const [u0, u1] of [[-WR, -2.38], [-1.72, -0.8], [0.8, 1.72], [2.38, WR]]) wseg([nx * WR + lx * u0, nz * WR + lz * u0], [nx * WR + lx * u1, nz * WR + lz * u1], TOP, TOP + 5.6 * SY); }
  addSlab(sq(W2 + 0.45), [sq(W2)], TOP); // the stone ledge round the outside of the belfry
  { const R = S + 0.4, y0 = (PH - 1.2) * SY, H2 = PH * SY; // pavilion roof as four slabs round the shaft
    for (const rc of [[-R, -R, R, -WR], [-R, WR, R, R], [-R, -WR, -WR, WR], [WR, -WR, R, WR]]) addPoly([toW(rc[0], rc[1]), toW(rc[2], rc[1]), toW(rc[2], rc[3]), toW(rc[0], rc[3])], H2, { y0 }); }
  const a = WR - 0.42, wd = 1.15, len = 2 * a - 2 * wd, rise = 1.6, sides = [[[-a + wd, -a], [1, 0], [0, 1]], [[a, -a + wd], [0, 1], [-1, 0]], [[a - wd, a], [-1, 0], [0, -1]], [[-a, a - wd], [0, -1], [1, 0]]];
  const stepM = toon(0xb9c0c7, { emissive: 0x2c3036, noCache: true }), BASE = 0.54 * SY; let y = BASE, k = 0, last = null;
  while (y < TOP - 0.01) {
    const [o, u, v] = sides[k % 4], y1 = Math.min(TOP, y + rise), O = toW(o[0], o[1]), U = toW(o[0] + u[0], o[1] + u[1]), V = toW(o[0] + v[0], o[1] + v[1]);
    const ux = (U[0] - O[0]) / SX, uz = (U[1] - O[1]) / SX, vx = (V[0] - O[0]) / SX, vz = (V[1] - O[1]) / SX;
    addStair({ ox: O[0], oz: O[1], ux, uz, vx, vz, len: len * SX, wid: wd * SX, y0: y, y1 });
    const n = 8; for (let s = 0; s < n; s++) { const t0 = s / n, sy = y + (y1 - y) * (s + 1) / n;
      const st = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stepM); st.userData.noRecv = true; const cu = o[0] + u[0] * len * (t0 + 0.5 / n) + v[0] * wd / 2; const cv = o[1] + u[1] * len * (t0 + 0.5 / n) + v[1] * wd / 2;
      st.scale.set(Math.abs(u[0]) * len / n + Math.abs(v[0]) * wd, 0.18 / SY, Math.abs(u[1]) * len / n + Math.abs(v[1]) * wd); st.position.set(cu, sy / SY - 0.09 / SY, cv); g.add(st); }
    // corner landing at the end of the flight
    const e = [o[0] + u[0] * len, o[1] + u[1] * len], L0 = [e[0], e[1]], L1 = [e[0] + u[0] * wd + v[0] * wd, e[1] + u[1] * wd + v[1] * wd];
    const lp = [toW(Math.min(L0[0], L1[0]), Math.min(L0[1], L1[1])), toW(Math.max(L0[0], L1[0]), Math.min(L0[1], L1[1])), toW(Math.max(L0[0], L1[0]), Math.max(L0[1], L1[1])), toW(Math.min(L0[0], L1[0]), Math.max(L0[1], L1[1]))];
    if (y1 < TOP - 0.01) addSlab(lp, [], y1);
    if (y1 < TOP - 0.01) { const lm = new THREE.Mesh(new THREE.BoxGeometry(wd, 0.18 / SY, wd), stepM); lm.position.set((L0[0] + L1[0]) / 2, y1 / SY - 0.09 / SY, (L0[1] + L1[1]) / 2); g.add(lm); }
    last = [o, u, v]; y = y1; k++;
  }
  { // belfry floor at the top of the climb, open over the last flight
    const [o, u, v] = last, c0 = [o[0], o[1]], c1 = [o[0] + u[0] * len + v[0] * wd, o[1] + u[1] * len + v[1] * wd];
    const hole = [toW(Math.min(c0[0], c1[0]), Math.min(c0[1], c1[1])), toW(Math.max(c0[0], c1[0]), Math.min(c0[1], c1[1])), toW(Math.max(c0[0], c1[0]), Math.max(c0[1], c1[1])), toW(Math.min(c0[0], c1[0]), Math.max(c0[1], c1[1]))];
    addSlab(sq(W2), [hole], TOP);
    // matching visible floor, flush with where you stand, with the same opening over the last flight
    const fs = new THREE.Shape([[-W2, W2], [W2, W2], [W2, -W2], [-W2, -W2]].map(([x, y]) => new THREE.Vector2(x, y)));
    const hu0 = Math.min(c0[0], c1[0]), hu1 = Math.max(c0[0], c1[0]), hv0 = Math.min(c0[1], c1[1]), hv1 = Math.max(c0[1], c1[1]);
    fs.holes.push(new THREE.Path([[hu0, -hv0], [hu0, -hv1], [hu1, -hv1], [hu1, -hv0]].map(([x, y]) => new THREE.Vector2(x, y))));
    const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.2, bevelEnabled: false }); fg.rotateX(-Math.PI / 2); // shape y -> -z
    const fm = new THREE.Mesh(fg, toon(0x3a3028)); fm.position.y = B0 - 0.2; g.add(fm); }
  W.bellTop = { x: p.x, y: TOP + 0.05, z: p.z };
  // inside-the-shaft test for the camera (local u/v in the tower's frame)
  W.bellIn = (x, z, y) => { const dx = (x - p.x) / SX, dz = (z - p.z) / SX, u = dx * Math.cos(TR) - dz * Math.sin(TR), v = dx * Math.sin(TR) + dz * Math.cos(TR); return y < TOP - 0.3 && Math.abs(u) < W2 - 0.25 && Math.abs(v) < W2 - 0.25; };
  W.bellClamp = (c, lim) => { const dx = (c.x - p.x) / SX, dz = (c.z - p.z) / SX; let u = dx * Math.cos(TR) - dz * Math.sin(TR), v = dx * Math.sin(TR) + dz * Math.cos(TR); u = Math.max(-lim, Math.min(lim, u)); v = Math.max(-lim, Math.min(lim, v)); const q = toW(u, v); c.x = q[0]; c.z = q[1]; }; // a Rare sniper spawns up here every match
  return shadowy(g);
}
function clockTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.strokeStyle = '#13294b'; x.lineWidth = 6; x.stroke();
  x.lineCap = 'round'; x.beginPath(); x.moveTo(64, 64); x.lineTo(64, 24); x.moveTo(64, 64); x.lineTo(92, 74); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// the Old Well's look on its own (no collision): used by the well itself and by the classroom paintings
// classroom paintings: one textured quad per frame, facing into the room
function hangPaintings(scene, list) {
  if (!list.length) { W.paintings = 0; return; }
  const mats = new Map(), mat = (k, poster) => { const key = (poster ? 'p:' : '') + k; if (!mats.has(key)) mats.set(key, toon(0xffffff, { map: poster ? posterTexture(k) : paintingTexture(k), noCache: true })); return mats.get(key); };
  const wins = W._wins || [], segD = (px, pz, s) => { const dx = s.bx - s.ax, dz = s.bz - s.az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / L2)); return Math.hypot(px - s.ax - dx * t, pz - s.az - dz * t); };
  const frameM = toon(0x4a3424); let hung = 0, posters = 0;
  list.forEach((p, n) => { let [A, B] = [p.a, p.b];
    // never over a window: sample along the frame and skip the spot if any window opening is right there
    if (wins.some(s => s.y1 > p.y0 - 0.1 && s.y0 < p.y1 + 0.1 && [0, 0.25, 0.5, 0.75, 1].some(t => segD(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, s) < 0.9))) return;
    if (p.k === 'poster') { if (posters >= 40) return; posters++; } else { if (hung >= 30) return; hung++; } const dx = B[0] - A[0], dz = B[1] - A[1]; // normal of A->B x up is (-dz, dx); flip so the picture faces inward
    if (-dz * (p.ins[0] - A[0]) + dx * (p.ins[1] - A[1]) < 0) [A, B] = [B, A];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([A[0], p.y0, A[1], B[0], p.y0, B[1], B[0], p.y1, B[1], A[0], p.y1, A[1]], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const poster = p.k === 'poster', k = poster ? POSTERS[(Math.random() * POSTERS.length) | 0] : PAINTINGS[(Math.random() * PAINTINGS.length) | 0], m = new THREE.Mesh(g, mat(k, poster)); m.receiveShadow = true; m.userData.painting = (poster ? 'poster:' : '') + k; scene.add(m);
    if (poster) return; // posters are taped flat to the wall: no frame
    // a thin dark backing board behind the canvas gives the frame some depth
    const nx = -(B[1] - A[1]), nz = B[0] - A[0], nl = Math.hypot(nx, nz), bw = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.06, p.y1 - p.y0 + 0.06, 0.06), frameM); bk.position.set((A[0] + B[0]) / 2 - nx / nl * 0.035, (p.y0 + p.y1) / 2, (A[1] + B[1]) / 2 - nz / nl * 0.035); bk.rotation.y = Math.atan2(nx, nz); scene.add(bk); });
  W.paintings = hung; W.posters = posters;
  disposeArt();
}
export function oldWellModel() {
  const g = new THREE.Group();
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.5, 24), toon(0xd8d2c4)); plat.position.y = 0.25; g.add(plat);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 3.6, 10), toon(WHITE)); c.position.set(Math.cos(a) * 4.2, 2.3, Math.sin(a) * 4.2); g.add(c); }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.8, 24, 1, true), toon(WHITE, { side: THREE.DoubleSide })); ring.position.y = 4.5; g.add(ring);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.15, 24), toon(WHITE)); lid.position.y = 4.85; g.add(lid);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.9, 16), toon(WHITE)); drum.position.y = 5.3; g.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xeef1f2)); dome.scale.y = 0.6; dome.position.y = 5.7; g.add(dome);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.12, 12), toon(WHITE)); cap.position.y = 7.62; g.add(cap);
  const font = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 1, 12), toon(0x8b9196)); font.position.y = 1; g.add(font);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 12), toon(CAROLINA)); water.position.y = 1.52; g.add(water);
  return g;
}
function oldWell(p) {
  const g = new THREE.Group();
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.5, 24), toon(0xd8d2c4)); plat.position.y = 0.25; g.add(plat);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 3.6, 10), toon(WHITE));
    c.position.set(Math.cos(a) * 4.2, 2.3, Math.sin(a) * 4.2); g.add(c);
    addCircle(p.x + Math.cos(a) * 4.2, p.z + Math.sin(a) * 4.2, 0.35, 4);
  }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.8, 24, 1, true), toon(WHITE, { side: THREE.DoubleSide })); ring.position.y = 4.5; g.add(ring);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.15, 24), toon(WHITE)); lid.position.y = 4.85; g.add(lid);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.9, 16), toon(WHITE)); drum.position.y = 5.3; g.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xeef1f2)); dome.scale.y = 0.6; dome.position.y = 5.7; g.add(dome);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.12, 12), toon(WHITE)); cap.position.y = 7.62; g.add(cap); // flat top where the gold gun sits
  // the roof is solid so the gold gun on top can be reached by building up
  const oct = (r, n = 16) => Array.from({ length: n }, (_, k) => [p.x + Math.cos(k / n * 6.283) * r, p.z + Math.sin(k / n * 6.283) * r]);
  addPoly(oct(4.8), 4.93, { y0: 4.1 }); addPoly(oct(3.3), 7.68, { y0: 4.9 });
  W.wellTop = { x: p.x, y: 7.68, z: p.z }; // dead centre, on top of the dome
  const font = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 1, 12), toon(0x8b9196)); font.position.y = 1; g.add(font);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 12), toon(CAROLINA)); water.position.y = 1.52; g.add(water);
  g.position.set(p.x, 0, p.z); return shadowy(g);
}
function thePit(p) {
  // the Pit is an open brick plaza: no seat walls, no sign (the brick paving is laid in ground.js)
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); return g;
}
function battleHouse(p, map) {
  const path = map.roads.find(r => r.t === 'gravel'), [lx, lz] = path.p[0], [dx, dz] = path.p[1];
  let nx = lx - dx, nz = lz - dz; const L = Math.hypot(nx, nz); nx /= L; nz /= L;
  const g = new THREE.Group();
  const porch = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.3, 2.4), toon(0xd8d2c4)); porch.position.set(0, 0.15, 1.2); g.add(porch);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 2.6), toon(0x3b4a5e)); roof.position.set(0, 3.3, 1.3); roof.rotation.x = 0.15; g.add(roof);
  for (const s of [-2.1, 2.1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.1, 8), toon(0xffffff)); c.position.set(s, 1.7, 2.3); g.add(c); }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.1), toon(CAROLINA)); door.position.set(0, 1.5, 0.06); g.add(door);
  const num = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshBasicMaterial({ map: textTexture('203', { w: 256, h: 96, bg: '#13294b', color: '#ffffff', stroke: null }) }));
  num.position.set(0, 4.3, 0.08); g.add(num);
  // mailbox at the lane end of the path
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), toon(0x5b4636)); post.position.set(0, 0.55, 0);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.6), toon(0x13294b)); box.position.set(0, 1.25, 0);
  const mb = new THREE.Group(); mb.add(post, box); mb.position.set(lx - nx * 2.5 - nz * 1.5, 0, lz - nz * 2.5 + nx * 1.5); mb.rotation.y = Math.atan2(nx, nz);
  g.position.set(dx + nx * 0.05, 0, dz + nz * 0.05); g.rotation.y = Math.atan2(nx, nz);
  addPoly([[dx + nx * 2.4 - nz * 2.3, dz + nz * 2.4 + nx * 2.3], [dx + nx * 2.4 + nz * 2.3, dz + nz * 2.4 - nx * 2.3], [dx + nz * 2.3, dz - nx * 2.3], [dx - nz * 2.3, dz + nx * 2.3]], 0.3);
  const all = new THREE.Group(); all.add(g, mb);
  return shadowy(all);
}
function suttonsSign(p, map) {
  const best = W.suttons;
  if (!best) return new THREE.Group();
  const nx = best.nx, nz = best.nz;
  const g = new THREE.Group();
  const w = Math.min(best.L * 0.9, 9);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.6), new THREE.MeshBasicMaterial({ map: textTexture("SUTTON'S", { bg: '#c8102e', color: '#fff', stroke: null, font: '78px "Luckiest Guy", sans-serif' }) }));
  sign.position.set(0, 5, 0.12); g.add(sign);
  const awn = new THREE.Mesh(new THREE.BoxGeometry(w, 0.15, 1.8), toon(0xffffff, { map: stripeTex(), noCache: true })); awn.position.set(0, 3.4, 0.9); awn.rotation.x = 0.35; g.add(awn);
  const sub = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 0.6), new THREE.MeshBasicMaterial({ map: textTexture('DRUG STORE · 1923', { bg: '#ffffff', color: '#c8102e', stroke: null, font: '52px "Nunito", sans-serif' }) }));
  sub.position.set(0, 4, 0.12); g.add(sub);
  g.position.set(best.cx + nx * 0.06, 0, best.cz + nz * 0.06);
  g.rotation.y = Math.atan2(nx, nz);
  return shadowy(g);
}
function stripeTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff' : '#c8102e'; x.fillRect(i * 8, 0, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
}


/* big open lawns get planted: a grid over the map marks lawn (green on the ground map, not a sports pitch, a building or a
   cleared landmark); a distance pass finds the cells far from any edge or existing tree, and those get scattered trees,
   flower beds and extra grass. Returns the new tree points; flowers and tuft spots go to W.fieldFlowers / W.fieldGrass */
const treeOb = ob => { (W.treeList ||= []).push(ob); return ob; }; // every tree's collider, in build order (online play names trees by their place in this list)
function plantEmptyFields(map, trees, clear) {
  if (W.bakedFields) { const f = W.bakedFields; W.fieldFlowers = f.flowers; W.fieldGrass = f.grass; W.fieldTrees = f.out.length; return f.out.map(q => [...q]); } // the game server's copy (sim/fields.json): same trees everywhere
  const img = W.mapCanvas.getContext('2d').getImageData(0, 0, W.mapCanvas.width, W.mapCanvas.height).data, px = W.mapCanvas.width, b = W.bounds, S = 6;
  const pitches = map.areas.filter(a => a.k === 'pitch' || a.k === 'parking' || a.k === 'plaza' || a.k === 'water');
  const nx = Math.ceil((b[2] - b[0]) / S), nz = Math.ceil((b[3] - b[1]) / S), D = new Float32Array(nx * nz), BIG = 1e9;
  const green = (x, z) => { const [u, v] = worldToMap(x, z, px), i = ((v | 0) * px + (u | 0)) * 4; return img[i + 1] > img[i] + 25 && img[i + 1] > img[i + 2] + 25; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = b[0] + (i + 0.5) * S, z = b[1] + (j + 0.5) * S;
    const lawn = green(x, z) && green(x - 2.5, z - 2.5) && green(x + 2.5, z + 2.5) && !insideBuilding(x, z) && !clear(x, z) && !pitches.some(a => pointInPoly(x, z, a.p));
    D[j * nx + i] = lawn ? BIG : 0; }
  for (const [x, z] of trees) { const i = Math.floor((x - b[0]) / S), j = Math.floor((z - b[1]) / S); if (i >= 0 && j >= 0 && i < nx && j < nz) D[j * nx + i] = 0; }
  // two-pass chamfer distance (in cells) to the nearest non-lawn cell or tree
  const at = (i, j) => (i < 0 || j < 0 || i >= nx || j >= nz) ? BIG : D[j * nx + i]; // the map edge is not an edge of a lawn
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (D[k]) D[k] = Math.min(D[k], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.41, at(i + 1, j - 1) + 1.41); }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; if (D[k]) D[k] = Math.min(D[k], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.41, at(i - 1, j + 1) + 1.41); }
  const out = [], flowers = [], grass = [], far = (x, z, r) => out.every(t => Math.abs(t[0] - x) > r || Math.abs(t[1] - z) > r || Math.hypot(t[0] - x, t[1] - z) > r);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const d = D[j * nx + i]; if (d < 2 || d > 7) continue; // at least ~12 m of open lawn all round, but on campus (not the open country far from any path or building)
    const x = b[0] + (i + 0.5) * S + rand(-2.5, 2.5), z = b[1] + (j + 0.5) * S + rand(-2.5, 2.5);
    grass.push([x, z]);
    if (d >= 2.4 && Math.random() < 0.3 && far(x, z, 11)) { out.push([x, z]); // a tree, sometimes with a ring of flowers at its foot
      if (Math.random() < 0.3) for (let k = 0; k < 14; k++) { const a = rand(0, 6.28), r = rand(1.6, 2.6); flowers.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } }
    else if (Math.random() < 0.06) { const n = 16 + (Math.random() * 14 | 0); for (let k = 0; k < n; k++) { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 2.4; flowers.push([x + Math.cos(a) * r, z + Math.sin(a) * r * 0.7]); } } } // a loose wildflower patch
  W.fieldFlowers = flowers; W.fieldGrass = grass; W.fieldTrees = out.length; W.fieldOut = out.map(q => [...q]);
  return out;
}
function buildFieldFlowers(scene) {
  const F = W.fieldFlowers || []; if (!F.length) return;
  const head = new THREE.IcosahedronGeometry(0.16, 0), stem = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4).translate(0, 0.2, 0);
  const hm = new THREE.InstancedMesh(head, toon(0xffffff), F.length), sm = new THREE.InstancedMesh(stem, toon(0x3f7a2a), F.length);
  const cols = ['#f2d43b', '#f5f2ea', '#e0533f', '#c56bd8', '#f08fb8', '#5b8fe0', '#f29a2e'], m = new THREE.Matrix4(), c = new THREE.Color();
  F.forEach(([x, z], i) => { const h = rand(0.8, 1.25); m.makeScale(1, h, 1).setPosition(x, 0, z); sm.setMatrixAt(i, m); m.makeScale(1, 0.6, 1).setPosition(x, 0.4 * h + 0.04, z); hm.setMatrixAt(i, m); hm.setColorAt(i, c.set(cols[(Math.random() * cols.length) | 0])); });
  scene.add(sm, hm);
}

function buildTrees(map, scene) {
  const pts = map.trees.slice();
  for (const a of map.areas) if (a.k === 'wood') {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const [x, z] of a.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let x = x0; x < x1; x += 9) for (let z = z0; z < z1; z += 9) {
      const px = x + rand(-3, 3), pz = z + rand(-3, 3);
      if (pointInPoly(px, pz, a.p)) pts.push([px, pz]);
    }
  }
  const b = W.bounds;
  const gp = map.roads.find(r => r.t === 'gravel');
  const onPath = (x, z) => { if (!gp) return false; const [a, c] = gp.p, ex = c[0] - a[0], ez = c[1] - a[1], L = ex * ex + ez * ez; let t = ((x - a[0]) * ex + (z - a[1]) * ez) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) < 2.5; };
  const clear = (x, z) => (W.clearZones || []).some(c => Math.hypot(x - c.x, z - c.z) < c.r);
  const fronts = (W.shopFronts || []).map(f => ({ x: f.x + f.nx * 5, z: f.z + f.nz * 5 }));
  if (W.suttons) { const s = W.suttons; for (const k of [-0.35, 0, 0.35]) fronts.push({ x: s.cx + s.nx * 5 - s.nz * s.L * k, z: s.cz + s.nz * 5 + s.nx * s.L * k }); } // Sutton's front too
  const shopClear = (x, z) => fronts.some(f => Math.hypot(x - f.x, z - f.z) < 9); // keep the sidewalk in front of every Franklin storefront open
  const ok = pts.filter(([x, z]) => x > b[0] && x < b[2] && z > b[1] && z < b[3] && !insideBuilding(x, z) && !onPath(x, z) && !clear(x, z) && !shopClear(x, z));
  try { ok.push(...plantEmptyFields(map, ok, (x, z) => clear(x, z) || onPath(x, z))); } catch (e) { console.warn('fields', e); } // fill the big empty lawns
  // rounded, full canopies: a few smooth blobs per tree (darker underneath), some tall pines for variety
  if (W.play) { const keep = ok.filter(q => inPlay(q[0], q[1])); ok.length = 0; ok.push(...keep); }
  for (const f of W.forceOaks || []) { const a = [f[0], f[1]]; a.oak = true; ok.push(a); } // landmark trees that must be great oaks (Park Place's backyard)
  const n = ok.length, pines = ok.map(() => false); // no cone-shaped pines any more
  const blobG = new THREE.SphereGeometry(1, 11, 8);
  { const p = blobG.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + 1) / 2; col.push(0.62 + 0.45 * t, 0.7 + 0.38 * t, 0.62 + 0.3 * t); } blobG.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const coneG = new THREE.ConeGeometry(1, 1.6, 12);
  // big old campus oaks & maples: thick, gnarled trunks, a few heavy limbs, wide clumpy canopies in a mix of
  // summer greens and autumn gold / orange / red, with leaf litter underneath
  const bark = barkMaterial(), LM = leafMaterials();
  const trunk = new THREE.InstancedMesh(barkGeometry(0.5, 0.3, 12, 0.9), bark, n);
  const limb = new THREE.InstancedMesh(barkGeometry(0.24, 0.13, 8), bark, n * 6);
  const leaf = new THREE.InstancedMesh(leafClumpGeometry(), LM.mat, n * 13); leaf.customDepthMaterial = LM.depth; void blobG;
  const pine = new THREE.InstancedMesh(coneG, toon(0xffffff, { roughness: 0.9 }), n * 3);
  const litter = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), (() => { /* a soft shadow, not brown leaves: dark in the middle, fading to nothing at the rim */
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,0.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); return new THREE.MeshBasicMaterial({ color: 0x0c1a08, alphaMap: t, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); })(), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color(), UPv = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const greens = ['#3f7f2a', '#4a8f30', '#3a7426', '#557f2c', '#4c8a34'];
  const autumn = ['#c9782a', '#d89a2e', '#b8532a', '#a8392a', '#c9a23a', '#8f9a35', '#d0682a'];
  let li = 0, pi = 0, bi = 0, lt = 0;
  // how far each tree is from the nearest building wall: canopies are sized so they never reach into a building
  const BB = map.buildings.map(bd => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [px, pz] of bd.p) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); } return { p: bd.p, x0, z0, x1, z1 }; });
  const wallDist = (x, z) => { let d = 1e9;
    for (const o of BB) { if (x < o.x0 - 14 || x > o.x1 + 14 || z < o.z0 - 14 || z > o.z1 + 14) continue;
      for (let j = 0; j < o.p.length; j++) { const [ax, az] = o.p[j], [cx2, cz2] = o.p[(j + 1) % o.p.length], ex = cx2 - ax, ez = cz2 - az, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); } }
    return d; };
  const hide = i => { m.makeScale(0, 0, 0); trunk.setMatrixAt(i, m); };
  ok.forEach(([x, z], i) => {
    W.reseed?.('tree' + i); // each tree's size and shape come from its own seed (same list, same order everywhere)
    const wd = wallDist(x, z);
    if (pines[i]) {
      const k = Math.min(rand(1.1, 1.6), (wd - 0.3) / 2.6);
      if (k < 0.8) return hide(i);
      m.compose(v.set(x, 1.7 * k, z), q.identity(), s.set(k * 0.8, 3.4 * k, k * 0.8)); trunk.setMatrixAt(i, m);
      for (let j = 0; j < 3; j++) { const r = (2.4 - j * 0.6) * k; m.compose(v.set(x, (3.6 + j * 1.5) * k, z), q.identity(), s.set(r, r * 1.1, r)); pine.setMatrixAt(pi, m); c.set('#2f6d34').offsetHSL(rand(-0.02, 0.02), 0, j * 0.04); pine.setColorAt(pi++, c); }
      const p0 = pi - 3; treeOb(addCircle(x, z, 0.45 * k, 3.5 * k)).tree = { i, pines: [p0, pi], limbs: [bi, bi], leaves: [li, li], litter: -1, hp: 90, max: 90 }; return;
    }
    if (ok[i].oak || (wd > 15 && Math.random() < 0.09)) { // now and then a great old white oak (user's photo): a massive mossy trunk, long crooked limbs spreading wide, a thin rusty crown
      const k = ok[i].oak ? 1.25 : Math.min(rand(1.0, 1.2), (wd - 2) / 13), th = 7.5 * k, tr = 3.6 * k, b0 = bi, l0 = li;
      q.setFromAxisAngle(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize(), rand(0, 0.04));
      m.compose(v.set(x, th / 2, z), q, s.set(tr, th, tr)); trunk.setMatrixAt(i, m);
      const rusty = ['#8a4a2a', '#9c5a30', '#7a3e24', '#b06a3a', '#a4542c', '#6f6a2e'];
      const pal = ok[i].oak || Math.random() < 0.5 ? rusty : greens; (W.bigOaks ||= []).push([x, z]); // half in full summer leaf, half turning
      const nl = 6 + (Math.random() < 0.5 ? 1 : 0);
      for (let l = 0; l < nl; l++) { const a = l / nl * 6.283 + rand(-0.3, 0.3), low = l % 2 === 0;
        const p0 = new THREE.Vector3(x, th * (low ? 0.7 : 0.95), z), out = rand(6.5, 9.5) * k * (low ? 1.1 : 0.8), up = rand(low ? 1.5 : 4, low ? 3 : 6.5) * k;
        const p1 = new THREE.Vector3(x + Math.cos(a) * out, p0.y + up, z + Math.sin(a) * out);
        dir.subVectors(p1, p0); let L = dir.length(); q.setFromUnitVectors(UPv, dir.normalize()); m.compose(v.copy(p0).add(p1).multiplyScalar(0.5), q, s.set(tr * 0.55, L, tr * 0.55)); limb.setMatrixAt(bi++, m);
        const a2 = a + rand(-0.5, 0.5), p2 = new THREE.Vector3(p1.x + Math.cos(a2) * rand(2.5, 4) * k, p1.y + rand(1.5, 3) * k, p1.z + Math.sin(a2) * rand(2.5, 4) * k); // a crooked second reach
        dir.subVectors(p2, p1); L = dir.length(); q.setFromUnitVectors(UPv, dir.normalize()); m.compose(v.copy(p1).add(p2).multiplyScalar(0.5), q, s.set(tr * 0.3, L, tr * 0.3)); limb.setMatrixAt(bi++, m);
        for (const [pp, r] of [[p2, rand(3.4, 4.2) * k], [p1, rand(3.0, 3.6) * k], [p1.clone().lerp(p2, 0.5), rand(3.0, 3.8) * k]]) { if (li >= n * 13) break; q.setFromEuler(new THREE.Euler(0, rand(0, 6.28), 0)); m.compose(v.set(pp.x, pp.y + 0.9 * k, pp.z), q, s.set(r * 1.2, r * 0.8, r * 1.2)); leaf.setMatrixAt(li, m); c.set(pick(pal)).offsetHSL(rand(-0.02, 0.02), rand(-0.05, 0.05), rand(-0.04, 0.04)); leaf.setColorAt(li++, c); } }
      // a full, domed crown over the whole spread, so it reads as one big leafy tree rather than tufts on sticks
      const crownY = th + 7 * k;
      for (let ring = 0; ring < 2; ring++) { const cnt = ring ? 5 : 8, rad = (ring ? 3.2 : 6.8) * k;
        for (let j = 0; j < cnt; j++) { if (li >= n * 13) break; const a = j / cnt * 6.283 + rand(-0.25, 0.25), r = rand(3.6, 4.6) * k;
          q.setFromEuler(new THREE.Euler(0, rand(0, 6.28), 0)); m.compose(v.set(x + Math.cos(a) * rad, crownY + (ring ? 2.4 : 0.6) * k + rand(-0.5, 0.5), z + Math.sin(a) * rad), q, s.set(r * 1.2, r * 0.78, r * 1.2)); leaf.setMatrixAt(li, m);
          c.set(pick(pal)).offsetHSL(rand(-0.02, 0.02), rand(-0.05, 0.05), rand(-0.04, 0.04) + ring * 0.03); leaf.setColorAt(li++, c); } }
      if (li < n * 13) { const r = 4.6 * k; m.compose(v.set(x, crownY + 4.2 * k, z), q.identity(), s.set(r * 1.2, r * 0.7, r * 1.2)); leaf.setMatrixAt(li, m); c.set(pick(pal)).offsetHSL(0, 0, 0.04); leaf.setColorAt(li++, c); }
      m.compose(v.set(x, 0.045, z), q.identity(), s.set(11 * k, 1, 11 * k)); const lit = lt; litter.setMatrixAt(lt++, m);
      treeOb(addCircle(x, z, 0.5 * tr, th)).tree = { i, pines: [pi, pi], limbs: [b0, bi], leaves: [l0, li], litter: lit, hp: 400, max: 400 }; return;
    }
    const k = Math.min(rand(1.5, 2.3), (wd - 0.4) / 4.9), th = 4.2 * k, tr = rand(1.3, 1.8);
    if (k < 0.95) return hide(i);              // size, trunk height, trunk girth
    q.setFromAxisAngle(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize(), rand(0, 0.08));
    m.compose(v.set(x, th / 2, z), q, s.set(tr, th, tr)); trunk.setMatrixAt(i, m);
    // heavy limbs splaying out of the trunk
    const nl = 3 + (Math.random() < 0.5 ? 1 : 0), limbEnds = [], b0 = bi, l0 = li;
    for (let l = 0; l < nl; l++) {
      const a = l / nl * 6.283 + rand(-0.4, 0.4), out = rand(2.2, 3.4) * k * 0.55, up = rand(1.6, 2.6) * k * 0.6;
      const p0 = new THREE.Vector3(x, th * 0.82, z), p1 = new THREE.Vector3(x + Math.cos(a) * out, th * 0.82 + up, z + Math.sin(a) * out);
      dir.subVectors(p1, p0); const L = dir.length(); q.setFromUnitVectors(UPv, dir.normalize());
      m.compose(v.copy(p0).add(p1).multiplyScalar(0.5), q, s.set(tr * 0.9, L, tr * 0.9)); limb.setMatrixAt(bi++, m); limbEnds.push(p1);
    }
    // canopy: clumps around each limb end plus a crown — wide and lumpy, not a lollipop
    const fall = Math.random() < 0.35, pal = fall ? autumn : greens; // about a third of the trees are turning
    const clumps = [...limbEnds.map(p => [p.x, p.y + 0.6 * k, p.z, rand(2.0, 2.6) * k]), [x, th + 3.2 * k, z, rand(2.4, 2.9) * k], [x + rand(-1, 1) * k, th + 1.6 * k, z + rand(-1, 1) * k, 2.4 * k]];
    for (const [cx, cy, cz, r] of clumps.slice(0, 9)) {
      q.setFromEuler(new THREE.Euler(0, rand(0, 6.28), 0));
      m.compose(v.set(cx, cy, cz), q, s.set(r * rand(1, 1.15), r * rand(0.72, 0.85), r * rand(1, 1.15))); leaf.setMatrixAt(li, m);
      c.set(Math.random() < 0.25 ? pick(greens) : pick(pal)).offsetHSL(rand(-0.02, 0.02), rand(-0.05, 0.05), rand(-0.04, 0.04)); leaf.setColorAt(li++, c);
    }
    let lit = -1; if (fall) { m.compose(v.set(x, 0.045, z), q.identity(), s.set(5.5 * k * 0.8, 1, 5.5 * k * 0.8)); lit = lt; litter.setMatrixAt(lt++, m); }
    treeOb(addCircle(x, z, 0.5 * tr, th)).tree = { i, pines: [pi, pi], limbs: [b0, bi], leaves: [l0, li], litter: lit, hp: 160, max: 160 };
  });
  leaf.count = li; pine.count = pi; limb.count = bi; litter.count = lt; W.treeMeshes = { trunk, limb, leaf, pine, litter };
  trunk.castShadow = leaf.castShadow = pine.castShadow = limb.castShadow = true; leaf.receiveShadow = pine.receiveShadow = true; litter.receiveShadow = true; litter.renderOrder = -1;
  scene.add(limb, litter);
  scene.add(trunk, leaf, pine);
  try { // far trees: light geometry beyond ~150 m, full detail up close
    const T = { trunk: tileInstances(scene, trunk, farBarkGeometry(0.5, 0.3)), limb: tileInstances(scene, limb, farBarkGeometry(0.24, 0.13), { near: 110 }), leaf: tileInstances(scene, leaf, farLeafGeometry()) };
    W.treeMeshes = { ...W.treeMeshes, ...T }; W.treeLOD = (x, z) => { T.trunk.update(x, z); T.limb.update(x, z); T.leaf.update(x, z); };
  } catch (e) { console.warn('tree LOD', e); }
  W.treePts = ok; W.treePine = pines;
}


// ---------------- street furniture from the map ----------------
function rotRect(x, z, a, w, d) { const c = Math.cos(a), s = Math.sin(a); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]); }
// ---------------- South Road crosswalks (from the aerial photos), where the crossing guards stand ----------------
// measured from the Stadium Drive junction: one ~29 m west, joining the two footpaths that meet South Road there (Bell Tower / Wilson), one ~52 m east (in front of Student Stores)
export function southRoadCrosswalks(map) {
  if (W.crosswalks) return W.crosswalks;
  const sr = map.roads.filter(r => r.n === 'South Road'), sd = map.roads.filter(r => r.n === 'Stadium Drive');
  let J = null; for (const r of sd) for (const q of r.p) for (const s of sr) for (const p of s.p) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5) J = p;
  const out = [];
  if (J) for (const [dist, sideTo, who] of [[-29, 'Louis Round Wilson Library', 'whiz'], [52, 'UNC Student Stores', 'rita']]) {
    // the polyline that leaves J in that direction (east = +x)
    let line = null;
    for (const s of sr) { const i = s.p.findIndex(p => Math.hypot(p[0] - J[0], p[1] - J[1]) < 0.5); if (i < 0) continue; const nb = s.p[i + 1] || s.p[i - 1]; if ((nb[0] - J[0]) * Math.sign(dist) > 0) line = i === 0 ? s.p : s.p.slice().reverse(); }
    if (!line) continue;
    let left = Math.abs(dist), x = J[0], z = J[1], dx = 1, dz = 0;
    for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], L = Math.hypot(bx - ax, bz - az); dx = (bx - ax) / L; dz = (bz - az) / L;
      if (left <= L) { x = ax + dx * left; z = az + dz * left; break; } left -= L; x = bx; z = bz; }
    const b = map.buildings.find(q => q.n === sideTo); let nx = -dz, nz = dx;
    if (b) { let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length; if ((cx - x) * nx + (cz - z) * nz < 0) { nx = -nx; nz = -nz; } }
    out.push({ who, x, z, dx, dz, nx, nz, w: 11 });
  }
  return W.crosswalks = out;
}
function buildCrosswalks(map, scene) {
  const stripes = [];
  for (const c of southRoadCrosswalks(map)) for (let o = -c.w / 2 + 0.6; o <= c.w / 2 - 0.5; o += 0.95) stripes.push([c, o]);
  if (!stripes.length) return;
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.0, 0.5), new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), stripes.length);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  stripes.forEach(([c, o], i) => { E.set(-Math.PI / 2, 0, -Math.atan2(c.dz, c.dx)); Q.setFromEuler(E); M4.compose(new THREE.Vector3(c.x + c.nx * o, 0.045, c.z + c.nz * o), Q, new THREE.Vector3(1, 1, 1)); m.setMatrixAt(i, M4); });
  m.receiveShadow = true; m.renderOrder = 2; scene.add(m);
}
// ---------------- the US flag on the quad (on the round bed north of Wilson, from the aerial photo) ----------------
function buildFlag(map, scene) {
  const B = n => map.buildings.find(q => q.n === n), cen = b => { let x = 0, z = 0; b.p.forEach(q => { x += q[0]; z += q[1]; }); return [x / b.p.length, z / b.p.length]; };
  const wl = B('Louis Round Wilson Library'), sb = B('South Building'); if (!wl || !sb) return;
  const [wx, wz] = cen(wl), [sx, sz] = cen(sb), L = Math.hypot(sx - wx, sz - wz), dx = (sx - wx) / L, dz = (sz - wz) / L;
  let front = 0; for (const [px, pz] of wl.p) front = Math.max(front, (px - wx) * dx + (pz - wz) * dz);
  let x = wx + dx * (front + 86), z = wz + dz * (front + 86); const H = 21;
  const F = W.wilsonF; if (F) { // straight out from Wilson's front doors, halfway across the quad to South Building
    let near = 1e9; for (const [px, pz] of sb.p) near = Math.min(near, (px - F.mx) * F.nx + (pz - F.mz) * F.nz);
    const D = near / 2; x = F.mx + F.nx * D; z = F.mz + F.nz * D; }
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, H, 16), new THREE.MeshStandardMaterial({ color: 0xe6e8ea, metalness: 0.6, roughness: 0.3 })); pole.position.y = H / 2; g.add(pole);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.25 })); ball.position.y = H + 0.18; g.add(ball);
  const bed = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), toon(0x8a6446)); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.04; g.add(bed);
  // Stars and Stripes: 13 stripes, blue canton with 50 stars
  const cv = document.createElement('canvas'); cv.width = 760; cv.height = 400; const c = cv.getContext('2d');
  for (let i = 0; i < 13; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#b22234'; c.fillRect(0, i * 400 / 13, 760, 400 / 13 + 1); }
  c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, 304, 400 * 7 / 13); c.fillStyle = '#ffffff';
  const star = (cx, cy, r) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.4 : r; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.fill(); };
  for (let row = 0; row < 9; row++) for (let col = 0; col < (row % 2 ? 5 : 6); col++) star(25 + col * 50.6 + (row % 2 ? 25.3 : 0), 12 + row * 23.4, 8.5);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(5.2, 2.75, 24, 6); geo.translate(2.6, 0, 0);
  const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
  flag.position.set(0.1, H - 1.55, 0); flag.castShadow = true; g.add(flag);
  geo.userData.base = Float32Array.from(geo.attributes.position.array);
  W.flag = flag; scene.add(g); addCircle(x, z, 0.2, H);
}
export function updateFlag(t) { // a steady breeze ripples the cloth, more toward the fly end
  const f = W.flag; if (!f) return; const p = f.geometry.attributes.position, b = f.geometry.userData.base;
  for (let i = 0; i < p.count; i++) { const x = b[i * 3], y = b[i * 3 + 1], k = x / 5.2; p.array[i * 3 + 2] = Math.sin(x * 1.6 - t * 5 + y * 0.4) * 0.35 * k; p.array[i * 3 + 1] = y - k * k * 0.25; }
  p.needsUpdate = true; f.geometry.computeVertexNormals();
}
// ---------------- light-blue street-name signs at named street corners ----------------
function buildStreetSigns(map, scene) {
  const named = map.roads.filter(r => r.n && r.w >= 5 && !/Path|Walk|Alley|Court$/i.test(r.n));
  const ab = n => n.replace(/^East /, 'E ').replace(/^West /, 'W ').replace(/^North /, 'N ').replace(/^South (?=\w+ (Street|Road))/, 'S ').replace(/ Street$/, ' St').replace(/ Road$/, ' Rd').replace(/ Avenue$/, ' Ave').replace(/ Drive$/, ' Dr').replace(/ Boulevard$/, ' Blvd').replace(/ Lane$/, ' Ln');
  const signTex = txt => { /* the font shrinks until the whole name fits inside the blue blade with a margin */
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d');
    x.fillStyle = '#7cb8e4'; x.fillRect(0, 0, 512, 96); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    let px = 60; do { x.font = `800 ${px}px Nunito, Arial, sans-serif`; } while (x.measureText(txt).width + px * 0.16 > 512 - 44 && --px > 18);
    x.lineWidth = Math.max(4, px / 6); x.strokeStyle = '#13294b'; x.strokeText(txt, 256, 50); x.fillStyle = '#fff'; x.fillText(txt, 256, 50);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const texCache = new Map(), tex = n => { if (!texCache.has(n)) texCache.set(n, signTex(ab(n).toUpperCase())); return texCache.get(n); };
  /* how far a point sits inside any road's pavement (negative = clear of every road) */
  const onRoad = (px, pz) => { let worst = -1e9; for (const r of map.roads) { if (!r.w) continue; for (let k = 1; k < r.p.length; k++) { const [ax, az] = r.p[k - 1], [bx, bz] = r.p[k];
    if (Math.max(ax, bx) < px - 20 || Math.min(ax, bx) > px + 20 || Math.max(az, bz) < pz - 20 || Math.min(az, bz) > pz + 20) continue;
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2));
    worst = Math.max(worst, r.w / 2 + 0.9 - Math.hypot(px - ax - t * dx, pz - az - t * dz)); } } return worst; };
  const dirAt = (r, i) => { const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  const done = [], poleM = toon(0x3d4a55);
  for (let ai = 0; ai < named.length; ai++) for (let bi = ai + 1; bi < named.length; bi++) {
    const A = named[ai], Bn = named[bi]; if (A.n === Bn.n) continue;
    for (let i = 0; i < A.p.length; i++) { const j = Bn.p.findIndex(q => Math.abs(q[0] - A.p[i][0]) < 1 && Math.abs(q[1] - A.p[i][1]) < 1); if (j < 0) continue;
      const [x, z] = A.p[i]; if (done.some(d => Math.hypot(d[0] - x, d[1] - z) < 25)) continue; done.push([x, z]);
      const da = dirAt(A, i), db = dirAt(Bn, j);
      /* corner: try all four corners of the crossing, pushed out until the post stands clear of every road's pavement and of buildings */
      let sx = null, sz = null;
      outer: for (let grow = 1; grow <= 3.01; grow += 0.25) for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const oa = (A.w / 2 + 1.6) * grow, ob = (Bn.w / 2 + 1.6) * grow;
        const px = x + sa * -da[1] * oa + sb * -db[1] * ob, pz = z + sa * da[0] * oa + sb * db[0] * ob;
        if (onRoad(px, pz) > 0) continue;
        if (W.polys.some(o => o.y0 === 0 && o.h > 0.5 && px > o.x0 && px < o.x1 && pz > o.z0 && pz < o.z1 && pointInPoly(px, pz, o.p))) continue;
        sx = px; sz = pz; break outer; }
      if (sx === null) continue;
      const g = new THREE.Group(); g.position.set(sx, 0, sz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.93, 10), poleM); pole.position.y = 1.465; g.add(pole); // the post stops under the blades, so no name is hidden behind it
      { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), poleM); cap.position.y = 2.93; g.add(cap); }
      [[A, da, 3.1], [Bn, db, 3.41]].forEach(([r, d, y]) => {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 0.03), [toon(0x7cb8e4), toon(0x7cb8e4), toon(0x7cb8e4), toon(0x7cb8e4), new THREE.MeshStandardMaterial({ map: tex(r.n), roughness: 0.6 }), new THREE.MeshStandardMaterial({ map: tex(r.n), roughness: 0.6 })]);
        bl.position.y = y; bl.rotation.y = -Math.atan2(d[1], d[0]); g.add(bl); });
      scene.add(g); addCircle(sx, sz, 0.1, 3.5); (W.streetSigns ||= []).push([sx, sz, A.n, Bn.n]);
    }
  }
}
function buildProps(map, scene) {
  buildCrosswalks(map, scene); try { buildRoadFurniture(map, scene); } catch (e) { console.warn('road furniture', e); } buildFlag(map, scene); buildStreetSigns(map, scene);
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r1, r2, h, n = 8) => new THREE.CylinderGeometry(r1, r2, h, n);
  const METAL = '#2b3440', WOOD = '#9a6634';
  const PARTS = {
    lamp: [[C(0.07, 0.1, 4.4), METAL, 0, 2.2, 0], [C(0.28, 0.12, 0.3), METAL, 0, 4.5, 0], [new THREE.SphereGeometry(0.26, 10, 8), '#fff3b0', 0, 4.75, 0, true]],
    bench: [[B(1.8, 0.09, 0.5), WOOD, 0, 0.45, 0], [B(1.8, 0.45, 0.07), WOOD, 0, 0.78, -0.24], [B(0.08, 0.45, 0.5), METAL, -0.8, 0.22, 0], [B(0.08, 0.45, 0.5), METAL, 0.8, 0.22, 0]],
    trash: [[C(0.3, 0.27, 0.95, 10), '#1f4e3d', 0, 0.48, 0], [C(0.33, 0.33, 0.08, 10), '#163a2d', 0, 0.98, 0]],
    bikes: [[B(2.4, 0.07, 0.07), '#8c96a0', 0, 0.8, 0], ...[-1.1, -0.37, 0.37, 1.1].map(x => [B(0.06, 0.8, 0.06), '#8c96a0', x, 0.4, 0])],
    hydrant: [[C(0.17, 0.2, 0.62), '#d32f2f', 0, 0.31, 0], [new THREE.SphereGeometry(0.17, 8, 6), '#d32f2f', 0, 0.62, 0], [B(0.48, 0.1, 0.1), '#b71c1c', 0, 0.42, 0]],
    bus: [[C(0.05, 0.05, 2.7), '#9aa3ad', 0, 1.35, 0], [B(0.55, 0.55, 0.05), '#13294b', 0, 2.45, 0], [B(0.55, 0.12, 0.06), '#4b9cd3', 0, 2.1, 0]],
    vend: [[B(0.95, 1.85, 0.8), '#c62828', 0, 0.92, 0], [B(0.6, 1.1, 0.02), '#cfe8f7', -0.1, 1.15, 0.41]],
  };
  const groups = {};
  // newspaper boxes: every old red box (hydrant spot) plus one beside every other bench
  const news = [];
  map.props.forEach(([k, x, z, a], i) => { if (k === 'hydrant') news.push([x, z, a]); else if (k === 'bench' && i % 2 === 0) { const b = a - Math.PI / 2; news.push([x + Math.cos(b) * 1.5, z - Math.sin(b) * 1.5, b]); } });
  // never on a street: keep clear of every road's paved width (plus a little kerb), and of parking areas
  const offRoad = (x, z) => { for (const r of map.roads) { if (!r.w || /footway|path|pedestrian|steps|cycleway/.test(r.t || '')) continue; for (let k = 1; k < r.p.length; k++) { const [ax, az] = r.p[k - 1], [bx, bz] = r.p[k], dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)); if (Math.hypot(x - ax - t * dx, z - az - t * dz) < r.w / 2 + 0.6) return false; } }
    return !map.areas.some(a => (a.k === 'parking' || a.t === 'parking') && pointInPoly(x, z, a.p)); };
  buildNewsBoxes(scene, news.filter(([x, z]) => offRoad(x, z) && !insideBuilding(x, z) && x > W.bounds[0] && x < W.bounds[2] && z > W.bounds[1] && z < W.bounds[3]));
  // no lamp posts inside Kenan's bowl (on the field or in the stands)
  const kf = map.areas.find(a => a.k === 'pitch' && a.p.length >= 4 && Math.abs(a.p.reduce((s, q) => s + q[0], 0) / a.p.length - 273) < 4 && Math.abs(a.p.reduce((s, q) => s + q[1], 0) / a.p.length - 574) < 4);
  let inBowl = () => false;
  if (kf) { const P = kf.p.slice(0, 4); let L = 0, ux = 1, uz = 0; for (let i = 0; i < 4; i++) { const A = P[i], Bq = P[(i + 1) % 4], l = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]); if (l > L) { L = l; ux = (Bq[0] - A[0]) / l; uz = (Bq[1] - A[1]) / l; } }
    const cx = P.reduce((s, q) => s + q[0], 0) / 4, cz = P.reduce((s, q) => s + q[1], 0) / 4;
    inBowl = (x, z) => { const u = (x - cx) * ux + (z - cz) * uz, v = -(x - cx) * uz + (z - cz) * ux; return Math.pow(Math.abs(u) / 97, 4.2) + Math.pow(Math.abs(v) / 82, 4.2) < 1; }; }
  for (const [k, x, z, a] of map.props) {
    if (k === 'hydrant' || k === 'vend') continue;
    if (k === 'lamp' && inBowl(x, z)) continue; /* no red boxes anywhere: only the blue Daily Tar Heel boxes */
    if (!PARTS[k] || insideBuilding(x, z) || x < W.bounds[0] || x > W.bounds[2] || z < W.bounds[1] || z > W.bounds[3]) continue;
    (groups[k] ||= []).push([x, z, k === 'bench' || k === 'bikes' || k === 'vend' ? a - Math.PI / 2 : a]);
    if (k === 'lamp') addCircle(x, z, 0.16, 4.6);
    else if (k === 'trash') addCircle(x, z, 0.32, 1);
    else if (k === 'hydrant') addCircle(x, z, 0.22, 0.7);
    else if (k === 'bus') addCircle(x, z, 0.1, 2.7);
    else if (k === 'bench') addPoly(rotRect(x, z, a - Math.PI / 2, 1.8, 0.6), 0.5);
    else if (k === 'bikes') addPoly(rotRect(x, z, a - Math.PI / 2, 2.4, 0.3), 0.85);
    else if (k === 'vend') addPoly(rotRect(x, z, a - Math.PI / 2, 0.95, 0.8), 1.85);
  }
  const m = new THREE.Matrix4(), l = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  let count = 0;
  for (const [k, list] of Object.entries(groups)) for (const [geo, col, px, py, pz, glow] of PARTS[k]) {
    const mat = glow ? new THREE.MeshBasicMaterial({ color: col }) : toon(col);
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([x, z, a], i) => { m.compose(v.set(x, 0, z), q.setFromAxisAngle(up, a), one); l.makeTranslation(px, py, pz); im.setMatrixAt(i, m.multiply(l)); });
    im.castShadow = !glow; im.receiveShadow = true; scene.add(im); count += list.length;
  }
  console.log('props', Object.fromEntries(Object.entries(groups).map(([k, l]) => [k, l.length])));
}

// Carolina-blue Daily Tar Heel newspaper box: paper behind a window, a plain blue door panel below, the name up the side
export function buildNewsBoxes(scene, list) {
  if (!list.length) return;
  const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const BLUE = '#5fa6d6', DK = '#3f86b8';
  const front = cv(256, 512, (x, w, h) => { x.fillStyle = BLUE; x.fillRect(0, 0, w, h); x.fillStyle = DK; x.fillRect(0, 248, w, 8); x.fillRect(30, 18, 120, 12);
    x.fillStyle = '#2b3036'; x.fillRect(22, 44, w - 44, 186); x.fillStyle = '#ece6d6'; x.fillRect(42, 70, w - 84, 160);
    x.fillStyle = '#1c1c1c'; x.font = 'bold 22px Georgia, serif'; x.textAlign = 'center'; x.fillText('The Daily Tar Heel', w / 2, 96, w - 112); x.fillRect(52, 104, w - 104, 2);
    x.font = 'bold 11px Georgia, serif'; x.fillText('Campus needs more blue lights', w / 2, 122, w - 108); x.fillStyle = '#9a9488'; x.fillRect(120, 132, 80, 90); for (let i = 0; i < 7; i++) { x.fillStyle = '#b7b0a2'; x.fillRect(54, 136 + i * 12, 56, 4); }
    x.fillStyle = 'rgba(255,255,255,0.18)'; x.beginPath(); x.moveTo(22, 44); x.lineTo(90, 44); x.lineTo(22, 150); x.fill();
    x.strokeStyle = DK; x.lineWidth = 4; x.strokeRect(22, 276, w - 44, 200); x.fillStyle = DK; x.fillRect(0, h - 26, w, 26); });
  const side = cv(256, 512, (x, w, h) => { x.fillStyle = BLUE; x.fillRect(0, 0, w, h); x.save(); x.translate(w / 2 + 10, h - 30); x.rotate(-Math.PI / 2); x.fillStyle = '#f4f8fb'; x.font = 'italic bold 58px Georgia, serif';
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('The Daily Tar Heel', 0, 0, h - 70); x.font = 'italic 16px Georgia, serif'; x.fillText('Chapel Hill, N.C.', 10, 46, h - 90); x.restore();
    x.fillStyle = 'rgba(255,255,255,0.25)'; for (let i = 0; i < 14; i++) x.fillRect((i * 53) % w, (i * 97) % h, 6 + (i % 3) * 4, 4 + (i % 4) * 3); });
  const plain = toon(0x5fa6d6), M = [toon(0xffffff, { map: side, noCache: true }), toon(0xffffff, { map: side, noCache: true }), plain, plain, toon(0xffffff, { map: front, noCache: true }), plain];
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.56, 1.1, 0.5), M, list.length);
  const foot = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.08, 0.54), toon(0x3f86b8), list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  list.forEach(([x, z, a], i) => { q.setFromAxisAngle(up, a); body.setMatrixAt(i, m.compose(v.set(x, 0.63, z), q, one)); foot.setMatrixAt(i, m.compose(v.set(x, 0.04, z), q, one)); addPoly(rotRect(x, z, a, 0.6, 0.54), 1.18); });
  for (const im of [body, foot]) { im.castShadow = true; im.receiveShadow = true; scene.add(im); }
  W.newsBoxes = list.length;
}

export function cornerSignals(scene, map, b, i) {
  const A = b.p[i], B = b.p[(i + 1) % b.p.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); let nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L;
  const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2; if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
  let px = mx + nx * 4.2 - (B[0] - A[0]) / L * 2.2, pz = mz + nz * 4.2 - (B[1] - A[1]) / L * 2.2; const g = new THREE.Group();
  const near = name => { let best = null, bd = 1e9; for (const r of map.roads) if ((r.n || '').includes(name)) for (const q of r.p) { const d = Math.hypot(q[0] - px, q[1] - pz); if (d < bd) { bd = d; best = q; } } return best && { x: best[0], z: best[1], d: bd }; };
  const cyl = (r0, r1, h, col, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 10), toon(col)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  // the traffic signals here are the road furniture's full-width mast arms; this corner just adds the street-name blades to the nearest of their poles
  { let best = null, bd = 14; for (const q of W.sigPolePos || []) { const d = Math.hypot(q[0] - px, q[1] - pz); if (d < bd) { bd = d; best = q; } } if (best) { px = best[0]; pz = best[1]; } }

  const lamp = c => new THREE.MeshBasicMaterial({ color: c });
  const head = (x, y, z, yaw, lit) => { const h = new THREE.Group(); const bx = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.0, 0.26), toon(0xf2c230)); h.add(bx);
    ['#c62828', '#f9a825', '#2e7d32'].forEach((c, k) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), k === lit ? lamp(['#ff5252', '#ffd740', '#69f0ae'][k]) : toon(new THREE.Color(c).multiplyScalar(0.45).getHex())); l.position.set(0, 0.3 - k * 0.3, 0.135); h.add(l);
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.14), toon(0xd9aa20)); v.position.set(0, 0.42 - k * 0.3, 0.2); h.add(v); });
    h.position.set(x, y, z); h.rotation.y = yaw; g.add(h); };
  const walk = (yaw) => { const s = new THREE.Group(); s.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.2), toon(0x1e1f22)));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#ff7a1a'; x.fillRect(22, 18, 22, 30); x.fillRect(18, 30, 6, 14); x.fillRect(24, 10, 4, 12); x.fillRect(30, 8, 4, 12); x.fillRect(36, 10, 4, 12);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const f = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshBasicMaterial({ map: t })); f.position.z = 0.101; s.add(f);
    s.position.set(px + Math.sin(yaw) * 0.25, 2.9, pz + Math.cos(yaw) * 0.25); s.rotation.y = yaw; g.add(s); };
  const blade = (name, yaw, y) => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#1f6b4a'; x.fillRect(0, 0, 512, 96); x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(6, 6, 500, 84);
    x.fillStyle = '#fff'; x.font = 'bold 52px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 50, 470); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.26), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); m.position.set(px + Math.cos(yaw) * 0.75, y, pz - Math.sin(yaw) * 0.75); m.rotation.y = yaw; g.add(m); };
  for (const [name, label, by] of [['Franklin', 'E Franklin St', 4.6], ['Columbia', 'N Columbia St', 4.95]]) {
    const q = near(name); if (!q) continue; const dx = q.x - px, dz = q.z - pz, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, len = Math.min(9, d + 3), yaw = Math.atan2(ux, uz);
    blade(label, yaw + Math.PI / 2, by + 0.9);
  }
  // wooden utility pole a few metres along, with a crossarm and wires sagging across Franklin
  const ex = (B[0] - A[0]) / L, ez = (B[1] - A[1]) / L, ux2 = px + ex * 4.5, uz2 = pz + ez * 4.5;
  cyl(0.15, 0.2, 10, 0x6b4f36, ux2, 5, uz2); addCircle(ux2, uz2, 0.22, 10);
  const xa = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.12), toon(0x5b4330)); xa.position.set(ux2, 9.2, uz2); xa.rotation.y = Math.atan2(nx, nz); g.add(xa);
  const fq = near('Franklin'); if (fq) { const dx = fq.x - ux2, dz = fq.z - uz2, d = Math.hypot(dx, dz) || 1;
    for (const off of [-0.9, 0.9]) { const sx = ux2 + Math.cos(Math.atan2(nx, nz)) * off, sz = uz2 - Math.sin(Math.atan2(nx, nz)) * off;
      const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(new THREE.Vector3(sx + dx / d * 22 * t, 9.25 - Math.sin(t * Math.PI) * 0.9, sz + dz / d * 22 * t)); }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1c1c1c }))); } }
  scene.add(g);
}

// tiling turf/asphalt grain multiplied over the big ground map, so close-up ground isn't flat colour
function groundDetail(mat) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const g = 90 + Math.random() * 80 | 0; x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 2 + Math.random() * 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uDetail = { value: t };
    sh.fragmentShader = 'uniform sampler2D uDetail;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float dA = texture2D(uDetail, vMapUv * 420.0).r, dB = texture2D(uDetail, vMapUv * 61.0 + 0.37).r;
      diffuseColor.rgb *= 0.8 + 0.42 * dA * (0.75 + 0.5 * dB);`);
  };
}
// little clumps of grass blades scattered over lawns (sampled from the map so they avoid paths, roads and roofs)
function buildGrass(scene) {
  const img = W.mapCanvas.getContext('2d').getImageData(0, 0, W.mapCanvas.width, W.mapCanvas.height).data, px = W.mapCanvas.width;
  const blade = [], col = [];
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + Math.random() * 0.5, r = 0.12, h = 0.35 + Math.random() * 0.25, lean = 0.12;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r, wx = -Math.sin(a) * 0.05, wz = Math.cos(a) * 0.05;
    blade.push(bx - wx, 0, bz - wz, bx + wx, 0, bz + wz, bx * (1 + lean * 4), h, bz * (1 + lean * 4));
    col.push(0.25, 0.45, 0.15, 0.25, 0.45, 0.15, 0.5, 0.74, 0.3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(blade, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const N = 40000 + (W.fieldGrass || []).length * 6, mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), b = W.bounds;
  let n = 0, tries = 0;
  while (n < N && tries++ < N * 6) {
    const x = rand(b[0], b[2]), z = rand(b[1], b[3]);
    const [u, w_] = worldToMap(x, z, px), i = ((w_ | 0) * px + (u | 0)) * 4, R_ = img[i], G_ = img[i + 1], B_ = img[i + 2];
    if (!(G_ > R_ + 25 && G_ > B_ + 25)) continue;
    const k = rand(0.45, 0.9); m.compose(v.set(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 6.28)), s.set(k, k * rand(0.8, 1.3), k)); mesh.setMatrixAt(n++, m);
  }
  for (const [fx, fz] of W.fieldGrass || []) for (let k = 0; k < 6 && n < N; k++) { const x = fx + rand(-3, 3), z = fz + rand(-3, 3), kk = rand(0.5, 1.0); m.compose(v.set(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 6.28)), s.set(kk, kk * rand(0.9, 1.4), kk)); mesh.setMatrixAt(n++, m); } // denser grass on the open lawns
  mesh.count = n; mesh.receiveShadow = true; scene.add(mesh);
}
// parked cars in the parking lots
const STREET0 = { primary: 1, secondary: 1, tertiary: 1, residential: 1, unclassified: 1, living_street: 1, service: 0.35 };
/* crisp painted stall lines on every lot: two facing rows of 2.7 m x 5.2 m stalls, then a 5.6 m aisle, matching where cars park */
function paintStalls(map, scene) {
  const pos = [], idx = [], quad = (ax, az, bx, bz, w) => { const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2, i = pos.length / 3;
    pos.push(ax + nx, 0.07, az + nz, ax - nx, 0.07, az - nz, bx - nx, 0.07, bz - nz, bx + nx, 0.07, bz + nz); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  const lots = map.areas.filter(a => a.k === 'parking'), ok = (x, z, p) => pointInPoly(x, z, p) && !insideBuilding(x, z) && !lots.some(o => o.p !== p && pointInPoly(x, z, o.p)); // a line in two lots is skipped: no crossing lines where lots meet
  for (const a of map.areas) if (a.k === 'parking') {
    let L = 0, ang = 0; for (let i = 0; i < a.p.length; i++) { const p = a.p[i], q = a.p[(i + 1) % a.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
    let cx = 0, cz = 0; a.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= a.p.length; cz /= a.p.length;
    const ux = Math.cos(ang), uz = Math.sin(ang), P = (u, v) => [cx + ux * u - uz * v, cz + uz * u + ux * v];
    for (let vv = -150; vv < 150; vv += 16) for (const [v0, v1] of [[vv - 5.2, vv], [vv, vv + 5.2]]) {
      /* a divider is painted only where the whole line lies in the lot */
      for (let u = -150; u < 150; u += 2.7) {
        const A = P(u, v0), B = P(u, v1), M = P(u, (v0 + v1) / 2);
        if (ok(...A, a.p) && ok(...B, a.p) && ok(...M, a.p)) { quad(...A, ...B, 0.13); }
      }
    }
  }
  if (!pos.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xf4f4ee, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); /* flat white: crisp lines */
  m.receiveShadow = true; scene.add(m); W.stallLines = idx.length / 6;
}
function buildCars(map, scene) {
  paintStalls(map, scene);
  const spots = [];
  for (const a of map.areas) if (a.k === 'parking') {
    let L = 0, ang = 0; for (let i = 0; i < a.p.length; i++) { const p = a.p[i], q = a.p[(i + 1) % a.p.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > L) { L = l; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); } }
    let cx = 0, cz = 0; a.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= a.p.length; cz /= a.p.length;
    const ux = Math.cos(ang), uz = Math.sin(ang);
    // every lot gets two or three cars parked in its stalls (one if only one fits)
    const cand = [];
    for (let u = -82.5; u < 80; u += 2.7) for (let vv = -86; vv < 80; vv += 16) for (const off of [2.6, -2.6]) {
      const x = cx + ux * (u + 1.35) - uz * (vv + off), z = cz + uz * (u + 1.35) + ux * (vv + off);
      if (!pointInPoly(x, z, a.p) || insideBuilding(x, z) || x < W.bounds[0] + 3 || x > W.bounds[2] - 3 || z < W.bounds[1] + 3 || z > W.bounds[3] - 3) continue;
      // the whole car has to fit inside the lot
      const ca = Math.cos(-ang), sa = Math.sin(-ang); if (![[0.95, 2.15], [-0.95, 2.15], [0.95, -2.15], [-0.95, -2.15]].every(([dx, dz]) => pointInPoly(x + dx * ca + dz * sa, z - dx * sa + dz * ca, a.p))) continue;
      cand.push([x, z]);
    }
    for (let i = cand.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [cand[i], cand[j]] = [cand[j], cand[i]]; }
    let inLot = 0; const want = Math.random() < 0.5 ? 2 : 3;
    for (const [x, z] of cand) { if (inLot >= want) break; if (spots.some(s => Math.hypot(s[0] - x, s[1] - z) < 5.5)) continue; spots.push([x, z, -ang + (Math.random() < 0.5 ? Math.PI : 0)]); inLot++; }
  }
  for (const c of W.deckCars || []) spots.push(c); // cars parked on Cobb Deck's levels
  for (const c of map.cars || []) spots.push(c); // hand-placed cars (the pickup in the Park Place driveway)
  // road junctions: no cars near any point where two streets meet
  const seen = new Map(), ends = [];
  map.roads.forEach((r, ri) => { if (STREET0[r.t]) for (const q of r.p) { const k = Math.round(q[0]) + ',' + Math.round(q[1]); const s = seen.get(k) || new Set(); s.add(ri); seen.set(k, s); if (s.size === 2) ends.push(q); } });
  const nearJunction = (x, z) => ends.some(q => Math.abs(q[0] - x) < 14 && Math.abs(q[1] - z) < 14 && Math.hypot(q[0] - x, q[1] - z) < 14);
  // street cars: traffic stopped in the lanes and cars parked along the curbs
  const STREET = STREET0; void { primary: 1, secondary: 1, tertiary: 1, residential: 1, unclassified: 1, living_street: 1, service: 0.35 };
  for (const r of map.roads) {
    const dens = STREET[r.t]; if (!dens) continue;
    for (let i = 0; i + 1 < r.p.length; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 10) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, rx = -dz, rz = dx;
      for (let s = 7 + Math.random() * 6; s < L - 7; s += rand(7, 15)) {
        if (Math.random() > 0.28 * dens) continue;
        const wide = r.w >= 9, park = !wide || Math.random() < 0.35;
        const side = Math.random() < 0.5 ? 1 : -1;
        const off = park ? side * (r.w / 2 - 1.15) : side * (r.w >= 12 ? rand(1.8, 4.6) : r.w / 4);
        const x = ax + dx * s + rx * off, z = az + dz * s + rz * off;
        if (r.w < 6 && !park) continue;
        if (insideBuilding(x, z) || x < W.bounds[0] + 3 || x > W.bounds[2] - 3 || z < W.bounds[1] + 3 || z > W.bounds[3] - 3) continue;
        if (nearJunction(x, z) || spots.some(q => Math.hypot(q[0] - x, q[1] - z) < 9)) continue;
        if (spots.filter(q => Math.abs(q[0] - x) < 30 && Math.abs(q[1] - z) < 30 && Math.hypot(q[0] - x, q[1] - z) < 30).length >= 2) continue; // no clusters
        // drive on the right: heading follows the road on the right-hand side, opposite on the left
        const heading = Math.atan2(dx, dz) + (side < 0 ? 0 : Math.PI); // nose pointing the way that lane drives
        spots.push([x, z, heading]);
      }
    }
  }
  spots.length = Math.min(spots.length, 380);
  const n = spots.length; W.carCount = n; if (!n) return;
  // varied cartoon cars: mostly sedans and hatchbacks in lots, SUVs, pickups, vans and the odd coupe
  const kinds = ['sedan', 'sedan', 'sedan', 'hatch', 'hatch', 'suv', 'suv', 'pickup', 'van', 'coupe'];
  const built = buildCarMeshes(scene, spots, (s, i) => s[3] ? pick(['sedan', 'hatch', 'suv']) : kinds[(i * 7 + 3) % kinds.length]);
  W.carMeshes = built.meshes;
  for (const s of spots) { const [x, z, a, y = 0] = s, G = built.dims.get(s); addPoly(rotRect(x, z, a, G.Wd, G.L), y + G.H, y ? { y0: y } : {}); }

}

// "Classic" look: baked ambient occlusion on the ground. Soft dark halos where walls meet the lawn and
// a darker patch under every canopy, painted once into the ground colour map (no per-frame cost)
function bakeGroundAO(tex, map) {
  const c = tex.image, x = c.getContext('2d'), px = c.width, S = W.size, k = px / S, tf = q => [(q[0] + S / 2) * k, (q[1] + S / 2) * k];
  x.save(); x.globalCompositeOperation = 'multiply';
  x.lineJoin = 'round'; x.strokeStyle = 'rgba(70,90,60,0.16)';
  for (const w of [5.5, 3.5, 1.8]) { x.lineWidth = w * k; for (const b of map.buildings) { drawPoly(x, b.p, tf); x.stroke(); } }
  const pts = W.treePts || [], pine = W.treePine || [];
  pts.forEach(([tx, tz], i) => { const [cx, cy] = tf([tx, tz]), r = (pine[i] ? 2.6 : 4.8) * k, g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(40,70,30,0.55)'); g.addColorStop(0.55, 'rgba(70,100,55,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); });
  x.restore(); tex.needsUpdate = true;
}
function sky(scene) {
  const g = new THREE.SphereGeometry(2500, 24, 12);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x2f86e6) }, bot: { value: new THREE.Color(0xb4dcfa) } },
    vertexShader: 'varying vec3 vp; void main(){ vp=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vp; void main(){ float h=pow(clamp(normalize(vp).y,0.,1.),0.55); gl_FragColor=vec4(mix(bot,top,h),1.);\n#include <colorspace_fragment>\n}',
  });
  const s = new THREE.Mesh(g, m); s.renderOrder = -1; scene.add(s);
  // a few puffy cartoon clouds
  const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xb8c6d4, roughness: 1, fog: false }), cg = new THREE.SphereGeometry(1, 16, 12);
  for (let i = 0; i < 30; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 6; j++) { const r = rand(9, 19), b = new THREE.Mesh(cg, cm); b.scale.setScalar(r); b.position.set(j * 12 - 30 + rand(-3, 3), rand(-2, 5) + (j % 2) * 4, rand(-7, 7)); c.add(b); }
    const a = rand(0, Math.PI * 2), r = rand(300, 1100); c.position.set(Math.cos(a) * r, rand(220, 320), Math.sin(a) * r); c.scale.y = 0.5; scene.add(c);
  }
}

export async function loadWorld(onProgress) {
  const res = await fetch('map.json');
  const total = +res.headers.get('content-length') || 250000;
  const reader = res.body.getReader(); const chunks = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress(Math.min(0.9, got / total) * 0.6); }
  const map = JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
  G.map = map; W.bounds = map.bounds; W.play = map.play || null;
  try { const r = await fetch('sim/fields.json'); if (r.ok) W.bakedFields = await r.json(); } catch (e) { } // trees on the open lawns, as the game server has them
  return map;
}


/* a line of parallel parking spaces along both kerbs of Stadium Drive: asphalt bays with white stall marks, some cars in them */
function stadiumParking(map, scene) {
  const P = [], I = [], C = []; const quad = (pts, cl) => { const n = P.length / 3; for (const [x, y, z] of pts) { P.push(x, y, z); C.push(cl.r, cl.g, cl.b); } I.push(n, n + 2, n + 1, n, n + 3, n + 2); };
  const asph = new THREE.Color('#5c6067'), paint = new THREE.Color('#eeeeea'), SL = 6.2, BW = 2.5;
  const others = map.roads.filter(r => r.n !== 'Stadium Drive' && STREET0[r.t]), segD = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], L = ex * ex + ez * ez || 1; let t = ((x - a[0]) * ex + (z - a[1]) * ez) / L; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); };
  const nearRoad = (x, z) => others.some(r => { for (let i = 0; i + 1 < r.p.length; i++) if (segD(x, z, r.p[i], r.p[i + 1]) < r.w / 2 + 1.5) return true; return false; });
  const nearJunction = (x, z) => others.some(r => r.p.some(q => Math.hypot(q[0] - x, q[1] - z) < 13) && r.p.some((q, i) => i + 1 < r.p.length && segD(x, z, q, r.p[i + 1]) < 13));
  const lots = map.areas.filter(a => a.k === 'parking' || a.k === 'pitch' || a.k === 'plaza');
  const bad = (x, z) => insideBuilding(x, z) || nearRoad(x, z) || nearJunction(x, z) || lots.some(a => pointInPoly(x, z, a.p)) || (W.kenanCover && W.kenanCover(x, z));
  let stalls = 0; (map.cars ||= []);
  for (const r of map.roads) if (r.n === 'Stadium Drive') for (let i = 0; i + 1 < r.p.length; i++) {
    const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < SL + 2) continue;
    const dx = (bx - ax) / L, dz = (bz - az) / L, rx = -dz, rz = dx, n = Math.floor((L - 2) / SL), s0 = (L - n * SL) / 2;
    for (const side of [-1, 1]) { const o0 = side * (r.w / 2), o1 = side * (r.w / 2 + BW), at = (s, o, y) => [ax + dx * s + rx * o, y, az + dz * s + rz * o];
      let prevOk = false;
      for (let k = 0; k < n; k++) { const s = s0 + k * SL, sm = s + SL / 2, om = (o0 + o1) / 2;
        const ok = ![[s + 0.3, om], [sm, om], [s + SL - 0.3, om], [sm, o1 + side * 0.4]].some(([ss, oo]) => bad(...[at(ss, oo, 0)[0], at(ss, oo, 0)[2]]));
        if (!ok) { prevOk = false; continue; }
        quad([at(s, o0, 0.035), at(s + SL, o0, 0.035), at(s + SL, o1, 0.035), at(s, o1, 0.035)], asph);
        for (const e of (prevOk ? [s + SL] : [s, s + SL])) quad([at(e - 0.06, o0 + side * 0.15, 0.045), at(e + 0.06, o0 + side * 0.15, 0.045), at(e + 0.06, o1, 0.045), at(e - 0.06, o1, 0.045)], paint);
        quad([at(s, o1 - side * 0.12, 0.045), at(s + SL, o1 - side * 0.12, 0.045), at(s + SL, o1, 0.045), at(s, o1, 0.045)], paint);
        const [cx, , cz] = at(sm, om, 0); (W.clearZones ||= []).push({ x: cx, z: cz, r: 2.6 }); stalls++;
        if (Math.random() < 0.45) map.cars.push([cx, cz, Math.atan2(dx, dz) + (side < 0 ? 0 : Math.PI)]);
        prevOk = true; } } }
  if (!P.length) return 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; scene.add(m);
  return stalls;
}

// the world ends at the play area: everything wholly outside it is dropped, roads are cut off at the edge, and
// anything that only pokes over the edge is pulled back onto it (the land drops away there as a cliff to water)
function cropToPlay(map) {
  if (!W.play) return;
  const cen = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length], inP = (x, z) => inPlay(x, z);
  const fit = p => p.map(([x, z]) => inP(x, z) ? [x, z] : nearestPlay(x, z));
  map.buildings = map.buildings.filter(b => { const out = b.p.filter(([x, z]) => !inP(x, z)).length; return out === 0 || (inP(...cen(b.p)) && out / b.p.length < 0.3); });
  for (const b of map.buildings) if (b.p.some(([x, z]) => !inP(x, z))) b.p = fit(b.p);
  map.areas = map.areas.filter(a => a.k === 'grass' ? true : inP(...cen(a.p))); for (const a of map.areas) if (a.p.some(([x, z]) => !inP(x, z))) a.p = fit(a.p);
  map.areas = map.areas.filter(a => a.p.some(([x, z]) => inP(x, z)));
  const roads = [];
  for (const r of map.roads) { let run = [];
    const flush = () => { if (run.length >= 2) roads.push({ ...r, p: run }); run = []; };
    for (let i = 0; i < r.p.length; i++) { const q = r.p[i], qi = inP(q[0], q[1]);
      if (i > 0) { const a = r.p[i - 1], ai = inP(a[0], a[1]);
        if (ai !== qi) { let lo = 0, hi = 1; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2, x = a[0] + (q[0] - a[0]) * m, z = a[1] + (q[1] - a[1]) * m; (inP(x, z) === ai) ? lo = m : hi = m; } // the crossing point on the edge
          const t = ai ? lo : hi, e = [a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]; if (ai) { run.push(e); flush(); } else run.push(e); } }
      if (qi) run.push(q); }
    flush(); }
  map.roads = roads;
  map.trees = map.trees.filter(([x, z]) => inP(x, z)); map.props = map.props.filter(q => inP(q[1], q[2]));
  map.cars = (map.cars || []).filter(([x, z]) => inP(x, z)); map.shops = map.shops.filter(s => inP(s.x, s.z));
}
// sheer rock cliff along the edge of the play area, dropping to water far below
function buildCliffs(scene) {
  const DROP = 70, P = [], C = [], I = [], rock = [new THREE.Color('#8a7a66'), new THREE.Color('#7a6b59'), new THREE.Color('#968671'), new THREE.Color('#6c5e4f')];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rows = [0.05, -1.2, -5, -12, -24, -40, -DROP], outAt = [0, 0.6, 1.8, 3.2, 5.5, 8, 12];
  for (const poly of W.play) for (let i = 0; i < poly.length; i++) {
    const A = poly[i], B = poly[(i + 1) % poly.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.5) continue;
    const n = Math.max(1, Math.ceil(L / 6)), ex = (B[0] - A[0]) / L, ez = (B[1] - A[1]) / L; let nx = ez, nz = -ex;
    const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2; if (inPlay(mx + nx * 1.5, mz + nz * 1.5)) { nx = -nx; nz = -nz; }
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, x0 = A[0] + (B[0] - A[0]) * t0, z0 = A[1] + (B[1] - A[1]) * t0, x1 = A[0] + (B[0] - A[0]) * t1, z1 = A[1] + (B[1] - A[1]) * t1;
      const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2; if (inPlay(xm + nx * 1.5, zm + nz * 1.5)) continue; // a shared edge inside the other play area: no cliff
      const jit = (x, z, r) => { const h = Math.sin(x * 12.9898 + z * 78.233 + r * 37.7) * 43758.5453; return h - Math.floor(h); }; // stable per-corner bumps so pieces join up
      const base = P.length / 3;
      for (let r = 0; r < rows.length; r++) for (const [x, z] of [[x0, z0], [x1, z1]]) { const o = outAt[r] * (0.6 + 0.8 * jit(x, z, r)) * (r ? 1 : 0), y = rows[r] + (r && r < rows.length - 1 ? (jit(z, x, r) - 0.5) * 2 : 0);
        P.push(x + nx * (o - 0.12), y, z + nz * (o - 0.12)); /* the face splays out a little toward its foot, so you see the rock from the edge */ const c = r === 0 ? new THREE.Color('#5e7d3a') : rock[(r + Math.floor(jit(x, z, 9) * 4)) % 4]; C.push(c.r, c.g, c.b); }
      for (let r = 0; r + 1 < rows.length; r++) { const a = base + r * 2, b = a + 1, c = a + 2, d = a + 3; I.push(a, c, b, b, c, d); }
    } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
  // the sea far below, with a pale foam band where it meets the rock
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: 0x2f7fb0, roughness: 0.35, metalness: 0.1 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -DROP + 6; scene.add(sea);
  W.sea = sea;
}
// The world is built with a fixed random seed, so every browser and the game server get exactly the same trees,
// props and walls (online play names them by position). Math.random goes back to normal afterwards.
// the build grid's angle (degrees): the strongest building-edge direction (mod 90°), weighted by length, refined on the big named halls
export function buildGridAngle(map) {
    const bins = new Float64Array(90);
    for (const b of map.buildings) for (let i = 0; i < b.p.length; i++) { const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let a = Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI; a = ((a % 90) + 90) % 90; bins[Math.floor(a) % 90] += L; }
    let best = 0, bv = -1; for (let i = 0; i < 90; i++) { const v = bins[i] + bins[(i + 1) % 90] + bins[(i + 89) % 90]; if (v > bv) { bv = v; best = i; } }
    let sw = 0, sa = 0; // refine: mean of the long edges of the named campus halls near the peak
    for (const b of map.buildings.filter(b => b.n && b.h > 8)) for (let i = 0; i < b.p.length; i++) { const p = b.p[i], q = b.p[(i + 1) % b.p.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let a = Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI; a = ((a % 90) + 90) % 90; if (Math.abs(a - best - 0.5) < 2) { sw += L * L; sa += a * L * L; } }
    const ang = sw ? sa / sw : best + 0.5;
    return ang;
}
export function buildWorld(map, scene, hi) {
  W.scene = scene; /* for damage overlays added later */
  const real = Math.random; let s = 0x2f6b9d1; Math.random = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // restart the sequence from a key at each building and each build step: a small difference in one place (text widths,
  // canvas pixels) can't then shift every random choice that comes after it
  W.reseed = key => { let h = 0x811c9dc5; for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); s = h | 0; };
  const seeded = Math.random; let calls = 0; Math.random = () => { calls++; return seeded(); }; W.rcount = () => calls; // (call count: lets two machines check they built the same world)
  try { return buildWorldSeeded(map, scene, hi); } finally { Math.random = real; W.reseed = () => {}; }
}
// a fingerprint of the collision world: equal on every machine that built the same world
export function worldPrint() { const h = a => a.reduce((s, v) => (s * 31 + Math.round(v * 10)) % 1000000007, 7);
  return { circles: W.circles.length, cs: h(W.circles.flatMap(c => [c.x, c.z, c.r])), polys: W.polys.length, ps: h(W.polys.flatMap(o => [o.x0, o.z0, o.h || 0])), pieces: (W.wallPieces || []).length, gl: (W.glassList || []).length, spots: W.spots.length, ss: h(W.spots.flatMap(s => [s.x, s.z])) }; }
function buildWorldSeeded(map, scene, hi) {
  W.reseed?.('step0');
  cropToPlay(map);
  W.reseed?.('step1');
  enlargeStudyCenter(map, 1.4);
  W.reseed?.('step2');
  const tex = new THREE.CanvasTexture(macroCanvas(map, 2048, PAL, drawPoly));
  W.reseed?.('step3');
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = G.renderer.capabilities.getMaxAnisotropy();
  W.reseed?.('step4');
  const gm = toon(0xffffff, { map: tex, roughness: 0.95, noCache: true }); groundDetail(gm);
  W.reseed?.('step5');
  let gGeo = new THREE.PlaneGeometry(W.size, W.size);
  W.reseed?.('step6');
  if (W.play) { const parts = W.play.map(p => { const sg = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)))); const ps = sg.attributes.position, uv = sg.attributes.uv;
      for (let i = 0; i < ps.count; i++) uv.setXY(i, (ps.getX(i) + W.size / 2) / W.size, (ps.getY(i) + W.size / 2) / W.size); return sg; });
    gGeo = parts[0]; for (const q of parts.slice(1)) { const extra = new THREE.Mesh(q, gm); extra.rotation.x = -Math.PI / 2; extra.receiveShadow = true; extra.renderOrder = -20; scene.add(extra); } } // the land stops at the edge of the play area
  const ground = new THREE.Mesh(gGeo, gm);
  W.reseed?.('step7');
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = -20; scene.add(ground);
  W.reseed?.('step8');
  buildCrispGround(map, scene, gm);
  W.reseed?.('step9');
  if (W.play) buildCliffs(scene); else { const outer = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), toon(0x5a9f3a, { roughness: 0.95 })); outer.rotation.x = -Math.PI / 2; outer.position.y = -0.4; outer.renderOrder = -21; scene.add(outer); }
  W.reseed?.('step10');
  W.mapCanvas = makeGroundCanvas(map, 2048, true);
  /* double-sided walls cast shadows from both faces, which speckles them with self-shadow (the flicker at tower walls and
     building corners): cast from the back faces only */
  W.reseed?.('step11');
  queueMicrotask(() => scene.traverse(o => { const ms = o.isMesh ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m && m.side === THREE.DoubleSide && m.shadowSide == null) m.shadowSide = THREE.BackSide; }));
  W.reseed?.('step12');
  buildBuildings(map, scene);
  W.reseed?.('step13');
  openDoorways(map);
  W.reseed?.('step14');
  const byK = Object.fromEntries(map.pois.map(p => [p.k, p]));
  W.reseed?.('step15');
  scene.add(bellTower(byK.bell), oldWell(byK.well), thePit(byK.pit));
  W.reseed?.('step16');
  { const sb = map.buildings.find(b => b.lm === 'battle'); if (sb) buildStudyCenter(scene, map, sb); }
  W.reseed?.('step17');
  { const pb = map.buildings.find(b => b.lm === 'parkpl' && b.anchor); if (pb) try { buildParkPlace(scene, map, pb); } catch (e) { console.warn('park place', e); } }
  W.reseed?.('step18');
  if (W.suttons) buildSuttons(scene, W.suttons);
  W.reseed?.('step19');
  for (const cb of map.buildings) if (cb.corner) try { cornerFront(scene, cb, cb.corner.look, cb.corner.edge); if (cb.corner.look === 'starbucks') cornerSignals(scene, map, cb, cb.corner.edge); } catch (e) { console.warn('corner front', e); }
  W.reseed?.('step20');
  { const cs = (map.shops || []).find(s => s.look === 'canes'); const cb = cs && map.buildings.find(b => pointInPoly(cs.x, cs.z, b.p)); if (cb) try { canesMural(THREE, scene, cb); } catch (e) { console.warn('canes mural', e); } }
  W.reseed?.('step21');
  const lmStart = scene.children.length;
  W.reseed?.('step22');
  { const qd = ['Alderman Residence Hall', 'Kenan Residence Hall', 'McIver Residence Hall'].map(n => map.buildings.find(b => b.n === n)).filter(Boolean);
    if (qd.length) { let fx = 0, fz = 0; for (const b of qd) { let x = 0, z = 0; b.p.forEach(q => { x += q[0]; z += q[1]; }); fx += x / b.p.length; fz += z / b.p.length; } fx /= qd.length; fz /= qd.length;
      for (const b of qd) try { buildQuadDorm(scene, b, [fx, fz]); } catch (e) { console.warn('quad dorm', b.n, e); } } }
  W.reseed?.('step23');
  { const sw = map.buildings.find(b => b.n === 'Swain Hall'); if (sw) try { buildSwain(scene, sw); } catch (e) { console.warn('swain', e); } }
  W.reseed?.('step24');
  { const dv = map.buildings.find(b => b.n === 'Davie Hall'); if (dv) try { buildDavie(scene, dv); } catch (e) { console.warn('davie', e); } }
  W.reseed?.('step25');
  { const ho = map.buildings.find(b => b.n === 'Henry Owl Building'); if (ho) try { buildHenryOwl(scene, ho); } catch (e) { console.warn('henry owl', e); } }
  W.reseed?.('step26');
  { const ne = map.buildings.find(b => b.n === 'New East'); if (ne) try { buildNewEast(scene, ne); } catch (e) { console.warn('new east', e); } }
  W.reseed?.('step27');
  { const pb = map.buildings.find(b => b.n === 'Peabody Hall'); if (pb) try { buildPeabody(scene, pb); } catch (e) { console.warn('peabody', e); } }
  W.reseed?.('step28');
  { const ph = map.buildings.find(b => b.n === 'Phillips Hall'); if (ph) try { buildPhillips(scene, ph); } catch (e) { console.warn('phillips', e); } }
  W.reseed?.('step29');
  { const mh = map.buildings.find(b => b.n === 'Memorial Hall'); if (mh) try { buildMemorial(scene, mh); } catch (e) { console.warn('memorial', e); } }
  W.reseed?.('step30');
  for (const nm of ['Old East', 'Old West']) { const oe = map.buildings.find(b => b.n === nm); if (oe) try { buildOldEast(scene, oe); } catch (e) { console.warn(nm, e); } }
  W.reseed?.('step31');
  { const sbB = map.buildings.find(b => b.n === 'South Building'); if (sbB) try { buildSouthBuilding(scene, sbB); } catch (e) { console.warn('south building', e); } }
  W.reseed?.('step32');
  { const pb = map.buildings.find(b => b.po); if (pb) try { buildPostOffice(scene, pb); } catch (e) { console.warn('post office', e); } }
  W.reseed?.('step33');
  try { buildSundial(scene, map); } catch (e) { console.warn('sundial', e); }
  W.reseed?.('step34');
  { const ub = map.buildings.find(b => b.n === 'Graham Student Union'), pit = (map.pois || []).find(p => p.k === 'pit'); if (ub && pit) { try { buildUnion(scene, ub, [pit.x, pit.z]); } catch (e) { console.warn('union', e); } try { buildUnionSouth(scene, ub); } catch (e) { console.warn('union south', e); } } }
  W.reseed?.('step35');
  { const cen = a => [a.p.reduce((s, q) => s + q[0], 0) / a.p.length, a.p.reduce((s, q) => s + q[1], 0) / a.p.length], pit = map.areas.filter(a => a.k === 'pitch' && a.p.length === 4);
    const dor = pit.find(a => { const [x, z] = cen(a); return Math.hypot(x - 589, z - 379) < 8; }); if (dor) try { buildDorrance(scene, dor.p); } catch (e) { console.warn('dorrance', e); }
    const hk = pit.filter(a => { const [x, z] = cen(a); return x > 550 && x < 705 && z > 190 && z < 310; }); if (hk.length) try { buildHooker(scene, hk.map(a => a.p)); } catch (e) { console.warn('hooker', e); } }
  W.reseed?.('step36');
  { const sr = map.buildings.find(b => b.n === 'Student Recreation Center'); if (sr) try { buildSRC(scene, sr, [295.8, 334.9], [291.3, 315.6]); } catch (e) { console.warn('src', e); } }
  W.reseed?.('step37');
  { const pg = map.buildings.find(b => b.n === 'Paul Green Theatre'); if (pg) try { buildPaulGreen(scene, pg); } catch (e) { console.warn('paul green', e); } }
  W.reseed?.('step38');
  try { buildTennis(scene, map); } catch (e) { console.warn('tennis', e); }
  W.reseed?.('step39');
  { const fa = map.areas.find(a => a.k === 'pitch' && a.p.length >= 4 && Math.abs(a.p.reduce((s, q) => s + q[0], 0) / a.p.length - 273) < 4 && Math.abs(a.p.reduce((s, q) => s + q[1], 0) / a.p.length - 574) < 4); if (fa) try { buildKenan(scene, fa.p); } catch (e) { console.warn('kenan', e); } }
  W.reseed?.('step40');
  { const cd = map.buildings.find(b => b.n === 'Cobb Parking Deck'); if (cd) try { buildDeck(scene, cd); } catch (e) { console.warn('cobb deck', e); } }
  W.reseed?.('step41');
  { const mb = map.buildings.find(b => b.n === 'Morehead Planetarium'); if (mb) try { buildMorehead(scene, mb); } catch (e) { console.warn('morehead', e); } }
  W.reseed?.('step42');
  { const cm = map.buildings.find(b => b.n === 'Carmichael Auditorium'); if (cm) try { buildCarmichael(scene, cm, [543.1, 234.6], [558.9, 301.6]); } catch (e) { console.warn('carmichael', e); } }
  W.reseed?.('step43');
  { const rb = map.buildings.find(b => b.n === 'ROTC'); if (rb) try { buildROTC(scene, rb, [-179.8, 319.8], [-163.1, 355.7]); } catch (e) { console.warn('rotc', e); } }
  W.reseed?.('step44');
  { const cb = map.buildings.find(b => b.n === 'Chase Dining Hall'); if (cb) try { buildChase(scene, cb); } catch (e) { console.warn('chase', e); } }
  W.reseed?.('step45');
  { const rb = map.buildings.find(b => b.n === "Ram's Head Recreation Center"); if (rb) try { buildRamsHead(scene, rb); } catch (e) { console.warn('rams head', e); } }
  W.reseed?.('step46');
  try { buildRamsCourtyard(scene, map); } catch (e) { console.warn('rams courtyard', e); }
  W.reseed?.('step47');
  { const cen = a => [a.p.reduce((s, q) => s + q[0], 0) / a.p.length, a.p.reduce((s, q) => s + q[1], 0) / a.p.length], pit = map.areas.filter(a => a.k === 'pitch'), near = (a, x, z, r) => { const [cx, cz] = cen(a); return Math.hypot(cx - x, cz - z) < r; };
    const bb = pit.find(a => near(a, 697, 702, 6)); if (bb) try { buildBoshamer(scene, bb.p); } catch (e) { console.warn('boshamer', e); }
    const ks = pit.filter(a => near(a, 589, 763, 14)); /* moved west/south off Boshamer's outfield */ if (ks.length) try { buildKarenShelton(scene, ks.map(a => a.p)); } catch (e) { console.warn('karen shelton', e); }
    const vb = pit.filter(a => [[389, -67], [422, 137], [235, -1], [669, 907], [493, 1047]].some(([x, z]) => near(a, x, z, 4))); if (vb.length) try { buildVolleyball(scene, vb.map(a => a.p)); } catch (e) { console.warn('volleyball', e); }
    const pf = pit.filter(a => a.p.length <= 5 && (near(a, 707, 506, 6) || near(a, 729, 555, 6))); if (pf.length) try { buildPracticeFields(scene, pf.map(a => a.p)); } catch (e) { console.warn('practice fields', e); } }
  W.reseed?.('step48');
  try { buildSASB(scene, map); } catch (e) { console.warn('sasb', e); }
  W.reseed?.('step49');
  { const kp = map.buildings.find(b => b.lm === 'pergola'); if (kp) try { buildKouryPergola(scene, kp); } catch (e) { console.warn('pergola', e); } }
  W.reseed?.('step50');
  try { buildManningRidge(scene, map); } catch (e) { console.warn('manning ridge', e); }
  W.reseed?.('step51');
  try { buildCemetery(scene, map); } catch (e) { console.warn('cemetery', e); }
  W.reseed?.('step52');
  try { buildLabs(scene, map); } catch (e) { console.warn('labs', e); }
  try { buildGenome(scene, map, { addRealWindow }); } catch (e) { console.warn('genome', e); }
  W.reseed?.('step53');
  try { buildLoudermilk(scene, map); } catch (e) { console.warn('loudermilk', e); }
  W.reseed?.('step54');
  try { buildHintonCourts(scene); } catch (e) { console.warn('hinton courts', e); }
  // Carroll Hall and its twin Manning Hall, porticoes facing each other across Polk Place
  W.reseed?.('step55');
  { const cb = map.buildings.find(b => b.n === 'Carroll Hall'); if (cb) try { buildCarroll(scene, cb, [-64.1, 174.4], [-45.3, 215.7], [0.9101, -0.4143]); } catch (e) { console.warn('carroll', e); }
    const mb = map.buildings.find(b => b.n === 'Manning Hall'); if (mb) try { buildCarroll(scene, mb, [138.3, 78.1], [153.4, 111.3], [-0.9101, 0.4143], 18.25 - 8.85, 18.25 + 8.85, 'M A N N I N G   H A L L'); } catch (e) { console.warn('manning', e); } }
  W.reseed?.('step56');
  try { // flat ground pieces the landmarks laid (courts, sand, plazas, pitches, paving): no tall grass grows through them
    const out = [], bb = new THREE.Box3(), P = new THREE.Vector3();
    for (const r of scene.children.slice(lmStart)) { r.updateMatrixWorld(true); r.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (!b) return;
      bb.copy(b).applyMatrix4(o.matrixWorld); if (bb.max.y - bb.min.y > 0.45 || bb.min.y > 0.35 || (bb.max.x - bb.min.x) * (bb.max.z - bb.min.z) < 3) return;
      const pts = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]].map(([x, z]) => { P.set(x, (b.min.y + b.max.y) / 2, z).applyMatrix4(o.matrixWorld); return [P.x, P.z]; });
      if (Math.abs(b.max.z - b.min.z) < 1e-3) { /* a vertical plane laid flat by rotation: use x/y */ const q = [[b.min.x, b.min.y], [b.max.x, b.min.y], [b.max.x, b.max.y], [b.min.x, b.max.y]].map(([x, y]) => { P.set(x, y, 0).applyMatrix4(o.matrixWorld); return [P.x, P.z]; }); out.push(q); return; }
      out.push(pts); }); }
    W.flatGround = out; } catch (e) { console.warn('flat ground', e); }
  W.reseed?.('step57');
  try { W.facadeMoved = declutterFacades(scene.children.slice(lmStart)); } catch (e) { console.warn('declutter', e); }
  W.reseed?.('step58');
  try { W.windowsMade = realizeFakeWindows(scene, scene.children.slice(lmStart), map); } catch (e) { console.warn('windows', e); }
  W.reseed?.('step59');
  finishRealPanes(scene);
  W.reseed?.('step60');
  try { W.mergedSaved = mergeStatic(scene, scene.children.slice(lmStart)); } catch (e) { console.warn('merge', e); }
  W.reseed?.('step61');
  try { W.stadiumStalls = stadiumParking(map, scene); } catch (e) { console.warn('stadium parking', e); }
  W.reseed?.('step62');
  buildTrees(map, scene);
  W.reseed?.('step63');
  buildProps(map, scene);
  W.reseed?.('step64');
  buildCars(map, scene);
  W.reseed?.('step65');
  try { buildBladeGrass(scene, hi, map); } catch (e) { console.warn('blade grass', e); buildGrass(scene); }
  W.reseed?.('step66');
  try { buildBushes(scene, map); } catch (e) { console.warn('bushes', e); }
  W.reseed?.('step67');
  try { buildGrassFlowers(scene, hi); } catch (e) { console.warn('grass flowers', e); } // flowers live in the grass now (the old blocky flower patches are gone)
  bakeGroundAO(tex, map);
  W.reseed?.('step68');
  sky(scene);
  W.reseed?.('step69');
  const tB = performance.now(); try { W.customBodies = makeCustomBreakable(scene, { W, addSeg, addSlab, addFootprint, pointInPoly, near, inSlab, stairH, damageWall }); } catch (e) { console.warn('breakable buildings', e); } W.breakMs = Math.round(performance.now() - tB); // hand-built buildings: breakable walls and solid roofs
}

// The Study Center is built 1.4x its real size so it plays well: scale the outline about the middle of the
// wall facing the walk, so the front stays where the walk ends and the house grows sideways and backwards
function enlargeStudyCenter(map, k) {
  const b = map.buildings.find(q => q.lm === 'battle'), path = map.roads.find(r => r.t === 'gravel');
  if (!b || !path || b._scaled) return; b._scaled = true;
  const [dx, dz] = path.p[1]; let best = null, bd = 1e9;
  for (let i = 0; i < b.p.length; i++) {
    const p = b.p[i], q = b.p[(i + 1) % b.p.length], ex = q[0] - p[0], ez = q[1] - p[1], L2 = ex * ex + ez * ez;
    let t = ((dx - p[0]) * ex + (dz - p[1]) * ez) / L2; t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(p[0] + ex * t - dx, p[1] + ez * t - dz); if (d < bd && L2 > 64) { bd = d; best = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }
  }
  b.p = b.p.map(([x, z]) => [best[0] + (x - best[0]) * k, best[1] + (z - best[1]) * k]);
  const poi = map.pois.find(q => q.k === 'battle'); if (poi) { let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); poi.x = cx / b.p.length; poi.z = cz / b.p.length; }
}

export function worldToMap(x, z, px) { return [(x + W.size / 2) / W.size * px, (z + W.size / 2) / W.size * px]; }
