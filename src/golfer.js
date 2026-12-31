// The golfer: one skinned mesh, posed every frame by a small swing model (two-lever arms in a swing plane,
// body turn, planted feet, inverse kinematics) so the club head always comes back to the ball.
import * as THREE from 'three';
import { patch } from './materials.js';
import { loadPerson, dressPerson } from './gfx_people.js';

const V3 = THREE.Vector3, v = (x, y, z) => new V3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, D = Math.PI / 180;
const BONES = ['pelvis', 'spine', 'chest', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
// proportions used until the first person is loaded (all swing poses were tuned on this body)
const REF = {pelvis:[0,0.98,0],spine:[0,1.1,0],chest:[0,1.27,0],head:[0.005,1.535,0],uaL:[-0.005,1.445,-0.185],faL:[-0.005,1.217,-0.356],haL:[-0.005,1.0130000000000001,-0.509],thL:[0,0.935,-0.092],shL:[0.012,0.5,-0.105],ftL:[-0.012,0.085,-0.108],uaR:[-0.005,1.445,0.185],faR:[-0.005,1.217,0.356],haR:[-0.005,1.0130000000000001,0.509],thR:[0,0.935,0.092],shR:[0.012,0.5,0.105],ftR:[-0.012,0.085,0.108]};

// ---- clubs: shaft length, lie (degrees), stance, ball position (toward target), plane of the shaft
const CLUBS = {
  driver: { L: 1.12, lie: 47, stance: .29, ball: .20, head: 'driver', w: 1 }, wood: { L: 1.06, lie: 50, stance: .26, ball: .13, head: 'wood', w: 1 }, hybrid: { L: 1.01, lie: 53, stance: .24, ball: .09, head: 'hybrid', w: 1 },
  iron: { L: .95, lie: 57, stance: .215, ball: .04, head: 'iron', w: 1 }, wedge: { L: .89, lie: 61, stance: .17, ball: .0, head: 'wedge', w: .92 }, putter: { L: .86, lie: 70, stance: .15, ball: .05, head: 'putter', w: 1 },
};
// ---- poses. t: phase. th: arm lever, ka: club lever (0 = down at the ball, + = back side, - = target side)
// al/ac: how far the arm and club planes lean, r: reach, pt/ct: pelvis and chest turn (+ = away from target), sb: side bend, fb: forward bend,
// pz: weight shift (- = to target), py: height, hy/hp: head turn and pitch, el: right heel lift, kl/kr: knees in
const K = ['th', 'ka', 'al', 'ac', 'r', 'pt', 'ct', 'sb', 'fb', 'px', 'pz', 'py', 'hy', 'hp', 'el', 'ox'];
const P = (...a) => Object.fromEntries(K.map((k, i) => [k, a[i]]));
//            th    ka    al  ac  r     pt   ct    sb  fb  px    pz     py    hy   hp  el  ox
const ADDRESS = P(-3, 0, 17, 0, .985, 0, 2, 5, 33, -.085, .010, 0, 0, 38, 0, 0);
const BACK = [[0, ADDRESS],
  [.22, P(27, 34, 20, 0, .99, 10, 30, 3, 33, -.085, .020, 0, -2, 38, 0, 0)],
  [.50, P(76, 128, 30, 2, .985, 27, 63, 0, 33, -.085, .030, .004, -6, 37, 0, 0)],
  [.80, P(122, 222, 38, 8, .97, 39, 84, -3, 32, -.085, .034, .006, -10, 36, 0, 0)],
  [1.0, P(146, 262, 41, 12, .955, 45, 95, -5, 32, -.085, .034, .006, -13, 36, 0, 0)],
  [1.1, P(152, 272, 42, 13, .95, 47, 99, -5, 32, -.085, .034, .006, -14, 36, 0, 0)]];
const DOWN = [ // offsets by time share from top to contact
  [.36, P(118, 246, 37, 8, .96, 20, 76, 2, 34, -.080, -.015, -.018, -10, 38, 0, 0)],
  [.70, P(52, 158, 26, 3, .98, -14, 34, 9, 35, -.070, -.055, -.012, -5, 39, .10, 0)],
  [1.0, P(-7, 0, 17, 0, .99, -38, -16, 15, 32, -.055, -.082, .006, 0, 40, .30, 0)]];
const THRU = [ // seconds after contact
  [.050, P(-34, -46, 19, 2, .995, -50, -38, 17, 30, -.045, -.095, .012, 4, 40, .42, 0)],
  [.12, P(-78, -112, 30, 8, .98, -66, -68, 14, 24, -.035, -.115, .018, 26, 30, .62, 0)],
  [.24, P(-124, -196, 40, 22, .86, -82, -98, 7, 12, -.015, -.135, .022, 60, 14, .85, 0)],
  [.42, P(-150, -262, 46, 34, .66, -92, -118, 2, 3, .0, -.148, .024, 78, 3, 1, 0)],
  [.62, P(-154, -274, 47, 36, .62, -94, -122, 1, 1, .0, -.150, .024, 82, 1, 1, 0)],
  [.95, P(-150, -262, 46, 34, .64, -93, -118, 1, 2, .0, -.150, .024, 82, 1, 1, 0)]];
const PUTT0 = P(-1, 0, 11, 0, .93, 0, 0, 2, 40, -.10, 0, -.012, 0, 52, 0, 0);
const WATCH = P(-14, -8, 10, 18, .84, -58, -62, 0, 6, -.02, -.07, .012, 40, 4, .35, 0);

// ---- standing about between shots and in the menus. Body axes: f forward, u up from the chest, l to the golfer's left
const STANDS = {
  watch: { g: [.13, -.37, .275], d: [.50, -.85, .12], pl: [-.8, -.3, .5], h: [.075, -.405, -.295], hd: [.93, -.32, .10], hp: [-.9, -.25, -.4] },
  shoulder: { g: [.265, .015, .125], d: [-.255, .305, .035], pl: [-.15, -1, .42], h: [.06, -.405, -.29], hd: [.93, -.32, .10], hp: [-.9, -.25, -.4] },
  hip: { g: [.265, .015, .125], d: [-.255, .305, .035], pl: [-.15, -1, .42], h: [.045, -.245, -.205], hd: [.62, -.50, .55], hp: [-.45, -.05, -1] },
  cane: { head: [.17, .37], top: [.13, .30], pl: [-.75, -.4, .6], h: [.045, -.245, -.205], hd: [.62, -.50, .55], hp: [-.45, -.05, -1] },
  lean: { head: [.17, .37], top: [.13, .30], pl: [-.75, -.4, .6], h: [.06, -.405, -.29], hd: [.93, -.32, .10], hp: [-.9, -.25, -.4] },
  both: { head: [.36, 0], top: [.275, .0], pl: [-.2, -.7, .9], both: true },
};
const PRESENT = P(0, 0, 0, 0, 1, 0, 0, 0, 1.5, -.012, 0, .030, 0, 2, 0, 0);
const mix = (a, b, t, o = {}) => { for (const k of K) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
function track(keys, t) { // monotone-ish Catmull-Rom through keyed poses
  const n = keys.length; if (t <= keys[0][0]) return { ...keys[0][1] }; if (t >= keys[n - 1][0]) return { ...keys[n - 1][1] }; let i = 0; while (t > keys[i + 1][0]) i++;
  const [t1, p1] = keys[i], [t2, p2] = keys[i + 1], [t0, p0] = keys[Math.max(0, i - 1)], [t3, p3] = keys[Math.min(n - 1, i + 2)], u = (t - t1) / (t2 - t1), h = t2 - t1, o = {};
  for (const k of K) { const m1 = i ? (p2[k] - p0[k]) / (t2 - t0) * h : (p2[k] - p1[k]), m2 = i + 2 < n ? (p3[k] - p1[k]) / (t3 - t1) * h : 0; const u2 = u * u, u3 = u2 * u; o[k] = (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * p2[k] + (u3 - u2) * m2; } return o;
}

function clubGeometry(kind) { // club space: shaft runs down -Y from the butt at the origin; the face looks to -Z (target); toe toward +X
  const C = CLUBS[kind], L = C.L, geos = [], add = (g, c, rough = 0) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); geos.push(g); return g; };
  const lean = (90 - C.lie) * D; add(new THREE.CylinderGeometry(.0135, .0105, .27, 12).translate(0, -.135, 0), 0x23282b); add(new THREE.SphereGeometry(.0136, 12, 6), 0x23282b); add(new THREE.CylinderGeometry(.0068, .0050, L - .29, 8).translate(0, -.27 - (L - .29) / 2, 0), 0xc9d0d4); add(new THREE.CylinderGeometry(.0088, .0088, .03, 10).translate(0, -L + .035, 0), 0x1b1e20);
  const hd = (g, c) => add(g.rotateZ(-lean).translate(0, -L, 0), c); // head modelled level, then tipped to the lie angle
  if (kind === 'driver' || kind === 'wood' || kind === 'hybrid') { const s = { driver: 1, wood: .76, hybrid: .58 }[kind]; const g = new THREE.SphereGeometry(1, 28, 16); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y < 0) y *= .55; if (z < -.42) z = -.42 - (z + .42) * .06; p.setXYZ(i, x * .060 + .045, y * .036 + .022, z * .056 + .024); } g.scale(s, s, s); g.computeVertexNormals(); hd(g, kind === 'driver' ? 0xb4431f : 0x24494a); // persimmon driver
    hd(new THREE.BoxGeometry(.070, .036, .003).translate(.045, .021, -.001).scale(s, s, s), 0xe9e4d8); hd(new THREE.BoxGeometry(.03, .004, .05).translate(.045, .001, .03).scale(s, s, s), 0xc79a4a); }
  else if (kind === 'putter') { hd(new THREE.BoxGeometry(.100, .024, .020).translate(.012, .013, .004), 0xd4d9da); hd(new THREE.BoxGeometry(.044, .012, .038).translate(.012, .007, .032), 0xb4431f); hd(new THREE.BoxGeometry(.004, .002, .034).translate(.012, .0145, .032), 0xffffff); }
  else { const sh = new THREE.Shape(); sh.moveTo(-.008, 0); sh.lineTo(.052, -.002); sh.quadraticCurveTo(.078, .004, .078, .030); sh.quadraticCurveTo(.076, .058, .060, .057); sh.lineTo(-.004, .026); sh.quadraticCurveTo(-.012, .012, -.008, 0); const loft = kind === 'wedge' ? 48 : 30; hd(new THREE.ExtrudeGeometry(sh, { depth: .008, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 2, curveSegments: 8 }).translate(0, .002, -.004).rotateX(loft * D), 0xcfd5d8); }
  let n = 0; geos.forEach((g) => { n += g.attributes.position.count; }); const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of geos) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return out;
}

