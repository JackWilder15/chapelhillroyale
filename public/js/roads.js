// road clean-up: where streets meet, painted lines stop short of the junction; zebra crosswalks across each arm of a
// busy junction and wherever a footpath crosses a street; signal poles with mast arms at junctions on the main roads,
// and pedestrian crossing signals at both ends of every crosswalk
import { THREE, toon } from './core.js';
import { W, addCircle, insideBuilding, mergeStatic } from './world.js';

const MAIN = { primary: 1, secondary: 1, tertiary: 1 }, VEH = { primary: 1, secondary: 1, tertiary: 1, residential: 1, unclassified: 1, living_street: 1, service: 1 };
const segD = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1], L = ex * ex + ez * ez || 1; let t = ((x - a[0]) * ex + (z - a[1]) * ez) / L; t = Math.max(0, Math.min(1, t)); return [Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t), t]; };

/* junctions: a point where two or more vehicular roads meet (shared vertex, or one road's end touching another) */
export function roadJunctions(map) {
  if (W.junctions) return W.junctions;
  const R = map.roads.filter(r => VEH[r.t] && r.t !== 'service' && r.w >= 4), J = []; // driveways and parking-lot lanes are not intersections
  const add = (x, z, rs) => { const j = J.find(q => Math.hypot(q.x - x, q.z - z) < 6); if (j) { for (const r of rs) j.roads.add(r); return; } J.push({ x, z, roads: new Set(rs) }); };
  const key = new Map();
  const id = r => r.n || r; // pieces of one named street are one street
  R.forEach((r, ri) => r.p.forEach(q => { const k = Math.round(q[0] * 2) + ',' + Math.round(q[1] * 2); (key.get(k) || key.set(k, []).get(k)).push(ri); }));
  for (const [k, rs] of key) if (new Set(rs.map(i => id(R[i]))).size >= 2) { const [a, b] = k.split(',').map(Number); add(a / 2, b / 2, [...new Set(rs)].map(i => R[i])); }
  R.forEach(r => { for (const q of [r.p[0], r.p[r.p.length - 1]]) for (const o of R) { if (o === r || id(o) === id(r)) continue; for (let i = 0; i + 1 < o.p.length; i++) { const [d] = segD(q[0], q[1], o.p[i], o.p[i + 1]); if (d < o.w / 2 + 0.6) { add(q[0], q[1], [r, o]); break; } } } });
  for (const j of J) { let w = 0, main = false; for (const r of j.roads) { w = Math.max(w, r.w); if (MAIN[r.t]) main = true; } j.r = w / 2 + 2.5; j.main = main;
    // the arms: walk 8 m along each road away from the junction, both ways; every walk that gets clear is an arm
    j.arms = [];
    for (const r of j.roads) { let bi = -1, bt = 0, bd = 1e9; for (let i = 0; i + 1 < r.p.length; i++) { const [d, t] = segD(j.x, j.z, r.p[i], r.p[i + 1]); if (d < bd) { bd = d; bi = i; bt = t; } }
      if (bi < 0 || bd > r.w / 2 + 1) continue;
      const pt = (i, t) => [r.p[i][0] + (r.p[i + 1][0] - r.p[i][0]) * t, r.p[i][1] + (r.p[i + 1][1] - r.p[i][1]) * t];
      for (const dir of [1, -1]) { let i = bi, [x, z] = pt(bi, bt), left = 8;
        while (left > 0) { const nxt = dir > 0 ? r.p[i + 1] : r.p[i]; if (!nxt) break; const L = Math.hypot(nxt[0] - x, nxt[1] - z);
          if (L >= left) { x += (nxt[0] - x) / L * left; z += (nxt[1] - z) / L * left; left = 0; break; } left -= L; x = nxt[0]; z = nxt[1]; i += dir; if (i < 0 || i + 1 >= r.p.length) break; }
        const ax = x - j.x, az = z - j.z, L = Math.hypot(ax, az); if (L < 6) continue;
        const a = { r, dx: ax / L, dz: az / L }; if (!j.arms.some(b => a.dx * b.dx + a.dz * b.dz > 0.9)) j.arms.push(a); } } }
  return W.junctions = J.filter(j => j.arms.length >= 3 && new Set([...j.roads].map(id)).size >= 2);
}

