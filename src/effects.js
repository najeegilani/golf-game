// Ball, tracer, aim marks and short-lived effects. Everything pooled: two draws for all particles.
import * as THREE from 'three';
import { U, patch, rng, GLSL_ATMO } from './materials.js';
import { BALL_R } from './engine/constants.js';
import { ballMaterial } from './gfx_gear.js';

const V = (p) => new THREE.Vector3(p.x, p.y, p.z);
export class Ball {
  constructor(scene) {
    this.mat = ballMaterial();
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), this.mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh);
    // soft contact shade, slides along the sun when airborne
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { a: { value: .5 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float a; void main(){ float r = length(v); gl_FragColor = vec4(.02,.06,.07, a * smoothstep(1., .1, r)); }' })); this.blob.renderOrder = 6; scene.add(this.blob);
    // glint so that the ball can be found far away
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, c: { value: new THREE.Color(1, .95, .85) } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; vec4 c = modelViewMatrix * vec4(0.,0.,0.,1.); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }', fragmentShader: 'varying vec2 v; uniform float a; uniform vec3 c; void main(){ float r = length(v); gl_FragColor = vec4(c, a * pow(max(1. - r, 0.), 2.2)); }' })); this.halo.renderOrder = 9; scene.add(this.halo);
    this.tee = null; this.lift = 0; this.peg = new THREE.Mesh(new THREE.CylinderGeometry(.0125, .004, .06, 10).translate(0, -.03, 0), patch(new THREE.MeshLambertMaterial({ color: 0xf6e7c8 }), { key: 'pole' })); this.peg.visible = false; this.peg.castShadow = true; scene.add(this.peg);
    this.p = new THREE.Vector3(); this.last = new THREE.Vector3(); this.q = new THREE.Quaternion(); this._ax = new THREE.Vector3(1, 0, 0); this.trail = new Trail(scene); this.ground = null; this.vis = true;
  }
  set(p, vis = true) {
    this.vis = vis; this.mesh.visible = this.halo.visible = this.blob.visible = vis; if (!vis) return; this.last.copy(this.p); this.p.set(p.x, p.y, p.z);
    const dx = this.p.x - this.last.x, dy = this.p.y - this.last.y, dz = this.p.z - this.last.z, d = Math.hypot(dx, dz);
    if (d >= 3 || !(d > 1e-5 || Math.abs(dy) > 1e-4)) return; // teleport or still: no turn
    const gy = this.ground ? this.ground(this.p.x, this.p.z) : this.p.y - BALL_R, air = this.p.y - BALL_R - gy > .06;
    if (d > 1e-5) this._ax.set(dz / d, 0, -dx / d); // across the direction of travel: a forward roll about it, a backspin against it
    if (air) { // in flight the ball carries backspin: the top runs back toward the player, and it turns faster the faster it flies
      const a = Math.min(.85, Math.hypot(d, dy * .35) / BALL_R * .009); this.q.setFromAxisAngle(this._ax, d > 1e-5 ? -a : -Math.sign(dy) * a);
    } else this.q.setFromAxisAngle(this._ax, d / BALL_R * .5);
    this.mesh.quaternion.premultiply(this.q);
  }
  update(cam, hPx, inCup) {
    if (!this.vis) return; const d = cam.position.distanceTo(this.p), wpp = 2 * Math.tan(cam.fov * Math.PI / 360) * d / hPx; // metres per css pixel
    const gy = this.ground ? this.ground(this.p.x, this.p.z) : this.p.y - BALL_R; const air = this.p.y - BALL_R - gy;
    const s = Math.max(BALL_R, wpp * (air > .3 ? 2.4 : 2.7)); this.mesh.scale.setScalar(s); this.mesh.position.copy(this.p); if (air > -.03) this.mesh.position.y += s - BALL_R; const T = this.tee, on = T && Math.hypot(T.x - this.p.x, T.z - this.p.z) < .02; this.lift += ((on ? T.h : 0) - this.lift) * (on ? 1 : .12); this.mesh.position.y += this.lift;
    this.peg.visible = !!T && d < 25; if (T) { this.peg.position.set(T.x, T.y + T.h, T.z); this.peg.rotation.z = on ? 0 : 1.2; if (!on) this.peg.position.y = T.y + .01; }
    const far = THREE.MathUtils.smoothstep(d, 14, 60); this.halo.position.copy(this.mesh.position); this.halo.scale.setScalar(s * 5); this.halo.material.uniforms.a.value = far * .5;
    const sh = U.uSunDir.value, k = Math.min(air / Math.max(.15, sh.y), 60); const bx = air < .02 ? this.p.x : this.p.x - sh.x * k, bz = air < .02 ? this.p.z : this.p.z - sh.z * k; const by = this.ground ? this.ground(bx, bz) : gy;
    this.blob.visible = air > -.02 && !inCup; this.blob.position.set(bx, by + .012 + d * .0004, bz); const bs = s * (air < .02 ? 1.9 : 1.5 + air * .03); this.blob.scale.set(bs, 1, bs); this.blob.material.uniforms.a.value = air < .02 ? .55 : .42 / (1 + air * .03);
  }
}

