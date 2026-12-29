// Chapel Hill Royale: game flow, player controls, camera, storm, HUD
import { THREE, G, CAROLINA, NAVY, PLAYER_H, rand, pick, clamp, lerp, angleDiff, audioInit, setVolume, sfx, toon, textTexture, busMusic, windLoop, popSfx, lobbyMusic } from './core.js';
import { loadWorld, buildWorld, W, rayWorld, worldToMap, ceilingAt, updateFlag, inPlay, nearestPlay } from './world.js';
import { buildGroup, placement, place, exists, showGhost, updateBuilds, clearBuilds, BUILD_COST, setGridAngle, BUILDSTATE, damagePiece, removePiece } from './builds.js';
import { STORM_FRAG } from './stormfx.js';
import { initInventory, toggleInventory, invOpen, cardCol } from './inventory.js';
import { itemPic } from './itempics.js';
import { lootGroup, SKIN_TONES, makeCharacter, Actor, physics, animate, fireWeapon, gunTip, startReload, tickWeapon, tickUse, takeItem, openChest, loot, spawnLoot, tickRegen, castShot, deployGlider, stowGlider, SPECIALS, updateLoot, dropItem, placeChest, removeItem, throwGrenade, updateGrenades, clearGrenades, tickHoles, THROWS, WEAPONS, USES, RARITY, itemName, kill, damage, randomWeapon } from './actors.js';
import { makeBots, updateBot, RMP, deptOf, nameTag } from './bots.js';
import { PHASES, newStorm as newStormRules, stepStorm, newBus, busPos as busPosR, busOverMap as busOverMapR, leaveBus } from './match.js';
import { buildGridAngle } from './world.js';
import { LOD } from './foliage.js';
import { setStormTint } from './stormtint.js';
import { PARTY, partyConnect, partyLeave, inParty, isLeader, partyMode, partyPlay, partyReady, myReady, readyCount, partyLook } from './party.js';
import { NET, connect, onlineAvailable, pushSample, interpolate, STATES, worldAt, serverNow } from './online.js';
import { damageWall, damageTree, breakGlass } from './world.js';
import { initChallenges, isUnlocked, bump, setMax, renderChallenges, cheat, earnedSkin } from './challenges.js';
import { makeNPCs, placeNPCs, updateNPC, talkTo, onNPCKilled, quadCenter } from './npcs.js';
// side-view item icons for the hotbar (original simple silhouettes)
const SV = (body, vb = '0 0 64 32') => `<svg class="ic" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const ICONS = {
  dukear: SV('<path d="M2 13l10-2h40v6H40l-1 3h-5l-3 9h-6l3-9H18l-6 7H3z" fill="#0b2a6f" stroke="#061536" stroke-width="1.2"/><rect x="33" y="17" width="5" height="12" rx="1" transform="rotate(10 35 17)" fill="#061536"/><rect x="56" y="13" width="7" height="3" fill="#061536"/><rect x="22" y="7" width="14" height="4" rx="1" fill="#061536"/><rect x="14" y="12.5" width="30" height="2" fill="#ffffff"/>'),
  jordans: SV('<path d="M12 24 L12 10 Q12 6 18 6 L26 6 L28 14 Q40 15 50 19 Q56 21 56 25 L56 27 L12 27 Z" fill="#f5f5f2" stroke="#1c1c1f" stroke-width="1.4"/><path d="M12 6 L26 6 L27 13 L12 16 Z" fill="#d32f2f"/><path d="M33 15 Q44 16 52 21 L40 22 Z" fill="#1c1c1f"/><rect x="11" y="26" width="46" height="3" rx="1.5" fill="#1c1c1f"/><path d="M28 14 l3 -3 M31 15 l3 -3 M34 16 l3 -3" stroke="#1c1c1f" stroke-width="1.2"/>'),
  bowl: SV('<path d="M14 13h36a18 15 0 0 1-36 0z" fill="#7b3fb5" stroke="#4a1f6e" stroke-width="1.4"/><ellipse cx="32" cy="13" rx="18" ry="3.5" fill="#b48be0" stroke="#4a1f6e" stroke-width="1.2"/><rect x="27" y="27" width="10" height="3" rx="1.5" fill="#5e2c8f"/>'),
  scooter: SV('<rect x="10" y="23" width="36" height="4" rx="2" fill="#1e1e22"/><rect x="14" y="23.5" width="28" height="1.6" fill="#e53935"/><path d="M45 25 L50 4" stroke="#e53935" stroke-width="3" stroke-linecap="round"/><path d="M44 4h12" stroke="#cfd8dc" stroke-width="2.5" stroke-linecap="round"/><circle cx="13" cy="28" r="3.6" fill="#111"/><circle cx="47" cy="28" r="3.6" fill="#111"/><circle cx="13" cy="28" r="1.3" fill="#e53935"/><circle cx="47" cy="28" r="1.3" fill="#e53935"/>'),
  pickaxe: SV('<rect x="29" y="6" width="5" height="25" rx="2" fill="#8d6e4f" transform="rotate(25 32 18)"/><rect x="29" y="22" width="5" height="9" rx="2" fill="#4b9cd3" transform="rotate(25 32 18)"/><path d="M14 9 Q32 -1 50 9 L48 12 Q32 5 16 12Z" fill="#cfd8dc" stroke="#455a64" stroke-width="1.2"/>'),
  grenade: SV('<circle cx="32" cy="19" r="10" fill="#4f6b3a" stroke="#2c3d20" stroke-width="1.4"/><path d="M24 15h16M23 21h18" stroke="#2c3d20" stroke-width="1.2"/><rect x="28" y="5" width="8" height="5" rx="1" fill="#9e9e9e"/><path d="M36 7q8 -2 9 6" fill="none" stroke="#bdbdbd" stroke-width="2"/>'),
  smg: SV('<path d="M8 12h40v7H36v3h-4v-3h-6l-2 10h-6l2-10H14l-6 6z" fill="#37474f" stroke="#1d2329" stroke-width="1.2"/><rect x="32" y="19" width="5" height="11" rx="1" fill="#263238"/><rect x="48" y="14" width="9" height="3" fill="#1d2329"/>'),
  ar: SV('<path d="M2 13l10-2h40v6H40l-1 3h-5l-3 9h-6l3-9H18l-6 7H3z" fill="#2e3b44" stroke="#151c21" stroke-width="1.2"/><rect x="33" y="17" width="5" height="12" rx="1" transform="rotate(10 35 17)" fill="#1e272d"/><rect x="56" y="13" width="7" height="3" fill="#151c21"/><rect x="22" y="7" width="14" height="4" rx="1" fill="#151c21"/>'),
  shotgun: SV('<path d="M2 15l14-3h46v5H36v2H24l-6 6H4z" fill="#6d4c41" stroke="#3e2723" stroke-width="1.2"/><rect x="16" y="11" width="46" height="3" fill="#455a64"/><rect x="36" y="17" width="14" height="4" rx="2" fill="#8d6e63"/>'),
  sniper: SV('<path d="M1 16l12-3h30v5H30l-6 7H3z" fill="#5d4037" stroke="#3e2723" stroke-width="1.2"/><rect x="28" y="13" width="35" height="3" fill="#1b2631"/><rect x="20" y="6" width="18" height="5" rx="2" fill="#1b2631"/><rect x="26" y="11" width="3" height="3" fill="#1b2631"/>'),
  bandage: SV('<path d="M14 15 Q14 4 32 4 Q50 4 50 15 Z" fill="#dc9a45" stroke="#8a5a22" stroke-width="1.2"/><path d="M13 17 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0 q4 -3 8 0" stroke="#6fbf3f" stroke-width="2.4" fill="none"/><rect x="13" y="18" width="38" height="3" fill="#f6c33b"/><rect x="14" y="21" width="36" height="4.5" rx="2" fill="#6b3b22"/><rect x="15" y="25.5" width="34" height="4" rx="2" fill="#d9953f" stroke="#8a5a22" stroke-width="1"/><circle cx="26" cy="9" r="0.9" fill="#fff2cc"/><circle cx="33" cy="7" r="0.9" fill="#fff2cc"/><circle cx="39" cy="10" r="0.9" fill="#fff2cc"/>'),
  medkit: SV('<rect x="16" y="8" width="32" height="20" rx="3" fill="#e53935" stroke="#8e1c1a"/><rect x="27" y="4" width="10" height="5" rx="2" fill="none" stroke="#8e1c1a" stroke-width="2"/><path d="M30 11h4v5h5v4h-5v5h-4v-5h-5v-4h5z" fill="#fff"/>'),
  tea: SV('<path d="M22 5h20l-3 25H25z" fill="#2f7fd8" stroke="#1d5aa6" stroke-width="1.2"/><rect x="21" y="3" width="22" height="4" rx="2" fill="#f4f6f8"/><path d="M23.5 14h17M24.3 21h15.4" stroke="#1d5aa6" stroke-width="1"/>'),
  bigtea: SV('<path d="M24 6h16v5l7 5v42a4 4 0 0 1-4 4H21a4 4 0 0 1-4-4V16l7-5z" fill="#eef3f7" stroke="#9fb3c2" stroke-width="1.4"/><path d="M17.7 38h28.6v20a4 4 0 0 1-4 4H21.7a4 4 0 0 1-4-4z" fill="#3aa6d6"/><rect x="26" y="2" width="12" height="5" rx="1.5" fill="#f4f6f8" stroke="#9fb3c2"/><path d="M47 20c6 0 6 12 0 12" fill="none" stroke="#c9d6df" stroke-width="3"/><path d="M38 24l6 2M38 29l6 2" stroke="#4b7fd6" stroke-width="2"/>'),
};


const $ = id => document.getElementById(id);
const BOTS = 99;

// ---------------- renderer & scene ----------------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; // Neutral keeps the Carolina blue and skin colours true
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xb4dcfa, 0.0014); // soft atmospheric haze that melts distant campus into the sky
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 4000);
G.renderer = renderer; G.scene = scene; G.camera = camera;
// bright clear-day lighting: blue sky fill, warm-neutral sun, a little warm bounce from the ground
scene.add(new THREE.HemisphereLight(0xbfe1ff, 0x5f8a3c, 1.55)); // cool sky fill from above, green bounce from the lawns
scene.add(new THREE.AmbientLight(0xffffff, 0.32));
const sun = new THREE.DirectionalLight(0xfff0d6, 3.2); // warm, strong sun
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 500 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.15; /* a small normal offset: a big one shifted shadows ~0.6 m and made jagged edges at every corner */
scene.add(sun, sun.target);
// the sun's frame: Z points at the sun, X/Y span the shadow map (same axes three.js builds for the shadow camera)
const SUNZ = new THREE.Vector3(60, 140, 40).normalize(), SUNX = new THREE.Vector3(0, 1, 0).cross(SUNZ).normalize(), SUNY = SUNZ.clone().cross(SUNX);
scene.add(buildGroup);
// ---------------- graphics quality: Low / Medium / High ----------------
// High is the full look; Medium and Low trade sharpness, shadow detail, view distance and full-detail trees for frame rate
const GFX_P = { low: { pr: 0.75, sh: 0, far: 4000, fog: 0.0034, lod: 0.35, furn: 55 }, medium: { pr: 1, sh: 2048, far: 4000, fog: 0.0021, lod: 0.65, furn: 80 }, high: { pr: 1.5, sh: 4096, far: 4000, fog: 0.0014, lod: 1, furn: 110 } };
let GFX = GFX_P.high;
function gfxGuess() { // a first guess from the hardware; the frame rate in the first match fine-tunes it
  let gpu = ''; try { const gl = renderer.getContext(), d = gl.getExtension('WEBGL_debug_renderer_info'); gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) || '' : ''; } catch (e) { }
  if (/SwiftShader|llvmpipe|softpipe/i.test(gpu)) return 'low';
  if (/Mali|Adreno|PowerVR|Intel\(R\) (HD|UHD) Graphics|Intel HD|Chromebook/i.test(gpu) || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) return 'medium';
  return 'high'; }
function applyGfx() {
  const q = GFX_P[G.settings.gfx] ? G.settings.gfx : (G.settings.gfx = gfxGuess()); GFX = GFX_P[q];
  renderer.setPixelRatio(Math.min(devicePixelRatio, GFX.pr)); resize?.();
  if (GFX.sh && sun.shadow.mapSize.x !== GFX.sh) { sun.shadow.mapSize.set(GFX.sh, GFX.sh); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  camera.far = GFX.far; camera.updateProjectionMatrix(); scene.fog.density = GFX.fog; LOD.k = GFX.lod;
  [...($('homeGfx')?.children || [])].forEach(c => c.classList.toggle('on', c.dataset.v === q));
}
let fpsN = 0, fpsT = 0, fpsDowns = 0;
function gfxWatch(dt) { // if a match runs choppy on the picked setting, step down once or twice (unless you chose it yourself)
  if (G.settings.gfxSet || G.phase === 'menu' || G.paused || fpsDowns >= 2) { fpsN = fpsT = 0; return; }
  fpsN++; fpsT += dt; if (fpsT < 6) return; const fps = fpsN / fpsT; fpsN = fpsT = 0;
  if (fps < 32 && G.settings.gfx !== 'low') { G.settings.gfx = G.settings.gfx === 'high' ? 'medium' : 'low'; fpsDowns++; applyGfx(); saveSettings();
    banner(`Graphics: ${G.settings.gfx === 'low' ? 'Low' : 'Medium'}`, 'Lowered for smoother play · change it on the home screen'); } }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------------- storm ----------------
const stormMat = new THREE.ShaderMaterial({
  transparent: true, side: THREE.DoubleSide, depthWrite: false,
  uniforms: { t: { value: 0 }, surge: { value: 0 }, R: { value: 300 } },
  vertexShader: 'varying vec2 vu; varying float vd; void main(){ vu=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vd=-mv.z; gl_Position=projectionMatrix*mv; }',
  // a swirling purple wall you can see from across the map; while the circle is closing, bright bands surge up it
  // and the wave at its foot glows, so you can tell it is coming
  fragmentShader: STORM_FRAG, // speckled, ever-shifting energy field (stormfx.js)
});
const stormWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 420, 128, 1, true), stormMat);
stormWall.position.y = 160; stormWall.renderOrder = 5; stormWall.visible = false; scene.add(stormWall);
function newStorm() { const s = newStormRules(); stormWall.visible = true; return s; }
function updateStorm(dt) {
  const s = G.storm; if (!s) return;
  if (!G.net && stepStorm(dt) === 'closing') banner('Storm is closing in!', 'Get inside the white circle'); // online: the server moves it
  stormWall.position.x = s.cur.x; stormWall.position.z = s.cur.z; stormWall.scale.set(Math.max(s.cur.r, 0.5), 1, Math.max(s.cur.r, 0.5)); stormMat.uniforms.R.value = Math.max(s.cur.r, 0.5);
  stormMat.uniforms.t.value = G.time; stormMat.uniforms.surge.value = lerp(stormMat.uniforms.surge.value, s.shrinking ? 1 : 0, Math.min(1, dt * 1.5));
}

// ---------------- the bus ----------------
let bus = null;
function makeBusModel() {
  // the P2P Express as a crisp cartoon transit bus: a rounded, bevelled white body with a raked front, wraparound
  // windshield, a row of tinted side windows in black rubber, a glass entry door, the blue swoosh and name, an amber
  // LED destination sign, chunky tyres in black wheel arches, mirrors on stalks, a rounded roof A/C pod and bumpers —
  // still hanging from its balloon so it can fly over campus
  const root = new THREE.Group(), g = new THREE.Group(), L = 12, Wd = 2.6, H = 3.0; g.scale.setScalar(2); root.add(g);
  const white = toon(0xf6f7f5, { roughness: 0.35 }), black = toon(0x1c1f23, { roughness: 0.6 }), glassM = new THREE.MeshStandardMaterial({ color: 0x1d2a36, roughness: 0.08, metalness: 0.55 });
  const steel = toon(0xcfd5da, { metalness: 0.6, roughness: 0.3 });
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  // body: side profile (z along the bus, y up) with a gently raked, rounded nose, extruded across the width with a soft bevel
  const prof = new THREE.Shape(), zf = -L / 2, zb = L / 2, yb = -H / 2, yt = H / 2;
  prof.moveTo(zb - 0.35, yb); prof.lineTo(zf + 0.3, yb); prof.quadraticCurveTo(zf, yb, zf, yb + 0.3); prof.lineTo(zf + 0.05, yt - 0.9); prof.quadraticCurveTo(zf + 0.12, yt - 0.1, zf + 0.75, yt);
  prof.lineTo(zb - 0.5, yt); prof.quadraticCurveTo(zb, yt, zb, yt - 0.5); prof.lineTo(zb, yb + 0.35); prof.quadraticCurveTo(zb, yb, zb - 0.35, yb);
  const bg = new THREE.ExtrudeGeometry(prof, { depth: Wd - 0.3, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 4, curveSegments: 10 });
  bg.translate(0, 0, -(Wd - 0.3) / 2); bg.rotateY(-Math.PI / 2); bg.computeVertexNormals();
  const body = new THREE.Mesh(bg, white); g.add(body); // shape x runs along the bus (z), the extrusion across it (x)
  // decals: swoosh + name on each flank (transparent canvas laid just off the surface)
  const decal = right => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), F = v => right ? v : 1024 - v;
    x.fillStyle = '#2e6fd0'; x.beginPath(); x.moveTo(F(1024), 150); x.bezierCurveTo(F(700), 150, F(350), 150, F(120), 116); x.lineTo(F(0), 112); x.lineTo(F(0), 204); x.bezierCurveTo(F(300), 200, F(650), 178, F(1024), 172); x.closePath(); x.fill();
    x.fillStyle = '#9cc7f2'; x.fillRect(Math.min(F(0), F(200)), 106, 200, 5);
    x.font = '900 italic 58px Nunito, Arial, sans-serif'; x.textBaseline = 'middle'; const tx = right ? 300 : 360; let o = tx;
    for (const [ch, col] of [['P', '#2e6fd0'], ['2', '#d6302f'], ['P', '#2e6fd0'], [' EXPRESS', '#1f3f8f']]) { x.fillStyle = col; x.fillText(ch, o, 236); o += x.measureText(ch).width; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.7, H - 0.2), new THREE.MeshStandardMaterial({ map: decal(s > 0), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })); p.position.set(s * (Wd / 2 + 0.005), -0.05, 0.1); p.rotation.y = s * Math.PI / 2; g.add(p); }
  // side windows: tinted glass in black rubber surrounds, a long row at the same height, the driver window forward
  const win = (w, h, x, y, z, side) => { const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(w + 0.12, h + 0.12, 0.16), { depth: 0.04, bevelEnabled: false }), black); const gl = new THREE.Mesh(new THREE.ShapeGeometry(rr(w, h, 0.12)), glassM);
    for (const m of [fr, gl]) { m.rotation.y = side * Math.PI / 2; m.position.set(x + side * (m === gl ? 0.045 : 0), y, z); g.add(m); } };
  for (const s of [1, -1]) { for (let k = 0; k < 7; k++) win(1.18, 0.95, s * (Wd / 2 - 0.02), 0.55, -2.9 + k * 1.33, s); if (s < 0) win(1.2, 1.05, s * (Wd / 2 - 0.02), 0.6, -4.95, s); } // the door side has the door up front instead of a driver window
  // entry door (passenger side, behind the front wheel): two tall glass leaves
  for (const dz of [-0.3, 0.3]) { const d = new THREE.Mesh(new THREE.ShapeGeometry(rr(0.55, 2.15, 0.08)), glassM); d.rotation.y = Math.PI / 2; d.position.set(Wd / 2 + 0.03, -0.25, -4.75 + dz); g.add(d); }
  { const df = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(1.3, 2.3, 0.1), { depth: 0.03, bevelEnabled: false }), black); df.rotation.y = Math.PI / 2; df.position.set(Wd / 2 - 0.01, -0.25, -4.75); g.add(df); }
  // wraparound windshield and the LED sign above it
  { const ws = new THREE.Mesh(new THREE.CylinderGeometry(Wd * 0.62, Wd * 0.62, 1.35, 24, 1, true, Math.PI - 0.95, 1.9), glassM); ws.scale.set(1, 1, 0.35); ws.position.set(0, 0.55, -L / 2 + 0.75); ws.rotation.x = -0.06; g.add(ws);
    const c = document.createElement('canvas'); c.width = 256; c.height = 48; const x = c.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, 256, 48); x.fillStyle = '#ffb300'; x.font = '900 30px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P2P EXPRESS', 128, 25);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.34), new THREE.MeshBasicMaterial({ map: t })); sg.position.set(0, 1.25, -L / 2 - 0.13); sg.rotation.y = Math.PI; g.add(sg); }
  // nose details: headlights, grille, bumper; tail lights and bumper at the back
  for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.25, 4, 10), toon(0xfff4c8, { emissive: 0x6b5a20 })); hl.rotation.z = Math.PI / 2; hl.position.set(s * 0.85, -0.75, -L / 2 - 0.12); g.add(hl);
    const tl = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.45, 4, 10), toon(0xd32f2f, { emissive: 0x550000 })); tl.position.set(s * 1.0, -0.4, L / 2 + 0.14); g.add(tl); }
  { const gr = new THREE.Mesh(new THREE.ShapeGeometry(rr(1.1, 0.3, 0.1)), black); gr.position.set(0, -0.8, -L / 2 - 0.16); gr.rotation.y = Math.PI; g.add(gr);
    const logo = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), toon(0x2e6fd0)); logo.position.set(0, -0.35, -L / 2 - 0.17); logo.rotation.y = Math.PI; g.add(logo); }
  for (const z of [-L / 2 - 0.12, L / 2 + 0.12]) { const bm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, Wd - 0.2, 4, 12), black); bm.rotation.z = Math.PI / 2; bm.position.set(0, -H / 2 + 0.2, z); g.add(bm); }
  // wheels: rounded tyres (lathed), silver hubs with lug ring, set in black arches
  const tyreG = new THREE.LatheGeometry([[0.32, -0.22], [0.5, -0.22], [0.58, -0.14], [0.6, 0], [0.58, 0.14], [0.5, 0.22], [0.32, 0.22]].map(([r, y]) => new THREE.Vector2(r, y)), 22);
  for (const [sx, z] of [[-1, -3.6], [1, -3.6], [-1, 3.3], [1, 3.3]]) {
    const t = new THREE.Mesh(tyreG, black); t.rotation.z = Math.PI / 2; t.position.set(sx * (Wd / 2 - 0.14), -H / 2 - 0.02, z); g.add(t);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 20), steel); hub.rotation.z = Math.PI / 2; hub.position.set(sx * (Wd / 2 + 0.09), -H / 2 - 0.02, z); g.add(hub);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), steel); cap.scale.set(0.5, 1, 1); cap.position.set(sx * (Wd / 2 + 0.12), -H / 2 - 0.02, z); g.add(cap);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 6, 18, Math.PI), black); arch.rotation.y = Math.PI / 2; arch.position.set(sx * (Wd / 2 + 0.06), -H / 2 - 0.02, z); g.add(arch); }
  // mirrors on curved stalks
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 6, 12, Math.PI / 2), black); st.position.set(s * (Wd / 2 + 0.05), 0.9, -L / 2 + 0.25); st.rotation.set(0, s > 0 ? 0 : Math.PI, 0); g.add(st);
    const mh = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 8), black); mh.position.set(s * (Wd / 2 + 0.38), 0.55, -L / 2 - 0.05); g.add(mh); }
  // roof: rounded A/C pod and an escape hatch
  { const ac = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(2.2, 1.7, 0.4), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3 }), toon(0xe9ebea)); ac.rotation.x = -Math.PI / 2; ac.position.set(0, H / 2 + 0.05, 3.4); g.add(ac);
    const hatch = new THREE.Mesh(new THREE.ShapeGeometry(rr(0.8, 0.8, 0.12)), toon(0xd5d8da)); hatch.rotation.x = -Math.PI / 2; hatch.position.set(0, H / 2 + 0.02, -1.5); g.add(hatch); }
  // balloon + ropes
  // smaller balloon riding above the bigger bus
  const bal = new THREE.Group(); bal.position.y = 14; bal.scale.setScalar(0.8); root.add(bal); // big enough that the straps run into it
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 14), toon(0xffffff)); balloon.scale.set(1, 1.15, 1.35); bal.add(balloon);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(7.05, 20, 14, i * Math.PI / 3, Math.PI / 6), toon(CAROLINA)); b.scale.set(1, 1.15, 1.35); bal.add(b); }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const a = new THREE.Vector3(x * 2.4, 3.1, z * 9), b = new THREE.Vector3(x * 2.2, 9.6, z * 4.2), d = b.clone().sub(a);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, d.length()), toon(0x333333)); r.position.copy(a).add(b).multiplyScalar(0.5); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); root.add(r);
  }
  root.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return root;
}
function startBus() { bus = newBus({ model: bus?.model || makeBusModel() }); bus.model.visible = true; scene.add(bus.model); bus.model.rotation.y = bus.yaw; }
function busPos(t, v = new THREE.Vector3()) { return busPosR(bus, t, v); }
function busOverMap() { return busOverMapR(bus); }
function jumpFromBus(a) {
  leaveBus(bus, a); a.model.visible = true;
  if (!a.bot) { $('busTip').classList.add('hidden'); sfx('busjump', 0.7); } // your own leap out of the bus
}

// ---------------- input ----------------
const keys = new Set(); let mouseL = false, mouseR = false, locked = false, lockFailed = false, cursorX = 0.5;
// zoom/aim: right mouse button with a mouse; Shift when playing on a trackpad (no right click)
const noMouse = () => G.settings.input === 'trackpad';
const shiftHeld = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
const aimHeld = () => noMouse() ? shiftHeld() : mouseR;
const controlling = () => locked || lockFailed;
// ---------------- rebindable keys ----------------
// every action has a default key; the game logic is written against the defaults, and whatever key you bind
// is translated to that default before anything sees it (so the old key stops doing it).
const ACTIONS = [['fwd', 'Move forward', 'KeyW'], ['left', 'Move left', 'KeyA'], ['back', 'Move back', 'KeyS'], ['right', 'Move right', 'KeyD'],
  ['jump', 'Jump / glider / leave the bus', 'Space'], ['sprint', 'Sprint', 'Tab'], ['interact', 'Interact / pick up', 'KeyE'], ['reload', 'Reload', 'KeyR'],
  ['wall', 'Build wall', 'KeyZ'], ['floor', 'Build floor', 'KeyX'], ['ramp', 'Build ramp', 'KeyC'], ['unbuild', 'Inventory', 'KeyQ'], ['map', 'Full map', 'KeyM'],
  ['pick', 'Pickaxe', 'KeyF'], ['s1', 'Slot 1 (AR)', 'Digit1'], ['s2', 'Slot 2 (shotgun)', 'Digit2'], ['s3', 'Slot 3 (SMG)', 'Digit3'], ['s4', 'Slot 4 (sniper)', 'Digit4'], ['s5', 'Slot 5 (heals)', 'Digit5']];
const bindOf = id => (G.settings.binds || {})[id] || ACTIONS.find(a => a[0] === id)[2];
function canonKey(code) {
  for (const [id, , def] of ACTIONS) if (bindOf(id) === code) return def;
  for (const [id, , def] of ACTIONS) if (def === code && bindOf(id) !== code) return null; // its action moved to another key
  return code;
}
const keyLabel = c => !c ? '—' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : c.startsWith('Numpad') ? 'Num ' + c.slice(6) :
  ({ Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' })[c] || c;
let rebinding = null;
function drawBinds() {
  const box = $('binds'); if (!box) return;
  box.innerHTML = ACTIONS.map(([id, label]) => `<div class="bind"><span>${label}</span><button data-b="${id}" class="${rebinding === id ? 'wait' : ''}">${rebinding === id ? 'Press any key…' : keyLabel(bindOf(id))}</button></div>`).join('');
  box.querySelectorAll('button[data-b]').forEach(b => b.onclick = ev => { ev.stopPropagation(); rebinding = rebinding === b.dataset.b ? null : b.dataset.b; drawBinds(); });
}
addEventListener('keydown', e => { // capture: the next key press after clicking a binding becomes that binding
  if (!rebinding) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.code !== 'Escape') {
    const binds = G.settings.binds = { ...(G.settings.binds || {}) }, old = bindOf(rebinding);
    for (const [id] of ACTIONS) if (id !== rebinding && bindOf(id) === e.code) binds[id] = old; // swap if that key was taken
    binds[rebinding] = e.code; saveSettings();
  }
  rebinding = null; drawBinds();
}, true);
addEventListener('keydown', e => {
  if (e.code === 'Tab' || (G.phase === 'play' || G.phase === 'bus') && canonKey(e.code) === 'Tab') e.preventDefault();
  if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; // typing your name
  const raw = e.code, code = canonKey(raw); if (code === null) return;
  e = { code, repeat: e.repeat, raw };
  if (e.raw === 'Escape' && invOpen()) { toggleInventory(false); return; }
  if (e.code === 'Escape' && lockFailed && (G.phase === 'play' || G.phase === 'bus') && G.player?.alive) { G.paused = !G.paused; $('pause').classList.toggle('hidden', !G.paused); }
  keys.add(e.code);
  if (G.phase !== 'bus' && G.phase !== 'play') return;
  const p = G.player; if (!p) return;
  if (e.code === 'Space' && !e.repeat && p.state === 'fall' && G.time - (p.jumpT || 0) > 0.4) { deployGlider(p); return; } // open the glider early
  if (e.code === 'Space' && !e.repeat && p.state === 'glide') { stowGlider(p); return; } // close it again (not in the last ~10 m)
  if (e.code === 'Space' && G.phase === 'bus' && p.state === 'bus') { if (busOverMap()) jumpFromBus(p); else banner('Not over campus yet', 'Wait until the P2P Express crosses the map'); }
  if (!p.alive) return;
  if (/^Digit[1-5]$/.test(e.code)) { p.select(+e.code.slice(5)); buildMode = null; }
  if (e.code === 'KeyF') { p.select(0); buildMode = null; } // back to the pickaxe
  if (e.code === 'KeyZ') toggleBuild('wall'); if (e.code === 'KeyX') toggleBuild('floor'); if (e.code === 'KeyC') toggleBuild('ramp');
  if (e.code === 'KeyQ' && !e.repeat) { buildMode = null; toggleInventory(); return; }
  if (e.code === 'KeyR') startReload(p);
  if (e.code === 'KeyE') { const now = performance.now(); if (now - lastE < 400 && G.net && G.teamMode) { lastE = 0; pingNow(); } else { lastE = now; interact(); } }
  if (e.code === 'KeyM') $('mapOv').classList.toggle('hidden');
});
addEventListener('keyup', e => { keys.delete(e.code); const c = canonKey(e.code); if (c) keys.delete(c); });
addEventListener('blur', () => { keys.clear(); mouseL = mouseR = false; });
canvas.addEventListener('mousedown', e => {
  if (!controlling() && (G.phase === 'play' || G.phase === 'bus') && G.player?.alive) { requestLock(); return; }
  if (e.button === 0) { mouseL = true; if (buildMode) placeBuild(true); } if (e.button === 2) mouseR = true;
});
addEventListener('mouseup', e => { if (e.button === 0) mouseL = false; if (e.button === 2) mouseR = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { const p = G.player; if (!p || !p.alive || !controlling()) return; buildMode = null; let i = p.sel; for (let k = 0; k < 6; k++) { i = (i + (e.deltaY > 0 ? 1 : 5)) % 6; if (p.slots[i]) break; } p.select(i); }, { passive: true });
addEventListener('mousemove', e => {
  cursorX = e.clientX / innerWidth;
  if (!controlling() || !G.player || G.paused || invOpen()) return;
  const s = 0.0022 * G.settings.sens * (aimZoom > 0.5 ? (G.player.item?.id === 'sniper' ? 0.3 : 0.6) : 1);
  G.player.yaw -= e.movementX * s; G.player.pitch = clamp(G.player.pitch - e.movementY * s, -1.35, 1.2);
});
let everLocked = false; // once the mouse has locked, a refusal is only the browser's short cool-down after Esc, never "unavailable"
let relockPending = false; // after the inventory closes: take the mouse back at once, or on the very next key/click if the browser said "not yet"
for (const ev of ['keydown', 'mousedown']) addEventListener(ev, () => { if (relockPending && !locked && !invOpen() && (G.phase === 'play' || G.phase === 'bus')) { try { canvas.requestPointerLock(); } catch (e) { /* tried */ } } }, true);
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement === canvas) relockPending = false; });
let quietLockUntil = 0; // just after the inventory: a refused re-lock is not a pause (a click on the game takes the mouse again)
function lockFallback() {
  if (invOpen() || performance.now() < quietLockUntil) { G.paused = false; $('pause').classList.add('hidden'); return; }
  // the browser refuses a re-lock for about a second after Esc: stay paused and let the player click Resume again
  if (everLocked) { if (!locked && (G.phase === 'play' || G.phase === 'bus') && G.player?.alive) { G.paused = true; $('pause').classList.remove('hidden'); const b = $('resumeBtn'); b.textContent = 'Click to resume'; } return; }
  // Safari (and others) only lock the mouse straight after a click, and a match can start seconds after Play was pressed:
  // on a normal page that's never "unavailable", just ask for one click
  if (!IN_FRAME) { if (!locked && (G.phase === 'play' || G.phase === 'bus') && G.player?.alive) { G.paused = true; $('pause').classList.remove('hidden'); $('resumeBtn').textContent = 'Click to play'; } return; }
  // pointer lock refused inside an embedded frame (e.g. a preview): steer with plain mouse movement + screen edges
  if (lockFailed) return; lockFailed = true; G.paused = false; $('pause').classList.add('hidden');
  if (G.phase === 'play' || G.phase === 'bus') banner('Mouse lock unavailable', 'Move the mouse to aim · push it to the screen edge to keep turning · Esc pauses');
}
let IN_FRAME = true; try { IN_FRAME = window.self !== window.top; } catch (e) { }
function grabMouse() { if (lockFailed || locked) return; try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { } }
function requestLock() {
  if (locked) return; // already ours (taken on the Play click): nothing to ask
  if (lockFailed) { G.paused = false; $('pause').classList.add('hidden'); return; }
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(lockFallback); } catch (e) { lockFallback(); }
  setTimeout(() => { if (!locked && (G.phase === 'play' || G.phase === 'bus')) lockFallback(); }, 1500); // Safari can take a moment to grant it
}
document.addEventListener('pointerlockerror', lockFallback);
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (locked) { everLocked = true; lockFailed = false; $('resumeBtn').textContent = 'Resume'; } // a lock that arrives late still wins
  if (lockFailed) return;
  const inGame = (G.phase === 'play' || G.phase === 'bus') && G.player?.alive && !G.spec && !invOpen(); // the inventory frees the mouse on purpose
  const quiet = performance.now() < quietLockUntil;
  $('pause').classList.toggle('hidden', locked || !inGame || quiet);
  G.paused = !locked && inGame && !quiet;
  if (!locked) { keys.clear(); mouseL = mouseR = false; }
});
$('resumeBtn').onclick = () => requestLock();
setTimeout(() => { for (const it of [{ id: 'pickaxe', r: 0 }, ...['smg', 'ar', 'shotgun', 'sniper'].flatMap(id => [0, 1, 2].map(r => ({ id, r }))), { id: 'dukear', r: 3 }, ...['bandage', 'bowl', 'tea', 'bigtea', 'grenade'].map(id => ({ id })), { id: 'scooter', r: 3 }, { id: 'jordans', r: 2 }]) itemPic(it); }, 800); // render the item pictures in the background
initInventory({ G, dropItem: (it, x, y, z) => G.net ? G.net.drop(it, [x, y, z]) : dropItem(it, x, y, z), requestLock: () => { quietLockUntil = performance.now() + 2000; relockPending = true; requestLock(); }, hidePause: () => { G.paused = false; $('pause').classList.add('hidden'); }, sfx: (n, v) => { try { sfx(n, v); } catch (e) { /* no such sound */ } } });
$('quitBtn').onclick = () => { G.paused = false; $('pause').classList.add('hidden'); toMenu(); };

let buildMode = null;
function toggleBuild(t) { buildMode = buildMode === t ? null : t; lastPlaced = null; }
let lastPlaced = null;
function placeBuild(click) {
  const p = G.player; const s = placement(p, buildMode);
  const k = JSON.stringify(s);
  if (!click && k === lastPlaced) return;
  if (exists(s)) return;
  if (p.wood < BUILD_COST) { if (click) { banner('Not enough wood', 'Hit trees or walls with your pickaxe'); sfx('empty', 0.4); } return; }
  place(s, p); p.wood -= BUILD_COST; lastPlaced = k; G.net?.build(s); // online: the server places it for everyone
}
function nearestInteract() {
  const p = G.player; let best = null, bd = 2.6;
  for (const c of loot.chests) if (!c.open) { const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z); if (d < bd && Math.abs(c.pos.y - p.pos.y) < 1.6) { bd = d; best = { c }; } }
  for (const e of loot.items) { if (e.it.kind) continue; const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z); if (d < bd && Math.abs(e.pos.y - p.pos.y) < 1.6) { bd = d; best = { e }; } }
  for (const a of G.actors) if (a.npc === 'nice') { const d = Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z); if (d < (a.talk === 'madison' ? 4.2 : 3.2) && (a.talk === 'madison' || d < bd + 0.6) && Math.abs(a.pos.y - p.pos.y) < 1.6) { bd = d; best = { npc: a }; } }
  return best;
}
// walking over consumables you already carry tops up that stack automatically (Blue Cups, BORGs, burgers, bowls, med kits, grenades)
// the first time a player ever picks up each heal / shield item, a short note says what it does
const ITEM_TIPS = {
  bandage: "Al's Burger: heals 75 health, up to 100",
  bowl: 'Purple Bowl: heals 25 health, up to 100',
  tea: 'Blue Cup: +25 shield, up to 50',
  bigtea: 'BORG: +50 shield, up to 100',
};
function itemTip(id) {
  if (!ITEM_TIPS[id]) return;
  let seen = {}; try { seen = JSON.parse(localStorage.getItem('chr_tips') || '{}'); } catch (e) {}
  if (seen[id]) return; seen[id] = 1; try { localStorage.setItem('chr_tips', JSON.stringify(seen)); } catch (e) {}
  const el = $('maxMsg'); el.textContent = ITEM_TIPS[id]; el.classList.remove('long'); el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, 4000);
}
function autoPickup(p) {
  if (!p.alive || p.state !== 'ground') return;
  for (const e of [...loot.items]) { if (e.it.kind) continue; const U = USES[e.it.id] || THROWS[e.it.id]; if (!U) continue;
    if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 1.4 || Math.abs(e.pos.y - p.pos.y) > 1.4) continue;
    if (!p.slots.some(s => s && s.id === e.it.id && s.n < U.stack)) continue;
    if (takeItem(p, e)) sfx('pickup', 0.4); }
}
// ---------------- pings (Duos/Squads): double-tap E to mark a spot, or an enemy near your crosshair ----------------
let lastE = 0; const PINGS = new Map(); // who pinged -> { at, target, until, el }
function pingNow() {
  const p = G.player; if (!p?.alive || p.down) return;
  const o = camera.position.clone(), d = new THREE.Vector3(); camera.getWorldDirection(d);
  let best = null, ba = 0.07; // ~4 degrees of the crosshair
  for (const a of G.actors) { if (a === p || !a.alive || (a.team && a.team === p.team) || (a.npc && a.npc === 'nice')) continue;
    const v = a.pos.clone().setY(a.pos.y + 1).sub(o), L = v.length(); if (L > 300) continue; v.normalize(); const ang = v.angleTo(d);
    if (ang < ba && rayWorld(o, v, L) >= L - 1.5) { ba = ang; best = a; } }
  let at; if (best) at = best.pos.clone(); else { const t = rayWorld(o, d, 500); at = o.clone().addScaledVector(d, t < 500 ? t : 150); if (!(t < 500)) at.y = 0; } // aimed at the sky: mark the ground out that way
  G.net.ping?.(at, best ? best.id : 0); addPing(p.id, at.x, at.y, at.z, best ? best.id : 0);
}
function addPing(from, x, y, z, tid) {
  const who = byId.get(from) || (from === G.player?.id ? G.player : null); if (!who) return;
  const target = tid ? byId.get(tid) : null, old = PINGS.get(from); old?.el.remove();
  const i = from === G.player.id ? -1 : teamAll().indexOf(who), col = i < 0 ? '#f5c542' : MATE_COLS[i % 4];
  const el = document.createElement('div'); el.className = 'ping' + (target ? ' enemy' : ''); el.style.setProperty('--c', target ? '#e53935' : col);
  el.innerHTML = `<i></i><span>${target ? 'Enemy' : esc(who === G.player ? 'You' : who.name)}</span><small></small>`; $('pings').append(el);
  PINGS.set(from, { at: new THREE.Vector3(x, y, z), target, until: G.time + (target ? 7 : 10), el, col: target ? '#e53935' : col });
  try { sfx('pickup', 0.35); } catch (e) { } /* the ping chime */
}
const _pv = new THREE.Vector3();
function tickPings() {
  for (const [k, q] of PINGS) {
    if (G.time > q.until || G.phase === 'menu' || (q.target && !q.target.alive)) { q.el.remove(); PINGS.delete(k); continue; }
    if (q.target) q.at.copy(q.target.pos);
    _pv.copy(q.at).setY(q.at.y + (q.target ? 2.4 : 0.5)).project(camera);
    let x = _pv.x, y = _pv.y; if (_pv.z > 1) { x = -x; y = -1; } // behind you: pin to the bottom edge, on the side it's on
    x = Math.max(-0.95, Math.min(0.95, x)); y = Math.max(-0.9, Math.min(0.9, y));
    q.el.style.transform = `translate(${(x + 1) / 2 * innerWidth}px, ${(1 - y) / 2 * innerHeight}px) translate(-50%, -100%)`;
    q.el.lastChild.textContent = `${Math.round(q.at.distanceTo(G.player.pos))} m`;
  }
}
function interact() {
  const n = nearestInteract(); if (!n) return;
  if (n.npc && (n.npc.talk === 'whiz' || n.npc.talk === 'rita')) { (G.metGuards ||= new Set()).add(n.npc.talk); if (G.metGuards.has('whiz') && G.metGuards.has('rita')) setMax('guards', 1); } // Walk and Talk
  if (n.npc && G.net) { G.net.talk(n.npc); return; } // online: the server answers (Madison's shield, Marta's heals)
  if (n.npc) { const el = $('maxMsg'); el.textContent = talkTo(n.npc); if (G.metGuards?.has('whiz') && G.metGuards.has('rita')) setMax('guards', 1); el.classList.toggle('long', el.textContent.length > 60); el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, el.textContent.length > 60 ? 7000 : 2400); return; }
  if (n.c) openChest(n.c, G.player);
  else { const id = n.e.it.id; if (takeItem(G.player, n.e)) { sfx('pickup', 0.5); itemTip(id);
    if (id === 'jordans') { const el = $('maxMsg'); el.textContent = 'Air Jordans: Jump 4 times as high!'; el.classList.remove('long'); el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, 3000); }
    if (id === 'scooter') { const el = $('maxMsg'); el.textContent = "You picked up the special Athlete Scooter of Death. It's time to hit pedestrians as hard as you can!"; el.classList.add('long'); el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, 5000); } } }
}

// ---------------- player update & camera ----------------
let annTen = false, annTwo = false;
let aimZoom = 0, indoorK = 0, useLatch = false, useItem = null;
const camOff = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function updatePlayer(dt) {
  const p = G.player;
  if (!p.alive || G.netLost) return; // reconnecting: hold still until the server has us again
  tickWeapon(p, dt); autoPickup(p);
  if (lockFailed) { const e = cursorX < 0.06 ? -1 : cursorX > 0.94 ? 1 : 0; p.yaw -= e * dt * 2.4 * G.settings.sens; }
  if (p.state === 'bus') { busPos(bus.t, p.pos); return; }
  const fwdX = -Math.sin(p.yaw), fwdZ = -Math.cos(p.yaw);
  let mx = 0, mz = 0;
  if (keys.has('KeyW')) { mx += fwdX; mz += fwdZ; } if (keys.has('KeyS')) { mx -= fwdX; mz -= fwdZ; }
  if (keys.has('KeyD')) { mx -= fwdZ; mz += fwdX; } if (keys.has('KeyA')) { mx += fwdZ; mz -= fwdX; }
  const L = Math.hypot(mx, mz) || 1; mx /= L; mz /= L;
  const U = p.item && USES[p.item.id], useful = U && (U.heal ? p.hp < U.cap : p.shield < U.cap);
  // tap once to start eating/drinking: it carries on by itself until it finishes (switching item or building cancels it)
  if (!U || buildMode || p.item !== useItem) useLatch = false;
  if (U && useful && mouseL && !buildMode && p.state === 'ground' && !p.down) { useLatch = true; useItem = p.item; }
  const using = U && useful && useLatch && !buildMode; // a heal you can't use doesn't slow you down
  const nBefore = p.item ? p.item.n : 0;
  if (U && !useful && mouseL && !buildMode && !maxShown) { { const el = $('maxMsg'); el.textContent = `You've hit your max of ${U.name}`; el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, 1800); } maxShown = true; }
  if (!mouseL) maxShown = false;
  // sprint while Tab (or Shift) is held and you're moving forward, not shooting, aiming or building
  const sprint = (keys.has('Tab') || (!noMouse() && shiftHeld())) && keys.has('KeyW') && !mouseL && !aimHeld() && !buildMode && p.state === 'ground';
  p.sprint = sprint;
  let speed = p.state === 'fall' ? 26 : p.state === 'glide' ? 25 : sprint ? 11 : 7.8;
  if (p.down) { speed = 1.6; p.sprint = false; buildMode = null; }
  $('downMsg').classList.toggle('hidden', !p.down);
  tickRevive(p, dt);
  if (p.state === 'ground' && p.item && SPECIALS[p.item.id]?.speed) { speed = SPECIALS[p.item.id].speed; p.sprint = false; } // riding the scooter
  if (using) speed = 2.5; if (aimZoom > 0.5 && p.state === 'ground') speed *= 0.65;
  physics(p, mx * speed, mz * speed, keys.has('Space'), dt);
  p.aiming = aimHeld() && p.state === 'ground' && !buildMode;
  // building
  if (buildMode && p.state === 'ground') {
    const s = placement(p, buildMode); showGhost(exists(s) ? null : s, p.wood >= BUILD_COST); // no red ghost sitting over a piece you just placed
    if (mouseL) placeBuild(false);
  } else showGhost(null);
  // consumables
  const inUse = tickUse(p, dt, using);
  if (using && (!p.item || p.item.n !== nBefore || p.item !== useItem)) useLatch = false; // one item used: tap again for the next
  $('useBar').classList.toggle('hidden', !inUse);
  if (inUse && p.item && USES[p.item.id]) $('useBar').firstChild.style.width = (p.useT / USES[p.item.id].time * 100) + '%';
  // shooting
  if (mouseL && !buildMode && p.state === 'ground' && p.weapon && !p.down) {
    const o = camera.position.clone(), d = camera.getWorldDirection(tmp).clone();
    // start the ray beside the player so walls behind the camera don't block it
    const skip = Math.max(0, tmp2.subVectors(p.eye(), o).dot(d));
    o.addScaledVector(d, skip);
    const muzzle = p.model.userData.gun.getWorldPosition(new THREE.Vector3());
    const fired = fireWeapon(p, o, d, muzzle);
    if (fired && p.weapon && !p.weapon.melee) { const r = RECOIL[p.item.id] || RECOIL.pistol; punch.p += r[0] * (p.aiming ? 0.6 : 1); punch.y += (Math.random() - 0.5) * 2 * r[1] * (p.aiming ? 0.6 : 1); }
    if (fired && p.weapon && !p.weapon.melee) kick += p.item.id === 'sniper' ? 0.06 : p.item.id === 'shotgun' ? 0.05 : p.item.id === 'ar' ? 0.006 : 0.012; // the AR climbs half as much
    if (fired && (p.item?.id === 'shotgun' || p.item?.id === 'sniper')) mouseL = false;
  }
  // grenades: click to throw along the crosshair
  if (mouseL && !buildMode && p.state === 'ground' && p.item && THROWS[p.item.id] && !p.down) {
    if (throwGrenade(p, camera.getWorldDirection(tmp).clone())) mouseL = false;
  }
  // walk-over pickups: ammo & wood
  for (const e of [...loot.items]) if (e.it.kind && Math.abs(e.pos.x - p.pos.x) < 1.6 && Math.abs(e.pos.z - p.pos.z) < 1.6 && Math.abs(e.pos.y - p.pos.y) < 1.6) { if (takeItem(p, e)) sfx('pickup', 0.3); }
}
// recoil you can feel: each shot kicks the view up (and a touch sideways), then it springs back. [up, sideways] per weapon
const RECOIL = { pistol: [0.022, 0.006], smg: [0.009, 0.0025], ar: [0.016, 0.006], dukear: [0.014, 0.005], shotgun: [0.06, 0.012], sniper: [0.085, 0.01] };
const punch = { p: 0, y: 0 };
let kick = 0, crossHTML = null, maxShown = false, roadT = 0, namedRoads = null, reviveT = 0, reviveId = 0, matesT = 0;
// teams: hold E for 4 s next to a knocked-down teammate to get them back up
function tickRevive(p, dt) {
  if (!G.net || !G.teamMode) return;
  const mate = !p.down && p.state === 'ground' && keys.has('KeyE') ? G.actors.find(a => a !== p && a.alive && a.down && a.team === p.team && Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < 3.5) : null;
  if (!mate) { if (reviveT > 0) { reviveT = 0; $('useBar').classList.add('hidden'); } return; }
  if (reviveId !== mate.id || reviveT === 0) { reviveId = mate.id; reviveT = 0; G.net.reviving(mate.id); }
  reviveT += dt; $('useBar').classList.remove('hidden'); $('useBar').firstChild.style.width = Math.min(100, reviveT / 4 * 100) + '%';
  if (reviveT >= 4) { G.net.revive(mate.id); reviveT = 0; $('useBar').classList.add('hidden'); }
}
function matesHUD(dt) { // teammates' health along the left
  if ((matesT -= dt) > 0) return; matesT = 0.2; const mates = teamAll(); $('mates').classList.toggle('hidden', !mates.length); if (!mates.length) return;
  $('mates').innerHTML = mates.map((a, i) => `<div style="border-left:5px solid ${MATE_COLS[i % 4]}" class="m${!a.alive ? ' out' : a.down ? ' down' : ''}">${esc(a.name)}${a.down && a.alive ? ' · DOWN' : ''}<i><b style="width:${a.alive ? Math.max(0, Math.min(100, a.hp)) : 0}%"></b></i><i class="sh"><b style="width:${a.alive ? Math.max(0, Math.min(100, a.shield || 0)) : 0}%"></b></i></div>`).join('');
}
function updateCamera(dt) {
  const p = G.player;
  if (!p) return;
  const zoomT = p.aiming ? 1 : 0; aimZoom = lerp(aimZoom, zoomT, Math.min(1, dt * 12));
  const sniper = p.item?.id === 'sniper' && aimZoom > 0.6;
  $('scope').style.display = sniper ? 'block' : 'none'; document.body.classList.toggle('scoped', sniper);
  p.model.visible = p.alive && p.state !== 'bus' && !sniper;
  // indoors (a ceiling overhead): pull the camera in, lift it a little and widen the view
  const inBell = p.alive && p.state === 'ground' && W.bellIn && W.bellIn(p.pos.x, p.pos.z, p.pos.y);
  const indoor = p.alive && p.state === 'ground' && (inBell || ceilingAt(p.pos.x, p.pos.z, p.pos.y + 1.9) < p.pos.y + 8) ? 1 : 0;
  indoorK = lerp(indoorK, indoor, Math.min(1, dt * 5));
  const fov = sniper ? 16 : lerp((p.sprint ? 78 : 70) + indoorK * 8, 50, aimZoom);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 10)); camera.updateProjectionMatrix(); }
  kick = Math.max(0, kick - dt * 0.4); p.pitch = Math.min(1.2, p.pitch + kick * dt * 8);
  let pivot, dist, side, up;
  if (!p.alive && G.spec && G.spec.alive) { // watching a party member: sit behind their shoulder
    const t = G.spec, c = t.pos, yw = t.yaw || 0, tx = c.x + Math.sin(yw) * 6, tz = c.z + Math.cos(yw) * 6, ty = c.y + 3.2, k = Math.min(1, dt * 6);
    camera.position.set(lerp(camera.position.x, tx, k), lerp(camera.position.y, ty, k), lerp(camera.position.z, tz, k)); camera.lookAt(c.x, c.y + 1.4, c.z); return;
  }
  if (!p.alive) { // spectate the killer or orbit our spot
    const t = p.killer && p.killer.alive ? p.killer : null; const c = t ? t.pos : p.pos;
    const a = G.time * 0.25; camera.position.set(c.x + Math.cos(a) * 9, c.y + 6, c.z + Math.sin(a) * 9); camera.lookAt(c.x, c.y + 1.2, c.z); return;
  }
  if (G.phase === 'over' && G.won) { /* victory: the camera swings in close and circles you */
    const t = (performance.now() - G.wonAt) / 1000, c = p.pos, a = p.yaw + 0.6 + t * 0.42, r = 9 - 3.6 * Math.min(1, t / 1.6) ** 2 * (3 - 2 * Math.min(1, t / 1.6));
    const h = tmp2.set(c.x, c.y + 1.3, c.z), d = tmp.set(Math.sin(a), (0.6 + Math.max(0, 1.2 - t)) / r, Math.cos(a)).normalize(); /* keep the camera on your side of any wall */
    const hitT = rayWorld(h, d, r + 0.5), rr = Math.max(1.6, Math.min(r, hitT - 0.45));
    p.model.visible = true; camera.position.copy(h).addScaledVector(d, rr); camera.lookAt(c.x, c.y + 1.15 - 1.5 * Math.min(1, t / 3), c.z); return; /* tilts down as the summary comes up, so you stay in the top half */
  }
  if (p.state === 'bus') {
    const bp = busPos(bus.t, tmp2);
    const a = p.yaw; camera.position.set(bp.x + Math.sin(a) * 40 * Math.cos(p.pitch * 0.5), bp.y + 12 - p.pitch * 25, bp.z + Math.cos(a) * 40);
    camera.lookAt(bp.x - Math.sin(a) * 90, bp.y - 38, bp.z - Math.cos(a) * 90); return; // look past the bus down at campus
  }
  if (p.state === 'fall' || p.state === 'glide') { dist = 9; side = 0; up = 2.7; }
  else { dist = lerp(lerp(4.6, 2.9, indoorK), 2.4, aimZoom); /* a little further back than before; aiming unchanged */ side = lerp(lerp(0.75, 0.6, indoorK), 0.95, aimZoom); up = lerp(lerp(0.15, 0.4, indoorK), 0.1, aimZoom); }
  pivot = tmp.set(p.pos.x, p.pos.y + 1.65 + up, p.pos.z);
  const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
  const fx = -Math.sin(p.yaw) * cp, fy = sp, fz = -Math.cos(p.yaw) * cp;
  const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
  const want = camOff.set(pivot.x - fx * dist + rx * side, pivot.y - fy * dist, pivot.z - fz * dist + rz * side);
  // pull the camera in front of walls
  const d = tmp2.subVectors(want, pivot); const L = d.length(); d.divideScalar(L);
  const hit = Math.min(rayWorld(pivot, d, L + 0.3), L + 0.3);
  camera.position.copy(pivot).addScaledVector(d, Math.max(0.3, Math.min(L, hit - 0.3)));
  if (W.bellIn && p.state === 'ground' && W.bellIn(p.pos.x, p.pos.z, p.pos.y)) W.bellClamp(camera.position, 2.05); // climbing the Bell Tower: keep the camera inside the shaft
  if (camera.position.y < 0.3) camera.position.y = 0.3;
  camera.lookAt(camera.position.x + fx, camera.position.y + fy, camera.position.z + fz);
  if (punch.p || punch.y) { camera.rotateX(punch.p); camera.rotateY(punch.y); const k = Math.exp(-dt * 14); punch.p *= k; punch.y *= k; if (Math.abs(punch.p) + Math.abs(punch.y) < 1e-4) punch.p = punch.y = 0; }
}

