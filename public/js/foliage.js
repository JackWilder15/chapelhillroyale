// painterly broadleaf trees and real grass blades (from the user's reference photo)
// - leaf clumps: a cluster of crossed leaf cards around a soft leafy core, one draw call for every canopy on the map,
//   tinted per clump (summer greens or autumn gold/orange/red), swaying a little in the wind
// - bark: gnarled, mossy, with a flared root base
// - grass: individual curved blades placed entirely on the GPU around the camera: no per-frame CPU work, one draw call;
//   the ground map decides where lawn is, blades fade out with distance and bend in a soft wind
import { THREE, rand } from './core.js';
import { W } from './world.js';

const wind = { value: 0 };
export const foliageWind = wind;
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

let _leafTex = null;
function leafTex() { // left half: a clump of leaves with alpha; right half: an opaque leafy fill for the core
  return _leafTex ||= cv(512, 256, (x) => {
    for (const [ox, alpha] of [[0, true], [256, false]]) {
      if (!alpha) { x.fillStyle = 'rgb(120,132,96)'; x.fillRect(ox, 0, 256, 256); }
      for (let i = 0; i < (alpha ? 170 : 420); i++) { const a = rand(0, 6.28), r = alpha ? Math.sqrt(Math.random()) * 108 : rand(0, 180), px = ox + 128 + Math.cos(a) * r, py = 128 + Math.sin(a) * r * (alpha ? 0.9 : 1);
        const l = rand(62, 100); x.fillStyle = `hsla(${rand(55, 75)},${rand(8, 22)}%,${l}%,1)`;
        x.save(); x.beginPath(); x.rect(ox, 0, 256, 256); x.clip(); x.translate(px, py); x.rotate(rand(0, 6.28)); x.beginPath(); x.ellipse(0, 0, rand(8, 15), rand(4, 7), 0, 0, 6.28); x.fill();
        if (Math.random() < 0.35) { x.fillStyle = `hsla(60,30%,98%,.7)`; x.beginPath(); x.ellipse(-2, -1, rand(3, 6), rand(1.5, 3), 0, 0, 6.28); x.fill(); } x.restore(); } }
  });
}
export function barkMaterial() {
  const t = cv(128, 512, (x, w, h) => { x.fillStyle = '#4a4434'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 280; i++) { const px = rand(0, w); x.strokeStyle = `hsla(${rand(35, 70)},${rand(12, 30)}%,${rand(14, 36)}%,.85)`; x.lineWidth = rand(1, 4); x.beginPath(); x.moveTo(px, rand(0, h)); x.lineTo(px + rand(-6, 6), rand(0, h)); x.stroke(); }
    for (let i = 0; i < 80; i++) { x.fillStyle = `hsla(${rand(70, 95)},40%,${rand(26, 38)}%,.5)`; x.fillRect(rand(0, w), rand(h * 0.45, h), rand(4, 14), rand(10, 60)); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1);
  return new THREE.MeshStandardMaterial({ map: t, color: 0xc4b8a0, roughness: 0.95 });
}
// a gnarled, slightly lumpy tapering cylinder (unit height, centred), with an optional flared foot
export function barkGeometry(r0, r1, seg, flare = 0) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, seg, 6, true), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); let n = 1 + 0.1 * Math.sin(a * 5 + y * 4) + 0.06 * Math.sin(a * 9 - y * 7);
    if (flare && y < -0.3) n *= 1 + flare * Math.pow((-0.3 - y) / 0.2, 2) * (0.75 + 0.25 * Math.sin(a * 4)); // root buttresses
    p.setX(i, p.getX(i) * n); p.setZ(i, p.getZ(i) * n); }
  g.computeVertexNormals(); return g;
}
// one canopy clump (unit radius): crossed leaf cards around a low-poly core; normals point outward so it lights like a soft ball
export function leafClumpGeometry() {
  const P = [], N = [], U = [], C = [];
  const core = new THREE.IcosahedronGeometry(0.78, 0).toNonIndexed(), cp = core.attributes.position, cu = core.attributes.uv;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), l = Math.hypot(x, y, z); P.push(x, y, z); N.push(x / l, y / l, z / l); U.push(0.5 + (cu ? cu.getX(i) : 0.5) * 0.5, cu ? cu.getY(i) : 0.5); const t = (y + 1) / 2; C.push(0.55 + 0.4 * t, 0.55 + 0.4 * t, 0.55 + 0.4 * t); }
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3();
  for (let k = 0; k < 18; k++) { v.randomDirection(); if (v.y < -0.6) v.y = -v.y * 0.5; v.normalize(); const c = v.clone().multiplyScalar(rand(0.55, 0.85)), s = rand(0.58, 0.8);
    up.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); a.crossVectors(v, up).normalize(); b.crossVectors(v, a).normalize();
    const q = [[-1, -1, 0, 0], [1, -1, 0.5, 0], [1, 1, 0.5, 1], [-1, -1, 0, 0], [1, 1, 0.5, 1], [-1, 1, 0, 1]];
    for (const [sa, sb, uu, vv] of q) { const px = c.x + (a.x * sa + b.x * sb) * s, py = c.y + (a.y * sa + b.y * sb) * s, pz = c.z + (a.z * sa + b.z * sb) * s; P.push(px, py, pz);
      const l = Math.hypot(px, py, pz) || 1; N.push(px / l, py / l, pz / l); U.push(uu, vv); const t = (py + 1) / 2; C.push(0.6 + 0.45 * t, 0.6 + 0.45 * t, 0.6 + 0.45 * t); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const swayChunk = amt => `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float w = sin(uWind * 1.3 + ip.x * 0.21 + ip.z * 0.17) + 0.4 * sin(uWind * 2.7 + ip.x * 0.7);
    transformed.x += w * ${amt} * (position.y + 1.0); transformed.z += w * ${amt} * 0.6 * (position.y + 1.0); }
  #endif`;
export function leafMaterials() {
  const map = leafTex();
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  mat.onBeforeCompile = sh => { sh.uniforms.uWind = wind; sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', swayChunk('0.035')); };
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  return { mat, depth };
}

// ---------------- GPU grass ----------------
export function buildBladeGrass(scene, hi = true, map = null) {
  const SIDE = hi ? 240 : 160, R = hi ? 30 : 22, G = (2 * R) / SIDE; // blades on a world-locked grid around the camera
  const SEG = 4, bp = [], bc = [], bi = [];
  for (let k = 0; k <= SEG; k++) { const t = k / SEG, w = 0.022 * (1 - t) + 0.002, bend = 0.1 * t * t, c = 0.42 + 0.58 * t; bp.push(-w, t, bend, w, t, bend); bc.push(c * 0.46, c * 0.72, c * 0.2, c * 0.5, c * 0.76, c * 0.22); }
  for (let k = 0; k < SEG; k++) { const a = k * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); g.setIndex(bi);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(bp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const off = new Float32Array(SIDE * SIDE * 2); let n = 0; for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { off[n++] = (i - SIDE / 2) * G; off[n++] = (j - SIDE / 2) * G; }
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2)); g.instanceCount = SIDE * SIDE;
  // where grass may grow: the ground map, with every road, path and paved area burnt out (plus a margin) so blades never poke onto them
  const MC = document.createElement('canvas'); MC.width = MC.height = W.mapCanvas.width; const mx = MC.getContext('2d'), sc = MC.width / W.size, P = (x, z) => [(x + W.size / 2) * sc, (z + W.size / 2) * sc];
  mx.drawImage(W.mapCanvas, 0, 0); mx.strokeStyle = mx.fillStyle = '#000'; mx.lineCap = mx.lineJoin = 'round';
  if (map) { for (const r of map.roads) { if (!r.p || r.p.length < 2) continue; mx.lineWidth = ((r.w || 2) + 1.6) * sc; mx.beginPath(); r.p.forEach((q, i) => { const [u, v] = P(q[0], q[1]); i ? mx.lineTo(u, v) : mx.moveTo(u, v); }); mx.stroke(); }
    for (const a of map.areas || []) if (a.k !== 'grass' && a.k !== 'pitch' && a.k !== 'garden' && a.k !== 'park' && a.p) { mx.beginPath(); a.p.forEach((q, i) => { const [u, v] = P(q[0], q[1]); i ? mx.lineTo(u, v) : mx.moveTo(u, v); }); mx.closePath(); mx.fill(); mx.lineWidth = 1.2 * sc; mx.stroke(); }
    for (const b of map.buildings) { mx.beginPath(); b.p.forEach((q, i) => { const [u, v] = P(q[0], q[1]); i ? mx.lineTo(u, v) : mx.moveTo(u, v); }); mx.closePath(); mx.fill(); mx.lineWidth = 1.5 * sc; mx.stroke(); } }
  for (const q of W.flatGround || []) { mx.beginPath(); q.forEach(([x, z], i) => { const [u, v] = P(x, z); i ? mx.lineTo(u, v) : mx.moveTo(u, v); }); mx.closePath(); mx.fill(); mx.lineWidth = 0.8 * sc; mx.stroke(); } // courts, sand, paving the landmarks laid
  if (W.kenanPave) { mx.beginPath(); W.kenanPave.forEach(([x, z], i) => { const [u, v] = P(x, z); i ? mx.lineTo(u, v) : mx.moveTo(u, v); }); mx.closePath(); mx.fill(); }
  if (W.play) { const pc = document.createElement('canvas'); pc.width = pc.height = MC.width; const px = pc.getContext('2d'); px.fillStyle = '#fff'; for (const p of W.play) { px.beginPath(); p.forEach(([x, z], i) => { const [u, v] = P(x, z); i ? px.lineTo(u, v) : px.moveTo(u, v); }); px.closePath(); px.fill(); } mx.globalCompositeOperation = 'destination-in'; mx.drawImage(pc, 0, 0); mx.globalCompositeOperation = 'source-over'; } // nothing grows past the cliff edge
  W.grassMask = MC;
  const mask = new THREE.CanvasTexture(MC); mask.flipY = false; mask.colorSpace = THREE.NoColorSpace; mask.minFilter = mask.magFilter = THREE.NearestFilter; mask.generateMipmaps = false;
  const U = { uCam: { value: new THREE.Vector2() }, uG: { value: G }, uR: { value: R }, uMask: { value: mask }, uSize: { value: W.size }, uWind: wind };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 });
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = `uniform vec2 uCam; uniform float uG, uR, uSize, uWind; uniform sampler2D uMask; attribute vec2 aOff; varying float vShade;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
        vec2 cell = floor(uCam / uG) * uG + aOff; vec2 id = floor(cell / uG + 0.5);
        vec2 wp = cell + (vec2(h1(id), h1(id + 17.3)) - 0.5) * uG * 1.6;
        float lawn = 1.0; // every corner of the blade's footprint must be lawn
        for (int k = 0; k < 4; k++) { vec2 o = vec2(k == 0 ? 0.45 : k == 1 ? -0.45 : 0.0, k == 2 ? 0.45 : k == 3 ? -0.45 : 0.0);
          vec3 mc = texture2D(uMask, (wp + o + uSize * 0.5) / uSize).rgb; lawn *= step(0.09, mc.g - mc.r) * step(0.09, mc.g - mc.b); }
        float d = length(wp - uCam), fade = 1.0 - smoothstep(uR * 0.55, uR * 0.98, d);
        float hgt = (0.11 + 0.15 * h1(id + 3.1)) * lawn * fade; // short, fine lawn grass
        float a = h1(id + 9.7) * 6.2832, ca = cos(a), sa = sin(a);
        vec3 transformed = vec3(position.x * ca - position.z * sa, position.y * hgt, position.x * sa + position.z * ca);
        float w = sin(uWind * 1.8 + wp.x * 0.33 + wp.y * 0.21) + 0.45 * sin(uWind * 3.3 + wp.x * 0.9 - wp.y * 0.6);
        transformed.x += w * 0.08 * position.y * position.y * hgt * 2.5; transformed.z += w * 0.05 * position.y * position.y * hgt * 2.5;
        float on = step(0.02, hgt); transformed *= on; transformed.y -= (1.0 - on) * 5.0; // no lawn here: the blade vanishes entirely (not a flat sliver on the road)
        transformed.xz += wp; vShade = 0.82 + 0.3 * h1(id + 5.5);`)
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= 0.82 + 0.3 * h1(floor((floor(uCam / uG) * uG + aOff) / uG + 0.5) + 5.5);');
  };
  mat.userData.U = U;
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = -1;
  mesh.onBeforeRender = (r, s, cam) => { U.uCam.value.set(cam.position.x, cam.position.z); wind.value = performance.now() / 1000; };
  scene.add(mesh); W.bladeGrass = mesh;
  return mesh;
}

