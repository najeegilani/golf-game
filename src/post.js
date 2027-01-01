// Cinematic finish: the scene is drawn into a high-range buffer, then bloom, sun shafts, the game's tone curve,
// a gentle grade, vignette and fine grain are laid over it in one last pass. Off on the low tier, and it steps
// aside by itself if a phone cannot keep up (see graphics.js).
import * as THREE from 'three';

const QUAD_VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LUM = 'float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }';
// The same curve as CustomToneMapping in materials.js. Keep the two in step.
const TONE = /* glsl */`vec3 toneMap(vec3 color, float exposure){
  color *= exposure;
  float l = dot(color, vec3(.2126,.7152,.0722));
  color = max(mix(vec3(l), color, 1.0), 0.);
  float x = min(color.r, min(color.g, color.b));
  float off = x < .08 ? x - 6.25 * x * x : .04;
  color -= off * .35;
  float peak = max(color.r, max(color.g, color.b));
  const float sc = .68;
  if (peak < sc) return color;
  float d = 1. - sc; float np = 1. - d * d / (peak + d - sc);
  color *= np / peak;
  float g = 1. - 1. / (.12 * (peak - np) + 1.);
  return mix(color, vec3(np), g);
}
vec3 toSRGB(vec3 c){ return mix(1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, c * 12.92, step(c, vec3(.0031308))); }`;

