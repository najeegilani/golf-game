// Joins compressed pictures of one size into one stack on the graphics chip, and lets go of the copy in the page's memory
// once it is up there. After a lost graphics context everything is read again (see webglcontextrestored in graphics.js).
import * as THREE from 'three';
export function joinTiles(ts, { repeat = false, mips = true, aniso = 2 } = {}) {
  const n = mips ? Math.min(...ts.map((t) => t.mipmaps.length)) : 1, m = [];
  for (let k = 0; k < n; k++) { const a = ts.map((t) => t.mipmaps[mips ? t.mipmaps.length - n + k : 0]), d = new Uint8Array(a.reduce((s, x) => s + x.data.byteLength, 0)); let o = 0; for (const x of a) { d.set(new Uint8Array(x.data.buffer, x.data.byteOffset, x.data.byteLength), o); o += x.data.byteLength; } m.push({ data: d, width: a[0].width, height: a[0].height }); }
  const t = new THREE.CompressedArrayTexture(m, m[0].width, m[0].height, ts.length, ts[0].format, ts[0].type); t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  t.onUpdate = () => { for (const x of m) x.data = null; }; return t;
}
