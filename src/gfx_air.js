// Air you can see: pollen and sea mist in the low sun, drifting leaves, petals and snow.
// One draw call. The motes live in the view ahead of the camera, drift with the wind and wrap round, so every
// landscape gets its own weather without ever asking for more than a handful of points.
import * as THREE from 'three';
import { U } from './materials.js';

const AIR = {
  links:   { cols: [0xfff3dc, 0xffe2b8], size: .028, op: .55, fall: .02, drift: 2.0, flutter: .35, shape: 0, add: 1 },
  pines:   { cols: [0xf0a12c, 0xd8692a, 0xe8c24a], size: .070, op: .85, fall: -.50, drift: .8, flutter: .8, shape: 1, add: 0 },
  mesa:    { cols: [0xffd7ad, 0xf3bf8f], size: .026, op: .50, fall: .03, drift: 1.2, flutter: .3, shape: 0, add: 1 },
  tropic:  { cols: [0xfff7cf, 0xe4f4b4], size: .028, op: .55, fall: .04, drift: .8, flutter: .4, shape: 0, add: 1 },
  alpine:  { cols: [0xffffff, 0xe6f1ff], size: .036, op: .85, fall: -.80, drift: .7, flutter: .5, shape: 0, add: 0 },
  garden:  { cols: [0xffd3e0, 0xffffff, 0xf8b9cc], size: .080, op: .88, fall: -.38, drift: .5, flutter: .9, shape: 1, add: 0 },
  _:       { cols: [0xfff3dc, 0xffe8c8], size: .028, op: .5, fall: .02, drift: 1.2, flutter: .3, shape: 0, add: 1 },
};
const DEPTH = 16; // metres ahead of the camera

export function makeAir(tier = 'medium') {
  const N = tier === 'low' ? 40 : tier === 'medium' ? 80 : 120;
  const seed = new Float32Array(N * 4); let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N * 4; i++) seed[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const uniforms = { uTime: U.uTime, uCam: U.uCam, uWind: U.uWind, uPx: { value: 800 }, uAsp: { value: .45 }, uColA: { value: new THREE.Color(0xfff3dc) }, uColB: { value: new THREE.Color(0xffe2b8) }, uSize: { value: .04 }, uOp: { value: .6 }, uFall: { value: 0 }, uDrift: { value: 1 }, uFlutter: { value: .4 }, uShape: { value: 0 }, uDepth: { value: DEPTH } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: /* glsl */`attribute vec4 seed; uniform float uTime, uPx, uAsp, uSize, uFall, uDrift, uFlutter, uShape, uDepth; uniform vec3 uCam, uWind; varying float vA, vR, vS;
      void main(){ vec3 rt = viewMatrix[0].xyz, up = viewMatrix[1].xyz, fw = -viewMatrix[2].xyz;
        float sp = .55 + seed.w * .75, D = uDepth;
        float z = mod(seed.z * D + uTime * (.25 + uDrift * .22) * sp, D) + 1.0;
        float wh = .16 + z * (.466 * uAsp + .06), hh = .30 + z * .52;
        float dx = uTime * (dot(uWind.xy, rt.xz) * (.35 + uWind.z) * uDrift + .10) * sp + sin(uTime * (.5 + seed.w * .7) + seed.x * 6.28) * uFlutter * z * .12;
        float dy = uTime * uFall * sp + sin(uTime * (.7 + seed.w) + seed.y * 6.28) * uFlutter * z * .08 + cos(uTime * (.4 + seed.w * .6) + seed.x * 12.) * uFlutter * .35;
        float x = mod((seed.x - .5) * 2. * wh + dx + wh, 2. * wh) - wh, y = mod((seed.y - .5) * 2. * hh + dy + hh, 2. * hh) - hh;
        vec3 wp = uCam + rt * x + up * y + fw * z;
        vA = smoothstep(1.6, 3.4, z) * smoothstep(D + 1., D * .68, z) * smoothstep(1., .84, abs(x) / wh) * smoothstep(1., .84, abs(y) / hh);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
        gl_PointSize = clamp(uSize * (.55 + seed.w * .9) * uPx / z, 1.2, 44.0);
        vR = uShape > .5 ? seed.x * 6.28 + uTime * (.6 + seed.w * 1.4) * (seed.z > .5 ? 1. : -1.) : 0.; vS = seed.w; }`,
    fragmentShader: /* glsl */`uniform vec3 uColA, uColB; uniform float uOp, uShape; varying float vA, vR, vS;
      void main(){ vec2 q = gl_PointCoord * 2. - 1.; float a, shade = 1.;
        if (uShape < .5) { float r = length(q); a = pow(max(1. - r, 0.), 1.8) * (.55 + .45 * smoothstep(.9, 0., r)); }
        else { float c = cos(vR), s = sin(vR); vec2 t = vec2(q.x * c - q.y * s, q.x * s + q.y * c); float w = max(0., 1. - t.y * t.y) * (.62 - .18 * t.y); a = smoothstep(w, w - .22, abs(t.x)) * smoothstep(1., .82, length(t)); shade = .8 + .25 * step(0., t.x); }
        a *= vA * uOp; if (a < .008) discard; gl_FragColor = vec4(mix(uColB, uColA, vS) * shade, a); \n#include <colorspace_fragment>\n }` });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'air';
  let cur = null;
  function setTheme(id) {
    const t = AIR[id] || AIR._; if (cur === t) return; cur = t;
    uniforms.uColA.value.set(t.cols[0]); uniforms.uColB.value.set(t.cols[1] || t.cols[0]); uniforms.uSize.value = t.size; uniforms.uOp.value = t.op; uniforms.uFall.value = t.fall; uniforms.uDrift.value = t.drift; uniforms.uFlutter.value = t.flutter; uniforms.uShape.value = t.shape;
    m.blending = t.add ? THREE.AdditiveBlending : THREE.NormalBlending; m.needsUpdate = true; mesh.visible = true;
  }
  setTheme('links');
  function update(camera, pxH) { if (!mesh.visible) return; uniforms.uPx.value = pxH * .5 / Math.tan(camera.fov * Math.PI / 360); uniforms.uAsp.value = camera.aspect || .45; }
  return { mesh, setTheme, update };
}
