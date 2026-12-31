// Clubs and balls: their shapes, and one material each that turns an item's colours, finish and pattern into a surface.
import * as THREE from 'three';
import { patch } from './materials.js';

const D = Math.PI / 180, FIN = ['steel', 'raw', 'wood', 'black', 'copper', 'ceramic', 'glass', 'gold'], PAT = ['plain', 'stripe', 'half', 'dots', 'marble', 'swirl', 'star', 'glow'], BF = ['gloss', 'matte', 'pearl', 'metal'];
export const CLUBS = {
  driver: { L: 1.12, lie: 47, stance: .29, ball: .20, head: 'driver', w: 1 }, wood: { L: 1.06, lie: 50, stance: .26, ball: .13, head: 'wood', w: 1 }, hybrid: { L: 1.01, lie: 53, stance: .24, ball: .09, head: 'hybrid', w: 1 },
  iron: { L: .95, lie: 57, stance: .215, ball: .04, head: 'iron', w: 1 }, wedge: { L: .89, lie: 61, stance: .17, ball: .0, head: 'wedge', w: .92 }, putter: { L: .86, lie: 70, stance: .15, ball: .05, head: 'putter', w: 1 },
};
// a mirror needs something to mirror: sky above, ground below, a bright band where they meet, and the sun
const ENV = /* glsl */`
float gh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(gh(i), gh(i + vec3(1,0,0)), f.x), mix(gh(i + vec3(0,1,0)), gh(i + vec3(1,1,0)), f.x), f.y), mix(mix(gh(i + vec3(0,0,1)), gh(i + vec3(1,0,1)), f.x), mix(gh(i + vec3(0,1,1)), gh(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 envAt(vec3 r, float ro){ float w = .04 + ro * .7; vec3 up = skyGrad(normalize(vec3(r.x, max(r.y, 0.) + .02, r.z))); vec3 dn = mix(vec3(.10,.12,.055), uSkyHor * .42, smoothstep(-.55, 0., r.y)); vec3 c = mix(dn, up, smoothstep(-w, w, r.y)); c += uSkyHor * .5 * exp(-pow((r.y - .06) / (.10 + ro), 2.)); float s = max(dot(r, uSunDir), 0.); return c + uSunCol * pow(s, mix(260., 12., ro)) * mix(1.6, .12, ro); }`;

function skin(geo, part, rot, y, s = 1) { // remembers the level shape in aL, then tips it to the lie
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = p.getX(i); a[i * 4 + 1] = p.getY(i); a[i * 4 + 2] = p.getZ(i); a[i * 4 + 3] = part; }
  g.setAttribute('aL', new THREE.BufferAttribute(a, 4)); if (s !== 1) g.scale(s, s, s); if (rot) g.rotateZ(rot); g.translate(0, y, 0); return g;
}
function join(gs) { let n = 0; for (const g of gs) n += g.attributes.position.count; const out = new THREE.BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['aL', 4]]) { const a = new Float32Array(n * w); let o = 0; for (const g of gs) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, w)); } return out; }

