// Renderer, light, quality tiers and the public drawing API (see CONTRACT.md).
import * as THREE from 'three';
import { U, patch, makeNoise, GLSL_HEIGHT, rng } from './materials.js';
import { THEMES } from './gfx_themes.js';
import { makeSky, applyTheme, loadSky, setSky, forgetSky } from './gfx_sky.js';
import { SurfaceMaps, buildTerrain, loadGround, dropGround, forgetGround, buildFar, farHeightAt, makeWaterMaterial, waterU } from './gfx_terrain.js';
import { Forest } from './gfx_trees.js';
import { RealForest, loadTrees, dropTrees, forgetTrees, farTrees, isTree } from './gfx_forest.js';
import { makeGrass } from './gfx_grass.js';
import { Pin, teeMarkers } from './gfx_pin.js';
import { buildProps, prepareProps } from './gfx_props.js';
import { Ball, Aim, FX } from './effects.js';
import { createGolfer } from './golfer.js';
import { CUP_R, BALL_R } from './engine/constants.js';
import * as Prog from './engine/progress.js';
import { ITEMS } from './packs/items.js';
import { makePlume } from './gfx_plume.js';
import { createShowcase } from './gfx_showcase.js';
import { plainAssets } from './gfx_people.js';
import { loadFlora, hasFlora, buildFlora, fillRough, makeTurf, makeMown } from './gfx_flora.js';
import { createObjects } from './gfx_models.js';
import { buildLogo } from './ui_logo.js';
import { createPost } from './post.js';
import { makeAir } from './gfx_air.js';

const TIERS = {
  low: { dpr: 1.25, step: 1.0, shadow: 1024, bake: 768, dyn: 512, refl: 0, taps: 10 },
  medium: { dpr: 1.75, step: .7, shadow: 2048, bake: 1400, dyn: 1024, refl: 384, taps: 18 },
  high: { dpr: 2.25, step: .55, shadow: 4096, bake: 2048, dyn: 2048, refl: 640, taps: 26 },
};

/** Some Android drivers and emulators return black with multisampling. Try it on a spare canvas first. */
function msaaWorks() {
  try { const c = document.createElement('canvas'); c.width = c.height = 16; const gl = c.getContext('webgl2', { antialias: true }); if (!gl) return false;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(4, 4, 8, 8); gl.clearColor(1, .5, .25, 1); gl.clear(gl.COLOR_BUFFER_BIT); const p = new Uint8Array(4); gl.readPixels(8, 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); const ok = p[0] > 200 && p[1] > 90 && gl.getError() === 0; gl.getExtension('WEBGL_lose_context')?.loseContext(); return ok; } catch { return false; }
}

