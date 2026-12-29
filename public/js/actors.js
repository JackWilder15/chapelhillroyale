// Players & bots: models, movement physics, weapons, damage, loot
import { THREE, G, toon, textTexture, CAROLINA, NAVY, GRAVITY, PLAYER_R, PLAYER_H, rand, randi, pick, clamp, sfx } from './core.js';
import { W, collide, surfaceAt, ceilingAt, rayWorld, insideBuilding, pointInPoly, breakGlass, breakGlassNear, damageWall, damageWallsNear, damageTree, inPlay } from './world.js';
import { buildSurface, collideBuilds, buildCeiling, rayBuilds, damagePiece, blastBuilds } from './builds.js';

// three rarities; damage climbs ~6-10% per step and reloads get a little faster (small edges, not one-shot upgrades)
export const RARITY = [
  { n: 'Common', c: '#62c13c', rl: 1 }, { n: 'Rare', c: '#3fa2f0', rl: 0.93 }, { n: 'Gold', c: '#f59a23', rl: 0.86 },
  { n: 'Special', c: '#e53935', rl: 1 }, // only the Athlete Scooter of Death
];
// regular guns hit about 20% softer; the Duke AR (special boss drop) is unchanged
export const WEAPONS = {
  pickaxe: { name: 'Pickaxe', dmg: 20, rate: 1.8, range: 3.4, melee: true },
  smg: { name: 'SMG', dmg: [13, 14, 15], rate: 11, mag: 30, spread: 0.032, aim: 0.014, reload: 1.9, range: 90, snd: 'smg', ammo: 60, color: 0x37474f },
  dukear: { name: 'Duke AR', dmg: [40, 40, 40, 40], rate: 6.5, mag: 35, spread: 0.024, aim: 0.005, reload: 1.8, range: 260, snd: 'shot', ammo: 150, color: 0x0b2a6f }, // boss drop: better than every AR
  ar: { name: 'Assault Rifle', dmg: [24, 25, 27], rate: 5.5, mag: 30, spread: 0.022, aim: 0.004, reload: 2.1, range: 230, snd: 'shot', ammo: 60, color: 0x2e3b44 },
  shotgun: { name: 'Pump Shotgun', dmg: [8, 8.5, 9], pellets: 9, rate: 0.95, mag: 5, spread: 0.062, aim: 0.045, reload: 3.4, range: 45, snd: 'shotgun', ammo: 10, color: 0x6d4c41 },
  sniper: { name: 'Bolt Sniper', dmg: [70, 75, 80], rate: 0.45, mag: 1, spread: 0.12, aim: 0, reload: 2.3, range: 700, snd: 'sniper', ammo: 6, color: 0x1b2631, scope: true },
};
export const USES = {
  bandage: { name: "Al's Burger", heal: 75, cap: 100, time: 2, stack: 2, pick: 1, regen: 7.5, color: 0xc8843c }, // heals 75 slowly (7.5/s) until full
  bowl: { name: 'Purple Bowl', heal: 25, cap: 100, time: 2.5, stack: 4, pick: 2, color: 0x7b3fb5 },
  tea: { name: 'Blue Cup', shield: 25, cap: 50, time: 2, stack: 6, pick: 3, color: CAROLINA },
  bigtea: { name: 'BORG', shield: 50, cap: 100, time: 5, stack: 2, pick: 1, color: 0x1f6fb2 },
};
export const THROWS = { grenade: { name: 'Grenade', dmg: 70, radius: 6, fuse: 3.2, stack: 4, pick: 3, rate: 1.1 } };
export const SPECIALS = { scooter: { name: 'Athlete Scooter of Death', speed: 35.1 }, jordans: { name: 'Air Jordans', jump: 2 } };
export const AMMO_KIND = { smg: ['Light Ammo', 0xf2d06b, 3, 36], ar: ['Medium Ammo', 0xe8b640, 2, 30], shotgun: ['Shells', 0xd6433a, 2, 10], sniper: ['Heavy Ammo', 0xcfa13a, 1, 6], dukear: ['Duke AR Ammo', 0x7fa8e8, 2, 30] }; // name, colour, bullets drawn, amount a chest gives
export const itemName = it => it.kind === 'ammo' ? `${AMMO_KIND[it.id]?.[0] || 'Ammo'} ×${it.n}` : it.kind === 'wood' ? `Wood ×${it.n}` : WEAPONS[it.id]?.name || USES[it.id]?.name || THROWS[it.id]?.name || SPECIALS[it.id]?.name || it.id;
const dmgOf = (w, r) => Array.isArray(w.dmg) ? w.dmg[Math.min(r ?? 0, w.dmg.length - 1)] : w.dmg;

