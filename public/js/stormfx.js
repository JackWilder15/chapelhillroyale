// The storm wall's surface: a living field of speckles. Thousands of small irregular dots gather into dense, soft-edged
// patches that drift, swell, thin out, merge and break apart, over a darker turbulent haze. Everything moves along closed
// paths in noise space (circles of whole turns), so the whole effect repeats exactly every LOOP seconds with no seam, and
// it wraps round the cylinder without a seam too (noise is sampled on the cylinder itself; dot cells come in whole numbers
// per lap). Shared by the game and by the preview renderer.
export const LOOP = 16.0;

export const STORM_FRAG = /* glsl */`
uniform float t; uniform float surge; uniform float R;
varying vec2 vu; varying float vd;
#define TAU 6.2831853
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec4 h24(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + vec3(17.1, 3.7, 9.2); a *= .5; } return s; }

// one layer of speckles: jittered points in a cell grid laid in whole numbers round the lap, each drifting on its own small
// loop, sized and switched on by the local density, so they bunch into patches and scatter thinly round their edges
vec3 specks(vec2 g, float N, float d, float ph, float k){
  vec2 c = floor(g), f = fract(g); vec3 acc = vec3(0.); // x: coverage, y: brightness
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 cc = c + vec2(i, j); vec2 key = vec2(mod(cc.x, N), cc.y) + k * 31.7; vec4 h = h24(key);
    float on = step(h.w, d * 1.15 + .04);                                  // dense areas fill up, sparse areas keep a few strays
    if (on < .5) continue;
    float m1 = floor(1. + h.x * 2.99), m2 = floor(1. + h.y * 2.99);        // whole turns per loop: the drift closes on itself
    vec2 pos = vec2(i, j) + .2 + .6 * h.xy + .32 * vec2(cos(ph * m1 + h.z * TAU), sin(ph * m2 + h.w * TAU));
    vec2 dv = pos - f; float wob = 1. + .13 * sin(atan(dv.y, dv.x) * floor(2. + h.w * 3.) + h.z * TAU + ph * m1); // lumpy, not perfect circles
    float r = (.08 + .24 * h.z * h.z + .1 * h.x) * (.5 + .9 * d) * wob;
    float e = length(dv) / max(r, 1e-3), aa = clamp(fwidth(g.y) * 2. / max(r, 1e-3), .02, 1.);
    float cov = 1. - smoothstep(1. - aa, 1. + aa, e);
    float tw = .55 + .45 * sin(ph * (m1 + m2) + h.y * TAU);                // twinkle, in whole turns too
    acc.x = max(acc.x, cov); acc.y = max(acc.y, cov * tw * (.5 + .5 * h.x));
  }
  return acc;
}

void main(){
  float ph = TAU * fract(t / ${LOOP.toFixed(1)});
  float a = vu.x * TAU, Y = vu.y * 420.;
  vec3 cp = vec3(cos(a) * R, sin(a) * R, Y);                               // a point on the wall, in metres
  vec3 q = cp / 46.;
  // turbulent density: domain-warped noise, each part travelling its own closed loop in a different direction
  vec3 o1 = vec3(cos(ph), sin(ph), 0.) * 1.35, o2 = vec3(0., cos(ph * 2. + 2.1), sin(ph * 2. + 2.1)) * .9, o3 = vec3(sin(ph + 4.), 0., cos(ph + 4.)) * 1.1;
  vec3 w = vec3(fbm(q * .6 + o1), fbm(q * .6 + vec3(5.2, 1.3, 7.7) + o2), fbm(q * .6 + vec3(2.8, 9.1, 3.4) - o3));
  float d1 = fbm(q + (w - .5) * 2.4 + o3 * .6), d2 = fbm(q * 1.7 - (w.zxy - .5) * 1.8 - o1 * .7);
  float d = smoothstep(.3, .66, d1 * .7 + d2 * .45 - .08);
  float haze = fbm(q * .45 - o2 * .5);
  // speckles at three scales (metres per cell), laid whole-number times round the lap
  float C = TAU * R, fade = clamp(1.3 - vd / 700., 0., 1.);
  float s1 = 1.5, s2 = .8, s3 = 3.;
  float N1 = max(8., floor(C / s1)), N2 = max(8., floor(C / s2)), N3 = max(8., floor(C / s3));
  vec3 A = specks(vec2(vu.x * N1, Y / s1), N1, d, ph, 1.);
  vec3 B = specks(vec2(vu.x * N2, Y / s2 + .5), N2, clamp(d * 1.1 - .05, 0., 1.), ph, 2.) * fade;
  vec3 D = specks(vec2(vu.x * N3, Y / s3 + .25), N3, clamp(d - .25, 0., 1.), ph, 3.);
  float cov = max(max(A.x, B.x * .9), D.x), lit = max(max(A.y, B.y), D.y);
  // colour: deep violet haze, magenta-lilac clusters, near-white hot specks
  vec3 base = mix(vec3(.13, .03, .30), vec3(.42, .13, .70), clamp(haze * .7 + d * .75 - .15, 0., 1.)); // clusters glow from within
  vec3 dotc = mix(vec3(.62, .26, .95), vec3(.98, .80, 1.), lit);
  vec3 c = mix(base, dotc, cov);
  float rise = smoothstep(.55, 1., sin(vu.y * 70. - t * (3. + surge * 6.) + haze * 4.) * .5 + .5) * surge * .6;
  float foot = 1. - smoothstep(.115, .2, vu.y), crest = foot * (.6 + .4 * sin(vu.x * C / 3. - t * (4. + surge * 8.)));
  float band = smoothstep(.10, .125, vu.y) * (1. - smoothstep(.85, 1., vu.y));
  c += vec3(.5, .3, .7) * (rise + crest * .5);
  float al = (.30 + haze * .18 + d * .22 + cov * .45 + rise * .25 + crest * (.3 + surge * .25)) * band;
  gl_FragColor = vec4(c, clamp(al, 0., .95) * (1. - smoothstep(70., 150., vd))); // only visible up close: fades out from 70 m, gone past 150 m
}`;