export const KIND = ['ribbon', 'spray', 'ember', 'leaves', 'petals', 'smoke', 'snow', 'bolt', 'stars'];
export class Trail { // camera-facing tapered ribbon, with its own weave for every kind of trail
  constructor(scene) {
    const N = this.N = 360; this.pts = []; const g = this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 6); this.dir = new Float32Array(N * 6); this.t = new Float32Array(N * 4); const I = [];
    for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); const D = THREE.DynamicDrawUsage;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(D)); g.setAttribute('dir', new THREE.BufferAttribute(this.dir, 3).setUsage(D)); g.setAttribute('t', new THREE.BufferAttribute(this.t, 2).setUsage(D));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c1: { value: new THREE.Color('#ffd9a0') }, c2: { value: new THREE.Color('#ff9d5c') }, uPx: { value: .001 }, a: { value: 1 }, n: { value: 1 }, k: { value: 0 }, uTime: U.uTime, wm: { value: 1 } },
      vertexShader: `attribute vec3 dir; attribute vec2 t; uniform float uPx, n, k, uTime, wm; varying vec2 v; varying float s; void main(){ s = t.x; v = vec2(t.x / max(n, 1.), t.y); vec4 p = modelViewMatrix * vec4(position,1.); vec3 d = (viewMatrix * vec4(dir,0.)).xyz; vec2 sd = d.xy * -p.z + p.xy * d.z; vec2 q = normalize(vec2(-sd.y, sd.x) + 1e-6); float m = max(.028 * wm, -p.z * uPx * 1.9); float w = m * (.25 + .75 * v.x);
        if (k == 5.) { w = m * (4.2 - 3.4 * v.x); p.xy += q * m * 1.5 * (1. - v.x) * sin(s * .22 + uTime * 1.3); } // smoke spreads as it ages
        else if (k == 1.) w = m * (.5 + 1.6 * sin(v.x * 3.1416) * (1. - v.x) + .6 * v.x); else if (k == 2.) w *= 1.4 + .16 * sin(s * .45 - uTime * 9.) * v.x; else if (k == 7.) { float f = floor(uTime * 14.); float j = fract(sin(floor(s * .5) * 12.9898 + f * 78.233) * 43758.5453) - .5; p.xy += q * j * m * 2.6 * (1. - v.x * v.x) * step(.5, s); w *= 1.25; } else if (k == 3. || k == 4. || k == 6.) w *= .8;
        p.xy += q * t.y * w; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 v; varying float s; uniform vec3 c1, c2; uniform float a, k, uTime; void main(){ float e = 1. - abs(v.y), core = smoothstep(.35, .8, e); vec3 c = mix(c2, c1, core); float o = smoothstep(0., .5, e) * (.30 + .70 * v.x);
        if (k == 0.) c = mix(c, mix(c2, c1, v.x), .55); // colour runs from the tail to the ball
        else if (k == 1.) { float b = sin(s * .9 + v.y * 5. - uTime * 3.) * sin(s * .37 + 2.); c = mix(c, vec3(1.), smoothstep(.5, .95, b) * .6); o *= .45 + .45 * v.x; }
        else if (k == 2.) { c = mix(c2, c1, smoothstep(.2, .7, e * (.4 + .8 * v.x))); c = mix(c, vec3(1., .96, .8), smoothstep(.75, 1., e) * v.x); o *= .75 + .25 * sin(s * .4 - uTime * 14.); }
        else if (k == 3. || k == 4. || k == 6.) o *= .55; else if (k == 5.) { c = mix(c2, c1, v.x); o = pow(max(e, 0.), 1.3) * (.14 + .66 * v.x * v.x); }
        else if (k == 7.) { c = mix(c2, c1, smoothstep(.3, .6, e)); c = mix(c, vec3(1.), smoothstep(.7, .95, e)); o = smoothstep(0., .45, e) * (.35 + .65 * v.x) * (.75 + .25 * step(.3, fract(uTime * 9.))); }
        else if (k == 8.) { float t = sin(s * .55 + uTime * 5.) * sin(s * .23 - uTime * 3.); c = mix(c, vec3(1.), smoothstep(.45, .9, t)); o *= .55 + .45 * t; }
        gl_FragColor = vec4(c, a * o * smoothstep(0., .14, v.x)); \n#include <colorspace_fragment>\n }` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; scene.add(this.mesh); this.fade = 0; this.live = false;
  }
  style(it) { const u = this.m.uniforms; this.kind = it.kind || 'ribbon'; u.c1.value.set(it.color); u.c2.value.set(it.color2 || it.color); u.k.value = Math.max(0, KIND.indexOf(this.kind)); }
  start() { this.pts.length = 0; this.live = true; this.m.uniforms.a.value = 1; this.mesh.visible = false; }
  push(p) { const l = this.pts[this.pts.length - 1]; if (l && Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z) < .06) return; if (this.pts.length >= this.N) { // thin out the oldest part
      this.pts = this.pts.filter((_, i) => i > this.N / 2 || i % 2 === 0); } this.pts.push({ x: p.x, y: p.y, z: p.z }); this.write(); }
  write() { const n = this.pts.length; if (n < 2) return; for (let i = 0; i < n; i++) { const p = this.pts[i], a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; for (const k of [0, 3]) { const o = i * 6 + k; this.pos[o] = p.x; this.pos[o + 1] = p.y; this.pos[o + 2] = p.z; this.dir[o] = dx; this.dir[o + 1] = dy; this.dir[o + 2] = dz; } this.t.set([i, -1, i, 1], i * 4); }
    this.m.uniforms.n.value = n - 1; this.g.setDrawRange(0, (n - 1) * 6); for (const k of ['position', 'dir', 't']) this.g.attributes[k].needsUpdate = true; this.mesh.visible = true; }
  end() { this.live = false; } clear() { this.pts.length = 0; this.mesh.visible = false; }
  update(dt) { if (!this.live && this.mesh.visible) { const u = this.m.uniforms.a; u.value = Math.max(0, u.value - dt * .45); if (u.value <= 0) this.mesh.visible = false; } }
}