function woodHead() { // face at z = 0 looking to -Z, body running back to about .108, toe +X
  const N = 72, M = 26, P = [], I = []; const W = .062, B = .108, cx = .044;
  for (let j = 0; j <= M; j++) { const e = (j / M - .5) * Math.PI, ce = Math.pow(Math.max(0, Math.cos(e)), .62), se = Math.sin(e); for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = Math.pow(Math.pow(Math.abs(c), 2.5) + Math.pow(Math.abs(s), 2.5), -1 / 2.5);
      let x = c * q * ce * W, z = s * q * ce * B / 2; const back = Math.max(0, z / (B / 2)); x = x * (1 - .24 * back * back) + .006 * back; // pear: narrower and a little toeward at the back
      let y = se > 0 ? Math.pow(se, .9) * .035 * (1 - .38 * back) : -Math.pow(-se, .55) * .026 * (1 - .30 * back); y += .006 * back; let zz = z + .040;
      if (zz < 0) { const bulge = (x * x) / .55 + (y - .004) * (y - .004) / .5; zz = bulge + zz * .05; } P.push(x + cx, y + .026, zz); } }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; if (j > 0) I.push(a, c, b); if (j < M - 1 || 1) I.push(b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const shapeIron = (wedge) => { const s = new THREE.Shape(), k = wedge ? 1.1 : 1; s.moveTo(-.010, .002); s.quadraticCurveTo(.02, -.003, .054, -.001); s.quadraticCurveTo(.080 * k, .003, .080 * k, .030 * k); s.quadraticCurveTo(.079 * k, .058 * k, .062, .058 * k); s.lineTo(.004, .034); s.quadraticCurveTo(-.012, .026, -.010, .002); return s; };
const flat = (g) => { g.deleteAttribute('uv'); return g; };

/** Club space: the shaft runs down -Y from the butt at the origin; the face looks to -Z (target); toe toward +X. */
export function clubGeometry(kind) { // parts: 0 wood head, 1 iron blade, 2 putter, 3 shaft, 4 grip, 5 ferrule, 6 hosel, 7 grip cap, 8 accent, 9 white line
  const C = CLUBS[kind], L = C.L, gs = [], lean = -(90 - C.lie) * D; const up = (g, p) => gs.push(skin(flat(g), p, 0, 0)), hd = (g, p, s) => gs.push(skin(flat(g), p, lean, -L, s));
  up(new THREE.LatheGeometry([[.0001, .004], [.008, .0035], [.0126, .001], [.0136, -.004], [.0134, -.03], [.0128, -.09], [.0116, -.17], [.0108, -.25], [.0102, -.268], [.0088, -.272], [.0068, -.273]].map((p) => new THREE.Vector2(...p)).reverse(), 20), 4); up(new THREE.CylinderGeometry(.0072, .0072, .0016, 16).translate(0, .0042, 0), 7);
  const s0 = -.27, s1 = -L + .055, st = 7, pr = []; for (let i = 0; i <= st; i++) { const r = .0070 - i / st * .0020; const y = s0 + (s1 - s0) * i / st; if (i) pr.push([r + .00028, y + .001]); pr.push([r, y]); } up(new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(...p)).reverse(), 14), 3);
  up(new THREE.CylinderGeometry(.0058, .0076, .024, 16).translate(0, -L + .066, 0), 5); up(new THREE.CylinderGeometry(.0074, .0076, .0026, 16).translate(0, -L + .0568, 0), 8);
  if (kind === 'driver' || kind === 'wood' || kind === 'hybrid') { const s = { driver: 1, wood: .78, hybrid: .62 }[kind]; up(new THREE.CylinderGeometry(.0074, .0092, .050, 18).translate(0, -L + .030, 0), 6); hd(woodHead(), 0, s); }
  else if (kind === 'putter') { up(new THREE.CylinderGeometry(.0062, .0062, .05, 14).translate(0, -L + .030, 0), 6); const s = new THREE.Shape(); s.moveTo(-.052, 0); s.lineTo(.066, 0); s.lineTo(.066, .012); s.bezierCurveTo(.064, .055, .040, .068, .032, .068); s.lineTo(.026, .068); s.lineTo(.026, .026); s.lineTo(-.012, .026); s.lineTo(-.012, .068); s.lineTo(-.018, .068); s.bezierCurveTo(-.026, .068, -.050, .055, -.052, .012); s.closePath();
    hd(new THREE.ExtrudeGeometry(s, { depth: .014, bevelEnabled: true, bevelSize: .0022, bevelThickness: .0022, bevelSegments: 3, curveSegments: 14 }).rotateX(Math.PI / 2).translate(0, .018, -.004), 2); hd(new THREE.BoxGeometry(.112, .025, .012).translate(.007, .0135, -.002), 2); hd(new THREE.BoxGeometry(.034, .002, .040).translate(.007, .010, .044), 8); for (const x of [.007, -.004, .018]) hd(new THREE.BoxGeometry(x === .007 ? .0022 : .0010, .0010, .034).translate(x, .0114, .044), 9); hd(new THREE.BoxGeometry(.0022, .0010, .010).translate(.007, .0264, -.002), 9); }
  else { const w = kind === 'wedge', loft = (w ? 48 : 30) * D, sh = shapeIron(w), o = { bevelEnabled: true, bevelSize: .0016, bevelThickness: .0016, bevelSegments: 3, curveSegments: 14 }; up(new THREE.CylinderGeometry(.0070, .0078, .066, 18).translate(0, -L + .026, 0), 6);
    const tip = (g, p) => { const n = skin(flat(g), p, 0, 0); n.rotateX(loft); n.rotateZ(lean); n.translate(0, -L, 0); gs.push(n); };
    tip(new THREE.ExtrudeGeometry(sh, { depth: .0045, ...o }).translate(0, .002, -.004), 1); const rim = shapeIron(w), hole = new THREE.Path(shapeIron(w).getPoints(10).map((p) => new THREE.Vector2((p.x - .036) * .74 + .037, (p.y - .026) * .66 + (w ? .032 : .030)))); rim.holes.push(hole); tip(new THREE.ExtrudeGeometry(rim, { depth: .0055, ...o, bevelSize: .0010 }).translate(0, .002, .0016), 1); tip(new THREE.BoxGeometry(.026, .0045, .0022).translate(.036, .021, .0034), 8); }
  const g = join(gs); g.computeBoundingSphere(); return g;
}

