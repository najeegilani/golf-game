// Smoke over the volcano: one tall card that turns to the viewer, with slow billows drawn from the shared noise, and a warm glow in the crater.
import * as THREE from 'three';
import { U, GLSL_ATMO } from './materials.js';
export function makePlume(at) { // { x, y, z, w, h }
  const g = new THREE.PlaneGeometry(1, 1, 1, 24).translate(0, .5, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uAt: { value: new THREE.Vector3(at.x, at.y, at.z) }, uWH: { value: new THREE.Vector2(at.w, at.h) } },
    vertexShader: 'uniform vec3 uAt, uCam, uWind; uniform vec2 uWH; varying vec2 v; varying vec3 vW; void main(){ v = uv; vec3 d = normalize(vec3(uAt.x - uCam.x, 0., uAt.z - uCam.z)), r = vec3(-d.z, 0., d.x); float side = r.x * .8 + .25; float t = uv.y; vec3 p = uAt + r * position.x * uWH.x * (.16 + .84 * pow(t, .8)) + vec3(0., 1., 0.) * t * uWH.y + r * uWH.x * .62 * t * t; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
    fragmentShader: `precision highp float; ${GLSL_ATMO} varying vec2 v; varying vec3 vW;
      float h1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
      float bl(vec2 p){ return 1. - (abs(vn(p) * 2. - 1.) * .52 + abs(vn(p * 2.1 + 7.) * 2. - 1.) * .29 + abs(vn(p * 4.3 + 3.) * 2. - 1.) * .19); } // rounded heads with dark creases, as in thick smoke
      void main(){ float t = v.y, x = (v.x - .5) * 2.; vec2 p = vec2(x * (.7 + 1.5 * t), pow(t, .8) * 5. - uTime * .06); p += (vec2(vn(p * .8 + 11.), vn(p * .8 + 23.)) - .5) * .9;
        float n = bl(p), n2 = bl(p + vec2(-.22, .20)), r = abs(x) + (.62 - n) * .85; float a = smoothstep(.92, .42 - .25 * t, r); a *= smoothstep(1., .35, t) * smoothstep(0., .04, t) * .92; if (a < .004) discard;
        float lit = clamp(.52 + (n - n2) * 1.5 - x * .22 + (n - .6) * .5, 0., 1.); vec3 hz = mix(uSkyHor, uSkyGlow, .5), gr = vec3(dot(hz, vec3(.33))); vec3 c = mix(gr * vec3(.44, .43, .45), mix(gr, hz, .6) * 1.02, lit); c = mix(c, vec3(1.3, .42, .12), smoothstep(.09, .0, t) * .6); c = mix(c, skyGrad(normalize(vW - uCam)), .15 + .35 * t);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 6; q.name = 'plume'; q.userData.noRefl = true; return q;
}