// ---------------- bushes ----------------
// low leafy shrubs in the same painterly leaf style: planted along building foundations (not in front of doors), in
// small clusters on lawns beside paths; walk-through (no collision), one instanced draw for all of them
export function buildBushes(scene, map) {
  const MC = W.grassMask; if (!MC) return 0;
  const img = MC.getContext('2d').getImageData(0, 0, MC.width, MC.height).data, px = MC.width, sc = px / W.size;
  const lawn = (x, z) => { const u = ((x + W.size / 2) * sc) | 0, v = ((z + W.size / 2) * sc) | 0; if (u < 0 || v < 0 || u >= px || v >= px) return false; const i = (v * px + u) * 4; return img[i + 1] > img[i] + 23 && img[i + 1] > img[i + 2] + 23; };
  const out = [], P = (x, z, r) => out.push([x, z, r]);
  for (const b of map.buildings) { if (!b.p || b.p.length < 3 || b.h < 3) continue;
    const doors = [...(b.e || []), ...(b._gaps || []).map(g => [g[0], g[1]])];
    let cx = 0, cz = 0; b.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.p.length; cz /= b.p.length;
    for (let i = 0; i < b.p.length; i++) { const a = b.p[i], c = b.p[(i + 1) % b.p.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 6) continue;
      const dx = (c[0] - a[0]) / L, dz = (c[1] - a[1]) / L; let nx = -dz, nz = dx; const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2; if ((mx + nx - cx) * nx + (mz + nz - cz) * nz < (mx - cx) * nx + (mz - cz) * nz) { nx = -nx; nz = -nz; }
      if ((nx * (mx - cx) + nz * (mz - cz)) < 0) { nx = -nx; nz = -nz; } // point out of the building
      if (Math.random() < 0.35) continue; // not every wall gets a hedge
      for (let s = 2.2; s < L - 2.2; s += rand(2.6, 4.2)) { const x = a[0] + dx * s + nx * 1.4, z = a[1] + dz * s + nz * 1.4;
        if (doors.some(([ex, ez]) => Math.hypot(ex - x, ez - z) < 3.6)) continue;
        if (!lawn(x, z) || !lawn(x + nx * 1.2, z + nz * 1.2) || insideAny(map, x, z)) continue;
        P(x, z, rand(0.9, 1.35)); if (Math.random() < 0.4) P(x + dx * 1.1 + nx * 0.3, z + dz * 1.1 + nz * 0.3, rand(0.7, 1.0)); } } }
  // small clusters out on the lawns, beside paths
  for (const r of map.roads) { if (!(r.t === 'footway' || r.t === 'path') || !r.p) continue;
    for (let i = 0; i + 1 < r.p.length; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 8 || Math.random() < 0.7) continue;
      const t = rand(0.2, 0.8), sd = Math.random() < 0.5 ? 1 : -1, nx = -(bz - az) / L * sd, nz = (bx - ax) / L * sd, x = ax + (bx - ax) * t + nx * ((r.w || 2) / 2 + 1.8), z = az + (bz - az) * t + nz * ((r.w || 2) / 2 + 1.8);
      if (!lawn(x, z) || insideAny(map, x, z)) continue; const n = 1 + (Math.random() * 3 | 0); for (let k = 0; k < n; k++) P(x + rand(-1.2, 1.2), z + rand(-1.2, 1.2), rand(0.8, 1.3)); } }
  const N = Math.min(out.length, 2600); if (!N) return 0;
  const LM = leafMaterials(), im = new THREE.InstancedMesh(leafClumpGeometry(), LM.mat, N); im.customDepthMaterial = LM.depth;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color(), G = ['#3f7f2a', '#4a8f30', '#36702a', '#557f2c', '#2f6a2a', '#5c8f36'];
  for (let i = 0; i < N; i++) { const [x, z, r] = out[i]; Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 6.28)); M.compose(V.set(x, r * 0.55, z), Q, S.set(r * 1.15, r * 0.75, r * 1.15)); im.setMatrixAt(i, M); im.setColorAt(i, c.set(G[(Math.random() * G.length) | 0]).offsetHSL(0, 0, rand(-0.04, 0.03))); }
  im.castShadow = true; im.receiveShadow = true; scene.add(im); W.bushCount = N; return N;
}
let _fb = null;
function insideAny(map, x, z) {
  _fb ||= map.buildings.map(b => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [a, c] of b.p) { x0 = Math.min(x0, a); x1 = Math.max(x1, a); z0 = Math.min(z0, c); z1 = Math.max(z1, c); } return { p: b.p, x0: x0 - 1, z0: z0 - 1, x1: x1 + 1, z1: z1 + 1 }; });
  for (const f of _fb) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; let ins = false; for (let i = 0, j = f.p.length - 1; i < f.p.length; j = i++) { const [a, b] = f.p[i], [c, d] = f.p[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) ins = !ins; } if (ins) return true; }
  return false;
}