export function createGolfer(scene, assets) {
  const group = new THREE.Group(); group.name = 'golfer'; group.visible = false; scene.add(group);
  // the body: bones in golfer space, posed absolutely; the parts of whoever plays hang on them
  const rig = new THREE.Group(); group.add(rig); const J = {}, B = {}, F = {}, bones = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; B[n] = b; rig.add(b); return b; }); let hs = 1, person = null, skel = null, outfit = null, wantId = null, kB = 0; const cacheP = new Map();
  const clubMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .45 }), { key: 'club' }), club = new THREE.Mesh(new THREE.BufferGeometry(), clubMat); club.castShadow = true; club.frustumCulled = false; group.add(club); const clubGeos = {}; let kind = 'driver', C = CLUBS.driver;
  const setClub = (k) => { kind = CLUBS[k] ? k : 'iron'; C = CLUBS[kind]; club.geometry = clubGeos[kind] ||= clubGeometry(kind); };

  // ---- frames: rotation that carries the bind frame (a = along, b = side hint) onto the posed frame
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), X = v(), Y = v(), Z = v();
  const frame = (m, a, b) => { X.copy(a).normalize(); Z.crossVectors(X, b).normalize(); Y.crossVectors(Z, X); return m.makeBasis(X, Y, Z); };
  const bind = {}; const mkBind = (n, a, b) => { bind[n] = frame(new THREE.Matrix4(), a, b).clone().transpose(); };
  const DW = v(0, -1, 0), FW = v(1, 0, 0); let UA, FA, TH, SH;
  function setRig(joints, fist) { for (const n of BONES) { (J[n] ||= v()).set(...joints[n]); B[n].position.copy(J[n]); B[n].quaternion.identity(); } hs = J.pelvis.y / REF.pelvis[1]; for (const k of ['L', 'R']) { F[k] = { d: fist?.[k].d || .07 }; const a = J['fa' + k].clone().sub(J['ua' + k]); mkBind('ua' + k, a, FW); mkBind('fa' + k, J['ha' + k].clone().sub(J['fa' + k]), FW); mkBind('ha' + k, fist ? v(...fist[k].g) : v(0, 0, 1), fist ? v(...fist[k].a) : v(0, 1, 0)); mkBind('th' + k, J['sh' + k].clone().sub(J['th' + k]), FW); mkBind('sh' + k, J['ft' + k].clone().sub(J['sh' + k]), FW); mkBind('ft' + k, FW, v(0, 1, 0)); }
    UA = J.uaL.distanceTo(J.faL); FA = J.faL.distanceTo(J.haL); TH = J.thL.distanceTo(J.shL); SH = J.shL.distanceTo(J.ftL); skel = new THREE.Skeleton(bones, BONES.map((n) => new THREE.Matrix4().makeTranslation(-J[n].x, -J[n].y, -J[n].z))); }
  setRig(REF, null);
  const orient = (n, a, b, at) => { frame(mA, a, b); mB.multiplyMatrices(mA, bind[n]); B[n].quaternion.setFromRotationMatrix(mB); B[n].position.copy(at); };
  const ik = (a, tgt, l1, l2, pole, mid) => { const d = v().subVectors(tgt, a), D0 = Math.min(d.length(), l1 + l2 - .0015), L = Math.max(D0, Math.abs(l1 - l2) + .01); d.normalize(); const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c)); const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); mid.copy(a).addScaledVector(d, l1 * c).addScaledVector(p, l1 * s); return tgt.clone().copy(a).addScaledVector(d, L); };
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), qP = new THREE.Quaternion(), qS = new THREE.Quaternion(), qC = new THREE.Quaternion(), qH = new THREE.Quaternion();
  const show = v(), headPos = v(), grip = v(), cd = v(), fix = v(), ballL = v(); let aimYaw = 0, feetDY = [0, 0], left = false;
  const rest = { x: 0, z: 0 };

  let api = null;
  /** Pose the whole body. Returns nothing; headPos is where the club head ends up in golfer space. */
  function solve(p, x = {}) {
    const f = Math.max(0, x.settle || 0); // pelvis
    const drop = (-.035 - .012 * (p.fb / 33) + p.py + (C === CLUBS.putter ? .008 : 0)) * hs; const pel = v(p.px * hs, J.pelvis.y + drop, p.pz * hs + (x.lat || 0));
    const bend = p.fb * (1 + kB) * D, side = p.sb * D; // the spine leans over the ball, then the chest turns about the leaned spine
    qP.setFromEuler(E.set(0, -p.pt * D, 0, 'YXZ')); const hipTilt = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -bend * .42); Q.copy(hipTilt).multiply(qP); B.pelvis.quaternion.copy(Q); B.pelvis.position.copy(pel); const qPel = Q.clone();
    const lean = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -bend).premultiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), side)); // + side bend drops the right shoulder
    qC.copy(lean).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), -p.ct * D)); qS.copy(qPel).slerp(qC, .5);
    const at = (parent, q, a, b) => J[b].clone().sub(J[a]).applyQuaternion(q).add(parent); const spine = at(pel, qPel, 'pelvis', 'spine'), chest = at(spine, qS, 'spine', 'chest'); B.spine.position.copy(spine); B.spine.quaternion.copy(qS); B.chest.position.copy(chest); B.chest.quaternion.copy(qC);
    const hd = at(chest, qC, 'chest', 'head'); B.head.position.copy(hd); qH.setFromEuler(E.set(0, p.hy * D + (x.look || 0), 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), -(p.hp * D) - (x.nod || 0))); B.head.quaternion.copy(qH);
    const shL = at(chest, qC, 'chest', 'uaL'), shR = at(chest, qC, 'chest', 'uaR');
    // arm lever and club lever, each in its own leaned plane
    const th = p.th * D, ka = p.ka * D, al = p.al * D, back = v(0, 0, 1); const uA = v(Math.sin(al), -Math.cos(al), 0); const ac = (90 - C.lie + p.ac) * D, uC = v(Math.sin(ac), -Math.cos(ac), 0); const reach = (UA + FA + .046 * hs) * p.r;
    const hub = shL.clone().lerp(shR, x.hub ?? .16); grip.copy(hub).addScaledVector(uA, Math.cos(th) * reach).addScaledVector(back, Math.sin(th) * reach); grip.x += p.ox * hs; cd.copy(uC).multiplyScalar(Math.cos(ka)).addScaledVector(back, Math.sin(ka)).normalize();
    if (x.gripAt) { const w = x.gw, m = 4 * w * (1 - w); grip.lerp(x.gripAt, w).addScaledVector(x.fwd, .17 * hs * m); cd.multiplyScalar((1 - w) ** 2).addScaledVector(x.gripDir, w * w).addScaledVector(x.fwd, .45 * m); cd.y += .30 * m; cd.normalize(); }
    if (x.pull) { grip.addScaledVector(fix, x.pull); if (x.show) grip.addScaledVector(show, x.show * x.pull); }
    const butt = grip.clone().addScaledVector(cd, -.055 * hs); headPos.copy(butt).addScaledVector(cd, C.L * hs);
    // club: face square at the ball, opening and closing with the lever
    const side2 = v().crossVectors(cd, back); if (side2.lengthSq() < .01) side2.set(1, 0, 0); side2.normalize(); X.copy(side2).negate(); Y.copy(cd).negate(); Z.crossVectors(X, Y); mA.makeBasis(X, Y, Z); club.quaternion.setFromRotationMatrix(mA); club.position.copy(butt); club.scale.setScalar(hs);
    // hands on the grip, then the arms reach for them
    for (const k of ['L', 'R']) { const s = k === 'L' ? shL : shR; let g = k === 'L' ? grip : grip.clone().addScaledVector(cd, .072 * hs), gd = cd; const free = k === 'R' && x.free > 0; if (free) { g = g.clone().lerp(x.hand, x.free); if (x.fwd) g.addScaledVector(x.fwd, .8 * hs * x.free * (1 - x.free)); gd = cd.clone().lerp(x.handDir, x.free).normalize(); }
      const toArm = s.clone().sub(g); const along = toArm.dot(gd); toArm.addScaledVector(gd, -along); if (toArm.lengthSq() < .0025) toArm.add(v(-.2, .1, 0)); toArm.normalize(); const mixA = toArm.clone().addScaledVector(gd, -.28).normalize(); // wrists sit slightly behind the grip
      const w = g.clone().addScaledVector(mixA, F[k].d); const over = s.distanceTo(w) - (UA + FA) * .992; if (over > 0) s.addScaledVector(w.clone().sub(s).normalize(), Math.min(over, .065 * hs)); /* the shoulder blade slides forward */ if (api) api.dbg[k] = [s.distanceTo(w).toFixed(3), (UA + FA).toFixed(3)]; const pole = k === 'L' ? v(.05, -.75, -.55).lerp(v(-.10, -1, .15), ss(60, 130, -p.th)) : v(-.45, -.85, .25).lerp(v(.2, -.9, .5), ss(0, 90, -p.th)); if (free && !x.poleAbs) pole.lerp(x.handPole || v(0, -1, .4), x.free); pole.applyQuaternion(Q.identity().slerp(qC, .35)); if (x.gripAt) { if (k === 'L') pole.lerp(x.poleL, x.gw); else if (free && x.poleAbs) pole.lerp(x.handPole, x.free); } const mid = v(), wr = ik(s, w, UA, FA, pole, mid);
      const aU = mid.clone().sub(s), aF = wr.clone().sub(mid); const hinge = v().crossVectors(aU, aF); let ref = pole.clone().negate(); orient('ua' + k, aU, ref, s); // elbow point faces the pole
      const ref2 = ref.clone().addScaledVector(gd, k === 'L' ? 0 : 0); orient('fa' + k, aF, ref2, mid); orient('ha' + k, gd, wr.clone().sub(g), wr); }
    // legs: feet stay planted, the right heel comes up on the follow-through
    const st = C.stance * hs * (x.stance ?? 1), aH = J.ftL.y; for (const k of ['L', 'R']) { const sgn = k === 'L' ? -1 : 1, hip = at(pel, qPel, 'pelvis', 'th' + k), flare = (k === 'L' ? -.38 : .14); let lift = k === 'R' ? p.el : 0; const toe = v(Math.cos(flare), 0, Math.sin(flare)); if (lift) toe.lerp(v(.45, 0, -.9), lift * .75).normalize();
      const fx = rest.x, fz = sgn * st + rest.z; const dy = feetDY[k === 'L' ? 0 : 1]; const pitch = lift * 1.12; const ankle = v(fx, aH + dy, fz); if (lift) { const toeP = v(fx + Math.cos(flare) * .125 * hs, .02 + dy, fz + Math.sin(flare) * .125 * hs); ankle.copy(toeP).addScaledVector(toe, -.135 * hs * Math.cos(pitch)); ankle.y = toeP.y + (aH - .02) * Math.cos(pitch) + .135 * hs * Math.sin(pitch); }
      const pole = toe.clone().add(v(.25, 0, k === 'R' ? -p.el * .5 : 0)); const kn = v(), an = ik(hip, ankle, TH, SH, pole, kn); orient('th' + k, kn.clone().sub(hip), pole, hip); orient('sh' + k, an.clone().sub(kn), pole, kn); const fwd = toe.clone().multiplyScalar(Math.cos(pitch)).add(v(0, -Math.sin(pitch), 0)); orient('ft' + k, fwd, v(0, 1, 0).addScaledVector(toe, Math.sin(pitch)), an); }
  }

  // ---- state
  const S = { mode: 'idle', bt: 0, btV: 0, target: 0, t: 0, power: 1, done: null, from: null, react: null, rt: 0, breath: 0, vis: true, addressed: false, watchT: 0 }; let cur = { ...ADDRESS }; const putting = () => kind === 'putter';
  const addr = () => (putting() ? PUTT0 : ADDRESS); const wK = () => (kind === 'wedge' ? .93 : 1);
  function backPose(b) { if (putting()) { const p = { ...PUTT0 }, a = b * 21; p.th = -1 + a; p.ka = a * 1.05; p.ct = a * .55; p.r = PUTT0.r; return p; } const p = track(BACK, b); p.th = p.th * wK(); return p; }
  function snapFix() { const p = addr(); fix.set(0, 0, 0); solve(p, {}); fix.copy(ballL).sub(headPos); }
  function fitClub() { const sv = [fix.clone(), feetDY]; fix.set(0, 0, 0); feetDY = [0, 0]; let a = -.6, b = .9; for (let i = 0; i < 16; i++) { kB = (a + b) / 2; solve(addr(), {}); if (headPos.y > .004) a = kB; else b = kB; } fix.copy(sv[0]); feetDY = sv[1]; }
  function address(pos, yaw, k, cl0, teeH = 0) { S.last = [{ x: pos.x, y: pos.y, z: pos.z }, yaw, k, cl0, teeH];
    setClub(k || 'iron'); fitClub(); S.mode = 'address'; S.bt = S.btV = S.target = S.peak = 0; S.react = null; S.addressed = true; S.t = 0; aimYaw = yaw; feetDY = [0, 0]; fix.set(0, 0, 0); ballL.set(0, 0, 0); solve(addr(), {}); // where does the head fall for this club?
    const behind = putting() ? .035 : .045; const hx = headPos.x + (putting() ? .012 : .045 * (kind === 'driver' ? 1 : .8)), hz = -C.ball * hs * .9; const cy = Math.cos(yaw), sy = Math.sin(yaw); // golfer axes in the world: +X (toward ball) = right of aim, -Z = aim
    const gx = pos.x - (cy * hx - sy * hz), gz = pos.z - (sy * hx + cy * hz); const H = api.ground || (() => pos.y - .0214); const by = pos.y - .0214; const f = (z) => H(gx - sy * z, gz + cy * z); const yL = f(-C.stance * hs), yR = f(C.stance * hs), gy = (yL + yR) / 2; feetDY = [cl(yL - gy, -.18, .18), cl(yR - gy, -.18, .18)];
    group.position.set(gx, gy, gz); group.rotation.y = -yaw; const teeUp = Math.max(0, teeH - .016); ballL.set(hx - (putting() ? .012 : .045 * (kind === 'driver' ? 1 : .8)), by - gy + .004 + teeUp, hz + behind); snapFix(); show.set(putting() ? 0 : -.030, 0, putting() ? .02 : kind === 'driver' ? .050 : .030); S.teed = false; cur = { ...addr() }; pose(0);
  }
  function pose(dt) {
    let p, x = { pull: 1 };
    S.breath += dt; const br = Math.sin(S.breath * 1.7) * .4;
    if (S.mode === 'address') { // follow the thumb with a light spring
      const k = 1 - Math.exp(-dt * 26); S.bt += (S.target - S.bt) * k; if (S.target < .03) S.peak = S.bt; else S.peak = Math.max(S.peak || 0, S.bt); p = backPose(S.bt); x.show = 1; const calm = 1 - ss(0, .06, S.bt); p.fb += br * calm; const c = S.breath % 7.5; if (calm > .5 && !putting()) { const w = Math.sin(cl((c - 3.2) / 1.1) * Math.PI) * .9; p.th += w * 3; p.ka += w * 11; p.ct += w * 2; } const lk = ss(4.7, 5.2, c) * (1 - ss(6.2, 6.8, c)) * calm; x.look = lk * 1.12; x.nod = -lk * .52; }
    else if (S.mode === 'down') { S.t += dt; const u = cl(S.t / S.dur); const e = putting() ? u * u * (3 - 2 * u) * .5 + u * u * .5 : Math.pow(u, 1.55) * .72 + u * .28; const keys = [[0, S.from]]; if (putting()) { const q = { ...PUTT0 }; q.th = -2; q.ka = 0; keys.push([1, q]); } else { const m = cl(S.top); for (const [t, q] of DOWN) { const r = { ...q }; if (t < 1) { const f = m; r.th = lerp(S.from.th * (1 - t), q.th, f); r.ka = lerp(S.from.ka * (1 - t * .8), q.ka, f); for (const g of ['al', 'ac', 'pt', 'ct', 'sb', 'pz', 'el', 'py']) r[g] = lerp(lerp(S.from[g], DOWN[2][1][g] * .5, t), q[g], f); } else for (const g of ['pt', 'ct', 'sb', 'pz', 'el', 'fb', 'px', 'py']) r[g] = lerp(ADDRESS[g], q[g], .35 + .65 * m); keys.push([t, r]); } }
      p = track(keys, e); x.show = 1 - ss(0, .8, u); if (S.t >= S.dur) { S.mode = 'thru'; S.t -= S.dur; S.impact = keys[keys.length - 1][1]; const d = S.done; S.done = null; d?.(); } }
    else if (S.mode === 'thru') { S.t += dt; if (putting()) { const a = Math.max(5, S.peak * 24), u = cl(S.t / .42), e = 1 - Math.pow(1 - u, 2.4); p = { ...PUTT0 }; p.th = lerp(-2, -a, e); p.ka = lerp(0, -a * .98, e); p.ct = -a * .5 * e; const hold = ss(1.0, 1.8, S.t); p.hy = lerp(0, 74, hold); p.hp = lerp(52, 20, hold); p.fb = lerp(40, 26, hold); if (S.t > 2.4) S.watch = Math.min(1, S.watch + dt * 1.4); }
      else { const m = ss(.12, .8, Math.max(S.peak, S.power * .9)); const keys = [[0, S.impact]]; for (const [t, q] of THRU) { const r = { ...q }; const f = .24 + .76 * m; if (f < .999) { const lim = ss(0, .24, t); for (const g of K) r[g] = lerp(S.impact[g], q[g], lerp(1, f, lim)); r.th = lerp(q.th, Math.max(q.th, -52 - 98 * m), lim); r.ka = lerp(q.ka, Math.max(q.ka, -62 - 200 * m * m), lim); r.r = lerp(.96, q.r, m); r.hy = q.hy; r.hp = lerp(18, q.hp, m); } keys.push([t, r]); } p = track(keys, S.t); if (S.t > .9) p.ct += br * .5; if (S.t > 1.7) S.watch = Math.min(1, S.watch + dt * .9); }
      if (S.watch > 0) { const w = ss(0, 1, S.watch); p = mix(p, WATCH, w); p.fb += br * .6 * w; x.pull = 1 - w; stand(p, x, w); } }
    else if (S.mode === 'present') { const e = S.ease ||= ease(), t = S.breath + e.sd, slow = Math.sin(t * 6.283 / e.T / 2), sh = Math.sin(t * 6.283 / e.T / 2 + .5 * Math.sin(t * .31)); p = { ...PRESENT }; p.pz = sh * .020; p.pt = -sh * 4; p.ct = sh * 3; p.sb = sh * 1.6; p.fb += br * .5 + (1 - Math.abs(sh)) * .4; p.py -= .003 * Math.abs(sh); x.pull = 0; x.stance = .145 / C.stance;
      const c = (t / e.T) % 3, gl = ss(.95, 1.08, c) * (1 - ss(1.42, 1.55, c)) - ss(2.05, 2.18, c) * (1 - ss(2.4, 2.52, c)) * .7; p.hy = gl * 24 + slow * 3; p.hp = 2 + Math.sin(t * .9) * 1.2 - Math.abs(gl) * 3; stand(p, x, 1, e.name); }
    else { p = { ...WATCH }; p.fb += br * .6; x.pull = 0; stand(p, x, 1); }
    if (S.blend > 0 && S.mode === 'address' && !x.gripAt) stand({ ct: WATCH.ct }, x, ss(0, 1, S.blend));
    // the club head is steered onto the ball near the bottom of the arc, and nowhere else
    if (x.pull) x.pull *= Math.exp(-Math.pow(p.ka / 62, 2)); if (S.react) react(p, x, dt);
    if (S.blend > 0) { S.blend = Math.max(0, S.blend - dt * 3.2); mix(p, S.blendFrom, ss(0, 1, S.blend), p); } cur = p; solve(p, x); faceMove(dt);
  }
  const face = { blink: 0, next: 2, smile: 0, frown: 0, brows: 0 }; function faceMove(dt) { if (!person) return; face.next -= dt; if (face.next < 0) { face.next = 2.2 + Math.random() * 3.6; face.blink = .16; } face.blink = Math.max(0, face.blink - dt); const R = S.react, good = R && /ace|eagle|birdie|good/.test(R.name), bad = R && !good && R.name !== 'par', k = 1 - Math.exp(-dt * 7); face.smile += ((good ? 1 : R || S.mode === 'thru' ? .15 : .1) - face.smile) * k; face.frown += ((bad ? .8 : S.mode === 'address' ? .18 : 0) - face.frown) * k; face.brows += ((S.mode === 'thru' && !putting() && S.t < 2.6 ? .5 : 0) - face.brows) * k; person.morph('blink', Math.sin(face.blink / .16 * Math.PI)); person.morph('smile', face.smile); person.morph('frown', face.frown); person.morph('brows', face.brows); }

  const yq = new THREE.Quaternion(), UP = v(0, 1, 0), bodyV = (f, u, l) => v(f, u, -l).applyQuaternion(yq);
  /** Hands and club of somebody standing at ease, blended in by w. */
  function stand(p, x, w, name = 'watch') { if (w <= 0) return; const s = STANDS[name], c = B.chest.position, at = (a) => bodyV(...a).multiplyScalar(hs).add(c); yq.setFromAxisAngle(UP, -p.ct * D); x.fwd = bodyV(1, 0, 0); x.gw = w; x.poleL = bodyV(...s.pl); x.poleAbs = true;
    if (s.head) { const o = v(c.x, 0, c.z), hd = bodyV(s.head[0], 0, s.head[1]).multiplyScalar(hs).add(o), tp = bodyV(s.top[0], 0, s.top[1]).multiplyScalar(hs).add(o), L = (C.L - .055) * hs, dx = tp.distanceTo(hd); hd.y = .012; x.gripDir = v(hd.x - tp.x, -Math.sqrt(Math.max(.01, L * L - dx * dx)), hd.z - tp.z).normalize(); x.gripAt = hd.addScaledVector(x.gripDir, -L); }
    else { x.gripAt = at(s.g); const d = bodyV(...s.d).normalize(); const lim = (x.gripAt.y - .03 * hs) / ((C.L - .055) * hs); if (d.y < 0 && -d.y > lim) { d.y = 0; d.normalize().multiplyScalar(Math.sqrt(Math.max(0, 1 - lim * lim))); d.y = -lim; } x.gripDir = d; }
    if (!s.both) { x.free = w; x.hand = at(s.h); x.handDir = bodyV(...s.hd).normalize(); x.handPole = bodyV(...s.hp); } }
  /** At ease for the menus: every golfer has their own way of standing, looking about and shifting their weight. */
  const EASE = { wren: ['shoulder', 5.6], ingrid: ['cane', 7.3] }, order = ['shoulder', 'both', 'cane', 'hip', 'lean', 'shoulder'];
  const ease = () => { const id = person?.id || ''; let n = 0; for (const c of id) n = n * 31 + c.charCodeAt(0) >>> 0; const e = EASE[id]; return { name: e?.[0] || order[n % 6], T: e?.[1] || 5 + n % 7 * .5, sd: n % 100 * .13 }; };

  function react(p, x, dt) { const R = S.react; R.t += dt; const t = R.t, n = R.name, inn = ss(0, .35, t), out = 1 - ss(R.len - .5, R.len, t), w = inn * out; if (t >= R.len) { S.react = null; return; }
    if (S.mode === 'present') { x.pull = 0; } else { mix(p, WATCH, w, p); x.pull = (x.pull || 0) * (1 - w); stand(p, x, Math.max(w, x.gw || 0)); } const h0 = x.hand?.clone(); const good = { ace: 1, eagle: .95, birdie: .8, good: .4 }[n] || 0;
    if (good) { const pump = n === 'good' ? 0 : Math.exp(-Math.pow((t % .95 - .42) / .13, 2)); const up = n === 'ace' || n === 'eagle' ? ss(.5, .85, t) * (1 - ss(2.3, 2.8, t)) : 0; const c = B.chest.position; x.free = w; const hb = n === 'good' ? [.24, .40, -.20] : [.27 - up * .14 + pump * .05, lerp(.06, .14, good) + pump * .11 + up * .56, -.23 - up * .03]; yq.setFromAxisAngle(UP, -(p.ct + 14 * w) * D); x.hand = bodyV(...hb).multiplyScalar(hs).add(c); x.handDir.lerp(bodyV(.10, .25, -1), w).normalize(); x.handPole.lerp(bodyV(-.35, -1, -.45), w); if (h0) x.hand.lerp(h0, 1 - w), x.free = Math.max(w, x.gw || 0); p.py += pump * .018 * good + up * (Math.abs(Math.sin(t * 7)) * .02); p.fb -= 3 * up; p.hp -= 6 * good; p.ct += 14 * w; }
    else if (n === 'par') { x.nod = Math.sin(t * 6) * .10 * w; }
    else { const s = ss(.3, .9, t) * out; p.fb += 9 * s; p.hp += 34 * s; p.py -= .012 * s; x.look = -.5 * s + Math.sin(t * 4.2) * .16 * s; } }
  const begin = (r, len) => { S.react = { name: r, t: 0, len }; };
  api = {
    group, ground: null, address, setOutfit(o) { outfit = o; person?.setOutfit(o); },
    /** Put another golfer on the course; keeps the pose. Resolves when they are standing there. */
    async setGolfer(id) { S.ease = null; wantId = id; if (person?.id === id) return; if (!cacheP.has(id)) cacheP.set(id, loadPerson(assets, id).then((H) => (H ? dressPerson(assets, H) : null)).catch((e) => { console.error('golfer', id, e); return null; })); const p = await cacheP.get(id); if (!p) { cacheP.delete(id); return; } if (wantId !== id || person === p) return; if (person) { for (const m of person.meshes) rig.remove(m); } person = p; p.id = id; setRig(p.H.joints, p.H.fist); p.onMesh = (m) => { m.bind(skel, new THREE.Matrix4()); rig.add(m); }; for (const m of p.meshes) p.onMesh(m); p.setOutfit(outfit || {}); if (S.last) { const pr = S.mode === 'present'; api.address(...S.last); if (pr) api.present(); } else { fitClub(); pose(0); } },
    get person() { return person; }, gripWorld: (o = v()) => group.localToWorld(o.copy(grip)), dbg: {},
    setBackswing(t) { if (S.mode !== 'address') { if (!S.addressed) return; S.mode = 'address'; S.blend = 1; S.blendFrom = { ...cur }; } S.target = cl(t, 0, 1.1); }, setVisible(b) { group.visible = !!b; }, idle() { S.mode = S.addressed && S.mode === 'address' ? 'address' : 'idle'; S.target = 0; },
    strike({ power = 1, quality = 1 } = {}) { S.done?.(); if (S.mode !== 'address') S.mode = 'address'; const b = Math.max(S.bt, putting() ? .04 : .08); S.bt = b; S.top = b; S.peak = Math.max(b, S.peak || 0); S.from = backPose(b); S.power = power; S.t = 0; S.watch = 0; S.dur = putting() ? .08 + .2 * cl(b) : lerp(.075, .25, Math.sqrt(cl((b - .05) / .95))); S.mode = 'down'; return new Promise((r) => { S.done = r; }); },
    /** At ease on the spot of the last address(): upright, facing the camera side. Ends with the next address(). */
    present() { if (S.mode === 'present') return; S.mode = 'present'; S.react = null; S.blend = 0; S.done?.(); S.done = null; S.ease = null; for (let i = 0; i < 3; i++) pose(0); },
    cancel() { S.target = 0; if (S.mode !== 'address') { S.mode = 'address'; S.blend = 1; S.blendFrom = { ...cur }; } }, finish() { if (S.mode === 'down') { S.mode = 'thru'; S.t = 0; S.impact = { ...DOWN[2][1] }; S.watch = 0; const d = S.done; S.done = null; d?.(); } },
    react(n) { begin(n, { ace: 3.6, eagle: 3.2, birdie: 2.3, good: 1.7, par: 1.5 }[n] || 2.6); }, setTier() {}, update(dt) { if (!group.visible && S.mode !== 'down') return; pose(Math.min(dt, .05)); },
    get state() { return S; }, headWorld: (o = v()) => group.localToWorld(o.copy(headPos)),
  };
  S.watch = 0; S.blend = 0; S.top = 1; setClub('driver'); solve(ADDRESS, {}); return api;
}