// ---------------- effects ----------------
const fxGroup = new THREE.Group(); scene.add(fxGroup);
const puffGeo = new THREE.SphereGeometry(0.25, 6, 4), cubeGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
const puffMat = new THREE.MeshBasicMaterial({ color: 0xdddddd, transparent: true, opacity: 0.8 });
/* muzzle flash: a spiky cartoon star facing out of the barrel, two flame petals along it and a soft glow, all additive; shared, never disposed */
const FLASH = (() => {
  const add = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const star = (n, r0, r1) => { const sh = new THREE.Shape(); for (let k = 0; k <= n * 2; k++) { const a = k / (n * 2) * Math.PI * 2, r = k % 2 ? r0 : r1; k ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(r, 0); } return new THREE.ShapeGeometry(sh); };
  const petal = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.09, -0.12), new THREE.Vector2(0, -0.55), new THREE.Vector2(-0.09, -0.12)])); petal.rotateX(Math.PI / 2); /* lies along -z */
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,190,1)'); gr.addColorStop(0.35, 'rgba(255,190,80,0.55)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  return { outer: star(7, 0.09, 0.3), inner: star(5, 0.05, 0.16), petal, mO: add(0xff9a2e), mI: add(0xfff4c0), mP: add(0xffc14d),
    mG: new THREE.SpriteMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }) };
})();
const FLASH_SIZE = { smg: 0.95, ar: 1.15, dukear: 1.15, shotgun: 1.7, sniper: 1.9 };
function makeFlash(size) {
  const g = new THREE.Group(), o = new THREE.Mesh(FLASH.outer, FLASH.mO), i = new THREE.Mesh(FLASH.inner, FLASH.mI); i.position.z = -0.005;
  g.add(o, i); for (const r of [0, Math.PI / 2]) { const p = new THREE.Mesh(FLASH.petal, FLASH.mP); p.rotation.z = r; g.add(p); }
  const s = new THREE.Sprite(FLASH.mG); s.scale.setScalar(1.1); g.add(s);
  g.rotation.z = Math.random() * Math.PI; g.userData.s = size * (0.85 + Math.random() * 0.3); g.scale.setScalar(g.userData.s); g.renderOrder = 5; return g;
}
function updateFx(dt) {
  tickHoles(dt);
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += dt;
    if (!f.obj) {
      if (f.kind === 'tracer') {
        const g = new THREE.BufferGeometry().setFromPoints([f.a, f.b]);
        f.obj = new THREE.Line(g, new THREE.LineBasicMaterial({ color: f.mine ? 0xfff2a8 : 0xffd0a0, transparent: true, opacity: 0.9 }));
      } else if (f.kind === 'shards') {
        f.obj = new THREE.Group(); f.parts = []; const gm = new THREE.MeshBasicMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.8 });
        for (let k = 0; k < 16; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(rand(0.08, 0.25), rand(0.08, 0.3)), gm); m.material.side = THREE.DoubleSide; m.position.copy(f.pos).add(new THREE.Vector3(rand(-.6, .6), rand(-.8, .8), rand(-.6, .6))); f.parts.push({ m, v: new THREE.Vector3(rand(-3, 3), rand(0, 3), rand(-3, 3)) }); f.obj.add(m); }
      } else if (f.kind === 'poof' || f.kind === 'debris') {
        f.obj = new THREE.Group(); f.parts = [];
        for (let k = 0; k < (f.kind === 'poof' ? 14 : 8); k++) {
          const m = new THREE.Mesh(cubeGeo, f.kind === 'poof' ? toon(pick([CAROLINA, 0xffffff, NAVY])) : toon(0xc8955b));
          m.position.copy(f.pos).add(new THREE.Vector3(rand(-.5, .5), rand(0.5, 2), rand(-.5, .5)));
          f.parts.push({ m, v: new THREE.Vector3(rand(-4, 4), rand(2, 7), rand(-4, 4)) }); f.obj.add(m);
        }
      } else if (f.kind === 'boom') { // cartoon explosion: a spiky comic burst, a flash, puffy fireballs that pop out and turn to smoke, a ground ring, sparks
        f.obj = new THREE.Group(); f.obj.position.copy(f.pos); f.mats = []; const M = (c, o = 1) => { const mt = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }); f.mats.push(mt); return mt; };
        const star = (r0, r1, n) => { const s = new THREE.Shape(); for (let k = 0; k <= n * 2; k++) { const a = k / (n * 2) * Math.PI * 2, r = (k % 2 ? r0 : r1) * (0.85 + 0.3 * Math.random()); k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); };
        f.burst = new THREE.Group(); f.burst.add(new THREE.Mesh(star(0.55, 1.15, 11), M(0xff5a1a))); { const inner = new THREE.Mesh(star(0.35, 0.8, 9), M(0xffe14d)); inner.position.z = 0.02; f.burst.add(inner); } f.obj.add(f.burst);
        f.flash = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), M(0xfffbe0, 0.95)); f.obj.add(f.flash);
        f.balls = []; for (let k = 0; k < 9; k++) { const d = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize(), b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), M(0xffa01f)); b.userData = { d, s: 0.45 + Math.random() * 0.4, sp: 0.5 + Math.random() * 0.5 }; f.obj.add(b); f.balls.push(b); }
        f.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), M(0xfff1c2, 0.8)); f.ring.rotation.x = -Math.PI / 2; f.ring.position.y = -0.06; f.obj.add(f.ring);
        f.sparks = []; for (let k = 0; k < 12; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.5), M(0xffe14d)); s.userData.v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(9 + Math.random() * 6); f.obj.add(s); f.sparks.push(s); }
      } else if (f.kind === 'mflash') {
        const a = f.actor, size = FLASH_SIZE[f.id] || 0.9;
        if (a) { const tip = a.model && a.model.visible && a.model.userData.gun && gunTip(a);
          if (!tip || a.pos.distanceToSquared(camera.position) > 150 * 150) { G.fx.splice(i, 1); continue; }
          f.obj = makeFlash(size); f.obj.position.copy(tip); a.model.userData.gun.add(f.obj); /* rides on the gun */
        } else { f.obj = makeFlash(size); f.obj.position.copy(f.pos); f.obj.lookAt(f.pos.clone().sub(f.dir)); fxGroup.add(f.obj); }
        continue;
      } else { f.obj = new THREE.Mesh(puffGeo, puffMat); f.obj.position.copy(f.pos); }
      fxGroup.add(f.obj);
    }
    if (f.kind === 'mflash') { const k = f.t / 0.06; f.obj.scale.setScalar(f.obj.userData.s * (1 + 0.35 * Math.max(0, Math.min(1, k)))); f.obj.visible = k < 1; if (k >= 1) { f.obj.parent?.remove(f.obj); G.fx.splice(i, 1); } continue; }
    const life = { tracer: 0.07, puff: 0.3, chip: 0.25, poof: 0.9, debris: 0.7, boom: 1.1, shards: 0.8 }[f.kind];
    if (f.kind === 'boom') { const t = f.t, R = f.r, pop = x => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2); // ease-out with a springy overshoot
      // comic burst: snaps open, wobbles, faces the camera, then shrinks away
      const bk = Math.min(1, t / 0.12), bs = t < 0.12 ? pop(bk) : Math.max(0, 1 - (t - 0.3) / 0.25); f.burst.scale.setScalar(R * 0.55 * Math.max(0, bs) * (1 + 0.06 * Math.sin(t * 60)));
      f.burst.quaternion.copy(camera.quaternion); f.burst.rotateZ(t * 1.5); f.burst.visible = bs > 0.01;
      f.flash.scale.setScalar(R * 0.35 * Math.min(1, t / 0.05) * Math.max(0, 1 - t / 0.18)); f.flash.visible = t < 0.18;
      for (const b of f.balls) { const u = b.userData, k = Math.min(1, t / (0.22 * u.sp + 0.08)), grow = pop(k), fade = Math.max(0, 1 - Math.max(0, t - 0.35) / 0.7);
        b.position.copy(u.d).multiplyScalar(R * 0.42 * grow); b.position.y += t * t * 1.5; b.scale.setScalar(R * 0.2 * u.s * (0.4 + 0.6 * grow) * (0.55 + 0.45 * fade) * (t > 0.35 ? 1 + (t - 0.35) * 0.6 : 1));
        const c = Math.min(1, t / 0.45); b.material.color.setRGB(1 - c * 0.62, 0.63 - c * 0.28 + (t < 0.1 ? 0.3 : 0), 0.12 + c * 0.2); b.material.opacity = fade; } // yellow-orange fire, cooling to grey smoke
      { const k = Math.min(1, t / 0.45); f.ring.scale.setScalar(0.3 + R * 1.1 * (1 - Math.pow(1 - k, 3))); f.ring.material.opacity = 0.8 * (1 - k); }
      for (const s of f.sparks) { const v = s.userData.v; v.y -= 20 * dt; s.position.addScaledVector(v, dt); s.lookAt(s.position.clone().add(v).add(f.obj.position)); s.visible = t < 0.6; } }
    if (f.kind === 'puff' || f.kind === 'chip') f.obj.scale.setScalar(1 + f.t * 6);
    if (f.parts) for (const q of f.parts) { q.v.y -= 18 * dt; q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += dt * 5; }
    if (f.t > life) { fxGroup.remove(f.obj); if (f.kind === 'tracer') { f.obj.geometry.dispose(); f.obj.material.dispose(); } if (f.kind === 'boom') { f.obj.traverse(o => o.geometry?.dispose()); f.mats.forEach(mt => mt.dispose()); } G.fx.splice(i, 1); }
  }
}
// damage numbers
const dmgLayer = $('dmgLayer'); const nums = [];
function dmgNumber(pos, amt, cls, who) {
  /* shotgun pellets from one blast land together: hits on the same target within 0.1 s add up into one number */
  const prev = who && nums.find(n => n.who === who && n.t < 0.1);
  if (prev) { prev.amt += amt; prev.el.textContent = Math.round(prev.amt); if (cls === 'h' || (cls === 's' && prev.el.className === '')) prev.el.className = cls; return; }
  const el = document.createElement('div'); el.textContent = amt; el.className = cls; dmgLayer.appendChild(el);
  nums.push({ el, who, amt, pos: pos.clone().add(new THREE.Vector3(rand(-.4, .4), 2.2, rand(-.4, .4))), t: 0 }); el.textContent = Math.round(amt);
}
/* harvesting: a floating "+10" with the wood icon where the pickaxe landed (bigger and blue on a weak-spot hit) */
function woodNumber(pos, n, crit) {
  const el = document.createElement('div'); el.className = 'wd' + (crit ? ' crit' : '');
  el.innerHTML = ($('wood').querySelector('svg')?.outerHTML || '') + '<b>+' + n + '</b>'; dmgLayer.appendChild(el);
  nums.push({ el, amt: n, pos: pos.clone().add(new THREE.Vector3(rand(-.2, .2), 0.35, rand(-.2, .2))), t: 0 });
}
G.onHarvest = (pt, n) => woodNumber(pt, n, false);
function updateNums(dt) {
  for (let i = nums.length - 1; i >= 0; i--) {
    const n = nums[i]; n.t += dt; n.pos.y += dt * 1.2;
    const v = tmp.copy(n.pos).project(camera);
    if (v.z > 1 || n.t > 0.9) { if (n.t > 0.9) { n.el.remove(); nums.splice(i, 1); } else n.el.style.display = 'none'; continue; }
    n.el.style.display = ''; n.el.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; n.el.style.top = ((1 - v.y) / 2 * innerHeight) + 'px'; n.el.style.opacity = 1 - n.t / 0.9;
  }
}
let hitT = 0, hurtT = 0;
G.onDamage = (t, amt, src, head, shield) => {
  if (src === G.player && t !== G.player) { hitT = 0.25; $('hitm').classList.toggle('head', !!head); dmgNumber(t.pos, amt, head ? 'h' : shield ? 's' : '', t); }
  if (t === G.player) { hurtT = 0.5; sfx('hurt', 0.35); }
};
G.onKill = (t, src) => {
  onNPCKilled(t);
  if (t.npc === 'boss' && src === G.player) { sfx('kill', 0.9); banner('The Duke Devil is down!', 'He dropped the Duke AR'); feed(`<span class="me">${esc(src.name)}</span> took down <b>The Duke Devil</b>`); return; }
  if (t.npc === 'boss') { feed(`${esc(src ? src.name : 'The storm')} took down <b>The Duke Devil</b>`); return; }
  const by = src ? src.name : 'The storm';
  feed(src === G.player ? `<span class="me">${esc(by)}</span> eliminated <b>${esc(t.name)}</b>` : t === G.player ? `<b>${esc(by)}</b> eliminated <span class="me">you</span>` : `${esc(by)} eliminated <b>${esc(t.name)}</b>`);
  if (src === G.player) {
    sfx('kill', 0.8); // your elimination sound
    const dp = deptOf(t.name), r = RMP[t.name], line = (dp ? (/^(Leadership|Athletics|Student Body President)$/.test(dp) ? dp : dp + ' department') + (r ? ' · ' : '') : '') + (r ? (r.wta != null && (r.q == null || Math.random() < 0.5) ? `${r.wta}% would take again` : `Rate My Professor score ${r.q}/5`) : dp ? '' : `${G.player.kills} elim${G.player.kills > 1 ? 's' : ''}`);
    banner('Eliminated ' + t.name, line);
  }
  if (t === G.player) { const m = partyLeft(); if (m) { banner('You\'re out', `Spectating ${m.name} · ◀ ▶ to switch`); specOn(m); document.exitPointerLock?.(); } else endGame(false); }
  else if (G.spec === t) { const n = partyLeft(); if (n) specOn(n); else if (!G.player.alive && G.phase !== 'over') endGame(false); } // whoever you were watching is out: watch the next, or it's over
  else if (!G.net && G.player.alive && G.actors.filter(a => a.alive && !a.npc).length === 1) endGame(true);
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function feed(html) {
  const el = document.createElement('div'); el.innerHTML = html; $('feed').prepend(el);
  while ($('feed').children.length > 5) $('feed').lastChild.remove();
  setTimeout(() => el.remove(), 6000);
}
let bannerT = 0;
function banner(t, sub = '') { const b = $('banner'); b.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; b.appendChild(s); } b.style.opacity = 1; bannerT = 2.6; }

