// Loads the game's asset files with progress, sharing and weak-phone sizes. See "Assets" in CONTRACT.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MAX = { low: 512, medium: 1024, high: 2048 };
const AT_ONCE = 6; // files on the way at the same time; more only fights over the phone's storage

// Some drivers take a compressed texture array without a word and then draw it black. So one is drawn and looked at.
function arrayDraws(gl, fmt, block) {
  const T = gl.TEXTURE_2D_ARRAY, old = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY), of = gl.getParameter(gl.FRAMEBUFFER_BINDING), op = gl.getParameter(gl.CURRENT_PROGRAM), ov = gl.getParameter(gl.VERTEX_ARRAY_BINDING), vp = gl.getParameter(gl.VIEWPORT), at = gl.getParameter(gl.ACTIVE_TEXTURE); while (gl.getError()) if (gl.isContextLost()) return true;
  gl.activeTexture(gl.TEXTURE0); const t = gl.createTexture(), S = 64, N = 3; const o0 = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY); gl.bindTexture(T, t); gl.texStorage3D(T, 7, fmt, S, S, N); for (let l = 0, w = S; l < 7; l++, w >>= 1) { const n = Math.max(1, w >> 2) ** 2 * N, d = new Uint8Array(n * 16); for (let i = 0; i < n; i++) d.set(block, i * 16); gl.compressedTexSubImage3D(T, l, 0, 0, 0, Math.max(1, w), Math.max(1, w), N, fmt, d); }
  gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const sh = (k, src) => { const q = gl.createShader(k); gl.shaderSource(q, src); gl.compileShader(q); return q; }, v = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }'), f = sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; precision highp sampler2DArray; uniform sampler2DArray t; out vec4 o; void main(){ vec2 p = gl_FragCoord.xy / 8.; o = min(texture(t, vec3(p, 0.)), min(texture(t, vec3(p, 2.)), textureLod(t, vec3(p, 1.), 2.))); }'), p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  const rt = gl.createTexture(), fb = gl.createFramebuffer(), o2 = gl.getParameter(gl.TEXTURE_BINDING_2D); gl.bindTexture(gl.TEXTURE_2D, rt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 8, 8); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0); gl.bindTexture(gl.TEXTURE_2D, o2); const va = gl.createVertexArray(); gl.bindVertexArray(va); gl.useProgram(p); gl.viewport(0, 0, 8, 8); const en = [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST].filter(e => gl.isEnabled(e)); en.forEach(e => gl.disable(e)); gl.drawArrays(gl.TRIANGLES, 0, 3); const px = new Uint8Array(4); gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ok = gl.getError() === 0 && px[0] > 200 && px[1] > 200 && px[2] > 200;
  en.forEach(e => gl.enable(e)); gl.bindVertexArray(ov); gl.useProgram(op); gl.bindFramebuffer(gl.FRAMEBUFFER, of); gl.viewport(...vp); gl.bindTexture(T, o0); gl.activeTexture(at); gl.bindTexture(T, old); gl.deleteTexture(t); gl.deleteTexture(rt); gl.deleteFramebuffer(fb); gl.deleteVertexArray(va); gl.deleteProgram(p); gl.deleteShader(v); gl.deleteShader(f); return ok;
}
const WHITE = { 0x93B0: [0xFC, 0xFD, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255], 0x9278: [255, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 0, 0, 0, 0, 0] }; // one plain white block in ASTC 4x4 and in ETC2 with alpha
export function createAssets({ base = 'assets/', tier = 'medium' } = {}) {
  const files = new Map();   // path -> {promise of bytes}
  const made = new Map();    // key -> {promise, value, scopes:Set}
  const queue = []; let busy = 0, sizes = {}, ktx = null, ktxArray = null, gltf = null, ready = null;
  let run = { total: 0, done: 0, shown: 0 };

  const start = () => ready || (ready = fetch(base + 'manifest.json').then(r => r.ok ? r.json() : {}).then(m => { sizes = m.files || {}; }).catch(() => { sizes = {}; }));
  const pump = () => { while (busy < AT_ONCE && queue.length) { busy++; const job = queue.shift(); job().finally(() => { busy--; pump(); }); } };
  let plain = 0; // 1: compressed texture arrays draw black here, so they are unpacked to plain colours at half the size
  const has = p => p in sizes;

  function bytes(path) {
    let f = files.get(path); if (f) return f;
    const r = run; let size = 0;
    f = start().then(() => { size = sizes[path] || 0; r.total += size; return new Promise((ok, no) => { queue.push(() => fetch(base + path).then(q => { if (!q.ok) throw new Error('missing'); return q.arrayBuffer(); }).then(ok, no)); pump(); }); });
    files.set(path, f);
    f.then(() => { r.done += size; }, () => { r.done += size; }).finally(() => files.delete(path)); // the parsed result is what stays in memory
    return f;
  }

  function trim(t, max) { // leave out the largest mip levels on weaker phones
    if (!t.isCompressedTexture || !t.mipmaps || t.mipmaps.length < 2) return t;
    while (t.mipmaps.length > 1 && Math.max(t.mipmaps[0].width, t.mipmaps[0].height) > max) t.mipmaps.shift();
    t.image = { width: t.mipmaps[0].width, height: t.mipmaps[0].height }; return t;
  }
  // The helpers that unpack pictures keep all the memory they ever used, so they are sent home after a quiet moment.
  let atWork = 0, rest = 0; const unpack = async (k, buf) => { atWork++; clearTimeout(rest); try { return await k._createTexture(buf); } finally { if (!--atWork) rest = setTimeout(() => { if (!atWork) for (const q of new Set([ktx, ktxArray])) q?.workerPool?.dispose(); }, 3000); } };
  async function makeTexture(path, o) {
    const buf = await bytes(path), max = Math.min(o.max || 4096, MAX[tier] || 1024); let t;
    if (path.endsWith('.ktx2')) { if (!ktx) throw new Error('no renderer yet'); t = trim(await unpack(o.array ? ktxArray : ktx, buf), o.array && plain ? max / 2 : max); }
    else {
      const blob = new Blob([buf]); let img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const k = max / Math.max(img.width, img.height);
      if (k < 1) { const small = await createImageBitmap(img, { resizeWidth: Math.round(img.width * k), resizeHeight: Math.round(img.height * k), resizeQuality: 'high' }); img.close(); img = small; }
      t = new THREE.Texture(img); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    }
    if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; else t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = o.aniso ?? (tier === 'low' ? 2 : 4); t.name = path; t.needsUpdate = true;
    if (t.isCompressedTexture && !o.array) { t.userData.from = [path, o]; t.onUpdate = () => { for (const m of t.mipmaps) m.data = null; t.userData.spent = true; }; } // on the graphics chip now, so the page's copy can go
    return t;
  }
  const makeModel = async path => { const buf = await bytes(path); if (!gltf) { gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder); if (ktx) gltf.setKTX2Loader(ktx); } return gltf.parseAsync(buf, base + path.slice(0, path.lastIndexOf('/') + 1)); };

  function get(scope, key, make) {
    let e = made.get(key);
    if (!e) { e = { scopes: new Set(), value: null }; made.set(key, e); e.promise = make().then(v => { if (e.dead) { drop(v); return null; } return e.value = v; }, err => { console.error('asset', key, err && err.message || err); return null; }); }
    e.scopes.add(scope); return e.promise;
  }
  const drop = v => { if (!v) return; if (v.isTexture) { if (v.image && v.image.close) v.image.close(); v.dispose(); } else if (v.scene) v.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } }); };

  const scope = name => ({
    texture: (p, o = {}) => get(name, 't:' + p + (o.srgb ? ':s' : '') + (o.repeat === false ? ':c' : '') + (o.array ? ':a' : '') + (o.max || ''), () => makeTexture(p, o)),
    model: p => get(name, 'm:' + p, () => makeModel(p)),
    data: p => bytes(p).catch(e => { console.error('asset', p, e && e.message || e); return null; }),
    json: p => get(name, 'j:' + p, () => bytes(p).then(b => JSON.parse(new TextDecoder().decode(b)))),
    url: p => base + p, has, list: pre => Object.keys(sizes).filter(p => p.startsWith(pre)),
  });
  const api_ = Object.assign(scope('shared'), {
    arrays: '?',
    start, scope, base, get tier() { return tier; }, setTier(t) { tier = t; }, // applies to files loaded from now on
    init(renderer) { ktx = new KTX2Loader().setTranscoderPath(base + 'lib/basis/').setWorkerLimit(2).detectSupport(renderer); ktxArray = ktx; const gl = renderer.getContext(), astc = gl.getExtension('WEBGL_compressed_texture_astc'), etc = gl.getExtension('WEBGL_compressed_texture_etc'), want = new URLSearchParams(location.search).get('arrays'); let how = 'as is'; // which kind of texture array really draws here
      if (astc && !arrayDraws(gl, 0x93B0, WHITE[0x93B0])) how = 'etc'; if ((how === 'etc' || !astc) && etc && !arrayDraws(gl, 0x9278, WHITE[0x9278])) how = 'plain'; else if (how === 'etc' && !etc) how = 'plain'; if (want) how = want;
      if (how !== 'as is') { ktxArray = new KTX2Loader().setTranscoderPath(base + 'lib/basis/').setWorkerLimit(2).detectSupport(renderer); if (how === 'etc') ktxArray.workerConfig.astcSupported = false; else { plain = 1; for (const k in ktxArray.workerConfig) if (/Supported$/.test(k)) ktxArray.workerConfig[k] = false; } } api_.arrays = how; if (gltf) gltf.setKTX2Loader(ktx); },
    free(name) { for (const [k, e] of made) if (e.scopes.delete(name) && !e.scopes.size) { made.delete(k); e.dead = true; drop(e.value); } },
    // After a lost graphics context: reads again what was let go, into the same textures. Nothing may be drawn until it is done.
    refill: () => Promise.all([...made.values()].map(e => e.value).filter(t => t && t.isTexture && t.userData.spent).map(async t => { try { const n = await makeTexture(...t.userData.from); t.mipmaps = n.mipmaps; t.image = n.image; t.format = n.format; t.userData.spent = false; t.needsUpdate = true; } catch (e) { console.error('asset', t.name, e && e.message || e); } })),
    held: () => { const o = {}; let all = 0; for (const e of made.values()) { const t = e.value; if (!t || !t.isTexture) continue; const n = t.mipmaps && t.mipmaps.length ? t.mipmaps.reduce((s, m) => s + (m.data ? m.data.byteLength : 0), 0) : t.image ? t.image.width * t.image.height * 4 : 0; if (n) { o[t.name] = +(n / 1048576).toFixed(2); all += n; } } return { MB: +(all / 1048576).toFixed(1), ...o }; },
    begin() { run = { total: 0, done: 0, shown: 0 }; },
    progress() { const k = run.total ? run.done / run.total : 0; return run.shown = Math.max(run.shown, k); }, // never steps back
    stats: () => ({ kept: made.size, waiting: queue.length + busy, bytes: run.done }),
  });
  return api_;
}
