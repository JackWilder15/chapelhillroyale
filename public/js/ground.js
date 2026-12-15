// Crisp ground: roads, sidewalks, paths and paved areas are real meshes with tiling textures,
// laid over a grass plane whose fine detail tiles every few metres (sharp at any distance)
import { THREE, rand } from './core.js';
import { W } from './world.js';
import { roadJunctions, clipLine } from './roads.js';

function tile(px, draw, repX = 1, repY = 1) {
  const c = document.createElement('canvas'); c.width = c.height = px; draw(c.getContext('2d'), px);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16; t.repeat.set(repX, repY); return t;
}
const speck = (x, n, px, cols, s = [1, 2]) => { for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(Math.random() * px, Math.random() * px, s[0] + Math.random() * s[1], s[0] + Math.random() * s[1]); } };
const TEX = {
  grass: () => tile(512, (x, p) => { // near-white luminance detail; colour comes from the map underneath
    x.fillStyle = '#e6ecdc'; x.fillRect(0, 0, p, p);
    for (let i = 0; i < 5200; i++) { const a = -Math.PI / 2 + rand(-0.6, 0.6), L = rand(5, 14), x0 = Math.random() * p, y0 = Math.random() * p;
      x.strokeStyle = ['#c9dcb4', '#f4fbe9', '#b7cfa0', '#dbe9c8', '#a9c592'][i % 5]; x.lineWidth = rand(1, 2.2); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); x.stroke(); } }),
  asphalt: () => tile(256, (x, p) => { x.fillStyle = '#5a5f66'; x.fillRect(0, 0, p, p); speck(x, 3500, p, ['#4c5157', '#676c73', '#52575d', '#72777e'], [1, 1.5]);
    x.strokeStyle = 'rgba(40,42,46,.5)'; x.lineWidth = 1; x.beginPath(); x.moveTo(30, 200); x.lineTo(70, 180); x.lineTo(90, 196); x.stroke(); }),
  concrete: () => tile(256, (x, p) => { x.fillStyle = '#d9d5cc'; x.fillRect(0, 0, p, p); speck(x, 2200, p, ['#cfcac0', '#e3dfd6', '#c8c3b8'], [1, 1]);
    x.fillStyle = '#b9b4aa'; x.fillRect(0, 0, p, 3); x.fillRect(0, 0, 3, p); }),
  brick: () => tile(256, (x, p) => { x.fillStyle = '#e4d3c0'; x.fillRect(0, 0, p, p); const bh = p / 8, bw = p / 4;
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) { const v = Math.random(); x.fillStyle = v < .3 ? '#c66a4c' : v < .6 ? '#d07858' : v < .85 ? '#ba6044' : '#d98763'; x.fillRect(k * bw + (r % 2) * bw / 2 + 2, r * bh + 2, bw - 4, bh - 4); } }),
  gravel: () => tile(256, (x, p) => { x.fillStyle = '#d9c28c'; x.fillRect(0, 0, p, p); speck(x, 4000, p, ['#c8ad74', '#e6d3a4', '#b99f68', '#efe0bb'], [1, 2.5]); }),
  pavers: () => tile(256, (x, p) => { x.fillStyle = '#cdb8a2'; x.fillRect(0, 0, p, p); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { x.fillStyle = ['#c98163', '#d18d6f', '#be7659', '#d69a7c'][(r + k * 3) % 4]; x.fillRect(k * 64 + 3, r * 64 + 3, 58, 58); } }),
  parking: () => tile(256, (x, p) => { x.fillStyle = '#5f646b'; x.fillRect(0, 0, p, p); speck(x, 3000, p, ['#53585e', '#6b7077', '#585d63'], [1, 1.5]); /* no painted stripes in the texture: the stall lines are real geometry, so they can't double up */ }),
  pitch: () => tile(256, (x, p) => { for (let i = 0; i < 2; i++) { x.fillStyle = i ? '#5fae3e' : '#52a034'; x.fillRect(i * p / 2, 0, p / 2, p); } speck(x, 2000, p, ['rgba(255,255,255,.08)', 'rgba(0,40,0,.1)'], [1, 2]); }),
  asphalt2: () => tile(256, (x, p) => { x.fillStyle = '#7a7e83'; x.fillRect(0, 0, p, p); speck(x, 2200, p, ['#6f7378', '#868a8f', '#75797e'], [1, 1.5]); }),
  wdash: () => tile(64, (x, p) => { x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, p, p * 0.4); x.clearRect(0, p * 0.4, p, p * 0.6); }),
  dashes: () => tile(64, (x, p) => { x.fillStyle = '#f2c94c'; x.fillRect(0, 0, p, p / 2); x.clearRect(0, p / 2, p, p / 2); }),
};