// ---------------- character model ----------------
export const SKIN_TONES = { light: 0xffdbac, medium: 0xc68642, dark: 0x8d5524 }; // the only three skin tones in the game
const SKIN = Object.values(SKIN_TONES);
const HAIR = [0x2c1b10, 0x4a2f1b, 0xe0c070, 0x111111, 0x8b3a1a, 0xd9d9d9];
// ---- the "Otis" look: flat 3-step toon light, bold dark outlines, rounded-box (superellipsoid) construction,
// solid cartoon eyes, a big head on a narrow body with slim limbs and oversized hands and shoes ----
const TOON_RAMP = (() => { const d = new Uint8Array([70, 160, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toonMats = new Map();
function TM(c, extra) { const k = new THREE.Color(c).getHex() + (extra ? JSON.stringify(extra) : ''); let m = toonMats.get(k); if (!m) { m = new THREE.MeshToonMaterial({ color: c, gradientMap: TOON_RAMP, ...(extra || {}) }); toonMats.set(k, m); } return m; }
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x15171c, side: THREE.BackSide });
OUTLINE.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.018;'); };
const geoCache = new Map();
function blobGeo(rx, ry, rz, e = 0.6, seg = 18) { // a sphere pushed toward a rounded box (e < 1 = boxier)
  const k = [rx, ry, rz, e, seg].join(','); let g = geoCache.get(k); if (g) return g;
  g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75)); const p = g.attributes.position, q = 2 / e;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.pow(Math.pow(Math.abs(x), q) + Math.pow(Math.abs(y), q) + Math.pow(Math.abs(z), q), -1 / q); p.setXYZ(i, x * f * rx, y * f * ry, z * f * rz); }
  g.computeVertexNormals(); geoCache.set(k, g); return g;
}
const cgeo = (key, make) => { let g = geoCache.get(key); if (!g) { g = make(); geoCache.set(key, g); } return g; };
const cyl = (r0, r1, h, s = 16) => cgeo(`c${r0},${r1},${h},${s}`, () => new THREE.CylinderGeometry(r0, r1, h, s));
const cap = (r, l) => cgeo(`k${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 12));
function mouthGeo(kind) {
  return cgeo('mouth' + kind, () => { const s = new THREE.Shape(), w = 0.085;
    if (kind === 'grit') { s.moveTo(-w, 0); s.lineTo(w, -0.012); s.quadraticCurveTo(w * 1.05, -0.06, w * 0.7, -0.065); s.lineTo(-w * 0.7, -0.055); s.quadraticCurveTo(-w * 1.05, -0.05, -w, 0); }
    else { s.moveTo(-w, 0.012); s.quadraticCurveTo(0, -0.085, w, 0.012); s.quadraticCurveTo(0, -0.04, -w, 0.012); }
    return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 16 }); });
}
const HAIR_STYLES = ['bowl', 'buzz', 'part', 'curls'];
// game server: no visible models, just an empty group whose named parts (head, arms, lid, ...) appear on first use
function headlessModel() { const g = new THREE.Group(); g.userData = new Proxy({}, { get: (t, k) => { if (typeof k !== 'string') return undefined; if (!(k in t)) { const o = new THREE.Group(); g.add(o); t[k] = o; } return t[k]; }, set: (t, k, v) => { t[k] = v; return true; } }); return g; }
export function makeCharacter(shirt, pants = 0x2f3b52, opt = {}) {
  if (globalThis.HEADLESS) return headlessModel();
  // Crossing Guard: the crosswalk crew's uniform (dark jacket and trousers, hi-vis vest, no cap); locs on him, a ponytail on her
  if (opt.outfit === 'guard') opt = { ...opt, suit: 0x1f2125, vest: true, noCap: true, locs: !opt.female, femHair: 'pony', hair: opt.hair ?? 0x1a1410 };
  const g = new THREE.Group(), outl = [], LINE = true;
  const of = opt.outfit, devil = !!opt.devil, hoop = of === 'hoop', frat = of === 'frat', coach = of === 'coach', soro = of === 'soro', suit = !!opt.suit && !devil, vest = !!opt.vest;
  const casual = !of && !suit && !devil && !vest && (opt.noCap || opt.bald || opt.longHair);
  const grad = !devil && !suit && !vest && !hoop && !frat && !coach && !soro && !casual; // bots and the Graduate: cap and gown
  const skin = opt.skin ?? pick(SKIN), skinM = TM(skin), skinDk = TM(new THREE.Color(skin).multiplyScalar(0.82).getHex());
  const hairC = frat ? 0x9a6a3a : coach ? 0x9c9c9a : soro ? (skin === SKIN_TONES.medium || skin === SKIN_TONES.dark ? 0x17130f : 0xe8c977) /* blonde on the light tone, black on the two darker ones */ : opt.hair ?? pick(HAIR), hairM = TM(hairC);
  if (hoop) { shirt = CAROLINA; pants = CAROLINA; }
  if (frat) pants = 0xc9b48a;
  if (coach) { shirt = 0xf4f4f2; pants = 0x8ccbf0; } // white cut-sleeve hoodie, light-blue gym shorts
  if (soro) { shirt = 0xb9bcc0; pants = 0x1b2440; } // heather-grey mock-neck sweatshirt, navy leggings
  if (devil) shirt = pants = skin;
  const top = TM(devil ? skin : suit || vest ? (opt.suit ?? 0x1f2125) : shirt), bottom = TM(devil ? skin : suit || vest ? (opt.suit ?? 0x1f2125) : pants);
  const trim = TM(new THREE.Color(shirt).lerp(new THREE.Color(0xffffff), 0.4).getHex());
  // per-part helper: mesh + (optional) outline shell
  const P = (geo, mat, x = 0, y = 0, z = 0, parent = g, line = LINE) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m);
    if (line) { const o = new THREE.Mesh(geo, OUTLINE); o.castShadow = false; o.userData.isOutline = true; m.add(o); outl.push(o); } return m; };
  const blob = (rx, ry, rz, e, mat, x, y, z, parent, line) => P(blobGeo(rx, ry, rz, e), mat, x, y, z, parent, line);
  // ---------------- legs and shoes (hip pivots at y 0.6; soles at the ground) ----------------
  const legL = new THREE.Group(), legR = new THREE.Group();
  const shoeKind = devil ? 'bare' : suit ? 'dress' : frat ? 'boat' : hoop ? 'high' : vest ? 'boot' : 'sneaker';
  const accent = soro ? 0xf8f9fa : grad || casual ? pick([0x2ec4b6, 0xff7a1a, 0xe63946, 0x3a86ff, 0xffb703]) : 0x2ec4b6;
  [legL, legR].forEach((L, i) => {
    L.position.set(i ? 0.13 : -0.13, 0.6, 0); g.add(L);
    if (frat || coach) { blob(0.1, 0.1, 0.1, 0.7, bottom, 0, -0.04, 0, L); P(cyl(0.062, 0.058, 0.3), skinM, 0, -0.27, 0, L); }
    else if (hoop) { blob(0.115, 0.12, 0.115, 0.7, bottom, 0, -0.05, 0, L); P(cyl(0.06, 0.06, 0.12), skinM, 0, -0.2, 0, L); P(cyl(0.066, 0.066, 0.2), TM(0xf6f6f4), 0, -0.36, 0, L);
      for (const y of [-0.3, -0.33]) P(cyl(0.068, 0.068, 0.015), TM(0xffffff), 0, y, 0, L, false); }
    else if (soro) { P(cyl(0.068, 0.06, 0.5), bottom, 0, -0.25, 0, L); // leggings, slimmer than trousers, with a white stripe down the outside of each leg
      const st = new THREE.Mesh(cgeo('legstripe', () => new THREE.BoxGeometry(0.014, 0.5, 0.03)), TM(0xffffff)); st.position.set(i ? 0.066 : -0.066, -0.26, 0); L.add(st); }
    else P(cyl(0.072, 0.066, 0.5), bottom, 0, -0.25, 0, L);
    // shoes: big and chunky (the silhouette is read from the feet up)
    if (shoeKind === 'bare') { blob(0.1, 0.07, 0.17, 0.7, skinM, 0, -0.53, -0.05, L); }
    else if (shoeKind === 'dress') { blob(0.105, 0.06, 0.2, 0.55, TM(0x17181b), 0, -0.54, -0.06, L); blob(0.1, 0.04, 0.21, 0.5, TM(0x0d0e10), 0, -0.585, -0.06, L, false); }
    else if (shoeKind === 'boat') { blob(0.11, 0.07, 0.2, 0.6, TM(0x8a5a35), 0, -0.53, -0.06, L); blob(0.115, 0.03, 0.215, 0.5, TM(0xf1ece1), 0, -0.585, -0.06, L, false); }
    else if (shoeKind === 'boot') { blob(0.11, 0.1, 0.19, 0.6, TM(0x2a2622), 0, -0.5, -0.05, L); blob(0.118, 0.035, 0.205, 0.5, TM(0x111111), 0, -0.58, -0.05, L, false); }
    else { // sneakers / high-tops: thick white sole, coloured upper, white toe cap
      const up = hoop ? TM(0xf8f9fa) : TM(accent);
      blob(0.125, 0.045, 0.225, 0.45, TM(0xf8f9fa), 0, -0.555, -0.05, L);
      blob(0.11, hoop ? 0.13 : 0.09, 0.19, 0.55, up, 0, hoop ? -0.45 : -0.48, -0.03, L);
      blob(0.1, 0.06, 0.09, 0.6, TM(0xf8f9fa), 0, -0.5, -0.17, L, false);
      if (hoop) P(cyl(0.112, 0.112, 0.03), TM(CAROLINA), 0, -0.36, -0.02, L, false);
    }
    // a knee: everything below it (shin, sock, shoe) hangs from a joint 0.28 under the hip, so the legs can bend when walking
    const K = new THREE.Group(), KY = -0.28; K.position.y = KY; L.add(K); L.userData.knee = K;
    for (const c of [...L.children]) { if (c === K || !c.isMesh) continue;
      const pr = c.geometry.parameters, h = c.geometry.type === 'CylinderGeometry' ? pr.height : 0, y0 = c.position.y + h / 2, y1 = c.position.y - h / 2;
      if (h && y0 > KY + 0.02 && y1 < KY - 0.02) { // a cylinder across the knee: split it into thigh and shin
        const r = y => pr.radiusTop + (pr.radiusBottom - pr.radiusTop) * (y0 - y) / h, rk = r(KY), mat = c.material;
        L.remove(c); P(cyl(pr.radiusTop, rk, +(y0 - KY).toFixed(3)), mat, c.position.x, (y0 + KY) / 2, c.position.z, L);
        P(cyl(rk, pr.radiusBottom, +(KY - y1).toFixed(3)), mat, c.position.x, (y1 - KY) / 2, c.position.z, K);
        P(cgeo('kneeJ' + rk, () => new THREE.SphereGeometry(rk, 12, 8)), mat, c.position.x, 0, c.position.z, K, false);
      } else if (c.position.y < KY - 0.02) { L.remove(c); c.position.y -= KY; K.add(c); } }
  });
  // ---------------- body ----------------
  blob(0.2, 0.1, 0.14, 0.55, bottom, 0, 0.64, 0); // hips
  if (grad) { // gown: an A-line robe, lighter hem band, white V collar and stole
    P(cyl(0.25, 0.36, 0.78, 20), top, 0, 0.72, 0);
    P(cyl(0.365, 0.365, 0.05, 20), trim, 0, 0.35, 0, g, false);
    blob(0.27, 0.25, 0.19, 0.6, top, 0, 1.08, 0);
    const col = P(cgeo('vcol', () => new THREE.ConeGeometry(0.13, 0.22, 3)), TM(0xffffff), 0, 1.22, -0.17, g, false); col.rotation.set(Math.PI, 0, 0); col.scale.z = 0.4;
    for (const sd of [-1, 1]) { const st = blob(0.045, 0.26, 0.015, 0.5, trim, sd * 0.1, 1.0, -0.185, g, false); st.rotation.z = sd * 0.1; }
  } else if (devil) {
    blob(0.25, 0.3, 0.18, 0.62, skinM, 0, 1.0, 0);
    const tail = new THREE.CatmullRomCurve3([[0, 0.7, 0.15], [0, 0.55, 0.42], [0, 0.62, 0.68], [0, 0.86, 0.78], [0, 1.04, 0.7]].map(v => new THREE.Vector3(...v)));
    P(new THREE.TubeGeometry(tail, 24, 0.035, 8, false), skinM);
    const sp = new THREE.Shape(); sp.moveTo(0, 0.17); sp.quadraticCurveTo(0.13, 0.04, 0.07, -0.035); sp.lineTo(0, 0.015); sp.lineTo(-0.07, -0.035); sp.quadraticCurveTo(-0.13, 0.04, 0, 0.17);
    const tip = P(new THREE.ExtrudeGeometry(sp, { depth: 0.035, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }), skinM, -0.018, 1.02, 0.68); tip.rotation.set(-0.35, Math.PI / 2, 0);
  } else {
    blob(0.25, 0.31, 0.18, 0.58, top, 0, 1.0, 0); // torso
    if (suit && opt.tie) { // suit: white shirt V, tie, lapels
      const v = P(cgeo('vshirt', () => new THREE.ConeGeometry(0.11, 0.3, 3)), TM(0xffffff), 0, 1.13, -0.165, g, false); v.rotation.set(Math.PI, 0, 0); v.scale.z = 0.3;
      blob(0.03, 0.15, 0.012, 0.6, TM(opt.tie), 0, 1.07, -0.185, g, false); blob(0.04, 0.03, 0.015, 0.6, TM(opt.tie), 0, 1.24, -0.18, g, false);
      blob(0.26, 0.05, 0.19, 0.5, top, 0, 0.72, 0, g, false);
    } else if (hoop) { // tank-top jersey: white trim, CAROLINA and a number
      blob(0.26, 0.04, 0.19, 0.5, TM(0xffffff), 0, 0.73, 0, g, false);
      const nk = P(cgeo('hoopnk', () => new THREE.TorusGeometry(0.1, 0.02, 6, 16, Math.PI)), TM(0xffffff), 0, 1.27, -0.15, g, false); nk.rotation.z = Math.PI;
      const fr = new THREE.Mesh(cgeo('jplane', () => new THREE.PlaneGeometry(0.34, 0.34)), jerseyMat('CAROLINA', '5')); fr.position.set(0, 0.98, -0.185); fr.rotation.y = Math.PI; g.add(fr);
      const bk = new THREE.Mesh(cgeo('jplane', () => new THREE.PlaneGeometry(0.34, 0.34)), jerseyMat('', '5')); bk.position.set(0, 1.0, 0.185); g.add(bk);
      blob(0.25, 0.13, 0.17, 0.6, bottom, 0, 0.62, 0);
    } else if (coach) { // hoodie: hood bunched behind the neck, kangaroo pocket, drawstrings; gym shorts with a white waistband
      blob(0.17, 0.07, 0.1, 0.7, top, 0, 1.33, 0.12); // hood gathered at the neck
      blob(0.3, 0.27, 0.25, 0.6, top, 0, 0.88, -0.03); // a bit of a gut pushing the hoodie out
      blob(0.17, 0.08, 0.02, 0.55, TM(0xe6e6e2), 0, 0.86, -0.275, g, false);
      for (const sd of [-1, 1]) blob(0.012, 0.07, 0.012, 0.6, TM(0xd0d0cc), sd * 0.05, 1.13, -0.2, g, false);
      blob(0.27, 0.12, 0.2, 0.6, bottom, 0, 0.63, 0); blob(0.275, 0.025, 0.202, 0.5, TM(0xffffff), 0, 0.73, 0, g, false);
    } else if (soro) { // mock-neck sweatshirt: folded collar up the neck, ribbed hem, PARK across the chest in navy
      P(cyl(0.085, 0.09, 0.1), top, 0, 1.33, 0);
      blob(0.258, 0.045, 0.188, 0.5, TM(0xa9acb0), 0, 0.72, 0, g, false);
      const fr = new THREE.Mesh(cgeo('parkplane', () => new THREE.PlaneGeometry(0.36, 0.12)), parkMat()); fr.position.set(0, 1.06, -0.19); fr.rotation.y = Math.PI; g.add(fr);
    } else if (frat) { // polo: flat collar, placket; khaki shorts and a belt
      for (const sd of [-1, 1]) { const c = blob(0.07, 0.02, 0.05, 0.5, TM(new THREE.Color(shirt).lerp(new THREE.Color(0xffffff), 0.25).getHex()), sd * 0.07, 1.27, -0.15, g, false); c.rotation.z = -sd * 0.35; }
      blob(0.03, 0.08, 0.01, 0.5, trim, 0, 1.18, -0.18, g, false);
      blob(0.24, 0.12, 0.17, 0.6, bottom, 0, 0.63, 0); blob(0.245, 0.025, 0.172, 0.5, TM(0x5d3a22), 0, 0.73, 0, g, false);
    } else if (!vest) { blob(0.255, 0.04, 0.185, 0.5, trim, 0, 0.71, 0, g, false); } // casual tee hem
    if (vest) { // hi-vis crossing-guard vest over a dark uniform
      blob(0.27, 0.28, 0.2, 0.6, TM(0xc8f03c, { emissive: 0x262e00 }), 0, 1.02, 0);
      for (const y of [0.88, 1.06]) blob(0.272, 0.022, 0.202, 0.5, TM(0xdfe3e6), 0, y, 0, g, false);
    }
  }
  P(cyl(0.055, 0.06, 0.12), skinM, 0, 1.35, 0); // neck
  // ---------------- arms: slim, with oversized cartoon hands (shoulder pivots) ----------------
  const armL = new THREE.Group(), armR = new THREE.Group();
  const bareArm = devil || hoop, shortSleeve = frat || casual || coach;
  [armL, armR].forEach((A, i) => {
    A.position.set(i ? 0.32 : -0.32, 1.24, 0); g.add(A);
    blob(0.085, 0.085, 0.085, 0.7, bareArm ? skinM : top, 0, 0, 0, A);
    if (bareArm) P(cyl(0.052, 0.048, 0.36), skinM, 0, -0.19, 0, A);
    else if (shortSleeve) { P(cyl(0.075, 0.07, 0.14), top, 0, -0.07, 0, A); P(cyl(0.048, 0.046, 0.24), skinM, 0, -0.25, 0, A); }
    else { P(grad ? cyl(0.075, 0.11, 0.32) : cyl(0.072, 0.066, 0.34), top, 0, -0.17, 0, A); P(cyl(grad ? 0.112 : 0.07, grad ? 0.112 : 0.07, 0.04), grad ? trim : TM(0xffffff), 0, -0.34, 0, A, false); }
    if (hoop) P(cyl(0.058, 0.058, 0.06), TM(0xffffff), 0, -0.34, 0, A, false);
    blob(0.075, 0.085, 0.045, 0.6, skinM, 0, -0.45, 0, A); // palm
    for (let k = 0; k < 3; k++) P(cap(0.02, 0.05), skinM, -0.04 + k * 0.04, -0.54, 0, A);
    const th = P(cap(0.021, 0.045), skinM, (i ? -1 : 1) * 0.075, -0.43, -0.02, A); th.rotation.z = (i ? 1 : -1) * 0.8;
  });
  // ---------------- head: a wide rounded box, big and graphic ----------------
  const head = new THREE.Group(); head.position.y = 1.74; g.add(head);
  blob(0.46, 0.4, 0.4, 0.62, skinM, 0, 0, 0, head);
  for (const sd of [-1, 1]) blob(0.055, 0.09, 0.045, 0.6, skinM, sd * 0.46, -0.02, 0.02, head);
  // hair
  const fem = (!!opt.female || soro) && !frat && !coach && !devil;
  const style = fem ? (opt.femHair || (hoop || soro ? 'pony' : 'flow')) /* female hair is set by outfit: Hooper ponytail, everyone else long */ : opt.bald ? 'none' : opt.longHair ? 'long' : opt.locs ? 'locs' : frat ? 'fluff' : coach ? 'part' : (opt.beanie || grad) ? 'short' : opt.hairStyle || HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)];
  const hairCap = (ry = 0.24, y = 0.22) => blob(0.475, ry, 0.41, 0.62, hairM, 0, y, 0.07, head);
  if (style === 'bowl') { hairCap(0.3, 0.2); } // smooth bowl cut: no row of little balls along the fringe
  else if (style === 'buzz') blob(0.47, 0.2, 0.41, 0.62, hairM, 0, 0.24, 0.05, head);
  else if (style === 'part') { hairCap(0.26, 0.21); const sw = blob(0.3, 0.09, 0.2, 0.7, hairM, 0.1, 0.36, -0.22, head); sw.rotation.z = -0.25; } // side part with a soft sweep
  else if (style === 'curls') { hairCap(0.27, 0.25); } // a full, rounded crop (no row of curl balls across the front)
  else if (style === 'long') { hairCap(0.28, 0.2); blob(0.42, 0.36, 0.14, 0.7, hairM, 0, -0.18, 0.3, head); for (const sd of [-1, 1]) blob(0.09, 0.3, 0.14, 0.7, hairM, sd * 0.44, -0.16, 0.08, head); }
  else if (style === 'locs') { hairCap(); } /* close-cropped: the hanging strands read as drips under the hairline, so they're gone */
  else if (style === 'short') { hairCap(0.2, 0.2); }
  else if (style === 'flow') { // long hair as one curtain: centre-part bangs plus a single sheet wrapping the sides and back down past the shoulders
    if (!grad) hairCap(0.28, 0.2); /* under a mortarboard the hair only shows below the cap, never over the blue skull cap */
    if (!opt.beanie && !grad) for (const sd of [-1, 1]) { const bg = blob(0.21, 0.085, 0.1, 0.72, hairM, sd * 0.2, 0.27, -0.32, head); /* no bangs poking out under the graduation cap */ bg.rotation.z = sd * -0.42; }
    const cur = P(cgeo('curtain', () => { const c = new THREE.CylinderGeometry(1, 1.12, 1, 28, 1, true, Math.PI + 0.95, Math.PI * 2 - 1.9); c.scale(0.47, 0.92, 0.44); return c; }), hairM, 0, -0.28, 0.06, head);
    cur.material = TM(hairC, { side: THREE.DoubleSide });
  }
  else if (style === 'pony') { // ponytail: hair pulled back, a band, and a full tail swinging down the back
    hairCap(0.27, 0.2); if (!opt.beanie) { const bg = blob(0.28, 0.07, 0.1, 0.7, hairM, 0.1, 0.32, -0.32, head); bg.rotation.z = -0.22; }
    P(cgeo('ponyband', () => new THREE.TorusGeometry(0.07, 0.025, 8, 16)), TM(0xf2c230), 0, 0.14, 0.45, head, false);
    const t1 = blob(0.11, 0.16, 0.1, 0.75, hairM, 0, 0.0, 0.5, head); t1.rotation.x = 0.35;
    const t2 = blob(0.1, 0.2, 0.09, 0.75, hairM, 0, -0.28, 0.54, head); t2.rotation.x = -0.1;
    blob(0.06, 0.08, 0.06, 0.75, hairM, 0, -0.5, 0.52, head, false);
  }
  if (style === 'fluff') { // backwards cap with fluffy tufts underneath (Frat Boy)
    blob(0.48, 0.2, 0.43, 0.6, TM(0x1b2a4a), 0, 0.28, 0.04, head);
    blob(0.3, 0.025, 0.16, 0.5, TM(0x1b2a4a), 0, 0.2, 0.44, head);
    blob(0.46, 0.32, 0.26, 0.75, hairM, 0, -0.06, 0.2, head); // a full head of hair at the back, under the cap, down to the nape
    for (let row = 0; row < 2; row++) for (let k = 0; k < 13; k++) { const t = -Math.PI * 0.6 + k / 12 * Math.PI * 1.2; // two rows of fluffy tufts flicking out
      blob(0.105, 0.08, 0.1, 0.8, hairM, Math.sin(t) * (0.47 - row * 0.03), -0.02 + row * 0.12 + (k % 2) * 0.03, Math.cos(t) * (0.42 - row * 0.03) + 0.05, head, false); }
  }
  if (coach) {
    // black coach's headset: headband, ear cups, a boom mic to the mouth
    const blk = TM(0x18191b);
    const band = new THREE.Mesh(cgeo('hsBand', () => new THREE.TorusGeometry(0.52, 0.035, 6, 24, Math.PI)), blk); band.position.set(0, 0.04, 0.06); head.add(band);
    for (const sd of [-1, 1]) { const cup = P(cgeo('hsCup', () => new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16)), blk, sd * 0.53, 0.02, 0.06, head); cup.rotation.z = Math.PI / 2; }
    const mic = new THREE.Mesh(cgeo('hsMic', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.54, -0.04, 0.02), new THREE.Vector3(-0.5, -0.2, -0.24), new THREE.Vector3(-0.24, -0.24, -0.46), new THREE.Vector3(-0.08, -0.22, -0.48)]), 16, 0.018, 6, false)), blk); head.add(mic);
    const pad = new THREE.Mesh(cgeo('hsPad', () => new THREE.SphereGeometry(0.045, 10, 8)), blk); pad.position.set(-0.07, -0.22, -0.49); head.add(pad);
  }
  if (opt.beanie) { blob(0.49, 0.26, 0.44, 0.7, TM(typeof opt.beanie === 'number' ? opt.beanie : 0x1b1c20), 0, 0.26, 0.03, head); blob(0.5, 0.06, 0.45, 0.6, TM(typeof opt.beanie === 'number' ? new THREE.Color(opt.beanie).multiplyScalar(0.85).getHex() : 0x232428), 0, 0.12, 0.03, head); }
  if (grad) { // mortarboard: skull cap + flat board, gold button and tassel
    const capM = TM(new THREE.Color(shirt).multiplyScalar(0.85).getHex());
    blob(0.45, 0.14, 0.4, 0.62, capM, 0, 0.3, 0.03, head);
    const board = blob(0.48, 0.025, 0.48, 0.35, capM, 0, 0.45, 0.03, head); board.rotation.y = Math.PI / 4;
    P(cyl(0.035, 0.035, 0.03), TM(0xf2c230), 0, 0.48, 0.03, head, false);
    P(cyl(0.022, 0.04, 0.22), TM(0xf2c230), 0.3, 0.33, 0.28, head, false);
  }
  if (opt.horns) for (const sd of [-1, 1]) { const h = P(cgeo('horn', () => new THREE.ConeGeometry(0.07, 0.3, 12)), TM(0xf3efe6), sd * 0.26, 0.45, -0.02, head); h.rotation.z = -sd * 0.4; }
  // face: solid black cartoon eyes with glints, bar brows, a small nose, a mouth
  const mean = !!opt.horns, eyeM = TM(0x121417), glintM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sd of [-1, 1]) {
    const e = P(blobGeo(0.07, 0.11, 0.04, 0.9), eyeM, sd * 0.17, 0.01, -0.385, head, false);
    const gl = new THREE.Mesh(cgeo('glint', () => new THREE.CircleGeometry(0.022, 12)), glintM); gl.position.set(sd * 0.17 + 0.022, 0.05, -0.427); gl.rotation.y = Math.PI; head.add(gl);
    if (mean) { const lid = blob(0.09, 0.05, 0.05, 0.6, skinDk, sd * 0.17, 0.09, -0.385, head, false); lid.rotation.z = sd * 0.35; }
    const br = P(cap(0.026, 0.12), hairC === 0xd9d9d9 || opt.bald ? TM(0x3b2a22) : TM(new THREE.Color(hairC).multiplyScalar(0.7).getHex()), sd * 0.17, 0.2, -0.39, head, false);
    br.rotation.z = Math.PI / 2 + (mean ? sd * 0.45 : -sd * 0.08);
    if (mean) br.position.y = 0.16;
    if (fem) for (let k = 0; k < 2; k++) { const l = P(cap(0.012, 0.045), eyeM, sd * (0.23 + k * 0.025), 0.1 - k * 0.03, -0.39, head, false); l.rotation.z = -sd * (0.7 + k * 0.4); } // lashes
  }
  blob(0.045, 0.055, 0.05, 0.7, skinDk, 0, -0.08, -0.405, head, false); // nose
  const mo = new THREE.Mesh(mouthGeo(mean ? 'grit' : 'smile'), TM(fem ? 0xb0304a : 0x5e1f28)); mo.position.set(0, -0.2, -0.392); mo.rotation.y = Math.PI; head.add(mo);
  if (opt.glasses) { const fm = TM(0xd8d2c4); for (const sd of [-1, 1]) { const r = P(cgeo('rim', () => new THREE.TorusGeometry(0.1, 0.016, 8, 20)), fm, sd * 0.17, 0.01, -0.41, head, false); } P(cyl(0.012, 0.012, 0.12), fm, 0, 0.03, -0.41, head, false).rotation.z = Math.PI / 2; }
  // hand-held item mount (same place as before)
  const gun = new THREE.Group(); gun.position.set(0, -0.46, -0.06); gun.rotation.x = -Math.PI / 2; armR.add(gun);
  const M = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...extra });
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const trimC = new THREE.Color(shirt).lerp(new THREE.Color(0xffffff), 0.35), leatherDk = M(0x1c1c1f);
  // glider: a chunky hang-glider in the character's own tunic colour with a lighter gHem, wooden spars and leather straps
  const glider = new THREE.Group();
  const gSail = new THREE.BufferGeometry(), g_hemC = trimC;
  const gNose = [0, 0.35, -1.5], g_lt = [-2.6, -0.05, 0.9], g_rt = [2.6, -0.05, 0.9], g_tail = [0, 0.15, 0.55];
  gSail.setAttribute('position', new THREE.Float32BufferAttribute([...gNose, ...g_lt, ...g_tail, ...gNose, ...g_tail, ...g_rt], 3)); gSail.computeVertexNormals();
  glider.add(new THREE.Mesh(gSail, M(shirt, { side: THREE.DoubleSide })));
  const gHem = (p, q) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const m = mesh(new THREE.BoxGeometry(0.16, 0.07, L), M(g_hemC), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.02, (p[2] + q[2]) / 2); m.lookAt(new THREE.Vector3(q[0], q[1] + 0.02, q[2]).add(glider.position)); m.lookAt(q[0], q[1] + 0.02, q[2]); glider.add(m); };
  gHem(gNose, g_lt); gHem(gNose, g_rt); gHem(g_lt, g_tail); gHem(g_rt, g_tail);
  const gWood = M(0x8a5a36);
  const gSpar = (p, q, r = 0.05) => { const v = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const m = mesh(new THREE.CylinderGeometry(r, r, v.length(), 6), gWood, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); glider.add(m); return m; };
  gSpar([0, -0.02, -1.3], [0, -0.12, 0.45], 0.05); const gCross = gSpar([-2.1, -0.24, 0.62], [2.1, -0.24, 0.62], 0.05); // keel and cross-bar kept under the sail
  gSpar([0, -0.08, -0.2], [-0.55, -1.55, 0.25], 0.04); gSpar([0, -0.08, -0.2], [0.55, -1.55, 0.25], 0.04); gSpar([-0.6, -1.55, 0.25], [0.6, -1.55, 0.25], 0.05); // A-frame + bar
  for (const s of [-1, 1]) { const gStrap = mesh(new THREE.BoxGeometry(0.08, 0.5, 0.05), leatherDk, s * 0.6, -1.3, 0.25); glider.add(gStrap); }
  const gPatch = mesh(new THREE.CircleGeometry(0.32, 10), M(0xffffff, { side: THREE.DoubleSide }), 0, 0.27, -0.35); gPatch.rotation.x = -Math.PI / 2 + 0.1; glider.add(gPatch); // white badge on the gSail
  if (opt.outfit === 'frat' || opt.outfit === 'grad' || opt.outfit === 'hoop' || opt.outfit === 'coach' || opt.outfit === 'soro' || opt.outfit === 'guard') { // outfit gliders replace the default sail (keep the A-frame and straps)
    glider.children.slice().forEach(c => { if (c.material && (opt.outfit === 'soro' || (c.material !== gWood && c.material !== leatherDk))) glider.remove(c); });
    if (opt.outfit === 'hoop' || opt.outfit === 'guard') glider.remove(gCross); /* the banner and the sign fly without the long wooden crossbar */ /* the tote has no frame: she holds the bag straps */
    if (opt.outfit === 'grad') glider.add(newspaperWing()); else if (opt.outfit === 'coach') glider.add(playbookWing()); else if (opt.outfit === 'hoop') glider.add(bannerWing()); else if (opt.outfit === 'soro') glider.add(toteWing()); else if (opt.outfit === 'guard') glider.add(crossingWing()); else glider.add(tableWing());
  }
  glider.position.y = 3.1; glider.visible = false; g.add(glider);
  g.userData = { legL, legR, armL, armR, head, gun, glider, gunId: null, outlines: outl, olOn: true };
  return g;
}
let _parkMat = null;
function parkMat() { // navy PARK lettering for the sorority sweatshirt
  if (_parkMat) return _parkMat;
  const c = document.createElement('canvas'); c.width = 256; c.height = 84; const x = c.getContext('2d');
  x.fillStyle = '#13294b'; x.font = '900 70px "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PARK', 128, 46, 240);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; _parkMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); return _parkMat;
}
const jerseyMats = new Map();
function jerseyMat(txt, num) {
  const k = txt + num; if (jerseyMats.has(k)) return jerseyMats.get(k);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d');
  c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.strokeStyle = '#13294b'; c.lineWidth = 6;
  if (txt) { c.font = '900 40px Georgia, serif'; c.strokeText(txt, 128, 70); c.fillText(txt, 128, 70); }
  c.font = '900 130px Arial Black, Arial, sans-serif'; c.strokeText(num, 128, 210); c.fillText(num, 128, 210);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, transparent: true }); jerseyMats.set(k, m); return m;
}
const gunGeoms = {};
// the Graduate's glider: a big newspaper folded down the middle (The Daily Tar Heel in plain type, placeholder columns and photos)
let paperTex = null;
function newspaperWing() {
  if (!paperTex) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768; const c = cv.getContext('2d');
    c.fillStyle = '#f3efe4'; c.fillRect(0, 0, 1024, 768);
    c.fillStyle = '#1c1c1c'; c.font = '700 92px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.fillText('The Daily Tar Heel', 512, 104);
    c.fillStyle = '#7fb3e0'; c.fillRect(40, 128, 944, 22); c.fillStyle = '#1c1c1c'; c.fillRect(40, 160, 944, 3);
    const lines = (x, y, w, n) => { c.fillStyle = '#9a968c'; for (let i = 0; i < n; i++) c.fillRect(x, y + i * 16, i % 7 === 6 ? w * 0.6 : w, 7); };
    const photo = (x, y, w, h) => { c.fillStyle = '#c9c4b8'; c.fillRect(x, y, w, h); c.strokeStyle = '#8f8a7f'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y + h); c.moveTo(x + w, y); c.lineTo(x, y + h); c.stroke(); c.strokeRect(x, y, w, h); };
    c.fillStyle = '#2a2a2a'; c.fillRect(60, 190, 260, 26); lines(60, 232, 260, 30);
    c.fillStyle = '#2a2a2a'; c.fillRect(360, 190, 600, 34); photo(360, 240, 600, 270); lines(360, 530, 290, 14); lines(670, 530, 290, 14);
    photo(60, 730 - 2, 1, 1);
    c.fillStyle = '#1c1c1c'; c.fillRect(512, 0, 3, 768); // the fold
    paperTex = new THREE.CanvasTexture(cv); paperTex.colorSpace = THREE.SRGBColorSpace; paperTex.anisotropy = 4;
  }
  const g = new THREE.Group(), W = 5.4, D = 3.6, drop = 0.5;
  for (const s of [-1, 1]) { // two halves sloping down from the fold
    const geo = new THREE.PlaneGeometry(W / 2, D); const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: paperTex, side: THREE.DoubleSide, roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2; const tilt = Math.atan2(drop, W / 2); m.rotation.y = 0; m.rotation.order = 'YXZ';
    m.position.set(s * W / 4, 0.25 - drop / 2, -0.2); m.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), -s * tilt); g.add(m);
  }
  return g;
}
// the Coach's glider: an open football playbook — blue cover, ringed spine, X's and O's plays on both pages
let bookTex;
function playbookWing() {
  if (!bookTex) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768; const c = cv.getContext('2d');
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, 1024, 768); c.strokeStyle = '#cfe0ee'; c.lineWidth = 2; for (let y = 60; y < 768; y += 34) { c.beginPath(); c.moveTo(0, y); c.lineTo(1024, y); c.stroke(); }
    const play = (ox, oy, flip) => { c.strokeStyle = '#2b2b2b'; c.lineWidth = 3; c.beginPath(); c.moveTo(ox - 200, oy); c.lineTo(ox + 200, oy); c.stroke(); // line of scrimmage
      c.lineWidth = 5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.arc(ox + k * 46, oy + 26, 15, 0, 7); c.stroke(); } // O-line
      for (const [dx, dy] of [[0, 80], [-150, 30], [170, 30], [60, 120]]) { c.beginPath(); c.arc(ox + dx, oy + dy, 15, 0, 7); c.stroke(); }
      c.strokeStyle = '#c62828'; c.lineWidth = 5; for (let k = -2; k <= 2; k++) { const x = ox + k * 50, y = oy - 40; c.beginPath(); c.moveTo(x - 13, y - 13); c.lineTo(x + 13, y + 13); c.moveTo(x + 13, y - 13); c.lineTo(x - 13, y + 13); c.stroke(); }
      c.strokeStyle = '#1f5fbf'; c.lineWidth = 5; const route = (pts) => { c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.stroke(); const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1], a = Math.atan2(y2 - y1, x2 - x1);
        c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - 18 * Math.cos(a - 0.5), y2 - 18 * Math.sin(a - 0.5)); c.lineTo(x2 - 18 * Math.cos(a + 0.5), y2 - 18 * Math.sin(a + 0.5)); c.closePath(); c.fill(); };
      c.fillStyle = '#1f5fbf'; route([[ox - 150, oy + 15], [ox - 150, oy - 120], [ox - 60 * flip, oy - 190]]); route([[ox + 170, oy + 15], [ox + 170, oy - 90], [ox + 230, oy - 90]]); route([[ox + 60, oy + 105], [ox + 120, oy + 60], [ox + 40, oy - 150]]); };
    play(256, 300, 1); play(768, 300, -1); play(256, 600, -1); play(768, 600, 1);
    bookTex = new THREE.CanvasTexture(cv); bookTex.colorSpace = THREE.SRGBColorSpace; bookTex.anisotropy = 4;
  }
  const g = new THREE.Group(), W = 5.4, D = 3.6, drop = 0.45, cover = toon(0x1f3f7a, { side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const tilt = Math.atan2(drop, W / 2), hold = new THREE.Group(); hold.position.set(0, 0.25, -0.2); hold.rotation.z = -s * tilt; g.add(hold);
    const geo = new THREE.PlaneGeometry(W / 2, D); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
    const pg = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: bookTex, roughness: 0.9 })); pg.rotation.x = -Math.PI / 2; pg.position.set(s * W / 4, 0.03, 0); hold.add(pg);
    const cv2 = new THREE.Mesh(new THREE.BoxGeometry(W / 2 + 0.16, 0.05, D + 0.16), cover); cv2.position.set(s * W / 4, -0.005, 0); hold.add(cv2);
  }
  for (let k = 0; k < 7; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 14), toon(0xb8bec4)); r.position.set(0, 0.3, -0.2 - D / 2 + 0.3 + k * (D - 0.6) / 6); r.rotation.y = Math.PI / 2; g.add(r); }
  return g;
}
// the Hooper's glider: a white championship banner with Carolina-blue lettering, hung from a crossbar
// Crossing Guard glider: a yellow-green pedestrian-crossing sign, tipped back 45 degrees so you can see it from behind
function crossingWing() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  const dia = (r) => { c.beginPath(); c.moveTo(256, 256 - r); c.lineTo(256 + r, 256); c.lineTo(256, 256 + r); c.lineTo(256 - r, 256); c.closePath(); };
  c.lineJoin = 'round'; dia(246); c.fillStyle = '#dfe62a'; c.fill(); c.lineWidth = 14; c.strokeStyle = '#dfe62a'; c.stroke(); // rounded outer edge
  dia(226); c.lineWidth = 12; c.strokeStyle = '#111'; c.stroke(); // black border inset
  c.fillStyle = '#111'; c.beginPath(); c.arc(248, 140, 26, 0, 7); c.fill(); // walking figure
  c.beginPath(); c.moveTo(232, 178); c.lineTo(268, 172); c.lineTo(308, 196); c.lineTo(312, 262); c.lineTo(296, 264); c.lineTo(290, 214); c.lineTo(282, 214); c.lineTo(290, 286); // torso + back arm
  c.lineTo(322, 384); c.lineTo(300, 392); c.lineTo(262, 302); c.lineTo(236, 340); c.lineTo(220, 388); c.lineTo(196, 380); c.lineTo(214, 322); c.lineTo(240, 280); c.lineTo(232, 222); // legs
  c.lineTo(194, 252); c.lineTo(182, 238); c.closePath(); c.fill(); // front arm
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 }));
  sign.rotation.x = -Math.PI / 4; sign.position.set(0, 0.55, 0.1); // 45 degrees: face tipped back toward the camera
  const g = new THREE.Group(); g.add(sign); return g;
}
function bannerWing() {
  const cv = document.createElement('canvas'); cv.width = 400; cv.height = 760; const c = cv.getContext('2d');
  c.fillStyle = '#f7f7f4'; c.fillRect(0, 0, 400, 760); c.strokeStyle = '#7cb8e4'; c.lineWidth = 16; c.strokeRect(8, 8, 384, 744);
  c.fillStyle = '#5ea7dc'; c.textAlign = 'center';
  c.font = '900 52px Impact, "Arial Narrow", Arial, sans-serif'; c.fillText('NORTH CAROLINA', 200, 100);
  c.font = '900 120px Impact, Arial, sans-serif'; c.fillText('63', 200, 230);
  c.font = '900 52px Impact, "Arial Narrow", Arial, sans-serif'; c.fillText('GEORGETOWN', 200, 330);
  c.font = '900 120px Impact, Arial, sans-serif'; c.fillText('62', 200, 455);
  c.font = '900 42px Impact, "Arial Narrow", Arial, sans-serif'; c.fillText('MARCH 29, 1982', 200, 560);
  c.font = '900 40px Impact, "Arial Narrow", Arial, sans-serif'; c.fillText('NATIONAL CHAMPIONS', 200, 680);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2.4, 4.56, 8, 12), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 0.9) * 0.18); // a little billow
  geo.computeVertexNormals();
  const ban = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.85 }));
  ban.rotation.x = -Math.PI / 2 + 0.12; ban.rotation.z = Math.PI / 2; ban.position.set(0, 0.25, -0.2); ban.scale.set(1, 1.15, 1); g.add(ban); // flown flat, long side across like a wing
  return g;
}
// the Sorority Girl's glider: a giant navy nylon tote flown upside down like a canopy, brown leather flap with a gold snap,
// leather tabs, and two long leather handles looping down to the hand bar
function toteWing() {
  const g = new THREE.Group(), NAVY_N = toon(0x2b3d62, { side: THREE.DoubleSide }), LEATHER = toon(0x8b4a2b), GOLD = toon(0xd4a73a, { emissive: 0x3a2a00 });
  const W = 3.4, D = 1.1, H = 2.2, z0 = -0.2, y0 = -0.2; // opening (now the bottom) at y0, bag bottom up top
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85 / Math.SQRT2, 1 / Math.SQRT2, 1, 4, 1, true), NAVY_N); body.geometry.rotateY(Math.PI / 4);
  body.scale.set(W, H, D); body.position.set(0, y0 + H / 2, z0); g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(W * 0.85, 0.04, D * 0.85), NAVY_N); top.position.set(0, y0 + H, z0); g.add(top);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.06, D + 0.04), toon(0x18223a)); rim.position.set(0, y0 + 0.02, z0); g.add(rim);
  // leather flap over the front edge (it hangs from the opening, so here it rises up the face), gold snap near its end
  const fs = new THREE.Shape(); const fw = 0.5, fh = 0.62, rr = 0.2; fs.moveTo(-fw, 0); fs.lineTo(fw, 0); fs.lineTo(fw, fh - rr); fs.quadraticCurveTo(fw, fh, fw - rr, fh); fs.lineTo(-fw + rr, fh); fs.quadraticCurveTo(-fw, fh, -fw, fh - rr); fs.lineTo(-fw, 0);
  const flap = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.03, bevelEnabled: false }), LEATHER); flap.position.set(0, y0 - 0.06, z0 + D / 2 + 0.005); g.add(flap);
  const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), GOLD); snap.rotation.x = Math.PI / 2; snap.position.set(0, y0 + 0.44, z0 + D / 2 + 0.05); g.add(snap);
  // handles: one from the front face, one from the back, each a long loop down to the bar, with pointed leather tabs where they join
  for (const zf of [z0 + D / 2 + 0.03, z0 - D / 2 - 0.03]) {
    const pts = [[-0.75, y0 + 0.25, zf], [-0.7, y0 - 0.6, zf], [-0.6, -1.52, 0.25], [0, -1.68, 0.25], [0.6, -1.52, 0.25], [0.7, y0 - 0.6, zf], [0.75, y0 + 0.25, zf]].map(v => new THREE.Vector3(...v));
    const h = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.07, 8, false), LEATHER); g.add(h);
    for (const sx of [-0.75, 0.75]) { const tab = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.04), LEATHER); tab.position.set(sx, y0 + 0.12, zf + Math.sign(zf - z0) * 0.005); g.add(tab); }
  }
  return g;
}
// the Frat Boy's glider: a plywood pong table on 2x4 legs, with a tumbler left on the stretcher
function tableWing() {
  const g = new THREE.Group(), ply = toon(0xe8d3a2), lum = toon(0xd8b980), W = 4.6, D = 2.4;
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  box(W, 0.1, D, ply, 0, 0.3, -0.2);                                               // top
  { // a pair of dice painted on the top
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    const die = (cx, cy, rot, n) => { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.roundRect(-80, -72, 168, 168, 26); x.fill();
      x.fillStyle = '#ffffff'; x.strokeStyle = '#15171c'; x.lineWidth = 9; x.beginPath(); x.roundRect(-84, -84, 168, 168, 26); x.fill(); x.stroke(); x.fillStyle = '#c62828';
      const P = { 1: [[0, 0]], 2: [[-40, -40], [40, 40]], 3: [[-42, -42], [0, 0], [42, 42]], 4: [[-40, -40], [40, -40], [-40, 40], [40, 40]], 5: [[-42, -42], [42, -42], [0, 0], [-42, 42], [42, 42]], 6: [[-40, -48], [40, -48], [-40, 0], [40, 0], [-40, 48], [40, 48]] }[n];
      for (const [px, py] of P) { x.beginPath(); x.arc(px, py, 16, 0, 7); x.fill(); } x.restore(); };
    die(150, 128, -0.25, 6); die(360, 124, 0.3, 5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const dp = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    dp.rotation.x = -Math.PI / 2; dp.position.set(0, 0.356, -0.2); g.add(dp);
  }
  for (const s of [-1, 1]) { box(W, 0.18, 0.08, lum, 0, 0.16, -0.2 + s * (D / 2 - 0.04)); box(0.08, 0.18, D, lum, s * (W / 2 - 0.04), 0.16, -0.2); } // apron
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.12, 1.75, 0.12, lum, sx * (W / 2 - 0.25), -0.72, -0.2 + sz * (D / 2 - 0.2)); // legs hang down
  for (const sz of [-1, 1]) box(W - 0.4, 0.09, 0.09, lum, 0, -1.3, -0.2 + sz * (D / 2 - 0.2)); // long stretchers (the hand bar)
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.2, 14), new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.7, roughness: 0.3 })); cup.position.set(-1.4, -1.15, -0.2 + (D / 2 - 0.2)); g.add(cup);
  return g;
}
/* the barrel's end in the held gun's own space: the front-most point of the gun's front-most parts, worked out once per gun */
export function gunTip(a) {
  const ud = a.model && a.model.userData; if (!ud || !ud.gun) return null;
  if (ud.tipFor === ud.gunId && ud.tip) return ud.tip;
  ud.gun.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(ud.gun.matrixWorld).invert(), boxes = [];
  ud.gun.traverse(o => { if (!o.isMesh || !o.geometry) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    boxes.push(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); });
  if (!boxes.length) return null;
  const front = Math.min(...boxes.map(b => b.min.z)), near = boxes.filter(b => b.min.z < front + 0.06);
  const y = near.reduce((s, b) => s + (b.min.y + b.max.y) / 2, 0) / near.length, x = near.reduce((s, b) => s + (b.min.x + b.max.x) / 2, 0) / near.length;
  ud.tipFor = ud.gunId; ud.tip = new THREE.Vector3(x, y, front - 0.02); return ud.tip;
}
function gunMesh(id, rarity) {
  const w = WEAPONS[id], grp = new THREE.Group();
  if (id === 'pickaxe') {
    // wooden haft with a wrapped grip, steel collar and a curved two-point pick head
    const wood = toon(0x8a5a34, { roughness: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: 0xaab2ba, metalness: 0.6, roughness: 0.35 });
    const p = new THREE.Group();
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.0, 10), wood); haft.rotation.x = Math.PI / 2; haft.position.z = -0.38; p.add(haft);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.24, 10), toon(CAROLINA)); grip.rotation.x = Math.PI / 2; grip.position.z = 0.02; p.add(grip);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), wood); knob.position.z = 0.14; p.add(knob);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.13), steel); collar.position.z = -0.86; p.add(collar);
    for (const s of [1, -1]) { // each point: a tapered cone curving back toward the handle
      const arm = new THREE.Group(); arm.position.z = -0.86; arm.rotation.x = s * 0.28; p.add(arm);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, s > 0 ? 0.42 : 0.34, 8), steel); cone.position.y = s * (s > 0 ? 0.25 : 0.21); if (s < 0) cone.rotation.x = Math.PI; arm.add(cone);
    }
    p.rotation.x = 2.2; // hold it up and forward, ready to swing
    grp.add(p);
    return grp;
  }
  // each gun is modelled after its hotbar icon so you can tell them apart on the ground
  const C = c => toon(c), dark = C(0x1e2328), steel = new THREE.MeshStandardMaterial({ color: 0x59636c, metalness: 0.55, roughness: 0.4 });
  const box = (w, h, d, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.x = rx; grp.add(m); return m; };
  const tube = (r, len, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); grp.add(m); return m; };
  const body = C(w.color), rar = C(new THREE.Color(RARITY[rarity].c).getHex()), wood = C(0x8a5a34);
  if (id === 'ar' || id === 'dukear') {
    box(0.09, 0.13, 0.42, body, 0, 0, -0.2);                // receiver
    box(0.08, 0.1, 0.3, body, 0, -0.01, -0.55);             // handguard
    tube(0.018, 0.3, dark, 0, 0.01, -0.84);                 // barrel
    box(0.035, 0.05, 0.05, dark, 0, 0.03, -0.98);           // muzzle
    box(0.07, 0.1, 0.26, body, 0, -0.02, 0.15);             // stock
    box(0.075, 0.15, 0.06, body, 0, -0.05, 0.3);            // butt
    box(0.055, 0.2, 0.08, dark, 0, -0.15, -0.24, 0.25);     // curved-ish magazine, angled
    box(0.05, 0.14, 0.06, dark, 0, -0.12, -0.02, -0.25);    // pistol grip
    box(0.03, 0.05, 0.22, dark, 0, 0.09, -0.18);            // carry handle / rail
    box(0.02, 0.06, 0.02, dark, 0, 0.08, -0.62);            // front sight
    box(0.095, 0.03, 0.1, rar, 0, 0.065, -0.34);            // rarity band
  } else if (id === 'smg') {
    box(0.09, 0.12, 0.34, body, 0, 0, -0.14);               // compact receiver
    tube(0.02, 0.16, dark, 0, 0.01, -0.38);                 // short barrel
    box(0.05, 0.24, 0.06, dark, 0, -0.17, -0.12);           // long straight mag in front of the grip
    box(0.05, 0.13, 0.06, dark, 0, -0.11, 0.02, -0.2);      // grip
    box(0.02, 0.06, 0.24, dark, 0.03, 0, 0.14);             // folding wire stock
    box(0.02, 0.06, 0.24, dark, -0.03, 0, 0.14);
    box(0.08, 0.08, 0.02, dark, 0, 0, 0.26);
    box(0.095, 0.03, 0.08, rar, 0, 0.065, -0.2);
  } else if (id === 'shotgun') {
    tube(0.03, 0.62, steel, 0, 0.04, -0.52);                // long barrel
    tube(0.026, 0.48, dark, 0, -0.03, -0.46);               // magazine tube under it
    box(0.09, 0.11, 0.26, dark, 0, 0.01, -0.12);            // receiver
    box(0.1, 0.08, 0.2, wood, 0, -0.03, -0.42);             // pump
    box(0.075, 0.11, 0.32, wood, 0, -0.04, 0.16, 0.12);     // wooden stock
    box(0.05, 0.12, 0.06, wood, 0, -0.1, 0.0, -0.3);        // grip
    box(0.095, 0.03, 0.08, rar, 0, 0.07, -0.12);
  } else if (id === 'sniper') {
    tube(0.02, 0.62, dark, 0, 0.03, -0.78);                 // long thin barrel
    box(0.09, 0.11, 0.42, wood, 0, 0, -0.22);               // wooden forestock
    box(0.08, 0.12, 0.34, wood, 0, -0.03, 0.18, 0.08);      // stock
    box(0.085, 0.16, 0.06, wood, 0, -0.06, 0.34);           // butt
    tube(0.045, 0.34, dark, 0, 0.13, -0.2);                 // scope
    tube(0.055, 0.04, dark, 0, 0.13, -0.38); tube(0.05, 0.04, dark, 0, 0.13, -0.03);
    box(0.03, 0.04, 0.04, dark, 0, 0.08, -0.26); box(0.03, 0.04, 0.04, dark, 0, 0.08, -0.12); // scope mounts
    box(0.02, 0.02, 0.08, steel, 0.06, 0.03, -0.02);        // bolt handle
    box(0.095, 0.03, 0.08, rar, 0, 0.06, -0.38);
  } else {
    const L = 0.8; box(0.1, 0.16, L, body, 0, 0, -L / 2 + 0.1); box(0.08, 0.16, 0.08, dark, 0, -0.12, 0.02);
  }
  return grp;
}

// ---------------- actor ----------------
let nextId = 1;
export class Actor {
  constructor(name, isBot, shirt, opt = {}) {
    this.id = nextId++; this.name = name; this.bot = isBot; this.shirt = shirt; this.opt = opt; // look kept so a game server can describe this actor to browsers
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0; this.hp = 100; this.shield = 0; this.alive = true;
    this.slots = [{ id: 'pickaxe', r: 0 }, null, null, null, null, null]; this.sel = 0;
    this.ammo = {}; this.wood = 0; this.kills = 0; this.dmgDone = 0; this.shots = 0; this.hits = 0; this.longest = 0; /* for the end-of-match summary */
    this.state = 'bus'; this.onGround = false; this.standingOn = null;
    this.fireCd = 0; this.reloadT = 0; this.useT = 0; this.aiming = false; this.anim = 0; this.swing = 0;
    this.model = makeCharacter(shirt, undefined, opt); this.model.visible = false; G.scene.add(this.model);
    this.place = 0; this.killer = null;
  }
  get item() { return this.slots[this.sel]; }
  get weapon() { const it = this.item; return it && WEAPONS[it.id] ? WEAPONS[it.id] : null; }
  eye(v = new THREE.Vector3()) { return v.set(this.pos.x, this.pos.y + 1.6, this.pos.z); }
  select(i) {
    if (i === this.sel || i < 0 || i > 5) return;
    this.sel = i; this.reloadT = 0; this.useT = 0; this.fireCd = Math.max(this.fireCd, 0.2);
  }
  refreshGun() {
    const it = this.item, ud = this.model.userData, key = it ? it.id + it.r : 'none';
    if (ud.gunId === key) return; ud.gunId = key;
    ud.gun.clear();
    if (this.mic) { // handheld microphone: black body, grey mesh head
      const mc = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.24, 12), toon(0x1b1c20)); mc.add(body);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 10), toon(0x5a5f66, { metalness: 0.4 })); hd.position.y = 0.14; mc.add(hd);
      mc.position.set(0, 0.0, -0.08); mc.rotation.x = Math.PI / 2; ud.gun.add(mc); return;
    }
    if (this.bible) { // Madison carries a Bible, not a pickaxe: black leather cover, gold edges and cross
      const bk = new THREE.Group(), cov = toon(0x1a1a1c);
      bk.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.32), cov));
      const pages = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.3), toon(0xd8b44a)); pages.position.x = 0.012; bk.add(pages);
      for (const [w, d] of [[0.03, 0.14], [0.1, 0.03]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), toon(0xe2c25a, { metalness: 0.4 })); c.position.set(0, 0.05, d === 0.03 ? -0.03 : 0); bk.add(c); }
      bk.position.set(0, 0.02, -0.12); bk.rotation.set(0, 0, Math.PI / 2); ud.gun.add(bk); return;
    }
    if (it && WEAPONS[it.id]) ud.gun.add(gunMesh(it.id, it.r));
    if (ud.scooter) ud.scooter.visible = !!(it && it.id === 'scooter');
    else if (it && it.id === 'scooter') { ud.scooter = scooterMesh(1); ud.scooter.position.y = -0.22; this.model.add(ud.scooter); }
    if (it && THROWS[it.id]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), toon(0x4f6b3a)); m.position.z = -0.1; ud.gun.add(m); }
    else if (it && it.id === 'bandage') { const c = burgerMesh(0.55); c.position.z = -0.1; ud.gun.add(c); }
    else if (it && it.id === 'bowl') { const c = purpleBowl(0.5); c.position.z = -0.1; ud.gun.add(c); }
    else if (it && it.id === 'bigtea') { const c = borgMesh(0.6); c.position.set(0, -0.05, -0.12); ud.gun.add(c); }
    else if (it && it.id.includes('tea')) { const c = blueCup(0.55); c.position.z = -0.1; c.rotation.x = Math.PI / 2; ud.gun.add(c); }
    else if (it && USES[it.id]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.25, 8), toon(USES[it.id].color)); m.position.z = -0.1; ud.gun.add(m); }
  }
}

// shared ground movement & collision. wish = desired horizontal velocity
export function physics(a, wishX, wishZ, jump, dt) {
  const p = a.pos, v = a.vel;
  if (a.state === 'fall') {
    v.x = wishX; v.z = wishZ; v.y = Math.max(v.y - GRAVITY * dt, -48);
  } else if (a.state === 'glide') {
    v.x += (wishX - v.x) * Math.min(1, dt * 4); v.z += (wishZ - v.z) * Math.min(1, dt * 4); v.y = -9;
  } else {
    const k = a.onGround ? 14 : 3;
    v.x += (wishX - v.x) * Math.min(1, dt * k); v.z += (wishZ - v.z) * Math.min(1, dt * k);
    if (jump && a.onGround) { v.y = 9.2 * (a.slots.some(s => s && s.id === 'jordans') ? 2 : 1); /* Air Jordans (anywhere in your inventory): 4x the height */ a.onGround = false; if (!a.bot) sfx('jump', 0.25); }
    v.y -= GRAVITY * dt;
  }
  const prevXZ = { x: p.x, z: p.z };
  const prevY = p.y; p.y += v.y * dt;
  const head = p.y + PLAYER_H;
  /* fast movers (the scooter, gliding) cover more than a wall's thickness in one frame: move in short steps and check walls on each, so nothing passes through */
  const mx = v.x * dt, mz = v.z * dt, steps = Math.min(12, Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.3)));
  let bumped = false;
  for (let i = 0; i < steps; i++) {
    const from = { x: p.x, z: p.z };
    p.x += mx / steps; p.z += mz / steps;
    bumped = collide(p, PLAYER_R, p.y) || bumped;
    bumped = collideBuilds(p, PLAYER_R, p.y, head, from) || bumped;
  }
  a.bumped = bumped;
  const ceil = Math.min(buildCeiling(p.x, p.z, prevY + PLAYER_H), ceilingAt(p.x, p.z, prevY + PLAYER_H));
  if (v.y > 0 && head > ceil) { p.y = ceil - PLAYER_H; v.y = 0; }
  const step = Math.max(0.75, prevY - p.y + 0.3);
  const fromFeet = Math.max(prevY, p.y);
  const rs = surfaceAt(p.x, p.z, fromFeet, step);
  const bs = buildSurface(p.x, p.z, fromFeet, Math.max(step, Math.hypot(p.x - prevXZ.x, p.z - prevXZ.z) * 1.05 + 0.35)); // ramps are 45°: let a big (low-frame-rate) stride still climb them
  const s = Math.max(rs, bs.h);
  if (p.y <= s + 0.02 && v.y <= 0.5) {
    p.y = s; v.y = 0;
    if (!a.onGround && (a.state === 'fall' || a.state === 'glide')) land(a);
    a.onGround = true; a.standingOn = bs.h >= rs ? bs.on : null;
  } else {
    // stick to ramps when walking down them
    if (a.onGround && v.y <= 0 && p.y - s < 0.45 && a.state === 'ground') { p.y = s; v.y = 0; a.standingOn = bs.h >= rs ? bs.on : null; }
    else { a.onGround = false; a.standingOn = null; }
  }
  if (a.state === 'fall') {
    const below = Math.max(surfaceAt(p.x, p.z, p.y, 999), 0);
    if (p.y - below < (a.bot ? 60 : 10)) { a.state = 'glide'; a.model.userData.glider.visible = true; } // players: auto-open ~5 body-heights up
  }
  if (p.y < -5) p.y = 0; // safety
}
export function deployGlider(a) { if (a.state !== 'fall') return false; a.state = 'glide'; a.model.userData.glider.visible = true; return true; }
// close the glider again and keep falling — only allowed while still well above the ground
export function stowGlider(a) {
  if (a.state !== 'glide') return false;
  const below = Math.max(surfaceAt(a.pos.x, a.pos.z, a.pos.y, 999), 0); if (a.pos.y - below < 10) return false;
  a.state = 'fall'; a.model.userData.glider.visible = false; return true;
}
function land(a) { a.state = 'ground'; a.model.userData.glider.visible = false; a.vel.set(0, 0, 0); }

export function animate(a, dt) {
  const m = a.model, ud = m.userData;
  m.position.copy(a.pos); m.rotation.order = 'YXZ'; m.rotation.y = a.yaw; // yaw first, then any pitch is about the body's own side axis
  ud.gun.visible = !a.noGun && a.state !== 'bus' && a.state !== 'fall' && a.state !== 'glide'; // nothing in hand on the bus or in the air
  if (ud.outlines) { const cp = G.camera.position, d2 = (a.pos.x - cp.x) ** 2 + (a.pos.z - cp.z) ** 2, on = d2 < 75 * 75; if (on !== ud.olOn) { ud.olOn = on; for (const o of ud.outlines) o.visible = on; } } // outlines only up close
  { const cp = G.camera.position, d2 = (a.pos.x - cp.x) ** 2 + (a.pos.z - cp.z) ** 2, sh = d2 < 55 * 55, vis = d2 < 330 * 330; // far away: no shadow, and past the haze not drawn at all
    if (sh !== ud.shOn) { ud.shOn = sh; m.traverse(o => { if (o.isMesh && !o.userData.isOutline) o.castShadow = sh; }); }
    if (a !== G.player) { if (!vis && m.visible) { m.visible = false; ud.lodHid = true; } else if (vis && ud.lodHid) { ud.lodHid = false; if (a.alive && a.state !== 'bus' && a.state !== 'dead') m.visible = true; } } }
  const riding = a.item && a.item.id === 'scooter' && a.state === 'ground'; if (riding) m.position.y += 0.22;
  // Air Jordans: worn on the feet whenever they're in your inventory
  const hasJ = a.slots.some(s => s && s.id === 'jordans');
  if (hasJ && !ud.kicks) ud.kicks = [ud.legL, ud.legR].map(l => { const k = sneakerMesh(1.15), kn = l.userData.knee; k.position.set(0, kn ? -0.56 - kn.position.y : -0.56, -0.02); (kn || l).add(k); return k; });
  if (ud.kicks) ud.kicks.forEach(k => k.visible = hasJ);
  a.refreshGun();
  const sp = Math.hypot(a.vel.x, a.vel.z);
  if (a.state === 'fall') {
    // skydiving: head-first dive, arms swept back along the body, legs together with a little bend
    // head pointed forward-and-down toward where you look, belly to the ground, feet up and back toward the camera
    const th = -2.05 + Math.sin(G.time * 3) * 0.04; m.rotation.x = th;
    m.position.y += 1.0 - Math.cos(th); m.position.x += Math.sin(a.yaw) * -Math.sin(th); m.position.z += Math.cos(a.yaw) * -Math.sin(th); // pivot about the middle of the body, not the feet
    ud.armL.rotation.set(-0.25, 0, -0.35); ud.armR.rotation.set(-0.25, 0, 0.35);
    ud.legL.rotation.x = 0.12; ud.legR.rotation.x = 0.18; ud.head.rotation.x = -0.85; m.rotation.z = 0; for (const l of [ud.legL, ud.legR]) if (l.userData.knee) l.userData.knee.rotation.x = -0.35; // chin up so the face looks ahead
    return;
  }
  m.rotation.x = a.state === 'glide' ? -0.15 : 0; m.rotation.z = 0; ud.head.rotation.z = 0; ud.armL.rotation.y = 0; ud.armR.rotation.y = 0;
  ud.armL.rotation.z = a.state === 'glide' ? -2.6 : 0; ud.armR.rotation.z = a.state === 'glide' ? 2.6 : 0;
  // gait: a smoothed walk/run blend drives stride length, knee bend, body bounce, forward lean and a little side-to-side sway
  const kL = ud.legL.userData.knee, kR = ud.legR.userData.knee, onG = a.onGround && a.state === 'ground' && !riding;
  a.gait = (a.gait || 0) + ((onG ? Math.min(1, sp / 4.5) : 0) - (a.gait || 0)) * Math.min(1, dt * 10);
  const run = onG ? Math.max(0, Math.min(1, (sp - 5.2) / 2.5)) : 0, gt = a.gait;
  a.anim += dt * (sp * (1.25 - run * 0.2) + gt * 1.5);
  const ph = a.anim, s1 = Math.sin(ph), c1 = Math.cos(ph), amp = (0.62 + run * 0.38) * gt;
  let sw = 0;
  if (riding) { ud.legL.rotation.x = 0.15; ud.legR.rotation.x = -0.25; if (kL) { kL.rotation.x = -0.3; kR.rotation.x = -0.15; } }
  else if (a.state === 'ground' && (a.airT = a.onGround ? 0 : (a.airT || 0) + dt) > 0.22) { // jumping / dropping off a ledge: one knee tucked up, the other trailing
    ud.legL.rotation.x = 0.55; ud.legR.rotation.x = -0.25; if (kL) { kL.rotation.x = -1.0; kR.rotation.x = -0.45; } }
  else if (a.state === 'glide') { ud.legL.rotation.x = 0.35; ud.legR.rotation.x = -0.1; if (kL) { kL.rotation.x = -0.6; kR.rotation.x = -0.35; } }
  else {
    sw = s1 * amp; ud.legL.rotation.x = sw + gt * 0.08; ud.legR.rotation.x = -sw + gt * 0.08; // hips swing, carried a touch forward
    if (kL) { const kb = (0.55 + run * 0.65) * gt; // the knee folds while that leg swings through, and stays soft on landing
      kL.rotation.x = -(kb * Math.max(0, c1) + 0.12 * gt); kR.rotation.x = -(kb * Math.max(0, -c1) + 0.12 * gt); }
    m.position.y += (Math.cos(2 * ph) * (0.035 + run * 0.035) - 0.03 - run * 0.03) * gt + (1 - gt) * Math.sin(G.time * 2.2) * 0.008; // bounce (idle: breathing)
    m.rotation.x = -(0.06 + run * 0.14) * gt; m.rotation.z = s1 * (0.1 - run * 0.03) * gt; // lean into the stride, a waddle side to side over the planted foot
    ud.head.rotation.z = -s1 * 0.07 * gt; }
  if (a.state === 'glide') return;
  const holding = a.item && a.item.id !== 'pickaxe' && WEAPONS[a.item.id];
  a.swing = Math.max(0, a.swing - dt * 4);
  const aw = sw * (0.85 + run * 0.35); // arms swing opposite their legs
  ud.armR.rotation.x = holding ? 1.45 + a.pitch * 0.8 + Math.cos(2 * ph) * 0.03 * gt : a.item?.id === 'pickaxe' ? Math.max(0.4, 0.6 + aw * 0.3) + Math.sin(a.swing * Math.PI) * 1.6 : aw; /* the pickaxe arm barely swings, and never back far enough to put the head through your own */
  ud.armL.rotation.x = riding ? 1.1 : holding ? 1.3 + a.pitch * 0.8 + Math.cos(2 * ph) * 0.03 * gt : -aw;
  if (!holding && !riding) { ud.armL.rotation.z = -0.07 - 0.08 * gt - 0.03 * Math.sin(G.time * 2.2) * (1 - gt); ud.armR.rotation.z = 0.07 + 0.08 * gt + 0.03 * Math.sin(G.time * 2.2) * (1 - gt);
    ud.armR.rotation.z -= Math.max(0, aw) * 0.42; ud.armL.rotation.z += Math.max(0, -aw) * 0.42; } // each hand crosses in toward the belly as it swings forward // relaxed, a little out from the body
  if (riding) ud.armR.rotation.x = 1.1; // both hands on the handlebar
  if (a.shakeT > 0) { a.shakeT -= dt; ud.armR.rotation.x = 1.25 + Math.sin(G.time * 18) * 0.12; } // handshake
  ud.armL.rotation.y = holding ? 0.5 : 0;
  ud.head.rotation.x = -a.pitch * 0.5;
}

// ---------------- combat ----------------
const tmpV = new THREE.Vector3();
function raySphere(o, d, cx, cy, cz, r) {
  const fx = o.x - cx, fy = o.y - cy, fz = o.z - cz, b = fx * d.x + fy * d.y + fz * d.z, c = fx * fx + fy * fy + fz * fz - r * r;
  const disc = b * b - c; if (disc < 0) return Infinity; const t = -b - Math.sqrt(disc); return t > 0 ? t : Infinity;
}
/* the breakable brick piece under a window's sill, found once per window: the closest piece along the same wall line whose middle sits below the glass */
function sillPiece(g) {
  if (g.sillPc !== undefined) return g.sillPc && !g.sillPc.dead ? g.sillPc : null;
  const mx = (g.ax + g.bx) / 2, mz = (g.az + g.bz) / 2, L = Math.hypot(g.bx - g.ax, g.bz - g.az); let best = null, bd = 1e9;
  for (const pc of W.wallPieces || []) { if (pc.roof || pc.mid[1] > g.gy0) continue; const d = Math.hypot(pc.mid[0] - mx, pc.mid[2] - mz); if (d < Math.max(0.6, L * 0.25) && d < bd) { bd = d; best = pc; } }
  g.sillPc = best; return best && !best.dead ? best : null;
}
export function castShot(o, d, range, shooter) {
  let t = rayWorld(o, d, range), res = { t, type: 'world', ob: W.rayHit }; const glassOb = W.rayHit && W.rayHit.glass !== undefined ? W.rayHit : null, wallPc = W.rayHit && W.rayHit.piece, treeOb = W.rayHit && W.rayHit.tree ? W.rayHit : null;
  const bh = rayBuilds(o, d, t); if (bh && bh.t < res.t) res = { t: bh.t, type: 'build', piece: bh.piece };
  for (const a of G.actors) {
    if (!a.alive || a === shooter || a.state === 'bus' || a.npc === 'nice') continue;
    const k = a.hitScale || 1, ty = (a.state === 'fall' ? 0.3 : 1.0) * k, hy = (a.state === 'fall' ? 0.3 : 1.66) * k;
    const th = raySphere(o, d, a.pos.x, a.pos.y + hy, a.pos.z, 0.38 * k);
    const tb = raySphere(o, d, a.pos.x, a.pos.y + ty, a.pos.z, 0.55 * k);
    const tl = raySphere(o, d, a.pos.x, a.pos.y + 0.5 * k, a.pos.z, 0.42 * k);
    const tt = Math.min(th, tb, tl);
    if (tt < res.t) res = { t: tt, type: 'actor', actor: a, head: th <= tt + 1e-6 && th < Infinity };
  }
  res.point = o.clone().addScaledVector(d, res.t);
  if (glassOb && res.type === 'world' && res.t === t) {
    /* a window's collider reaches down over the brick under its sill: a hit there lands on that brick piece, not the glass */
    const sill = res.point.y < glassOb.gy0 - 0.03 ? sillPiece(glassOb) : null;
    if (sill) res.wall = sill; else if (res.point.y < glassOb.gy0 - 0.03) { /* sill with no piece: just a wall */ } else { breakGlass(glassOb); res.glass = true; } }
  if (wallPc && res.type === 'world' && res.t === t) res.wall = wallPc;
  if (treeOb && res.type === 'world' && res.t === t) res.tree = treeOb; // any hit shatters a window
  return res;
}

export function fireWeapon(a, origin, dir, muzzle) {
  const it = a.item; if (!it) return false;
  const w = WEAPONS[it.id]; if (!w) return false;
  if (a.fireCd > 0 || a.reloadT > 0) return false;
  if (w.melee) {
    a.fireCd = 1 / w.rate; a.swing = 1; sfx('swing', a.bot ? 0.3 : 0.5, a.pos);
    const h = castShot(origin, dir, w.range + (a.bot ? 0 : 2.5), a);
    if (h.type === 'actor') { damage(h.actor, w.dmg, a, false); }
    else if (h.type === 'build') { damagePiece(h.piece, 38); a.wood = Math.min(500, a.wood + 5); } /* 4 swings to break a build */
    else if (h.t < w.range + (a.bot ? 0 : 2.5)) { const breakable = (h.wall && !h.wall.dead && h.wall.hp > 0) || (h.tree && h.tree.tree && h.tree.tree.hp > 0);
      if (h.wall) damageWall(h.wall, 65); if (h.tree) damageTree(h.tree, 55); /* about 4 swings to bring down a wall */
      const gain = !breakable ? 0 : h.wall ? 5 : 10; if (gain) a.wood = Math.min(500, a.wood + gain); /* walls +5 wood, trees +10; wood only from things that break */
      G.fx.push({ kind: 'chip', pos: h.point, t: 0 }); if (!a.bot) sfx('build', 0.3);
      if (!a.bot && gain && !globalThis.HEADLESS) G.onHarvest?.(h.point, gain); }
    return true;
  }
  if (it.mag <= 0) { startReload(a); if (!a.bot) sfx('empty', 0.4); a.fireCd = 0.25; return false; }
  it.mag--; a.fireCd = 1 / w.rate;
  sfx(w.snd, a.bot ? 0.55 : 0.6, a.bot ? a.pos : null);
  G.fx.push({ kind: 'mflash', actor: a, id: it.id, t: 0 });
  const base = dmgOf(w, it.r);
  let spread = a.aiming ? w.aim : w.spread;
  if (!a.onGround) spread += 0.03; else if (Math.hypot(a.vel.x, a.vel.z) > 1) spread += 0.012;
  if (a.bot) spread += a.botSpread || 0;
  const n = w.pellets || 1; let landed = false; a.shots++;
  for (let i = 0; i < n; i++) {
    const d = dir.clone(); d.x += rand(-spread, spread); d.y += rand(-spread, spread) * 0.8; d.z += rand(-spread, spread); d.normalize();
    const h = castShot(origin, d, w.range, a);
    const falloff = it.id === 'shotgun' ? clamp(1.25 - h.t / 30, 0.35, 1) : 1;
    if (h.type === 'actor' && h.actor.alive && !h.actor.npc) { landed = true; a.longest = Math.max(a.longest, Math.hypot(h.actor.pos.x - a.pos.x, h.actor.pos.z - a.pos.z)); }
    if (h.type === 'actor') damage(h.actor, base * falloff * (h.head ? (it.id === 'sniper' ? 1.6 : 1.3) : 1), a, h.head); // headshots: x1.3 (sniper x1.6)
    else if (h.type === 'build') damagePiece(h.piece, base * falloff * (it.id === 'shotgun' ? 1.2 : 1));
    else if (h.tree) damageTree(h.tree, base * falloff * 0.25);
    else if (h.wall) damageWall(h.wall, base * falloff * 0.25); // bullets chip building walls slowly — the pickaxe is the real wall-breaker
    if (i < 3 && h.t < w.range) G.fx.push({ kind: 'tracer', a: muzzle.clone(), b: h.point, t: 0, mine: !a.bot });
    if (h.type !== 'actor' && h.t < w.range && i < 4) G.fx.push({ kind: 'puff', pos: h.point, t: 0 });
    if (h.type !== 'actor' && h.t < w.range) { /* a mark where it landed: never on glass, and laid flat on the wall or floor it hit */
      const ob = h.type === 'world' ? h.ob : null, onGlass = h.glass || (ob && ob.glass !== undefined && !h.wall && h.point.y >= (ob.gy0 ?? 0) - 0.03 && h.point.y <= (ob.gy1 ?? 99));
      let n = h.normal; if (!n && ob && ob.kind === 'seg') { const L = Math.hypot(ob.bx - ob.ax, ob.bz - ob.az) || 1; n = new THREE.Vector3(-(ob.bz - ob.az) / L, 0, (ob.bx - ob.ax) / L); if (n.dot(d) > 0) n.negate(); }
      else if (!n && ob && (ob.kind === 'slab' || ob.kind === 'poly')) n = new THREE.Vector3(0, d.y > 0 ? -1 : 1, 0);
      const at = ob && ob.kind === 'seg' && n ? h.point.clone().addScaledVector(n, ob.r || 0) : h.point; /* a wall's hit is on its centre line: bring the mark out to its face */
      if (!onGlass) bulletHole(at, d, n); }
  }
  if (landed) a.hits++;
  if (it.mag <= 0 && (a.ammo[it.id] || 0) > 0) startReload(a);
  return true;
}
export function startReload(a) {
  const it = a.item, w = it && WEAPONS[it.id];
  if (!w || w.melee || a.reloadT > 0 || it.mag >= w.mag || (a.ammo[it.id] || 0) <= 0) return;
  a.reloadT = w.reload * RARITY[Math.min(it.r ?? 0, 2)].rl;
}
export function tickWeapon(a, dt) {
  a.fireCd -= dt;
  if (a.reloadT > 0) {
    a.reloadT -= dt;
    if (a.reloadT <= 0) {
      const it = a.item, w = it && WEAPONS[it.id];
      if (w && !w.melee) { const need = w.mag - it.mag, got = Math.min(need, a.ammo[it.id] || 0); it.mag += got; a.ammo[it.id] -= got; }
      a.reloadT = 0;
    }
  }
}
// consumables: returns true while in use
export function tickUse(a, dt, holding) {
  const it = a.item; if (!it || !USES[it.id]) { a.useT = 0; return false; }
  const u = USES[it.id];
  const useful = u.heal ? a.hp < u.cap : a.shield < u.cap;
  if (!holding || !useful) { a.useT = 0; return false; }
  a.useT += dt;
  if (a.useT >= u.time) {
    if (u.regen) a.regen = Math.min(100, (a.regen || 0) + u.heal); else if (u.heal) a.hp = Math.min(u.cap, a.hp + u.heal); else a.shield = Math.min(u.cap, a.shield + u.shield);
    if (!a.bot) { sfx('heal', 0.5); if (it.id === 'bigtea') G.onStat?.('borg'); if (G.net) G.net.use(it.id); } // Frat Boy challenge: BORGs drunk; online: the server applies the heal too
    it.n--; if (it.n <= 0) a.slots[a.sel] = null; a.useT = 0;
  }
  return true;
}

// slow healing from food (Al's Burger): ticks health up until the amount is used or health is full
// ---- teams (online Duos and Squads) ----
// teammates can't hurt each other; while a teammate is still standing, running out of health knocks you down instead
// (you crawl and bleed out unless a teammate revives you); when nobody on a team is standing, the whole team is out
export const sameTeam = (a, b) => !!(a && b && a !== b && a.team && a.team === b.team);
const standingMate = t => G.actors.some(o => o !== t && o.alive && !o.down && sameTeam(o, t));
export const BLEED = 6; // health lost per second while knocked down (100 -> about 17 s)
export function revive(a) { if (!a.alive || !a.down) return; a.down = false; a.hp = 30; a.shield = 0; G.onRevive?.(a); }
export function tickRegen(a, dt) {
  if (a.down && a.alive) { a.hp -= BLEED * dt; if (a.hp <= 0) kill(a, a.lastHitBy || null, 'bled out'); return; }
  if (!a.regen || !a.alive) return;
  const amt = Math.min(a.regen, 7.5 * dt, 100 - a.hp); a.hp += amt; a.regen -= amt;
  if (a.hp >= 100 || a.regen < 0.01) a.regen = 0;
}
export function damage(t, amt, src, head, hpOnly = false) {
  if (!t.alive || amt <= 0 || t.npc === 'nice') return; // friendly NPCs can't be hurt
  amt = Math.round(amt);
  if (sameTeam(t, src)) return; // no friendly fire
  if (src && src.bot && !src.npc && t.bot && !t.npc) amt = Math.max(1, Math.round(amt * 0.39)); // bots go easy on each other: the kills are meant to be yours
  if (G.net && t.remote) { if (src === G.player) { G.net.hit(t, amt, head); G.onDamage?.(t, amt, src, head, t.shield > 0); } return; } // online: the server decides everyone else's health
  const s = hpOnly ? 0 : Math.min(t.shield, amt); t.shield -= s; t.hp -= amt - s; // the storm (hpOnly) goes straight to health
  t.lastHitBy = src; t.lastHitT = G.time; // taking damage no longer cancels healing
  if (src) src.dmgDone += amt;
  G.onDamage?.(t, amt, src, head, s > 0);
  if (t.hp <= 0) { if (t.team && !t.down && standingMate(t)) { t.down = true; t.hp = 100; t.shield = 0; t.regen = 0; t.downBy = src; G.onDown?.(t, src); return; } kill(t, src); }
}
export function kill(t, src, cause) {
  t.alive = false; t.hp = 0; t.down = false; t.state = 'dead'; t.model.visible = false; t.killer = src;
  const alive = G.actors.filter(a => a.alive && !a.npc).length; t.place = Math.min(100, alive + 1);
  if (src && src !== t) src.kills++;
  if (!t.npc) dropAll(t); // the boss drops only his special loot (see npcs.js)
  G.fx.push({ kind: 'poof', pos: t.pos.clone(), t: 0 });
  G.onKill?.(t, src, cause);
  if (t.team && !standingMate(t)) for (const o of G.actors) if (o.alive && o.down && sameTeam(o, t)) kill(o, o.downBy || src, 'team out'); // nobody left to revive them
}

// ---------------- loot ----------------
export const loot = { items: [], chests: [] };
export const SIMSTATE = {}; // filled below: the per-match containers a game server swaps between matches
let lootSeq = 0; // stable ids, so the game server and the browsers can name the same item or chest
export const lootGroup = new THREE.Group();
function weightedRarity(bias = 0, w = [70, 28, 2]) {
  let r = Math.random() * 100, i = 0; // gold (legendary) is very rare: 2% off the floor
  while (i < 2 && r > w[i]) { r -= w[i]; i++; }
  if (bias && i < 2 && (i === 0 || Math.random() < 0.3)) i++; // chests bump the tier up, but only sometimes all the way to gold
  return Math.min(2, i);
}
export function randomWeapon(bias = 0, w) {
  const id = pick(['smg', 'smg', 'smg', 'ar', 'ar', 'ar', 'ar', 'shotgun', 'shotgun', 'shotgun', 'sniper']);
  return { id, r: weightedRarity(bias, w), mag: WEAPONS[id].mag };
}
function randomUse() { const id = pick(['bandage', 'bowl', 'bowl', 'tea', 'tea', 'tea', 'tea', 'bigtea', 'bigtea', 'bigtea', 'grenade', 'grenade']); return { id, n: (USES[id] || THROWS[id]).pick }; }
// a big blue party cup: tapered, ribbed, with a white rolled rim (the shield drink)
// the Athlete Scooter of Death: black deck with red flames-stripe, chunky wheels, tall red stem and handlebar
// a generic red/white/black high-top basketball sneaker (no logos)
export function sneakerMesh(s = 1) {
  const g = new THREE.Group(), red = toon(0xd32f2f), wht = toon(0xf5f5f2), blk = toon(0x1c1c1f);
  const b = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, d * s), mat); o.position.set(x * s, y * s, z * s); g.add(o); return o; };
  b(0.2, 0.06, 0.36, wht, 0, 0.03, -0.03);            // midsole
  b(0.21, 0.025, 0.37, blk, 0, 0.005, -0.03);         // outsole
  b(0.18, 0.09, 0.3, wht, 0, 0.1, -0.05);             // white toe box / vamp
  b(0.19, 0.2, 0.15, red, 0, 0.18, 0.06);             // red high-top collar
  b(0.185, 0.06, 0.12, blk, 0, 0.12, -0.12);          // black toe overlay
  b(0.02, 0.1, 0.16, blk, 0.096, 0.15, 0.02); b(0.02, 0.1, 0.16, blk, -0.096, 0.15, 0.02); // side panels
  b(0.12, 0.02, 0.14, wht, 0, 0.15, -0.08);           // laces
  return g;
}
export function scooterMesh(s = 1) {
  const g = new THREE.Group(), red = toon(0xe53935), blk = toon(0x1e1e22), chrome = toon(0xcfd8dc, { metalness: 0.6, roughness: 0.3 });
  const m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x * s, y * s, z * s); g.add(o); return o; };
  m(new THREE.BoxGeometry(0.34 * s, 0.07 * s, 1.05 * s), blk, 0, 0.16, 0);
  m(new THREE.BoxGeometry(0.1 * s, 0.075 * s, 0.9 * s), red, 0, 0.165, 0.02);
  for (const z of [-0.5, 0.52]) { const w = m(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.09 * s, 14), toon(0x111111), 0, 0.12, z); w.rotation.z = Math.PI / 2;
    const hub = m(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.1 * s, 8), red, 0, 0.12, z); hub.rotation.z = Math.PI / 2; }
  const stem = m(new THREE.CylinderGeometry(0.035 * s, 0.04 * s, 0.95 * s, 8), red, 0, 0.62, -0.5); stem.rotation.x = -0.12;
  const bar = m(new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.6 * s, 8), chrome, 0, 1.08, -0.56); bar.rotation.z = Math.PI / 2;
  for (const x of [-0.3, 0.3]) { const gr = m(new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 0.13 * s, 8), blk, x, 1.08, -0.56); gr.rotation.z = Math.PI / 2; }
  return g;
}
// a purple bowl (heals 25 health): rounded purple bowl with a lighter rim
function purpleBowl(s = 1) {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.3 * s, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(0x7b3fb5, { side: THREE.DoubleSide })); bowl.position.y = 0.3 * s; g.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3 * s, 0.025 * s, 6, 24), toon(0xb48be0)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.3 * s; g.add(rim);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.28 * s, 18), toon(0x4a1f6e)); top.rotation.x = -Math.PI / 2; top.position.y = 0.27 * s; g.add(top);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.14 * s, 0.05 * s, 14), toon(0x5e2c8f)); foot.position.y = 0.025 * s; g.add(foot);
  return g;
}
// Al's Burger: sesame bun, patty, cheese, lettuce, tomato
function burgerMesh(s = 1) {
  const g = new THREE.Group();
  const layer = (r, h, y, c, seg = 18) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * s, r * s, h * s, seg), toon(c)); m.position.y = y * s; g.add(m); return m; };
  layer(0.27, 0.07, 0.035, 0xd9953f);                 // bottom bun
  layer(0.29, 0.07, 0.105, 0x6b3b22);                 // patty
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.02 * s, 0.5 * s), toon(0xf6c33b)); ch.position.y = 0.15 * s; ch.rotation.y = 0.4; g.add(ch); // cheese
  layer(0.3, 0.025, 0.175, 0x6fbf3f, 10);             // lettuce
  layer(0.25, 0.03, 0.2, 0xd8432f);                    // tomato
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.28 * s, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(0xdc9a45)); top.scale.y = 0.6; top.position.y = 0.215 * s; g.add(top);
  for (let k = 0; k < 9; k++) { const a2 = k * 2.4, r = 0.08 + (k % 3) * 0.05; const seed = new THREE.Mesh(new THREE.SphereGeometry(0.015 * s, 5, 4), toon(0xfff2cc)); seed.scale.set(1.6, 0.7, 1); seed.position.set(Math.cos(a2) * r * s, (0.215 + 0.168 * Math.sqrt(1 - (r / 0.28) ** 2) * 0.98) * s, Math.sin(a2) * r * s); g.add(seed); }
  return g;
}
// BORG: a frosted white plastic gallon jug, the bottom half full of blue drink, blue marker stripes on the side, a handle
function borgMesh(s = 1) {
  const g = new THREE.Group();
  const jug = new THREE.MeshStandardMaterial({ color: 0xeef3f7, transparent: true, opacity: 0.62, roughness: 0.35, depthWrite: false }), liq = toon(0x3aa6d6);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 0.58 * s, 0.34 * s, 2, 2, 2), jug); body.position.y = 0.29 * s; g.add(body);
  const fill = new THREE.Mesh(new THREE.BoxGeometry(0.4 * s, 0.27 * s, 0.32 * s), liq); fill.position.y = 0.14 * s; g.add(fill);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * s, 0.2 * s, 0.12 * s, 4, 1), jug); sh.rotation.y = Math.PI / 4; sh.position.y = 0.64 * s; sh.scale.set(1, 1, 0.8); g.add(sh);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.08 * s, 12), jug); neck.position.y = 0.74 * s; g.add(neck);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * s, 0.065 * s, 0.05 * s, 12), toon(0xf4f6f8)); cap.position.y = 0.8 * s; g.add(cap);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09 * s, 0.025 * s, 6, 12, Math.PI), jug); handle.position.set(0.13 * s, 0.56 * s, 0); handle.rotation.z = -Math.PI / 2 + 0.3; g.add(handle);
  const stripe = toon(0x4b7fd6); for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.012 * s, 0.03 * s, 0.22 * s), stripe); st.position.set(0.212 * s, (0.36 + k * 0.06) * s, 0.02 * s); st.rotation.x = 0.25; g.add(st); }
  return g;
}
function blueCup(s = 1) {
  const g = new THREE.Group(), blue = toon(0x2f7fd8), inner = toon(0xf4f6f8);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.17 * s, 0.5 * s, 16, 1, true), toon(0x2f7fd8, { side: THREE.DoubleSide })); g.add(body);
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.17 * s, 16), blue); base.rotation.x = Math.PI / 2; base.position.y = -0.25 * s; g.add(base);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24 * s, 0.022 * s, 6, 20), inner); rim.rotation.x = Math.PI / 2; rim.position.y = 0.25 * s; g.add(rim);
  const drink = new THREE.Mesh(new THREE.CircleGeometry(0.22 * s, 16), toon(0x9fd3ff)); drink.rotation.x = -Math.PI / 2; drink.position.y = 0.2 * s; g.add(drink);
  for (const y of [-0.12, 0.02]) { const rib = new THREE.Mesh(new THREE.TorusGeometry((0.205 + y * 0.14) * s, 0.008 * s, 4, 20), toon(0x2468b8)); rib.rotation.x = Math.PI / 2; rib.position.y = y * s; g.add(rib); }
  return g;
}
// just the item's own model (no ground ring or light beam): used for drops and for the pictures on the Items page
export function itemModel(it) {
  let m;
  if (it.kind === 'ammo') { // the inventory's ammo picture made solid: upright cartridges in the ammo type's colour with copper tips, on a little dark tray
    m = new THREE.Group(); const [, col, nb] = AMMO_KIND[it.id] || ['', 0xe8b640, 2], shell = it.id === 'shotgun', caseM = toon(col), tipM = toon(0xc9893a), rimM = toon(0x8a6a2a);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.2 + nb * 0.16, 0.06, 0.24), toon(0x2b2e33)); tray.position.y = -0.2; m.add(tray);
    for (let i = 0; i < nb; i++) { const x = (i - (nb - 1) / 2) * 0.16;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 14), caseM); c.position.set(x, -0.02, 0); m.add(c);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), rimM); rim.position.set(x, -0.16, 0); m.add(rim);
      const tip = shell ? new THREE.Mesh(new THREE.CylinderGeometry(0.057, 0.057, 0.08, 14), rimM) : new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 14), tipM); tip.position.set(x, shell ? 0.17 : 0.21, 0); m.add(tip); }
    m.position.y = 0.05; }
  else if (it.kind === 'wood') m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.35), toon(0xc8955b));
  else if (THROWS[it.id]) { // a proper frag grenade: ribbed olive body, steel fuse cap, spoon lever and pull ring
    m = new THREE.Group(); const ol = toon(0x55703a), st = new THREE.MeshStandardMaterial({ color: 0xb8bec4, metalness: 0.6, roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), ol); body.scale.set(1, 1.15, 1); m.add(body);
    for (let k = -1; k <= 1; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2 * Math.cos(k * 0.45) + 0.005, 0.014, 6, 24), toon(0x46602e)); r.rotation.x = Math.PI / 2; r.position.y = Math.sin(k * 0.45) * 0.23; m.add(r); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 14), st); cap.position.y = 0.26; m.add(cap);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.03), st); lever.position.set(0.12, 0.17, 0); lever.rotation.z = -0.35; m.add(lever);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 18), st); ring.position.set(-0.1, 0.3, 0); ring.rotation.y = Math.PI / 2; m.add(ring); }
  else if (it.id === 'jordans') { m = new THREE.Group(); for (const s of [-1, 1]) { const k = sneakerMesh(1.6); k.position.set(s * 0.22, -0.3, 0); k.rotation.y = s * 0.2; m.add(k); } }
  else if (SPECIALS[it.id]) { m = scooterMesh(1.1); m.position.y = -0.3; }
  else if (it.id === 'bowl') { m = purpleBowl(1.1); m.position.y = -0.2; }
  else if (it.id === 'bandage') { m = burgerMesh(1.2); m.position.y = -0.25; }
  else if (it.id === 'bigtea') { m = borgMesh(1.25); m.position.y = -0.15; }
  else if (it.id.includes('tea')) m = blueCup(1);
  else if (USES[it.id]) { m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.35), toon(USES[it.id].color)); }
  else { m = gunMesh(it.id, it.r); m.rotation.y = Math.PI / 2; m.scale.setScalar(1.3); }
  return m;
}
function itemMesh(it) {
  if (globalThis.HEADLESS) { const g = headlessModel(); g.userData.it = it; return g; }
  const g = new THREE.Group(), m = itemModel(it);
  m.position.y = 0.5; if (!it.kind) { const gun = !!WEAPONS[it.id]; m.scale.multiplyScalar(gun ? 1.45 : 1.45 * 0.75); m.position.y = gun ? 0.62 : 0.5; } /* everything but guns sits a quarter smaller */ g.add(m); // the same model as the item pictures, shown bigger so it reads like its icon
  const col = it.kind ? 0xffffff : new THREE.Color(RARITY[it.r ?? 0].c).getHex();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 20), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
  const r = it.r ?? 0;
  if (!it.kind && r >= 1) {
    if (r === 2) { /* gold: no beam or cone at all, a bright glow that hugs the ground round the gun */
      let tex = null; try { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,176,70,1)'); gr.addColorStop(0.45, 'rgba(255,138,30,.55)'); gr.addColorStop(1, 'rgba(255,138,30,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); tex = new THREE.CanvasTexture(c); } catch (e) { }
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.add(disc);
      const hg = new THREE.Group(), halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff8a1e, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.y = 0.4; hg.add(halo); hg.position.y = 0.2; g.add(hg);   /* a low, squashed glow: never above knee height */
      g.userData.pulse = [disc, hg]; g.userData.pulseK = 1.4;
    } else {
      const special = r >= 3, H = special ? 18 : 3; /* Special (red) loot throws a tall, bright column of light you can spot from far off */
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(special ? 0.25 : 0.05, special ? 0.6 : 0.25, H, 10, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: special ? 0.55 : 0.25, depthWrite: false, blending: special ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide }));
      beam.position.y = H / 2; g.add(beam);
      if (special) {
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, H, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd0d0, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); core.position.y = H / 2; g.add(core);
        const halo = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.y = 0.6; g.add(halo);
        g.userData.pulse = [beam, halo]; g.userData.pulseK = 1;
      }
    }
  }
  return g;
}
export function dropItem(it, x, y, z) {
  const mesh = itemMesh(it); mesh.position.set(x, y, z); lootGroup.add(mesh);
  const e = { id: ++lootSeq, it, pos: mesh.position, mesh, spin: rand(0, 6), indoor: y > 0.3 || insideBuilding(x, z) }; loot.items.push(e); return e;
}
export function removeItem(e) { lootGroup.remove(e.mesh); const i = loot.items.indexOf(e); if (i >= 0) loot.items.splice(i, 1); }
function scatter(a, it, i, n) { const ang = i / Math.max(1, n) * Math.PI * 2; dropItem(it, a.pos.x + Math.cos(ang) * 1.4, a.pos.y, a.pos.z + Math.sin(ang) * 1.4); }
function dropAll(a) {
  const list = [];
  for (let i = 1; i < 6; i++) if (a.slots[i]) list.push(a.slots[i]);
  if (a.wood > 0) list.push({ kind: 'wood', n: a.wood });
  for (const [id, n] of Object.entries(a.ammo || {})) if (n > 0) list.push({ kind: 'ammo', id, n }); // every bit of ammo they carried
  if (a.ammo) for (const id in a.ammo) a.ammo[id] = 0;
  list.forEach((it, i) => scatter(a, it, i, list.length));
  a.slots = [{ id: 'pickaxe', r: 0 }, null, null, null, null, null];
}
// chests: crisp toon boxes with painted planks, gold banding and corner caps, a dark outline shell like the characters,
// and a soft glow on the ground under them (no see-through sphere round the chest, which flickered and blurred it)
const chestTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#9a5f2c'; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 4; i++) { const y = i * 32; x.fillStyle = ['#a8682f', '#93592a', '#a06330', '#8c5527'][i]; x.fillRect(0, y + 2, 256, 28);
    x.fillStyle = 'rgba(255,220,170,.18)'; x.fillRect(0, y + 3, 256, 3); x.fillStyle = 'rgba(40,20,5,.55)'; x.fillRect(0, y + 29, 256, 3);
    for (let k = 0; k < 6; k++) { x.strokeStyle = 'rgba(70,35,10,.35)'; x.lineWidth = 1.5; x.beginPath(); const gx = (k * 47 + i * 29) % 256; x.moveTo(gx, y + 9); x.bezierCurveTo(gx + 20, y + 6, gx + 30, y + 18, gx + 55, y + 15); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const chestMats = { wood: new THREE.MeshStandardMaterial({ color: 0x8d5a2b, roughness: 0.8, emissive: 0x6b3510, emissiveIntensity: 0.4 }), /* plain brown with a soft orange glow */ gold: new THREE.MeshStandardMaterial({ color: 0xf2c14e, roughness: 0.35, metalness: 0.55, emissive: 0x8a4512, emissiveIntensity: 0.45 }),
  halo: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(255,150,55,.38)'); gr.addColorStop(.5, 'rgba(255,125,40,.12)'); gr.addColorStop(1, 'rgba(255,110,30,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); })(),
  dark: new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.9 }),
  glow: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,85,.6)'); gr.addColorStop(.45, 'rgba(255,135,50,.22)'); gr.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }); })(),
  spark: new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) };
function chestMesh() {
  if (globalThis.HEADLESS) return headlessModel();
  const g = new THREE.Group(), box = (w, h, d, m, x, y, z, parent = g, line = true) => { const me = new THREE.Mesh(cgeo(`cb${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m); me.position.set(x, y, z); me.castShadow = true; parent.add(me);
    if (line) { const o = new THREE.Mesh(me.geometry, OUTLINE); o.scale.set(1 + 0.05 / w, 1 + 0.05 / h, 1 + 0.05 / d); me.add(o); } return me; };
  box(1.1, 0.58, 0.7, chestMats.wood, 0, 0.29, 0);
  box(1.0, 0.04, 0.6, chestMats.dark, 0, 0.585, 0, g, false); // the dark inside, seen when the lid lifts
  const lid = new THREE.Group(); lid.position.set(0, 0.58, 0.35); g.add(lid);
  box(1.12, 0.26, 0.72, chestMats.wood, 0, 0.13, -0.36, lid);
  for (const x of [-0.42, 0.42]) { box(0.1, 0.6, 0.74, chestMats.gold, x, 0.29, 0, g, false); box(0.1, 0.28, 0.76, chestMats.gold, x, 0.13, -0.36, lid, false); } // gold bands, body and lid
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.14, 0.14, 0.14, chestMats.gold, sx * 0.52, 0.07, sz * 0.32, g, false); // corner caps
  box(0.18, 0.22, 0.06, chestMats.gold, 0, -0.02, -0.73, lid, false); // the latch hangs from the lid
  const glow = new THREE.Mesh(cgeo('chestGlow', () => new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2)), chestMats.glow); glow.position.y = 0.03; glow.renderOrder = 2; g.add(glow);
  const sparks = []; for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(cgeo('chestSpark', () => new THREE.OctahedronGeometry(0.045)), chestMats.spark); sp.userData.ph = i * 1.3; g.add(sp); sparks.push(sp); }
  const halo = new THREE.Sprite(chestMats.halo); halo.scale.set(2.6, 2.0, 1); halo.position.y = 0.55; g.add(halo);
  g.userData = { lid, glow, sparks, halo };
  return g;
}
export function placeChest(id, x, y, z, yaw) { const mesh = chestMesh(); mesh.position.set(x, y, z); mesh.rotation.y = yaw; lootGroup.add(mesh); const c = { id, pos: mesh.position, mesh, open: false, yaw, botOk: true, indoor: y > 0.3 || insideBuilding(x, z) }; loot.chests.push(c); return c; }
export function openChest(c, by) {
  if (c.open) return;
  if (G.net) { if (by === G.player) G.net.chest(c); return; } // online: the server opens it and sends what falls out
  c.open = true; c.openT = 0;
  const gun = randomWeapon(1), am = AMMO_KIND[gun.id];
  const it = [gun, ...(am ? [{ kind: 'ammo', id: gun.id, n: am[3] }] : []), ...(Math.random() < 0.4 ? [randomUse()] : []), { kind: 'wood', n: 30 }]; // the gun comes with its own ammo; a heal/shield only sometimes
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), n = it.length;
  it.forEach((q, i) => { const off = (i - (n - 1) / 2) * 1.0, e = dropItem(q, c.pos.x + fx * 1.5 + off * fz, c.pos.y, c.pos.z + fz * 1.5 - off * fx);
    e.fly = { fx: c.pos.x, fy: c.pos.y + 0.55, fz: c.pos.z, tx: e.pos.x, ty: e.pos.y, tz: e.pos.z, t: -0.12 - i * 0.09 }; e.pos.set(c.pos.x, c.pos.y + 0.55, c.pos.z); e.mesh.scale.setScalar(0.01); }); // they burst out of the chest one after another
  sfx('chest', 0.5, c.pos);
}
export function spawnLoot(map) {
  lootGroup.clear(); loot.items.length = 0; loot.chests.length = 0;
  if (!lootGroup.parent) G.scene.add(lootGroup);
  const b = map.bounds;
  const free = (x, z) => x > b[0] + 2 && x < b[2] - 2 && z > b[1] + 2 && z < b[3] - 2 && inPlay(x, z) && !insideBuilding(x, z) && !nearTree(x, z);
  const addChest = (x, y, z, yaw, botOk = true) => {
    const mesh = chestMesh(); mesh.position.set(x, y, z); mesh.rotation.y = yaw; lootGroup.add(mesh);
    loot.chests.push({ id: ++lootSeq, pos: mesh.position, mesh, open: false, yaw, botOk, indoor: y > 0.3 || insideBuilding(x, z) });
  };
  // chests beside building walls
  const polys = [...W.footprints, ...W.polys.filter(p => p.y0 === 0 && p.h > 3.5)];
  let made = 0, tries = 0;
  while (made < 70 && tries++ < 3000) {
    const ob = pick(polys), P = ob.p, i = randi(0, P.length - 1), j = (i + 1) % P.length;
    const ex = P[j][0] - P[i][0], ez = P[j][1] - P[i][1], L = Math.hypot(ex, ez); if (L < 5) continue;
    let nx = ez / L, nz = -ex / L; const mx = (P[i][0] + P[j][0]) / 2, mz = (P[i][1] + P[j][1]) / 2;
    if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, P)) { nx = -nx; nz = -nz; }
    const x = mx + nx * 1.1, z = mz + nz * 1.1;
    if (!free(x, z) || loot.chests.some(c => Math.hypot(c.pos.x - x, c.pos.z - z) < 18)) continue;
    addChest(x, 0, z, Math.atan2(-nx, -nz)); made++;
  }
  // rooftop chests (build up to reach them)
  for (let k = 0; k < 14; k++) {
    const ob = pick(polys); let cx = 0, cz = 0; ob.p.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= ob.p.length; cz /= ob.p.length;
    if (pointInPoly(cx, cz, ob.p) && ob.h < 20) addChest(cx, ob.h, cz, rand(0, 6), false);
  }
  // chests and floor loot inside rooms (every floor)
  for (const sp of W.spots) if (sp.chest) { const [cx, cz] = chestSpot(sp); addChest(cx, sp.y, cz, rand(0, 6.28), false); } // every other house room
  // the Study Center: one chest at each of its loot spots
  for (const sp of W.spots) if (!sp.chest && sp.bid && sp.bid.lm === 'battle') { const a = rand(0, 6.28); addChest(sp.x + Math.cos(a) * 1.2, sp.y, sp.z + Math.sin(a) * 1.2, rand(0, 6.28), false); }
  // Fortnite-style: chest spawn points in the rooms of every building, each with about a 50% chance; every building gets
  // at least two (in different rooms, on different floors where it has them), at most seven
  // a chest goes a little off the spot, but only where its whole footprint is well inside the building (never into a wall)
  function chestSpot(sp) { const P = sp.bid && sp.bid.p; if (!P) return [sp.x, sp.z]; const a0 = rand(0, 6.28);
    for (let k = 0; k < 8; k++) { const a = a0 + k * 0.785, x = sp.x + Math.cos(a) * 1.3, z = sp.z + Math.sin(a) * 1.3;
      if ([[0, 0], [1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]].every(([dx, dz]) => pointInPoly(x + dx, z + dz, P))) return [x, z]; }
    return [sp.x, sp.z]; }
  if (W.kenan && W.kenan.ux !== undefined) for (const u of [-25, 0, 25]) addChest(W.kenan.x + W.kenan.ux * u, 0, W.kenan.z + W.kenan.uz * u, Math.atan2(W.kenan.ux, W.kenan.uz), true); // three chests on Kenan's field: both 25-yard lines and midfield
  const byB = new Map(); for (const sp of W.spots) if (!sp.chest && !(sp.bid && sp.bid.lm === 'battle')) { const k = sp.bid || sp; (byB.get(k) || byB.set(k, []).get(k)).push(sp); }
  const rest = [];
  for (const list of byB.values()) { list.sort(() => Math.random() - 0.5); list.sort((p, q) => (p.level || 0) - (q.level || 0) === 0 ? 0 : Math.random() - 0.5);
    let n = 0; const cap = Math.max(1, Math.round(list.length / 4)); for (const sp of list) { const want = n < cap; /* one chest for every four rooms (at least one), spread over the floors */
      if (want && !loot.chests.some(c => Math.abs(c.pos.y - sp.y) < 2 && Math.hypot(c.pos.x - sp.x, c.pos.z - sp.z) < 4)) { const [cx, cz] = chestSpot(sp); addChest(cx, sp.y, cz, rand(0, 6.28), false); n++; } else rest.push(sp); } }
  const spots = rest.sort(() => Math.random() - 0.5);
  spots.slice(0, 200).forEach(sp => { const a = rand(0, 6.28), q = Math.random(); dropItem(q < 0.33 ? randomWeapon() : randomUse(), sp.x + Math.cos(a) * 1.2, sp.y, sp.z + Math.sin(a) * 1.2); });
  for (const c of W.fixedChests || []) addChest(c.x, c.y, c.z, c.yaw, false);
  // a random Gold gun always sits on top of the Old Well
  if (W.wellTop) { const id = pick(['ar', 'shotgun', 'smg', 'sniper']); dropItem({ id, r: 2, mag: WEAPONS[id].mag }, W.wellTop.x, W.wellTop.y, W.wellTop.z); }
  // landmark loot
  for (const p of map.pois) {
    for (let k = 0; k < 3; k++) { const a = rand(0, 6.28), r = rand(7, 13); const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (free(x, z)) addChest(x, 0, z, rand(0, 6)); }
  }
  // floor loot along paths and streets
  const paths = map.roads.filter(r => r.p.length > 1);
  // exactly one Athlete Scooter of Death per match, at a random spot anywhere outside buildings
  for (let k = 0; k < 2000; k++) {
    const x = rand(b[0] + 40, b[2] - 40), z = rand(b[1] + 40, b[3] - 40);
    if (free(x, z) && !W.polys.some(o => o.y0 === 0 && o.h > 0.5 && x > o.x0 - 1 && x < o.x1 + 1 && z > o.z0 - 1 && z < o.z1 + 1 && pointInPoly(x, z, o.p))) { dropItem({ id: 'scooter', r: 3 }, x, 0, z); loot.scooterAt = [x, z]; break; }
  }
  // and exactly one pair of Air Jordans, also somewhere outside, away from the scooter
  for (let k = 0; k < 2000; k++) {
    const x = rand(b[0] + 40, b[2] - 40), z = rand(b[1] + 40, b[3] - 40);
    if (loot.scooterAt && Math.hypot(x - loot.scooterAt[0], z - loot.scooterAt[1]) < 120) continue;
    if (free(x, z) && !W.polys.some(o => o.y0 === 0 && o.h > 0.5 && x > o.x0 - 1 && x < o.x1 + 1 && z > o.z0 - 1 && z < o.z1 + 1 && pointInPoly(x, z, o.p))) { dropItem({ id: 'jordans', r: 3 }, x, 0, z); loot.jordansAt = [x, z]; break; }
  }
  let fl = 0; tries = 0;
  // lots of outdoor ground loot, but mostly basic stuff: common guns, small heals/shields, ammo
  while (fl < 220 && tries++ < 6000) {
    const r = pick(paths), i = randi(0, r.p.length - 2), t = Math.random();
    const x = r.p[i][0] + (r.p[i + 1][0] - r.p[i][0]) * t + rand(-1.5, 1.5), z = r.p[i][1] + (r.p[i + 1][1] - r.p[i][1]) * t + rand(-1.5, 1.5);
    if (!free(x, z)) continue;
    if (loot.items.some(e => Math.abs(e.pos.x - x) < 6 && Math.abs(e.pos.z - z) < 6)) continue;
    const q = Math.random(), sm = pick(['bandage', 'tea', 'grenade', 'grenade']); /* fewer heals lying out in the open */
    const it = q < 0.5 ? randomWeapon(0, [86, 13, 1]) : { id: sm, n: (USES[sm] || THROWS[sm]).pick };
    dropItem(it, x, 0, z); fl++;
  }
  // open fields and courts: a chest near the middle of every sports field and court (two on the biggest), some on big lawns,
  // and loose loot scattered across the grass, not just along the paths
  const solidAt = (x, z) => W.polys.some(o => o.y0 === 0 && o.h > 0.5 && x > o.x0 - 1 && x < o.x1 + 1 && z > o.z0 - 1 && z < o.z1 + 1 && pointInPoly(x, z, o.p));
  const areaOf = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); };
  const opens = (map.areas || []).filter(a => (a.k === 'pitch' || a.k === 'grass') && a.p && a.p.length > 2).map(a => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0; for (const [x, z] of a.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); cx += x; cz += z; }
    return { p: a.p, pitch: a.k === 'pitch', A: areaOf(a.p), x0, x1, z0, z1, cx: cx / a.p.length, cz: cz / a.p.length }; });
  const okSpot = (o, x, z) => pointInPoly(x, z, o.p) && free(x, z) && !solidAt(x, z);
  let courtN = 0; const courts = opens.filter(o => o.pitch && o.A < 1000).sort(() => Math.random() - 0.5); /* courts: every other one, at random */
  for (const o of courts) o.courtChest = courtN++ % 2 === 0;
  for (const o of opens) {
    if (o.pitch && o.A < 1000) { if (o.courtChest) for (let k = 0; k < 30; k++) { const x = rand(o.x0, o.x1), z = rand(o.z0, o.z1); /* anywhere on the court */
      if (okSpot(o, x, z) && !loot.chests.some(e => Math.hypot(e.pos.x - x, e.pos.z - z) < 8)) { addChest(x, 0, z, rand(0, 6.28), true); break; } } continue; }
    const want = o.pitch ? (o.A > 12000 ? 2 : 1) : (o.A > 2500 && Math.random() < 0.6 ? 1 : 0);
    for (let c = 0; c < want; c++) for (let k = 0; k < 40; k++) {
      const spread = Math.min(o.x1 - o.x0, o.z1 - o.z0) * (k < 10 ? 0.12 : 0.35), x = o.cx + rand(-spread, spread) + (want > 1 ? (c ? 1 : -1) * (o.x1 - o.x0) * 0.2 : 0), z = o.cz + rand(-spread, spread);
      if (!okSpot(o, x, z) || loot.chests.some(e => Math.hypot(e.pos.x - x, e.pos.z - z) < 14)) continue;
      addChest(x, 0, z, rand(0, 6.28), true); break;
    }
  }
  let og = 0;
  for (const o of opens) {
    if (o.A < 300) continue;
    const n = Math.min(5, Math.round(o.A / 1400 * rand(0.7, 1.3))); /* a sprinkling, not a carpet */
    for (let i = 0; i < n && og < 110; i++) for (let k = 0; k < 20; k++) {
      const x = rand(o.x0, o.x1), z = rand(o.z0, o.z1);
      if (!okSpot(o, x, z) || loot.items.some(e => Math.abs(e.pos.x - x) < 5 && Math.abs(e.pos.z - z) < 5)) continue;
      const q = Math.random(), sm = pick(['bandage', 'tea', 'grenade', 'grenade']);
      dropItem(q < 0.55 ? randomWeapon(0, [80, 18, 2]) : { id: sm, n: (USES[sm] || THROWS[sm]).pick }, x, 0, z); og++; break;
    }
  }
  if (W.bellTop) dropItem({ id: 'sniper', r: 1, mag: WEAPONS.sniper.mag }, W.bellTop.x + 1.6, W.bellTop.y, W.bellTop.z + 1.6); // a Rare (blue) sniper always waits on top of the Bell Tower (online too)
}
function nearTree(x, z) { return W.circles.some(c => Math.abs(c.x - x) < 1.5 && Math.abs(c.z - z) < 1.5); }

