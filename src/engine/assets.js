// Loads the game's asset files with progress, sharing and weak-phone sizes. See "Assets" in CONTRACT.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MAX = { low: 512, medium: 1024, high: 2048 };
const AT_ONCE = 6; // files on the way at the same time; more only fights over the phone's storage

// Chrome on Android refuses ASTC texture arrays, however they are uploaded, although it takes ordinary ASTC textures. ETC2 arrays work there.
// Tried out once on the spot: textures loaded with { array: true } are then unpacked to ETC2 instead.
function astcArraysFail(gl) {
  if (!gl.getExtension('WEBGL_compressed_texture_astc') || !gl.getExtension('WEBGL_compressed_texture_etc')) return false; const T = gl.TEXTURE_2D_ARRAY, t = gl.createTexture(), old = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY); while (gl.getError()) if (gl.isContextLost()) return false;
  gl.bindTexture(T, t); gl.texStorage3D(T, 1, 0x93B0, 8, 8, 2); gl.compressedTexSubImage3D(T, 0, 0, 0, 0, 8, 8, 2, 0x93B0, new Uint8Array(128)); const bad = gl.getError() !== 0; gl.bindTexture(T, old); gl.deleteTexture(t); return bad;
}
export function createAssets({ base = 'assets/', tier = 'medium' } = {}) {
  const files = new Map();   // path -> {promise of bytes}
  const made = new Map();    // key -> {promise, value, scopes:Set}
  const queue = []; let busy = 0, sizes = {}, ktx = null, ktxArray = null, gltf = null, ready = null;
  let run = { total: 0, done: 0, shown: 0 };

  const start = () => ready || (ready = fetch(base + 'manifest.json').then(r => r.ok ? r.json() : {}).then(m => { sizes = m.files || {}; }).catch(() => { sizes = {}; }));
  const pump = () => { while (busy < AT_ONCE && queue.length) { busy++; const job = queue.shift(); job().finally(() => { busy--; pump(); }); } };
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
  async function makeTexture(path, o) {
    const buf = await bytes(path), max = Math.min(o.max || 4096, MAX[tier] || 1024); let t;
    if (path.endsWith('.ktx2')) { if (!ktx) throw new Error('no renderer yet'); t = trim(await (o.array ? ktxArray : ktx)._createTexture(buf), max); }
    else {
      const blob = new Blob([buf]); let img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const k = max / Math.max(img.width, img.height);
      if (k < 1) { const small = await createImageBitmap(img, { resizeWidth: Math.round(img.width * k), resizeHeight: Math.round(img.height * k), resizeQuality: 'high' }); img.close(); img = small; }
      t = new THREE.Texture(img); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    }
    if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; else t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = o.aniso ?? (tier === 'low' ? 2 : 4); t.name = path; t.needsUpdate = true; return t;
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
  return Object.assign(scope('shared'), {
    start, scope, base, get tier() { return tier; }, setTier(t) { tier = t; }, // applies to files loaded from now on
    init(renderer) { ktx = new KTX2Loader().setTranscoderPath(base + 'lib/basis/').setWorkerLimit(2).detectSupport(renderer); ktxArray = ktx; if (astcArraysFail(renderer.getContext())) { ktxArray = new KTX2Loader().setTranscoderPath(base + 'lib/basis/').setWorkerLimit(2).detectSupport(renderer); ktxArray.workerConfig.astcSupported = false; } if (gltf) gltf.setKTX2Loader(ktx); },
    free(name) { for (const [k, e] of made) if (e.scopes.delete(name) && !e.scopes.size) { made.delete(k); e.dead = true; drop(e.value); } },
    begin() { run = { total: 0, done: 0, shown: 0 }; },
    progress() { const k = run.total ? run.done / run.total : 0; return run.shown = Math.max(run.shown, k); }, // never steps back
    stats: () => ({ kept: made.size, waiting: queue.length + busy, bytes: run.done }),
  });
}
