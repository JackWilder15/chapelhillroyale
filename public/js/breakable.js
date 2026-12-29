// Custom-built buildings (the hand-made landmarks) start life as a solid collision block with no breakable parts, and many
// of their roofs (pitched roofs, porticos, pavilions) have no collision at all. This pass, run once after the world is built,
// gives them the same rules as every other building:
//  - each solid block becomes a hollow shell of wall chunks (~3 m wide, one per storey) that the pickaxe breaks for wood
//  - its roof becomes 4 m tiles you can stand on and break, at the roof's real height (pitched roofs included)
//  - the building's own meshes are cut to match, so a broken chunk leaves a real hole
//  - roofs with nothing under them to stand on (porticos, pavilions, canopies) get solid tops
// Colliders depend only on collider data and mesh shapes, so the browser and the game server's baked copy agree.
import { THREE } from './core.js';

const CH = 4, STORY = 3.5, RC = 4, GC = 3; // wall chunk width, storey height, roof tile, canopy grid
const area = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2); };

export function makeCustomBreakable(scene, H) {
  const { W, addSeg, addSlab, addFootprint, pointInPoly, near, inSlab, stairH, damageWall } = H;
  W.wallPieces ||= []; const TA = performance.now();
  const recs = [], rgrid = new Map(), RG = 4; // wall chunks and roof tiles, for cutting the meshes to match
  const addRec = r => { recs.push(r); const x0 = Math.min(r.ax ?? r.cx, r.bx ?? r.cx) - 2, x1 = Math.max(r.ax ?? r.cx, r.bx ?? r.cx) + 2, z0 = Math.min(r.az ?? r.cz, r.bz ?? r.cz) - 2, z1 = Math.max(r.az ?? r.cz, r.bz ?? r.cz) + 2;
    for (let gx = Math.floor(x0 / RG); gx <= Math.floor(x1 / RG); gx++) for (let gz = Math.floor(z0 / RG); gz <= Math.floor(z1 / RG); gz++) { const k = gx * 65536 + gz; let c = rgrid.get(k); if (!c) rgrid.set(k, c = []); c.push(r); } };
  // a stretch of wall from (ax,az) to (bx,bz) between heights y0..y1, as chunks ~3 m wide and a storey tall, each breakable for wood
  const wallChunks = (ax, az, bx, bz, y0, y1, r) => { const L = Math.hypot(bx - ax, bz - az); if (L < 0.2 || y1 - y0 < 0.3) return;
    const m = Math.max(1, Math.round(L / CH)), n = Math.max(1, Math.round((y1 - y0) / STORY)), sh = (y1 - y0) / n;
    for (let c = 0; c < m; c++) { const sx = ax + (bx - ax) * c / m, sz = az + (bz - az) * c / m, ex = ax + (bx - ax) * (c + 1) / m, ez = az + (bz - az) * (c + 1) / m;
      for (let k = 0; k < n; k++) { const ya = y0 + k * sh, yb = y0 + (k + 1) * sh, seg = addSeg(sx, sz, ex, ez, ya, yb, r);
        const pc = { ranges: [], hp: 250, mid: [(sx + ex) / 2, (ya + yb) / 2, (sz + ez) / 2], obs: [seg] }; seg.piece = pc; W.wallPieces.push(pc);
        addRec({ ax: sx, az: sz, bx: ex, bz: ez, y0: ya, y1: yb, tol: Math.max(0.75, r + 0.5), pc }); } } };
  // ---- 1. solid blocks standing in for whole buildings, storeys or roof slabs (not furniture, not stadium seat rows) ----
  const bodies = [];
  for (const ob of W.polys) {
    if (ob.piece || ob.noBreak || ob.p.length < 3 || !(ob.h >= 2.5) || ob.h - ob.y0 < 0.4) continue;
    let per = 0; for (let i = 0, j = ob.p.length - 1; i < ob.p.length; j = i++) per += Math.hypot(ob.p[i][0] - ob.p[j][0], ob.p[i][1] - ob.p[j][1]);
    const a = area(ob.p); if (a < 6 || 2 * a / per < 1.6) continue; // too small, or a long thin strip (seat rows, kerbs)
    bodies.push({ ob, p: ob.p, y0: ob.y0, H: ob.h, x0: ob.x0, x1: ob.x1, z0: ob.z0, z1: ob.z1 });
  }
  // ---- 2. thin wall lines of hand-built hollow buildings that have no breakable pieces yet ----
  const segs = [], seenSeg = new Set();
  for (const cell of W.grid.values()) for (const ob of cell) if (ob.kind === 'seg' && !seenSeg.has(ob)) { seenSeg.add(ob); segs.push(ob); }
  segs.sort((p, q) => p.ax - q.ax || p.az - q.az || p.bx - q.bx || p.bz - q.bz || p.y0 - q.y0); // the same order everywhere
  const inFp = (x, z) => { let r = false; near(x, z, 0.1, ob => { if (!r && ob.kind === 'fp' && x >= ob.x0 && x <= ob.x1 && z >= ob.z0 && z <= ob.z1 && pointInPoly(x, z, ob.p)) r = true; }); return r; };
  const wallSegs = segs.filter(ob => { if (ob.piece || ob.glass !== undefined || ob.tree || ob.y1 - ob.y0 < 1.8 || ob.y0 < -1 || ob.y1 > 80 || ob.r > 0.7) return false;
    const L = Math.hypot(ob.bx - ob.ax, ob.bz - ob.az); if (L < 0.8) return false;
    const mx = (ob.ax + ob.bx) / 2, mz = (ob.az + ob.bz) / 2, nx = -(ob.bz - ob.az) / L, nz = (ob.bx - ob.ax) / L;
    return inFp(mx + nx * 0.8, mz + nz * 0.8) || inFp(mx - nx * 0.8, mz - nz * 0.8) || inFp(mx, mz); });
  // ---- 3. roof heights: the highest upward-facing surface over each spot, from the meshes themselves ----
  const owned = new Set(); for (const pc of W.wallPieces) for (const r of pc.ranges || []) if (r[0]?.geo) owned.add(r[0].geo); // regular buildings' meshes: already breakable, roofs already solid
  const T0 = performance.now(); const tris = upTris(scene, owned); const T1 = performance.now(); const tm = {};
  const topAt = (x, z, lo, hi) => { let best = -1; for (const t of tris.near(x, z)) { const y = t.yAt(x, z); if (y !== null && y >= lo && y <= hi && y > best) best = y; } return best; };
  let tq = performance.now();
  for (const b of bodies) {
    b.ob.h = -10; if (b.y0 === 0) addFootprint(b.p, b.H); // the block itself stops colliding; a ground block's outline still counts as "inside a building"
    if (b.H - b.y0 >= 2) for (let i = 0; i < b.p.length; i++) { const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length]; wallChunks(ax, az, bx, bz, b.y0, b.H, 0.25); }
    else { // a thick roof slab: its edges still block from the side
      for (let i = 0; i < b.p.length; i++) { const [ax, az] = b.p[i], [bx, bz] = b.p[(i + 1) % b.p.length]; if (Math.hypot(bx - ax, bz - az) > 0.2) addSeg(ax, az, bx, bz, b.y0, b.H, 0.15); } }
    const cells = [];
    for (let x = b.x0 + RC / 2; x < b.x1 + RC / 2; x += RC) for (let z = b.z0 + RC / 2; z < b.z1 + RC / 2; z += RC) { const cx = Math.min(x, b.x1 - 0.1), cz = Math.min(z, b.z1 - 0.1); if (pointInPoly(cx, cz, b.p)) cells.push([cx, cz]); }
    if (!cells.length) { let cx = 0, cz = 0; for (const q of b.p) { cx += q[0]; cz += q[1]; } cells.push([cx / b.p.length, cz / b.p.length]); }
    for (const [cx, cz] of cells) {
      const top = topAt(cx, cz, b.H - 0.6, b.H + 18), y = top > b.H ? top : b.H, h = RC / 2;
      const sq = [[Math.max(b.x0, cx - h), Math.max(b.z0, cz - h)], [Math.min(b.x1, cx + h), Math.max(b.z0, cz - h)], [Math.min(b.x1, cx + h), Math.min(b.z1, cz + h)], [Math.max(b.x0, cx - h), Math.min(b.z1, cz + h)]];
      const slab = addSlab(sq, [], y), pc = { ranges: [], hp: 200, roof: true, mid: [cx, y, cz], obs: [slab] }; slab.piece = pc; W.wallPieces.push(pc);
      addRec({ cx, cz, half: h, ylo: b.H - 0.4, y, pc, roof: true });
    }
  }
  tm.bodies = Math.round(performance.now() - tq); tq = performance.now();
  const gone = new Set(wallSegs);
  for (const ob of wallSegs) { const y0 = ob.y0, y1 = ob.y1; ob.y0 = -20; ob.y1 = -10; wallChunks(ob.ax, ob.az, ob.bx, ob.bz, y0, y1, ob.r); } // its chunks take over
  for (const [k, c] of W.grid) { if (c.some(o => gone.has(o))) W.grid.set(k, c.filter(o => !gone.has(o))); } // and the old line goes altogether (less for the game server to hold)
  tm.segs = Math.round(performance.now() - tq); tq = performance.now();
  // ---- 4. roofs with nothing to stand on: porticos, pavilions, canopies ----
  const bgrid = new Map(), BG = 16; for (const b of bodies) for (let gx = Math.floor((b.x0 - 1) / BG); gx <= Math.floor((b.x1 + 1) / BG); gx++) for (let gz = Math.floor((b.z0 - 1) / BG); gz <= Math.floor((b.z1 + 1) / BG); gz++) { const k = gx + ',' + gz; let c = bgrid.get(k); if (!c) bgrid.set(k, c = []); c.push(b); }
  const inBody = (x, z) => (bgrid.get(Math.floor(x / BG) + ',' + Math.floor(z / BG)) || []).some(b => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1 && pointInPoly(x, z, b.p));
  const held = (x, z, y) => { let ok = false; near(x, z, 0.1, ob => { if (ok) return;
    if (ob.kind === 'slab') ok = Math.abs(ob.y - y) < 0.9 && inSlab(ob, x, z);
    else if (ob.kind === 'poly') ok = ob.h >= y - 0.9 && ob.y0 <= y && x >= ob.x0 && x <= ob.x1 && z >= ob.z0 && z <= ob.z1 && pointInPoly(x, z, ob.p);
    else if (ob.kind === 'stair') { const s = stairH(ob, x, z); ok = s !== null && Math.abs(s - y) < 0.9; } }); return ok; };
  const seen = new Set(), linked = new Set();
  for (const t of tris.list) {
    if (t.maxY < 2.4 || !t.big) continue; // (trims and lamp tops never make a roof)
    for (let gx = Math.floor(t.x0 / GC); gx <= Math.floor(t.x1 / GC); gx++) for (let gz = Math.floor(t.z0 / GC); gz <= Math.floor(t.z1 / GC); gz++) {
      const k = gx + ',' + gz; if (seen.has(k)) continue;
      const cx = (gx + 0.5) * GC, cz = (gz + 0.5) * GC; seen.add(k); if (inBody(cx, cz)) continue;
      const yc = topAt(cx, cz, 2.4, 40); if (!(yc > 0) || held(cx, cz, yc)) continue; // judge the square by the highest roof over it, not whichever triangle came first
      // a real roof covers most of the square, not just its middle (no invisible platforms around lamp heads or signs)
      const pts = [[cx, cz], [cx - 1, cz - 1], [cx + 1, cz - 1], [cx - 1, cz + 1], [cx + 1, cz + 1]], ys = pts.map(([x, z]) => topAt(x, z, 2.4, 40));
      if (ys.filter(y => y > 0).length < 4) continue;
      const y = Math.max(...ys); if (held(cx, cz, y)) continue;
      const sl = addSlab([[cx - GC / 2, cz - GC / 2], [cx + GC / 2, cz - GC / 2], [cx + GC / 2, cz + GC / 2], [cx - GC / 2, cz + GC / 2]], [], y);
      /* a pitched roof added on top of a regular building's flat roof belongs to that roof: hitting it damages the roof, and when the roof
         breaks the slope goes with it, so you drop straight into the building instead of onto the flat roof hidden underneath */
      let rp = null; near(cx, cz, 0.1, ob => { if (!rp && ob.kind === 'slab' && ob.piece && ob.piece.roof && ob.piece.ranges?.length && ob.y < y && y - ob.y < 14 && inSlab(ob, cx, cz)) rp = ob.piece; });
      if (rp) { sl.piece = rp; rp.obs.push(sl); linked.add(rp); }
    }
  }
  tm.canopy = Math.round(performance.now() - tq);
  // ---- 5. cut the buildings' own meshes to match the chunks (the server has no meshes to cut) ----
  /* a slanted roof sitting on a regular building's flat roof: the slope becomes its own breakable tiles (each cuts its own patch
     out of the roof model, like wall chunks), and the flat roof hidden underneath goes, so a broken tile drops you straight into
     the top floor. Little things on the roof (a cupola, chimneys, dormers) go with the tile they stand on. */
  const roofTiles = [];
  const polyArea = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(a) / 2; };
  W.roofTiled = [];
  for (const rp of linked) {
    const base = rp.obs[0], tiles = rp.obs.filter(o => o !== base && o.kind === 'slab' && o.piece === rp), mine = [];
    /* only a truly sloped roof (its tiles cover most of the flat roof) is swapped for tiles; a flat roof with just a sloped band round its edge keeps its roof */
    if (!base.p || tiles.reduce((a, sl) => a + polyArea(sl.p), 0) < 0.6 * polyArea(base.p)) continue;
    W.roofTiled.push(rp.mid ? rp.mid.map(v => Math.round(v)) : null);
    rp.obs = [base];
    for (const sl of tiles) { let cx = 0, cz = 0; for (const [x, z] of sl.p) { cx += x; cz += z; } cx /= sl.p.length; cz /= sl.p.length;
      const pc = { ranges: [], hp: 200, roof: true, mid: [cx, sl.y, cz], obs: [sl] }; sl.piece = pc; W.wallPieces.push(pc); mine.push(pc);
      addRec({ cx, cz, half: GC / 2, ylo: base.y + 0.25, y: sl.y + 0.6, pc, roof: true }); }
    roofTiles.push([rp, base, mine]);
  }
  if (roofTiles.length && !globalThis.HEADLESS) scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || owned.has(o.geometry) || o.userData.roofAtt) return;
    const g = o.geometry; if (!g?.attributes?.position) return; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (bb.max.x - bb.min.x > 6 || bb.max.z - bb.min.z > 6) return; // big roof surfaces are cut tile by tile instead
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    for (const [rp, base, mine] of roofTiles) { if (bb.min.y < base.y - 0.6 || !inSlab(base, cx, cz) || !mine.length) continue;
      let best = mine[0], bd = 1e9; for (const pc of mine) { const d = Math.hypot(pc.mid[0] - cx, pc.mid[2] - cz); if (d < bd) { bd = d; best = pc; } }
      o.userData.roofAtt = true; (best.meshes ||= []).push(o); break; } });
  for (const [rp] of roofTiles) { const keep = rp.meshes; rp.meshes = (keep || []).filter(m => !m.userData.roofAtt); damageWall(rp, 1e9, true); rp.meshes = []; } // the flat roof underneath: gone from the start
  const T2 = performance.now(); let cut = 0; if (!globalThis.HEADLESS && recs.length) cut = cutMeshes(scene, owned, recs, rgrid, RG); const T3 = performance.now();
  return { bodies: bodies.length, walls: wallSegs.length, pieces: recs.length, tris: tris.list.length, msTris: Math.round(T1 - T0), msMid: Math.round(T2 - T1), msCut: Math.round(T3 - T2), cut, tm, msPre: Math.round(T0 - TA) };
}

