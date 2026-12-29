// Hollow buildings: exterior walls with doors, floors, stairwells, rooms and furniture
import { THREE, rand, pick } from './core.js';
import { addSeg, addSlab, addStair, addPoly, pointInPoly } from './world.js';
// buildings whose landmark module draws every window itself: no generic openings underneath (they only doubled up)
export const OWN_WINDOWS = new Set(['ROTC', 'Davie Hall', 'Loudermilk Center for Excellence']);

const EXT_T = 0.36, INT_T = 0.2, DOOR_H = 3.0, STAIR_L = 6.6, LANE = 1.65; // roomy, game-scale doors and stairs

// ---------- geometry buffer ----------
export class GeoBuf {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }
  quad(a, b, c, d, n, uvs, col) {
    for (const [p, t] of [[a, uvs[0]], [b, uvs[1]], [c, uvs[2]], [a, uvs[0]], [c, uvs[2]], [d, uvs[3]]]) {
      this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(t[0], t[1]); this.col.push(col.r, col.g, col.b);
    }
  }
  // box along a line from (ax,az) to (bx,bz), thickness t, between heights y0..y1. u0 = distance offset for UVs
  // opts.vs: vertical UV scale (1 / storey height, so one window bay per floor); opts.inner: {buf, col, sign} sends the
  // inward-facing long face to another buffer (plain plaster inside instead of outside brick)
  wall(ax, az, bx, bz, y0, y1, t, col, u0 = 0, opts = {}) {
    const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez); if (L < 0.05 || y1 - y0 < 0.05) return;
    const dx = ex / L, dz = ez / L, nx = -dz * t / 2, nz = dx * t / 2, vs = opts.vs ?? 1 / 3.7, v0 = y0 * vs, v1 = y1 * vs;
    const P = (s, side, y) => [ax + dx * s + nx * side, y, az + dz * s + nz * side];
    const u1 = u0 + L, inn = opts.inner;
    // two long faces
    const in1 = inn && (inn.sign === 1 || inn.both), in2 = inn && (inn.sign === -1 || inn.both);
    (in1 ? inn.buf : this).quad(P(0, 1, y0), P(L, 1, y0), P(L, 1, y1), P(0, 1, y1), [-dz, 0, dx], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], in1 ? inn.col : col);
    (in2 ? inn.buf : this).quad(P(L, -1, y0), P(0, -1, y0), P(0, -1, y1), P(L, -1, y1), [dz, 0, -dx], [[u1, v0], [u0, v0], [u0, v1], [u1, v1]], in2 ? inn.col : col);
    // ends and top
    /* end caps carry on the face's own texture mapping, so brick wraps round corners (no thin squeezed mortar strip that shimmers white) */
    this.quad(P(0, -1, y0), P(0, 1, y0), P(0, 1, y1), P(0, -1, y1), [-dx, 0, -dz], [[u0 - t, v0], [u0, v0], [u0, v1], [u0 - t, v1]], col);
    this.quad(P(L, 1, y0), P(L, -1, y0), P(L, -1, y1), P(L, 1, y1), [dx, 0, dz], [[u1, v0], [u1 + t, v0], [u1 + t, v1], [u1, v1]], col);
    this.quad(P(0, 1, y1), P(L, 1, y1), P(L, -1, y1), P(0, -1, y1), [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], col);
  }
  /* a band running right round a footprint (cornices, belt courses): one closed ring, half outside and half inside the wall line,
     its corners mitred so neighbouring sides meet edge to edge, never overlapping (overlaps flicker) or leaving a notch */
  ring(P, y0, y1, t, col) {
    const n = P.length; if (n < 3) return;
    let ar = 0; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; ar += p[0] * q[1] - q[0] * p[1]; }
    const sgn = ar > 0 ? 1 : -1; // outward normal of edge (dx,dz) is (dz,-dx)*sgn for a counter-clockwise ring
    const off = d => P.map((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n];
      let e1x = p[0] - a[0], e1z = p[1] - a[1], e2x = c[0] - p[0], e2z = c[1] - p[1]; const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1; e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
      const n1x = e1z * sgn, n1z = -e1x * sgn, n2x = e2z * sgn, n2z = -e2x * sgn; let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz);
      if (ml < 1e-3) { mx = n2x; mz = n2z; } else { mx /= ml; mz /= ml; }
      const k = Math.min(3, 1 / Math.max(0.33, mx * n2x + mz * n2z)); return [p[0] + mx * d * k, p[1] + mz * d * k]; });
    const O = off(t / 2), I = off(-t / 2), Y = (q, y) => [q[0], y, q[1]];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ex = P[j][0] - P[i][0], ez = P[j][1] - P[i][1], L = Math.hypot(ex, ez) || 1, nx = ez / L * sgn, nz = -ex / L * sgn;
      const f = (a, b, c, d, N) => { /* wind each face to look along its normal, whichever way round the corners came */
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - b[0], vy = c[1] - b[1], vz = c[2] - b[2];
        const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
        if (cx * N[0] + cy * N[1] + cz * N[2] < 0) [a, b, c, d] = [d, c, b, a];
        this.quad(a, b, c, d, N, [[0, 0], [0, 0], [0, 0], [0, 0]], col); };
      if (sgn > 0) { f(Y(O[i], y0), Y(O[j], y0), Y(O[j], y1), Y(O[i], y1), [nx, 0, nz]); f(Y(I[j], y0), Y(I[i], y0), Y(I[i], y1), Y(I[j], y1), [-nx, 0, -nz]);
        f(Y(O[i], y1), Y(O[j], y1), Y(I[j], y1), Y(I[i], y1), [0, 1, 0]); f(Y(I[i], y0), Y(I[j], y0), Y(O[j], y0), Y(O[i], y0), [0, -1, 0]); }
      else { f(Y(O[j], y0), Y(O[i], y0), Y(O[i], y1), Y(O[j], y1), [nx, 0, nz]); f(Y(I[i], y0), Y(I[j], y0), Y(I[j], y1), Y(I[i], y1), [-nx, 0, -nz]);
        f(Y(O[j], y1), Y(O[i], y1), Y(I[i], y1), Y(I[j], y1), [0, 1, 0]); f(Y(I[j], y0), Y(I[i], y0), Y(O[i], y0), Y(O[j], y0), [0, -1, 0]); } }
  }
  // axis-aligned-in-local-frame box given 4 world corners at the base
  block(c, y0, y1, col) {
    let ar = 0; for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; ar += p[0] * q[1] - q[0] * p[1]; }
    if (ar < 0) c = [c[0], c[3], c[2], c[1]]; // keep corners counter-clockwise so side normals face out
    const [a, b, cc, d] = c, Y = (p, y) => [p[0], y, p[1]];
    this.quad(Y(a, y1), Y(d, y1), Y(cc, y1), Y(b, y1), [0, 1, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], col); // wound to face up
    for (let i = 0; i < 4; i++) {
      const p = c[i], q = c[(i + 1) % 4], ex = q[0] - p[0], ez = q[1] - p[1], L = Math.hypot(ex, ez) || 1;
      this.quad(Y(q, y0), Y(p, y0), Y(p, y1), Y(q, y1), [ez / L, 0, -ex / L], [[0, 0], [0, 0], [0, 0], [0, 0]], col);
    }
  }
  addGeometry(g, col, flip = false) {
    const ng = g.index ? g.toNonIndexed() : g, p = ng.attributes.position, n = ng.attributes.normal, k = flip ? -1 : 1;
    const uvA = ng.attributes.uv;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i) * k, n.getY(i) * k, n.getZ(i) * k); this.uv.push(uvA ? uvA.getX(i) : 0, uvA ? uvA.getY(i) : 0); this.col.push(col.r, col.g, col.b); }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry(); this.geo = g;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
  }
}

// furniture in tiles: the same API as GeoBuf, but split into 48 m squares so each tile can be culled (off-screen) and hidden
// when far away, instead of one campus-wide mesh of every desk and shelf that is drawn every frame
export class ChunkBuf {
  constructor(T = 48) { this.T = T; this.t = new Map(); }
  at(x, z) { const k = Math.floor(x / this.T) + ',' + Math.floor(z / this.T); let b = this.t.get(k); if (!b) this.t.set(k, b = new GeoBuf()); return b; }
  quad(a, ...r) { this.at(a[0], a[2]).quad(a, ...r); }
  block(c, ...r) { this.at(c[0][0], c[0][1]).block(c, ...r); }
  wall(ax, az, ...r) { this.at(ax, az).wall(ax, az, ...r); }
  addGeometry(g, ...r) { const p = g.attributes.position; this.at(p.getX(0), p.getZ(0)).addGeometry(g, ...r); }
  mesh(mat) { const grp = new THREE.Group(); grp.userData.chunks = [];
    for (const b of this.t.values()) { if (!b.pos.length) continue; const m = b.mesh(mat); m.castShadow = m.receiveShadow = false; grp.add(m); grp.userData.chunks.push(m); }
    return grp; }
}

// a straight wall with door gaps: gaps = [{s, w, full}] (s = centre distance along the line)
function wallWithGaps(buf, segs, a, b, y0, y1, t, col, gaps, uvOff = 0, opts = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return;
  const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
  const cuts = gaps.map(g => [Math.max(0, g.s - g.w / 2), Math.min(L, g.s + g.w / 2), g.full, g]).filter(c => c[1] > c[0]).sort((p, q) => p[0] - q[0]);
  let s = 0;
  const piece = (s0, s1, ya, yb) => {
    if (s1 - s0 < 0.05) return;
    const pa = [a[0] + dx * s0, a[1] + dz * s0], pb = [a[0] + dx * s1, a[1] + dz * s1];
    // remember which vertices this wall piece owns (so it can be knocked down later)
    const ib = opts.inner?.buf, r0 = buf.pos.length / 3, i0 = ib ? ib.pos.length / 3 : 0;
    buf.wall(pa[0], pa[1], pb[0], pb[1], ya, yb, t, col, uvOff + s0, opts);
    const pc = { ranges: [[buf, r0, buf.pos.length / 3]], hp: opts.hp || 250, mid: [(pa[0] + pb[0]) / 2, (ya + yb) / 2, (pa[1] + pb[1]) / 2] };
    if (ib && ib.pos.length / 3 > i0) pc.ranges.push([ib, i0, ib.pos.length / 3]);
    segs.push([pa[0], pa[1], pb[0], pb[1], ya, yb, t / 2, pc]);
  };
  for (const [c0, c1, full, g] of cuts) {
    if (c0 > s) piece(s, c0, y0, y1);
    if (g.win) { // real window opening: wall below the sill and above the head, glass pane in between (breakable)
      piece(c0, c1, y0, y0 + g.sill); piece(c0, c1, y0 + g.head, y1);
      // the sill only collides up to ankle height, so once the glass is gone you can just walk through
      const last = segs[segs.length - 2]; if (last && last[4] === y0) last[5] = y0 + 0.3;
      opts.windows?.push({ ax: a[0] + dx * c0, az: a[1] + dz * c0, bx: a[0] + dx * c1, bz: a[1] + dz * c1, y0: y0 + g.sill, y1: y0 + g.head, cy0: y0 + 0.25 });
      s = Math.max(s, c1); continue;
    }
    if (!full && y1 - y0 > DOOR_H + 0.2) piece(Math.max(s, c0), c1, y0 + DOOR_H, y1); // door header
    s = Math.max(s, c1);
  }
  if (s < L) piece(s, L, y0, y1);
}

