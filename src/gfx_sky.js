// Sky dome with sun, glow and lit drifting cloud. One draw, no textures beyond the shared noise.
import * as THREE from 'three';
import { U, GLSL_ATMO } from './materials.js';
export function makeSky() {
  const u = Object.assign({ cCloud: { value: new THREE.Color() }, cShade: { value: new THREE.Color() }, uAmt: { value: .4 } }, U);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: u,
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 100., 1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`precision highp float; ${GLSL_ATMO} uniform sampler2D uNoise; uniform vec3 cCloud, cShade; uniform float uAmt; varying vec3 vD;
      float cl(vec2 p){ return texture2D(uNoise, p).r * .62 + texture2D(uNoise, p * 2.7 + .37).g * .28 + texture2D(uNoise, p * 7.1).g * .10; }
      void main(){ vec3 d = normalize(vD); vec3 c = skyGrad(d); float s = max(dot(d, uSunDir), 0.);
        if (d.y > .0) { vec2 p = d.xz / (d.y + .16) * .085 + uTime * .0006; p.x *= .62; float n = cl(p); float th = 1. - uAmt; float a = smoothstep(th - .06, th + .16, n) * smoothstep(.015, .16, d.y);
          float n2 = cl(p + normalize(uSunDir.xz) * .014); float lit = clamp(.55 + (n - n2) * 4.5, 0., 1.); vec3 cc = mix(cShade, cCloud, lit) + uSunCol * pow(s, 10.) * .55 * (1. - a * .6);
          c = mix(c, cc, a * .82); }
        c += uSunCol * (smoothstep(.99955, .99985, s) * 6. + pow(s, 900.) * .7 + pow(s, 90.) * .16);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'sky'; return mesh;
}
export function applyTheme(t, sky, sun, hemi) {
  const s = t.sun; U.uSunDir.value.set(Math.sin(s.az) * Math.cos(s.el), Math.sin(s.el), -Math.cos(s.az) * Math.cos(s.el));
  sun.color.set(s.color); sun.intensity = s.power; U.uSunCol.value.set(s.color).multiplyScalar(1.6);
  hemi.color.set(t.hemi.sky); hemi.groundColor.set(t.hemi.ground); hemi.intensity = t.hemi.power;
  U.uSkyTop.value.set(t.sky.top); U.uSkyHor.value.set(t.sky.hor); U.uSkyGlow.value.set(t.sky.glow).multiplyScalar(1.12); U.uFog.value = t.fog; U.uFogMax.value = t.fogMax;
  const u = sky.material.uniforms; u.cCloud.value.set(t.sky.cloud); u.cShade.value.set(t.sky.cloudShade); u.uAmt.value = t.sky.clouds;
}