const P5 = () => ({ uC: { value: [0xc9ced3, 0xe6e9ec, 0xb9bec4, 0x23262a, 0xb8412f].map((c) => new THREE.Color(c)) }, uFin: { value: 0 } });
export function clubMaterial() {
  const un = P5(), m = patch(new THREE.MeshStandardMaterial({ roughness: .3, metalness: .5 }), { key: 'club2', uniforms: un, vPars: 'attribute vec4 aL; varying vec4 vL;', vMain: 'vL = aL;',
    fPars: ENV + /* glsl */`varying vec4 vL; uniform vec3 uC[5]; uniform float uFin; float gRo, gMe, gCo, gLit; vec3 gTi;
      float ln(float x, float w){ float f = fwidth(x) + 1e-6; return clamp((w - abs(x)) / f + .5, 0., 1.); }`,
    fColor: /* glsl */`{ vec3 q = vL.xyz; float part = floor(vL.w + .5), fin = floor(uFin + .5); vec3 c = uC[0]; gRo = .28; gMe = 1.; gCo = 0.; gLit = 0.; float seeFar = 1. - smoothstep(.0014, .005, fwidth(q.x) + fwidth(q.y));
      bool head = part < 2.5 || part == 6.; vec3 h = q * 90.;
      if (head) { // body of the head by finish
        if (fin == 0.) { float b = gn(vec3(q.x * 60., q.y * 1800., q.z * 1800.)); c *= mix(1., .86 + .24 * b, seeFar); gRo = .22 + .10 * b * seeFar; }
        else if (fin == 1.) { float b = gn(h * .7) * .6 + gn(h * 2.7) * .4; c = mix(c, vec3(.36,.17,.08), smoothstep(.45, .8, b) * .7) * (.75 + .5 * gn(h * 6.)); gRo = .42 + .3 * b; gMe = .85; }
        else if (fin == 2.) { if (part == 0.) { float r = length(vec2(q.y * 3. + .02, q.x * .35 + gn(q * 40.) * .012)) * 420.; float g = sin(r + gn(q * 60.) * 3.) * .5 + .5; c = mix(c * .62, c * 1.55, g) * (.85 + .3 * gn(vec3(q.x * 90., q.y * 900., q.z * 900.))); gRo = .32; gMe = 0.; gCo = 1.; } else { c = uC[1] * .8 * (.82 + .3 * gn(h * 1.4)); gRo = .38; gMe = .9; } }
        else if (fin == 3.) { gRo = .30; gMe = .35; gCo = .9; if (part == 0. && q.y > .026) { vec2 w = q.xz * 520.; float t = step(.5, fract((floor(w.x) + floor(w.y)) * .25)); c *= mix(1., .8 + .7 * t, seeFar); } }
        else if (fin == 4.) { float b = gn(h * .55) * .6 + gn(h * 1.9) * .4; c = mix(c, c * vec3(1.25,.9,.72), b); float pt = smoothstep(.62, .82, b) * .75; c = mix(c, uC[4], pt); gMe = 1. - pt; gRo = .2 + .4 * pt; }
        else if (fin == 5.) { gMe = 0.; gRo = .18; gCo = 1.6; vec2 w = q.xz * 60. + 1.5; if (part == 1.) w = q.xy * 70.; float a = sin(w.x * 2.1 + sin(w.y * 1.7) * 1.4) + sin(w.y * 2.6 + cos(w.x * 1.3) * 1.6); float br = ln(a, .16 + .10 * gn(vec3(w * 1.5, 1.))) * (part == 6. ? 0. : 1.); c = mix(c, uC[4], br * .85); }
        else if (fin == 6.) { gMe = 0.; gRo = .06; gCo = 2.2; float k = gn(h * .8 + gn(h * 1.6) * 2.); float cr = ln(k - .5, .012); c = mix(c * .82, uC[1], cr * .8 + .35 * gn(h * .5)); gLit = .16 + .25 * cr; }
        else { gRo = .16 + .06 * gn(vec3(q.x * 60., q.y * 1800., q.z * 1800.)) * seeFar; }
      }
      if (part == 0.) { float face = smoothstep(.0075, .0068, q.z - (q.x - .044) * (q.x - .044) / .55) * step(-.02, q.y); 
        if (face > .0) { vec3 f = uC[1]; vec2 p = (q.xy - vec2(.044, .030)); float gr = ln(fract(q.y / .0052) - .5, .11) * step(.012, abs(p.x)) * step(abs(p.x), .042) * step(length(p * vec2(.55, 1.4)), .027); f *= 1. - .62 * gr * seeFar; float edge = ln(length(p * vec2(.60, 1.35)) - .0315, .0006); f = mix(f, uC[4], edge); c = mix(c, f, face); if (fin != 5. && fin != 6.) { gRo = mix(gRo, .34, face); gMe = mix(gMe, .8, face); gCo *= 1. - face; } gLit *= 1. - face; }
        else { float seam = ln(q.y - .0265 - .0055 * max(0., (q.z - .04) / .054), .0011); float sole = step(q.y, .025); if (fin != 2. && fin != 6. && fin != 5.) c = mix(c, c * .42, sole); c = mix(c, uC[4], seam); vec2 a = q.xz - vec2(.044, .0135); float mark = ln(abs(a.x) * .9 + a.y, .0016) * step(abs(a.x), .008) * step(.03, q.y); c = mix(c, uC[4], mark); float wt = length(q.xz - vec2(.047, .080)); c = mix(c, uC[4], sole * ln(wt - .009, .0012)); c = mix(c, vec3(.75), sole * step(wt, .0065) * .7); float st = sole * step(abs(q.z - .045), .004) * step(abs(q.x - .044), .040) * step(.5, fract((q.x + q.z) * 110.)); c = mix(c, uC[4], st); if (seam + mark > .5) { gMe = .2; gCo = 1.; } } }
      else if (part == 1.) { if (q.z < -.0052) { float gr = ln(fract(q.y / .0046) - .5, .10) * step(.006, q.x) * step(q.x, .060) * step(.006, q.y) * step(q.y, .012 + .72 * max(q.x, .02)) * step(q.y, .052); if (fin != 5. && fin != 6.) { c = mix(c, uC[1], .85); gMe = fin == 2. ? .8 : gMe; } c *= 1. - .7 * gr * seeFar; float blast = step(.0055, q.x) * step(q.x, .0605) * step(.005, q.y); gRo = mix(gRo, max(gRo, .42), blast); gCo *= 1. - .6 * blast; } else if (q.z > -.001 && q.z < .0018) { c *= .5; gRo = .5; } }
      else if (part == 2.) { if (q.z < -.0072) { vec2 p = q.xy - vec2(.007, .0135); float ins = step(abs(p.x), .032) * step(abs(p.y), .0085); c = mix(c, uC[1], ins); vec2 g2 = fract(p / .0032) - .5; c *= 1. - .5 * ins * step(length(g2), .28) * seeFar; gRo = mix(gRo, .45, ins); } }
      else if (part == 3.) { c = uC[2]; if (fin == 2.) { c *= .7 + .6 * gn(vec3(q.x * 500., q.y * 16., q.z * 500.)); gMe = 0.; gRo = .4; gCo = .7; } else if (fin == 3.) { float t = step(.5, fract((floor(atan(q.z, q.x) * 6.) + floor(q.y * 260.)) * .25)); c *= mix(1., .75 + .8 * t, seeFar); gMe = .2; gCo = 1.; gRo = .3; } else { gMe = fin == 5. || fin == 6. ? .3 : 1.; gRo = .2; gCo = gMe < .5 ? 1. : 0.; } float bd = ln(fract((q.y + .30) / .012) - .5, .16) * step(-.325, q.y) * step(q.y, -.289); c = mix(c, uC[4], bd); }
      else if (part == 4.) { c = uC[3]; gMe = 0.; gRo = .82; float an = atan(q.z, q.x) / 6.2832; if (fin == 2. || fin == 4. || fin == 7.) { float w = fract(q.y / .018 + an); c *= .8 + .5 * smoothstep(0., .22, w) * smoothstep(1., .9, w); c *= .86 + .28 * gn(q * 900.); gRo = .6; } else { vec2 w = vec2(an * 22., q.y / .0042); float d = max(abs(fract(w.x + w.y) - .5), abs(fract(w.x - w.y) - .5)); c *= mix(1., 1.35 - .8 * smoothstep(.3, .48, d), seeFar); float rg = ln(q.y + .235, .0016) + ln(q.y + .022, .0014); c = mix(c, uC[4], min(rg, 1.)); } }
      else if (part == 5.) { c = vec3(.02); gMe = 0.; gRo = .25; gCo = 1.; }
      else if (part == 7. || part == 8.) { c = uC[4]; gMe = .35; gRo = .3; gCo = .7; } else if (part == 9.) { c = vec3(.92); gMe = 0.; gRo = .5; }
      gTi = c; diffuseColor.rgb = c; }`,
    fNormal: 'roughnessFactor = gRo; metalnessFactor = gMe * .92;', 
    fOut: /* glsl */`{ vec3 wn = inverseTransformDirection(normal, viewMatrix), vd = normalize(vWP - uCam), r = reflect(vd, wn); float f = pow(1. - max(dot(-vd, wn), 0.), 5.); vec3 e = envAt(r, gRo); outgoingLight += e * (gMe * mix(gTi, vec3(1.), f * .8) * (1. - gRo * .45) + (1. - gMe) * (gCo * (.05 + .75 * f) + .04 * (1. - gRo))) + gTi * gLit * (uSkyHor * .8 + uSunCol * .3 * max(dot(wn, uSunDir) * -.5 + .5, 0.)); }` });
  m.setSet = (it) => { const l = it?.look; if (!l) return; ['head', 'face', 'shaft', 'grip', 'accent'].forEach((k, i) => l[k] && un.uC.value[i].set(l[k])); un.uFin.value = Math.max(0, FIN.indexOf(it.finish)); }; return m;
}