// ---------- local frame helpers ----------
function frame(P) {
  let best = 0, ang = 0;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
  const c = Math.cos(ang), s = Math.sin(ang);
  return { toL: ([x, z]) => [x * c + z * s, -x * s + z * c], toW: ([u, v]) => [u * c - v * s, u * s + v * c] };
}
// intervals of a line (v = const, varying u) inside a polygon given in local coords
function clipU(PL, v) {
  const xs = [];
  for (let i = 0, j = PL.length - 1; i < PL.length; j = i++) {
    const [u1, v1] = PL[j], [u2, v2] = PL[i];
    if ((v1 > v) !== (v2 > v)) xs.push(u1 + (v - v1) / (v2 - v1) * (u2 - u1));
  }
  xs.sort((a, b) => a - b); const out = []; for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]); return out;
}
function clipV(PL, u) { return clipU(PL.map(([a, b]) => [b, a]), u); }
function rectInside(PL, u0, u1, v0, v1, m = 0.4) {
  for (const u of [u0 - m, (u0 + u1) / 2, u1 + m]) for (const v of [v0 - m, (v0 + v1) / 2, v1 + m]) if (!pointInPoly(u, v, PL)) return false;
  return true;
}

// stairwell: two lanes side by side. returns {lanes:[corners...], rectW (world corners), holeFor(level)}
function stairwell(PL, f, uc0, vc) {
  const u0 = uc0, u1 = uc0 + STAIR_L;
  const laneA = [[u0, vc - LANE], [u1, vc - LANE], [u1, vc], [u0, vc]].map(f.toW);
  const laneB = [[u0, vc], [u1, vc], [u1, vc + LANE], [u0, vc + LANE]].map(f.toW);
  return { u0, u1, vc, laneA, laneB, rect: [u0 - 0.3, u1 + 0.3, vc - LANE - 0.3, vc + LANE + 0.3] };
}
function findStairs(PL, f, vPref, avoid = []) {
  const vs = [vPref]; for (let k = 1; k < 12; k++) vs.push(vPref + k * 1.5, vPref - k * 1.5);
  // keep stairwells at least 3.5 m away from every exterior door
  const clear = (u0, u1, v0, v1) => avoid.every(([u, v]) => u < u0 - 3.5 || u > u1 + 3.5 || v < v0 - 3.5 || v > v1 + 3.5);
  for (const v of vs) for (const [a, b] of clipU(PL, v)) {
    for (let u = a + 0.8; u + STAIR_L < b - 0.8; u += 1.5) if (rectInside(PL, u, u + STAIR_L, v - LANE, v + LANE) && clear(u, u + STAIR_L, v - LANE, v + LANE)) return stairwell(PL, f, u, v);
  }
  return null;
}
// cut every wall line where it crosses a local rect (used to keep stairwells clear)
function gapsForRect(a, b, f, rect) {
  const A = f.toL(a), B = f.toL(b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) return [];
  // Liang-Barsky clip of segment A->B against rect
  let t0 = 0, t1 = 1; const dx = B[0] - A[0], dy = B[1] - A[1];
  for (const [p, q] of [[-dx, A[0] - rect[0]], [dx, rect[1] - A[0]], [-dy, A[1] - rect[2]], [dy, rect[3] - A[1]]]) {
    if (Math.abs(p) < 1e-9) { if (q < 0) return []; continue; }
    const r = q / p; if (p < 0) { if (r > t1) return []; if (r > t0) t0 = r; } else { if (r < t0) return []; if (r < t1) t1 = r; }
  }
  if (t1 <= t0) return [];
  return [{ s: (t0 + t1) / 2 * L, w: (t1 - t0) * L, full: true }];
}

// Wilson Library: one huge open reading hall — long rows of tall bookshelves packed with books, aisles, reading tables
// and big chandeliers. Shelves are solid; tables and chairs are walk-through.
function libraryHall(bufs, f, PL, doorsL, umin, umax, vmin, vmax, H, spots) {
  const C = c => new THREE.Color(c), BOOK = ['#8e2b2b', '#2c4a7a', '#2f6b45', '#b07d2a', '#5a3a6e', '#7a4b2a', '#1f5f6b', '#a3462f', '#3b3b3b', '#c2a56a'];
  const B = (u0, u1, v0, v1, y0, y1, col) => bufs.furn.block([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(f.toW), y0, y1, typeof col === 'string' ? C(col) : col);
  const uc = (umin + umax) / 2, vc = (vmin + vmax) / 2;
  const nearDoor = (u0, u1, v0, v1, m) => doorsL.some(([u, v]) => u > u0 - m && u < u1 + m && v > v0 - m && v < v1 + m);
  const SL = 3.6, SD = 0.7, SH = 3.4;
  for (let v = vmin + 2.2; v < vmax - 2; v += 3.4) {
    if (Math.abs(v - vc) < 4.2) continue; // the grand central aisle
    for (let u = umin + 1.5; u + SL < umax - 1.5; u += SL + 1.6) {
      if (Math.abs(u + SL / 2 - uc) < 3.2) continue; // cross aisle
      const u0 = u, u1 = u + SL, v0 = v - SD / 2, v1 = v + SD / 2;
      if (!rectInside(PL, u0, u1, v0, v1, 0.8) || nearDoor(u0, u1, v0, v1, 4)) continue;
      B(u0, u1, v0, v1, 0, SH, '#6b4630');                               // carcass
      B(u0 - 0.04, u1 + 0.04, v0 - 0.04, v1 + 0.04, SH, SH + 0.12, '#5a3a27'); // top moulding
      for (let k = 0; k < 5; k++) {
        const y = 0.12 + k * 0.64;
        for (const side of [-1, 1]) {
          let x = u0 + 0.08;
          while (x < u1 - 0.12) {
            const w = Math.min(rand(0.18, 0.55), u1 - 0.08 - x), h = rand(0.34, 0.5);
            const vv = side < 0 ? [v0 - 0.02, v0 + 0.3] : [v1 - 0.3, v1 + 0.02];
            B(x, x + w, vv[0], vv[1], y, y + h, pick(BOOK)); x += w + 0.015;
          }
        }
      }
      addPoly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(f.toW), SH);
    }
  }
  // reading tables down the central aisle, with green lamps; chairs either side (walk-through)
  for (let u = umin + 3; u < umax - 3; u += 5.5) {
    if (!rectInside(PL, u - 1.4, u + 1.4, vc - 0.7, vc + 0.7, 0.6) || nearDoor(u - 1.4, u + 1.4, vc - 0.7, vc + 0.7, 3)) continue;
    B(u - 1.4, u + 1.4, vc - 0.7, vc + 0.7, 0.74, 0.8, '#7a5236'); B(u - 1.3, u - 1.2, vc - 0.6, vc + 0.6, 0, 0.74, '#5d3f2a'); B(u + 1.2, u + 1.3, vc - 0.6, vc + 0.6, 0, 0.74, '#5d3f2a');
    for (const du of [-0.7, 0.7]) { B(u + du - 0.12, u + du + 0.12, vc - 0.12, vc + 0.12, 0.8, 0.83, '#c9a227'); B(u + du - 0.02, u + du + 0.02, vc - 0.02, vc + 0.02, 0.83, 1.15, '#c9a227'); B(u + du - 0.2, u + du + 0.2, vc - 0.1, vc + 0.1, 1.15, 1.3, '#2e7d4f'); }
    for (const s of [-1, 1]) for (const du of [-0.8, 0, 0.8]) { const v = vc + s * 1.15; B(u + du - 0.22, u + du + 0.22, v - 0.22, v + 0.22, 0.44, 0.49, '#6b4630'); B(u + du - 0.22, u + du + 0.22, v + s * 0.18, v + s * 0.24, 0.49, 1.0, '#6b4630'); }
    spots.push({ u, v: vc + 2.6, w: 2, d: 1.5 });
  }
  for (let u = umin + 6; u < umax - 6; u += 13) for (const v of [vc, vmin + (vc - vmin) / 2, vc + (vmax - vc) / 2]) {
    if (!rectInside(PL, u - 1, u + 1, v - 1, v + 1, 1)) continue;
    const [x, z] = f.toW([u, v]); (bufs.chandeliers ||= []).push({ x, y: H - 3.2, z, top: H - 0.1 });
    if (v !== vc) spots.push({ u: u + 1.5, v: v + (v < vc ? 2.2 : -2.2), w: 2, d: 1.5 });
  }
}

// keep a 2.4 m wide path clear for 5 m straight in from every exterior door (no walls in doorways)
function doorClear(A, C, doors, P) {
  const Ls = Math.hypot(C[0] - A[0], C[1] - A[1]); if (Ls < 0.05) return [];
  const dx = (C[0] - A[0]) / Ls, dz = (C[1] - A[1]) / Ls, out = [];
  for (const d of doors) {
    // inward direction: towards the polygon side of the door's nearest edge
    let best = 1e9, nx = 0, nz = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], c = P[(i + 1) % P.length], ex = c[0] - a[0], ez = c[1] - a[1], L2 = ex * ex + ez * ez; if (L2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((d[0] - a[0]) * ex + (d[1] - a[1]) * ez) / L2)), px = a[0] + ex * t, pz = a[1] + ez * t, dist = Math.hypot(px - d[0], pz - d[1]);
      if (dist < best) { best = dist; const L = Math.sqrt(L2); nx = -ez / L; nz = ex / L; if (!pointInPoly(px + nx * 0.5, pz + nz * 0.5, P)) { nx = -nx; nz = -nz; } }
    }
    let lo = 1e9, hi = -1e9;
    for (let t = 0; t <= 5; t += 0.25) {
      const qx = d[0] + nx * t, qz = d[1] + nz * t, s = (qx - A[0]) * dx + (qz - A[1]) * dz;
      if (s < -1.2 || s > Ls + 1.2) continue;
      const off = Math.abs((qx - A[0]) * -dz + (qz - A[1]) * dx);
      if (off < 1.3) { lo = Math.min(lo, s); hi = Math.max(hi, s); }
    }
    if (hi >= lo) out.push({ s: (lo + hi) / 2, w: hi - lo + 2.4, full: true });
  }
  return out;
}

const FLOORS = ['#b98b5e', '#c9b48f', '#a8a196', '#bfae94', '#9c8a74']; // wood, oak, grey tile, beige tile, walnut (no purple/blue floors)
const ROOMWALLS = ['#efe6d6', '#e6eef5', '#f3e3d3', '#e8f0e0', '#f0e6f2'];