// give an item to an actor. returns true if taken
export function takeItem(a, e) { const id = e.id, ok = takeItemLocal(a, e); if (ok && G.net && a === G.player) G.net.take(id); return ok; }
function takeItemLocal(a, e) {
  const it = e.it;
  if (it.kind === 'ammo') { a.ammo[it.id] = (a.ammo[it.id] || 0) + it.n; removeItem(e); return true; }
  if (it.kind === 'wood') { const room = 500 - a.wood; const n = Math.min(room, it.n); if (n <= 0) return false; a.wood += n; it.n -= n; if (it.n <= 0) removeItem(e); return true; }
  const U = USES[it.id] || THROWS[it.id];
  if (U) {
    const st = a.slots.find(s => s && s.id === it.id && s.n < U.stack);
    if (st) { const n = Math.min(U.stack - st.n, it.n); st.n += n; it.n -= n; if (it.n <= 0) removeItem(e); return true; }
  }
  // players may carry as many of one kind of gun as they like (four ARs is fine); bots still keep one of each kind
  const kind = id => id === 'dukear' ? 'ar' : id;
  let slot = -1;
  if (WEAPONS[it.id] && a.bot) { slot = a.slots.findIndex((s, i) => i > 0 && s && WEAPONS[s.id] && kind(s.id) === kind(it.id)); if (slot > 0) dropItem(a.slots[slot], a.pos.x, a.pos.y, a.pos.z); }
  if (slot < 0 && a.slots.some((s, i) => i > 0 && !s)) {
    // still building a loadout: AR → 1, shotgun → 2, SMG → 3, sniper → 4, heals → 5 (if that slot is free)
    const pref = { ar: 1, shotgun: 2, smg: 3, sniper: 4 }[kind(it.id)] || (USES[it.id] ? 5 : 0);
    slot = pref && !a.slots[pref] ? pref : a.slots.findIndex((s, i) => i > 0 && !s);
  }
  if (slot < 0) {
    if (a.bot) return false;
    slot = a.sel > 0 ? a.sel : 1; // full: swap with the held item, as usual
    const old = a.slots[slot]; dropItem(old, a.pos.x, a.pos.y, a.pos.z);
  }
  a.slots[slot] = { ...it };
  if (WEAPONS[it.id] && !WEAPONS[it.id].melee) a.ammo[it.id] = Math.max(a.ammo[it.id] || 0, WEAPONS[it.id].ammo); // every gun comes with a full reserve
  removeItem(e); return true;
}
export function updateLoot(dt) {
  { const k = 0.5 + Math.sin(G.time * 2.4) * 0.18; chestMats.wood.emissiveIntensity = k; chestMats.gold.emissiveIntensity = k + 0.15; } // a slow golden breathing glow
  for (let i = loot.chests.length - 1; i >= 0; i--) { const c = loot.chests[i]; if (c.open && c.openT > 6.5) { lootGroup.remove(c.mesh); loot.chests.splice(i, 1); } }
  for (const e of loot.items) { if (e.fly) { const f = e.fly; f.t += dt; const k = Math.max(0, Math.min(1, f.t / 0.55)), ke = 1 - (1 - k) ** 3; // arc out, land with a little squash
      const hop = f.t > 0.55 ? Math.max(0, Math.sin(Math.min(1, (f.t - 0.55) / 0.22) * Math.PI)) * 0.3 : 0; /* one small bounce after landing */
      e.pos.set(f.fx + (f.tx - f.fx) * ke, f.fy + (f.ty - f.fy) * ke + Math.sin(k * Math.PI) * 1.6 + hop, f.fz + (f.tz - f.fz) * ke);
      const land = f.t > 0.55 && f.t < 0.62 ? 1 - (f.t - 0.55) / 0.07 : 0; /* squash on touchdown */
      const sc = f.t < 0 ? 0.01 : k < 1 ? 0.35 + 0.65 * Math.min(1, k * 1.6) : 1; e.mesh.scale.set(sc * (1 + land * 0.25), sc * (1 - land * 0.25), sc * (1 + land * 0.25)); if (f.t > 0.8) { e.mesh.scale.setScalar(1); e.fly = null; } }
    e.spin += dt; e.mesh.children[0].rotation.y = e.spin; e.mesh.children[0].position.y = 0.5 + Math.sin(e.spin * 2) * 0.08;
    const pu = e.mesh.userData.pulse; if (pu) { const k = 0.75 + Math.sin(G.time * 5) * 0.25; pu[0].material.opacity = (0.45 + k * 0.25) * (e.mesh.userData.pulseK || 1); pu[1].scale.setScalar(0.85 + k * 0.4); } }
  for (const c of loot.chests) {
    const ud = c.mesh.userData;
    if (c.open) { c.openT += dt; const k = Math.min(1, c.openT / 0.4), back = 1 + 0.12 * Math.sin(Math.min(1, c.openT / 0.6) * Math.PI); // lid swings up with a little overshoot, then settles
      ud.lid.rotation.x = 1.75 * (1 - (1 - k) ** 3) * (c.openT < 0.6 ? back : 1);
      ud.glow.material = ud.glow.material; const gl = Math.max(0, 1 - c.openT / 0.9); ud.glow.scale.setScalar(1 + (1 - gl) * 0.8); ud.glow.visible = gl > 0.01; if (ud.glow.visible) { if (!ud.glowOwn) { ud.glow.material = ud.glow.material.clone(); ud.glowOwn = true; } ud.glow.material.opacity = gl; }
      if (!ud.burst && c.openT < 0.7) { /* a burst of golden light: a column shooting up out of the chest and a ring rushing out along the ground */
        const M = o => new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 1, 14, 1, true), M(0.7)), ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 36), M(0.8));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ud.burst = [col, ring]; c.mesh.add(col, ring); }
      if (ud.burst) { const [col, ring] = ud.burst, t = c.openT, a = Math.max(0, 1 - t / 0.7);
        col.scale.set(1 + t, 0.3 + Math.min(1, t / 0.18) * 6, 1 + t); col.position.y = 0.4 + col.scale.y / 2; col.material.opacity = 0.42 * a;
        ring.scale.setScalar(0.5 + Math.sqrt(t) * 3.4); ring.material.opacity = 0.5 * a;
        if (a <= 0) { for (const m of ud.burst) { c.mesh.remove(m); m.geometry.dispose(); m.material.dispose(); } ud.burst = false; } }
      ud.halo.visible = c.openT < 0.5; ud.sparks.forEach((sp, i) => { const q = c.openT * 2.2 + i * 0.15; sp.visible = q < 1.6; sp.position.set(Math.sin(i * 2.4) * 0.3 * q, 0.6 + q * 1.1, Math.cos(i * 2.4) * 0.3 * q); sp.scale.setScalar(Math.max(0.01, 1.6 - q)); });
      if (c.openT > 6) c.mesh.scale.setScalar(Math.max(0.01, 1 - (c.openT - 6) * 2)); } // opened chests stay open a while, then shrink away
    else { const p = 1 + Math.sin(G.time * 3 + c.pos.x) * 0.06; ud.glow.scale.setScalar(p);
      ud.sparks.forEach(sp => { const q = (G.time * 0.6 + sp.userData.ph) % 1.6; sp.position.set(Math.sin(sp.userData.ph * 3) * 0.45, 0.65 + q * 0.7, Math.cos(sp.userData.ph * 3) * 0.3); sp.scale.setScalar(Math.max(0.01, Math.sin(q / 1.6 * Math.PI))); sp.rotation.y = G.time * 2; }); }
  }
  // only draw loot near the camera
  const cp = G.camera.position;
  for (const e of loot.items) { const r = e.indoor ? 40 : !e.it.kind && (e.it.r ?? 0) >= 2 ? 240 : 110; e.mesh.visible = Math.abs(e.pos.x - cp.x) < r && Math.abs(e.pos.z - cp.z) < r && (!e.indoor || Math.abs(e.pos.y - cp.y) < 14); }
  for (const c of loot.chests) { const r = c.indoor ? 40 : 150; c.mesh.visible = Math.abs(c.pos.x - cp.x) < r && Math.abs(c.pos.z - cp.z) < r && (!c.indoor || Math.abs(c.pos.y - cp.y) < 14); } // chests inside buildings only draw when you are close
}