// ---------------- HUD ----------------
const mini = $('mini').getContext('2d'), big = $('bigMap').getContext('2d');
let hudT = 0, lastPlace = null;
function fmt(t) { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
function drawCircle(ctx, c, k, ox, oz, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.arc((c.x - ox) * k, (c.z - oz) * k, Math.max(0, c.r * k), 0, 7); ctx.stroke(); }
// red map marker for the Athlete Scooter of Death while it is still lying somewhere
function scooterOnGround() { const e = loot.items.find(e => e.it.id === 'scooter'); return e ? e.pos : null; }
function jordansOnGround() { const e = loot.items.find(e => e.it.id === 'jordans'); return e ? e.pos : null; }
function shoeIcon(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#e53935'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-7, 5); ctx.lineTo(-7, -5); ctx.lineTo(-2, -5); ctx.lineTo(-1, -1); ctx.quadraticCurveTo(6, 0, 8, 3); ctx.lineTo(8, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function scooterIcon(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#e53935'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(5, 4); ctx.moveTo(4, 4); ctx.lineTo(2, -6); ctx.moveTo(-1, -6); ctx.lineTo(5, -6); ctx.stroke();
  ctx.fillStyle = '#fff'; for (const wx of [-6, 5]) { ctx.beginPath(); ctx.arc(wx, 5.5, 2, 0, 7); ctx.fill(); }
  ctx.restore();
}
// map markers for the boss (red, with horns) and friendly NPCs (green heart)
function npcIcon(ctx, x, y, s, a) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = a.npc === 'boss' ? '#d32f2f' : '#2e9e4f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff';
  if (a.npc === 'boss') { ctx.beginPath(); ctx.arc(0, 2, 5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5, -1); ctx.lineTo(-7, -8); ctx.lineTo(-2, -3); ctx.moveTo(5, -1); ctx.lineTo(7, -8); ctx.lineTo(2, -3); ctx.fill(); }
  else if (a.talk === 'madison') { // a closed book with a cross on the cover
    ctx.fillRect(-6, -7, 12, 14); ctx.fillStyle = '#2e9e4f'; ctx.fillRect(-4.6, -5.6, 1.2, 11.2); ctx.fillRect(0.6, -4.5, 1.4, 7); ctx.fillRect(-1.6, -2.4, 5.8, 1.4); ctx.fillStyle = '#fff'; }
  else { ctx.beginPath(); ctx.moveTo(0, 6); ctx.bezierCurveTo(-9, -1, -5, -8, 0, -3); ctx.bezierCurveTo(5, -8, 9, -1, 0, 6); ctx.fill(); }
  ctx.restore();
}
// teammates on the maps (Duos/Squads): a coloured arrow each, red while knocked down; on the minimap they stick to the edge when out of view
const MATE_COLS = ['#6dff5a', '#ff9800', '#e91e63', '#00bcd4'];
const teamAll = () => !G.net || !G.player ? [] : G.teamMode && G.player.team ? G.actors.filter(a => a !== G.player && a.team === G.player.team) : G.player.party ? G.actors.filter(a => a !== G.player && a.party === G.player.party) : []; /* your team, or in Rivals your party */
const teammates = () => teamAll().map((a, i) => [a, i]).filter(([a]) => a.alive); // each keeps its colour for the whole match
function pingIcon(ctx, x, y, s, col) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col; ctx.strokeStyle = '#13294b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(7, 0); ctx.lineTo(0, 9); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
function mateIcon(ctx, x, y, s, a, i, label) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (label) { ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#13294b'; ctx.strokeText(a.name, 0, -15); ctx.fillStyle = '#fff'; ctx.fillText(a.name, 0, -15); }
  ctx.rotate(-(a.yaw || 0)); ctx.fillStyle = a.down ? '#e53935' : MATE_COLS[i % 4]; ctx.strokeStyle = '#13294b'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawMinimap() {
  const p = G.player, S = 200, view = 260, k = S / view;
  const img = W.mapCanvas, ik = img.width / W.size;
  mini.save(); mini.fillStyle = '#13294b'; mini.fillRect(0, 0, S, S);
  const cx = p.pos.x, cz = p.pos.z;
  mini.drawImage(img, (cx - view / 2 + W.size / 2) * ik, (cz - view / 2 + W.size / 2) * ik, view * ik, view * ik, 0, 0, S, S);
  mini.translate(S / 2, S / 2);
  const s = G.storm;
  if (s) {
    mini.fillStyle = 'rgba(100,50,190,.35)'; mini.beginPath(); mini.rect(-S, -S, 2 * S, 2 * S); { const ax = (s.cur.x - cx) * k, ay = (s.cur.z - cz) * k, ar = Math.max(0, s.cur.r * k); mini.moveTo(ax + ar, ay); mini.arc(ax, ay, ar, 0, Math.PI * 2, true); } mini.fill();
    drawCircle(mini, s.cur, k, cx, cz, '#b28cff', 2); if (s.next) drawCircle(mini, s.next, k, cx, cz, '#fff', 2);
  }
  for (const q of G.map.pois) { const x = (q.x - cx) * k, y = (q.z - cz) * k; if (Math.abs(x) < S / 2 && Math.abs(y) < S / 2) { mini.fillStyle = '#f5c542'; mini.beginPath(); mini.arc(x, y, 4, 0, 7); mini.fill(); } }
  drawAreaNames(mini, (x, z) => [(x - cx) * k, (z - cz) * k], 11);
  { const sc = scooterOnGround(); if (sc) { const x = (sc.x - cx) * k, y = (sc.z - cz) * k; if (Math.abs(x) < S / 2 && Math.abs(y) < S / 2) scooterIcon(mini, x, y, 0.7); } }
  { const sc = jordansOnGround(); if (sc) { const x = (sc.x - cx) * k, y = (sc.z - cz) * k; if (Math.abs(x) < S / 2 && Math.abs(y) < S / 2) shoeIcon(mini, x, y, 0.7); } }
  for (const a of G.actors) if (a.npc && a.alive) { const x = (a.pos.x - cx) * k, y = (a.pos.z - cz) * k; if (Math.abs(x) < S / 2 && Math.abs(y) < S / 2) npcIcon(mini, x, y, 0.65, a); }
  for (const q of PINGS.values()) { let x = (q.at.x - cx) * k, y = (q.at.z - cz) * k; const m = Math.max(Math.abs(x), Math.abs(y)), lim = S / 2 - 8; if (m > lim) { x *= lim / m; y *= lim / m; } pingIcon(mini, x, y, 0.8, q.col); }
  teammates().forEach(([a, i]) => { let x = (a.pos.x - cx) * k, y = (a.pos.z - cz) * k; const m = Math.max(Math.abs(x), Math.abs(y)), lim = S / 2 - 10; if (m > lim) { x *= lim / m; y *= lim / m; } mateIcon(mini, x, y, 1.05, a, i); });
  mini.rotate(-p.yaw); mini.fillStyle = '#fff'; mini.strokeStyle = '#13294b'; mini.lineWidth = 2;
  mini.beginPath(); mini.moveTo(0, -9); mini.lineTo(6, 7); mini.lineTo(0, 3); mini.lineTo(-6, 7); mini.closePath(); mini.fill(); mini.stroke();
  mini.restore();
}
function drawBigMap() {
  /* crop to the playable rectangle and centre it (the ground image is a square round the old origin) */
  const B = W.bounds, side = Math.max(B[2] - B[0], B[3] - B[1]) + 150, ox = (B[0] + B[2]) / 2 - side / 2, oz = (B[1] + B[3]) / 2 - side / 2;
  const S = 900, k = S / side, tf = (x, z) => [(x - ox) * k, (z - oz) * k];
  big.drawImage(styledMapBase(S, side, ox, oz, tf), 0, 0);
  const s = G.storm;
  if (s) {
    const [x, y] = tf(s.cur.x, s.cur.z);
    big.fillStyle = 'rgba(100,50,190,.35)'; big.beginPath(); big.rect(0, 0, S, S); { const ar = Math.max(0, s.cur.r * k); big.moveTo(x + ar, y); big.arc(x, y, ar, 0, Math.PI * 2, true); } big.fill();
    big.strokeStyle = '#b28cff'; big.lineWidth = 3; big.beginPath(); big.arc(x, y, Math.max(0, s.cur.r * k), 0, 7); big.stroke();
    if (s.next) { const [a, b] = tf(s.next.x, s.next.z); big.strokeStyle = '#fff'; big.beginPath(); big.arc(a, b, s.next.r * k, 0, 7); big.stroke(); }
  }
  if (G.phase === 'bus' && bus) { const [a, b] = tf(bus.a.x, bus.a.z), [c, d] = tf(bus.b.x, bus.b.z); big.setLineDash([10, 8]); big.strokeStyle = '#f5c542'; big.lineWidth = 3; big.beginPath(); big.moveTo(a, b); big.lineTo(c, d); big.stroke(); big.setLineDash([]); }
  big.font = '20px "Luckiest Guy", sans-serif'; big.textAlign = 'center'; big.lineJoin = 'round';
  { const sc = scooterOnGround(); if (sc) { const [x, y] = tf(sc.x, sc.z); scooterIcon(big, x, y, 1.2); } }
  { const sc = jordansOnGround(); if (sc) { const [x, y] = tf(sc.x, sc.z); shoeIcon(big, x, y, 1.2); } }
  for (const a of G.actors) if (a.npc && a.alive) { const [x, y] = tf(a.pos.x, a.pos.z); npcIcon(big, x, y, 1.1, a); }
  drawAreaNames(big, tf, 17, true);
  for (const q of PINGS.values()) { const [x, y] = tf(q.at.x, q.at.z); pingIcon(big, x, y, 1.4, q.col); }
  teammates().forEach(([a, i]) => { const [x, y] = tf(a.pos.x, a.pos.z); mateIcon(big, x, y, 1.7, a, i, true); });
  big.font = '800 13px Nunito, sans-serif';
  const p = G.player, [px, py] = tf(p.pos.x, p.pos.z);
  big.save(); big.translate(px, py); big.rotate(-p.yaw); big.fillStyle = '#fff'; big.strokeStyle = '#13294b'; big.lineWidth = 3;
  big.beginPath(); big.moveTo(0, -13); big.lineTo(9, 10); big.lineTo(0, 5); big.lineTo(-9, 10); big.closePath(); big.fill(); big.stroke(); big.restore();
}
function updateHud(dt) {
  const p = G.player; if (!p) return;
  hitT -= dt; hurtT -= dt; bannerT -= dt;
  $('hitm').style.opacity = hitT > 0 ? Math.min(1, hitT / 0.08) : 0; $('hitm').style.transform = `scale(${1 + Math.max(0, hitT - 0.17) * 5})`;
  $('vig').style.opacity = Math.max(0, hurtT * 1.6) + (p.alive && p.hp < 30 ? 0.35 : 0);
  if (bannerT < 0) $('banner').style.opacity = 0;
  const s = G.storm, out = s && p.state === 'ground' && Math.hypot(p.pos.x - s.cur.x, p.pos.z - s.cur.z) > s.cur.r;
  $('stormVig').style.opacity = out ? 1 : 0;
  // crosshair spread
  const w = p.weapon, sp = w && !w.melee ? (p.aiming ? w.aim : w.spread) + (p.onGround ? 0 : 0.03) : 0.01;
  const tight = w && (w === WEAPONS.ar || w === WEAPONS.dukear || /Assault|Duke AR/.test(w.name || '')) ? 0.55 : 1; // AR: a tighter cross
  const gap = (4 + sp * 520 / (camera.fov / 70)) * tight;
  // crosshair shape per item: ring for meds & grenades, "( )" for the shotgun, the regular cross for everything else
  const cid = p.item?.id, dot = '<i style="left:-1px;top:-1px;width:2px;height:2px"></i>';
  let ch;
  if (buildMode || p.state === 'bus') ch = ''; // no crosshair while riding the P2P Express
  else if (cid && (USES[cid] || THROWS[cid])) ch = `<b class="ring" style="left:-11px;top:-11px;width:22px;height:22px"></b>` + dot;
  else if (cid === 'pickaxe') ch = `<b class="ring" style="left:-7px;top:-7px;width:14px;height:14px"></b><i style="left:-2px;top:-2px;width:4px;height:4px;border-radius:50%"></i>`; // pickaxe: a small circle with a dot
  else if (cid === 'shotgun') { const g2 = gap * 0.8 + 6, hgt = 14 + gap * 0.9; ch = `<b class="par l" style="left:${-g2 - 10}px;top:${-hgt / 2}px;width:20px;height:${hgt}px"></b><b class="par r" style="left:${g2 - 10}px;top:${-hgt / 2}px;width:20px;height:${hgt}px"></b>` + dot; }
  else ch = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([x, y]) => `<i style="left:${x * gap - (x ? (x > 0 ? 0 : 10) : 1)}px;top:${y * gap - (y ? (y > 0 ? 0 : 10) : 1)}px;width:${x ? 10 : 2}px;height:${y ? 10 : 2}px"></i>`).join('') + dot;
  if (ch !== crossHTML) $('cross').innerHTML = crossHTML = ch;
  hudT -= dt; if (hudT > 0) return; hudT = 0.08;
  const aliveN = G.actors.filter(a => a.alive && !a.npc).length; $('alive').textContent = aliveN; $('kills').textContent = p.kills;
  // big announcements as the field thins out (re-armed whenever the count is back above them, i.e. each new match)
  if (aliveN > 10) annTen = false; if (aliveN > 2) annTwo = false;
  if (G.phase === 'play' && p.alive) {
    if (!annTen && aliveN <= 10 && aliveN > 2) { annTen = true; banner(aliveN + ' people remaining'); sfx('elim', 0.5); }
    if (!annTwo && aliveN === 2) { annTwo = true; banner('Last two remaining', 'Only one of you walks away'); sfx('elim', 0.6); }
  }
  $('shB').firstChild.style.width = p.shield + '%'; $('shB').lastChild.textContent = Math.ceil(p.shield);
  $('hpB').firstChild.style.width = p.hp + '%'; $('hpB').lastChild.textContent = Math.ceil(p.hp);
  { const hot = p.slots.map((it, i) => {
    const on = i === p.sel && !buildMode, col = it && it.r !== undefined ? RARITY[it.r].c : it ? '#fff' : 'transparent';
    const label = it ? (it.id === 'pickaxe' ? 'Pickaxe' : itemName(it)) : '';
    return `<div class="sl${on ? ' on' : ''}${i ? '' : ' pk'}" style="${it && (SPECIALS[it.id] || (WEAPONS[it.id] && !WEAPONS[it.id].melee && it.r !== undefined)) ? `background:linear-gradient(160deg,${cardCol(it)}ee,${cardCol(it)}aa)` : it && it.r ? `background:linear-gradient(180deg,rgba(19,41,75,.7),${col}66)` : ''}"><span class="k">${i ? i : 'F'}</span>${it && itemPic(it) ? `<img class="ip" src="${itemPic(it)}" alt=""><span class="lb">${esc(label)}</span>` : it && ICONS[it.id] ? ICONS[it.id] + `<span class="lb">${esc(label)}</span>` : esc(label)}${it?.n ? `<span class="n">${it.n}</span>` : ''}${it && it.id !== 'pickaxe' ? `<span class="rb" style="background:${col}"></span>` : ''}</div>`;
  }).join(''); if (hot !== $('hot')._h) { $('hot')._h = hot; $('hot').innerHTML = hot; } } // only touch the DOM when a slot changes (no image reloads every frame)
  const it = p.item;
  $('ammo').innerHTML = p.sprint && !buildMode ? `<span style="font-size:24px">Sprinting</span>` : buildMode ? `<span style="font-size:28px">Building: ${buildMode}</span>` : it && WEAPONS[it.id] && !WEAPONS[it.id].melee ? `${p.reloadT > 0 ? '<span style="font-size:24px">Reloading…</span>' : it.mag} <small>/ ${p.ammo[it.id] || 0}</small>` : '';
  $('woodN').textContent = p.wood;
  { const rk = $('reloadKey'); const need = it && WEAPONS[it.id] && !WEAPONS[it.id].melee && it.mag < WEAPONS[it.id].mag; rk.classList.toggle('hot', !!need && p.reloadT <= 0); rk.firstChild.textContent = keyLabel(bindOf('reload')); }
  // zone info
  if (s) $('zoneInfo').textContent = !s.next ? 'Final circle' : s.shrinking ? `Storm shrinking · ${fmt(s.timer)}` : `Storm moves in ${fmt(s.timer)}`;
  // prompt
  const n = p.alive && p.state === 'ground' ? nearestInteract() : null;
  const pr = $('prompt');
  if (n) { pr.classList.remove('hidden'); pr.innerHTML = n.npc ? `<kbd>E</kbd> Talk to <span style="color:#5cff86">${esc(n.npc.name)}</span>${n.npc.cooldown > 0 ? ` <small>(${Math.ceil(n.npc.cooldown)}s)</small>` : ''}` : n.c ? '<kbd>E</kbd> Open chest' : `<kbd>E</kbd> Pick up <span class="r" style="color:${n.e.it.r !== undefined ? RARITY[n.e.it.r].c : '#fff'}">${n.e.it.r !== undefined ? RARITY[n.e.it.r].n + ' ' : ''}${esc(itemName(n.e.it))}</span>${n.e.it.n ? ' ×' + n.e.it.n : ''}`; }
  else pr.classList.add('hidden');
  // road name at the top of the screen while your feet are on a named road
  roadT -= dt;
  if (roadT <= 0) {
    roadT = 0.25; let nm = '';
    if (p.alive && p.state === 'ground' && p.pos.y < 1) for (const r of namedRoads || (namedRoads = G.map.roads.filter(r => r.n && r.w >= 4))) {
      for (let i = 0; i + 1 < r.p.length && !nm; i++) {
        const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
        const t = Math.max(0, Math.min(1, ((p.pos.x - ax) * ex + (p.pos.z - az) * ez) / L2));
        if (Math.hypot(p.pos.x - ax - ex * t, p.pos.z - az - ez * t) < r.w / 2 + 0.3) nm = r.n;
      }
      if (nm) break;
    }
    const el = $('roadName'); if (el.textContent !== nm) el.textContent = nm; el.classList.toggle('on', !!nm);
  }
  // places
  if (p.state === 'ground') {
    const near = zoneAt(p.pos.x, p.pos.z);
    if (near && near !== lastPlace) banner(near); // only when you walk INTO one of the named areas
    lastPlace = near;
  }
  if (!$('mapOv').classList.contains('hidden')) drawBigMap();
  drawMinimap();
}