export function createPost(renderer) {
  const gl = renderer.getContext(), ext = renderer.extensions;
  const hdr = ext.has('EXT_color_buffer_half_float') || ext.has('EXT_color_buffer_float');
  const samples = hdr && ext.has('EXT_color_buffer_float') ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0) : 0;
  const sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: true, samples });
  const mk = (depth = false) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const bright = mk(), bloomA = mk(), bloomB = mk(), bloomC = mk(), bloomD = mk(), bloomE = mk(), rays = mk();
  for (const t of [bright, bloomA, bloomB, bloomC, bloomD, bloomE, rays]) { t.texture.wrapS = t.texture.wrapT = THREE.ClampToEdgeWrapping; }
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: QUAD_VS, fragmentShader: frag });
  const sun = new THREE.Color(1, .85, .65);

  // 1. bright pass + box downsample to a quarter
  const mBright = pass(/* glsl */`precision highp float; uniform sampler2D t; uniform vec2 px; uniform float th, knee; varying vec2 v; ${LUM}
    void main(){ vec3 c = (texture2D(t, v + px * vec2(-1., -1.)).rgb + texture2D(t, v + px * vec2(1., -1.)).rgb + texture2D(t, v + px * vec2(-1., 1.)).rgb + texture2D(t, v + px * vec2(1., 1.)).rgb) * .25;
      c = min(c, vec3(24.)); float b = max(c.r, max(c.g, c.b)); float w = smoothstep(th, th + knee, b); gl_FragColor = vec4(c * w, 1.); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1.3 }, knee: { value: .9 } });

  // 2. separable gaussian
  const mBlur = pass(/* glsl */`precision highp float; uniform sampler2D t; uniform vec2 dir; varying vec2 v;
    void main(){ vec3 c = texture2D(t, v).rgb * .227027; c += (texture2D(t, v + dir * 1.3846).rgb + texture2D(t, v - dir * 1.3846).rgb) * .316216; c += (texture2D(t, v + dir * 3.2308).rgb + texture2D(t, v - dir * 3.2308).rgb) * .070270; gl_FragColor = vec4(c, 1.); }`,
    { t: { value: null }, dir: { value: new THREE.Vector2() } });
  // 3. box downsample
  const mDown = pass(/* glsl */`precision highp float; uniform sampler2D t; uniform vec2 px; varying vec2 v;
    void main(){ gl_FragColor = vec4((texture2D(t, v + px * vec2(-1., -1.)).rgb + texture2D(t, v + px * vec2(1., -1.)).rgb + texture2D(t, v + px * vec2(-1., 1.)).rgb + texture2D(t, v + px * vec2(1., 1.)).rgb) * .25, 1.); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() } });

  // 4. sun shafts: march from each pixel toward the sun through the bright sky
  const mRays = pass(/* glsl */`precision highp float; uniform sampler2D t; uniform vec2 sun; uniform float aspect, on, gain; uniform vec3 sunCol; varying vec2 v; ${LUM}
    void main(){ if (on < .5) { gl_FragColor = vec4(0.); return; } vec2 d = (sun - v); float len = length(d * vec2(aspect, 1.)); const int N = 22;
      vec2 st = d * (.92 / float(N)); vec2 uv = v; float acc = 0., w = 1.;
      for (int i = 0; i < N; i++) { uv += st; vec2 q = clamp(uv, 0., 1.); vec3 s = texture2D(t, q).rgb; float l = lum(s); float edge = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        acc += smoothstep(1.6, 4.5, l) * w * edge; w *= .94; }
      acc *= gain / float(N) * exp(-len * 4.5); gl_FragColor = vec4(sunCol * acc, 1.); }`,
    { t: { value: null }, sun: { value: new THREE.Vector2(.5, .5) }, aspect: { value: 1 }, on: { value: 0 }, gain: { value: 26 }, sunCol: { value: new THREE.Color() } });

  // 5. composite
  const mOut = pass(/* glsl */`precision highp float; uniform sampler2D t, b1, b2, ry; uniform float exposure, bloom, raysOn, grain, vig, aspect, frame, sat, con; varying vec2 v; ${LUM}
    ${TONE}
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){ vec3 c = texture2D(t, v).rgb;
      vec3 bl = texture2D(b1, v).rgb * .55 + texture2D(b2, v).rgb * .85; c += bl * bloom;
      if (raysOn > .5) c += texture2D(ry, v).rgb;
      c = toSRGB(toneMap(c, exposure));
      c = mix(vec3(lum(c)), c, sat); c = clamp((c - .5) * con + .5, 0., 1.);
      vec2 q = (v - .5) * vec2(1.02, 1.0); float r = length(q); c *= 1. - vig * smoothstep(.30, .95, r) * (1. - .18 * (1. - r));
      float n = hash(gl_FragCoord.xy + vec2(frame * 17.0, frame * 31.0)) - .5; c += n * grain * (1. - .55 * lum(c));
      c += (hash(gl_FragCoord.xy * 1.37 + frame) - .5) / 255.;
      gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`,
    { t: { value: null }, b1: { value: null }, b2: { value: null }, ry: { value: null }, exposure: { value: 1 }, bloom: { value: .5 }, raysOn: { value: 0 }, grain: { value: .014 }, vig: { value: .32 }, aspect: { value: 1 }, frame: { value: 0 }, sat: { value: 1.06 }, con: { value: 1.035 } });

  let W = 4, H = 4, frame = 0;
  function setSize(w, h) {
    W = Math.max(4, w | 0); H = Math.max(4, h | 0); sceneRT.setSize(W, H);
    const qw = Math.max(2, W >> 2), qh = Math.max(2, H >> 2), ew = Math.max(2, qw >> 1), eh = Math.max(2, qh >> 1);
    bright.setSize(qw, qh); bloomA.setSize(qw, qh); bloomB.setSize(qw, qh); bloomC.setSize(ew, eh); bloomD.setSize(ew, eh); bloomE.setSize(ew, eh); rays.setSize(qw, qh);
    mBright.uniforms.px.value.set(.5 / qw, .5 / qh); mDown.uniforms.px.value.set(.5 / ew, .5 / eh);
  }
  const v3 = new THREE.Vector3();
  const draw = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qs, cam); };
  /** Draw scene into the high-range buffer. Finish with present(). */
  function begin() { renderer.setRenderTarget(sceneRT); }
  /** Bloom, shafts and finish, onto the screen. o: {rays, bloom, grain, vig, sat, con, sunOn, sunCol} */
  function present(camera, o = {}) {
    frame++;
    // bloom
    mBright.uniforms.t.value = sceneRT.texture; draw(mBright, bright);
    mBlur.uniforms.t.value = bright.texture; mBlur.uniforms.dir.value.set(1 / bright.width, 0); draw(mBlur, bloomA);
    mBlur.uniforms.t.value = bloomA.texture; mBlur.uniforms.dir.value.set(0, 1 / bright.height); draw(mBlur, bloomB);
    mDown.uniforms.t.value = bloomB.texture; draw(mDown, bloomC);
    mBlur.uniforms.t.value = bloomC.texture; mBlur.uniforms.dir.value.set(1.4 / bloomC.width, 0); draw(mBlur, bloomD);
    mBlur.uniforms.t.value = bloomD.texture; mBlur.uniforms.dir.value.set(0, 1.4 / bloomC.height); draw(mBlur, bloomE);
    // sun shafts
    let raysOn = 0; const aspect = W / H;
    if (o.rays > 0) {
      camera.updateMatrixWorld(); v3.copy(camera.position).addScaledVector(U_SUN, 1000).project(camera);
      const sx = v3.x * .5 + .5, sy = v3.y * .5 + .5, behind = v3.z > 1;
      if (!behind && sx > -.35 && sx < 1.35 && sy > -.35 && sy < 1.35 && U_SUN.y > .015) {
        raysOn = 1; const u = mRays.uniforms; u.t.value = sceneRT.texture; u.sun.value.set(sx, sy); u.aspect.value = aspect; u.on.value = 1; u.gain.value = o.rays; u.sunCol.value.copy(o.sunCol || sun);
        draw(mRays, rays);
      }
    }
    const u = mOut.uniforms; u.t.value = sceneRT.texture; u.b1.value = bloomB.texture; u.b2.value = bloomE.texture; u.ry.value = rays.texture; u.exposure.value = renderer.toneMappingExposure;
    u.bloom.value = o.bloom ?? .5; u.raysOn.value = raysOn; u.grain.value = o.grain ?? .014; u.vig.value = o.vig ?? .32; u.aspect.value = aspect; u.frame.value = frame % 64; u.sat.value = o.sat ?? 1.06; u.con.value = o.con ?? 1.035;
    draw(mOut, null);
  }
  const U_SUN = new THREE.Vector3(0, .2, -1);
  function setSun(dir, col) { U_SUN.copy(dir); if (col) sun.copy(col); }
  function dispose() { for (const t of [sceneRT, bright, bloomA, bloomB, bloomC, bloomD, bloomE, rays]) t.dispose(); for (const m of [mBright, mBlur, mDown, mRays, mOut]) m.dispose(); quad.geometry.dispose(); }
  return { hdr, samples, begin, present, setSize, setSun, dispose, get target() { return sceneRT; }, get size() { return { w: W, h: H }; } };
}