/* cut a polyline into the pieces that stay clear of every junction (so centre lines stop before the crossing) */
export function clipLine(p, J, pad = 0) {
  const out = []; let cur = [];
  const inside = (x, z) => J.some(j => Math.abs(j.x - x) < j.r + pad && Math.abs(j.z - z) < j.r + pad && Math.hypot(j.x - x, j.z - z) < j.r + pad);
  for (let i = 0; i + 1 < p.length; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 1.0));
    for (let k = 0; k <= n; k++) { if (k === 0 && i > 0) continue; const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      if (inside(x, z)) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push([x, z]); } }
  if (cur.length > 1) out.push(cur);
  return out.map(simplify);
}
function simplify(p) { if (p.length < 3) return p; const o = [p[0]]; for (let i = 1; i + 1 < p.length; i++) { const a = o[o.length - 1], b = p[i], c = p[i + 1]; const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; if (Math.abs(ux * vz - uz * vx) > 0.02 * Math.hypot(ux, uz) * Math.hypot(vx, vz)) o.push(b); } o.push(p[p.length - 1]); return o; }

// ---------------------------------------------------------------------------------------------------------------
export function buildRoadFurniture(map, scene) {
  const J = roadJunctions(map), cross = []; // crosswalks: {x, z, dx, dz (along road), w (road width), main}
  const existing = (W.crosswalks || []).map(c => [c.x, c.z]);
  const near = (x, z, r, pts) => pts.some(q => Math.abs(q[0] - x) < r && Math.abs(q[1] - z) < r && Math.hypot(q[0] - x, q[1] - z) < r);
  const taken = () => cross.map(c => [c.x, c.z]).concat(existing);
  // 1) across each arm of a junction that has a main road or four arms
  for (const j of J) { if (!j.main && j.arms.length < 4) continue;
    for (const a of j.arms) { const d = j.r + 1.6, x = j.x + a.dx * d, z = j.z + a.dz * d; if (insideBuilding(x, z) || near(x, z, 6, taken())) continue; cross.push({ x, z, dx: a.dx, dz: a.dz, w: a.r.w, main: j.main, j }); } }
  // 2) wherever a footpath crosses a street away from a junction
  const foot = map.roads.filter(r => (r.t === 'footway' || r.t === 'path' || r.t === 'pedestrian') ), streets = map.roads.filter(r => VEH[r.t] && r.t !== 'service' && r.w >= 5);
  for (const s of streets) for (let i = 0; i + 1 < s.p.length; i++) { const [ax, az] = s.p[i], [bx, bz] = s.p[i + 1], ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez); if (L < 1) continue;
    for (const f of foot) for (let k = 0; k + 1 < f.p.length; k++) { const [cx, cz] = f.p[k], [dx2, dz2] = f.p[k + 1], fx = dx2 - cx, fz = dz2 - cz, den = ex * fz - ez * fx; if (Math.abs(den) < 1e-6) continue;
      const t = ((cx - ax) * fz - (cz - az) * fx) / den, u = ((cx - ax) * ez - (cz - az) * ex) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const x = ax + ex * t, z = az + ez * t, cosA = Math.abs(ex * fx + ez * fz) / (L * Math.hypot(fx, fz)); if (cosA > 0.6) continue; // a path running along the street is not a crossing
      if (J.some(j => Math.hypot(j.x - x, j.z - z) < j.r + 2) || near(x, z, 9, taken())) continue;
      // only a real crossing: the path carries on well past both kerbs (not a sidewalk that just meets the road)
      const sd = q => ((q[0] - ax) * -ez + (q[1] - az) * ex) / L; let far0 = 0, far1 = 0; for (const q of f.p) { const d = sd(q); far0 = Math.min(far0, d); far1 = Math.max(far1, d); }
      if (far0 > -(s.w / 2 + 3) || far1 < s.w / 2 + 3) continue;
      if (cross.some(c => c.street === s.n && s.n && Math.hypot(c.x - x, c.z - z) < 45)) continue; // keep crossings on one street well apart
      cross.push({ x, z, dx: ex / L, dz: ez / L, w: s.w, main: !!MAIN[s.t], street: s.n }); } }
  W.roadCross = cross.length; W.crossList = cross;
  // zebra stripes: 3 m long bars along the road, spaced across it
  const bars = []; for (const c of cross) for (let o = -c.w / 2 + 0.45; o <= c.w / 2 - 0.4; o += 0.95) bars.push([c, o]);
  if (bars.length) { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), bars.length);
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    bars.forEach(([c, o], i) => { E.set(-Math.PI / 2, 0, -Math.atan2(c.dz, c.dx)); Q.setFromEuler(E); M4.compose(new THREE.Vector3(c.x - c.dz * o, 0.064, c.z + c.dx * o), Q, new THREE.Vector3(1, 1, 1)); m.setMatrixAt(i, M4); });
    m.receiveShadow = true; m.renderOrder = 2; scene.add(m); }
  // poles: dark green-grey steel; signal heads in yellow housings; pedestrian heads with a lit hand / walker
  const poleM = toon(0x3b4246), headM = toon(0xe0b526), blackM = toon(0x1c1f22), red = new THREE.MeshBasicMaterial({ color: 0xff3b2f }), green = new THREE.MeshBasicMaterial({ color: 0x3df08a }), amber = new THREE.MeshBasicMaterial({ color: 0x5a4a1a });
  const hand = new THREE.MeshBasicMaterial({ color: 0xff8a2a }), walk = new THREE.MeshBasicMaterial({ color: 0xf2f2ee });
  const G = new THREE.Group(); scene.add(G); let poles = 0;
  const placed = [], pole = (x, z, h, gap = 4) => { if (placed.some(q => Math.hypot(q[0] - x, q[1] - z) < gap)) return false; placed.push([x, z]); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, h, 10), poleM); p.position.set(x, h / 2, z); G.add(p); addCircle(x, z, 0.16, h); poles++; return true; };
  const pedHead = (x, z, y, fx, fz, lit) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(fx, fz); G.add(g);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.3), headM); g.add(b); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), lit ? walk : hand); f.position.z = 0.16; g.add(f); };
  const sigHead = (x, y, z, fx, fz, go) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.atan2(fx, fz); G.add(g);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 0.35), headM)); const back = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.45, 0.05), blackM); back.position.z = -0.2; g.add(back);
    [[0.38, go ? amber : red], [0, amber], [-0.38, go ? green : amber]].forEach(([dy, m]) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14), m); l.position.set(0, dy, 0.18); g.add(l); const v = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.2), blackM); v.position.set(0, dy + 0.16, 0.26); g.add(v); }); };
  const sideOK = (x, z) => !insideBuilding(x, z);
  // (no free-standing pedestrian posts: the walk signals ride on the signal poles below)
  // traffic signals on the main-road junctions: a pole on the near-right corner of each arm with a mast arm over its lanes
  // traffic signals on the main-road junctions: a pole on the near-right corner of each arm with a mast arm reaching right across
  // the street, a signal head over every lane, and the walk signals for both crosswalks at that corner fixed to the same pole
  W.sigPolePos = [];
  for (const j of J) { if (!j.main) continue;
    for (const a of j.arms) { const nx = -a.dz, nz = a.dx, d = j.r + 3.4, w = a.r.w || 7, off = w / 2 + 1.6;
      // traffic on this arm approaches the junction travelling -a; drivers keep right, so their right-hand kerb is at -n
      const x = j.x + a.dx * d - nx * off, z = j.z + a.dz * d - nz * off; if (!sideOK(x, z)) continue;
      if (!pole(x, z, 6.4, 5)) continue; W.sigPolePos.push([x, z]);
      const armL = off + w / 2 - 0.5, arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, armL, 8), poleM);
      arm.rotation.z = Math.PI / 2; arm.rotation.y = -Math.atan2(nz, nx); arm.position.set(x + nx * armL / 2, 6.1, z + nz * armL / 2); G.add(arm);
      const go = Math.abs(a.dx) > Math.abs(a.dz), nH = Math.max(2, Math.min(4, Math.round(w / 3.4)));
      for (let k = 0; k < nH; k++) { const t = (off - 0.2 + (w - 1.2) * (k + 0.5) / nH - w / 2 + 0.2) / armL; sigHead(x + nx * armL * t, 5.3, z + nz * armL * t, a.dx, a.dz, go); } // faces the oncoming drivers
      // walk signals: one aimed across this arm, one across the neighbouring street the corner also faces
      pedHead(x + nx * 0.3, z + nz * 0.3, 2.75, nx, nz, !go); pedHead(x - a.dx * 0.3, z - a.dz * 0.3, 2.75, -a.dx, -a.dz, go); } }
  // a few free-standing walk posts only where a main-road crosswalk is well away from any signal pole (mid-block crossings)
  for (const c of cross) { if (!c.main || W.sigPolePos.some(q => Math.hypot(q[0] - c.x, q[1] - c.z) < 30)) continue; const nx = -c.dz, nz = c.dx;
    for (const s of [-1, 1]) { const x = c.x + nx * s * (c.w / 2 + 1.3) + c.dx * 1.9, z = c.z + nz * s * (c.w / 2 + 1.3) + c.dz * 1.9; if (!sideOK(x, z)) continue;
      if (pole(x, z, 3.1, 3)) pedHead(x, z, 2.6, -nx * s, -nz * s, (Math.round(c.x) & 1) === 0); } }
  W.signalPoles = poles;
  try { mergeStatic(scene, [G]); } catch (e) { /* stays unmerged */ }
  return cross.length;
}
