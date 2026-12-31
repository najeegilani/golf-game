// Flagstick with a waving cloth, a real cup with depth, and tee markers.
import * as THREE from 'three';
import { patch, U } from './materials.js';
import { CUP_R, FLAG_H } from './engine/constants.js';
export class Pin {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); this.stick = new THREE.Group(); this.g.add(this.stick);
    const poleG = new THREE.CylinderGeometry(.011, .013, FLAG_H + .12, 8, 1).translate(0, FLAG_H / 2 - .06, 0);
    this.pole = new THREE.Mesh(poleG, patch(new THREE.MeshLambertMaterial({ color: 0xfff6e6, emissive: 0x8a8274 }), { key: 'pole' })); this.pole.castShadow = true; this.stick.add(this.pole);
    const w = .62, h = .42, cg = new THREE.PlaneGeometry(w, h, 14, 5).translate(w / 2 + .012, FLAG_H - h / 2 - .02, 0);
    this.clothM = patch(new THREE.MeshLambertMaterial({ color: 0xf2561d, side: THREE.DoubleSide, emissive: 0x5a1604 }), { key: 'cloth', uniforms: { uFw: this.fw = { value: .5 } }, vPars: 'uniform float uFw;',
      vMain: `float fx = position.x / .62; float droop = (1. - uFw) * .9; transformed.y -= fx * fx * droop * .30 + fx * .03; transformed.x *= 1. - droop * .28 * fx; transformed.z += (sin(fx * 7. - uTime * (5. + uFw * 6.)) * .055 + sin(fx * 3.4 - uTime * 3.7 + position.y * 5.) * .04) * fx * (.4 + uFw);`,
      vNormal: `{ float fx = position.x / .62; float dz = cos(fx * 7. - uTime * (5. + uFw * 6.)) * .055 * 7. / .62 * fx * (.4 + uFw); objectNormal = normalize(vec3(-dz, .12, 1.)); }`,
      sun: `{ float nl = dot(geometryNormal, directLight.direction); reflectedLight.directDiffuse += directLight.color * (max(nl, 0.) + max(-nl, 0.) * .55 + .2) * BRDF_Lambert(diffuseColor.rgb); }` });
    this.cloth = new THREE.Mesh(cg, this.clothM); this.cloth.castShadow = true; this.cloth.frustumCulled = false; this.stick.add(this.cloth);
    // the hole: dark soil wall, white liner set a little below the lip
    const cup = new THREE.Group(); const wall = new THREE.Mesh(new THREE.CylinderGeometry(CUP_R, CUP_R, .16, 32, 1, true).translate(0, -.08, 0), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 v; void main(){ float d = -v.y; vec3 c = d < .022 ? vec3(.20,.13,.07) : mix(vec3(.86,.85,.80), vec3(.22,.24,.25), smoothstep(.02,.13,d)); gl_FragColor = vec4(c,1.); \n#include <colorspace_fragment>\n}' }));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(CUP_R, 24).rotateX(-Math.PI / 2).translate(0, -.15, 0), new THREE.MeshBasicMaterial({ color: 0x161a18, fog: false, toneMapped: false })); cup.add(wall, floor); this.cup = cup; this.g.add(cup); cup.traverse((o) => { o.frustumCulled = false; });
    // from far away the hole is a dark disc drawn a touch above the grass
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x10201a, transparent: true, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 })); this.disc.renderOrder = 6; this.g.add(this.disc);
    this.out = 0; this.outT = 0; this.nrm = new THREE.Vector3(0, 1, 0); this.wind = 0;
  }
  place(x, y, z, n) { this.g.position.set(x, y, z); this.nrm.set(n.x, n.y, n.z); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.nrm); this.cup.quaternion.copy(q); this.disc.quaternion.copy(q); this.cup.position.y = -.001; this.disc.position.y = .012; }
  setCup(k) { this.k = k; this.cup.scale.set(k, 1, k); }
  setWind(speed, dir) { this.wind = speed; this.cloth.rotation.y = Math.atan2(Math.cos(dir), Math.sin(dir)); this.fw.value = Math.min(1, .15 + speed / 8); }
  update(cam, dt, hPx) { this.out += (this.outT - this.out) * Math.min(1, dt * 7); this.stick.visible = this.out < .97; this.stick.position.set(-this.out * .5, this.out * 1.0, 0); this.stick.rotation.z = this.out * .5;
    const d = cam.position.distanceTo(this.g.position), px = 2 * Math.tan(cam.fov * Math.PI / 360) * d / hPx; const k = Math.max(1, px * 1.5 / .024); this.pole.scale.set(k, 1, k); const c = THREE.MathUtils.clamp(px * 17 / .62, 1, 7); this.cloth.scale.set(c, c, c); this.cloth.position.y = FLAG_H * (1 - c) + (c - 1) * .02; const far = d > 9; this.disc.visible = far; if (far) this.disc.scale.setScalar(Math.max(CUP_R * (this.k || 1), px * 1.8)); }
}
export function teeMarkers(tee, H, color = 0xf2561d) {
  const g = new THREE.Group(); const m = patch(new THREE.MeshStandardMaterial({ color, roughness: .45 }), { key: 'std' }), geo = new THREE.SphereGeometry(.075, 18, 12); const s = Math.sin(tee.yaw || 0), c = Math.cos(tee.yaw || 0);
  for (const k of [-1, 1]) { const x = tee.x + c * 2.6 * k + s * .5, z = tee.z + s * 2.6 * k - c * .5; const b = new THREE.Mesh(geo, m); b.position.set(x, H(x, z) + .06, z); b.userData.staticCaster = true; b.receiveShadow = true; g.add(b); } g.name = 'tee-markers'; return g;
}
