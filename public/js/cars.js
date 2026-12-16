// cartoon cars with real shape (from the user's reference): bevelled bodies with a hood and trunk, a glass cabin with
// body-coloured roof and pillars, door seams and chrome handles, black arches over chunky tyres with chrome hubs,
// grille, head and tail lights, bumpers, mirrors. Six kinds: sedan, hatchback, SUV, pickup, van, coupe.
// Each kind is merged into one geometry per material and drawn instanced (body colour per car).
import { THREE } from './core.js';

const keep = g => { const n = g.index ? g.toNonIndexed() : g; const o = new THREE.BufferGeometry(); o.setAttribute('position', n.attributes.position); if (!n.attributes.normal) n.computeVertexNormals(); o.setAttribute('normal', n.attributes.normal); return o; };
function merge(list) { const gs = list.map(keep); let N = 0; for (const g of gs) N += g.attributes.position.count; const P = new Float32Array(N * 3), Nn = new Float32Array(N * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o * 3); Nn.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); return m; }
// a side profile (z forward, y up) extruded across the car, centred, softly bevelled
function prof(pts, width, bev = 0.08) { const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, width - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -(width - 2 * bev) / 2); g.rotateY(-Math.PI / 2); return g; } // shape x -> +z (nose forward)
const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
const bar = (a, b, w, t) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), g = new THREE.BoxGeometry(w, L, t), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.applyQuaternion(q); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return g; };
const tyreG = (() => { const g = new THREE.LatheGeometry([[0.2, -0.13], [0.3, -0.13], [0.36, -0.09], [0.38, 0], [0.36, 0.09], [0.3, 0.13], [0.2, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)), 16); g.rotateZ(Math.PI / 2); return g; })();

const KINDS = {
  sedan: { L: 4.4, Wd: 1.86, belt: 0.95, low: [[-2.2, 0.3], [-2.25, 0.8], [-2.1, 0.98], [-1.3, 1.0], [1.15, 0.97], [2.1, 0.9], [2.25, 0.72], [2.2, 0.3]], cab: [[-1.35, 0.97], [-0.8, 1.52], [0.5, 1.52], [1.15, 0.96]], wz: 1.38, chromeBumper: true, antenna: true },
  hatch: { L: 3.8, Wd: 1.8, belt: 0.95, low: [[-1.9, 0.3], [-1.95, 0.95], [-1.6, 1.0], [0.95, 0.97], [1.8, 0.88], [1.95, 0.7], [1.9, 0.3]], cab: [[-1.75, 0.98], [-1.55, 1.55], [0.35, 1.55], [0.95, 0.96]], wz: 1.2 },
  suv: { L: 4.6, Wd: 1.98, belt: 1.15, low: [[-2.3, 0.38], [-2.33, 1.1], [-2.2, 1.2], [1.25, 1.2], [2.15, 1.1], [2.33, 0.9], [2.3, 0.38]], cab: [[-2.15, 1.2], [-2.0, 1.85], [0.65, 1.85], [1.25, 1.18]], wz: 1.5, rails: true, tyre: 1.15 },
  pickup: { L: 4.9, Wd: 1.95, belt: 1.1, low: [[-2.45, 0.38], [-2.47, 1.1], [-0.6, 1.1], [-0.6, 1.15], [1.15, 1.15], [2.2, 1.05], [2.47, 0.85], [2.45, 0.38]], cab: [[-0.6, 1.13], [-0.55, 1.78], [0.55, 1.78], [1.15, 1.12]], wz: 1.6, bed: true, tyre: 1.15 },
  van: { L: 4.7, Wd: 1.95, belt: 1.1, low: [[-2.35, 0.35], [-2.37, 1.1], [1.55, 1.1], [2.25, 0.98], [2.37, 0.75], [2.35, 0.35]], cab: [[-2.35, 1.08], [-2.33, 2.05], [0.95, 2.05], [1.55, 1.08]], wz: 1.55, tyre: 1.05, slider: true },
  coupe: { L: 4.2, Wd: 1.84, belt: 0.88, low: [[-2.1, 0.28], [-2.15, 0.78], [-2.0, 0.92], [-1.0, 0.93], [1.1, 0.9], [2.05, 0.8], [2.15, 0.62], [2.1, 0.28]], cab: [[-1.45, 0.9], [-0.55, 1.36], [0.35, 1.36], [1.1, 0.89]], wz: 1.3, chromeBumper: true },
};
function kindGeoms(k) {
  const K = KINDS[k], hw = K.Wd / 2, tyreS = K.tyre || 1, body = [], glass = [], trim = [], chrome = [], head = [], tail = [];
  body.push(prof(K.low, K.Wd, 0.1));
  // cabin: dark glass greenhouse, body-coloured roof and pillars on it
  const cab = K.cab, cw = K.Wd - 0.22; glass.push(prof(cab, cw, 0.05));
  const yT = cab[1][1], zr0 = cab[1][0], zr1 = cab[2][0]; body.push(box(cw + 0.06, 0.07, zr1 - zr0 + 0.08, 0, yT + 0.03, (zr0 + zr1) / 2));
  for (const s of [-1, 1]) { const x = s * (cw / 2 + 0.01);
    body.push(bar([x, cab[3][1], cab[3][0]], [x, yT, zr1], 0.07, 0.12)); body.push(bar([x, cab[0][1], cab[0][0]], [x, yT, zr0], 0.07, 0.16)); // A and C pillars
    const zb = k === 'pickup' ? null : (zr0 + zr1) / 2 - 0.1; if (zb !== null) body.push(box(0.07, yT - cab[3][1], 0.13, x, (yT + cab[3][1]) / 2, zb)); // B pillar
    // door seams and chrome handles on the flank
    const seams = k === 'pickup' ? [0.05] : k === 'van' ? [0.95] : [zb ?? 0, cab[3][0] - 0.05]; for (const z of seams) trim.push(box(0.012, K.belt - 0.45, 0.03, s * (hw + 0.005), (K.belt + 0.4) / 2 + 0.02, z));
    for (const z of (k === 'van' ? [0.55] : [cab[3][0] - 0.45, (zb ?? 0) - 0.45])) chrome.push(box(0.04, 0.05, 0.22, s * (hw + 0.02), K.belt - 0.12, z));
    // rocker strip and mirror
    trim.push(box(0.04, 0.1, K.L * 0.62, s * (hw + 0.005), 0.42, 0)); trim.push(box(0.2, 0.12, 0.16, s * (hw + 0.1), K.belt + 0.1, cab[3][0] - 0.15));
    if (K.slider) trim.push(box(0.012, 0.04, 2.2, s * (hw + 0.005), K.belt + 0.92, -0.4)); }
  // wheels in arches
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (hw - 0.12), z = sz * K.wz, y = 0.38 * tyreS;
    const t = tyreG.clone(); t.scale(1, tyreS, tyreS); t.translate(x, y, z); trim.push(t);
    const hub = new THREE.CylinderGeometry(0.2 * tyreS, 0.2 * tyreS, 0.04, 14); hub.rotateZ(Math.PI / 2); hub.translate(x + sx * 0.14, y, z); chrome.push(hub);
    const arch = new THREE.TorusGeometry(0.48 * tyreS, 0.05, 5, 14, Math.PI); arch.rotateY(Math.PI / 2); arch.translate(sx * (hw + 0.02), y, z); trim.push(arch); }
  // nose and tail
  const zf = K.low.reduce((m, p) => Math.max(m, p[0]), -9), zt = K.low.reduce((m, p) => Math.min(m, p[0]), 9), yb = K.low[0][1];
  (K.chromeBumper ? chrome : trim).push(new THREE.CapsuleGeometry(0.1, K.Wd - 0.25, 3, 8).rotateZ(Math.PI / 2).translate(0, yb + 0.12, zf + 0.06), new THREE.CapsuleGeometry(0.1, K.Wd - 0.25, 3, 8).rotateZ(Math.PI / 2).translate(0, yb + 0.12, zt - 0.06));
  trim.push(box(K.Wd * 0.42, 0.2, 0.04, 0, yb + 0.38, zf + 0.04)); chrome.push(box(K.Wd * 0.46, 0.03, 0.05, 0, yb + 0.5, zf + 0.04));
  for (const s of [-1, 1]) { head.push(box(0.36, 0.15, 0.05, s * (hw - 0.32), yb + 0.42, zf + 0.03)); tail.push(box(0.3, 0.18, 0.05, s * (hw - 0.25), (k === 'pickup' ? 1.0 : K.belt - 0.12), zt - 0.03)); }
  if (K.rails) for (const s of [-1, 1]) trim.push(box(0.05, 0.06, zr1 - zr0, s * (cw / 2 - 0.1), yT + 0.1, (zr0 + zr1) / 2));
  if (K.antenna) trim.push(new THREE.CylinderGeometry(0.008, 0.012, 0.9, 4).translate(-hw + 0.25, K.belt + 0.45, 1.6));
  if (K.bed) { const z0 = zt + 0.05, z1 = -0.62; trim.push(box(K.Wd - 0.3, 0.05, z1 - z0, 0, K.belt - 0.15, (z0 + z1) / 2)); } // dark bed floor (walls are the body)
  return { body: merge(body), glass: merge(glass), trim: merge(trim), chrome: merge(chrome), head: merge(head), tail: merge(tail), L: K.L, Wd: K.Wd, H: K.cab[1][1] + 0.1 };
}

