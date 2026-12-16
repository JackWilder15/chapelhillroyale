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
  const core = new THREE.IcosahedronGeometry(0.74, 1).toNonIndexed(), cp = core.attributes.position, cu = core.attributes.uv;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), l = Math.hypot(x, y, z); P.push(x, y, z); N.push(x / l, y / l, z / l); U.push(0.5 + (cu ? cu.getX(i) : 0.5) * 0.5, cu ? cu.getY(i) : 0.5); const t = (y + 1) / 2; C.push(0.55 + 0.4 * t, 0.55 + 0.4 * t, 0.55 + 0.4 * t); }
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3();
  for (let k = 0; k < 26; k++) { v.randomDirection(); if (v.y < -0.6) v.y = -v.y * 0.5; v.normalize(); const c = v.clone().multiplyScalar(rand(0.55, 0.85)), s = rand(0.5, 0.7);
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
  const SIDE = hi ? 210 : 140, R = hi ? 32 : 24, G = (2 * R) / SIDE; // blades on a world-locked grid around the camera
  const SEG = 4, bp = [], bc = [], bi = [];
  for (let k = 0; k <= SEG; k++) { const t = k / SEG, w = 0.05 * (1 - t) + 0.004, bend = 0.16 * t * t, c = 0.42 + 0.58 * t; bp.push(-w, t, bend, w, t, bend); bc.push(c * 0.46, c * 0.72, c * 0.2, c * 0.5, c * 0.76, c * 0.22); }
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
        float hgt = (0.26 + 0.38 * h1(id + 3.1)) * lawn * fade;
        float a = h1(id + 9.7) * 6.2832, ca = cos(a), sa = sin(a);
        vec3 transformed = vec3(position.x * ca - position.z * sa, position.y * hgt, position.x * sa + position.z * ca);
        float w = sin(uWind * 1.8 + wp.x * 0.33 + wp.y * 0.21) + 0.45 * sin(uWind * 3.3 + wp.x * 0.9 - wp.y * 0.6);
        transformed.x += w * 0.08 * position.y * position.y * hgt * 2.5; transformed.z += w * 0.05 * position.y * position.y * hgt * 2.5;
        float on = step(0.02, hgt); transformed *= on; transformed.y -= (1.0 - on) * 5.0; // no lawn here: the blade vanishes entirely (not a flat sliver on the road)
        transformed.xz += wp; vShade = 0.82 + 0.3 * h1(id + 5.5);`)
      .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb *= 0.82 + 0.3 * h1(floor((floor(uCam / uG) * uG + aOff) / uG + 0.5) + 5.5);');
  };
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = -1;
  mesh.onBeforeRender = (r, s, cam) => { U.uCam.value.set(cam.position.x, cam.position.z); wind.value = performance.now() / 1000; };
  scene.add(mesh); W.bladeGrass = mesh;
  return mesh;
}