/** Aim arc and landing mark. */
export class Aim {
  constructor(scene) {
    const N = 200; this.N = N; const g = this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(N * 6); this.dir = new Float32Array(N * 6); this.t = new Float32Array(N * 4); const I = []; for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('dir', new THREE.BufferAttribute(this.dir, 3)); g.setAttribute('t', new THREE.BufferAttribute(this.t, 2));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uPx: { value: .001 }, uTime: U.uTime, L: { value: 1 } },
      vertexShader: `attribute vec3 dir; attribute vec2 t; uniform float uPx; varying vec2 v; varying float vz; varying float vy; void main(){ v = t; vec4 p = modelViewMatrix * vec4(position,1.); vec3 d = (viewMatrix * vec4(dir,0.)).xyz; vec2 s = normalize(vec2(-d.y, d.x) + 1e-5); vz = -p.z * uPx; p.xy += s * t.y * max(.012, vz * 1.7); gl_Position = projectionMatrix * p; vy = gl_Position.y / gl_Position.w; }`,
      fragmentShader: `varying vec2 v; varying float vz; varying float vy; uniform float uTime, L; void main(){ float e = 1. - abs(v.y); float per = L > 40. ? 6. : L > 12. ? 2. : .5; float dash = abs(fract((v.x - uTime * per * .55) / per) - .5) * 2.; float da = smoothstep(.40, .48, dash); float a = smoothstep(0., .55, e) * mix(.30, .95, da) * smoothstep(0., .04, v.x / L) * smoothstep(.66, .42, vy); gl_FragColor = vec4(1., .985, .94, a); \n#include <colorspace_fragment>\n}` });
    this.line = new THREE.Mesh(g, this.m); this.line.frustumCulled = false; this.line.renderOrder = 7; this.line.visible = false; scene.add(this.line);
    const M = 72, rp = [], ri = []; for (let i = 0; i <= M; i++) rp.push(i / M, 0, 0, i / M, 1, 0); for (let i = 0; i < M; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.rg = new THREE.BufferGeometry(); this.rpos = new Float32Array((M + 1) * 2 * 3); this.rg.setAttribute('position', new THREE.BufferAttribute(this.rpos, 3)); this.rg.setAttribute('k', new THREE.Float32BufferAttribute(rp.filter((_, i) => i % 3 !== 2), 2)); this.rg.setIndex(ri); this.M = M;
    this.ring = new THREE.Mesh(this.rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { uTime: U.uTime }, vertexShader: 'attribute vec2 k; varying vec2 v; void main(){ v = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uTime; void main(){ float e = smoothstep(0.,.25,v.y) * smoothstep(1.,.75,v.y); gl_FragColor = vec4(1.,.985,.94, e * (.55 + .4 * smoothstep(.2,.6, sin(v.x * 6.283 * 4. + uTime * 2.)))); \n#include <colorspace_fragment>\n}' }));
    this.ring.frustumCulled = false; this.ring.renderOrder = 7; this.ring.visible = false; scene.add(this.ring);
    this.dot = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 v; void main(){ v = position.xy; vec4 c = modelViewMatrix * vec4(0.,0.,0.,1.); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }', fragmentShader: 'varying vec2 v; void main(){ float r = length(v); gl_FragColor = vec4(1.,.985,.94, smoothstep(1.,.8,r)); }' })); this.dot.renderOrder = 7; this.dot.visible = false; scene.add(this.dot);
    this.h = null; this.land = null;
  }
  setLine(p) { const vis = this.line.visible = !!(p && p.length > 1); if (!vis) return; const st = Math.max(1, Math.ceil(p.length / this.N)), q = p.filter((_, i) => i % st === 0 || i === p.length - 1).slice(0, this.N); let L = 0; const n = q.length;
    for (let i = 0; i < n; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], c = q[i]; if (i) L += Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z); for (const k of [0, 3]) { const o = i * 6 + k; this.pos[o] = c.x; this.pos[o + 1] = c.y + .03; this.pos[o + 2] = c.z; this.dir[o] = b.x - a.x; this.dir[o + 1] = b.y - a.y; this.dir[o + 2] = b.z - a.z; } this.t.set([L, -1, L, 1], i * 4); }
    this.m.uniforms.L.value = L; this.g.setDrawRange(0, (n - 1) * 6); for (const k of ['position', 'dir', 't']) this.g.attributes[k].needsUpdate = true; }
  setLanding(p, r) { this.land = p ? { x: p.x, y: p.y, z: p.z, r: r || 3 } : null; this.ring.visible = this.dot.visible = !!p; }
  update(cam, hPx) { const k = 2 * Math.tan(cam.fov * Math.PI / 360) / hPx; this.m.uniforms.uPx.value = k; const l = this.land; if (!l) return; const d = cam.position.distanceTo(l), px = d * k; const flat = Math.max(.12, Math.abs(cam.position.y - l.y) / d); const R = Math.max(l.r, px * 13), w = Math.max(R * .05, px * 2.4 / Math.sqrt(flat));
    for (let i = 0; i <= this.M; i++) { const a = i / this.M * 6.28318, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j < 2; j++) { const q = R + (j ? w : 0), x = l.x + c * q, z = l.z + s * q; this.rpos.set([x, (this.h ? this.h(x, z) : l.y) + .06, z], (i * 2 + j) * 3); } } this.rg.attributes.position.needsUpdate = true; this.dot.position.set(l.x, l.y + .05, l.z); this.dot.scale.setScalar(px * 2.6); }
}