export const CAR_KINDS = Object.keys(KINDS);
const COLORS = ['#e2683c', '#3a8fb7', '#f2c84b', '#f4f1ea', '#5aa469', '#b8402f', '#2d4f8a', '#9aa6ad', '#6d3b5e', '#eaa0a2', '#2a2d33', '#7fc8c0'];
export function buildCarMeshes(scene, spots, pickKind) {
  const byK = {}; spots.forEach((s, i) => { const k = pickKind(s, i); (byK[k] ||= []).push(s); });
  const mats = { glass: new THREE.MeshStandardMaterial({ color: 0x24394d, roughness: 0.12, metalness: 0.4 }), trim: new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.7 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.25, metalness: 0.8 }), head: new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0x6b6040, roughness: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: 0xd8342c, emissive: 0x4a0a08, roughness: 0.3 }), body: new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.15 }) };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), c = new THREE.Color(), out = [], dims = new Map();
  for (const [k, list] of Object.entries(byK)) { const G = kindGeoms(k);
    for (const part of ['body', 'glass', 'trim', 'chrome', 'head', 'tail']) { const im = new THREE.InstancedMesh(G[part], mats[part], list.length);
      list.forEach(([x, z, a, y = 0], i) => { M.compose(v.set(x, y, z), q.setFromAxisAngle(up, a), one); im.setMatrixAt(i, M); if (part === 'body') im.setColorAt(i, c.set(COLORS[(Math.abs(Math.round(x * 7 + z * 13))) % COLORS.length])); });
      im.castShadow = part !== 'head' && part !== 'tail'; im.receiveShadow = true; scene.add(im); out.push(im); }
    for (const s of list) dims.set(s, G); }
  return { meshes: out, dims };
}