// ---------------- named areas (Fortnite-style "you've entered" text) ----------------
const ARBORETUM = [[195.0, -295.3], [269.8, -127.4], [179.5, -82.9], [168.1, -109.3], [128.0, -135.7], [120.6, -146.1], [111.4, -172.3], [103.8, -194.7], [94.5, -220.7], [83.9, -242.7]];
function pip(x, z, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
let zoneCache = null;
function zoneAt(x, z) {
  if (!zoneCache) {
    const poi = k => G.map.pois.find(q => q.k === k), su = poi('suttons');
    zoneCache = { poi, franklin: G.map.roads.filter(r => r.n === 'East Franklin Street'), suX: su ? su.x : -250, quad: quadCenter() };
  }
  const Z = zoneCache, near = (k, r) => { const q = Z.poi(k); return q && Math.hypot(q.x - x, q.z - z) < r; };
  if (near('frat', 48)) return 'Big Frat Court';
  if (near('bell', 30)) return 'The Bell Tower';
  if (near('pit', 34)) return 'The Pit';
  if (near('battle', 42)) return 'The Study Center';
  if (pip(x, z, ARBORETUM)) return 'The Arboretum';
  if (Math.hypot(Z.quad.x - x, Z.quad.z - z) < 50) return 'The Quad';
  if (x > -445 && x < Z.suX + 35) for (const r of Z.franklin) for (let i = 0; i + 1 < r.p.length; i++) {
    const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
    if (Math.hypot(x - ax - ex * t, z - az - ez * t) < 26) return 'Franklin Street';
  }
  return null;
}

// ---------------- area names written on the map ----------------
let areaPts = null;
function areaNames() {
  if (areaPts) return areaPts;
  const poi = k => G.map.pois.find(q => q.k === k), out = [];
  const add = (n, q) => { if (q) out.push([n, q.x, q.z]); };
  add('The Bell Tower', poi('bell')); add('The Pit', poi('pit')); add('The Study Center', poi('battle')); add('Big Frat Court', poi('frat'));
  { const q = quadCenter(); out.push(['The Quad', q.x, q.z]); }
  { let x = 0, z = 0; ARBORETUM.forEach(p => { x += p[0]; z += p[1]; }); out.push(['The Arboretum', x / ARBORETUM.length, z / ARBORETUM.length]); }
  { const su = poi('suttons'), fr = G.map.roads.filter(r => r.n === 'East Franklin Street').flatMap(r => r.p).filter(p => p[0] > -445 && p[0] < (su ? su.x + 35 : -200));
    if (fr.length) { let x = 0, z = 0; fr.forEach(p => { x += p[0]; z += p[1]; }); out.push(['Franklin Street', x / fr.length, z / fr.length]); } }
  for (const [n, lab] of [['Kenan Stadium', 'Kenan Stadium'], ['Hinton James', 'Hojo'], ['Ehringhaus', 'Ehaus'], ['Boshamer Stadium', 'Boshamer Stadium'], ['Old Chapel Hill Cemetery', 'The Cemetery']]) { const pl = (G.map.places || []).find(p => p.n === n); if (pl) out.push([lab, pl.x, pl.z]); }
  if (W.hooker) out.push(['Hooker Fields', W.hooker.x, W.hooker.z]);
  return areaPts = out;
}
function drawAreaNames(ctx, tf, size, island) {
  ctx.save(); ctx.font = `400 ${size}px "Luckiest Guy", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = island ? 'middle' : 'bottom'; ctx.lineJoin = 'round';
  for (const [n0, x, z] of areaNames()) { const n = island ? n0.toUpperCase() : n0, [sx, sy0] = tf(x, z), sy = island ? sy0 : sy0 - 8;
    if (island) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2; ctx.lineWidth = 4; ctx.strokeStyle = '#1b1f2a'; ctx.strokeText(n, sx, sy); ctx.shadowColor = 'transparent'; }
    else { ctx.lineWidth = Math.max(3, size / 4); ctx.strokeStyle = '#13294b'; ctx.strokeText(n, sx, sy); }
    ctx.fillStyle = '#fff'; ctx.fillText(n, sx, sy); }
  ctx.restore();
}
/* the big map, drawn once like a game-island map. The island is not the play polygons' straight edges: they are blurred and
   cut at a wavy threshold, which rounds every corner into a natural coastline that bulges a little past the playable ground.
   Deep ocean, a lighter shallows halo, a sandy beach rim, then the campus painted with soft light and shade. */
let _styled = null;
function styledMapBase(S, side, ox, oz, tf) {
  const key = [S, side, ox, oz].join(); if (_styled && _styled.key === key) return _styled.c;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const c = mk(), x = c.getContext('2d'), ik = W.mapCanvas.width / W.size;
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  // 1. a soft mask of the play area
  const raw = mk(), rx = raw.getContext('2d'); rx.fillStyle = '#fff'; rx.beginPath();
  for (const p of (W.play || [])) { p.forEach((q, i) => { const [a, b] = tf(q[0], q[1]); i ? rx.lineTo(a, b) : rx.moveTo(a, b); }); rx.closePath(); } rx.fill();
  const soft = mk(), sx = soft.getContext('2d'); sx.filter = `blur(${Math.round(S * 0.035)}px)`; sx.drawImage(raw, 0, 0); sx.filter = 'none';
  const sd = sx.getImageData(0, 0, S, S).data;
  // 2. cut it at a wavy level: low values = the coast pushes outward. Two masks: the land, and a wider one for the beach
  const wav = (i, j) => Math.sin(i * 0.021 + 1.7) * Math.sin(j * 0.017 - 0.4) * 0.55 + Math.sin((i + j) * 0.047 + 2.3) * 0.3 + Math.sin(i * 0.09 - j * 0.071) * 0.15;
  const cut = (lv, amp) => { const cv = mk(), cx = cv.getContext('2d'), im = cx.createImageData(S, S), d = im.data;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (j * S + i) * 4, v = sd[k + 3] / 255, t = lv + wav(i, j) * amp, a = Math.max(0, Math.min(1, (v - t) / 0.03 + 0.5));
      d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255; }
    cx.putImageData(im, 0, 0); return cv; };
  const landM = cut(0.36, 0.1), beachM = cut(0.24, 0.1);
  const tint = (mask, fill) => { const cv = mk(), cx = cv.getContext('2d'); cx.drawImage(mask, 0, 0); cx.globalCompositeOperation = 'source-in'; cx.fillStyle = fill; cx.fillRect(0, 0, S, S); return cv; };
  // 3. ocean
  const og = x.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.75); og.addColorStop(0, '#2b7fc4'); og.addColorStop(1, '#14497e'); x.fillStyle = og; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 140; i++) { const r = 20 + rnd() * 90; x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.025)' : 'rgba(0,20,60,.05)'; x.beginPath(); x.ellipse(rnd() * S, rnd() * S, r, r * (0.4 + rnd() * 0.5), rnd() * 3, 0, 7); x.fill(); }
  // 4. shallows: the beach mask blown up and blurred in light blue, a few times wider each pass
  const shal = tint(beachM, '#8fd3f2');
  for (const [b, a] of [[60, 0.35], [34, 0.45], [16, 0.55]]) { x.save(); x.filter = `blur(${b}px)`; x.globalAlpha = a; x.drawImage(shal, 0, 0); x.restore(); }
  // 5. the island's shadow on the water, the sandy beach, then the land
  x.save(); x.shadowColor = 'rgba(5,25,55,.55)'; x.shadowBlur = 12; x.shadowOffsetY = 5; x.drawImage(tint(beachM, '#efe0a8'), 0, 0); x.restore();
  const land = mk(), lx = land.getContext('2d');
  lx.fillStyle = '#5fa63f'; lx.fillRect(0, 0, S, S);
  lx.drawImage(W.mapCanvas, (ox + W.size / 2) * ik, (oz + W.size / 2) * ik, side * ik, side * ik, 0, 0, S, S);
  lx.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < 260; i++) { const r = 15 + rnd() * 70, px = rnd() * S, py = rnd() * S, gr = lx.createRadialGradient(px, py, 0, px, py, r), l = rnd() < 0.5;
    gr.addColorStop(0, l ? 'rgba(255,255,210,.55)' : 'rgba(0,40,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lx.fillStyle = gr; lx.fillRect(px - r, py - r, r * 2, r * 2); }
  lx.globalCompositeOperation = 'saturation'; lx.fillStyle = 'rgba(80,200,60,.25)'; lx.fillRect(0, 0, S, S);
  lx.globalCompositeOperation = 'source-over';
  // grass fades in from the beach: an inner shade along the coast
  lx.globalCompositeOperation = 'destination-in'; lx.drawImage(landM, 0, 0); lx.globalCompositeOperation = 'source-over';
  x.drawImage(land, 0, 0);
  _styled = { key, c }; return c;
}
// ---------------- POI labels seen from the sky (no longer used) ----------------
const labels = [];
function makeLabels() {
  for (const q of G.map.pois) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(q.n, { w: 768, h: 128, font: '72px "Luckiest Guy", sans-serif' }), depthTest: false, transparent: true }));
    s.scale.set(48, 8, 1); s.position.set(q.x, 75, q.z); s.renderOrder = 10; scene.add(s); labels.push(s);
  }
}

// ---------------- game flow ----------------
/* joining a match: the loading screen (skyline and all) comes up for a moment, its bar fills, then it fades away onto the bus */
let joinT = 0;
/* straight to the loading screen the moment Play is pressed; it stays up (the bar creeping along) until the match begins */
function showLoading(txt, f = 0.08) {
  const el = $('load'), bar = $('loadBar'); clearTimeout(joinT); el.classList.remove('hidden', 'fade'); $('loadTxt').textContent = txt;
  bar.style.transition = 'width .4s ease-out'; bar.style.width = (f * 100) + '%';
}
function hideLoading() { const el = $('load'); if (el.classList.contains('hidden')) return; clearTimeout(joinT); el.classList.add('fade'); joinT = setTimeout(() => { el.classList.add('hidden'); el.classList.remove('fade'); }, 360); }
function joinLoading() {
  const el = $('load'), bar = $('loadBar'); el.dataset.was = el.classList.contains('hidden') ? '' : 'up'; clearTimeout(joinT); el.classList.remove('hidden', 'fade'); $('loadTxt').textContent = 'Joining match…';
  if (el.dataset.was !== 'up') { bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; } /* fill on from wherever the bar got to */
  bar.style.transition = 'width 1.1s ease-out'; bar.style.width = '100%';
  joinT = setTimeout(() => { el.classList.add('fade'); joinT = setTimeout(() => { el.classList.add('hidden'); el.classList.remove('fade'); bar.style.transition = ''; }, 360); }, 1250);
}
function newMatch() {
  joinLoading();
  G.metGuards = new Set();
  G.matchId = (G.matchId || 0) + 1;
  for (const a of G.actors) scene.remove(a.model);
  clearBuilds(); clearGrenades(); G.fx.length = 0; fxGroup.clear(); nums.forEach(n => n.el.remove()); nums.length = 0; $('feed').innerHTML = '';
  spawnLoot(G.map);
  const p = new Actor((G.settings.name || '').trim() || 'You', false, outfitShirt(), { skin: SKIN_TONES[G.settings.skin] ?? SKIN_TONES.medium, hair: G.lobbyHair, outfit: G.settings.outfit || 'grad', female: G.settings.body === 'f' && G.settings.outfit !== 'frat' && G.settings.outfit !== 'coach' }); G.player = p;
  if (lobby) lobby.visible = false;
  G.actors = [p, ...makeBots(BOTS), ...makeNPCs()];
  newStorm(); startBus();
  for (const a of G.actors) { a.state = 'bus'; busPos(0, a.pos); }
  placeNPCs(); // the boss and friendly NPCs are already on the map
  { const b0 = busPos(0, tmp2), B = W.bounds; p.yaw = Math.atan2(b0.x - (B[0] + B[2]) / 2, b0.z - (B[1] + B[3]) / 2); p.pitch = 0.3; } // start facing the middle of campus
  G.phase = 'bus'; buildMode = null; lastPlace = null; G.matchStart = G.time;
  $('busTip').classList.remove('hidden');
  $('over').classList.add('hidden'); $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
  sun.castShadow = G.settings.shadows;
  banner('Drop in!', 'Jump out over the spot you want to land');
}
function updateBus(dt) {
  if (!bus || !bus.model.visible) return;
  bus.t += dt / bus.dur;
  busPos(Math.min(bus.t, 1), bus.model.position);
  for (const a of G.actors) if (a.state === 'bus') {
    const over = busOverMap();
    if (over) bus.seen = true;
    if ((a.bot && over && bus.t > a.ai.jumpAt) || (bus.seen && !over) || bus.t >= 1) jumpFromBus(a);
  }
  labels.forEach(l => l.visible = G.player.state !== 'ground');
  if (G.player.state === 'bus') $('busTip').innerHTML = busOverMap() ? 'Press <kbd>Space</kbd> to jump out of the P2P Express' : bus.seen ? 'Last stop!' : 'Heading to campus… get ready to jump';
  if (bus.t >= 1.08) { bus.model.visible = false; }
  if (G.phase === 'bus' && G.actors.every(a => a.state !== 'bus')) G.phase = 'play';
}
// blue confetti burst over the whole screen (used when you win)
function confetti(ms = 7000) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40';
  document.body.appendChild(c); const x = c.getContext('2d'), W2 = c.width = innerWidth, H2 = c.height = innerHeight;
  const cols = ['#4b9cd3', '#7cc6f5', '#13294b', '#ffffff', '#2f73a8', '#a9dcff'];
  const ps = Array.from({ length: 260 }, (_, i) => ({ x: i < 130 ? -10 : W2 + 10, y: H2 * (0.55 + Math.random() * 0.3), vx: (i < 130 ? 1 : -1) * (6 + Math.random() * 9), vy: -(10 + Math.random() * 12), r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 7, h: 10 + Math.random() * 8, c: cols[i % cols.length], wob: Math.random() * 6 }));
  for (let i = 0; i < 140; i++) ps.push({ x: Math.random() * W2, y: -20 - Math.random() * H2 * 0.8, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 6, h: 9 + Math.random() * 7, c: cols[i % cols.length], wob: Math.random() * 6 });
  const t0 = performance.now();
  const step = now => {
    const t = now - t0; x.clearRect(0, 0, W2, H2);
    for (const p of ps) { p.vy = Math.min(p.vy + 0.32, 4.2); p.vx *= 0.985; p.x += p.vx + Math.sin(t / 300 + p.wob) * 0.8; p.y += p.vy; p.r += p.vr;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.min(1, (ms - t) / 1200); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(t / 200 + p.wob)), p.w, p.h * Math.abs(Math.cos(t / 200 + p.wob)) + 1); x.restore(); }
    if (t < ms) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}
// ---------------- online play (the game server runs the match) ----------------
function myLook() { const o = G.settings.outfit || 'grad'; return { shirt: outfitShirt(), outfit: o, skin: SKIN_TONES[G.settings.skin] ?? SKIN_TONES.medium, hair: G.lobbyHair, female: G.settings.body === 'f' && o !== 'frat' && o !== 'coach' }; }
function startOnline(opt = {}) {
  showLoading('Joining match…'); $('netWait').classList.remove('hidden'); $('netWaitTxt').textContent = opt.m ? 'Joining your party\'s match…' : 'Connecting to the game server…';
  const look = myLook(), name = (G.settings.name || '').trim() || 'Player';
  pendingNet = connect(name, look, {
    waiting: (names, ms) => { $('loadBar').style.width = Math.min(92, 10 + 82 * (1 - ms / 15000)) + '%'; $('netWaitTxt').textContent = `${names.length} player${names.length === 1 ? '' : 's'} ready · match starts in ${Math.max(0, Math.ceil(ms / 1000))}s`; },
    start: d => { $('netWait').classList.add('hidden'); newOnlineMatch(d, look, name); requestLock(); },
    snap: onSnap,
    event: e => onNetEvent(e),
    ping: m => { if (m[1] !== G.player?.id) addPing(m[1], m[2], m[3], m[4], m[5]); }, // things that happened while you were reconnecting
    reconnecting: on => { G.netLost = on; $('netLost').classList.toggle('hidden', !on); },
    fix: p => { const q = G.player; if (q) { q.pos.set(p[0], p[1], p[2]); q.vel.set(0, 0, 0); } }, // the server didn't accept a move: back to where it has us
    say: text => { const el = $('maxMsg'); el.textContent = text; el.classList.toggle('long', text.length > 60); el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, text.length > 60 ? 7000 : 2400); },
    full: () => { $('netWaitTxt').textContent = 'That match just started. Finding another…'; setTimeout(() => startOnline(), 800); },
    closed: () => { if (G.phase === 'menu') { $('netWait').classList.add('hidden'); hideLoading(); } else if (G.phase === 'bus' || G.phase === 'play') banner('Disconnected', 'Lost the connection to the match'); },
  }, opt);
}
let pendingNet = null;
// home screen: how many people are playing online right now (the pill at the top), checked every 10 s while on the menu
const MENU_ID = (() => { try { let v = sessionStorage.getItem('chrMenuId'); if (!v) { v = Math.random().toString(36).slice(2, 12); sessionStorage.setItem('chrMenuId', v); } return v; } catch (e) { return Math.random().toString(36).slice(2, 12); } })();
async function refreshOnline() {
  if (G.phase !== 'menu') return;
  try { const me = (G.settings.name || '').trim(); const r = await fetch(`/api/status?id=${MENU_ID}&name=${encodeURIComponent(me)}`, { cache: 'no-store' }); if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return; const d = await r.json();
    const n = Math.max(1, d.online || 0); $('onlineCount').textContent = `${n} ONLINE`; /* you're counted: the menu checks in */
    { const others = (d.names || []).slice(); const k = others.indexOf(me); if (k >= 0) others.splice(k, 1); /* everyone else who's on, by name */
      $('onlineNames').innerHTML = others.slice(0, 8).map(x => `<div>${esc(x)}</div>`).join('') + (others.length > 8 ? `<div class="more">+${others.length - 8} more</div>` : ''); $('onlineNames').classList.toggle('hidden', !others.length); } $('fillNote').classList.remove('hidden'); $('partyPanel').classList.remove('hidden'); /* everyone in a match or waiting for one, plus you */ } catch (e) { } // no game server (test page): keep "BOTS 99"
}
refreshOnline(); setInterval(refreshOnline, 10000);
$('netCancel').onclick = () => { pendingNet?.leave(); pendingNet = null; $('netWait').classList.add('hidden'); hideLoading(); };
// ---------------- parties: friends join with a 5-letter code (no links) ----------------
const PARTY_SUB = { rivals: 'RIVALS · SAME MATCH, NOT A TEAM', duos: 'DUOS · TEAMS OF 2', squads: 'SQUADS · TEAMS OF 4' };
const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"><path d="M7 4l13 8-13 8z"/></svg>';
function partyUI() {
  const on = inParty(); $('partyOut').classList.toggle('hidden', on); $('partyIn').classList.toggle('hidden', !on);
  document.querySelectorAll('.slot.mate').forEach(e => e.remove());
  if (on) { $('partyCodeTxt').textContent = PARTY.code;
    for (const m of PARTY.members) if (m.pid !== PARTY.me) { const d = document.createElement('div'); d.className = 'slot mate' + (m.ready ? ' ready' : ''); d.innerHTML = `${esc(m.name)}<small>${m.ready ? 'READY' : 'NOT READY'}${m.pid === PARTY.leader ? ' · LEADER' : ''}</small>`; $('botsSlot').before(d); } }
  { const pb = $('playBtn'), lbl = !on ? 'Play' : myReady() ? 'Cancel' : 'Ready'; /* in a party everyone readies up: the button says Ready (Cancel once you have) */
    pb.innerHTML = PLAY_ICON + lbl; pb.classList.toggle('readied', on && myReady());
    const sr = $('slotReady'); if (sr) { const no = on && !myReady(); sr.textContent = no ? 'NOT READY' : '✓ READY'; sr.classList.toggle('no', no); } } /* your own card too */
  [...$('partyModes').children].forEach(b => { b.classList.toggle('on', b.dataset.v === PARTY.mode); b.disabled = !isLeader(); });
  $('partyHint').textContent = !on ? '' : isLeader() && PARTY.members.length < 2 ? 'Tell friends the code: they type it in and press Join' : myReady() ? `Waiting for everyone to ready up (${readyCount()}/${PARTY.members.length})` : isLeader() ? 'Pick a mode, then press Ready. The match starts when everyone is ready' : 'Press Ready. The match starts when everyone is ready';
  const pb = $('diff').querySelector('[data-v="peaceful"]'); if (pb) pb.disabled = on; // parties always play online
  if (on && G.settings.difficulty === 'peaceful') { G.settings.difficulty = 'normal'; [...$('diff').children].forEach(c => c.classList.toggle('on', c.dataset.v === 'normal')); }
  $('whoSub').textContent = on ? `Party of ${PARTY.members.length} · ${({ rivals: 'Rivals', duos: 'Duos', squads: 'Squads' })[PARTY.mode]}` : 'Solo vs. 99 bots';
  showMode();
}
const partyHandlers = { update: partyUI, error: t => { $('partyErr').textContent = t; partyUI(); }, go: d => { if (G.phase !== 'menu') return; audioInit(); startOnline({ m: d.match, mode: d.mode, team: d.team }); } };
const needName = () => { if ((G.settings.name || '').trim()) return false; const n = $('nameIn'); n.classList.add('need'); n.placeholder = 'Enter name'; $('nameWarn').classList.remove('hidden'); n.focus(); return true; };
$('partyCreate').onclick = () => { if (needName()) return; $('partyErr').textContent = ''; partyConnect({ name: G.settings.name.trim(), look: myLook() }, partyHandlers); };
$('partyJoin').onclick = () => { if (needName()) return; const c = $('partyCode').value.toUpperCase().replace(/[^A-Z]/g, '');
  if (c.length !== 5) { $('partyErr').textContent = 'Party codes are 5 letters'; return; } $('partyErr').textContent = ''; partyConnect({ code: c, name: G.settings.name.trim(), look: myLook() }, partyHandlers); };
$('partyCode').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('partyJoin').click(); });
$('partyCode').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); });
$('partyLeave').onclick = () => { partyLeave(); $('partyErr').textContent = ''; partyUI(); };
$('partyModes').addEventListener('click', e => { const b = e.target.closest('button'); if (b && isLeader()) partyMode(b.dataset.v); });
const byId = new Map();
function newOnlineMatch(d, look, name) {
  joinLoading();
  G.metGuards = new Set();
  G.matchId = (G.matchId || 0) + 1;
  for (const a of G.actors) scene.remove(a.model);
  clearBuilds(); clearGrenades(); G.fx.length = 0; fxGroup.clear(); nums.forEach(n => n.el.remove()); nums.length = 0; $('feed').innerHTML = '';
  for (const e of [...loot.items]) removeItem(e); for (const c of loot.chests) lootGroup.remove(c.mesh); loot.chests.length = 0;
  for (const [id, it, x, y, z] of d.loot) dropItem(it, x, y, z).id = id;
  for (const [id, x, y, z, yaw, open] of d.chests) { const c = placeChest(id, x, y, z, yaw); if (open) { c.open = true; c.openT = 10; } }
  byId.clear(); G.actors = [];
  const npcs = makeNPCs(); // the characters, drawn here and moved by the server
  G.teamMode = d.mode === 'duo' || d.mode === 'squad'; const myTeam = G.teamMode ? (d.actors.find(r => r[0] === NET.me)?.[5] || null) : null, myParty = d.actors.find(r => r[0] === NET.me)?.[6] || null;
  G.spec = null; G.specCard = false; $('specBar').classList.add('hidden'); if (G.player) G.player.srvTot = null; G.netLost = false; $('netLost').classList.add('hidden');
  for (const [id, nm, human, pid, lk, team, party] of d.actors) {
    let a;
    if (lk && lk.npc) { a = npcs.find(n => n.name === nm); if (!a) continue; a.remote = true; a.bot = false; a.model.visible = true; }
    else if (id === NET.me) { a = new Actor(name, false, look.shirt, { skin: look.skin, hair: look.hair, outfit: look.outfit, female: look.female }); G.player = a; }
    else { a = new Actor(nm, false, lk.shirt ?? 0x4b9cd3, human ? { skin: lk.skin, hair: lk.hair, outfit: lk.outfit, female: lk.female } : { female: !!lk.female }); a.remote = true; a.model.add(a.tag = nameTag(a.name, (team && team === myTeam) || (party && party === myParty) ? 'rgba(46,140,52,.85)' : undefined)); }
    a.id = id; a.human = !!human; a.team = G.teamMode ? team || null : null; a.party = party || null; a.down = false; a.state = lk && lk.npc ? 'ground' : 'bus'; byId.set(id, a); G.actors.push(a);
  }
  if (lobby) lobby.visible = false;
  bus = { a: new THREE.Vector3(...d.bus.a), b: new THREE.Vector3(...d.bus.b), t: 0, dur: d.bus.dur, seen: false, model: bus?.model || makeBusModel() };
  bus.model.visible = true; scene.add(bus.model); bus.model.rotation.y = Math.atan2(-(bus.b.x - bus.a.x), -(bus.b.z - bus.a.z));
  for (const a of G.actors) if (a.state === 'bus') busPos(0, a.pos);
  G.storm = stormFromRow(d.storm, {}); stormWall.visible = true;
  const p = G.player; { const b0 = busPos(0, tmp2), B = W.bounds; p.yaw = Math.atan2(b0.x - (B[0] + B[2]) / 2, b0.z - (B[1] + B[3]) / 2); p.pitch = 0.3; }
  G.phase = 'bus'; buildMode = null; lastPlace = null; G.matchStart = G.time;
  $('busTip').classList.remove('hidden'); $('over').classList.add('hidden'); $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
  sun.castShadow = G.settings.shadows;
  banner('Drop in!', `${d.actors.filter(a => a[2]).length} players online · ` + (G.teamMode ? 'stick with your team (green names)' : 'jump out over the spot you want to land'));
  $('mates').classList.add('hidden'); matesT = 0; $('downMsg').classList.add('hidden'); reviveT = 0;
}
function stormFromRow(r, s) { if (!r) return s; const [x, z, rr, nx, nz, nr, timer, shr, ph] = r; s.cur = { x, z, r: rr }; s.next = nx == null ? null : { x: nx, z: nz, r: nr }; s.timer = timer; s.shrinking = !!shr; s.phase = ph; return s; }
function updateBusOnline(dt) {
  if (!bus || !bus.model.visible) return;
  // where the server's bus is right now (from its last word plus the time since), eased into so it never jumps backwards
  const want = bus.ref ? bus.ref[1] + (serverNow() - bus.ref[0]) / bus.dur : bus.t + dt / bus.dur;
  bus.t = Math.min(1.1, Math.max(bus.t, bus.t + dt / bus.dur + (want - bus.t - dt / bus.dur) * Math.min(1, dt * 2))); busPos(Math.min(bus.t, 1), bus.model.position);
  if (busOverMap()) bus.seen = true;
  const p = G.player; if (p.state === 'bus' && ((bus.seen && !busOverMap()) || bus.t >= 1)) jumpFromBus(p);
  labels.forEach(l => l.visible = p.state !== 'ground');
  if (p.state === 'bus') { busPos(bus.t, p.pos); $('busTip').innerHTML = busOverMap() ? 'Press <kbd>Space</kbd> to jump out of the P2P Express' : bus.seen ? 'Last stop!' : 'Heading to campus… get ready to jump'; }
  if (bus.t >= 1.08) bus.model.visible = false;
}
function onSnap(m) {
  if (!G.net) return;
  const [, t, phase, busT, storm, acts, ev] = m, p = G.player;
  if (bus) bus.ref = [t, busT]; if (G.phase === 'bus' && phase === 'play') G.phase = 'play';
  stormFromRow(storm, G.storm || (G.storm = {}));
  for (const r of acts) { const a = byId.get(r[0]); if (!a) continue;
    a.down = !!r[10];
    if (a === p) { const tot = r[6] + r[7]; if (p.srvTot != null && tot < p.srvTot - 0.5 && !(r[10] && p.down)) hurtT = 0.5; p.srvTot = tot; /* the server's own numbers went down: real damage (not a heal the server hasn't caught up with yet, nor the bleed while knocked down) */ p.hp = r[6]; p.shield = r[7]; p.kills = r[9]; continue; }
    pushSample(a, t, r[1], r[2], r[3], r[4], r[5]); a.hp = r[6]; a.shield = r[7]; a.kills = r[9];
    const held = r[8]; if ((a.slots[0]?.id || null) !== held) { a.slots = [held ? { id: held, r: 0 } : null]; a.sel = 0; }
    if (r[5] !== 0 && !a.model.visible && a.alive) a.model.visible = true; }
  for (const e of ev) onNetEvent(e);
}
function onNetEvent(e) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  switch (e[0]) {
    case 'kill': { const t = byId.get(e[1]), s = byId.get(e[2]) || null; if (t && t.alive) { t.alive = false; t.hp = 0; t.state = 'dead'; t.model.visible = false; t.killer = s || 'storm'; t.place = Math.min(100, G.actors.filter(a => a.alive && !a.npc).length + 1); /* campus characters aren't players */ G.fx.push({ kind: 'poof', pos: t.pos.clone(), t: 0 }); G.onKill(t, s); } break; }
    case 'over': if (G.phase === 'over') break; if (e[2] ? e[2] === G.player.team : e[1] === NET.me) endGame(true); else if (G.teamMode || !G.player.alive) endGame(false); break;
    case 'down': { const t = byId.get(e[1]), s = byId.get(e[2]); if (!t) break; t.down = true; feed(`${esc(s ? s.name : 'The storm')} knocked down ${t === G.player ? '<span class="me">you</span>' : `<b>${esc(t.name)}</b>`}`); if (t === G.player) { buildMode = null; mouseL = false; } break; }
    case 'up': { const t = byId.get(e[1]); if (!t) break; t.down = false; if (t === G.player) banner('Back on your feet!', 'A teammate revived you'); else if (t.team && t.team === G.player.team) feed(`<b>${esc(t.name)}</b> is back up`); break; }
    case 'tr': if (Math.hypot(e[1] - G.player.pos.x, e[3] - G.player.pos.z) < 160) { G.fx.push({ kind: 'tracer', a: V(e[1], e[2], e[3]), b: V(e[4], e[5], e[6]), t: 0 }); { const fa = V(e[1], e[2], e[3]), fd = V(e[4], e[5], e[6]).sub(fa).normalize(); G.fx.push({ kind: 'mflash', pos: fa, dir: fd, t: 0 }); } sfx('shot', 0.35, V(e[1], e[2], e[3])); } break;
    case 'boom': { const pos = V(e[1], e[2], e[3]); G.fx.push({ kind: 'boom', pos, t: 0, r: e[4] }); sfx('boom', 0.9, pos); break; }
    case 'la': { if (loot.items.some(q => q.id === e[1])) break; const d = dropItem(e[2], e[3], e[4], e[5]); d.id = e[1];
      /* loot from a chest that just opened flies out of it, one item after another, like offline */
      const c = loot.chests.find(q => q.open && q.openT < 1 && Math.hypot(q.pos.x - e[3], q.pos.z - e[5]) < 4);
      if (c) { c.flyN = (c.flyN || 0) + 1; d.fly = { fx: c.pos.x, fy: c.pos.y + 0.55, fz: c.pos.z, tx: d.pos.x, ty: d.pos.y, tz: d.pos.z, t: -0.12 - (c.flyN - 1) * 0.09 }; d.pos.set(c.pos.x, c.pos.y + 0.55, c.pos.z); d.mesh.scale.setScalar(0.01); }
      break; }
    case 'lr': { const it = loot.items.find(q => q.id === e[1]); if (it) removeItem(it); break; }
    case 'co': { const c = loot.chests.find(q => q.id === e[1]); if (c && !c.open) { c.open = true; c.openT = 0; sfx('chest', 0.6, c.pos); } break; }
    case 'storm': banner('Storm is closing in!', 'Get inside the white circle'); break;
    case 'wb': { const o = worldAt(e[1], e[2]); if (!o) break; W.netApply = true; try { if (e[1] === 'w') damageWall(o, 1e9); else if (e[1] === 't') damageTree(o, 1e9); else breakGlass(o); } finally { W.netApply = false; } break; }
    case 'bp': { const s = { type: e[1], ix: e[2], iy: e[3], iz: e[4], dir: e[5] }; if (!BUILDSTATE.pieces.has(BUILDSTATE.keyOf(s))) place(s, null); break; }
    case 'bh': { const p = BUILDSTATE.pieces.get(e[1]); if (p && e[2] < p.hp) { BUILDSTATE.netApply = true; try { damagePiece(p, p.hp - e[2]); } finally { BUILDSTATE.netApply = false; } } break; }
    case 'bx': { const p = BUILDSTATE.pieces.get(e[1]); if (p) removePiece(p); break; }
  }
}

// ---- challenge tracking during a match ----
let trophy = null;
function trophyMesh() { // the Lombardi-style trophy, as a pickup item: a tall tapering four-sided gold stand with a tilted football on top
  const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xf5c84a, metalness: 0.85, roughness: 0.22, emissive: 0x5a3c00, emissiveIntensity: 0.35 });
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.85, 4, 1), gold); stand.rotation.y = Math.PI / 4; stand.position.y = 0.425; g.add(stand);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), gold); ball.scale.set(1, 1, 1.65); ball.rotation.x = -0.75; ball.position.set(0, 0.98, 0.03); g.add(ball);
  const lace = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.2), gold); lace.position.set(0, 1.13, 0.12); lace.rotation.x = -0.75; g.add(lace);
  for (let k = -2; k <= 2; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.018), gold); l.position.set(0, 1.135 + k * -0.026, 0.12 + k * 0.03); l.rotation.x = -0.75; g.add(l); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.7, 32), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring); g.userData.ring = ring;
  const glow = new THREE.PointLight(0xffd36b, 3, 7); glow.position.y = 0.9; g.add(glow);
  g.scale.setScalar(1.5); return g; }
function challengeTick() {
  const p = G.player; if (!p || !(G.phase === 'play' || G.phase === 'bus') || p.state === 'bus' || !p.alive || cheat()) { if (trophy) trophy.visible = false; return; }
  // Sorority Girl: the most gold (rarity 2) weapon types held at the same time
  const gold = new Set(p.slots.filter(s => s && s.r === 2 && ['smg', 'ar', 'shotgun', 'sniper'].includes(s.id)).map(s => s.id)); if (gold.size) setMax('goldHeld', gold.size);
  // Coach: the Lombardi Trophy on top of the Kenan scoreboard, every game until Coach is unlocked; touching it unlocks (it isn't carried)
  const spot = W.kenanBoardTop; if (!spot || earnedSkin('coach')) { if (trophy) trophy.visible = false; return; }
  if (!trophy) { trophy = trophyMesh(); scene.add(trophy); }
  if (G.trophyMatch !== G.matchId) { G.trophyMatch = G.matchId; trophy.userData.got = false; trophy.position.set(spot.x, spot.y, spot.z); }
  trophy.visible = !trophy.userData.got; if (trophy.userData.got) return;
  trophy.rotation.y += 0.1; trophy.position.y = spot.y + 0.12 + Math.sin(G.time * 2.5) * 0.08;
  const d = Math.hypot(p.pos.x - spot.x, p.pos.z - spot.z);
  if (d < 1.8 && Math.abs(p.pos.y - spot.y) < 2.2) { trophy.userData.got = true; trophy.visible = false; sfx('chest', 0.8); setMax('trophy', 1); }
}
// parties: when you're out but someone from your party is still in, you can watch them (no "play again": the party goes back together)
// playing with a party (Rivals, Duos or Squads): when you're out you watch someone instead of getting "play again"
const inPartyMatch = () => !!(G.net && (G.player?.party || inParty()));
const specRank = a => (G.player?.party && a.party === G.player.party ? 0 : a.human ? 1 : 2); // your party first, then other real players, then bots
const partyAlive = () => inPartyMatch() ? G.actors.filter(a => a !== G.player && a.alive && !a.npc).sort((a, b) => specRank(a) - specRank(b)) : [];
const partyLeft = () => partyAlive()[0] || null;
function specStep(d) { const l = partyAlive(); if (!l.length) return; const i = l.indexOf(G.spec); specOn(l[(i + d + l.length) % l.length]); }
function specOn(a) { G.spec = a; G.specCard = false; G.paused = false; $('pause').classList.add('hidden'); $('over').classList.add('hidden'); $('busTip').classList.add('hidden'); $('specBar').classList.remove('hidden'); $('specName').textContent = a.name; }
function deathCard() { const p = G.player; G.specCard = true; setTimeout(() => { if (!G.specCard || G.phase === 'over') return;
  $('overSub').textContent = p.killer === 'storm' || !p.killer ? 'Caught in the storm' : `Eliminated by ${p.killer.name}`; $('overTitle').textContent = `#${p.place || '—'}`; $('overTitle').before($('overSub'));
  $('stPlace').textContent = fmt(G.time - G.matchStart); $('stKills').textContent = p.kills; $('stDmg').textContent = p.dmgDone;
  $('againBtn').classList.add('hidden'); $('specBtn').classList.toggle('hidden', !partyLeft()); $('menuBtn').textContent = 'Quit';
  $('over').classList.remove('hidden'); $('pause').classList.add('hidden'); document.exitPointerLock?.(); }, 1600); }
