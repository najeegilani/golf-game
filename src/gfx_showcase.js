// The locker and reward display. Golfers and outfits stand on the live course; clubs, balls and trails get a small
// studio in front of a soft picture of that same course.
import * as THREE from 'three';
import { U } from './materials.js';
import { clubGeometry, clubMaterial, ballMaterial, CLUBS } from './gfx_gear.js';
import { Trail, FX } from './effects.js';
import { ITEMS } from './packs/items.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), item = (id) => (id && typeof id === 'object' ? id : ITEMS.find((i) => i.id === id)), ez = (k, dt) => 1 - Math.exp(-k * dt), out = (t) => { const c = 1.6, x = Math.min(1, t) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };
const QUAD = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }';

export function createShowcase(g) { // g: { renderer, scene, camera, golfer, assets, setLook, hole(), hide() }
  const { renderer, scene, camera, golfer, assets } = g; let open = false, type = 'golfer', yaw = 0, spin = 0, idle = 9, pop = 1, burst = 0, T = 0, keep = null, dim = 0, dimT = 0, want = null, last = null, aMid = .325, aSpan = .47, toMid = .325, toSpan = .47;
  // ---- studio, made when first needed
  let S = null; const cam = new THREE.PerspectiveCamera(30, 1, .02, 60);
  function studio() {
    if (S) return S; const s = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, 3.2), rim = new THREE.DirectionalLight(0xffe2bd, 1.4), hemi = new THREE.HemisphereLight(0xdfeefa, 0x6d7350, 1.5); s.add(sun, sun.target, hemi);
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { m: { value: null }, on: { value: 0 }, d: { value: 0 }, solid: { value: new THREE.Vector4(0, 0, 0, 0) } }, vertexShader: QUAD, fragmentShader: `varying vec2 v; uniform sampler2D m; uniform float on, d; uniform vec4 solid; void main(){ if (solid.w > .5) { gl_FragColor = vec4(solid.rgb, 1.); return; } vec3 c = on > .5 ? texture2D(m, v).rgb : mix(vec3(.10,.16,.08), vec3(.55,.62,.60), smoothstep(.2, .9, v.y)); vec2 q = (v - vec2(.5, .66)) * vec2(1., 1.15); c *= mix(1.12, .55, smoothstep(.12, .85, length(q))) * (.86 - .28 * d); gl_FragColor = vec4(c, 1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); bg.frustumCulled = false; bg.renderOrder = -10; s.add(bg);
    const clubs = new THREE.Group(), mat = clubMaterial(); const put = (k, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(clubGeometry(k), mat), h = new THREE.Group(); m.position.set(0, CLUBS[k].L, 0); h.add(m); h.position.set(x, y, z); h.rotation.set(rx, ry, rz); h.userData = { y, k }; clubs.add(h); return h; };
    put('driver', -.010, -.062, .100, .10, Math.PI - .62, .12); put('iron', .128, -.010, -.01, .16, Math.PI + .30, -.10); put('putter', -.085, .050, -.10, .06, Math.PI - .42, .30); s.add(clubs);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 44), ballMaterial(.30)), tee = new THREE.Mesh(new THREE.LatheGeometry([[.0001, -3.9], [.10, -3.7], [.14, -1.9], [.17, -1.45], [.36, -1.02], [.40, -.93], [.34, -.92], [.2, -1.02], [.0001, -1.06]].map((p) => new THREE.Vector2(...p)), 28), new THREE.MeshStandardMaterial({ color: 0xf0dfbd, roughness: .55 })); s.add(ball, tee);
    const trail = new Trail(s), fx = new FX(s, null); trail.m.uniforms.wm.value = 6; S = { s, sun, rim, hemi, bg, clubs, mat, ball, tee, trail, fx, rt: null }; return S;
  }
  /** The course behind, taken once and blurred until only light and colour are left. */
  function backdrop() {
    studio(); const w = 96, h = 160, o = { type: THREE.HalfFloatType, depthBuffer: true }; S.rt ||= [new THREE.WebGLRenderTarget(w * 2, h * 2, o), new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false }), new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: false })];
    S.blur ||= new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { m: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: QUAD, fragmentShader: 'varying vec2 v; uniform sampler2D m; uniform vec2 d; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = -8; i <= 8; i++) { float k = exp(-float(i * i) / 26.); c += min(texture2D(m, v + d * float(i)).rgb, vec3(6.)) * k; w += k; } gl_FragColor = vec4(c / w, 1.); }' }));
    const vis = golfer.group.visible, back = g.hide(), old = renderer.getRenderTarget(); golfer.group.visible = false; const c = camera.clone(); c.clearViewOffset(); c.aspect = w / h; c.fov = 52; c.updateProjectionMatrix(); c.updateMatrixWorld();
    try { renderer.setRenderTarget(S.rt[0]); renderer.clear(); renderer.render(scene, c); S.blur.frustumCulled = false; const q = new THREE.Scene(); q.add(S.blur); let src = S.rt[0]; for (let i = 0; i < 4; i++) { const dst = S.rt[1 + (i & 1)], r = i < 2 ? 1.2 : 2.2; S.blur.material.uniforms.m.value = src.texture; S.blur.material.uniforms.d.value.set(i & 1 ? 0 : r / w, i & 1 ? r / h : 0); renderer.setRenderTarget(dst); renderer.render(q, c); src = dst; } S.bg.material.uniforms.m.value = src.texture; S.bg.material.uniforms.on.value = 1; } catch (e) { S.bg.material.uniforms.on.value = 0; console.warn('showcase backdrop', e); }
    renderer.setRenderTarget(old); golfer.group.visible = vis; back();
  }
  const inStudio = (t) => t === 'clubs' || t === 'ball' || t === 'trail';
  let shot = false, lastKind = null; const tp = V(0, 0, 0);
  const path = (t) => tp.set(Math.sin(t) * .92, Math.sin(t * 2 + .5) * .36 + .05, Math.cos(t) * .9 - .2);
  function resetTrail() { S.trail.clear(); S.trail.start(); S.fx.p.length = 0; S.fx.lastShed = null; T = 0; for (let i = 0; i < 190; i++) stepTrail(1 / 60); }
  function stepTrail(dt) { T += dt * 1.9; path(T); S.ball.position.copy(tp); S.trail.push(tp); if (S.trail.pts.length > 130) { S.trail.pts.splice(0, S.trail.pts.length - 130); S.trail.write(); } const u = S.trail.m.uniforms; if (!/ribbon|smoke/.test(S.trail.kind)) S.fx.shed(tp, S.trail.kind, u.c1.value, u.c2.value, .0002, 2.3); S.fx.update(dt); }
  function drawStudio(dt, w, h, still) {
    const t = type, u = S.trail.m.uniforms; S.clubs.visible = t === 'clubs'; S.tee.visible = t === 'ball'; S.ball.visible = t !== 'clubs'; S.trail.mesh.visible = S.fx.mesh.visible = t === 'trail'; const asp = w / h, a = yaw + spin, k = Math.max(.001, out(pop));
    cam.aspect = asp; cam.fov = 26; cam.position.set(0, 0, 1); cam.updateProjectionMatrix(); const half = Math.tan(13 * Math.PI / 180); let fitW = .33, fitH = .27;
    if (t === 'ball') { fitW = 3.0; fitH = 3.4; } if (t === 'trail') { fitW = still ? 2.45 : 2.9; fitH = 2.0; } if (still && t === 'clubs') fitW = fitH = .185; const vis = still ? 1 : aSpan, mid = still ? 0 : (.5 - aMid), dist = Math.max(fitW / 2 / (half * asp), fitH / 2 / (half * vis)), H = 2 * half * dist;
    const hi = t === 'clubs' ? .46 : .22; cam.position.set(0, dist * hi, dist); cam.near = dist * .1; cam.far = dist * 6; cam.lookAt(0, 0, 0); cam.setViewOffset(w, h, 0, mid * h, w, h); cam.updateMatrixWorld();
    if (t === 'clubs') { S.clubs.rotation.y = Math.sin(spin * .7) * .22 + yaw; S.clubs.scale.setScalar(k); S.clubs.position.set(still ? .038 : 0, still ? .045 : -.03, 0); S.clubs.children.forEach((c, i) => { c.visible = !still || !i; }); for (const c of S.clubs.children) c.position.y = c.userData.y + Math.sin(spin * 1.6 + c.position.x * 20) * .0025; }
    if (t === 'ball') { S.ball.scale.setScalar(k); S.ball.position.set(0, .28, 0); S.tee.position.set(0, .28, 0); S.ball.rotation.set(.18, a * .9 - .35, 0); }
    if (t === 'trail') { S.ball.scale.setScalar(.115 * k); if (!still) { stepTrail(dt); S.trail.mesh.visible = S.fx.p.length >= 0; } S.ball.rotation.set(T * 2, T, 0); S.s.rotation.y = 0; u.uPx.value = .00001; }
    const sd = U.uSunDir.value.clone(), sc = U.uSunCol.value.clone(), so = U.uStaticOn.value, bo = U.uBakeOn.value, cc = U.uCam.value.clone(); U.uSunDir.value.set(-.55, .62, .56).normalize(); U.uSunCol.value.set(1, .93, .82); U.uStaticOn.value = U.uBakeOn.value = 0; U.uCam.value.copy(cam.position); S.sun.position.copy(U.uSunDir.value).multiplyScalar(20); S.bg.material.uniforms.d.value = dim; S.sun.intensity = 3.2 * (1 - dim * .45); S.hemi.intensity = 1.5 * (1 - dim * .3); const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.render(S.s, cam); renderer.shadowMap.autoUpdate = au; U.uSunDir.value.copy(sd); U.uSunCol.value.copy(sc); U.uStaticOn.value = so; U.uBakeOn.value = bo; U.uCam.value.copy(cc);
  }
  // ---- the live course, for people
  const at = V(0, 0, 0); let face = 0, close = 0;
  function frameGolfer(dt) {
    const h = golfer.group, hs = (golfer.person?.H.joints.head[1] || 1.535) + .26, want = type === 'outfit' ? 1 : 0; close += (want - close) * ez(4, dt); const b = golfer.bodyAt ? golfer.bodyAt(at) : at.copy(h.position); const a = face + yaw + spin * .0, asp = g.size().w / g.size().h;
    const tall = THREE.MathUtils.lerp(hs * 1.13, hs * .80, close), mid = THREE.MathUtils.lerp(hs * .50, hs * .62, close), fov = 26, half = Math.tan(13 * Math.PI / 180), d = Math.max(tall / 2 / (half * aSpan), .66 / (half * asp)) * (1 + (1 - out(pop)) * .25);
    let y = b.y + mid + .16; camera.position.set(b.x + Math.sin(a) * d, y, b.z + Math.cos(a) * d); const gy = g.height(camera.position.x, camera.position.z) + .35; if (camera.position.y < gy) camera.position.y = gy; camera.fov = fov; camera.aspect = asp; camera.lookAt(b.x, b.y + mid, b.z); const { w, h: H } = g.size(); camera.setViewOffset(w, H, 0, (.5 - aMid) * H, w, H); camera.updateMatrixWorld();
  }
  function takePlace() { // somewhere to stand, and the side the light is on
    if (!golfer.state.addressed || !keep.vis || golfer.state.mode !== 'present') { const c = g.spot(); golfer.address(c, c.yaw || 0, 'driver'); } golfer.setVisible(true); golfer.present(); const s = U.uSunDir.value, f = golfer.facing ? golfer.facing() : 0, sa = Math.atan2(s.x, s.z); let d = sa - f; d = Math.atan2(Math.sin(d), Math.cos(d)); face = f + THREE.MathUtils.clamp(d, -.32, .32); }
  function portrait(it, col, w, h) { // whoever wears the look now, cut out: head and shoulders, or the clothes
    const G = golfer.group, par = G.parent, P = G.position.clone(), R = G.quaternion.clone(), vis = G.visible, gr = golfer.ground; golfer.ground = () => 0; G.visible = true; S.s.add(G); golfer.address({ x: 0, y: .0214, z: 0 }, 0, 'driver'); golfer.present(); golfer.club.visible = false; S.clubs.visible = S.ball.visible = S.tee.visible = S.trail.mesh.visible = S.fx.mesh.visible = false; S.bg.material.uniforms.solid.value.set(col, col, col, 1); G.updateMatrixWorld(true);
    const o = golfer.bodyAt(V(0, 0, 0)), f = golfer.facing() + (it.type === 'golfer' ? .42 : .30), hs = golfer.person.H.joints.head[1], hd = golfer.headAt ? golfer.headAt(V(0, 0, 0)) : o, gf = it.type === 'golfer'; const tall = gf ? .56 : hs * .92, y = gf ? hs + .045 : hs * .735, d = tall / 2 / Math.tan(9 * Math.PI / 180), cx = gf ? hd.x : o.x, cz = gf ? hd.z : o.z;
    cam.clearViewOffset(); cam.aspect = w / h; cam.fov = 18; cam.near = .2; cam.far = 30; cam.position.set(cx + Math.sin(f) * d, y + d * .05, cz + Math.cos(f) * d); cam.lookAt(cx, y, cz); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const sd = U.uSunDir.value.clone(), sc = U.uSunCol.value.clone(), cc = U.uCam.value.clone(), so = U.uStaticOn.value, bo = U.uBakeOn.value; U.uSunDir.value.set(Math.sin(f - .75), .75, Math.cos(f - .75)).normalize(); U.uSunCol.value.set(1, .94, .85); U.uStaticOn.value = U.uBakeOn.value = 0; U.uCam.value.copy(cam.position); S.sun.position.copy(U.uSunDir.value).multiplyScalar(9).add(o); S.sun.target.position.copy(o); const uf = U.uFill.value; U.uFill.value = .3;
    renderer.render(S.s, cam); U.uFill.value = uf; U.uSunDir.value.copy(sd); U.uSunCol.value.copy(sc); U.uCam.value.copy(cc); U.uStaticOn.value = so; U.uBakeOn.value = bo; S.bg.material.uniforms.solid.value.w = 0; S.sun.target.position.set(0, 0, 0); par.add(G); G.position.copy(P); G.quaternion.copy(R); G.visible = vis; golfer.club.visible = true; golfer.ground = gr; }
  const api = {
    get active() { return open; },
    open() { if (open) return; open = true; keep = { p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov, vis: golfer.group.visible, mode: golfer.state.mode, last: golfer.state.last, back: g.hide() }; T = 0; yaw = 0; spin = 0; pop = 1; close = 0; last = null; try { backdrop(); } catch (e) { console.warn('showcase', e); } takePlace(); },
    close() { if (!open) return; open = false; g.fill(-1); camera.clearViewOffset(); camera.position.copy(keep.p); camera.quaternion.copy(keep.q); camera.fov = keep.f; camera.updateProjectionMatrix(); keep.back(); golfer.setVisible(keep.vis); if (keep.last && keep.mode !== 'present') { golfer.address(...keep.last); if (keep.mode === 'idle') golfer.idle(); } keep = null; if (S) { S.trail.clear(); S.fx.p.length = 0; } },
    show(look) { studio(); const L = { ...look }; const c = item(L.clubs), b = item(L.ball), t = item(L.trail); if (c) S.mat.setSet(c); if (b) S.ball.material.setBall(b); if (t) { S.trail.style(t); if (type === 'trail' && last !== t.id) resetTrail(); last = t.id; } want = L; return g.setLook(L); },
    focus(t) { if (t === type) { pop = Math.min(pop, .55); return; } type = t; yaw = 0; spin = 0; pop = .35; if (t === 'trail') { studio(); resetTrail(); } },
    turn(r) { yaw += r; idle = 0; }, locked(b) { dimT = b ? 1 : 0; },
    reveal() { pop = 0; burst = .28; },
    /** The free part of the screen, as shares of its height: where its middle is and how tall an item may be. now = no glide. */
    area(mid, span, now) { toMid = mid; toSpan = span; if (now) { aMid = mid; aSpan = span; } }, thumb(id) { const f = `gfx/thumb/${id}.webp`; return assets?.has?.(f) ? assets.url(f) : null; },
    render(dt) { // true when it has drawn the frame itself
      idle += dt; spin += dt * (idle > 1.2 ? 1 : 0) * .55; pop = Math.min(1, pop + dt * 1.9); dim += (dimT - dim) * ez(8, dt); aMid += (toMid - aMid) * ez(7, dt); aSpan += (toSpan - aSpan) * ez(7, dt); if (burst > 0 && (burst -= dt) <= 0) { if (inStudio(type)) { if (type !== 'trail') { S.fx.p.length = 0; } } else golfer.react('birdie'); }
      if (!inStudio(type)) { frameGolfer(dt); g.fill(1 - dim * .5); return false; } const { w, h } = g.size(); drawStudio(dt, w, h, false); return true;
    },
    /** For making the small pictures: one item on a flat colour. */
    still(id, col, w, h) { studio(); const it = item(id), n = type; if (it.type === 'golfer' || it.type === 'outfit') return portrait(it, col, w, h); type = it.type; if (it.type === 'clubs') S.mat.setSet(it); if (it.type === 'ball') S.ball.material.setBall(it); if (it.type === 'trail') { S.ball.material.setBall(item('ball-white')); S.trail.style(it); if (lastKind !== id) { resetTrail(); lastKind = id; } } S.bg.material.uniforms.solid.value.set(col, col, col, 1); yaw = 0; spin = 0; pop = 1; dim = 0; drawStudio(0, w, h, true); type = n; S.bg.material.uniforms.solid.value.w = 0; }, get studio() { return studio(); },
    forget() { if (S?.rt) { S.rt.forEach((r) => r.dispose()); S.rt = null; S.bg.material.uniforms.on.value = 0; } },
  };
  return api;
}