// polyline shifted sideways by d metres (left of travel direction = positive)
function offsetLine(p, d) {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    return [q[0] - dz * d, q[1] + dx * d];
  });
}
// ribbon along a polyline: width w, height y, u along the length every `tl` metres
function ribbon(pos, uv, idx, pts, w, y, tl, closed = false) {
  const n = pts.length; if (n < 2) return;
  const base = pos.length / 3; let acc = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[i - 1] || (closed ? pts[n - 1] : null), b = pts[i + 1] || (closed ? pts[0] : null);
    let nx = 0, nz = 0;
    for (const [q0, q1] of [[a, p], [p, b]]) if (q0 && q1) { const dx = q1[0] - q0[0], dz = q1[1] - q0[1], L = Math.hypot(dx, dz) || 1; nx += -dz / L; nz += dx / L; }
    const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
    let m = 1; if (a && b) { const d1x = p[0] - a[0], d1z = p[1] - a[1], l1 = Math.hypot(d1x, d1z) || 1; const c = Math.abs((-d1z / l1) * nx + (d1x / l1) * nz); m = Math.min(2.2, 1 / Math.max(c, 0.3)); }
    if (i > 0) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    const hw = w / 2 * m;
    pos.push(p[0] + nx * hw, y, p[1] + nz * hw, p[0] - nx * hw, y, p[1] - nz * hw); uv.push(acc / tl, 0, acc / tl, 1);
    if (i > 0) { const k = base + i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
}
// flat polygon at height y with UVs in metres, optionally rotated to the polygon's long axis
function area(pos, uv, idx, poly, y, tl, ang = 0) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ShapeGeometry(shape), p = g.attributes.position, base = pos.length / 3, c = Math.cos(-ang), s = Math.sin(-ang);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i); pos.push(x, y, z); uv.push((x * c - z * s) / tl, (x * s + z * c) / tl); }
  const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) idx.push(base + ix[i], base + ix[i + 1], base + ix[i + 2]);
  g.dispose();
}
function longAxis(p) { let L = 0, a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length], l = Math.hypot(r[0] - q[0], r[1] - q[1]); if (l > L) { L = l; a = Math.atan2(r[1] - q[1], r[0] - q[0]); } } return a; }