// ---------------- far-away trees: tiles with a near and a far version ----------------
// Every tree part (trunk, limbs, leaf clumps) is split into 90 m tiles. Each tile has two instanced meshes over the
// same instances: the full-detail one, drawn when the camera is near the tile, and a light one (a few triangles per
// part, no shadows) drawn when it is far. Returns a stand-in with the InstancedMesh calls the game uses (set/get matrix
// and colour, needsUpdate flags) so chopping trees works exactly as before.
const TILE = 90;
export const LOD = { k: 1 }; // graphics setting: how far out full-detail trees reach (1 = High)
export function tileInstances(scene, src, farGeo, { near = 150, shadow = true } = {}) {
  const n = src.count, M = new THREE.Matrix4(), C = new THREE.Color(), tiles = new Map(), where = new Int32Array(n * 2);
  for (let i = 0; i < n; i++) { src.getMatrixAt(i, M); const x = M.elements[12], z = M.elements[14], key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    let t = tiles.get(key); if (!t) tiles.set(key, t = { ids: [], cx: (Math.floor(x / TILE) + 0.5) * TILE, cz: (Math.floor(z / TILE) + 0.5) * TILE }); where[i * 2] = tiles.size - 1; t.ids.push(i); }
  const list = [...tiles.values()];
  list.forEach((t, ti) => { const k = t.ids.length;
    t.nearM = new THREE.InstancedMesh(src.geometry, src.material, k); t.farM = new THREE.InstancedMesh(farGeo, src.material, k);
    if (src.customDepthMaterial) t.nearM.customDepthMaterial = src.customDepthMaterial;
    t.farM.instanceMatrix = t.nearM.instanceMatrix; // one shared buffer: a chopped tree disappears from both
    t.ids.forEach((i, j) => { where[i * 2] = ti; where[i * 2 + 1] = j; src.getMatrixAt(i, M); t.nearM.setMatrixAt(j, M); if (src.instanceColor) { src.getColorAt(i, C); t.nearM.setColorAt(j, C); } });
    if (t.nearM.instanceColor) t.farM.instanceColor = t.nearM.instanceColor;
    t.nearM.castShadow = shadow && src.castShadow; t.nearM.receiveShadow = src.receiveShadow; t.farM.receiveShadow = src.receiveShadow; t.farM.castShadow = false;
    t.nearM.computeBoundingSphere(); t.farM.boundingSphere = t.nearM.boundingSphere; t.farM.visible = false; scene.add(t.nearM, t.farM); });
  scene.remove(src);
  const dirty = { m: false, c: false };
  const proxy = {
    count: n, isTiled: true,
    setMatrixAt(i, m) { const t = list[where[i * 2]]; t.nearM.setMatrixAt(where[i * 2 + 1], m); t.dirtyM = true; },
    getMatrixAt(i, m) { const t = list[where[i * 2]]; return t.nearM.getMatrixAt(where[i * 2 + 1], m); },
    setColorAt(i, c) { const t = list[where[i * 2]]; const had = !!t.nearM.instanceColor; t.nearM.setColorAt(where[i * 2 + 1], c); if (!had) { t.farM.instanceColor = t.nearM.instanceColor; } t.dirtyC = true; },
    getColorAt(i, c) { const t = list[where[i * 2]]; if (!t.nearM.instanceColor) return c.set(1, 1, 1); return t.nearM.getColorAt(where[i * 2 + 1], c); },
    instanceMatrix: { set needsUpdate(v) { for (const t of list) if (t.dirtyM) { t.nearM.instanceMatrix.needsUpdate = true; t.dirtyM = false; } } },
    get instanceColor() { return { set needsUpdate(v) { for (const t of list) if (t.dirtyC && t.nearM.instanceColor) { t.nearM.instanceColor.needsUpdate = true; t.dirtyC = false; } } }; },
    update(cx, cz) { for (const t of list) { const d = Math.hypot(t.cx - cx, t.cz - cz), isNear = d < near * LOD.k + TILE * 0.7; t.nearM.visible = isNear; t.farM.visible = !isNear; } },
  };
  void dirty; return proxy;
}
// the light versions
export function farLeafGeometry() { const g = new THREE.IcosahedronGeometry(0.95, 0).toNonIndexed(), uv = g.attributes.uv, n = g.attributes.position.count, col = [];
  for (let i = 0; i < n; i++) { uv.setXY(i, 0.5 + uv.getX(i) * 0.5, uv.getY(i)); const y = g.attributes.position.getY(i); const t = (y + 1) / 2; col.push(0.6 + 0.42 * t, 0.6 + 0.42 * t, 0.6 + 0.42 * t); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }
export function farBarkGeometry(r0, r1) { return new THREE.CylinderGeometry(r1, r0, 1, 6, 1, true); }

// ---------------- flowers mixed into the grass ----------------
// sparse wildflowers placed on the GPU exactly like the blades (same lawn mask, same wind, same fade): a curved stem,
// two leaves, and a soft cup of rounded petals round a yellow eye. Colour comes from a small palette per flower.
export function buildGrassFlowers(scene, hi = true) {
  if (!W.bladeGrass) return null;
  const SIDE = hi ? 64 : 44, R = hi ? 30 : 22, G = (2 * R) / SIDE;
  const P = [], N = [], Cc = [], I = []; let v = 0;
  const quad = (a, b, c, d, col, nrm) => { for (const p of [a, b, c, d]) { P.push(...p); N.push(...nrm); Cc.push(...col); } I.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  // stem (tag colour 0 = green)
  for (let k = 0; k < 4; k++) { const y0 = k / 4 * 0.3, y1 = (k + 1) / 4 * 0.3, b0 = 0.03 * (k / 4) ** 2, b1 = 0.03 * ((k + 1) / 4) ** 2; quad([-0.006, y0, b0], [0.006, y0, b0], [0.006, y1, b1], [-0.006, y1, b1], [0.25, 0.55, 0.18], [0, 0, 1]); }
  for (const s of [-1, 1]) quad([0, 0.06, 0], [s * 0.05, 0.1, 0.01], [s * 0.07, 0.14, 0.02], [0, 0.1, 0.005], [0.3, 0.62, 0.2], [0, 1, 0]); // two leaves
  // petals: 6 rounded petals as small fans (tag colour 1 = petal, tinted per flower in the shader)
  const cy = 0.3, cz = 0.03, PET = 6;
  for (let p = 0; p < PET; p++) { const a0 = p / PET * Math.PI * 2, a1 = a0 + Math.PI * 2 / PET * 0.8, r = 0.055, up = 0.012;
    const A = [0, cy, cz], B = [Math.cos(a0) * r, cy + up, cz + Math.sin(a0) * r], Cq = [Math.cos((a0 + a1) / 2) * r * 1.15, cy + up * 1.6, cz + Math.sin((a0 + a1) / 2) * r * 1.15], D = [Math.cos(a1) * r, cy + up, cz + Math.sin(a1) * r];
    quad(A, B, Cq, D, [1, 1, 1], [0, 1, 0]); }
  quad([-0.014, cy + 0.016, cz - 0.014], [0.014, cy + 0.016, cz - 0.014], [0.014, cy + 0.016, cz + 0.014], [-0.014, cy + 0.016, cz + 0.014], [0.97, 0.78, 0.2], [0, 1, 0]); // eye (yellow, untinted)
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
  const off = new Float32Array(SIDE * SIDE * 2); let n = 0; for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { off[n++] = (i - SIDE / 2) * G; off[n++] = (j - SIDE / 2) * G; }
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 2)); g.instanceCount = SIDE * SIDE;
  const src = W.bladeGrass.material.userData.U, mask = src.uMask.value;
  const U = { uCam: { value: new THREE.Vector2() }, uG: { value: G }, uR: { value: R }, uMask: { value: mask }, uSize: { value: W.size }, uWind: wind };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = `uniform vec2 uCam; uniform float uG, uR, uSize, uWind; uniform sampler2D uMask; attribute vec2 aOff;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n` + sh.vertexShader
      .replace('#include <begin_vertex>', `
        vec2 cell = floor(uCam / uG) * uG + aOff; vec2 id = floor(cell / uG + 0.5);
        vec2 wp = cell + (vec2(h1(id + 41.0), h1(id + 57.3)) - 0.5) * uG * 0.9;
        float lawn = 1.0; for (int k = 0; k < 4; k++) { vec2 o = vec2(k == 0 ? 0.4 : k == 1 ? -0.4 : 0.0, k == 2 ? 0.4 : k == 3 ? -0.4 : 0.0); vec3 mc = texture2D(uMask, (wp + o + uSize * 0.5) / uSize).rgb; lawn *= step(0.09, mc.g - mc.r) * step(0.09, mc.g - mc.b); }
        float d = length(wp - uCam), fade = 1.0 - smoothstep(uR * 0.5, uR * 0.95, d);
        float keep = step(h1(id + 77.7), 0.55); // about half the cells carry a flower: scattered, never in rows
        float s = (0.8 + 0.6 * h1(id + 13.1)) * lawn * fade * keep, on = step(0.02, s);
        float a = h1(id + 9.1) * 6.2832, ca = cos(a), sa = sin(a);
        vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * s;
        float w = sin(uWind * 1.8 + wp.x * 0.33 + wp.y * 0.21) + 0.45 * sin(uWind * 3.3 + wp.x * 0.9 - wp.y * 0.6);
        transformed.x += w * 0.05 * position.y * position.y * 8.0 * s; transformed.z += w * 0.03 * position.y * position.y * 8.0 * s;
        transformed *= on; transformed.y -= (1.0 - on) * 5.0; transformed.xz += wp;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        { vec2 id2 = floor((floor(uCam / uG) * uG + aOff) / uG + 0.5); float pk = h1(id2 + 23.9);
          vec3 pc = pk < 0.2 ? vec3(1.0, 0.95, 0.9) : pk < 0.38 ? vec3(0.98, 0.82, 0.25) : pk < 0.55 ? vec3(0.95, 0.45, 0.6) : pk < 0.7 ? vec3(0.62, 0.5, 0.95) : pk < 0.85 ? vec3(0.95, 0.4, 0.3) : vec3(0.45, 0.65, 1.0);
          if (color.r > 0.99 && color.g > 0.99) vColor.rgb = pc; }`);
  };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true;
  mesh.onBeforeRender = (r, s, cam) => { U.uCam.value.set(cam.position.x, cam.position.z); };
  scene.add(mesh); W.grassFlowers = mesh; return mesh;
}