function dimples() { // about as many as on a real ball, laid in rings
  const c = document.createElement('canvas'), W = 1024, H = 512; c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const R = 16;
  for (let j = 0; j < R; j++) { const v = (j + .5) / R, s = Math.sin(v * Math.PI), n = Math.max(3, Math.round(34 * s)); for (let i = 0; i <= n; i++) { const x = (i + (j & 1) * .5) / n * W, y = v * H; for (const ox of [0, -W]) { g.save(); g.translate(x + ox, y); g.scale(1 / Math.max(.12, s), 1); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 13.4); gr.addColorStop(0, '#6a6a6a'); gr.addColorStop(.6, '#8a8a8a'); gr.addColorStop(.92, '#f2f2f2'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 13.4, 0, 7); g.fill(); g.restore(); } } }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; return t;
}
export function ballMaterial(emis = .36) {
  const un = { uA: { value: new THREE.Color(1, 1, 1) }, uB: { value: new THREE.Color(.7, .7, .7) }, uPat: { value: 0 }, uBf: { value: 0 }, uEm: { value: emis } };
  const m = patch(new THREE.MeshStandardMaterial({ roughness: .34, bumpMap: dimples(), bumpScale: 1.6 }), { key: 'ball2', uniforms: un, vPars: 'varying vec3 vOb;', vMain: 'vOb = position;',
    fPars: ENV + /* glsl */`varying vec3 vOb; uniform vec3 uA, uB; uniform float uPat, uBf, uEm; float gGl;
      float cut(float x){ return clamp(x / (fwidth(x) + 1e-6) + .5, 0., 1.); }
      float star5(vec2 p, float r){ float a = atan(p.x, p.y), k = 1.2566; a = mod(a + k * .5, k) - k * .5; vec2 q = length(p) * vec2(cos(a), abs(sin(a))); vec2 t = vec2(r, 0.), i = r * .45 * vec2(cos(.6283), sin(.6283)); vec2 e = i - t; return -((q.x - t.x) * e.y - (q.y - t.y) * e.x) / length(e); }`,
    fColor: /* glsl */`{ vec3 d = normalize(vOb); vec3 c = uA; float p = floor(uPat + .5); gGl = 0.; float ink = 0.;
      if (p == 0. || p == 3.) { }
      if (p == 0.) { float s = abs(d.x), l = cut(.030 - abs(d.y - .02)) * cut(.52 - s) * step(.12, s); float ar = cut(.07 - abs(d.y - .02) - max(0., s - .50) * .9) * step(.50, s) * step(s, .58); ink = max(l, ar) * step(0., d.z); c = mix(c, dot(uA, vec3(.33)) > .35 ? uB * .45 : uB, ink); }
      else if (p == 1.) { ink = cut(.20 - abs(d.y)); c = mix(c, uB, ink); c = mix(c, uA * .55 + uB * .1, cut(.018 - abs(abs(d.y) - .245))); }
      else if (p == 2.) { ink = cut(d.y); c = mix(uB, uA, ink); c = mix(c, vec3(.94), cut(.030 - abs(d.y))); }
      else if (p == 3.) { float g = 1.618034; vec3 a = abs(d) / sqrt(1. + g * g); vec3 s = sign(d + 1e-6); vec3 n = d / sqrt(1. + g * g); float m = max(max(max(abs(n.y + g * n.z), abs(n.y - g * n.z)), max(abs(n.x + g * n.y), abs(n.x - g * n.y))), max(abs(n.z + g * n.x), abs(n.z - g * n.x))); ink = cut(m - .955); c = mix(c, uB, ink); }
      else if (p == 4.) { vec3 q = d * 2.1; q += 1.6 * vec3(gn(q * 1.3 + 3.), gn(q * 1.3 + 17.), gn(q * 1.3 + 31.)); float v1 = gn(q * 1.6); float vein = 1. - smoothstep(0., .10, abs(v1 - .5)); float cloud = smoothstep(.40, .75, gn(q * .9 + 7.)); ink = max(vein * .9, cloud * .75); c = mix(c, uB, ink); }
      else if (p == 5.) { float a = atan(d.z, d.x) + d.y * 2.6; ink = cut(sin(a * 5.) * max(.04, sqrt(1. - d.y * d.y))); c = mix(c, uB, ink); }
      else if (p == 6.) { vec3 a = abs(d); vec2 q; if (a.z > a.x && a.z > a.y) q = vec2(d.x, d.y) / a.z; else if (a.x > a.y) q = vec2(d.z, d.y) / a.x; else q = vec2(d.x, d.z) / a.y; float s = star5(q, .66); ink = cut(s); c = mix(c, uB, ink); c = mix(c, uB, cut(.022 - abs(s + .085))); }
      else if (p == 7.) { vec3 q = d * 3.2; q += vec3(gn(q + uTime * .10), gn(q + 9.), gn(q + 21.)) * 1.3; float a = abs(gn(q) - .5), b = abs(gn(q * 1.9 + 5.) - .5); float cr = max(1. - smoothstep(.0, .055, a), .6 * (1. - smoothstep(0., .05, b))); ink = cr; c = mix(c, uB, cr); gGl = cr * (1.0 + .25 * sin(uTime * 2.4)) + .06; }
      if (uBf > 1.5 && uBf < 2.5) { vec3 wn = normalize(vWN); float f = 1. - abs(dot(wn, normalize(uCam - vWP))); c = mix(c, .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + f * 1.3 + d.y * .3)), .20 + .18 * f); }
      diffuseColor.rgb = c; }`,
    fNormal: 'roughnessFactor = uBf < .5 ? .26 : uBf < 1.5 ? .85 : uBf < 2.5 ? .30 : .30; metalnessFactor = uBf > 2.5 ? .85 : 0.;',
    fOut: /* glsl */`{ vec3 wn = inverseTransformDirection(normal, viewMatrix), vd = normalize(vWP - uCam), r = reflect(vd, wn); float f = pow(1. - max(dot(-vd, wn), 0.), 5.); bool me = uBf > 2.5; vec3 e = envAt(r, me ? .30 : .12); outgoingLight += e * (me ? diffuseColor.rgb * .85 + f * .3 : vec3(uBf > .5 && uBf < 1.5 ? .02 + .10 * f : .05 + .55 * f)) + diffuseColor.rgb * uEm * (me ? .3 : 1.) + uB * gGl * 1.1; }` });
  m.setBall = (it) => { if (!it) return; un.uA.value.set(it.color); un.uB.value.set(it.color2 || it.color); un.uPat.value = Math.max(0, PAT.indexOf(it.pattern)); un.uBf.value = Math.max(0, BF.indexOf(it.finish)); }; return m;
}