export function buildCrispGround(map, scene, groundMat) {
  // 1) grass detail on the base ground (macro colour stays in the map texture)
  const grass = TEX.grass();
  const prev = groundMat.onBeforeCompile;
  groundMat.onBeforeCompile = sh => {
    sh.uniforms.uGrass = { value: grass };
    sh.fragmentShader = 'uniform sampler2D uGrass;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 gA = texture2D(uGrass, vMapUv * ${(W.size / 3.2).toFixed(1)}).rgb, gB = texture2D(uGrass, vMapUv * ${(W.size / 17).toFixed(1)} + 0.31).rgb;
      diffuseColor.rgb *= gA * (0.84 + 0.26 * gB) * 1.03;`);
  };
  // 2) meshes, one per surface type
  const buckets = {};
  const B = k => buckets[k] ||= { pos: [], uv: [], idx: [] };
  for (const a of map.areas) {
    if (a.k === 'parking') area(B('parking').pos, B('parking').uv, B('parking').idx, a.p, 0.02, 2.7 * 3, longAxis(a.p) + Math.PI / 2);
    else if (a.k === 'plaza') area(B('pavers').pos, B('pavers').uv, B('pavers').idx, a.p, 0.022, 2.4);
    else if (a.k === 'pitch') { area(B('pitch').pos, B('pitch').uv, B('pitch').idx, a.p, 0.018, 10, longAxis(a.p) + Math.PI / 2); ribbon(B('line').pos, B('line').uv, B('line').idx, a.p.map(q => q), 0.3, 0.026, 4, true); }
    else if (a.k === 'water') area(B('water').pos, B('water').uv, B('water').idx, a.p, 0.03, 4);
    else if (a.k === 'dirt') area(B('gravel').pos, B('gravel').uv, B('gravel').idx, a.p, 0.017, 3);
  }
  const J = roadJunctions(map);
  for (const r of map.roads) {
    if (r.t === 'gravel') { ribbon(B('brick').pos, B('brick').uv, B('brick').idx, r.p, r.w + 0.9, 0.055, 2); ribbon(B('gravel').pos, B('gravel').uv, B('gravel').idx, r.p, r.w, 0.06, 3); continue; }
    if (r.w < 4) { const k = r.t === 'steps' ? 'concrete' : 'brick'; ribbon(B(k).pos, B(k).uv, B(k).idx, r.p, r.w, 0.035, r.t === 'steps' ? 3 : 2); continue; }
    const main = r.t === 'primary' || r.t === 'secondary' || r.t === 'tertiary';
    if (r.w > 6) ribbon(B('concrete').pos, B('concrete').uv, B('concrete').idx, r.p, r.w + 4, 0.04, 3);
    const k = r.t === 'pedestrian' ? 'pavers' : main ? 'asphalt' : 'asphalt2';
    ribbon(B(k).pos, B(k).uv, B(k).idx, r.p, r.w, 0.05, 4);
    const two = main || (r.t === 'residential' || r.t === 'unclassified' || r.t === 'living_street') && r.w >= 6; // two-way streets get a double yellow too
    if (two) { // markings stop short of every junction, so crossings stay clean
      for (const piece of clipLine(r.p, J)) {
        for (const o of [-0.17, 0.17]) ribbon(B('yellow').pos, B('yellow').uv, B('yellow').idx, offsetLine(piece, o), 0.12, 0.058, 4);
        if (main) for (const o of [-(r.w / 2 - 0.4), r.w / 2 - 0.4]) ribbon(B('line').pos, B('line').uv, B('line').idx, offsetLine(piece, o), 0.15, 0.057, 4);
        if (main && r.w >= 11) for (const o of [-r.w / 4, r.w / 4]) ribbon(B('wdash').pos, B('wdash').uv, B('wdash').idx, offsetLine(piece, o), 0.14, 0.057, 7);
      }
    }
  }
  // landmark paving: The Pit, Old Well, Bell Tower, Study Center front
  for (const p of map.pois) {
    const circ = (rx, rz, n = 40) => Array.from({ length: n }, (_, i) => [p.x + Math.cos(i / n * 6.283) * rx, p.z + Math.sin(i / n * 6.283) * rz]);
    if (p.k === 'pit') area(B('brick').pos, B('brick').uv, B('brick').idx, circ(30, 24), 0.045, 2); // the whole Pit plaza in brick (1 cm over the brick paths, 5 mm under roads: no z-fighting)
    if (p.k === 'well') area(B('brick').pos, B('brick').uv, B('brick').idx, circ(10, 10), 0.045, 2);
    if (p.k === 'bell') area(B('brick').pos, B('brick').uv, B('brick').idx, [[p.x - 8, p.z - 8], [p.x + 8, p.z - 8], [p.x + 8, p.z + 8], [p.x - 8, p.z + 8]], 0.045, 2);
  }
  const mats = {
    asphalt: TEX.asphalt(), concrete: TEX.concrete(), brick: TEX.brick(), gravel: TEX.gravel(), pavers: TEX.pavers(), parking: TEX.parking(), pitch: TEX.pitch(), dash: TEX.dashes(), asphalt2: TEX.asphalt2(), wdash: TEX.wdash(),
  };
  for (const [k, d] of Object.entries(buckets)) {
    if (!d.idx.length) continue;
    // make every triangle face up (consistent winding), so lighting is right from above
    for (let i = 0; i < d.idx.length; i += 3) {
      const A = d.idx[i] * 3, B_ = d.idx[i + 1] * 3, C = d.idx[i + 2] * 3;
      const ux = d.pos[B_] - d.pos[A], uz = d.pos[B_ + 2] - d.pos[A + 2], vx = d.pos[C] - d.pos[A], vz = d.pos[C + 2] - d.pos[A + 2];
      if (uz * vx - ux * vz < 0) { const t = d.idx[i + 1]; d.idx[i + 1] = d.idx[i + 2]; d.idx[i + 2] = t; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); g.setIndex(d.idx);
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(d.pos.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    let m;
    if (k === 'water') m = new THREE.MeshStandardMaterial({ color: 0x4fa9e0, roughness: 0.15, metalness: 0.1 });
    else if (k === 'line') m = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.8 });
    else if (k === 'yellow') m = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.8 });
    else if (k === 'wdash') m = new THREE.MeshStandardMaterial({ map: mats.wdash, transparent: true, alphaTest: 0.5, roughness: 0.8 });
    else if (k === 'dash') m = new THREE.MeshStandardMaterial({ map: mats.dash, transparent: true, alphaTest: 0.5, roughness: 0.8 });
    else m = new THREE.MeshStandardMaterial({ map: mats[k], roughness: k === 'asphalt' || k === 'asphalt2' || k === 'parking' ? 0.92 : 0.85 });
    // ground layers don't write depth: overlapping paths simply paint over each other in a fixed order (no flicker)
    m.depthWrite = false;
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true;
    mesh.renderOrder = { pitch: -9, parking: -9, gravel: -5, pavers: -8, water: -8, line: -3, concrete: -7, brick: -6, asphalt: -4, asphalt2: -4, dash: -3, yellow: -3, wdash: -3 }[k] ?? -6;
    if (k === 'gravel') mesh.renderOrder = -2;
    scene.add(mesh);
  }
}

// low-res colour map for the grass plane: lawn mottling and darker turf under woods, no roads (they're meshes now)
export function macroCanvas(map, px, PAL, drawPoly) {
  const S = W.size, c = document.createElement('canvas'); c.width = c.height = px;
  const x = c.getContext('2d'), k = px / S, tf = q => [(q[0] + S / 2) * k, (q[1] + S / 2) * k];
  x.fillStyle = PAL.grass; x.fillRect(0, 0, px, px);
  for (let i = 0; i < 1800; i++) { const cx = Math.random() * px, cy = Math.random() * px, r = rand(4, 26) * k, g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    const light = Math.random() < .5; g.addColorStop(0, light ? 'rgba(160,220,90,.2)' : 'rgba(30,90,20,.15)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
  for (const kind of ['grass', 'wood', 'garden', 'flower']) for (const a of map.areas) if (a.k === kind) { x.fillStyle = kind === 'grass' ? PAL.grass2 : PAL[kind]; drawPoly(x, a.p, tf); x.fill(); }
  return c;
}
