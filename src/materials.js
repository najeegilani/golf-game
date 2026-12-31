// Shared look: uniforms, sky/atmosphere GLSL, tone curve, procedural textures and the material patcher.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.7, 0.25, -0.6).normalize() },
  uSunCol: { value: new THREE.Color(1, 0.8, 0.55) },
  uSkyTop: { value: new THREE.Color(0x3f7fc0) },
  uSkyHor: { value: new THREE.Color(0xcfe3ea) },
  uSkyGlow: { value: new THREE.Color(0xffc27a) },
  uFog: { value: 0.0011 },
  uFogMax: { value: 0.9 },
  uWind: { value: new THREE.Vector3(1, 0, 0.25) }, // xy: direction, z: strength
  uNoise: { value: null },
  uStatic: { value: null }, uStaticM: { value: new THREE.Matrix4() }, uStaticSize: { value: new THREE.Vector2(1, 1) }, uStaticOn: { value: 0 },
  uBake: { value: null }, uBakeOn: { value: 0 },
  uBounds: { value: new THREE.Vector4(0, 0, 1, 1) }, // x0, z0, w, d
  uHeight: { value: null }, uHeightSize: { value: new THREE.Vector2(1, 1) },
  uCam: { value: new THREE.Vector3() },
  uExposure: { value: 1 },
};

export const GLSL_ATMO = /* glsl */`
uniform vec3 uSunDir, uSunCol, uSkyTop, uSkyHor, uSkyGlow, uCam; uniform float uFog, uFogMax, uTime;
vec3 skyGrad(vec3 d){
  float h = max(d.y, 0.0);
  float s = max(dot(normalize(vec3(d.x, d.y*.6, d.z)), uSunDir), 0.0);
  vec3 c = mix(uSkyHor, uSkyTop, 1.0 - exp(-h * 3.6));
  float g = (pow(s, 3.0) * .38 + pow(s, 14.0) * .5) * exp(-h * 2.6);
  return mix(c, uSkyGlow, clamp(g, 0.0, 1.0));
}
vec3 atmosphere(vec3 col, vec3 wp){
  vec3 v = wp - uCam; float d = length(v);
  float f = (1.0 - exp(-pow(d * uFog, 1.35))) * uFogMax * exp(-max(wp.y - uCam.y, 0.) * .0035);
  vec3 dir = v / max(d, .001);
  return mix(col, skyGrad(normalize(vec3(dir.x, .035, dir.z))), f);
}
`;
export const GLSL_HEIGHT = /* glsl */`
uniform sampler2D uHeight; uniform vec2 uHeightSize; uniform vec4 uBounds;
float groundH(vec2 xz){
  vec2 p = clamp((xz - uBounds.xy) / uBounds.zw, 0., 1.) * (uHeightSize - 1.);
  ivec2 i = ivec2(min(floor(p), uHeightSize - 2.)); vec2 f = p - vec2(i);
  float a = texelFetch(uHeight, i, 0).r, b = texelFetch(uHeight, i + ivec2(1,0), 0).r;
  float c = texelFetch(uHeight, i + ivec2(0,1), 0).r, d = texelFetch(uHeight, i + ivec2(1,1), 0).r;
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
`;

// Clean, crisp tone curve: linear in the mids, soft shoulder that keeps hue (no yellow or grey wash).
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  /* glsl */`vec3 CustomToneMapping( vec3 color ) {
    color *= toneMappingExposure;
    float l = dot(color, vec3(.2126,.7152,.0722));
    color = max(mix(vec3(l), color, 1.0), 0.);
    float x = min(color.r, min(color.g, color.b));
    float off = x < .08 ? x - 6.25 * x * x : .04;
    color -= off * .35;
    float peak = max(color.r, max(color.g, color.b));
    const float sc = .68;
    if (peak < sc) return color;
    float d = 1. - sc; float np = 1. - d * d / (peak + d - sc);
    color *= np / peak;
    float g = 1. - 1. / (.12 * (peak - np) + 1.);
    return mix(color, vec3(np), g);
  }`);