// Build one hollow building into the shared buffers. Returns loot spots [{x,y,z}]
let curBName = ''; // the building being furnished (a few rooms are laid out per building)
export function buildHollow(b, bufs, indoor) {
  curBName = b.n || '';
  const P = b.p, f = frame(P), PL = P.map(f.toL);
  const n = (b.lib || b.use === 'hall' || b.use === 'gym' || b.use === 'weights' || b.use === 'memorial') ? 1 : Math.max(1, Math.floor(b.h / 4.3)), H = b.h / n; // auditoriums, churches and gyms are one tall room // floors at least ~4.3 m tall
  const wallC = bufs.wallC, segs = [];
  let umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
  for (const [u, v] of PL) { umin = Math.min(umin, u); umax = Math.max(umax, u); vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); }
  const D = vmax - vmin, Lu = umax - umin, spots = [];
  const corridor = !indoor && !b.lib && !OPEN_USE.has(b.use) && D >= 13 && Lu >= 16;
  const vc = (vmin + vmax) / 2, cw = 1.85;

  // exterior door spots: mapped entrances, else corridor ends / longest edge
  // drop mapped doors that open straight into another (solid) building part
  const outward = d => { let best = 1e9, o = [0, 0]; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], ex = q[0] - p[0], ez = q[1] - p[1], L2 = ex * ex + ez * ez; if (L2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((d[0] - p[0]) * ex + (d[1] - p[1]) * ez) / L2)), px = p[0] + ex * t, pz = p[1] + ez * t, dist = Math.hypot(px - d[0], pz - d[1]);
      if (dist < best) { best = dist; const L = Math.sqrt(L2); o = [ez / L, -ex / L]; if (pointInPoly(px + o[0] * 0.5, pz + o[1] * 0.5, P)) o = [-o[0], -o[1]]; } } return o; };
  // a door counts as blocked if anything built (another wing, a neighbour) stands in the 4 m in front of it, straight out or a little to either side
  const blocked = d => { const o = outward(d), lx = o[1], lz = -o[0];
    for (const [s, l] of [[1.2, 0], [2.4, 0], [3.6, 0], [2.4, -1.1], [2.4, 1.1], [3.6, -1.1], [3.6, 1.1]]) { const x = d[0] + o[0] * s + lx * l, z = d[1] + o[1] * s + lz * l;
      if ((bufs.blockers || []).some(q => q !== P && pointInPoly(x, z, q))) return true; } return false; };
  let doors = (b.e || []).filter(d => !blocked(d)); b._doors = doors;
  if (!doors.length) {
    if (corridor) for (const [a, c] of clipU(PL, vc)) { for (const d of [f.toW([a, vc]), f.toW([c, vc])]) if (!blocked(d)) doors.push(d); }
    else { let best = 0, m = null; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), mm = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (L > best && !blocked(mm)) { best = L; m = mm; } } if (m) doors.push(m); }
  }
  if (!doors.length) doors = (b.e || []).length ? b.e.slice() : [P[0].map((v, k) => (v + P[1][k]) / 2)]; // always at least one way in
  const doorsL = doors.map(f.toL); b._doors = doors; b._out = doors.map(outward);
  const st = n > 1 ? (findStairs(PL, f, vc, doorsL) || findStairs(PL, f, vc)) : null;
  // interior wall lines (local) for every level: [{a,b,gaps}]
  const lines = [];
  if (corridor) {
    const room = rand(11, 15); // big rooms: fewer walls, more open
    for (const side of [-1, 1]) {
      const vw = vc + side * cw;
      for (const [a, c] of clipU(PL, vw)) {
        const gaps = [];
        const parts = []; for (let u = a + room; u < c - 2.5; u += room) parts.push(u);
        const edges = [a, ...parts, c];
        for (let k = 0; k + 1 < edges.length; k++) {
          const mid = (edges[k] + edges[k + 1]) / 2; gaps.push({ s: mid - a, w: Math.min(4.2, (edges[k + 1] - edges[k]) * 0.4) }); // wide openings
          // room centre for loot
          const iv = clipV(PL, mid).find(([p, q]) => p <= vw + 0.01 && q >= vw - 0.01) || null;
          const far = side < 0 ? (iv ? iv[0] : vw - 3) : (iv ? iv[1] : vw + 3);
          spots.push({ u: mid, v: (vw + far) / 2, w: edges[k + 1] - edges[k], d: Math.abs(far - vw), part: true, u0: edges[k], u1: edges[k + 1], v0: Math.min(vw, far), v1: Math.max(vw, far), door: vw });
        }
        lines.push({ a: [a + 0.2, vw], b: [c - 0.2, vw], gaps: gaps.map(g => ({ ...g, s: g.s - 0.2 })) });
        for (const u of parts) for (const [p, q] of clipV(PL, u)) {
          const lo = side < 0 ? p : vw, hi = side < 0 ? vw : q;
          if (hi - lo > 0.6 && (side < 0 ? p < vw : q > vw)) lines.push({ a: [u, Math.max(lo, p) + 0.15], b: [u, Math.min(hi, q) - 0.15], gaps: [] });
        }
      }
    }
  } else if (b.lib) {
    libraryHall(bufs, f, PL, doors.map(f.toL), umin, umax, vmin, vmax, b.h, spots);
  } else if (!indoor && OPEN_USE.has(b.use)) { // one big open floor, furnished for what the building is
    spots.push({ whole: true, part: true, u: (umin + umax) / 2, v: vc, u0: umin + 0.3, u1: umax - 0.3, v0: vmin + 0.3, v1: vmax - 0.3, w: Lu, d: D });
  } else if (!indoor && D * Lu > 160) {
    const um = (umin + umax) / 2;
    for (const [p, q] of clipV(PL, um)) lines.push({ a: [um, p + 0.15], b: [um, q - 0.15], gaps: [{ s: (q - p) / 2, w: Math.min(7, (q - p) * 0.6) }] });
    spots.push({ u: (umin + um) / 2, v: vc, w: (um - umin) * 0.6, d: D * 0.5 }, { u: (um + umax) / 2, v: vc, w: (umax - um) * 0.6, d: D * 0.5 });
  } else if (!indoor) spots.push({ u: (umin + umax) / 2, v: vc, w: Lu * 0.5, d: D * 0.5 });

  // per level
  for (let L = 0; L < n; L++) {
    const y0 = L * H, y1 = y0 + H;
    // exterior walls
    let uo = 0;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], c = P[(i + 1) % P.length], Ls = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const gaps = [];
      if (L === 0) for (const d of doors) {
        const ex = c[0] - a[0], ez = c[1] - a[1], t = ((d[0] - a[0]) * ex + (d[1] - a[1]) * ez) / (Ls * Ls);
        const px = a[0] + ex * t, pz = a[1] + ez * t;
        if (t > 0 && t < 1 && Math.hypot(px - d[0], pz - d[1]) < 1.2) {
          const sd = Math.min(Math.max(t * Ls, 1.5), Ls - 1.5); gaps.push({ s: sd, w: 2.8 }); // wide doorways you can see through
          { let nx = ez / Ls, nz = -ex / Ls; const gx = a[0] + ex * sd / Ls, gz = a[1] + ez * sd / Ls; if (pointInPoly(gx + nx * 0.5, gz + nz * 0.5, P)) { nx = -nx; nz = -nz; } (b._gaps ||= []).push([gx, gz, nx, nz, Ls]); }
          // name plaque above this door (outward-facing)
          if (bufs.signs && (b._signs = (b._signs || 0) + 1) <= 3 && (b.n || !b.use)) {
            let nx = ez / Ls, nz = -ex / Ls; const sx = a[0] + ex * sd / Ls, sz = a[1] + ez * sd / Ls;
            if (pointInPoly(sx + nx * 0.5, sz + nz * 0.5, P)) { nx = -nx; nz = -nz; }
            bufs.signs.push({ n: b.n || '', use: b.n && /^(dorm|class|lab)$/.test(b.use || '') ? b.use : b.n === 'Steele Building' ? 'class' : null, x: sx + nx * 0.2, z: sz + nz * 0.2, nx, nz, y: Math.min(H - 0.5, 3.25) });
          }
        }
      }
      // window openings exactly where the wall texture paints its windows (one bay every 3.6 m, 23%-82% of the storey)
      if (bufs.windows && !OWN_WINDOWS.has(b.n)) { /* mapped-plan buildings (the Union) get real windows too; landmark skins that draw their own windows don't */
        const ws = b.winStyle, sill = H * (ws ? ws.sill : 0.234), head = H * (ws ? ws.head : 0.82), w0 = ws ? (3.6 - ws.w) / 2 : 1.07, w1 = ws ? 3.6 - (3.6 - ws.w) / 2 : 2.53; /* a glass building can ask for bigger panes */
        for (let k = Math.floor((uo - 3.6) / 3.6); k < (uo + Ls) / 3.6 + 1; k++) {
          const s0 = 3.6 * k + w0 - uo, s1 = 3.6 * k + w1 - uo;
          if (s0 < 0.35 || s1 > Ls - 0.35) continue;
          if (gaps.some(g => s1 > g.s - g.w / 2 - 0.25 && s0 < g.s + g.w / 2 + 0.25)) continue;
          gaps.push({ s: (s0 + s1) / 2, w: s1 - s0, win: true, sill, head });
        }
      }
      // which long face points inside? (+1 = the face on the left of a->c)
      const lnx = -(c[1] - a[1]) / Ls, lnz = (c[0] - a[0]) / Ls, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      const sign = pointInPoly(mx + lnx * 0.5, mz + lnz * 0.5, P) ? 1 : -1;
      // a wall whose outside is actually inside a neighbouring building (shared or overlapping footprints): plaster on both faces, never brick indoors
      const ox = mx - lnx * sign * 0.6, oz = mz - lnz * sign * 0.6, shared = (bufs.blockers || []).some(q => q !== b.p && pointInPoly(ox, oz, q));
      wallWithGaps(bufs.ext, segs, a, c, y0, y1 + (i % 3) * 0.004, EXT_T + (i % 3) * 0.012, wallC, gaps, uo,
        { vs: 1 / H, windows: bufs.windows, inner: bufs.extInner ? { buf: bufs.extInner, col: bufs.innerC, sign, both: shared } : null }); uo += Ls; // offsets stop corner flicker
    }
    // interior walls (the mapped floor plans replace the generated ones)
    const lvLines = indoor ? (indoor[L] || []) : lines;
    const rc = new THREE.Color(ROOMWALLS[(L + (b.p.length)) % ROOMWALLS.length]);
    for (const ln of lvLines) {
      const a = f.toW(ln.a || [0, 0]), c = f.toW(ln.b || [0, 0]);
      const A = ln.wa || a, C = ln.wb || c;
      const Ls = Math.hypot(C[0] - A[0], C[1] - A[1]);
      const gaps = (ln.gaps || []).slice(); if (st) gaps.push(...gapsForRect(A, C, f, st.rect));
      if (L === 0) gaps.push(...doorClear(A, C, doors, P));
      if (Ls > 0.3) wallWithGaps(bufs.int, segs, A, C, y0 + 0.01, y1 - 0.02, INT_T, rc, gaps, 0, { hp: 150 });
    }
    // floors & ceilings
    const shape = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)));
    const holes = [];
    if (st && L > 0) { const lane = (L - 1) % 2 === 0 ? st.laneA : st.laneB; holes.push(lane); shape.holes.push(new THREE.Path(lane.map(([x, z]) => new THREE.Vector2(x, -z)))); }
    const fc = new THREE.Color(FLOORS[(L + P.length) % FLOORS.length]);
    const top = new THREE.ShapeGeometry(shape); top.rotateX(-Math.PI / 2); top.translate(0, y0 + (L === 0 ? 0.08 : 0.03), 0);
    bufs.floor.addGeometry(top, fc); top.dispose();
    if (L > 0) {
      const bot = new THREE.ShapeGeometry(shape); bot.rotateX(-Math.PI / 2); bot.translate(0, y0 - 0.22, 0);
      bufs.ceil.addGeometry(bot, bufs.ceilC, true); bot.dispose();
      addSlab(P, holes, y0 + 0.03);
    }
    // stairs from this level up
    if (st && L < n - 1) {
      const up = L % 2 === 0, lane = up ? st.laneA : st.laneB;
      const steps = Math.max(8, Math.round(H / 0.32)), sl = STAIR_L / steps, sc = new THREE.Color('#9aa3ad');
      for (let k = 0; k < steps; k++) {
        const s0 = k * sl, s1 = s0 + sl, ua = up ? st.u0 + s0 : st.u1 - s1, ub = ua + sl;
        const va = up ? st.vc - LANE : st.vc, vb = va + LANE;
        const cs = [[ua, va], [ub, va], [ub, vb], [ua, vb]].map(f.toW);
        bufs.stairs.block(cs, y0, y0 + (k + 1) * H / steps, sc);
      }
      const o = f.toW(up ? [st.u0, up ? st.vc - LANE : st.vc] : [st.u1, st.vc + LANE]);
      const uAxis = f.toW([1, 0]), vAxis = f.toW([0, 1]);
      const ux = up ? uAxis[0] : -uAxis[0], uz = up ? uAxis[1] : -uAxis[1];
      const vx = up ? vAxis[0] : -vAxis[0], vz = up ? vAxis[1] : -vAxis[1];
      addStair({ ox: o[0], oz: o[1], ux, uz, vx, vz, len: STAIR_L, wid: LANE, y0, y1 });
      { // the flight is a solid mass: you can't walk into it from the side or underneath, only up the steps
        const lo = up ? st.vc - LANE : st.vc, hi = lo + LANE, outer = up ? lo : hi, inner = up ? hi : lo, hiEnd = up ? st.u1 : st.u0;
        const W2 = (a, b) => { const p = f.toW(a), q = f.toW(b); addSeg(p[0], p[1], q[0], q[1], y0, y1 - 0.35, 0.08); };
        /* the sides only block as high as the steps actually are there (no tall invisible wall beside the low steps) */
        const side = (v, skip) => { for (let k = 0; k < steps; k++) { const ua = up ? st.u0 + k * sl : st.u1 - (k + 1) * sl, ub = ua + sl, top = y0 + (k + 1) * H / steps - 0.05;
            if ((k + 1) * sl <= skip || top - y0 < 0.6) continue; /* low steps are stepped over anyway */
            const p = f.toW([ua, v]), q = f.toW([ub, v]); addSeg(p[0], p[1], q[0], q[1], y0, top, 0.08); } };
        side(outer, 0); side(inner, STAIR_L * 0.3);
        W2([hiEnd, lo], [hiEnd, hi]);
      }
    }
    // furniture & loot spots for this level
    const spotList = indoor ? (indoor.spots?.[L] || []) : spots;
    for (const sp of spotList) {
      const [x, z] = sp.x !== undefined ? [sp.x, sp.z] : f.toW([sp.u, sp.v]);
      bufs.curPL = PL; bufs.curSt = st ? st.rect : null; bufs.curChurch = /Church|Newman/.test(b.n || ''); bufs.curDavis = /Davis Library/.test(b.n || ''); bufs.curH = H;
      if (st && !sp.whole) { const [u, v] = f.toL([x, z]); if (u > st.rect[0] - 1 && u < st.rect[1] + 1 && v > st.rect[2] - 1 && v < st.rect[3] + 1) continue; }
      // houses (dorms, frat houses, homes): a chest in every other room
      const house = b.use === 'dorm' || b.use === 'home' || /^(house|residential|detached|apartments|dormitory)$/.test(b.t || '');
      const chest = house && ((b._room = (b._room || 0) + 1) % 2 === 1);
      bufs.spots.push({ x, y: y0 + 0.03, z, level: L, bid: b, chest });
      const use = b.use || (house ? 'dorm' : /^(university|school|college)$/.test(b.t || '') && b.n ? 'class' : /^(office|commercial)$/.test(b.t || '') ? 'office' : null); // every room gets a proper fit-out
      const rs = (b._rooms ||= { n: 0, fit: 0, small: 0 }); rs.n++; /* tally, so empty buildings can be found */
      if (use && sp.part) { furnishRoom(bufs, f, sp, y0, use, L === 0 ? doorsL : []); rs.fit++; }
      else if (use && sp.w > 3 && sp.d > 2.6) { furnishRoom(bufs, f, { ...sp, u0: sp.u - sp.w / 2, u1: sp.u + sp.w / 2, v0: sp.v - sp.d / 2, v1: sp.v + sp.d / 2 }, y0, use, L === 0 ? doorsL : []); rs.fit++; }
      else if (sp.w > 3 && sp.d > 2.6 && Math.random() < 0.5) furniture(bufs, f, sp, x, z, y0);
      else if (!(sp.w > 3 && sp.d > 2.6) && !sp.part) rs.small++;
    }
  }
  // roof
  const roof = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)));
  const r0 = bufs.roof.pos.length / 3, c0 = bufs.ceil.pos.length / 3;
  const rt = new THREE.ShapeGeometry(roof); rt.rotateX(-Math.PI / 2); rt.translate(0, b.h + 0.02, 0); bufs.roof.addGeometry(rt, bufs.roofC); rt.dispose();
  const rb = new THREE.ShapeGeometry(roof); rb.rotateX(-Math.PI / 2); rb.translate(0, b.h - 0.22, 0); bufs.ceil.addGeometry(rb, bufs.ceilC, true); rb.dispose();
  { let cx = 0, cz = 0; P.forEach(q => { cx += q[0]; cz += q[1]; });
    const rp = { ranges: [[bufs.roof, r0, bufs.roof.pos.length / 3], [bufs.ceil, c0, bufs.ceil.pos.length / 3]], hp: 260, roof: true, mid: [cx / P.length, b.h, cz / P.length] }; /* about 4 pickaxe swings */
    const ob = addSlab(P, [], b.h); ob.piece = rp; rp.obs = [ob]; (bufs.pieces ||= []).push(rp); b._roofPiece = rp; }
  for (const s of segs) { const ob = addSeg(...s.slice(0, 7)); const pc = s[7]; if (pc) { ob.piece = pc; (pc.obs ||= []).push(ob); (bufs.pieces ||= []).push(pc); } }
  return n;
}