export function createGraphics(canvas, { tier = 'medium', auto = true, assets = plainAssets() } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: msaaWorks(), powerPreference: 'high-performance', stencil: false });
  U.uMs.value = renderer.getContext().getContextAttributes()?.antialias ? 1 : 0; renderer.toneMapping = THREE.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false; renderer.setClearColor(0x9fc4dc, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .12, 4200);
  U.uNoise.value = makeNoise();
  const sky = makeSky(), sun = new THREE.DirectionalLight(0xffffff, 4), hemi = new THREE.HemisphereLight(0xffffff, 0x666666, 2);
  sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; sun.shadow.radius = 2; scene.add(sky, sun, sun.target, hemi);
  const objects = createObjects({ assets }); let T = TIERS[tier], cssW = 1, cssH = 1, resScale = 1, theme = THEMES.links, hole = null, world = null, terrain = null, maps = null, forest = null, grass = null, mown = null, flora = null, buildId = 0, simple = 0;
  const ball = new Ball(scene), aim = new Aim(scene), fx = new FX(scene, null), pin = new Pin(scene); let pinPos = new THREE.Vector3(), slopeT = 0, slope = 0; const golfer = createGolfer(scene, assets);
  // Cinematic finish (bloom, sun shafts, grade, vignette, grain). A phone that cannot draw it plainly says so by falling back.
  let post = null; try { post = createPost(renderer); if (!post.hdr) { post.dispose(); post = null; } } catch (e) { console.warn('post off', e); post = null; }
  const POSTS = { medium: { bloom: .26, rays: 3.2, grain: .008, vig: .24, sat: 1.05, con: 1.03 }, high: { bloom: .32, rays: 4.5, grain: .013, vig: .3, sat: 1.06, con: 1.035 } };
  let usePost = !!post && tier !== 'low', postBanned = false;
  if (/[?&]post=0/.test(location.search)) { usePost = false; postBanned = true; }
  const postOpts = () => POSTS[tier] || POSTS.medium;
  const air = makeAir(tier); scene.add(air.mesh);
  const heightAt = (x, z) => (hole ? hole.heightAt(x, z) : 0); ball.ground = heightAt; aim.h = heightAt; fx.heightAt = heightAt; golfer.ground = heightAt;

  // ---------- one-time sun bake: depth from the sun, then soft shadows laid onto the ground ----------
  let staticRT = null, bakeRT = null; const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; const quadScene = new THREE.Scene(); quadScene.add(quad);
  function bakeSun() {
    const b = maps.b, S = U.uSunDir.value, cam = new THREE.OrthographicCamera(); let ymin = 1e9, ymax = -1e9; const h = hTex.image.data; for (let i = 0; i < h.length; i += 7) { if (h[i] < ymin) ymin = h[i]; if (h[i] > ymax) ymax = h[i]; } ymax += 3; ymin -= 1;
    const c = new THREE.Vector3((b.x0 + b.x1) / 2, (ymin + ymax) / 2, (b.z0 + b.z1) / 2); cam.position.copy(c).addScaledVector(S, 1500); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(); const inv = cam.matrixWorldInverse; const bx = new THREE.Box3(), v = new THREE.Vector3();
    for (const x of [b.x0, b.x1]) for (const y of [ymin, ymax]) for (const z of [b.z0, b.z1]) bx.expandByPoint(v.set(x, y, z).applyMatrix4(inv)); for (const t of hole.trees) bx.expandByPoint(v.set(t.x, heightAt(t.x, t.z) + t.h * 1.05, t.z).applyMatrix4(inv));
    cam.left = bx.min.x; cam.right = bx.max.x; cam.bottom = bx.min.y; cam.top = bx.max.y; cam.near = -bx.max.z - 5; cam.far = -bx.min.z + 5; cam.updateProjectionMatrix();
    const w = bx.max.x - bx.min.x, hh = bx.max.y - bx.min.y; const max = Math.min(renderer.capabilities.maxTextureSize, T.shadow * 2), W = Math.min(max, T.shadow), H = Math.min(max, Math.max(256, Math.round(T.shadow * Math.min(1, Math.max(.4, hh / w * 2)))));
    staticRT?.dispose(); staticRT = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const swap = [], hid = []; scene.traverse((o) => { if (!o.isMesh) return; if (o.userData.staticCaster) { swap.push([o, o.material, o.visible]); o.material = o.customDepthMaterial || depthMat; o.visible = true; } else if (o.visible) { hid.push(o); o.visible = false; } });
    forest?.all(T === TIERS.low ? 2 : 1); const wind = U.uWind.value.z; U.uWind.value.z = 0; const sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; const cc = renderer.getClearColor(new THREE.Color()).clone(); renderer.setClearColor(0xffffff, 1);
    renderer.setRenderTarget(staticRT); renderer.clear(); renderer.render(scene, cam); renderer.setClearColor(cc, 1); renderer.shadowMap.enabled = sh; for (const [o, m, vis] of swap) { o.material = m; o.visible = vis; } for (const o of hid) o.visible = true; U.uWind.value.z = wind;
    U.uStatic.value = staticRT.texture; U.uStaticSize.value.set(W, H); U.uStaticM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(inv);
    // ground pass
    const asp = maps.w / maps.d, BH = asp < 1 ? T.bake : Math.round(T.bake / asp), BW = Math.max(256, Math.round(BH * asp)); bakeRT?.dispose(); bakeRT = new THREE.WebGLRenderTarget(BW, BH, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); bakeRT.texture.anisotropy = 4;
    const range = cam.far - cam.near, tx = Math.max(w / W, hh / H), bias = Math.max(.0004, tx * 1.5 / range); globalThis.__bk = ['bake', T.shadow, w | 0, hh | 0, W, H, range | 0, tx.toFixed(2), (bias * range).toFixed(2)]; const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...U, uRange: { value: range }, uBias: { value: bias }, uOcc: { value: occTex } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */`precision highp float; precision highp sampler2D;
        #include <packing>
        ${GLSL_HEIGHT} uniform sampler2D uStatic, uOcc; uniform mat4 uStaticM; uniform vec3 uSunDir; uniform float uRange, uBias; varying vec2 v;
        float dep(vec3 p, out float z){ vec4 c = uStaticM * vec4(p, 1.); z = c.z; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1.) return 1.; return unpackRGBAToDepth(texture2D(uStatic, c.xy)); }
        void main(){ vec2 xz = uBounds.xy + v * uBounds.zw; float h = groundH(xz); float e = .6; vec2 g = vec2(groundH(xz + vec2(e,0.)) - groundH(xz - vec2(e,0.)), groundH(xz + vec2(0.,e)) - groundH(xz - vec2(0.,e))) / (2. * e);
          vec2 sd = normalize(uSunDir.xz), sp = vec2(-sd.y, sd.x); float el = max(uSunDir.y, .12); float slope = max(el + dot(g, -sd) * -1. * 0. , .12); float rot = fract(sin(dot(v, vec2(12.98,78.2))) * 43758.5) * 6.283;
          float ndl = dot(normalize(vec3(-g.x, 1., -g.y)), uSunDir); float bs = uBias * clamp(.36 / max(ndl, .04), .7, 9.); float lift = .10; float bl = 0., bn = 0.;
          for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + .5) / 12.) * 1.1, a = float(i) * 2.39996 + rot; vec2 o = sp * cos(a) * r + sd * sin(a) * r / slope; vec3 p = vec3(xz.x + o.x, h + dot(g, o) + lift, xz.y + o.y); float z; float d = dep(p, z); if (d < z - bs) { bl += (z - d) * uRange; bn += 1.; } }
          float lit = 1.; if (bn > .5) { float pen = clamp(bl / bn * .013, .05, 1.1); lit = 0.; for (int i = 0; i < ${T.taps}; i++) { float r = sqrt((float(i) + .5) / ${T.taps}.) * pen, a = float(i) * 2.39996 + rot; vec2 o = sp * cos(a) * r + sd * sin(a) * r / slope; vec3 p = vec3(xz.x + o.x, h + dot(g, o) + lift, xz.y + o.y); float z; float d = dep(p, z); lit += step(z - bs, d); } lit /= ${T.taps}.; }
          gl_FragColor = vec4(lit, 1. - texture2D(uOcc, v).r, 0., 1.); }` });
    quad.material = m; renderer.setRenderTarget(bakeRT); renderer.render(quadScene, quadCam); renderer.setRenderTarget(null); m.dispose(); U.uBake.value = bakeRT.texture; U.uStaticOn.value = U.uBakeOn.value = 1;
  }
  // soft shade under crowns
  let occTex = null, hTex = null; function makeOcc() { const n = 256, m = Math.min(512, Math.round(n * maps.d / maps.w)); const a = new Uint8Array(n * m); const sx = n / maps.w, sz = m / maps.d; for (const t of hole.trees) { const R = t.r * 1.25 + .5, cx = (t.x - maps.b.x0) * sx, cz = (t.z - maps.b.z0) * sz, rx = R * sx, rz = R * sz; for (let j = Math.max(0, cz - rz | 0); j <= Math.min(m - 1, cz + rz); j++) for (let i = Math.max(0, cx - rx | 0); i <= Math.min(n - 1, cx + rx); i++) { const q = 1 - Math.hypot((i - cx) / rx, (j - cz) / rz); if (q > 0) a[j * n + i] = Math.min(190, a[j * n + i] + q * 170); } } occTex?.dispose(); occTex = new THREE.DataTexture(a, n, m, THREE.RedFormat); occTex.minFilter = occTex.magFilter = THREE.LinearFilter; occTex.needsUpdate = true; }

  function clearWorld() { if (!world) return; scene.remove(world); terrain?.dispose(); forest?.dispose(); maps?.dispose(); if (grass) { grass.geometry.dispose(); grass.material.dispose(); } world.traverse((o) => { if (o.isMesh && !o.userData.shared && o.parent !== terrain?.group) o.geometry?.dispose(); }); hTex?.dispose(); world = terrain = forest = maps = grass = mown = flora = null; }
  const watersM = [];
  async function buildHole(h, onProgress) { if (refilling) await refilling;
    const id = ++buildId; let t0 = performance.now(); const budget = async () => { if (performance.now() - t0 > 14) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); if (id !== buildId) throw new Error('superseded'); } };
    const th = THEMES[h.theme] || THEMES.links; const mp = new SurfaceMaps(h, T.step); await mp.bake(h, budget); onProgress?.(.4);
    const b = mp.b, hx = Math.min(1024, Math.ceil(mp.w / 1.1)), hz = Math.min(1400, Math.ceil(mp.d / 1.1)), hd = new Float32Array(hx * hz); for (let j = 0; j < hz; j++) { for (let i = 0; i < hx; i++) hd[j * hx + i] = h.heightAt(b.x0 + i / (hx - 1) * mp.w, b.z0 + j / (hz - 1) * mp.d); if (!(j & 7)) await budget(); }
    await loadGround(assets, th); if (id !== buildId) return; const tr = await buildTerrain(h, mp, th, tier, budget); onProgress?.(.8);
    if (id !== buildId) return; const light = h.light; const tt = light ? { ...th, sun: { ...th.sun, az: light.azimuth ?? th.sun.az, el: light.elevation ?? th.sun.el } } : th; 
    const W = new THREE.Group(); W.add(tr.group); W.add(buildFar(h, th, tr.group.userData.box, tr.mat)); if (th.volcano) { const V = th.volcano, bx = tr.group.userData.box; W.add(makePlume({ x: (bx.x0 + bx.x1) / 2 + V.x, y: V.h * .72, z: (bx.z0 + bx.z1) / 2 + V.z, w: 620, h: 620 })); }
    // water
    const wm = []; for (const w of h.waters || []) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of w.poly) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } const isSea = !!w.sea || w.kind === 'sea'; if (isSea) { x0 -= 3000; x1 += 3000; z0 -= 3000; z1 += 3000; } const m = 3, geo = isSea ? new THREE.PlaneGeometry(x1 - x0, z1 - z0) : new THREE.ShapeGeometry(new THREE.Shape(w.poly.map((p) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, l = Math.hypot(p[0] - cx, p[1] - cz) || 1; return new THREE.Vector2(p[0] - cx + (p[0] - cx) / l * m, -(p[1] - cz + (p[1] - cz) / l * m)); }))); geo.rotateX(-Math.PI / 2); const me = new THREE.Mesh(geo, makeWaterMaterial(th, isSea)); me.position.set((x0 + x1) / 2, w.level, (z0 + z1) / 2); me.renderOrder = 4; me.userData.sea = isSea; me.name = 'water'; W.add(me); wm.push(me); }
    if (th.sea && !(h.waters || []).some((w) => w.sea || w.kind === 'sea')) { const box = tr.group.userData.box, me = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), makeWaterMaterial(th, true)); me.position.set((box.x0 + box.x1) / 2, h.seaLevel ?? -3, (box.z0 + box.z1) / 2); me.renderOrder = 4; me.userData.sea = true; W.add(me); wm.push(me); }
    // trees, plus a belt of woodland outside the course that is only scenery
    const box = tr.group.userData.box, kinds = [...new Set([...h.trees.map((t) => t.kind), ...(h.scene?.far || []).map((f) => f.kind), ...(th.farForest || [])])].filter(isTree); const real = kinds.length && await loadTrees(assets, kinds, tier, h.theme).catch((e) => { console.warn('trees', e); return false; }); if (id !== buildId) return;
    let trees = h.trees.slice(), bushes = []; if (real) { if (hasFlora()) { bushes = trees.filter((t) => t.kind === 'gorse' || t.kind === 'shrub'); trees = trees.filter((t) => !bushes.includes(t)); } trees.push(...farTrees(h, th, tier, box, farHeightAt(h, th, box))); }
    else if (th.farForest) { const r = rng(h.trees.length + 11), bx = tr.group.userData.box, n = tier === 'low' ? 90 : tier === 'medium' ? 190 : 300; for (let i = 0; i < n; i++) { const a = r() * 6.283, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c) / ((b.x1 - b.x0) / 2), Math.abs(s) / ((b.z1 - b.z0) / 2)), x = (b.x0 + b.x1) / 2 + c * (k + 4 + r() * 100), z = (b.z0 + b.z1) / 2 + s * (k + 4 + r() * 100); if (x < bx.x0 + 2 || x > bx.x1 - 2 || z < bx.z0 + 2 || z > bx.z1 - 2 || h.edge(x, z, 'water') < 3) continue; const kind = th.farForest[(r() * th.farForest.length) | 0], H = 10 + r() * 7; trees.push({ x, z, kind, h: H, r: H * (kind === 'pine' ? .22 : .34), seed: r() }); } }
    const fo = new (real ? RealForest : Forest)(trees, th, h.heightAt, tier); W.add(fo.group); await budget();
    prepareProps(h, th); W.add(buildProps(h, th)); await objects.preload(); W.add(objects.build(h, th, tier === 'low' ? { low: true } : undefined)); await budget(); let fl = null; if (hasFlora() && h.scene) { fl = buildFlora(h.scene.flora, th, tier, h.heightAt); W.add(fl.group); await budget(); const fr = fillRough(h, th, tier, box); for (const k of ['gorse', 'shrub']) { const l = bushes.filter((t) => t.kind === k); if (l.length) fr.push({ kind: k, data: l.flatMap((t, i) => [t.x, h.heightAt(t.x, t.z), t.z, Math.max(t.h, t.r * 1.5) / 1.15, i * 2.4, (i * .618) % 1]) }); } if (fr.length) { const a = fl, b = buildFlora(fr, th, tier, h.heightAt, true); a.group.add(b.group); fl = { group: a.group, update(c) { a.update(c); b.update(c); }, dispose() { a.dispose(); b.dispose(); } }; } await budget(); } const at = h.activeTee ?? h.tees?.[0], tm = typeof at === 'number' ? h.tees[at] : typeof at === 'string' ? h.tees.find((t) => t.id === at) : at; if (tm) { const to = h.line?.find((q) => Math.hypot(q[0] - tm.x, q[1] - tm.z) > 90 && Math.hypot(q[0], q[1]) > Math.hypot(tm.x, tm.z)) || [h.pins?.[0]?.x ?? 0, h.pins?.[0]?.z ?? -100]; W.add(teeMarkers({ ...tm, yaw: Math.atan2(to[0] - tm.x, -(to[1] - tm.z)) }, h.heightAt)); }
    const gr = makeTurf(th, mp, tier) || (hasFlora() ? null : makeGrass(th, mp, tier)); const skyPic = await loadSky(assets, th.skyId || h.theme).catch(() => null); if (gr) W.add(gr); const mw = makeMown(th, mp, tier); if (mw) W.add(mw); await budget(); if (id !== buildId) return;
    // everything is ready: swap in one go, the old hole stays on screen until here
    air.setTheme(h.theme); clearWorld(); dropGround(); dropTrees(); hole = h; theme = th; maps = mp; terrain = tr; forest = fo; grass = gr; mown = mw; flora = fl; world = W; watersM.length = 0; watersM.push(...wm); setSky(sky, skyPic); applyTheme(tt, sky, sun, hemi); renderer.toneMappingExposure = th.exposure;
    hTex = new THREE.DataTexture(hd, hx, hz, THREE.RedFormat, THREE.FloatType); hTex.needsUpdate = true; U.uHeight.value = hTex; U.uHeightSize.value.set(hx, hz); U.uBounds.value.set(b.x0, b.z0, mp.w, mp.d);
    fx.pal.turf = [th.ground.fair, th.ground.rough, 0x6e5234]; fx.pal.sand = [th.ground.sand, th.ground.sand2]; fx.leafCols = th.foliage; fx.dust = new THREE.Color(th.ground.sand).multiply(new THREE.Color(th.sun.color)).multiplyScalar(.9); fx.pal.leaf = th.foliage.default;
    scene.add(world); makeOcc(); scene.updateMatrixWorld(true); bakeSun(); if (simple) shed(); const p = h.pins?.[0] || h.green; setPin(p.x, p.z); if (h.winds?.[0]) setWind(h.winds[0].speed, h.winds[0].dir); onProgress?.(1);
  }
  function setPin(x, z) { if (!hole) return; const y = heightAt(x, z), n = hole.normalAt ? hole.normalAt(x, z, {}) : { x: 0, y: 1, z: 0 }; pinPos.set(x, y, z); pin.place(x, y, z, n); terrain.setCup(x, y, z, CUP_R * cupK); }
  /** Size of the hole, 1 is normal. Holds until it is changed. */
  let cupK = 1; function setCup(k = 1) { cupK = k > 0 ? k : 1; pin.setCup(cupK); if (terrain && hole) terrain.setCup(pinPos.x, pinPos.y, pinPos.z, CUP_R * cupK); }
  function setWind(speed, dir) { U.uWind.value.set(Math.sin(dir), -Math.cos(dir), .18 + Math.min(1.1, speed / 9)); pin.setWind(speed, dir); }

  // ---------- frame ----------
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(); let reflRT = null, frameNo = 0, clock = 0, fps = 60, slowFor = 0, fastFor = 0, inCup = false; const mirror = new THREE.PerspectiveCamera();
  const wantRefl = () => { if (!T.refl || simple > 0) return null; let best = null, bd = 1e9; for (const w of watersM) { if (w.userData.sea || camera.position.y < w.position.y + .2) continue; const s = w.geometry.boundingSphere || (w.geometry.computeBoundingSphere(), w.geometry.boundingSphere); const d = Math.hypot(w.position.x - camera.position.x, w.position.z - camera.position.z) - s.radius; if (d < bd && d < 260) { const sp = new THREE.Sphere(w.position.clone(), s.radius); if (fr.intersectsSphere(sp)) { bd = d; best = w; } } } return best; };
  const plane = new THREE.Plane(), v4 = new THREE.Vector4(), qv = new THREE.Vector4();
  function renderReflection(w) {
    const y = w.position.y; if (!reflRT || reflRT.width !== T.refl) { reflRT?.dispose(); reflRT = new THREE.WebGLRenderTarget(T.refl, T.refl, { type: THREE.HalfFloatType }); }
    mirror.fov = camera.fov; mirror.aspect = camera.aspect; mirror.near = camera.near; mirror.far = camera.far; mirror.updateProjectionMatrix(); const e = camera.matrixWorld.elements; // reflect eye, target and up across the water plane
    const eye = new THREE.Vector3(e[12], 2 * y - e[13], e[14]), f = new THREE.Vector3(-e[8], e[9], -e[10]), up = new THREE.Vector3(-e[4], e[5], -e[6]).multiplyScalar(-1).multiply(new THREE.Vector3(-1, -1, -1)); up.set(e[4], -e[5], e[6]).negate(); mirror.position.copy(eye); mirror.up.copy(up); mirror.lookAt(eye.clone().add(f)); mirror.updateMatrixWorld();
    waterU.uReflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse); waterU.uReflY.value = y;
    plane.set(new THREE.Vector3(0, 1, 0), -y + .02).applyMatrix4(mirror.matrixWorldInverse); v4.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const P = mirror.projectionMatrix, pe = P.elements; qv.set((Math.sign(v4.x) + pe[8]) / pe[0], (Math.sign(v4.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]); v4.multiplyScalar(2 / v4.dot(qv)); pe[2] = v4.x; pe[6] = v4.y; pe[10] = v4.z + 1; pe[14] = v4.w;
    const off = [grass, mown, flora?.group, aim.line, aim.ring, aim.dot, fx.mesh, ball.trail.mesh, ball.halo, ball.blob, pin.disc, pin.cup, ...watersM].filter((o) => o && o.visible); off.forEach((o) => { o.visible = false; }); const cp = U.uCam.value.clone(); U.uCam.value.copy(eye); const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; waterU.uReflOn.value = 0;
    terrain?.mirror(true); renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, mirror); terrain?.mirror(false); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = au; U.uCam.value.copy(cp); off.forEach((o) => { o.visible = true; }); waterU.uRefl.value = reflRT.texture; waterU.uReflOn.value = 1;
  }
  const foc = new THREE.Vector3();
  function aimShadow() { // small moving shadow map around the golfer, flag and ball
    const gp = golfer.group.position, showG = golfer.group.visible && camera.position.distanceTo(gp) < 60; const near = pinPos.distanceTo(camera.position) < 45; let R = 3.2; if (showG) { foc.copy(gp).y += .9; const dp = gp.distanceTo(pinPos); if (near && dp < 16) { foc.lerp(pinPos, .5); R = dp / 2 + 3; } } else if (near) { foc.copy(pinPos).y += 1; R = 3; } else { foc.copy(ball.p); R = 3; } if (logo?.visible) { foc.copy(logo.position).y += 2; R = 9; if (golfer.group.visible) { const d = gp.distanceTo(logo.position); if (d < 45) { foc.lerp(gp, .5); foc.y += .5; R = d / 2 + 5; } } }
    const s = sun.shadow.camera; sun.position.copy(foc).addScaledVector(U.uSunDir.value, 60); sun.target.position.copy(foc); if (s.right !== R) { s.left = -R; s.right = R; s.top = R; s.bottom = -R; s.near = 20; s.far = 160; s.updateProjectionMatrix(); }
  }
  const postOn = () => usePost && !!post && !simple;
  function finish(camera, still = 0) { post.setSun(U.uSunDir.value, U.uSunCol.value); const o = postOpts(); post.present(camera, still ? { ...o, rays: 0 } : o); }
  function render(dt = 1 / 60) { if (refilling) return;
    if (showcase.active) { renderer.info.reset(); U.uTime.value = clock + Math.min(dt, .1); if (postOn()) post.begin(); if (showcase.render(Math.min(dt, .1))) { if (postOn()) finish(camera, 1); clock += Math.min(dt, .1); return; } }
    dt = Math.min(dt, .1); clock += dt; U.uTime.value = clock; frameNo++; renderer.info.reset(); camera.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(camera.matrixWorld); fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    slope += (slopeT - slope) * Math.min(1, dt * 6); if (terrain) terrain.uniforms.uGrid.value = slope; forest?.update(camera, fr.planes.slice(0, 2)); flora?.update(camera); if (mown) mown.visible = camera.position.y - heightAt(camera.position.x, camera.position.z) < 5; if (grass) grass.visible = camera.position.y - heightAt(camera.position.x, camera.position.z) < 9;
    U.uFill.value += ((golfer.state.mode === 'present' ? .32 + .30 * fillK : 0) - U.uFill.value) * Math.min(1, dt * 9); golfer.update(dt, camera); inCup = Math.hypot(ball.p.x - pinPos.x, ball.p.z - pinPos.z) < CUP_R * cupK && ball.p.y < pinPos.y + BALL_R; ball.update(camera, cssH, inCup); aim.update(camera, cssH); ball.trail.m.uniforms.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / cssH; ball.trail.update(dt); pin.update(camera, dt, cssH); fx.update(dt); aimShadow();
    terrain?.lod(simple ? null : camera); const w = simple ? null : wantRefl(); if (w) { if (tier === 'high' || frameNo % 2 || !reflRT) renderReflection(w); } else waterU.uReflOn.value = 0;
    air.update(camera, cssH * renderer.getPixelRatio()); if (postOn()) { post.begin(); renderer.render(scene, camera); finish(camera); } else renderer.render(scene, camera); if (frameNo < 40 && hole && (frameNo === 3 || frameNo === 20)) checkBlack(); adapt(dt);
  }
  function shed() { // leave out whatever a weak driver could not draw, on this hole and every later one
    if (simple > 0) { U.uStaticOn.value = U.uBakeOn.value = 0; waterU.uReflOn.value = 0; } if (simple > 1) { renderer.shadowMap.enabled = false; sun.castShadow = false; }
    if (simple > 2) { const G = theme.ground, cols = { fairway: G.fair, tee: G.tee, green: G.green, fringe: G.fair2, bunker: G.sand, waste: G.waste, path: G.path, hazard: G.rock }, c = new THREE.Color(), v = new THREE.Vector3(), wild = theme.ground.desert ? G.under : G.rough; const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      terrain?.lod(null); scene.traverse((o) => { if (!o.isMesh || o.parent?.name !== 'terrain') return; const P = o.geometry.attributes.position, C = new Float32Array(P.count * 3); o.updateWorldMatrix(true, false); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); c.set(cols[hole.surfaceAt(v.x, v.z)] ?? wild).toArray(C, i * 3); } o.geometry.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.material = mat; }); } }
  // A healthy frame has light and variety in it. If not, shed features until it does.
  const px = new Uint8Array(4); function checkBlack() { const gl = renderer.getContext(); let lo = 255, hi = 0; for (let j = 1; j < 6; j++) for (let i = 1; i < 5; i++) { gl.readPixels(gl.drawingBufferWidth * i / 5 | 0, gl.drawingBufferHeight * j / 6 | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const l = px[0] + px[1] + px[2]; lo = Math.min(lo, l); hi = Math.max(hi, l); } if (hi > 40) return true; simple++; if (simple > 3) return false; shed(); console.warn('graphics: dark frame, step', simple); frameNo = 0; return false; }
  let hitch = 0, ups = 0; function adapt(dt) { if (!auto) return; hitch = dt > .09 ? hitch + 1 : 0; if (hitch && hitch < 6) return; /* one long frame is a hitch, several in a row is a slow phone */ fps += (1 / dt - fps) * .04; if (fps < 42) { slowFor += dt; fastFor = 0; } else { slowFor = 0; if (fps > 57) fastFor += dt; } if (slowFor > 1.6) { slowFor = 0; fps = 52; if (usePost) { usePost = false; postBanned = true; } else if (resScale > .62) { resScale -= .13; resize(); } else if (tier !== 'low') { resScale = .85; setTier(tier === 'high' ? 'medium' : 'low', true); } } else if (fastFor > 14 && resScale < 1 && ups < 2) { ups++; fastFor = 0; resScale = Math.min(1, resScale + .13); resize(); } }
  function resize() { cssW = canvas.clientWidth || innerWidth; cssH = canvas.clientHeight || innerHeight; renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, T.dpr) * resScale); renderer.setSize(cssW, cssH, false); camera.aspect = cssW / cssH; camera.updateProjectionMatrix(); if (post) { const b = renderer.getDrawingBufferSize(new THREE.Vector2()); post.setSize(b.x, b.y); } }
  function setTier(t, light = false) { if (!TIERS[t]) return; tier = t; T = TIERS[t]; usePost = !!post && t !== 'low' && !simple && !postBanned; if (!light) resScale = 1; sun.shadow.mapSize.setScalar(T.dyn); sun.shadow.map?.dispose(); sun.shadow.map = null; golfer.setTier?.(t); if (forest) forest.tier = t; if (light) terrain?.setTier?.(t); if (grass && t === 'low') { world.remove(grass); grass = null; } resize(); if (hole && !light) buildHole(hole).then(() => setPin(pinSaved.x, pinSaved.z)).catch(() => {}); }
  const pinSaved = pinPos;
  let logo = null; function setMenuLogo(vis, pos, yaw = 0) { if (vis && !logo) { logo = buildLogo(THREE); logo.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(logo); } if (!logo) return; logo.visible = !!vis; if (vis && pos) { logo.position.set(pos.x, pos.y ?? heightAt(pos.x, pos.z), pos.z); logo.rotation.y = yaw; } return logo; }

  const addr0 = golfer.address; golfer.address = (p, yaw, kind, club) => { const on = hole && hole.surfaceAt(p.x, p.z) === 'tee' && kind !== 'putter'; const h = on ? (kind === 'driver' ? .042 : kind === 'wood' ? .02 : .010) : 0; ball.tee = on ? { x: p.x, y: p.y - BALL_R, z: p.z, h } : null; ball.lift = h; addr0(p, yaw, kind, club, h); };
  const look = {}; function setLook(l) { Object.assign(look, l); const it = (id) => (id && typeof id === 'object' ? id : ITEMS.find((i) => i.id === id)); const b = it(l.ball), t = it(l.trail), o = it(l.outfit); if (b) ball.mat.setBall(b); const cl = it(l.clubs); if (cl) golfer.clubMat.setSet(cl); if (t) ball.trail.style(t); if (o) golfer.setOutfit(o); if (l.golfer) return golfer.setGolfer(l.golfer.id || l.golfer); }
  setTier(tier, true); applyTheme(theme, sky, sun, hemi);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { reflRT = staticRT = bakeRT = null; showcase.forget(); try { post?.dispose(); post = createPost(renderer); if (!post.hdr) { post.dispose(); post = null; } usePost = !!post && tier !== 'low' && !simple && !postBanned; } catch (e) { post = null; usePost = false; } const again = hole; clearWorld(); forgetGround(); forgetTrees(); forgetSky(); setSky(sky, null); hole = again; refilling = Promise.resolve(assets?.refill?.()).catch(() => 0).then(() => { refilling = null; if (again) return buildHole(again); }).catch((e) => { console.error('graphics return', e); }); }); let refilling = null;
  let fillK = 0;
  const showcase = createShowcase({ renderer, scene, camera, golfer, assets, setLook, height: heightAt, size: () => ({ w: cssW, h: cssH }), fill: (k) => { fillK = k > 0 ? k : 0; },
    spot: () => { const G = golfer.state.last?.[0]; if (G && golfer.group.visible) return { ...G, yaw: golfer.state.last[1] }; const p = hole ? (ball.vis ? { x: ball.p.x, z: ball.p.z } : hole.tees?.[0] || hole.tee || { x: pinPos.x + 2, z: pinPos.z + 2 }) : { x: 0, z: 0 }; return { x: p.x, z: p.z, y: heightAt(p.x, p.z) + BALL_R, yaw: hole?.tee?.yaw || 0 }; },
    hide: () => { const o = [logo, aim.line, aim.ring, aim.dot, ball.mesh, ball.halo, ball.blob, ball.peg, ball.trail.mesh, fx.mesh, pin.g, scene.getObjectByName('tee-markers')].map((m) => m && [m, m.visible]).filter(Boolean); const bv = ball.vis, tee = ball.tee; o.forEach(([m]) => { m.visible = false; }); ball.vis = false; return () => { o.forEach(([m, v]) => { m.visible = v; }); ball.vis = bv; ball.tee = tee; }; } });
  const api = {
    showcase, scene, camera, renderer, buildHole, held: () => assets?.held?.(), preloadLook: (l) => setLook(l), preload: () => Promise.all([loadGround(assets), loadFlora(assets), objects.preload()]), setPin, setCup, setWind, setFlag: (s) => { pin.outT = s === 'out' ? 1 : 0; }, setLook, setMenuLogo, setTier, getTier: () => tier, resize, render,
    setTimeOfDay(p) { if (!p) return; const s = typeof p === 'object' ? p : { dawn: { el: .2 }, morning: { el: .32 }, noon: { el: .9 }, evening: { el: .24 }, dusk: { el: .15 } }[p]; if (!s || !hole) return; applyTheme({ ...theme, sun: { ...theme.sun, ...s } }, sky, sun, hemi); bakeSun(); if (simple) shed(); }, setPreview() {},
    ball: { set: (p, v) => ball.set(p, v), trailStart: () => ball.trail.start(), trailPush: (p) => { ball.trail.push(p); const t = ball.trail, u = t.m.uniforms; if (t.kind && t.kind !== 'ribbon' && t.kind !== 'smoke') fx.shed(p, t.kind, u.c1.value, u.c2.value, camera.position.distanceTo(p) * u.uPx.value); }, trailEnd: () => ball.trail.end(), trailClear: () => ball.trail.clear() }, golfer,
    fx: Object.fromEntries(['divot', 'sand', 'splash', 'bounce', 'leafHit', 'cupDrop', 'confetti', 'strike'].map((k) => [k, (...a) => fx[k](...a)])),
    aim: { setLine: (p) => aim.setLine(p), setLanding: (p, r) => aim.setLanding(p, r) }, green: { showSlope(on) { slopeT = on ? 1 : 0; } },
    stats: () => ({ fps: Math.round(fps), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tier, resScale, simple }), _: { fx, get theme() { return theme; }, U, get forest() { return forest; }, bakeSun },
  }; return api;
}