/** Particles. Solid bits are lit chips; soft bits are round puffs. */
export class FX {
  constructor(scene, heightAt) {
    const N = this.N = 420; this.scene = scene; this.heightAt = heightAt; this.p = []; this.r = Math.random;
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); this.c = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.a); g.setAttribute('aC', this.b); g.setAttribute('aR', this.c); g.instanceCount = 0; this.g = g;
    // aP xyz size, aC rgba, aR: spin angles x,y, shape (0 puff,1 chip,2 drop,3 paper,4 leaf), stretch
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uSunCol: U.uSunCol, uSkyTop: U.uSkyTop },
      vertexShader: /* glsl */`attribute vec4 aP, aC, aR; varying vec4 vC; varying vec2 vU; varying float vS, vL; void main(){ vC = aC; vU = uv * 2. - 1.; vS = aR.z; vec3 l = vec3(position.xy * aP.w, 0.); l.y *= aR.w; vL = 1.;
        vec4 p = viewMatrix * vec4(aP.xyz, 1.);
        if (aR.z > .5 && aR.z < 1.5 || aR.z > 2.5 && aR.z < 4.5) { float cx = cos(aR.x), sx = sin(aR.x), cy = cos(aR.y), sy = sin(aR.y); vec3 w = vec3(l.x * cy, l.y * cx + l.x * sy * sx, l.y * sx - l.x * sy * cx); vec3 n = normalize(vec3(sy, -sx * cy, cx * cy)); vL = .55 + .6 * abs(n.x * .6 + n.y * .6); p = viewMatrix * vec4(aP.xyz + w, 1.); }
        else if (aR.z > 1.5 && aR.z < 2.5) { vec2 v = (viewMatrix * vec4(aR.xyw, 0.)).xy; float L = length(v); vec2 d = L > .01 ? v / L : vec2(0., 1.); vec2 q = position.xy * aP.w; q.y *= 1. + L * .55; p.xy += d * q.y + vec2(d.y, -d.x) * q.x; }
        else { float a = aR.x; p.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * l.xy; }
        gl_Position = projectionMatrix * p; }`,
      fragmentShader: /* glsl */`varying vec4 vC; varying vec2 vU; varying float vS, vL; void main(){ float r = length(vU); float a; vec3 c = vC.rgb * vL;
        if (vS < .5) a = pow(max(1. - r, 0.), 1.4); else if (vS < 1.5) { a = step(max(abs(vU.x), abs(vU.y)) + abs(vU.x * vU.y) * .5, .95); } else if (vS < 2.5) { a = smoothstep(1., .7, r); c += smoothstep(.5, .1, length(vU - vec2(-.3, .35))) * .5; } else if (vS < 3.5) a = 1.; else if (vS > 4.5) { vec2 q = abs(vU); a = smoothstep(.0, .5, max(0., 1. - r) * .30 / (q.x * q.y * 14. + .10) - .12); c = mix(c, vec3(1.), smoothstep(.35, 0., r) * .8); } else { float y = vU.y, w = (1. - y * y) * (.60 - .22 * y); a = step(abs(vU.x), w); c *= 1. - .28 * (1. - smoothstep(.0, .10, abs(vU.x))) ; c *= .88 + .24 * step(0., vU.x); }
        a *= vC.a; if (a < .01) discard; gl_FragColor = vec4(c, a); \n#include <colorspace_fragment>\n}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; scene.add(this.mesh);
    this.rings = []; for (let i = 0; i < 5; i++) { const rm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) } }, vertexShader: 'varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float t; uniform vec3 c; void main(){ float r = length(v); float a = 0.; for (int i = 0; i < 3; i++) { float q = t * (1. - float(i) * .24); a += smoothstep(.012 + .035 * t, 0., abs(r - q)) * step(.02, q) * (1. - float(i) * .3); } gl_FragColor = vec4(c, a * (1. - t) * .7); \n#include <colorspace_fragment>\n}' })); rm.visible = false; rm.renderOrder = 7; scene.add(rm); this.rings.push({ m: rm, t: 1, d: 1 }); }
    this.pal = { turf: [0x5f9a3c, 0x47752c, 0x7a5a36], sand: [0xf0e4c8, 0xdcc79e], leaf: [0x4e7a34, 0x7d9a3e] };
  }
  add(o) { if (this.p.length >= this.N) this.p.shift(); const c = new THREE.Color(o.c); this.p.push({ x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, s: o.s, gr: o.gr || 0, a: o.a ?? 1, r: c.r, g: c.g, b: c.b, sh: o.sh || 0, st: o.st || 1, rx: this.r() * 6, ry: this.r() * 6, wx: (this.r() - .5) * (o.w ?? 14), wy: (this.r() - .5) * (o.w ?? 14), t: 0, L: o.L, G: o.G ?? 9.8, dr: o.dr || 0, fl: o.fl || 0, rest: o.rest || 0, fi: o.fi ?? .3, delay: o.delay || 0 }); }
  ring(pos, r, d, col = 0xffffff) { const k = this.rings.find((q) => q.t >= 1) || this.rings[0]; k.t = 0; k.d = d; k.m.visible = true; k.m.position.set(pos.x, pos.y + .03, pos.z); k.m.scale.set(r, 1, r); k.m.material.uniforms.c.value.set(col); }
  pick(a) { return a[(this.r() * a.length) | 0]; }
  divot(p, yaw, pw = 1) { const R = this.r, fx = Math.sin(yaw), fz = -Math.cos(yaw); for (let i = 0; i < 26 * pw + 6; i++) { const s = 1.5 + R() * 4.5 * pw, sp = (R() - .5) * 1.7; this.add({ x: p.x + fx * .06, y: p.y + .01, z: p.z + fz * .06, vx: fx * s + fz * sp, vz: fz * s - fx * sp, vy: 1.2 + R() * 3.2 * pw, s: .012 + R() * .035, c: this.pick(this.pal.turf), sh: 1, st: .5 + R(), L: 1 + R() * .5, rest: 1 }); } for (let i = 0; i < 14; i++) this.add({ x: p.x, y: p.y + .03, z: p.z, vx: fx * R() * 2 + (R() - .5), vz: fz * R() * 2 + (R() - .5), vy: .5 + R() * 1.6, s: .008, st: 5, c: this.pal.turf[0], sh: 1, L: .9, dr: 2 }); }
  sand(p, yaw, pw = 1) { const R = this.r, fx = Math.sin(yaw), fz = -Math.cos(yaw); for (let i = 0; i < 90 * pw + 20; i++) { const s = .6 + R() * 4 * pw, sp = (R() - .5) * 2.4; this.add({ x: p.x + (R() - .5) * .1, y: p.y + .02, z: p.z + (R() - .5) * .1, vx: fx * s + fz * sp, vz: fz * s - fx * sp, vy: 1 + R() * 4.6 * pw, s: .008 + R() * .02, c: this.pick(this.pal.sand), sh: 1, L: .8 + R() * .5, rest: 1, dr: .5 }); } for (let i = 0; i < 12; i++) this.add({ x: p.x + (R() - .5) * .3, y: p.y + .12 + R() * .1, z: p.z, vx: fx * (1 + R() * 2) + (R() - .5), vz: fz * (1 + R() * 2) + (R() - .5), vy: .6 + R() * 1.2, s: .16 + R() * .22, gr: 1.0, c: this.dust || this.pal.sand[1], a: .13, sh: 0, L: .6 + R() * .3, G: 1, dr: 2, w: 1, fi: 1 }); }
  splash(p, sp = 15) { const R = this.r, k = Math.min(1.35, .5 + sp / 25), cols = [0xffffff, 0xdcecef, 0xbcd7de];
    for (let i = 0; i < 95; i++) { const a = R() * 6.283, s = (.5 + R() * R() * 1.7) * k; this.add({ x: p.x + Math.cos(a) * .10, y: p.y + .02, z: p.z + Math.sin(a) * .10, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: (1.4 + R() * 3.0) * k, s: .012 + R() * R() * .034, c: this.pick(cols), a: .85, sh: 2, L: .5 + R() * .5, fi: .25 }); } // crown
    for (let i = 0; i < 45; i++) this.add({ x: p.x + (R() - .5) * .07, y: p.y, z: p.z + (R() - .5) * .07, vx: (R() - .5) * .55, vz: (R() - .5) * .55, vy: (2.2 + R() * 4.2) * k, s: .014 + R() * .036, c: this.pick(cols), a: .9, sh: 2, L: .7 + R() * .5, delay: .06 + R() * .05, fi: .25 }); // jet
    for (let i = 0; i < 12; i++) this.add({ x: p.x + (R() - .5) * .3, y: p.y + .1, z: p.z + (R() - .5) * .3, vx: (R() - .5) * .8, vz: (R() - .5) * .8, vy: (.8 + R() * 1.8) * k, s: .22 + R() * .2, gr: .9, c: 0xf2f8f8, a: .16, sh: 0, L: .5 + R() * .4, G: 3, dr: 1.5, w: 1, fi: 1 }); // spray
    this.ring(p, 2.6 * k, 2.6); }
  bounce(p, sp = 5, surf = 'fairway') { const R = this.r, k = Math.min(1, sp / 16); if (surf === 'bunker' || surf === 'waste') { for (let i = 0; i < 12 + 24 * k; i++) this.add({ x: p.x, y: p.y, z: p.z, vx: (R() - .5) * 2, vz: (R() - .5) * 2, vy: R() * 2.6 * (k + .3), s: .012 + R() * .02, c: this.pick(this.pal.sand), sh: 1, L: .7, rest: 1 }); return; } if (surf === 'water') return this.splash(p, sp); if (k < .12) return; for (let i = 0; i < 5 + 12 * k; i++) this.add({ x: p.x, y: p.y, z: p.z, vx: (R() - .5) * 1.7, vz: (R() - .5) * 1.7, vy: .6 + R() * 1.8 * k, s: .012 + R() * .014, st: 2, c: this.pal.turf[(R() * 2) | 0], sh: 1, L: .7, rest: 1 }); }
  leafHit(p, kind) { const R = this.r, c = this.leafCols?.[kind] || this.pal.leaf; for (let i = 0; i < 26; i++) this.add({ x: p.x + (R() - .5) * .8, y: p.y + (R() - .5) * .8, z: p.z + (R() - .5) * .8, vx: (R() - .5) * 3, vz: (R() - .5) * 3, vy: R() * 1.5, s: .07 + R() * .08, st: 1.5, c: this.pick(c), sh: 4, L: 2.4 + R(), G: 2.2, dr: 1.8, fl: 1, w: 9 }); }
  cupDrop(p) { this.ring(p, .5, .7, 0xfff2d6); const R = this.r; for (let i = 0; i < 12; i++) { const a = R() * 6.283; this.add({ x: p.x + Math.cos(a) * .09, y: p.y + .02, z: p.z + Math.sin(a) * .09, vx: Math.cos(a) * .35, vz: Math.sin(a) * .35, vy: .7 + R() * .7, s: .03, c: 0xffe9bd, a: .8, sh: 0, L: .7, G: 1.5, w: 0 }); } }
  confetti(p, kind) { const R = this.r, cols = { ace: [0xffc44d, 0xfff3d6, 0xff7a3d, 0x2f8f86], eagle: [0xffc44d, 0xfff3d6, 0xff7a3d], birdie: [0xff7a3d, 0xfff3d6, 0x2f8f86] }[kind] || [0xff7a3d, 0xfff3d6, 0x2f8f86]; const n = kind === 'ace' ? 190 : kind === 'eagle' ? 130 : 80; for (let i = 0; i < n; i++) { const a = R() * 6.283, s = .4 + R() * 2.2; this.add({ x: p.x + Math.cos(a) * .15, y: p.y + .1, z: p.z + Math.sin(a) * .15, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 3.5 + R() * 4.2, s: .035 + R() * .035, st: 1.6, c: this.pick(cols), sh: 3, L: 3 + R() * 1.6, G: 3.4, dr: 1.3, fl: 1, w: 16, delay: kind === 'ace' ? R() * .7 : R() * .08 }); } }
  /** Bits shed by the ball in flight. px: metres per pixel at the ball, so that they stay readable from the tee. */
  shed(p, kind, c1, c2, px = .001, m = 1) { const R = this.r, j = (k) => (R() - .5) * k, l = this.lastShed; const d = l ? Math.hypot(p.x - l.x, p.y - l.y, p.z - l.z) : 9; const far = Math.max(1, px * 5 / .05), gap = .8 / Math.max(1, m * m) * { spray: .5, ember: .55, leaves: 1.3, petals: 1.0, smoke: 1e9, snow: .7, bolt: 1.4, stars: .9 }[kind] * far; if (!(d > gap)) return; this.lastShed = { x: p.x, y: p.y, z: p.z }; const f = (s) => Math.max(s * m, px * 100 * s), col = R() < .5 ? c1 : c2; const w = .12 * far * m, at = { x: p.x + j(w), y: p.y + j(w), z: p.z + j(w) }; const g = far * m;
    if (kind === 'spray') for (let i = 0; i < 2; i++) this.add({ ...at, x: at.x + j(w), vx: j(.8 * g), vz: j(.8 * g), vy: j(.6 * g), s: f(.022 + R() * .03), c: R() < .4 ? 0xffffff : col, a: .85, sh: 0, L: .55 + R() * .4, G: 1.6 * g, dr: 1, w: 0, fi: .8 });
    else if (kind === 'ember') this.add({ ...at, vx: j(.5 * g), vz: j(.5 * g), vy: (.2 + R() * .7) * g, s: f(.03 + R() * .03), gr: -.015 * g, c: R() < .3 ? 0xfff0c0 : col, a: 1, sh: 0, L: .7 + R() * .7, G: -.3 * g, dr: 1.2, fl: g < 2 ? 1 : 0, w: 0, fi: .7 });
    else if (kind === 'leaves') this.add({ ...at, vx: j(.7 * g), vz: j(.7 * g), vy: j(.4 * g), s: f(.075 + R() * .04), st: 1.7, c: col, sh: 4, L: 1.3 + R() * .8, G: 1.3 * g, dr: 1.6, w: 8, fi: .35 });
    else if (kind === 'petals') this.add({ ...at, vx: j(.6 * g), vz: j(.6 * g), vy: j(.4 * g), s: f(.055 + R() * .03), st: 1.15, c: col, sh: 4, L: 1.5 + R() * .9, G: .8 * g, dr: 1.8, w: 7, fi: .35 });
    else if (kind === 'snow') this.add({ ...at, vx: j(.4 * g), vz: j(.4 * g), vy: j(.3 * g), s: f(.03 + R() * .025), c: R() < .6 ? 0xffffff : col, a: .95, sh: 0, L: 1.2 + R() * .8, G: .5 * g, dr: 1.5, w: 0, fi: .5 });
    else if (kind === 'bolt') { const a = R() * 6.28; this.add({ ...at, vx: Math.cos(a) * 3 * g, vz: Math.sin(a) * 3 * g, vy: j(5 * g), s: f(.014), c: R() < .5 ? 0xffffff : c2, sh: 2, L: .16 + R() * .12, G: 0, fi: .6 }); }
    else if (kind === 'stars') this.add({ ...at, vx: j(.3 * g), vz: j(.3 * g), vy: j(.3 * g), s: f(.07 + R() * .09), c: col, a: 1, sh: 5, L: .7 + R() * .9, G: .25 * g, dr: 1.5, w: 1.4, fi: .8 }); }
  /** What a club set does at contact, on top of turf and sand. Over in well under a second. */
  strike(p, yaw, pw = 1, q = 1, kind = 'none') { const R = this.r, j = (k) => (R() - .5) * k, fx = Math.sin(yaw), fz = -Math.cos(yaw), k = (.45 + .55 * pw) * (.6 + .4 * q), o = { x: p.x, y: p.y + .03, z: p.z }; const fan = (n, sp, side, up, f) => { for (let i = 0; i < n * k; i++) { const s = (.3 + R() * .7) * sp * k, t = j(side); this.add({ ...o, vx: fx * s + fz * t, vz: fz * s - fx * t, vy: R() * up * k, ...f(i) }); } }; const flash = (c, s, a = .8, L = .13) => this.add({ ...o, s, c, a, sh: 0, L, G: 0, w: 0, fi: 1 }), pk = (a) => a[(R() * a.length) | 0];
    if (kind === 'spark') { flash(0xffd9a0, .34); fan(34, 7, 4, 3.4, () => ({ s: .010 + R() * .008, c: pk([0xfff3c4, 0xffb648, 0xff7a2a]), sh: 2, L: .22 + R() * .35, G: 7, fi: .6 })); }
    else if (kind === 'bolt') { flash(0xffffff, .5, .9, .09); flash(0xbfd0ff, .9, .35, .2); this.ring(p, .9 * k, .32, 0xfff3a0); fan(26, 9, 12, 5, () => ({ s: .009 + R() * .006, c: pk([0xffffff, 0xeaff4d, 0x9fb4ff]), sh: 2, L: .10 + R() * .16, G: 0, dr: 3, fi: .5 })); }
    else if (kind === 'ember') { flash(0xffa050, .4, .6, .2); fan(30, 2.6, 1.8, 2.2, () => ({ s: .022 + R() * .022, gr: -.02, c: pk([0xffd9a0, 0xff8a3a, 0xe0412f]), sh: 0, L: .45 + R() * .5, G: -.8, dr: 1.8, fl: 1, w: 0, fi: .7 })); }
    else if (kind === 'petal') { fan(26, 3.0, 2.4, 2.6, () => ({ s: .032 + R() * .022, st: 1.15, c: pk([0xffffff, 0xffd1df, 0xf79ab8, 0xbcd0f4]), sh: 4, L: .8 + R() * .7, G: 1.6, dr: 2.2, fl: 1, w: 9 })); }
    else if (kind === 'frost') { flash(0xdff6ff, .5, .55, .22); this.ring(p, .7 * k, .4, 0xdff6ff); fan(30, 4.5, 3, 3, () => ({ s: .016 + R() * .022, st: 1.8, c: pk([0xffffff, 0xbfe6f5, 0x7fd1ee]), sh: 1, L: .35 + R() * .4, G: 5, w: 18, fi: .5 })); fan(8, 1.5, 1.4, .8, () => ({ s: .14 + R() * .12, gr: .7, c: 0xeefaff, a: .22, sh: 0, L: .5 + R() * .3, G: 0, dr: 2, w: 1, fi: 1 })); }
    else if (kind === 'gold') { flash(0xffe9b0, .55, .7, .18); this.ring(p, .8 * k, .45, 0xffd86b); fan(30, 4, 2.6, 3.2, () => ({ s: .05 + R() * .06, c: pk([0xffd86b, 0xfff3c4, 0xe3a51c]), sh: 5, L: .4 + R() * .55, G: 3, dr: 1, w: 2, fi: .7 })); } }
  update(dt) {
    dt = Math.min(dt, .05); let n = 0; const A = this.a.array, B = this.b.array, C = this.c.array, W = U.uWind.value; const keep = [];
    for (const q of this.p) { if (q.delay > 0) { q.delay -= dt; keep.push(q); continue; } q.t += dt; if (q.t > q.L) continue; keep.push(q); if (!q.still) { q.vy -= q.G * dt; const k = Math.exp(-q.dr * dt); q.vx *= k; q.vz *= k; if (q.dr) q.vy *= Math.exp(-q.dr * .6 * dt); if (q.fl) { q.vx += (Math.sin(q.t * 5 + q.rx) * 1.6 + W.x * W.z) * dt; q.vz += (Math.cos(q.t * 4 + q.ry) * 1.6 + W.y * W.z) * dt; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.wx * dt; q.ry += q.wy * dt; q.s += q.gr * dt; if (q.rest || q.fl) { const gy = this.heightAt ? this.heightAt(q.x, q.z) + q.s * .3 : -1e9; if (q.y < gy && q.vy < 0) { q.y = gy; q.still = 1; q.rx = 1.45; q.ry = 0; } } }
      const f = Math.min(1, (q.L - q.t) / (q.L * q.fi)); A.set([q.x, q.y, q.z, q.s], n * 4); B.set([q.r, q.g, q.b, q.a * f], n * 4); C.set(q.sh === 2 ? [q.vx, q.vy, 2, q.vz] : [q.rx, q.ry, q.sh, q.st], n * 4); n++; }
    this.p = keep; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of [this.a, this.b, this.c]) a.needsUpdate = true;
    for (const k of this.rings) if (k.t < 1) { k.t += dt / k.d; k.m.material.uniforms.t.value = Math.min(1, 1 - Math.pow(1 - Math.min(1, k.t), 2)); if (k.t >= 1) k.m.visible = false; }
  }
}
