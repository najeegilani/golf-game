// STUB by the lead, owned by the graphics thread. Plain shapes, correct behaviour.
import * as THREE from 'three';
const COL = { tee: 0x6fae52, fairway: 0x63a548, semi: 0x4f8f3d, rough: 0x3f7a36, deep: 0x33652f, bunker: 0xe3d3a4, waste: 0xc9b283, fringe: 0x62ab50, green: 0x7cc35d, path: 0xa39a88, water: 0x2a5a66, ob: 0x3c5d33, rock: 0x777777 };
export function createGraphics(canvas, { tier = 'medium' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9c9dd); scene.fog = new THREE.Fog(0xa9c9dd, 300, 900);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 3000);
  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x556644, 1.4)); const sun = new THREE.DirectionalLight(0xffe2b8, 2.4); sun.position.set(80, 40, -60); scene.add(sun);
  let world = null, hole = null, pinY = 0;
  const ballM = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff })); scene.add(ballM);
  const flag = new THREE.Group(); const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.3), new THREE.MeshBasicMaterial({ color: 0xffffff })); pole.position.y = 1.15;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.45), new THREE.MeshBasicMaterial({ color: 0xe5482d, side: 2 })); cloth.position.set(0.35, 2.05, 0);
  const cupM = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), new THREE.MeshBasicMaterial({ color: 0x111111 })); cupM.rotation.x = -Math.PI / 2; cupM.position.y = 0.012; flag.add(pole, cloth, cupM); scene.add(flag);
  const mkLine = c => { const l = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.9 })); l.frustumCulled = false; scene.add(l); return l; };
  const aimL = mkLine(0xffffff), trailL = mkLine(0xffd9a0), ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, side: 2, transparent: true, depthTest: false })); ring.rotation.x = -Math.PI / 2; scene.add(ring);
  const setPts = (l, p) => { l.visible = !!(p && p.length > 1); if (l.visible) { l.geometry.dispose(); l.geometry = new THREE.BufferGeometry().setFromPoints(p.map(q => new THREE.Vector3(q.x, q.y, q.z))); } };
  const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2), new THREE.MeshStandardMaterial({ color: 0xc8553d })); scene.add(man); let trail = [];
  const g = {
    scene, camera, renderer,
    async buildHole(h) { hole = h; if (world) { scene.remove(world); world.traverse(o => { o.geometry && o.geometry.dispose(); }); }
      world = new THREE.Group(); const b = h.bounds, s = 3, nx = Math.ceil((b.maxX - b.minX) / s), nz = Math.ceil((b.maxZ - b.minZ) / s), pos = [], col = [], idx = [], c = new THREE.Color();
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = b.minX + i * s, z = b.minZ + j * s; pos.push(x, h.heightAt(x, z), z); c.setHex(COL[h.surfaceAt(x, z)] || 0x3f7a36); col.push(c.r, c.g, c.b); if (i < nx && j < nz) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); world.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
      for (const w of h.waters) { const sh = new THREE.Shape(w.poly.map(p => new THREE.Vector2(p[0], -p[1]))), m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0x2f7186, roughness: 0.1 })); m.rotation.x = -Math.PI / 2; m.position.y = w.level; world.add(m); }
      const tg = new THREE.ConeGeometry(1, 1, 7); tg.translate(0, 0.5, 0); const im = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x2f5a35 }), h.trees.length || 1), m4 = new THREE.Matrix4(); h.trees.forEach((t, i) => { m4.makeScale(t.r, t.h, t.r); m4.setPosition(t.x, h.heightAt(t.x, t.z), t.z); im.setMatrixAt(i, m4); }); im.count = h.trees.length; im.frustumCulled = false; world.add(im); scene.add(world); },
    setPin(x, z) { pinY = hole.heightAt(x, z); flag.position.set(x, pinY, z); },
    ball: { set(p, vis = true) { ballM.visible = vis; if (!vis) return; const d = camera.position.distanceTo(p); ballM.scale.setScalar(Math.max(0.0214, d * 0.0028)); ballM.position.set(p.x, p.y, p.z); }, trailStart() { trail = []; setPts(trailL, null); }, trailPush(p) { trail.push({ ...p }); setPts(trailL, trail); }, trailEnd() { }, trailClear() { trail = []; setPts(trailL, null); } },
    golfer: { address(p, yaw) { man.position.set(p.x - Math.cos(yaw) * 0.8, p.y + 0.85, p.z - Math.sin(yaw) * 0.8); }, setBackswing() {}, strike: () => new Promise(r => setTimeout(r, 240)), finish() {}, react() {}, setVisible(v) { man.visible = v; }, idle() {}, cancel() {}, setLook() {} },
    fx: { divot() {}, sand() {}, splash() {}, cupDrop() {}, confetti() {}, leafHit() {}, bounce() {} },
    aim: { setLine(p) { setPts(aimL, p); }, setLanding(p, r) { ring.visible = !!p; if (p) { ring.position.set(p.x, p.y + 0.15, p.z); ring.scale.setScalar(r); } } },
    green: { showSlope() {} }, setFlag(state) { pole.visible = cloth.visible = state !== 'out'; }, setWind() {}, setLook() {}, setPreview() {},
    setTier(t) { tier = t; }, getTier: () => tier, setTimeOfDay() {}, resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }, render() { renderer.render(scene, camera); }, stats: () => ({ tier, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
  };
  g.resize(); setPts(aimL, null); ring.visible = false; return g;
}