function endGame(won) {
  const p = G.player; G.phase = 'over'; G.specCard = false; $('specBar').classList.add('hidden');
  const party = inPartyMatch(); $('againBtn').classList.toggle('hidden', party); $('specBtn').classList.add('hidden'); $('menuBtn').textContent = party ? 'Quit' : 'Main menu'; // a party goes back to the lobby together: no solo "play again"
  if (won && p.slots.some(s => s && s.id === 'jordans') && !cheat()) bump('jordanWins'); // Hooper: Jordan Flu Game
  G.won = !!won && p.alive; G.wonAt = performance.now();
  if (won) { confetti(9000); sfx('win', 0.6); banner('VICTORY!', "You're king of the hill!"); }
  setTimeout(() => {
    $('overSub').textContent = won ? 'Last one standing' : p.killer === 'storm' || !p.killer ? 'Caught in the storm' : `Eliminated by ${p.killer.name}` + (deptOf(p.killer.name) ? ` · ${/^(Leadership|Athletics|Student Body President)$/.test(deptOf(p.killer.name)) ? deptOf(p.killer.name) : deptOf(p.killer.name) + ' department'}` : '');
    $('overTitle').textContent = won ? '#1 Chapel Hill Royale' : `#${p.place}`;
    if (won) $('overSub').textContent = "You're king of the hill!";
    if (won) $('overTitle').after($('overSub')); else $('overTitle').before($('overSub')); // on a win the line sits under the heading
    $('stPlace').textContent = fmt(G.time - G.matchStart); $('stRank').textContent = '#' + (won ? 1 : p.place || '?');
    const acc = p.shots ? Math.round(p.hits / p.shots * 100) : 0;
    countUp($('stKills'), p.kills); countUp($('stDmg'), Math.round(p.dmgDone)); countUp($('stAcc'), acc, '%'); countUp($('stLong'), Math.round(p.longest), ' m');
    $('over').classList.toggle('win', !!won);
    $('over').classList.remove('hidden'); $('pause').classList.add('hidden');
    document.exitPointerLock?.();
  }, won ? 3600 : 1600); /* a win gets a few seconds of the victory orbit before the summary */
}
/* summary numbers roll up from zero */
function countUp(el, to, unit = '') { const t0 = performance.now(), d = 900; const step = () => { const k = Math.min(1, (performance.now() - t0) / d); el.textContent = Math.round(to * (1 - (1 - k) ** 3)) + unit; if (k < 1) requestAnimationFrame(step); }; step(); }
function toMenu() {
  if (G.net) { G.net.leave(); G.net = null; }
  G.spec = null; G.specCard = false; $('specBar').classList.add('hidden');
  G.phase = 'menu'; if (lobby) lobby.visible = true; stormWall.visible = false; $('over').classList.add('hidden'); $('hud').classList.add('hidden'); $('menu').classList.remove('hidden');
  document.exitPointerLock?.(); showGhost(null);
}
$('againBtn').onclick = () => { audioInit(); toMenu(); $('playBtn').click(); }; /* leave the finished match and go straight to the joining countdown, like the first Play */
$('menuBtn').onclick = toMenu; $('specLobby').onclick = toMenu;
$('specPrev').onclick = () => specStep(-1); $('specNext').onclick = () => specStep(1);
addEventListener('keydown', e => { if (!G.spec || G.player?.alive || G.phase === 'over') return; if (e.code === 'ArrowRight' || e.code === 'KeyD') specStep(1); else if (e.code === 'ArrowLeft' || e.code === 'KeyA') specStep(-1); });
$('specBtn').onclick = () => { const a = partyLeft(); if (a) specOn(a); else $('specBtn').classList.add('hidden'); };
// browsers only allow sound after you've clicked or pressed a key: the first one on the page starts the lobby music
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => audioInit(), { capture: true, once: true });
let starting = false;
$('playBtn').onclick = async () => {
  if (starting || (G.phase !== 'menu' && G.phase !== 'over') || !$('netWait').classList.contains('hidden')) return; // one press starts one match (a double-click used to join two at once; any older connection is closed by connect)
  if (!(G.settings.name || '').trim()) { // a name is required before playing
    const n = $('nameIn'); n.classList.add('need'); n.placeholder = 'Enter name'; $('nameWarn').classList.remove('hidden'); n.focus(); return;
  }
  refreshLocks(); audioInit();
  if (!inParty()) showLoading('Joining match…');
  if (inParty()) { partyReady(!myReady()); return; } // a party starts together, once everyone has pressed Ready
  grabMouse(); // now, while the click still counts: after the server check or the matchmaking wait the browser would refuse
  starting = true; let on = false; try { on = G.settings.difficulty !== 'peaceful' && !G.net && await onlineAvailable(); } finally { starting = false; }
  if (on) return startOnline(); // a game server is here: play online
  requestLock(); newMatch(); // ask for the mouse first, while the Play click still counts (Safari is strict about that)
};
$('homeGfx').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; G.settings.gfx = b.dataset.v; G.settings.gfxSet = true; applyGfx(); saveSettings(); });
$('homeInput').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; G.settings.input = b.dataset.v; G.settings.inputSet = true; saveSettings(); inputHints(); });
for (const id of ['diff', 'shad', 'inputMode']) $(id).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  [...$(id).children].forEach(c => c.classList.toggle('on', c === b));
  if (id === 'diff') { G.settings.difficulty = b.dataset.v; showMode(); } else if (id === 'inputMode') { G.settings.input = b.dataset.v; G.settings.inputSet = true; inputHints(); } else { G.settings.shadows = b.dataset.v === '1'; sun.castShadow = G.settings.shadows; }
  saveSettings();
});
// home screen: tabs / buttons open modals; name box
// Items page: render each item's real model into its picture the first time the page is opened
let itemPicsDone = false;
async function fillItemPics() {
  if (itemPicsDone) return; itemPicsDone = true;
  const { itemPicture, disposeArt } = await import('./art.js'), { RARITY } = await import('./actors.js');
  for (const el of document.querySelectorAll('#itemsModal [data-pic]')) {
    const [id, r] = el.dataset.pic.split(':'), it = id === 'wood' ? { id, kind: 'wood' } : { id, r: +r };
    try { const img = new Image(); img.src = itemPicture(it); img.alt = ''; el.appendChild(img); if (!it.kind && +r >= 3 && RARITY[+r]) el.style.setProperty('--rc', RARITY[+r].c); /* only the specials get a coloured frame */ } catch (e) { console.warn('item picture', id, e); }
    await new Promise(r => setTimeout(r, 0));
  }
  disposeArt();
}
document.querySelector('[data-open="itemsModal"]')?.addEventListener('click', fillItemPics);
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { const id = b.dataset.open; document.querySelectorAll('.modal').forEach(md => md.classList.toggle('hidden', md.id !== id)); document.querySelectorAll('.topnav .tab').forEach(t => t.classList.toggle('on', t.dataset.open === id)); }));
document.querySelectorAll('.modal').forEach(md => md.addEventListener('click', e => { if (e.target === md || e.target.closest('[data-close]')) { md.classList.add('hidden'); document.querySelectorAll('.topnav .tab').forEach(t => t.classList.toggle('on', !t.dataset.open)); } }));
function showMode() { const pc = G.settings.difficulty === 'peaceful'; $('modeName').textContent = pc ? 'Peaceful' : inParty() ? `Ready ${readyCount()}/${PARTY.members.length}` : 'Battle Royale'; $('modeSub').textContent = pc ? 'BOTS WON\'T SHOOT YOU · SLOW STORM' : inParty() ? PARTY_SUB[PARTY.mode] || 'PARTY' : 'SOLO'; }
// portraits of the boss and friendly NPCs for the home screen (rendered once with a small offscreen renderer)
function npcPortraits() {
  try {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(160, 160); r.setPixelRatio(1);
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(2, 4, -5); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 1.7, -2.5); cam.lookAt(0, 1.4, 0);
    for (const [id, shirt, opt] of [['boss', 0x0b2a6f, { devil: true, horns: true, bald: true, skin: 0x3d74d9 }], ['marta', 0x2e7d32, { skin: 0xc68642, hair: 0x1f140e, longHair: true, noCap: true }], ['madison', 0x13294b, { bald: true, skin: 0xffdbac }], ['chancellor', 0x2b2f38, { suit: 0x2b2f38, tie: 0x4b9cd3, noCap: true, hair: 0x9a9a9a, skin: 0xffdbac }], ['whiz', 0x26282d, { suit: 0x1f2125, vest: true, noCap: true, skin: 0x8d5524, locs: true, hair: 0x1a1410 }], ['rita', 0x26282d, { suit: 0x1f2125, vest: true, noCap: true, skin: 0x8d5524, female: true, femHair: 'pony', hair: 0x111111 }]]) {
      const ch = makeCharacter(shirt, undefined, opt); sc.add(ch); r.render(sc, cam); $('pic-' + id).src = r.domElement.toDataURL(); sc.remove(ch);
    }
    r.dispose(); r.forceContextLoss?.();
  } catch (e) { console.warn('portraits', e); }
}
function showName() { const n = (G.settings.name || '').trim(); $('whoName').textContent = n ? n.toUpperCase() : 'GUEST'; $('slotName').textContent = n || 'You'; }
$('nameIn').oninput = e => { G.settings.name = e.target.value.slice(0, 18); showName(); saveSettings(); refreshLocks(); if (G.settings.name.trim()) { e.target.classList.remove('need'); $('nameWarn').classList.add('hidden'); } };
$('bindReset').onclick = resetBinds; document.querySelectorAll('[data-open="setModal"]').forEach(b => b.addEventListener('click', () => { rebinding = null; drawBinds(); })); drawBinds();
$('sens').oninput = e => { G.settings.sens = +e.target.value; saveSettings(); };
$('vol').oninput = e => { setVolume(+e.target.value); saveSettings(); };
function inputHints() {
  const tp = noMouse();
  $('zoomHint').innerHTML = tp ? 'hold <kbd>Shift</kbd> to zoom' : 'right click zoom';
  $('shiftSprint').style.display = tp ? 'none' : '';
  $('hudShiftZoom').style.display = tp ? '' : 'none'; // Shift zooms only when playing without a mouse
  for (const seg of ['inputMode', 'homeInput']) [...$(seg).children].forEach(c => c.classList.toggle('on', c.dataset.v === (G.settings.input || 'trackpad')));
  applyGfx();
}
function resetBinds() { G.settings.binds = {}; rebinding = null; saveSettings(); drawBinds(); }
function saveSettings() { try { localStorage.setItem('chr-settings', JSON.stringify(G.settings)); } catch (e) { } }
function loadSettings() {
  try { Object.assign(G.settings, JSON.parse(localStorage.getItem('chr-settings') || '{}')); } catch (e) { }
  $('sens').value = G.settings.sens; $('vol').value = G.settings.volume;
  if (G.settings.difficulty !== 'peaceful') G.settings.difficulty = 'normal'; // only two modes now: Battle Royale or Peaceful
  [...$('diff').children].forEach(c => c.classList.toggle('on', c.dataset.v === G.settings.difficulty)); showMode();
  [...$('shad').children].forEach(c => c.classList.toggle('on', (c.dataset.v === '1') === G.settings.shadows));
  if (!G.settings.input || !G.settings.inputSet) G.settings.input = 'trackpad'; // No Mouse unless you've picked Mouse yourself
  $('nameIn').value = G.settings.name || ''; showName();
  inputHints();
}