// every upward-facing triangle (in world space) of the static meshes, bucketed by area for quick lookups
function upTris(scene, owned) {
  const list = [], grid = new Map(), B = 4, v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible || Array.isArray(o.material) || o.material?.transparent) return;
    const g = o.geometry, pos = g?.attributes?.position; if (!pos || pos.count > 400000 || owned.has(g)) return;
    if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); if (bb.max.y < 2.4) return;
    const idx = g.index, n = idx ? idx.count : pos.count;
    for (let i = 0; i + 2 < n; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(i + k) : i + k).applyMatrix4(o.matrixWorld);
      e1.subVectors(v[1], v[0]); e2.subVectors(v[2], v[0]); nrm.crossVectors(e1, e2); const len = nrm.length(); if (len < 1e-6) continue; nrm.divideScalar(len);
      if (Math.abs(nrm.y) < 0.3) continue; // walls
      const maxY = Math.max(v[0].y, v[1].y, v[2].y); if (maxY < 2.4) continue;
      const t = { a: [v[0].x, v[0].y, v[0].z], b: [v[1].x, v[1].y, v[1].z], c: [v[2].x, v[2].y, v[2].z], maxY, big: len * Math.abs(nrm.y) / 2 > 0.3,
        x0: Math.min(v[0].x, v[1].x, v[2].x), x1: Math.max(v[0].x, v[1].x, v[2].x), z0: Math.min(v[0].z, v[1].z, v[2].z), z1: Math.max(v[0].z, v[1].z, v[2].z) };
      t.yAt = (x, z) => { const [ax, ay, az] = t.a, [bx, by, bz] = t.b, [cx, cy, cz] = t.c;
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) return null;
        const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
        if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) return null; return l1 * ay + l2 * by + l3 * cy; };
      if (t.x1 - t.x0 > 60 || t.z1 - t.z0 > 60) continue; // the sky dome, ground sheets: not roofs
      list.push(t);
      for (let gx = Math.floor(t.x0 / B); gx <= Math.floor(t.x1 / B); gx++) for (let gz = Math.floor(t.z0 / B); gz <= Math.floor(t.z1 / B); gz++) { const k = gx + ',' + gz; let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(t); }
    }
  });
  return { list, near: (x, z) => grid.get(Math.floor(x / B) + ',' + Math.floor(z / B)) || [] };
}