// ---------------- grenades ----------------
const nades = []; SIMSTATE.nades = nades; SIMSTATE.loot = loot;
const nadeGeo = new THREE.SphereGeometry(0.13, 10, 8), nadeMat = toon(0x4f6b3a);
// glowing orange trail left behind a thrown grenade: a ring of little puffs that shrink away
const trailGeo = new THREE.SphereGeometry(1, 8, 6), trailMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85, depthWrite: false }), trailCore = new THREE.MeshBasicMaterial({ color: 0xffc04a, transparent: true, opacity: 0.9, depthWrite: false });
// ---- bullet holes: small dark marks where shots land, which fade (shrink) away after a few seconds ----
const HOLES = 220, holeLife = 4;
let holeMesh = null, holeI = 0; const holeT = new Float32Array(HOLES).fill(1e9), holeM = [];
function holeTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const r = x.createRadialGradient(32, 32, 8, 32, 32, 31); r.addColorStop(0, 'rgba(214,200,182,0.9)'); r.addColorStop(0.6, 'rgba(190,176,160,0.45)'); r.addColorStop(1, 'rgba(190,176,160,0)'); /* a pale chipped rim, so it shows on dark brick */
  x.fillStyle = r; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill();
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 16); g.addColorStop(0, 'rgba(10,10,12,1)'); g.addColorStop(0.6, 'rgba(25,24,26,0.95)'); g.addColorStop(1, 'rgba(40,38,36,0)');
  x.fillStyle = g; x.beginPath(); x.arc(32, 32, 16, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function bulletHole(p, d, nrm) {
  if (!holeMesh) { holeMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: holeTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), HOLES);
    holeMesh.frustumCulled = false; holeMesh.renderOrder = 3; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < HOLES; i++) holeMesh.setMatrixAt(i, z); G.scene.add(holeMesh); }
  if (holeMesh.parent !== G.scene) G.scene.add(holeMesh);
  // face: the surface normal if we have one; the floor if it hit low; otherwise back toward the shooter
  const n = nrm ? nrm.clone() : p.y < 0.2 ? new THREE.Vector3(0, 1, 0) : d.clone().negate().setY(0).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6.3));
  const i = holeI++ % HOLES; holeM[i] = { pos: p.clone().addScaledVector(n, 0.02), q, s: 0.8 + Math.random() * 0.5 }; holeT[i] = 0;
  holeMesh.setMatrixAt(i, new THREE.Matrix4().compose(holeM[i].pos, q, new THREE.Vector3(holeM[i].s, holeM[i].s, 1))); holeMesh.instanceMatrix.needsUpdate = true;
}
const _hm = new THREE.Matrix4(), _hs = new THREE.Vector3();
export function tickHoles(dt) {
  if (!holeMesh) return; let ch = false;
  for (let i = 0; i < HOLES; i++) { if (holeT[i] > holeLife + 1) continue; holeT[i] += dt; const k = holeT[i] < holeLife - 1.2 ? 1 : Math.max(0, (holeLife - holeT[i]) / 1.2); // fades over the last second or so
    const h = holeM[i]; _hs.set(h.s * k, h.s * k, 1); _hm.compose(h.pos, h.q, _hs); holeMesh.setMatrixAt(i, _hm); ch = true; }
  if (ch) holeMesh.instanceMatrix.needsUpdate = true;
}
export function throwGrenade(a, dir, power = 1) {
  const it = a.item, T = it && THROWS[it.id]; if (!T || a.fireCd > 0) return false;
  a.fireCd = 1 / T.rate; a.swing = 1;
  const m = new THREE.Mesh(nadeGeo, nadeMat); m.castShadow = true; G.scene.add(m);
  const pos = a.pos.clone().add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(dir, 0.6);
  const vel = dir.clone().multiplyScalar(33 * power); vel.y += 8.5 * power; // ~3x the old throw distance
  const trail = []; for (let q = 0; q < 22; q++) { const s = new THREE.Mesh(trailGeo, q % 3 ? trailMat : trailCore); s.visible = false; s.userData.age = 9; G.scene.add(s); trail.push(s); }
  const ghost = !!(G.net && a === G.player); if (ghost) G.net.nade(dir, power); // online: the server's copy does the damage, this one is just for show
  nades.push({ m, pos, vel, t: 0, fuse: T.fuse, by: a, T, trail, ti: 0, tAcc: 0, ghost });
  it.n--; if (it.n <= 0) a.slots[a.sel] = null;
  sfx('swing', 0.4, a.bot ? a.pos : null);
  return true;
}
export function updateGrenades(dt) {
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i]; n.t += dt;
    for (let s = 0; s < 3; s++) { // substeps so fast throws don't tunnel through walls
      const h = dt / 3; n.vel.y -= 22 * h;
      const sp = n.vel.length(); if (sp < 1e-3) break;
      const d = n.vel.clone().divideScalar(sp), step = sp * h;
      let hitT = rayWorld(n.pos, d, step + 0.15); const bh = rayBuilds(n.pos, d, hitT); if (bh && bh.t < hitT) hitT = bh.t;
      if (hitT < step + 0.15) {
        n.pos.addScaledVector(d, Math.max(0, hitT - 0.15));
        // bounce: floors flip y, walls flip the horizontal part
        if (Math.abs(d.y) > 0.6) { n.vel.y *= -0.45; n.vel.x *= 0.7; n.vel.z *= 0.7; } else { n.vel.x *= -0.5; n.vel.z *= -0.5; }
        if (Math.abs(n.vel.y) < 1.2 && d.y < 0) n.vel.y = 0;
      } else n.pos.addScaledVector(d, step);
      const fl = Math.max(surfaceAt(n.pos.x, n.pos.z, n.pos.y + 0.2, 0.3), buildSurface(n.pos.x, n.pos.z, n.pos.y + 0.2, 0.3));
      if (n.pos.y < fl + 0.13) { n.pos.y = fl + 0.13; if (n.vel.y < 0) n.vel.y *= -0.4; n.vel.x *= 0.92; n.vel.z *= 0.92; }
    }
    n.m.position.copy(n.pos); n.m.rotation.x += dt * 8;
    // trail: drop a puff every ~25 ms while it's moving, age the rest
    n.tAcc += dt; const moving = n.vel.lengthSq() > 4;
    while (n.tAcc > 0.025) { n.tAcc -= 0.025; if (!moving) continue; const s = n.trail[n.ti++ % n.trail.length]; s.position.copy(n.pos); s.userData.age = 0; s.visible = true; }
    for (const s of n.trail) { if (!s.visible) continue; s.userData.age += dt; const k = 1 - s.userData.age / 0.5; if (k <= 0) { s.visible = false; continue; } s.scale.setScalar(0.03 + 0.12 * k); }
    if (n.t >= n.fuse) { explode(n); G.scene.remove(n.m); for (const s of n.trail) G.scene.remove(s); nades.splice(i, 1); }
  }
}
function explode(n) {
  const { pos, T, by } = n;
  if (n.ghost) { sfx('boom', 0.9, pos); G.fx.push({ kind: 'boom', pos: pos.clone(), t: 0, r: T.radius }); return; }
  sfx('boom', 0.9, pos); G.fx.push({ kind: 'boom', pos: pos.clone(), t: 0, r: T.radius }); breakGlassNear(pos, T.radius); damageWallsNear(pos, T.radius, 220);
  for (const a of G.actors) {
    if (!a.alive || a.state === 'bus') continue;
    const c = a.pos.clone(); c.y += 1; const d = c.distanceTo(pos); if (d > T.radius) continue;
    const dir = c.clone().sub(pos).normalize(); if (rayWorld(pos, dir, d) < d - 0.3) continue; // walls block the blast
    damage(a, T.dmg * (1 - 0.6 * d / T.radius), by, false);
  }
  blastBuilds(pos, T.radius, 160); // the blast damages every build piece around it (more up close), not just the ones a few rays happen to hit
}
export function clearGrenades() { for (const n of nades) { G.scene.remove(n.m); for (const s of n.trail || []) G.scene.remove(s); } nades.length = 0; }