const LIGHTS = /* glsl */`
vec3 geometryPosition = -vViewPosition; vec3 geometryNormal = normal;
vec3 geometryViewDir = normalize(vViewPosition); vec3 geometryClearcoatNormal = vec3(0.);
IncidentLight directLight;
float sunVis = 1.;
#if NUM_DIR_LIGHTS > 0
  getDirectionalLightInfo(directionalLights[0], directLight);
  sunVis = staticShadow(vWP, normalize(vWN));
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
    if (receiveShadow) sunVis = min(sunVis, getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]));
  #endif
  directLight.color *= sunVis;
  SUNLIGHT
#endif
vec3 iblIrradiance = vec3(0.);
vec3 irradiance = getAmbientLightIrradiance(ambientLightColor);
#if NUM_HEMI_LIGHTS > 0
  irradiance += getHemisphereLightIrradiance(hemisphereLights[0], geometryNormal);
#endif
#if defined(RE_IndirectSpecular)
  vec3 radiance = vec3(0.); vec3 clearcoatRadiance = vec3(0.);
  { vec3 rv = reflect(-geometryViewDir, geometryNormal); vec3 rw = normalize((vec4(rv, 0.) * viewMatrix).xyz);
    radiance = mix(skyGrad(vec3(rw.x, abs(rw.y), rw.z)), vec3(.10,.15,.07), smoothstep(.1, -.25, rw.y)) * .9; }
#endif
`;
const STATIC_SH = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
uniform sampler2D uStatic; uniform mat4 uStaticM; uniform vec2 uStaticSize; uniform float uStaticOn;
uniform sampler2D uBake; uniform float uBakeOn;
#ifdef BAKED_GROUND
float staticShadow(vec3 wp, vec3 n){
  if (uBakeOn < .5) return 1.;
  vec2 uv = (wp.xz - uBounds.xy) / uBounds.zw;
  vec2 e = min(uv, 1. - uv); float k = smoothstep(0., .02, min(e.x, e.y));
  return mix(1., texture2D(uBake, uv).r, k);
}
#else
float staticShadow(vec3 wp, vec3 n){
  if (uStaticOn < .5) return 1.;
  vec4 c = uStaticM * vec4(wp + n * .12, 1.);
  if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  vec2 p = c.xy * uStaticSize - .5; vec2 f = fract(p); vec2 b = (floor(p) + .5) / uStaticSize; vec2 t = 1. / uStaticSize;
  float z = c.z - .0012;
  float s0 = step(z, unpackRGBAToDepth(texture2D(uStatic, b)));
  float s1 = step(z, unpackRGBAToDepth(texture2D(uStatic, b + vec2(t.x, 0.))));
  float s2 = step(z, unpackRGBAToDepth(texture2D(uStatic, b + vec2(0., t.y))));
  float s3 = step(z, unpackRGBAToDepth(texture2D(uStatic, b + t)));
  return mix(mix(s0, s1, f.x), mix(s2, s3, f.x), f.y);
}
#endif
`;

/** Patch a three material so it shares the sun, baked shadows and atmosphere. */
export function patch(mat, o = {}) {
  mat.fog = false;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN;\nuniform float uTime; uniform vec3 uWind, uCam;\n${o.vPars || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vNormal || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vMain || ''}`)
      .replace('#include <project_vertex>', /* glsl */`
        vec4 wp4 = vec4(transformed, 1.);
        vec3 wn3 = objectNormal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix * wp4; wn3 = mat3(instanceMatrix) * wn3;
        #endif
        wp4 = modelMatrix * wp4; wn3 = normalize(mat3(modelMatrix) * wn3);
        ${o.vWorld || ''}
        vWP = wp4.xyz; vWN = wn3;
        vec4 mvPosition = viewMatrix * wp4;
        gl_Position = projectionMatrix * mvPosition;
        #ifdef USE_INSTANCING
          ${o.vWorldN ? 'vNormal = normalize((viewMatrix * vec4(wn3, 0.)).xyz);' : ''}
        #endif
        ${o.vPost || ''}`)
      .replace('#include <worldpos_vertex>', '#if defined(USE_SHADOWMAP) || defined(USE_ENVMAP)\nvec4 worldPosition = wp4;\n#endif');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_ATMO}\nuniform sampler2D uNoise; uniform vec3 uWind;\n${o.baked ? '#define BAKED_GROUND\n' + GLSL_HEIGHT : ''}`)
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${STATIC_SH}\n${o.fPars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal || ''}\nif (!(dot(normal, normal) > .3)) normal = normalize(vNormal + vec3(0., 0., 1e-4));`)
      .replace('#include <lights_fragment_begin>', LIGHTS.replace('SUNLIGHT', o.sun || 'RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);'))
      .replace('#include <opaque_fragment>', `${o.fOut || ''}\n${o.noAtmo ? '' : 'outgoingLight = atmosphere(outgoingLight, vWP);'}\n#include <opaque_fragment>`);
  };
  const key = 'gfx:' + (o.key || mat.type) + ':' + (o.baked ? 1 : 0);
  mat.customProgramCacheKey = () => key;
  return mat;
}
// Leaf light: wrap + glow through the leaf when looking toward the sun.
export const SUN_FOLIAGE = /* glsl */`{
  float nl = dot(geometryNormal, directLight.direction);
  float wrap = saturate(nl * .62 + .38); wrap *= wrap;
  vec3 V = geometryViewDir;
  float back = pow(saturate(dot(-V, directLight.direction) * .5 + .5), 3.) * (1. - wrap) ;
  reflectedLight.directDiffuse += directLight.color * (wrap + back * uTrans) * BRDF_Lambert(diffuseColor.rgb);
}`;

