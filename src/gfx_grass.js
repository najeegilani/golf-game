// Real blades near the camera: an endless patch that follows it, wraps in the vertex shader, sits on the height map
// and only grows where the signed distances say "rough".
import * as THREE from 'three';
import { patch, rng, U } from './materials.js';
export function makeGrass(theme, maps, tier) {
  const N = { low: 0, medium: 11000, high: 22000 }[tier]; if (!N) return null; const R = tier === 'high' ? 15 : 11;
  const r = rng(9), base = new THREE.BufferGeometry(), P = [], I = [], B = [];
  for (let b = 0; b < 3; b++) { const a = b * 2.1 + .4, ox = Math.cos(a * 2) * .22, oz = Math.sin(a * 2) * .22, c = Math.cos(a), s = Math.sin(a), h = [1, .78, .88][b], w = .036, l = .55; const k = P.length / 3; P.push(ox - c * w, 0, oz - s * w, ox + c * w, 0, oz + s * w, ox + s * l * .35 - c * w * .7, h * .6, oz - c * l * .35 - s * w * .7, ox + s * l * .35 + c * w * .7, h * .6, oz - c * l * .35 + s * w * .7, ox + s * l, h, oz - c * l); B.push(0, 0, .6, .6, 1); I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I);
  const o = new Float32Array(N * 4); for (let i = 0; i < N; i++) o.set([r(), r(), r(), r()], i * 4); g.setAttribute('aI', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = N;
  const C = (h) => ({ value: new THREE.Color(h) }), p = theme.ground;
  const m = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { key: 'grass', baked: true,
    uniforms: { uA: { value: maps.A }, uB: { value: maps.B }, cR: C(p.rough), cR2: C(p.rough2), cT: C(theme.tuft[0]), cT2: C(theme.tuft[1]), uDryT: { value: p.dryness }, uR: { value: R }, cW: C(p.waste) },
    vPars: /* glsl */`attribute float aT; attribute vec4 aI; uniform sampler2D uA, uB, uHeight, uNoise; uniform vec2 uHeightSize; uniform vec4 uBounds; uniform float uR, uDryT; varying float vT; varying vec4 vK;
      float gH(vec2 xz){ vec2 p = clamp((xz - uBounds.xy) / uBounds.zw, 0., 1.) * (uHeightSize - 1.); ivec2 i = ivec2(min(floor(p), uHeightSize - 2.)); vec2 f = p - vec2(i); return mix(mix(texelFetch(uHeight,i,0).r, texelFetch(uHeight,i+ivec2(1,0),0).r, f.x), mix(texelFetch(uHeight,i+ivec2(0,1),0).r, texelFetch(uHeight,i+ivec2(1,1),0).r, f.x), f.y); }`,
    vWorld: /* glsl */`{
      vec2 c = uCam.xz; vec2 q = aI.xy * uR * 2.; vec2 xz = mod(q - c, uR * 2.) + c - uR; vec2 uvS = (xz - uBounds.xy) / uBounds.zw;
      vec4 A = textureLod(uA, uvS, 0.), Bb = textureLod(uB, uvS, 0.);
      float d = -max(max(A.x + 1.6, A.y + 1.3), max(max(A.z + .5, A.w + 1.2), max(Bb.x + .1, Bb.z + .6)));
      float ws = smoothstep(-.2, .5, Bb.y); float n = textureLod(uNoise, xz * .031, 0.).g, n1 = textureLod(uNoise, xz * .0043, 0.).r;
      float grow = smoothstep(.0, .5, d) * (.45 + .55 * smoothstep(3., 16., d)); float clump = smoothstep(.42, .72, textureLod(uNoise, xz * .09, 0.).g + d * .006);
      float rr = length(xz - c) / uR; float h = (.075 + .19 * clump * grow + .10 * uDryT * clump) * grow * (.65 + .7 * aI.z) * smoothstep(1., .72, rr); h *= mix(1., step(.86, aI.w) * 1.6, ws);
      h *= step(0., min(min(uvS.x, uvS.y), min(1. - uvS.x, 1. - uvS.y)));
      float a = aI.w * 6.283; float cs = cos(a), sn = sin(a); vec3 t = transformed; t.xz = vec2(cs * t.x - sn * t.z, sn * t.x + cs * t.z);
      float ph = dot(xz, vec2(.35, .45)) - uTime * 1.7; float w = (sin(ph) * .5 + .5 + sin(uTime * 5. + aI.z * 30.) * .12) * uWind.z;
      wp4 = vec4(xz.x, gH(xz) - .012, xz.y, 1.); wp4.xz += t.xz * (h * 1.5 + .012) * step(.001, h); wp4.y += t.y * h; wp4.xz += uWind.xy * w * aT * aT * h * .5;
      vT = aT; vK = vec4(clamp(n1 * 1.3 - .25 + (n - .5) * .55, 0., 1.), clump, aI.z, ws); wn3 = normalize(vec3(t.x * .25, 1., t.z * .25)); }`,
    vPost: 'vNormal = normalize((viewMatrix * vec4(wn3, 0.)).xyz);',
    fPars: 'uniform vec3 cR, cR2, cT, cT2, cW; uniform float uDryT; varying float vT; varying vec4 vK;',
    fColor: `{ vec3 c = mix(cR, cR2, vK.x); c = mix(c, mix(cT, cT2, vK.z), clamp(vK.y * uDryT * 1.1 + step(.9, vK.z) * .4 + vK.w, 0., .95)); diffuseColor.rgb = c * (.52 + .72 * vT); }`,
    fNormal: 'normal = normalize(vNormal);',
    sun: /* glsl */`{ vec3 up = (viewMatrix * vec4(0.,1.,0.,0.)).xyz; vec3 gl = normalize(directLight.direction + up * .42); float back = pow(saturate(dot(-geometryViewDir, directLight.direction)), 2.); reflectedLight.directDiffuse += directLight.color * (max(dot(normal, gl), 0.) + back * vT * .9) * BRDF_Lambert(diffuseColor.rgb); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'grass'; return mesh;
}