// classrooms: whiteboard + teacher's desk at the front, rows of student desks; dorms: two solid beds, desks, dressers, rug.
// Everything is walk-through except dorm beds.
const OPEN_USE = new Set(['weights', 'memorial', 'library', 'hall', 'gym', 'museum', 'lounge', 'dining', 'store']);
function furnishRoom(bufs, f, sp, y0, use, extDoors = []) {
  /* a huge classroom floor (Hill Hall...) becomes a grid of real classrooms: partition walls with a doorway, each room furnished on its own */
  const dormy = use === 'dorm' || use === 'home';
  if ((use === 'class' || dormy) && !sp.cell && ((sp.u1 - sp.u0) > (dormy ? 9 : 14) || (sp.v1 - sp.v0) > (dormy ? 8 : 13))) {
    const nu = Math.max(1, Math.round((sp.u1 - sp.u0) / (dormy ? 6 : 10))), nv = Math.max(1, Math.round((sp.v1 - sp.v0) / (dormy ? 5 : 9))); // big open floors become rows of real rooms
    const du = (sp.u1 - sp.u0) / nu, dv = (sp.v1 - sp.v0) / nv, PL = bufs.curPL, SR = bufs.curSt, yb = y0 + (y0 < 0.01 ? 0.08 : 0.03), wc = new THREE.Color('#ece6db');
    const free = (a0, a1, b0, b1) => (!PL || rectInside(PL, Math.min(a0, a1), Math.max(a0, a1), Math.min(b0, b1), Math.max(b0, b1), 0.2)) && !(SR && Math.max(a0, a1) > SR[0] - 1.2 && Math.min(a0, a1) < SR[1] + 1.2 && Math.max(b0, b1) > SR[2] - 1.2 && Math.min(b0, b1) < SR[3] + 1.2);
    /* one partition line, built in 1 m pieces that skip the stairwell, outside the footprint, and a 2.2 m doorway */
    const part = (alongU, c, s0, s1, door) => { for (let s = s0; s < s1 - 0.05; s += 1) { const e = Math.min(s1, s + 1), m = (s + e) / 2;
        if (Math.abs(m - door) < 1.1 || nearDoor(alongU, c, s, e)) continue;
        const [a, b] = alongU ? [[s, c], [e, c]] : [[c, s], [c, e]]; if (!free(a[0] - 0.1, b[0] + 0.1, a[1] - 0.1, b[1] + 0.1)) continue;
        const A = f.toW(a), Bw = f.toW(b); bufs.int.wall(A[0], A[1], Bw[0], Bw[1], yb - 0.03, yb + 3.4, 0.16, wc); addSeg(A[0], A[1], Bw[0], Bw[1], yb, yb + 3.4, 0.16); } };
    const nearDoor = (alongU, c, s0, s1) => extDoors.some(([u, v]) => alongU ? (Math.abs(v - c) < 2.5 && u > s0 - 2.5 && u < s1 + 2.5) : (Math.abs(u - c) < 2.5 && v > s0 - 2.5 && v < s1 + 2.5));
    for (let i = 1; i < nu; i++) for (let j = 0; j < nv; j++) part(false, sp.u0 + i * du, sp.v0 + j * dv, sp.v0 + (j + 1) * dv, sp.v0 + (j + 0.5) * dv + (j % 2 ? 2 : -2));
    for (let j = 1; j < nv; j++) for (let i = 0; i < nu; i++) part(true, sp.v0 + j * dv, sp.u0 + i * du, sp.u0 + (i + 1) * du, sp.u0 + (i + 0.75) * du);
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) furnishRoom(bufs, f, { ...sp, cell: true, u0: sp.u0 + i * du, u1: sp.u0 + (i + 1) * du, v0: sp.v0 + j * dv, v1: sp.v0 + (j + 1) * dv }, y0, use, extDoors);
    return;
  }
  y0 += y0 < 0.01 ? 0.08 : 0.03; // sit on the floor surface (the ground floor slab is a little higher)
  const u0 = sp.u0 + 0.35, u1 = sp.u1 - 0.35, v0 = sp.v0 + 0.35, v1 = sp.v1 - 0.35;
  if (u1 - u0 < 2.6 || v1 - v0 < 2.4) return;
  // nothing may poke through an outside wall or sit in the stairwell: every piece is checked against the footprint
  const PL = bufs.curPL, SR = bufs.curSt;
  const ok = (a0, a1, b0, b1, m = 0.25) => { const lo = Math.min(a0, a1), hi = Math.max(a0, a1), lv = Math.min(b0, b1), hv = Math.max(b0, b1);
    if (PL && !rectInside(PL, lo, hi, lv, hv, m)) return false;
    return !(SR && hi > SR[0] - 0.9 && lo < SR[1] + 0.9 && hv > SR[2] - 0.9 && lv < SR[3] + 0.9); };
  const C = c => new THREE.Color(c), B = (a0, a1, b0, b1, ya, yb, col) => { if (!ok(a0, a1, b0, b1, 0.05)) return false; bufs.furn.block([[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(f.toW), y0 + ya, y0 + yb, C(col)); return true; };
  const nearDoor = (a0, a1, c0, c1, m = 2.2) => extDoors.some(([u, v]) => u > a0 - m && u < a1 + m && v > c0 - m && v < c1 + m);
  const solid = (a0, a1, b0, b1, h) => addPoly([[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(f.toW), y0 + h, { y0 });
  const chair = (u, v, face, col = '#2f5d8a') => { // seat + back; face = +1/-1 along u for which way it looks
    if (!ok(u - 0.25, u + 0.25, v - 0.25, v + 0.25)) return;
    B(u - 0.22, u + 0.22, v - 0.22, v + 0.22, 0.44, 0.49, col); const bu = u - face * 0.22; B(Math.min(bu, bu - face * 0.05), Math.max(bu, bu - face * 0.05), v - 0.22, v + 0.22, 0.49, 0.95, col);
    B(u - 0.03, u + 0.03, v - 0.03, v + 0.03, 0, 0.44, '#4a4f55'); };
  const board = (col = '#fbfbf8') => { const vm = (v0 + v1) / 2, bw = Math.min(3.2, (v1 - v0) * 0.6);
    B(u0 - 0.3, u0 + 0.04, vm - bw / 2 - 0.08, vm + bw / 2 + 0.08, 0.85, 2.15, '#9aa3ad'); B(u0 + 0.04, u0 + 0.07, vm - bw / 2, vm + bw / 2, 0.92, 2.08, col); B(u0 + 0.07, u0 + 0.12, vm - bw / 2, vm + bw / 2, 0.88, 0.92, '#8a9199'); };
  const BOOKS = ['#8e2b2b', '#2c4a7a', '#2f6b45', '#b07d2a', '#5a3a6e', '#7a4b2a', '#1f5f6b', '#a3462f', '#3b3b3b', '#c2a56a'];
  if (use === 'library') {
    // stacks: tall solid bookcases in rows (books both sides), with study tables and chairs in the aisles
    // big floors get their stacks spread over the whole floor (not bunched in one corner)
    const DAV = bufs.curDavis, CAP = DAV ? 220 : 40; // Davis: every floor packed with stacks and study tables
    let shelves = 0; const sc = DAV ? 1 : Math.max(1, Math.sqrt((u1 - u0) * (v1 - v0) / (40 * 15.2)));
    for (let v = v0 + 1.6; v < v1 - 1.2 && shelves < CAP; v += 3.3 * sc) for (let u = u0 + 1.2; u + 3.4 < u1 - 1.0 && shelves < CAP; u += 4.6 * sc) {
      const a0 = u, a1 = u + 3.4, c0 = v - 0.32, c1 = v + 0.32;
      if (!ok(a0, a1, c0, c1, 0.6) || nearDoor(a0, a1, c0, c1, 3)) continue;
      B(a0, a1, c0, c1, 0, 2.2, '#6b4630'); B(a0 - 0.03, a1 + 0.03, c0 - 0.03, c1 + 0.03, 2.2, 2.3, '#5a3a27'); solid(a0, a1, c0, c1, 2.3); shelves++;
      for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) { let x = a0 + 0.08; while (x < a1 - 0.2) { const w = Math.min(rand(1.0, 1.6), a1 - 0.08 - x); B(x, x + w, sd < 0 ? c0 - 0.02 : c1 - 0.14, sd < 0 ? c0 + 0.14 : c1 + 0.02, 0.12 + k * 0.52, 0.12 + k * 0.52 + rand(0.32, 0.44), pick(BOOKS)); x += w + 0.04; } }
      if (Math.random() < (DAV ? 0.8 : 0.55)) { const tv = v + 1.65; if (ok(a0 + 0.6, a1 - 0.6, tv - 0.45, tv + 0.45, 0.5)) { // study table between the rows
        B(a0 + 0.6, a1 - 0.6, tv - 0.45, tv + 0.45, 0.74, 0.79, '#8a6440'); B(a0 + 0.7, a0 + 0.8, tv - 0.05, tv + 0.05, 0, 0.74, '#5d4330'); B(a1 - 0.8, a1 - 0.7, tv - 0.05, tv + 0.05, 0, 0.74, '#5d4330');
        B((a0 + a1) / 2 - 0.1, (a0 + a1) / 2 + 0.1, tv - 0.1, tv + 0.1, 0.79, 1.05, '#2f6b45'); // green lamp
        for (const du of [-0.7, 0.7]) { chair((a0 + a1) / 2 + du, tv - 0.75, 1, '#6b4630'); chair((a0 + a1) / 2 + du, tv + 0.75, 1, '#6b4630'); } } }
    }
    // circulation desk near the entrance side
    const vm = (v0 + v1) / 2; if (!nearDoor(u1 - 1.4, u1 - 0.6, vm - 1.6, vm + 1.6, 1.2)) { B(u1 - 1.4, u1 - 0.6, vm - 1.6, vm + 1.6, 0, 1.05, '#7a5236'); B(u1 - 1.45, u1 - 0.55, vm - 1.65, vm + 1.65, 1.05, 1.12, '#5d3f2a'); }
    return;
  }
  if (use === 'lab') {
    board();
    let benches = 0;
    for (let u = u0 + 2.2; u + 1.0 < u1 - 0.6 && benches < 8; u += 2.6) for (let v = v0 + 0.7; v + 2.6 < v1 - 0.4 && benches < 8; v += 3.4) {
      if (!ok(u, u + 1.0, v, v + 2.6, 0.3) || nearDoor(u, u + 1.0, v, v + 2.6, 1.6)) continue;
      benches++; B(u, u + 1.0, v, v + 2.6, 0, 0.88, '#e8e4da'); B(u - 0.04, u + 1.04, v - 0.04, v + 2.64, 0.88, 0.95, '#22262b'); // bench, black top
      B(u + 0.45, u + 0.55, v + 0.2, v + 2.4, 0.95, 1.45, '#b0b6bc'); B(u + 0.4, u + 0.6, v + 0.2, v + 2.4, 1.45, 1.5, '#b0b6bc'); // reagent shelf
      for (const dv of [0.7, 1.8]) { B(u + 0.15, u + 0.25, v + dv, v + dv + 0.1, 0.95, 1.18, pick(['#7fc8e8', '#9be29b', '#f3c26b'])); B(u - 0.55, u - 0.25, v + dv - 0.15, v + dv + 0.15, 0.62, 0.68, '#3a4048'); B(u - 0.42, u - 0.38, v + dv - 0.02, v + dv + 0.02, 0, 0.62, '#3a4048'); } // beakers, stools
    }
    if (ok(u1 - 1.0, u1, v0, v0 + 1.6)) { B(u1 - 0.9, u1 - 0.1, v0 + 0.1, v0 + 1.5, 0, 2.2, '#c9ced3'); B(u1 - 0.92, u1 - 0.88, v0 + 0.2, v0 + 1.4, 0.95, 1.9, '#9fc4dc'); } // fume hood
    return;
  }
  if (use === 'office') {
    const big = (u1 - u0) * (v1 - v0) > 70;
    const desk = (u, v) => { if (!ok(u - 0.8, u + 0.8, v - 0.45, v + 1.2)) return;
      B(u - 0.8, u + 0.8, v - 0.4, v + 0.35, 0.74, 0.78, '#9c7a54'); B(u - 0.75, u - 0.68, v - 0.35, v + 0.3, 0, 0.74, '#6d4c41'); B(u + 0.68, u + 0.75, v - 0.35, v + 0.3, 0, 0.74, '#6d4c41');
      B(u - 0.3, u + 0.3, v - 0.32, v - 0.27, 0.8, 1.15, '#263238'); B(u - 0.05, u + 0.05, v - 0.3, v - 0.25, 0.78, 0.8, '#263238'); // monitor
      B(u - 0.25, u + 0.25, v + 0.55, v + 1.0, 0.44, 0.49, '#37474f'); B(u - 0.25, u + 0.25, v + 0.95, v + 1.0, 0.49, 1.0, '#37474f'); B(u - 0.03, u + 0.03, v + 0.74, v + 0.8, 0, 0.44, '#4a4f55'); };
    if (big) { for (let u = u0 + 1.4; u < u1 - 1.2; u += 3.0) for (let v = v0 + 0.9; v < v1 - 1.4; v += 2.8) desk(u, v); }
    else { desk((u0 + u1) / 2, v0 + 0.9); if (v1 - v0 > 4.4) desk((u0 + u1) / 2, v1 - 2.4); }
    if (B(u0, u0 + 0.4, v1 - 1.6, v1 - 0.1, 0, 1.9, '#6d4c41')) for (let k = 0; k < 4; k++) B(u0 + 0.4, u0 + 0.43, v1 - 1.5, v1 - 0.2, 0.15 + k * 0.45, 0.45 + k * 0.45, pick(BOOKS)); // bookcase
    B(u1 - 0.5, u1, v0, v0 + 0.5, 0, 1.3, '#8d969e'); // filing cabinet
    if (B(u1 - 0.45, u1 - 0.1, v1 - 0.45, v1 - 0.1, 0, 0.4, '#8d6e4f')) B(u1 - 0.5, u1 - 0.05, v1 - 0.5, v1 - 0.05, 0.4, 1.0, '#3f8f4a'); // potted plant
    return;
  }
  if (use === 'weights') { // the SRC weight room (user's photo): dark polished floor taped into blue squares, rows of black squat
    // racks on wooden platforms, bench presses loaded with black plates, cable stations, dumbbell racks, mirrors along the walls,
    // columns wrapped in blue photo collages, long light boxes and a white duct overhead
    const D = 4.6, BL = '#1b1d20', PLT = '#111214', STL = '#9aa0a6';
    for (let a = u0; a < u1; a += 1) for (let c = v0; c < v1; c += 1) B(a, Math.min(u1, a + 1), c, Math.min(v1, c + 1), 0.02, 0.05, '#56524d');
    for (let u = u0 + D / 2; u < u1; u += D) for (let c = v0; c < v1; c += 1) B(u - 0.04, u + 0.04, c, Math.min(v1, c + 1), 0.05, 0.065, '#2f6fd0');
    for (let v = v0 + D / 2; v < v1; v += D) for (let a = u0; a < u1; a += 1) B(a, Math.min(u1, a + 1), v - 0.04, v + 0.04, 0.05, 0.065, '#2f6fd0');
    for (let u = u0 + 0.5; u < u1 - 0.5; u += 2.2) { if (!nearDoor(u, u + 2, v0, v0 + 0.2, 1.5)) B(u, u + 2, v0, v0 + 0.05, 0.35, 2.4, '#b9c4cc'); }
    const plates = (u, v, y, h = 0.42) => { for (const s of [-1, 1]) B(u - 0.08, u + 0.08, v + s * 0.85 - 0.06, v + s * 0.85 + 0.06, y - h / 2, y + h / 2, PLT); };
    const rack = (u, v) => { B(u - 1.3, u + 1.3, v - 1.4, v + 1.4, 0.05, 0.1, '#b88a4a'); B(u - 0.5, u + 0.5, v - 1.1, v + 1.1, 0.1, 0.11, '#c9a063');
      for (const a of [-0.65, 0.65]) for (const c of [-0.6, 0.6]) B(u + a - 0.05, u + a + 0.05, v + c - 0.05, v + c + 0.05, 0, 2.4, BL);
      for (const a of [-0.65, 0.65]) B(u + a - 0.05, u + a + 0.05, v - 0.6, v + 0.6, 2.35, 2.45, BL); B(u - 0.65, u + 0.65, v - 0.6, v + 0.6, 2.35, 2.4, BL);
      B(u - 0.68, u - 0.62, v - 1.1, v + 1.1, 1.4, 1.43, STL); plates(u - 0.65, v, 1.42); for (const c of [-0.6, 0.6]) for (let k = 0; k < 3; k++) B(u + 0.7, u + 0.85, v + c - 0.12 - k * 0.0, v + c + 0.12, 0.4 + k * 0.45, 0.62 + k * 0.45, PLT);
      solid(u - 0.7, u + 0.7, v - 0.65, v + 0.65, 2.45); };
    const bench = (u, v) => { B(u - 0.18, u + 0.18, v - 0.8, v + 0.5, 0.42, 0.5, BL); B(u - 0.05, u + 0.05, v - 0.6, v + 0.3, 0, 0.42, BL);
      for (const c of [-0.55, 0.55]) B(u - 0.04 + c * 0 - 0.6, u + 0.04 - 0.6 + 0.08, v + c - 0.04, v + c + 0.04, 0, 1.15, BL);
      B(u - 0.6, u - 0.56, v - 1.1, v + 1.1, 1.1, 1.13, STL); plates(u - 0.58, v, 1.1); solid(u - 0.7, u + 0.2, v - 0.85, v + 0.55, 0.5); };
    const cable = (u, v) => { for (const a of [-1.1, 1.1]) { B(u + a - 0.25, u + a + 0.25, v - 0.25, v + 0.25, 0, 2.3, BL); B(u + a - 0.15, u + a + 0.15, v - 0.15, v + 0.15, 0.3, 1.6, '#2b2d31'); }
      B(u - 1.1, u + 1.1, v - 0.06, v + 0.06, 2.2, 2.3, BL); B(u - 1.35, u + 1.35, v - 0.9, v - 0.8, 0, 0.08, BL); B(u - 0.25, u + 0.25, v + 0.4, v + 1.0, 0.45, 0.52, BL); solid(u - 1.35, u + 1.35, v - 0.25, v + 0.25, 2.3); };
    const dbs = (u, v) => { B(u - 1.6, u + 1.6, v - 0.35, v + 0.35, 0, 0.75, BL); for (let k = 0; k < 9; k++) { const a = u - 1.45 + k * 0.36; B(a - 0.06, a + 0.06, v - 0.3, v - 0.05, 0.75, 0.92, PLT); B(a - 0.06, a + 0.06, v + 0.05, v + 0.3, 0.75, 0.92, PLT); } solid(u - 1.6, u + 1.6, v - 0.35, v + 0.35, 0.92); };
    const KIND = [rack, bench, cable, rack, bench, dbs];
    let i = 0;
    for (let u = u0 + D * 0.5 + 0.3; u < u1 - 1.5; u += D) { let j = 0; for (let v = v0 + D * 0.5 + 0.6; v < v1 - 1.5; v += D, j++, i++) {
      if (!ok(u - 1.5, u + 1.5, v - 1.5, v + 1.5, 0.3) || nearDoor(u - 1.5, u + 1.5, v - 1.5, v + 1.5, 2.2)) continue;
      if ((i % 7) === 3 && ok(u - 0.3, u + 0.3, v - 0.3, v + 0.3)) { // a photo-wrapped column, stacked shades of blue
        for (let y = 0; y < 5.4; y += 0.6) B(u - 0.32, u + 0.32, v - 0.32, v + 0.32, y, y + 0.6, ['#3e5f9e', '#5b7fc0', '#2c4a85', '#7896cf', '#4466a8'][(y / 0.6 + j) % 5 | 0]);
        solid(u - 0.32, u + 0.32, v - 0.32, v + 0.32, 5.4); continue; }
      KIND[(i + j) % KIND.length](u, v); } }
    for (let u = u0 + 2; u < u1 - 2; u += 6) for (let c = v0 + 1; c < v1 - 1; c += 2) B(u - 0.15, u + 0.15, c, c + 1.8, 5.2, 5.28, '#fbfaf5'); // light boxes
    { const vm = v0 + (v1 - v0) * 0.7; for (let a = u0 + 1; a < u1 - 1; a += 2) B(a, a + 2, vm - 0.35, vm + 0.35, 5.6, 6.3, '#e9e9e4'); } // white duct
    return;
  }
  if (use === 'memorial') return; // Memorial Hall's auditorium is built whole in memorial.js
  if (use === 'hall') { // auditorium / theatre / church: a stage (or altar) at one end, rows of seats facing it
    const church = bufs.curChurch, vm = (v0 + v1) / 2, sd = Math.min(4, (u1 - u0) * 0.25);
    if (ok(u0, u0 + sd, v0 + 0.3, v1 - 0.3, 0.2) && !nearDoor(u0, u0 + sd, v0, v1, 1.5)) { B(u0, u0 + sd, v0 + 0.3, v1 - 0.3, 0, 0.6, church ? '#c9b48f' : '#5d4330'); solid(u0, u0 + sd, v0 + 0.3, v1 - 0.3, 0.6);
      if (church) { B(u0 + 0.6, u0 + 1.6, vm - 0.9, vm + 0.9, 0.6, 1.6, '#f3efe6'); B(u0 + 0.2, u0 + 0.3, vm - 0.08, vm + 0.08, 1.4, 3.6, '#c9a227'); B(u0 + 0.2, u0 + 0.3, vm - 0.6, vm + 0.6, 2.9, 3.05, '#c9a227'); } // altar + cross
      else { B(u0, u0 + 0.15, v0 + 0.4, v1 - 0.4, 0.6, Math.min(6, bufs.curH || 5), '#8e1f2b'); B(u0 + sd - 0.6, u0 + sd - 0.3, vm - 0.3, vm + 0.3, 0.6, 1.7, '#3b3b3b'); } } // curtain + podium
    const aisle = 1.4, seatC = church ? '#6d4c41' : '#a3262f';
    for (let u = u0 + sd + 1.4; u < u1 - 1.2; u += 1.15) for (const [a, c] of [[v0 + 0.5, vm - aisle / 2], [vm + aisle / 2, v1 - 0.5]]) {
      if (c - a < 1) continue;
      if (church) { if (ok(u - 0.25, u + 0.25, a, c) && !nearDoor(u - 0.3, u + 0.3, a, c, 1.2)) { B(u - 0.25, u + 0.25, a, c, 0.42, 0.48, seatC); B(u + 0.2, u + 0.27, a, c, 0.48, 1.0, seatC); B(u - 0.2, u + 0.2, a, a + 0.06, 0, 0.42, seatC); B(u - 0.2, u + 0.2, c - 0.06, c, 0, 0.42, seatC); } } // pews
      else if (ok(u - 0.25, u + 0.25, a, c) && !nearDoor(u - 0.3, u + 0.3, a, c, 1.2)) { // a row of theatre seats: cushions, a back, armrests
        B(u - 0.24, u + 0.22, a, c, 0.42, 0.5, seatC); B(u + 0.18, u + 0.26, a, c, 0.5, 1.02, seatC);
        for (let v = a; v <= c + 0.01; v += Math.max(1.2, (c - a) / Math.round((c - a) / 1.2))) B(u - 0.22, u + 0.24, v - 0.03, v + 0.03, 0, 0.66, '#3b3b3b'); }
    }
    return;
  }
  if (use === 'gym') { // hardwood courts with white lines, hoops at both ends, a run of bleachers
    /* pack the floor: full-size courts first, row by row with a 2 m run-off between them, then smaller courts in what's left.
       Woollen runs its courts the other way (across the hall), two side by side */
    const rot = /Woollen/.test(curBName || '');
    const courts = [], hit = (a0, a1, b0, b1) => courts.some(c => a0 < c[1] + 2 && a1 > c[0] - 2 && b0 < c[3] + 2 && b1 > c[2] - 2);
    for (const [L0, D0] of [[28, 15], [22, 12], [15, 9]]) { const CW = rot ? D0 : L0, CD = rot ? L0 : D0;
      for (let tv = v0 + 1.5; tv + CD < v1 - 1.2; tv += 1) for (let tu = u0 + 1.5; tu + CW < u1 - 1.2; tu += 1) {
        if (courts.length >= 24) break;
        if (hit(tu, tu + CW, tv, tv + CD) || !ok(tu - 0.8, tu + CW + 0.8, tv - 0.8, tv + CD + 0.8, 0.2) || nearDoor(tu, tu + CW, tv, tv + CD, 0.6)) continue;
        courts.push([tu, tu + CW, tv, tv + CD]); tu += CW + 2 - 1; } }
    if (rot && courts.length) { // centre the set of courts in the hall
      const mu0 = Math.min(...courts.map(c => c[0])), mu1 = Math.max(...courts.map(c => c[1])), mv0 = Math.min(...courts.map(c => c[2])), mv1 = Math.max(...courts.map(c => c[3]));
      const du = ((u0 + u1) / 2 - (mu0 + mu1) / 2), dv = ((v0 + v1) / 2 - (mv0 + mv1) / 2);
      if (courts.every(c => ok(c[0] + du - 0.8, c[1] + du + 0.8, c[2] + dv - 0.8, c[3] + dv + 0.8, 0.2))) for (const c of courts) { c[0] += du; c[1] += du; c[2] += dv; c[3] += dv; } }
    const dense = courts.length > 2, found = courts.length > 0, W_ = '#ffffff';
    for (const [cu0, cu1, cv0, cv1] of courts) {
      const along = (cu1 - cu0) < (cv1 - cv0); // true: the court's length runs along v
      // R(a0, a1, c0, c1, ...): a box in court coordinates (a along the length from one baseline, c across from one sideline)
      const R = (a0, a1, c0, c1, y0, y1, col) => along ? B(cu0 + c0, cu0 + c1, cv0 + a0, cv0 + a1, y0, y1, col) : B(cu0 + a0, cu0 + a1, cv0 + c0, cv0 + c1, y0, y1, col);
      const CL = along ? cv1 - cv0 : cu1 - cu0, CWd = along ? cu1 - cu0 : cv1 - cv0, cm = CL / 2, vm = CWd / 2, t = 0.08;
      B(cu0, cu1, cv0, cv1, 0.02, 0.06, '#d2a46a');
      const line = (a0, a1, c0, c1) => R(a0, a1, c0, c1, 0.06, 0.07, W_);
      line(0, CL, 0, t); line(0, CL, CWd - t, CWd); line(0, t, 0, CWd); line(CL - t, CL, 0, CWd); line(cm - t / 2, cm + t / 2, 0, CWd); // boundary + half-court
      const LW = Math.min(4.9, CWd * 0.33), LD = Math.min(5.8, CL * 0.21);
      for (const [a, d] of [[0, 1], [CL, -1]]) { const a1 = a + d * LD, lo = Math.min(a, a1), hi = Math.max(a, a1);
        line(lo, hi, vm - LW / 2, vm - LW / 2 + t); line(lo, hi, vm + LW / 2 - t, vm + LW / 2); line(Math.min(a1, a1 - d * t), Math.max(a1, a1 - d * t), vm - LW / 2, vm + LW / 2); // the key, outlined
        for (let k = 0; k < 14; k++) { const q = Math.PI * (k / 13 - 0.5), x = a1 + d * Math.cos(q) * 1.8, y = vm + Math.sin(q) * 1.8; line(x - 0.07, x + 0.07, y - 0.07, y + 0.07); } } // free-throw half-circle
      for (let k = 0; k < 24; k++) { const q = k / 24 * Math.PI * 2, x = cm + Math.cos(q) * 1.8, y = vm + Math.sin(q) * 1.8; line(x - 0.07, x + 0.07, y - 0.07, y + 0.07); } // centre circle
      for (const [ea, sg] of [[0.3, 1], [CL - 0.3, -1]]) { R(ea - 0.08, ea + 0.08, vm - 0.08, vm + 0.08, 0, 3.4, '#4a4f55'); const ba = ea + sg * 0.5;
        R(Math.min(ba, ba + sg * 0.05), Math.max(ba, ba + sg * 0.05), vm - 0.9, vm + 0.9, 2.9, 3.95, '#f5f5f2'); R(Math.min(ea, ba), Math.max(ea, ba), vm - 0.05, vm + 0.05, 3.3, 3.38, '#4a4f55');
        const ra = ba + sg * 0.3; R(ra - 0.25, ra + 0.25, vm - 0.25, vm + 0.25, 3.03, 3.06, '#e2622b'); }
      if (!dense) for (let k = 0; k < 4; k++) { const c0 = CWd + 0.6 + k * 0.7; const [x0, x1, z0, z1] = along ? [cu0 + c0, cu0 + c0 + 0.7, cv0 + 2, cv1 - 2] : [cu0 + 2, cu1 - 2, cv0 + c0, cv0 + c0 + 0.7];
        if (!nearDoor(x0, x1, z0, z1, 1.5) && ok(x0, x1, z0, z1, 0.2)) B(x0, x1, z0, z1, 0, 0.45 + k * 0.45, k % 2 ? '#9aa3ad' : '#b7bec5'); } // bleachers (walk-through)
    }
    if (!found) for (let u = u0 + 1; u < u1 - 2; u += 4) for (let v = v0 + 1; v < v1 - 1.5; v += 3) { B(u, u + 1.6, v, v + 0.5, 0, 0.5, '#3a4048'); B(u + 2.2, u + 2.5, v, v + 0.9, 0, 1.4, '#55606b'); } // benches + weight racks
    return;
  }
  if (use === 'museum') { // plinths with sculptures in a grid, a bench or two
    for (let u = u0 + 2; u < u1 - 1.5; u += 3.6) for (let v = v0 + 2; v < v1 - 1.5; v += 3.6) {
      if (!ok(u - 0.45, u + 0.45, v - 0.45, v + 0.45, 0.4) || nearDoor(u - 0.5, u + 0.5, v - 0.5, v + 0.5, 1.8)) continue;
      B(u - 0.45, u + 0.45, v - 0.45, v + 0.45, 0, 1.0, '#f3f1ec');
      const k = (Math.random() * 3) | 0, col = pick(['#c9a227', '#7d8c96', '#b85c38', '#2f6b45', '#3d5c8a']);
      if (k === 0) B(u - 0.2, u + 0.2, v - 0.2, v + 0.2, 1.0, 1.7, col); else if (k === 1) { B(u - 0.3, u + 0.3, v - 0.12, v + 0.12, 1.0, 1.25, col); B(u - 0.12, u + 0.12, v - 0.3, v + 0.3, 1.25, 1.5, col); } else B(u - 0.08, u + 0.08, v - 0.08, v + 0.08, 1.0, 2.0, col);
    }
    const vm = (v0 + v1) / 2; B((u0 + u1) / 2 - 1, (u0 + u1) / 2 + 1, vm - 0.25, vm + 0.25, 0, 0.45, '#6b4630');
    return;
  }
  if (use === 'store') { // low shelving gondolas of merchandise, a checkout counter
    for (let v = v0 + 1.8; v < v1 - 1.2; v += 2.6) for (let u = u0 + 1.5; u + 3 < u1 - 1.5; u += 4.2) {
      if (!ok(u, u + 3, v - 0.4, v + 0.4, 0.4) || nearDoor(u, u + 3, v - 0.4, v + 0.4, 2)) continue;
      B(u, u + 3, v - 0.4, v + 0.4, 0, 1.4, '#e8e6e0');
      for (let k = 0; k < 3; k++) for (const sd of [-1, 1]) B(u + 0.1, u + 2.9, sd < 0 ? v - 0.45 : v + 0.2, sd < 0 ? v - 0.2 : v + 0.45, 0.15 + k * 0.42, 0.45 + k * 0.42, pick(['#4b9cd3', '#13294b', '#ffffff', '#9aa3ad', '#f2c230'])); // folded shirts & hoodies
    }
    if (ok(u1 - 1.0, u1 - 0.2, v0 + 0.5, v0 + 3)) B(u1 - 1.0, u1 - 0.2, v0 + 0.5, v0 + 3, 0, 1.0, '#7a5236');
    return;
  }
  if (use === 'dining') { // a dining hall: food stations round the walls, rows of long tables with chairs in the middle
    const steel = '#b7bec5', top = '#8a9199', foods = ['#c9452f', '#e2b23a', '#6b9e3a', '#8a5a32', '#f0e6c8', '#d9773a'];
    const station = (a0, a1, b0, b1, alongU) => { if (!ok(a0, a1, b0, b1, 0.1) || nearDoor(a0, a1, b0, b1, 1.2)) return false;
      B(a0, a1, b0, b1, 0, 0.92, steel); B(a0 - 0.03, a1 + 0.03, b0 - 0.03, b1 + 0.03, 0.92, 0.97, top);
      const n = Math.max(2, Math.floor((alongU ? a1 - a0 : b1 - b0) / 0.7));
      for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, c = foods[(k + Math.floor(a0 * 3 + b0 * 7)) % foods.length];
        if (alongU) { const x = a0 + (a1 - a0) * f; B(x - 0.28, x + 0.28, b0 + 0.12, b1 - 0.12, 0.97, 1.07, c); } else { const z = b0 + (b1 - b0) * f; B(a0 + 0.12, a1 - 0.12, z - 0.28, z + 0.28, 0.97, 1.07, c); } }
      if (alongU) B(a0, a1, (b0 + b1) / 2 - 0.02, (b0 + b1) / 2 + 0.02, 1.3, 1.6, '#cfe8f2'); else B((a0 + a1) / 2 - 0.02, (a0 + a1) / 2 + 0.02, b0, b1, 1.3, 1.6, '#cfe8f2'); // sneeze guard
      solid(a0, a1, b0, b1, 1.07); return true; };
    // stations along the two end walls (u0 and u1), in 3.6 m runs with gaps to walk between
    for (const [ua, ub] of [[u0 + 0.3, u0 + 1.3], [u1 - 1.3, u1 - 0.3]]) for (let v = v0 + 0.8; v + 3.6 < v1 - 0.6; v += 4.6) station(ua, ub, v, v + 3.6, false);
    // drink and dessert machines along one long wall
    for (let u = u0 + 3; u + 1.2 < u1 - 3; u += 5.5) if (ok(u, u + 1.2, v0 + 0.2, v0 + 1.0, 0.1) && !nearDoor(u, u + 1.2, v0, v0 + 1.2, 1.2)) { B(u, u + 1.2, v0 + 0.2, v0 + 1.0, 0, 2.0, '#2a3038'); B(u + 0.1, u + 1.1, v0 + 1.0, v0 + 1.02, 0.5, 1.8, pick(['#c9452f', '#2f6fb0', '#e2b23a'])); solid(u, u + 1.2, v0 + 0.2, v0 + 1.0, 2.0); }
    // long tables (2.4 x 0.9) with three chairs a side, in rows across the middle
    for (let u = u0 + 3.4; u + 2.4 < u1 - 3.0; u += 3.6) for (let v = v0 + 2.6; v + 0.9 < v1 - 1.4; v += 2.8) {
      if (!ok(u - 0.6, u + 3.0, v - 0.7, v + 1.6, 0.2) || nearDoor(u - 0.6, u + 3.0, v - 0.7, v + 1.6, 1.4)) continue;
      B(u, u + 2.4, v, v + 0.9, 0.72, 0.78, '#9c7a54'); for (const a of [u + 0.15, u + 2.15]) B(a, a + 0.1, v + 0.4, v + 0.5, 0, 0.72, '#4a4f55');
      for (const a of [u + 0.4, u + 1.2, u + 2.0]) { chair(a, v - 0.35, 1, '#2f5d8a'); chair(a, v + 1.25, -1, '#2f5d8a'); }
      if (Math.random() < 0.5) { B(u + 0.6, u + 0.95, v + 0.25, v + 0.6, 0.78, 0.82, '#e9e4d8'); B(u + 0.65, u + 0.9, v + 0.3, v + 0.55, 0.82, 0.86, pick(foods)); } } // a tray left on a table
    return;
  }
  if (use === 'lounge' || use === 'dining') { // couches and coffee tables / round tables with chairs, a counter
    const dining = use === 'dining';
    for (let u = u0 + 1.8; u < u1 - 1.5; u += 3.2) for (let v = v0 + 1.8; v < v1 - 1.5; v += 3.2) {
      if (!ok(u - 1, u + 1, v - 1, v + 1, 0.3) || nearDoor(u - 1, u + 1, v - 1, v + 1, 1.6)) continue;
      if (dining || Math.random() < 0.5) { B(u - 0.5, u + 0.5, v - 0.5, v + 0.5, 0.72, 0.77, '#9c7a54'); B(u - 0.06, u + 0.06, v - 0.06, v + 0.06, 0, 0.72, '#4a4f55');
        chair(u - 0.85, v, 1, '#2f5d8a'); chair(u + 0.85, v, -1, '#2f5d8a'); if (dining) { chair(u, v - 0.85, 1, '#2f5d8a'); chair(u, v + 0.85, 1, '#2f5d8a'); } }
      else { const cc = pick(['#a0526b', '#4b6f9c', '#6b8f4e', '#8a6a4a']); B(u - 0.45, u + 0.45, v - 1, v + 1, 0, 0.45, cc); B(u + 0.25, u + 0.45, v - 1, v + 1, 0.45, 0.85, cc); B(u - 1.2, u - 0.7, v - 0.5, v + 0.5, 0, 0.42, '#7a5236'); }
    }
    if (dining && ok(u1 - 1.0, u1 - 0.2, v0 + 0.5, v1 - 0.5)) { B(u1 - 1.0, u1 - 0.2, v0 + 0.5, v1 - 0.5, 0, 0.95, '#b7bec5'); B(u1 - 1.05, u1 - 0.15, v0 + 0.45, v1 - 0.45, 0.95, 1.0, '#8a9199'); } // serving counter
    return;
  }
  if (use === 'class') {
    const vm = (v0 + v1) / 2, bw = Math.min(3.2, (v1 - v0) * 0.6);
    B(u0 - 0.02, u0 + 0.04, vm - bw / 2 - 0.08, vm + bw / 2 + 0.08, 0.85, 2.15, '#9aa3ad');     // board frame
    B(u0 + 0.04, u0 + 0.07, vm - bw / 2, vm + bw / 2, 0.92, 2.08, '#fbfbf8');                    // whiteboard
    B(u0 + 0.07, u0 + 0.12, vm - bw / 2, vm + bw / 2, 0.88, 0.92, '#8a9199');                    // marker tray
    B(u0 + 0.9, u0 + 1.6, vm - 0.75, vm + 0.75, 0.74, 0.8, '#7a5a3c'); B(u0 + 0.95, u0 + 1.55, vm - 0.7, vm + 0.7, 0, 0.74, '#5d4330'); // teacher desk
    let n = 0;
    for (let u = u0 + 2.4; u < u1 - 1.2 && n < 30; u += 1.35) for (let v = v0 + 0.55; v < v1 - 0.45 && n < 30; v += 1.15) {
      if (!ok(u - 0.32, u + 0.55, v - 0.4, v + 0.4)) continue;
      B(u - 0.3, u + 0.05, v - 0.38, v + 0.38, 0.72, 0.76, '#c9a36f');                          // desk top
      B(u - 0.28, u - 0.24, v - 0.05, v + 0.05, 0, 0.72, '#4a4f55');                             // desk leg
      B(u + 0.12, u + 0.52, v - 0.2, v + 0.2, 0.44, 0.48, '#2f5d8a'); B(u + 0.46, u + 0.52, v - 0.2, v + 0.2, 0.48, 0.92, '#2f5d8a'); // chair
      B(u + 0.28, u + 0.34, v - 0.03, v + 0.03, 0, 0.44, '#4a4f55'); n++;
    }
    for (const v of [v0 + 0.2, v1 - 0.2]) B(u1 - 0.25, u1, v - 0.15, v + 0.15, 0, 0.3, '#5a6a75');  // backpacks / bins
    if (v1 - v0 > 3.4) { B(u1 - 0.4, u1, v1 - 2.0, v1 - 0.5, 0, 1.8, '#7a5a3c'); for (const y of [0.45, 0.95, 1.45]) B(u1 - 0.42, u1 - 0.38, v1 - 1.95, v1 - 0.55, y, y + 0.32, pick(['#b33a3a', '#2f5d8a', '#3f7a4a', '#c99a2e'])); } /* bookshelf at the back */
    B(u0, u0 + 0.06, vm - 0.2, vm + 0.2, 2.35, 2.75, '#fbfbf8'); B(u0 + 0.06, u0 + 0.08, vm - 0.02, vm + 0.02, 2.5, 2.68, '#222'); /* clock over the board */
    { // board scribbles, the teacher's chair and laptop, a projector screen rolled up over the board, a flag and a recycling bin
      for (let k = 0; k < 4; k++) B(u0 + 0.07, u0 + 0.075, vm - bw / 2 + 0.25 + k * 0.4, vm - bw / 2 + 0.25 + k * 0.4 + rand(0.4, 0.9), 1.65 - k * 0.18, 1.69 - k * 0.18, pick(['#2c4a7a', '#b33a3a', '#2f6b45', '#222']));
      B(u0 + 0.07, u0 + 0.075, vm + 0.2, vm + bw / 2 - 0.3, 1.2, 1.24, '#2c4a7a');
      chair(u0 + 0.6, vm, 1, '#3a3f46');
      }
    // now and then a framed painting hangs on the front wall beside the whiteboard (the Ram, the Old Well, ...)
    if (bufs.art && Math.random() < 0.2) { const pw = 1.25, ph = pw * 436 / 576, va = vm + bw / 2 + 0.4, vb = va + pw;
      if (vb < v1 - 0.2 && ok(u0 - 0.02, u0 + 0.06, va - 0.03, vb + 0.03, 0.05))
        bufs.art.push({ a: f.toW([u0 + 0.065, va]), b: f.toW([u0 + 0.065, vb]), y0: y0 + 1.03, y1: y0 + 1.03 + ph, ins: f.toW([u0 + 1.5, (va + vb) / 2]) }); }
  } else {
    const L = Math.min(2.05, u1 - u0 - 1.4), bedU1 = u1, bedU0 = u1 - L;
    const sheets = ['#4b9cd3', '#e57373', '#81c784', '#ffd54f', '#ba68c8', '#ffffff', '#13294b'];
    // doorways: this room's own door (middle of its corridor wall) plus any exterior doors; beds never block them
    const doorPts = [...extDoors]; if (sp.door !== undefined) doorPts.push([(sp.u0 + sp.u1) / 2, sp.door]);
    const blocksDoor = (a0, a1, c0, c1) => doorPts.some(([u, v]) => u > a0 - 1.6 && u < a1 + 1.6 && v > c0 - 1.6 && v < c1 + 1.6);
    for (const [b0, b1] of [[v0, v0 + 0.95], [v1 - 0.95, v1]]) {
      if (blocksDoor(bedU0, bedU1, b0, b1) || !ok(bedU0, bedU1, b0, b1)) continue;
      const cs = [[bedU0, b0], [bedU1, b0], [bedU1, b1], [bedU0, b1]].map(f.toW);
      bufs.furn.block(cs, y0, y0 + 0.42, C('#8d6e4f')); bufs.furn.block([[bedU0 + 0.05, b0 + 0.03], [bedU1 - 0.05, b0 + 0.03], [bedU1 - 0.05, b1 - 0.03], [bedU0 + 0.05, b1 - 0.03]].map(f.toW), y0 + 0.42, y0 + 0.58, C(sheets[(Math.random() * sheets.length) | 0]));
      B(bedU1 - 0.5, bedU1 - 0.1, b0 + 0.12, b1 - 0.12, 0.58, 0.72, '#f5f5f2');                // pillow
      B(bedU1 - 0.06, bedU1, b0, b1, 0.42, 1.0, '#6d4c41');                                      // headboard
      addPoly(cs, y0 + 0.6, { y0 });                                                            // beds stay solid
      // now and then a dorm basketball poster goes up on the wall over the headboard
      if (bufs.art && Math.random() < 0.33) { const pc = (b0 + b1) / 2, pw = 0.7, ph = 1.05;
        bufs.art.push({ k: 'poster', a: f.toW([u1 - 0.02, pc - pw / 2]), b: f.toW([u1 - 0.02, pc + pw / 2]), y0: y0 + 1.15, y1: y0 + 1.15 + ph, ins: f.toW([u1 - 1.5, pc]) }); }
      B(u0, u0 + 1.2, b0, b0 + 0.6, 0.74, 0.78, '#a1887f'); B(u0 + 0.05, u0 + 0.12, b0 + 0.05, b0 + 0.55, 0, 0.74, '#6d4c41'); // desk
      B(u0 + 0.9, u0 + 1.2, b0 + 0.05, b0 + 0.55, 0.78, 1.1, '#263238');                        // laptop screen
      B(u0 + 1.3, u0 + 1.7, b0 + 0.6, b0 + 1.0, 0.44, 0.48, '#37474f'); B(u0 + 1.64, u0 + 1.7, b0 + 0.6, b0 + 1.0, 0.48, 0.95, '#37474f'); // chair
    }
    const vm = (v0 + v1) / 2, theme = pick([['#5c7fa8', '#2e4a6e', '#e8d9b5'], ['#b5534a', '#7a2f2a', '#f0e2c4'], ['#5f8f5a', '#35603a', '#efe6cc'], ['#8a6fb0', '#5a3f80', '#f1e6d6'], ['#d39b3c', '#9a6a1f', '#f6ecd6']]); // one colour story per room
    // rug: a border and a field in the room's colours
    if (B(u0 + 1.2, bedU0 - 0.15, vm - 0.95, vm + 0.95, 0.01, 0.022, theme[1])) B(u0 + 1.35, bedU0 - 0.3, vm - 0.8, vm + 0.8, 0.022, 0.03, theme[0]);
    // nightstand with a lamp between the beds (against the headboard wall)
    if (v1 - v0 > 3.0 && B(bedU1 - 0.5, bedU1 - 0.02, vm - 0.28, vm + 0.28, 0, 0.6, '#7a5a3c')) { B(bedU1 - 0.47, bedU1 - 0.05, vm - 0.25, vm + 0.25, 0.6, 0.63, '#5d4330');
      B(bedU1 - 0.3, bedU1 - 0.22, vm - 0.04, vm + 0.04, 0.63, 0.95, '#3a3a3a'); B(bedU1 - 0.42, bedU1 - 0.1, vm - 0.16, vm + 0.16, 0.95, 1.18, theme[2]); B(bedU1 - 0.36, bedU1 - 0.16, vm - 0.1, vm + 0.1, 0.63, 0.66, '#3a3a3a'); }
    // TV on a low cabinet on the opposite wall, facing the beds
    if (v1 - v0 > 3.2 && B(u0, u0 + 0.5, vm - 0.75, vm + 0.75, 0, 0.62, '#6d4c41')) { B(u0 + 0.5, u0 + 0.52, vm - 0.7, vm - 0.05, 0.08, 0.55, '#5a4030'); B(u0 + 0.5, u0 + 0.52, vm + 0.05, vm + 0.7, 0.08, 0.55, '#5a4030'); // cabinet doors
      B(u0 + 0.15, u0 + 0.25, vm - 0.2, vm + 0.2, 0.62, 0.68, '#222'); B(u0 + 0.18, u0 + 0.24, vm - 0.04, vm + 0.04, 0.68, 0.78, '#222'); B(u0 + 0.16, u0 + 0.22, vm - 0.62, vm + 0.62, 0.78, 1.5, '#1b1e22'); B(u0 + 0.22, u0 + 0.23, vm - 0.57, vm + 0.57, 0.83, 1.45, '#3a6f9c');
    }
    // tall wardrobe cabinets in the corners by the door wall
    for (const [a, b] of [[v0, v0 + 0.9], [v1 - 0.9, v1]]) if (!blocksDoor(u0, u0 + 0.6, a, b) && B(u0, u0 + 0.6, a, b, 0, 2.05, '#8d6e4f')) { B(u0 + 0.6, u0 + 0.62, a + 0.05, (a + b) / 2 - 0.02, 0.1, 1.95, '#7a5a3c'); B(u0 + 0.6, u0 + 0.62, (a + b) / 2 + 0.02, b - 0.05, 0.1, 1.95, '#7a5a3c'); B(u0 + 0.62, u0 + 0.65, (a + b) / 2 - 0.1, (a + b) / 2 - 0.06, 0.95, 1.15, '#c8c0b0'); B(u0 + 0.62, u0 + 0.65, (a + b) / 2 + 0.06, (a + b) / 2 + 0.1, 0.95, 1.15, '#c8c0b0'); }
  }
}
function furniture(bufs, f, sp, x, z, y0) {
  const [u, v] = sp.u !== undefined ? [sp.u, sp.v] : f.toL([x, z]);
  const kind = pick(['desk', 'desk', 'bed', 'couch', 'shelf', 'table']);
  const dims = { desk: [1.6, 0.8, 0.78, '#8d6e4f'], bed: [2.0, 1.0, 0.55, '#5c7fa8'], couch: [1.9, 0.85, 0.7, '#a0526b'], shelf: [1.6, 0.45, 1.8, '#6d4c41'], table: [1.4, 1.4, 0.75, '#9c7a54'] }[kind];
  const du = dims[0] / 2, dv = dims[1] / 2, ou = rand(-0.6, 0.6), ov = rand(-0.4, 0.4);
  if (bufs.curPL && !rectInside(bufs.curPL, u + ou - du, u + ou + du, v + ov - dv, v + ov + dv, 0.3)) return; // never through a wall
  const cs = [[u + ou - du, v + ov - dv], [u + ou + du, v + ov - dv], [u + ou + du, v + ov + dv], [u + ou - du, v + ov + dv]].map(f.toW);
  bufs.furn.block(cs, y0, y0 + dims[2], new THREE.Color(dims[3]));
  if (kind === 'bed') { const pil = [[u + ou + du - 0.5, v + ov - dv + 0.1], [u + ou + du - 0.1, v + ov - dv + 0.1], [u + ou + du - 0.1, v + ov + dv - 0.1], [u + ou + du - 0.5, v + ov + dv - 0.1]].map(f.toW); bufs.furn.block(pil, y0 + 0.55, y0 + 0.7, new THREE.Color('#ffffff')); }
  addPoly(cs, y0 + dims[2], { y0 });
}

// turn OSM room outlines + walls into wall lines with door gaps, per floor
export function indoorPlan(b, data) {
  const P = b.p, out = { spots: {} };
  const nearEdge = (x, z) => { for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], ex = c[0] - a[0], ez = c[1] - a[1], L = ex * ex + ez * ez; let t = ((x - a[0]) * ex + (z - a[1]) * ez) / L; t = Math.max(0, Math.min(1, t)); if (Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t) < 0.8) return true; } return false; };
  for (const L of Object.keys(data)) {
    const lv = data[L], seen = new Set(), lines = [], spots = [];
    const doors = lv.doors;
    const addLine = (a, c, forceDoor) => {
      const k = [a, c].map(p => p.map(v => Math.round(v * 2)).join(',')).sort().join('|'); if (seen.has(k)) return; seen.add(k);
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      if (!pointInPoly(mx, mz, P) || nearEdge(mx, mz)) return;
      const Ls = Math.hypot(c[0] - a[0], c[1] - a[1]); if (Ls < 0.4) return;
      const gaps = [];
      for (const d of doors) {
        const ex = c[0] - a[0], ez = c[1] - a[1], t = ((d[0] - a[0]) * ex + (d[1] - a[1]) * ez) / (Ls * Ls);
        if (t > -0.02 && t < 1.02 && Math.hypot(a[0] + ex * t - d[0], a[1] + ez * t - d[1]) < 0.45) gaps.push({ s: t * Ls, w: 1.1 });
      }
      if (forceDoor && !gaps.length && Ls > 1.6) gaps.push({ s: Ls / 2, w: 1.1 });
      lines.push({ wa: a, wb: c, gaps });
    };
    for (const r of lv.rooms) {
      let cx = 0, cz = 0; r.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= r.length; cz /= r.length;
      if (!pointInPoly(cx, cz, P)) continue;
      const hasDoor = doors.some(d => r.some(q => Math.hypot(q[0] - d[0], q[1] - d[1]) < 0.3));
      let li = -1, best = 0;
      for (let i = 0; i + 1 < r.length; i++) { const Ls = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]); const mx = (r[i][0] + r[i + 1][0]) / 2, mz = (r[i][1] + r[i + 1][1]) / 2; if (Ls > best && !nearEdge(mx, mz)) { best = Ls; li = i; } }
      for (let i = 0; i + 1 < r.length; i++) addLine(r[i], r[i + 1], !hasDoor && i === li);
      let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; r.forEach(([x, z]) => { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); });
      spots.push({ x: cx, z: cz, w: Math.min(maxx - minx, maxz - minz), d: Math.min(maxx - minx, maxz - minz) });
    }
    for (const w of lv.walls) for (let i = 0; i + 1 < w.length; i++) addLine(w[i], w[i + 1], false);
    out[L] = lines; out.spots[L] = spots;
  }
  return out;
}