// menu fly-over
// home screen: your character on a pedestal in the middle of the quad, with a big glowing sun behind
let lobby = null, lobbySpin = 0, spinDrag = null;
// drag on the middle of the home screen to spin your character around
{ const c = $('menu').querySelector('.center');
  c.addEventListener('pointerdown', e => { if (e.target.closest('#nameBox')) return; spinDrag = e.clientX; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (spinDrag == null) return; lobbySpin += (e.clientX - spinDrag) * 0.012; spinDrag = e.clientX; });
  const up = () => { spinDrag = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); }
const MENU_A = 0.45; // camera heading on the home screen: looking north past the character to the Old Well
function buildLobby() {
  // the pedestal stands in front of the Old Well, so the well and its brick walks fill the background behind the character
  const w = G.map.pois.find(p => p.k === 'well') || quadCenter(), g = new THREE.Group(), ba = MENU_A, D = 14, side = -2.6; // on the walk toward South Building
  g.position.set(w.x + Math.sin(ba) * D + Math.cos(ba) * side, 0, w.z + Math.cos(ba) * D - Math.sin(ba) * side);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 0.7, 32), toon(0x13294b)); ped.position.y = 0.35; g.add(ped);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.14, 32), toon(0xffffff)); top.position.y = 0.76; g.add(top);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.07, 8, 40), toon(0x4b9cd3)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.8; g.add(rim);
  G.scene.add(g); lobby = g; lobbyChar();
}
// the character on the pedestal, in your chosen skin tone
function lobbyChar() {
  if (inParty()) partyLook(myLook()); /* your partymates see your new skin on their screens */
  if (!lobby) return; const old = lobby.userData.ch; if (old) lobby.remove(old);
  if (G.lobbyHair == null) G.lobbyHair = [0x2b1d14, 0x4a2f1c, 0x1a1a1a, 0x6b4a2b][Math.floor(Math.random() * 4)];
  const ch = makeCharacter(outfitShirt(), undefined, { skin: SKIN_TONES[G.settings.skin] ?? SKIN_TONES.medium, hair: G.lobbyHair, outfit: G.settings.outfit || 'grad', female: G.settings.body === 'f' && G.settings.outfit !== 'frat' && G.settings.outfit !== 'coach' }); ch.position.y = 0.83; ch.scale.setScalar(1.25); if (old) ch.rotation.copy(old.rotation); lobby.add(ch); lobby.userData.ch = ch;
}
/* party: each friend stands on a pedestal beside yours, in their skin, with their name (and whether they're ready) under it */
const MATE_SIDE = [[-1.75, 2.9], [1.75, 2.9], [-3.3, 5.6]]; /* [sideways, back]: close beside you, a step back, so they stay in the open middle of the screen */ let mateKey = '';
function lobbyMates() {
  if (!lobby) return; const list = inParty() ? PARTY.members.filter(m => m.pid !== PARTY.me).slice(0, 3) : [];
  const key = JSON.stringify(list.map(m => [m.pid, m.look, m.name, m.ready])); if (key === mateKey) return; mateKey = key;
  for (const o of lobby.userData.mates || []) { G.scene.remove(o.g); o.tag.remove(); }
  lobby.userData.mates = list.map((m, i) => { const g = new THREE.Group(), lk = m.look || {};
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.6, 32), toon(0x13294b)); ped.position.y = 0.3; g.add(ped);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.12, 32), toon(0xffffff)); top.position.y = 0.66; g.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.06, 8, 40), toon(m.ready ? 0x62c13c : 0x4b9cd3)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.7; g.add(rim);
    let ch = null; try { ch = makeCharacter(lk.shirt ?? CAROLINA, undefined, { skin: lk.skin ?? SKIN_TONES.medium, hair: lk.hair ?? 0x2b1d14, outfit: lk.outfit || 'grad', female: !!lk.female }); ch.position.y = 0.72; ch.scale.setScalar(1.2); g.add(ch); } catch (e) { }
    G.scene.add(g); const tag = document.createElement('div'); tag.className = 'mateTag' + (m.ready ? ' ready' : ''); tag.innerHTML = `<b>${esc(m.name)}</b><small>${m.ready ? 'READY' : 'NOT READY'}</small>`; $('menu').appendChild(tag);
    return { g, ch, tag, side: MATE_SIDE[i][0], back: MATE_SIDE[i][1] }; });
}
function placeMates(a) { /* beside yours, a little further back, facing the camera; their name tags under their pedestals */
  const ms = lobby?.userData.mates || []; if (!ms.length) return; const rx = Math.cos(MENU_A), rz = -Math.sin(MENU_A), fx = -Math.sin(MENU_A), fz = -Math.cos(MENU_A), r = $('menu').getBoundingClientRect();
  for (const m of ms) { m.g.position.set(lobby.position.x + rx * m.side + fx * m.back, 0, lobby.position.z + rz * m.side + fz * m.back);
    if (m.ch) { m.ch.rotation.y = a + Math.PI + Math.sin(G.time * 0.6 + m.side) * 0.12; m.ch.position.y = 0.72 + Math.sin(G.time * 2 + m.side) * 0.03; }
    const v = m.g.position.clone(); v.y = 0; v.project(camera); const vis = v.z < 1 && Math.abs(v.x) < 1.1;
    m.tag.style.display = vis ? '' : 'none'; if (vis) { m.tag.style.left = Math.round((v.x + 1) / 2 * innerWidth - r.left) + 'px'; m.tag.style.top = Math.round((1 - v.y) / 2 * innerHeight - r.top + 6) + 'px'; } }
}
const outfitShirt = () => G.settings.outfit === 'guard' ? 0x26282d : G.settings.outfit === 'soro' ? 0xb9bcc0 : G.settings.outfit === 'coach' ? 0xf4f4f2 : G.settings.outfit === 'frat' ? 0xf48fb1 : G.settings.outfit === 'hoop' ? CAROLINA : CAROLINA; // pink polo / Carolina-blue gown
function showSkin() { const lock = false, v = G.settings.skin || 'medium'; // every outfit can use any skin tone
  document.querySelectorAll('#skinPick button').forEach(b => { b.disabled = lock; b.title = lock ? 'Locked for this outfit' : b.dataset.v[0].toUpperCase() + b.dataset.v.slice(1); }); $('skinPick').classList.toggle('locked', lock); document.querySelectorAll('#skinPick button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); const o = G.settings.outfit || 'grad'; document.querySelectorAll('#outfitPick button').forEach(b => b.classList.toggle('on', b.dataset.v === o));
  // body: the Frat Boy is always male; female hair comes with the outfit
  const fratOnly = o === 'frat' || o === 'coach', femOnly = o === 'soro', bd = fratOnly ? 'm' : femOnly ? 'f' : (G.settings.body || 'm');
  document.querySelectorAll('#bodyPick button').forEach(b => { b.classList.toggle('on', b.dataset.v === bd); b.disabled = (fratOnly && b.dataset.v === 'f') || (femOnly && b.dataset.v === 'm'); b.title = b.disabled ? (fratOnly ? 'This outfit is male only' : 'This outfit is female only') : ''; }); }
// skins are unlocked by challenges (the Challenges tab); locked ones stay visible but darkened
let skinMsgT = 0;
function refreshLocks() {
  document.querySelectorAll('#outfitPick button').forEach(b => { const lk = !isUnlocked(b.dataset.v); b.classList.toggle('locked', lk); b.title = lk ? 'Complete challenges to unlock this skin' : ''; });
  if (!isUnlocked(G.settings.outfit || 'grad')) { G.settings.outfit = 'grad'; saveSettings(); showSkin(); lobbyChar(); } // back to your own progress
}
document.querySelectorAll('#outfitPick button').forEach(b => b.onclick = () => {
  if (!isUnlocked(b.dataset.v)) { $('skinMsg').classList.remove('hidden'); clearTimeout(skinMsgT); skinMsgT = setTimeout(() => $('skinMsg').classList.add('hidden'), 2600); return; }
  G.settings.outfit = b.dataset.v; saveSettings(); showSkin(); lobbyChar(); });
G.onStat = k => { if (k === 'borg' && !cheat()) bump('borgs'); };
initChallenges({ name: () => G.settings.name, onUnlock: c => { banner(c.msg, `${c.title} complete`); refreshLocks(); } });
document.querySelector('[data-open="chalModal"]')?.addEventListener('click', () => renderChallenges($('chalList'), Object.fromEntries([...document.querySelectorAll('#outfitPick button')].map(b => [b.dataset.v, b.querySelector('b')?.getAttribute('style') || '']))));
refreshLocks();
document.querySelectorAll('#bodyPick button').forEach(b => b.onclick = () => { if (b.disabled) return; G.settings.body = b.dataset.v; saveSettings(); showSkin(); lobbyChar(); });
document.querySelectorAll('#skinPick button').forEach(b => b.onclick = () => { G.settings.skin = b.dataset.v; saveSettings(); showSkin(); lobbyChar(); });
// in the middle of the screen; on a narrow screen where the skins panel would cover it, just far enough right to clear it
let shiftPx = 0, shiftT = 0;
function menuShift() {
  if (performance.now() > shiftT) { shiftT = performance.now() + 500; // (re-measured twice a second)
    const L = document.querySelector('#menu .skincard')?.getBoundingClientRect(), R = document.querySelector('#menu .right')?.getBoundingClientRect(), mid = innerWidth / 2, half = Math.min(innerWidth, innerHeight) * 0.13;
    let want = mid; if (L && R && L.width && mid - half < L.right + 8) want = Math.min((L.right + R.left) / 2, Math.max(mid, L.right + 8 + half));
    shiftPx = Math.round(want - mid); }
  if (shiftPx) camera.setViewOffset(innerWidth, innerHeight, -shiftPx, 0, innerWidth, innerHeight); else camera.clearViewOffset();
}
/* the name box sits centred under the pedestal, wherever the pedestal lands on screen */
let nameX = null;
function nameUnderPedestal() {
  const box = $('nameBox'), host = box?.offsetParent; if (!box || !host || !lobby) return;
  camera.updateMatrixWorld(); const v = lobby.position.clone().project(camera), r = host.getBoundingClientRect();
  const x = Math.round((v.x + 1) / 2 * innerWidth - r.left); if (x !== nameX) { nameX = x; box.style.left = x + 'px'; }
}
function menuCamera() {
  if (!lobby) buildLobby();
  const ch = lobby.userData.ch, sway = Math.sin(G.time * 0.25) * 0.12, base = MENU_A; // camera looks a little from the left of the character
  lobbyMates(); const nm = lobby.userData.mates?.length || 0;
  const a = base + sway, r = 6.4 + (nm ? 1.2 : 0) + (nm > 2 ? 1.2 : 0), cx = lobby.position.x + Math.sin(a) * r, cz = lobby.position.z + Math.cos(a) * r; /* pulls back to fit your party */
  camera.position.set(cx, 2.3, cz);
  const t = new THREE.Vector3(lobby.position.x, 1.9, lobby.position.z);
  // the character stands in the middle of the screen (see menuShift)

  camera.lookAt(t); menuShift(); nameUnderPedestal(); placeMates(a);
  ch.rotation.y = a + Math.PI + lobbySpin + (spinDrag ? 0 : Math.sin(G.time * 0.6) * 0.15); ch.position.y = 0.83 + Math.sin(G.time * 2) * 0.03;
  ch.userData.armR.rotation.x = -0.4 + Math.sin(G.time * 1.5) * 0.08;
  if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
}

function tick(dt) {
  G.time += dt;
  if (G.net) updateBusOnline(dt); else updateBus(dt);
  updatePlayer(dt);
  for (const a of G.actors) if (a.bot && a.alive) (a.npc ? updateNPC : updateBot)(a, dt);
  if (PINGS.size) tickPings();
  if (G.net) { matesHUD(dt); for (const a of G.actors) { const sy = a.down && a.alive ? 0.5 : 1; if (a.model && a.model.scale.y !== sy) a.model.scale.y = sy; } // knocked down: crouched low
    for (const a of G.actors) if (a.remote && a.alive) interpolate(a, dt); if (G.time - NET.lastSend > 1 / 15 && G.player) { NET.lastSend = G.time; G.net.state(G.player); } }
  for (const a of G.actors) tickRegen(a, dt);
  for (const a of G.actors) if (a.tag) a.tag.visible = a.alive && a.state !== 'bus' && a.pos.distanceTo(G.player.pos) < 70; // name tags only nearby
  for (const a of G.actors) if (a.alive && a.state !== 'bus') animate(a, dt);
  if (G.phase !== 'bus') updateStorm(dt); else { stormWall.position.set(G.storm.cur.x, 160, G.storm.cur.z); stormWall.scale.set(G.storm.cur.r, 1, G.storm.cur.r); stormMat.uniforms.R.value = G.storm.cur.r; }
  updateBuilds(dt); updateLoot(dt); updateGrenades(dt); updateFx(dt);
  updateCamera(dt); updateNums(dt); updateHud(dt);
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  if (!G.map || G.warming) return; /* nothing drawn behind the first loading screen while the shaders get ready */
  gfxWatch(Math.min(raw, 0.5));
  busMusic((G.phase === 'bus' || G.phase === 'play') && !!G.player?.alive && G.player.state === 'bus');
  lobbyMusic(G.phase === 'menu'); // the home screen's music, on a loop
  { const p = G.player, air = G.phase !== 'menu' && !!p?.alive && !G.paused; windLoop(air && p.state === 'fall' ? 'dive' : air && p.state === 'glide' ? 'glide' : 'stop'); } // rushing wind while diving
  setStormTint(G.storm, stormWall.visible && G.phase !== 'menu'); // tint everything outside the safe circle, line at its edge
  updateFlag(G.time); for (const f of (W.flags || [])) f(G.time);
  { const show = G.phase !== 'menu'; for (const c of (W.carMeshes || [])) if (c.visible !== show) c.visible = show; } // no cars on the home-screen streets
  if (G.phase !== 'menu' && camera.view?.enabled) camera.clearViewOffset();
  if (G.phase === 'menu') { G.time += dt; menuCamera(); labels.forEach(l => l.visible = false); } // no floating names on the home screen
  else if (!G.paused) {
    const t0 = performance.now();
    tick(dt);
    G.perf = (G.perf || 0) * 0.95 + (performance.now() - t0) * 0.05;
  } else updateCamera(0);
  // keep the shadow box around the camera target
  // shadows follow the player; the box is snapped to shadow-map texels so edges don't shimmer
  const menu = G.phase === 'menu';
  sun.castShadow = G.settings.shadows && !menu && GFX.sh > 0;
  const f = G.player && !menu ? G.player.pos : camera.position, step = 150 / 2048;
  // snap in the sun's own frame (not world x/z): the shadow-map grid then never slides under the scene, so shadow edges stop crawling
  { const a = Math.round((f.x * SUNX.x + f.y * SUNX.y + f.z * SUNX.z) / step) * step, b = Math.round((f.x * SUNY.x + f.y * SUNY.y + f.z * SUNY.z) / step) * step, c = f.x * SUNZ.x + f.y * SUNZ.y + f.z * SUNZ.z;
    const cx = SUNX.x * a + SUNY.x * b + SUNZ.x * c, cy = SUNX.y * a + SUNY.y * b + SUNZ.y * c, cz = SUNX.z * a + SUNY.z * b + SUNZ.z * c;
    sun.target.position.set(cx, cy, cz); sun.position.set(cx + SUNZ.x * 170, cy + SUNZ.y * 170, cz + SUNZ.z * 170); }
  // furniture tiles: only the ones near the camera are drawn (from far off you can't see inside through the windows anyway)
  if ((G.frameN = (G.frameN || 0) + 1) % 6 === 0) { const cp = camera.position; W.treeLOD?.(cp.x, cp.z); challengeTick();
    for (const c of (W.furnChunks || [])) { const s = c.geometry.boundingSphere, v = (s.center.x - cp.x) ** 2 + (s.center.z - cp.z) ** 2 < (GFX.furn + s.radius) ** 2; if (c.visible !== v) c.visible = v; } }
  renderer.render(scene, camera);
}

async function boot() {
  loadSettings(); showSkin();
  const touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches;
  $('touchNote').classList.toggle('hidden', !touch);
  try { await document.fonts.load('40px "Alfa Slab One"'); await document.fonts.load('40px "Luckiest Guy"'); await document.fonts.load('800 16px Nunito'); } catch (e) { }
  const bar = $('loadBar'), txt = $('loadTxt');
  const map = await loadWorld(f => bar.style.width = (f * 100) + '%');
  txt.textContent = 'Building campus…'; bar.style.width = '65%';
  await new Promise(r => setTimeout(r, 30));
  G.warming = true;
  buildWorld(map, scene, renderer.capabilities.maxTextureSize >= 8192);
  bar.style.width = '90%'; txt.textContent = 'Hiding chests…';
  await new Promise(r => setTimeout(r, 30));
  spawnLoot(map); // area names are written on the map now, not floating in the sky
  bar.style.width = '100%';
  setGridAngle(-buildGridAngle(G.map) * Math.PI / 180); // line the build grid up with the buildings (same on the game server)
  txt.textContent = 'Painting campus…';
  /* get the shaders ready in the background, so the graphics card isn't tied up in one long burst that stops the skyline */
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 15000))]); } catch (e) { }
  G.warming = false;
  $('load').classList.add('hidden'); $('menu').classList.remove('hidden'); npcPortraits();
  G.phase = 'menu';
}
boot().catch(e => { $('loadTxt').textContent = 'Something went wrong loading the game: ' + e.message; console.error(e); });
requestAnimationFrame(frame);

// hooks for automated testing
window.__CHR = { G, menuDbg: () => ({ shiftPx, L: document.querySelector("#menu .skincard")?.getBoundingClientRect().right, R: document.querySelector("#menu .right")?.getBoundingClientRect().left, view: camera.view && camera.view.offsetX }), netEvent: e => onNetEvent(e), ping: () => pingNow(), pings: () => [...PINGS.values()].map(q => q.el.textContent), dropItem, makeCharacter, sim: (n, dt = 1 / 30) => { for (let i = 0; i < n && G.phase !== 'menu'; i++) tick(dt); }, newMatch, jumpFromBus: () => jumpFromBus(G.player), keys, setMouse: (l, r) => { mouseL = l; mouseR = r; }, setBuild: t => { buildMode = t; }, interact, bus: () => bus, W, castShot, throwG: () => throwGrenade(G.player, camera.getWorldDirection(new THREE.Vector3())), loot };