// split each building mesh's triangles into the chunks they belong to (fine enough that a chunk is a clean hole)
function cutMeshes(scene, owned, recs, rgrid, RG) {
  const MAXE = 3.0, todo = []; // (meshes other walls already own keep their layout)
  let X0 = 1e9, X1 = -1e9, Z0 = 1e9, Z1 = -1e9; for (const r of recs) { const xs = r.roof ? [r.cx] : [r.ax, r.bx], zs = r.roof ? [r.cz] : [r.az, r.bz]; X0 = Math.min(X0, ...xs); X1 = Math.max(X1, ...xs); Z0 = Math.min(Z0, ...zs); Z1 = Math.max(Z1, ...zs); }
  const touches = bb => { if (bb.max.x < X0 - 3 || bb.min.x > X1 + 3 || bb.max.z < Z0 - 3 || bb.min.z > Z1 + 3) return false;
    for (let gx = Math.floor(bb.min.x / RG); gx <= Math.floor(bb.max.x / RG); gx++) for (let gz = Math.floor(bb.min.z / RG); gz <= Math.floor(bb.max.z / RG); gz++) if (rgrid.has(gx * 65536 + gz)) return true; return false; };
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material?.transparent) return;
    const g = o.geometry; if (!g?.attributes?.position || owned.has(g) || o.userData.roofAtt || g.attributes.position.count > 300000) return; // (face groups don't matter: one material; roof-top bits go whole with their tile)
    if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); if (bb.max.y > 0.4 && touches(bb)) todo.push(o);
  });
  const owner3 = (x, y, z) => { // which chunk a point on a building belongs to (null: leave it be)
    const c = rgrid.get(Math.floor(x / RG) * 65536 + Math.floor(z / RG)); if (!c) return null; const w0 = x, w1 = y, w2 = z;
    let best = null, bd = 1e9;
    for (const r of c) {
      if (r.roof) { if (w1 > r.ylo && w1 < r.y + 0.6 && Math.abs(w0 - r.cx) <= r.half + 1.2 && Math.abs(w2 - r.cz) <= r.half + 1.2) { const d = Math.hypot(w0 - r.cx, w2 - r.cz) * 0.01; if (d < bd) { bd = d; best = r.pc; } } continue; }
      if (w1 < r.y0 - 0.3 || w1 > r.y1 + 0.3) continue;
      const ex = r.bx - r.ax, ez = r.bz - r.az, L2 = ex * ex + ez * ez, t = ((w0 - r.ax) * ex + (w2 - r.az) * ez) / L2; if (t < -0.02 || t > 1.02) continue;
      const d = Math.hypot(w0 - r.ax - ex * t, w2 - r.az - ez * t); if (d < r.tol && d + 0.5 < bd) { bd = d + 0.5; best = r.pc; }
    }
    return best; };
  const owner = w => owner3(w[0], w[1], w[2]);
  const wv = new THREE.Vector3();
  let nT = 0;
  for (const o of todo) {
    const g0 = o.geometry, P = g0.attributes.position.array, I = g0.index ? g0.index.array : null, e = o.matrixWorld.elements;
    const nTri = Math.floor((I ? I.length : g0.attributes.position.count) / 3); nT += nTri;
    const vx = i => e[0] * P[i * 3] + e[4] * P[i * 3 + 1] + e[8] * P[i * 3 + 2] + e[12], vy = i => e[1] * P[i * 3] + e[5] * P[i * 3 + 1] + e[9] * P[i * 3 + 2] + e[13], vz = i => e[2] * P[i * 3] + e[6] * P[i * 3 + 1] + e[10] * P[i * 3 + 2] + e[14];
    // quick look first: which triangles sit on a chunk at all (most of a big shared mesh doesn't)
    const hitTri = new Uint8Array(nTri); let any = false;
    for (let t = 0; t < nTri; t++) {
      const a = I ? I[t * 3] : t * 3, b = I ? I[t * 3 + 1] : t * 3 + 1, c = I ? I[t * 3 + 2] : t * 3 + 2;
      const ax = vx(a), ay = vy(a), az = vz(a), bx = vx(b), by = vy(b), bz = vz(b), cx = vx(c), cy = vy(c), cz = vz(c);
      let hit = !!owner3((ax + bx + cx) / 3, (ay + by + cy) / 3, (az + bz + cz) / 3);
      if (!hit && Math.max(Math.hypot(ax - bx, ay - by, az - bz), Math.hypot(bx - cx, by - cy, bz - cz), Math.hypot(cx - ax, cy - ay, cz - az)) > MAXE) hit = !!(owner3(ax, ay, az) || owner3(bx, by, bz) || owner3(cx, cy, cz));
      if (hit) { hitTri[t] = 1; any = true; }
    }
    if (!any) continue;
    const src = g0.index ? g0.toNonIndexed() : g0, names = Object.keys(src.attributes), A = names.map(k => src.attributes[k]);
    const mw = o.matrixWorld, out = [], keep = [];
    const vert = i => { const r = A.map(a => { const s = a.itemSize, arr = []; for (let c = 0; c < s; c++) arr.push(a.array[i * s + c]); return arr; }); wv.fromBufferAttribute(src.attributes.position, i).applyMatrix4(mw); r.w = [wv.x, wv.y, wv.z]; return r; };
    const mix = (p, q) => { const r = p.map((a, k) => a.map((x, c) => (x + q[k][c]) / 2)); r.w = p.w.map((x, c) => (x + q.w[c]) / 2); return r; };
    const dist = (p, q) => Math.hypot(p.w[0] - q.w[0], p.w[1] - q.w[1], p.w[2] - q.w[2]);
    const emit = (t, depth) => {
      const pc = owner([0, 1, 2].map(c => (t[0].w[c] + t[1].w[c] + t[2].w[c]) / 3));
      const d = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])], m = Math.max(...d);
      // big faces get split so each chunk owns its own part (and a face that only partly crosses a wall still gets its share)
      if (m > MAXE && depth < 8 && (pc || [t[0], t[1], t[2]].some(v => owner(v.w)))) { const i = d.indexOf(m), a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3], mm = mix(a, b); emit([a, mm, c], depth + 1); emit([mm, b, c], depth + 1); return; }
      out.push({ t, pc });
    };
    for (let i = 0; i < nTri; i++) if (hitTri[i]) emit([vert(i * 3), vert(i * 3 + 1), vert(i * 3 + 2)], 0); else keep.push(i);
    if (!out.some(r => r.pc)) continue;
    const order = new Map(); out.forEach(r => { if (r.pc && !order.has(r.pc)) order.set(r.pc, order.size); });
    out.sort((p, q) => (p.pc ? order.get(p.pc) + 1 : 0) - (q.pc ? order.get(q.pc) + 1 : 0));
    const geo = new THREE.BufferGeometry(), nK = keep.length * 3, nV = nK + out.length * 3;
    names.forEach((k, ai) => { const s = A[ai].itemSize, sa = A[ai].array, arr = new Float32Array(nV * s); let o2 = 0;
      for (const t of keep) for (let v = t * 3; v < t * 3 + 3; v++) for (let c = 0; c < s; c++) arr[o2++] = sa[v * s + c];
      for (const r of out) for (const v of r.t) for (let c = 0; c < s; c++) arr[o2++] = v[ai][c]; geo.setAttribute(k, new THREE.BufferAttribute(arr, s)); });
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const buf = { geo }; let i0 = 0;
    while (i0 < out.length) { const pc = out[i0].pc; let i1 = i0; while (i1 < out.length && out[i1].pc === pc) i1++; if (pc) pc.ranges.push([buf, nK + i0 * 3, nK + i1 * 3]); i0 = i1; }
    o.geometry = geo;
    const m = o.material; if (m && m.side !== THREE.DoubleSide) { m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide; m.needsUpdate = true; } // see in through a hole
  }
  return [todo.length, nT];
}
