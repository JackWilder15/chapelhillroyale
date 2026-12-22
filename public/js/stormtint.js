// The storm, seen from anywhere: every surface outside the safe circle is tinted purple, and a bright white line marks
// exactly where the circle's edge meets the ground, roads and buildings. Done inside the haze ("fog") step every
// material already runs, so it costs almost nothing and covers the whole world (buildings, trees, players, the lot).
import { THREE } from './core.js';

export const STORM_TINT = { c: { value: new THREE.Vector2() }, r: { value: 1e6 }, on: { value: 0 } };

const C = THREE.ShaderChunk;
C.fog_pars_vertex += '\n#ifdef USE_FOG\nvarying vec2 vStormW;\n#endif\n';
C.fog_vertex += `
#if defined(USE_FOG) && defined(STORM_SPRITE)
  vStormW = vec2(modelMatrix[3][0], modelMatrix[3][2]);   // sprites (name tags, glows) have no vertex position here: use their centre
#elif defined(USE_FOG)
  vec4 stw = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    stw = batchingMatrix * stw;
  #endif
  #ifdef USE_INSTANCING
    stw = instanceMatrix * stw;
  #endif
  vStormW = (modelMatrix * stw).xz;
#endif
`;
THREE.ShaderLib.sprite.vertexShader = '#define STORM_SPRITE\n' + THREE.ShaderLib.sprite.vertexShader;
C.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying vec2 vStormW; uniform vec2 stormC; uniform float stormR; uniform float stormOn;\n#endif\n';
C.fog_fragment += `
#ifdef USE_FOG
  if (stormOn > 0.5) {
    float sd = length(vStormW - stormC) - stormR;           // < 0 inside the safe circle, > 0 in the storm
    float w = max(0.35, vFogDepth * 0.004);                  // the edge line stays visible from far away
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.50, 0.22, 0.95), smoothstep(-w, w, sd) * 0.42);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), (1.0 - smoothstep(0.0, w * 1.6, abs(sd))) * 0.85);
  }
#endif
`;
// every material shares the same three live values (set each frame from the storm)
const prev = THREE.Material.prototype.onBeforeCompile;
THREE.Material.prototype.onBeforeCompile = function (shader, renderer) {
  if (shader.uniforms && shader.uniforms.fogColor) { shader.uniforms.stormC = STORM_TINT.c; shader.uniforms.stormR = STORM_TINT.r; shader.uniforms.stormOn = STORM_TINT.on; }
  return prev?.call(this, shader, renderer);
};

export function setStormTint(s, on) {
  STORM_TINT.on.value = on && s ? 1 : 0; if (!s) return;
  STORM_TINT.c.value.set(s.cur.x, s.cur.z); STORM_TINT.r.value = Math.max(0.5, s.cur.r);
}