export function lambert(p, o) { return patch(new THREE.MeshLambertMaterial(p), o); }
export function standard(p, o) { return patch(new THREE.MeshStandardMaterial(p), o); }

// ---------- procedural textures ----------
export function rng(seed = 1) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function tileNoise(N, cells, rand) {
  const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = rand();
  const out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = x / N * cells, fy = y / N * cells, ix = fx | 0, iy = fy | 0; let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = g[iy * cells + ix], b = g[iy * cells + (ix + 1) % cells], c = g[((iy + 1) % cells) * cells + ix], d = g[((iy + 1) % cells) * cells + (ix + 1) % cells];
    out[y * N + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  return out;
}
function norm(a) { let lo = 1e9, hi = -1e9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 1 / (hi - lo); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; return a; }

/** RGBA tileable noise. R: soft fbm, G: mid fbm, B: fine grain, A: blade streaks/height for grass */
export function makeNoise(N = 256) {
  const r = rng(77); const fb = (c0, oct) => { const o = new Float32Array(N * N); let a = 1; for (let i = 0; i < oct; i++) { const n = tileNoise(N, c0 << i, r); for (let k = 0; k < o.length; k++) o[k] += n[k] * a; a *= 0.52; } return norm(o); };
  const R = fb(4, 5), G = fb(12, 4), B = fb(64, 2), A = new Float32Array(N * N).fill(0);
  // grass blades: short random strokes, brighter at the tip
  for (let i = 0; i < 11000; i++) {
    const x = r() * N, y = r() * N, an = r() * Math.PI * 2, L = 3 + r() * 5, z = r();
    for (let s = 0; s < L; s++) { const t = s / L; const px = ((x + Math.cos(an) * s) | 0) & (N - 1), py = ((y + Math.sin(an) * s) | 0) & (N - 1); const v = z * .55 + t * .45; const k = py * N + px; if (v > A[k]) A[k] = v; }
  }
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { d[i * 4] = R[i] * 255; d[i * 4 + 1] = G[i] * 255; d[i * 4 + 2] = B[i] * 255; d[i * 4 + 3] = A[i] * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Leaf cluster atlas with coverage-preserving mips. Four cells: 0 broad leaves, 1 pine needles, 2 fine/thorn, 3 grass tuft */
export function makeLeafAtlas(S = 512) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const h = S / 2, r = rng(5);
  const cell = (cx, cy, fn) => { g.save(); g.beginPath(); g.rect(cx * h, cy * h, h, h); g.clip(); g.translate(cx * h + h / 2, cy * h + h / 2); g.scale(h / 256, h / 256); fn(); g.restore(); };
  const shade = (v) => { v = Math.max(0, Math.min(255, v | 0)); return `rgb(${v},${v},${v})`; };
  cell(0, 0, () => { const lob = [r() * 6, r() * 6]; for (let i = 0; i < 430; i++) { const a = r() * 6.283, edge = 88 + 16 * Math.sin(a * 5 + lob[0]) + 11 * Math.sin(a * 9 + lob[1]); const rad = Math.pow(r(), .55) * edge; const x = Math.cos(a) * rad, y = Math.sin(a) * rad; const s = 7 + r() * 6; g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * 2.4); const v = 96 + i * .20 + r() * 58; const gr = g.createLinearGradient(-s, 0, s, 0); gr.addColorStop(0, shade(v * .72)); gr.addColorStop(1, shade(v * 1.12)); g.fillStyle = gr; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * .1, -s * .78, s * 1.15, 0); g.quadraticCurveTo(-s * .1, s * .78, -s, 0); g.fill(); g.restore(); } });
  cell(1, 0, () => { g.lineCap = 'round'; for (let b = 0; b < 9; b++) { const a = -Math.PI / 2 + (b - 4) * .36 + (r() - .5) * .2, L = 80 + r() * 38; const bx = 0, by = 78; for (let i = 0; i < 46; i++) { const t = .08 + i / 46 * .92; const px = bx + Math.cos(a) * L * t * 1.25, py = by + Math.sin(a) * L * t * 1.25; for (const sd of [-1, 1]) { const na = a + sd * (.65 + r() * .4), nl = (24 - t * 10) * (0.8 + r() * .5); g.strokeStyle = shade(120 + t * 80 + r() * 45); g.lineWidth = 2.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); g.stroke(); } } } });
  cell(0, 1, () => { for (let i = 0; i < 620; i++) { const a = r() * 6.283, rad = Math.pow(r(), .55) * (90 + 18 * Math.sin(a * 6 + 2) + 10 * Math.sin(a * 11)); const s = 4 + r() * 6; g.fillStyle = shade(120 + r() * 110); g.save(); g.translate(Math.cos(a) * rad, Math.sin(a) * rad); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, s * 1.2, s * .62, 0, 0, 6.3); g.fill(); g.restore(); } });
  cell(1, 1, () => { for (let i = 0; i < 46; i++) { const x = (r() - .5) * 120, lean = (x / 60) * 50 + (r() - .5) * 50, H = 120 + r() * 110; const w = 3.5 + r() * 3; const gr = g.createLinearGradient(0, 126, 0, 126 - H); gr.addColorStop(0, shade(70)); gr.addColorStop(1, shade(190 + r() * 60)); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, 128); g.quadraticCurveTo(x, 128 - H * .5, x + lean, 128 - H); g.quadraticCurveTo(x + w * 1.5, 128 - H * .5, x + w, 128); g.fill(); } });
  // colour under transparent texels is grey, so mips never fringe dark
  const im = g.getImageData(0, 0, S, S), mips = []; let w = S, cur = im.data; for (let i = 0; i < cur.length; i += 4) if (cur[i + 3] < 8) { cur[i] = cur[i + 1] = cur[i + 2] = 150; }
  const cover = (d) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 110) n++; return n / (d.length / 4); }; const base = cover(cur);
  mips.push({ data: new Uint8Array(cur), width: S, height: S });
  while (w > 1) { const n = w >> 1, o = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 4; k++) { const a = ((y * 2) * w + x * 2) * 4 + k; o[(y * n + x) * 4 + k] = (cur[a] + cur[a + 4] + cur[a + w * 4] + cur[a + w * 4 + 4]) >> 2; }
    let sc = 1, lo = .5, hi = 5; if (n >= 8) { for (let i = 0; i < 9; i++) { sc = (lo + hi) / 2; let c2 = 0; for (let j = 3; j < o.length; j += 4) if (o[j] * sc > 110) c2++; if (c2 / (n * n) < base) lo = sc; else hi = sc; } }
    const o2 = new Uint8Array(o); for (let j = 3; j < o2.length; j += 4) o2[j] = Math.min(255, o[j] * sc); mips.push({ data: o2, width: n, height: n }); cur = o; w = n; }
  const t = new THREE.DataTexture(mips[0].data, S, S); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.flipY = false; t.needsUpdate = true;
  return t;
}

/** Some Android drivers refuse a whole stack of compressed pictures in one go ("size is not correct for dimensions"), so every layer goes up by itself. */
export function layerwise(gl) {
  const f = gl.compressedTexSubImage3D; if (!f || gl.__layerwise) return; gl.__layerwise = true;
  gl.compressedTexSubImage3D = function (t, lv, x, y, z, w, h, d, fmt, data, ...r) { if (d < 2 || !data?.byteLength || data.byteLength % d) return f.call(this, t, lv, x, y, z, w, h, d, fmt, data, ...r); const n = data.byteLength / d; for (let i = 0; i < d; i++) f.call(this, t, lv, x, y, z + i, w, h, 1, fmt, new Uint8Array(data.buffer, data.byteOffset + i * n, n)); };
}
