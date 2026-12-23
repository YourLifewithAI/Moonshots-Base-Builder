// Concept looks, rendered from the LIVE game scene with swapped materials. Nothing in src/ changes.
// Served to the page over vite's /@fs/; THREE and the addons are passed in.

export function grab(THREE) {
  const orig = THREE.Object3D.prototype.updateMatrixWorld;
  if (orig.__grab) return;
  const patched = function (f) {
    if (this.isScene) window.__scene = this;
    if (this.isCamera && !this.parent) window.__cam = this;
    return orig.call(this, f);
  };
  patched.__grab = true;
  THREE.Object3D.prototype.updateMatrixWorld = patched;
}

const nextFrames = (n) => new Promise((r) => { let k = n; const f = () => (--k <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });

/** What each mesh of the live scene is. */
function classify(o) {
  const m = o.userData.__om || o.material;
  const n = m?.name || '';
  if (n === 'cel-terrain') return 'terrain';
  if (n === 'cel-road') return 'road';
  if (n === 'cel-rock') return 'rock';
  if (n === 'cel-building') return 'building';
  if (n === 'cel-ink') return 'ink';
  if (o.isPoints) return 'dust';
  if (o.isLine) return 'line';
  if (o.isMesh && m?.type === 'MeshBasicMaterial') {
    if (o.geometry.attributes.uv && !o.geometry.attributes.color) return 'blob';
    if (o.geometry.attributes.color && !o.geometry.attributes.uv) return 'decal';
    return 'other';
  }
  return 'other';
}

function meshes(scene) {
  const out = [];
  scene.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints) { o.userData.__om ??= o.material; o.userData.__ov ??= o.visible; out.push(o); } });
  return out;
}

/* ── GLSL: lunar ground detail shared by the looks ─────────────────────── */
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(233.34, 851.73)); p += dot(p, p+23.45); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+17.1)); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
// small crater field: returns xy = slope of the ground, z = albedo change
vec3 craters(vec2 p, float cell, float dens){
  vec2 g = floor(p/cell); vec3 acc = vec3(0.0);
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
    vec2 c = g + vec2(float(i), float(j));
    if (h21(c*1.37+3.1) > dens) continue;
    vec2 o = (c + 0.15 + 0.7*h22(c))*cell;
    float u = h21(c+9.2); float r = cell*(0.05 + 0.36*u*u*u*u + 0.05*h21(c+4.7));
    vec2 d = p - o; float q = length(d)/r;
    float age = 0.25 + 0.75*h21(c+13.3);
    if (q > 2.0 || q < 0.0001) continue;
    vec2 dir = d/length(d);
    float bowl = q < 1.0 ? 2.0*q : 0.0;                 // inside: ground rises outwards
    float rim = -2.0*(q-1.05)/0.09 * exp(-pow((q-1.05)/0.3, 2.0)) * 0.09;
    acc.xy += dir * (bowl*0.55 + rim*0.9) * age;
    acc.z += ((q < 0.85 ? -0.04 : 0.0) + 0.09*exp(-pow((q-1.1)/0.18, 2.0))) * age * age;
  }
  return acc;
}
`;

function patchGround(mat, uni, opt) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nwp = instanceMatrix*wp;\n#endif\nvW = (modelMatrix*wp).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform vec4 uPits[8];\nuniform float uRim[8];\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cr1 = craters(vW.xz, 26.0, ${opt.d1.toFixed(2)});
        vec3 cr2 = craters(vW.xz+41.0, 9.0, ${opt.d2.toFixed(2)});
        float grain = vnoise(vW.xz*0.9) - 0.5, patchy = vnoise(vW.xz*0.035) - 0.5;
        diffuseColor.rgb *= 1.0 + cr1.z*${opt.albedo.toFixed(2)} + cr2.z*${opt.albedo.toFixed(2)} + grain*${opt.grain.toFixed(3)} + patchy*0.16;
        // depth: the lower in a pit, the darker and cooler
        for (int i=0;i<8;i++){ vec4 P=uPits[i]; if (P.z<=0.0) continue;
          float dd = distance(vW.xz, P.xy);
          if (dd < P.z + 2.0) { float k = clamp((uRim[i]-vW.y-1.2)/max(P.w-1.2,3.0), 0.0, 1.0);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(${opt.deep.join(',')}), k); } }
        diffuseColor.rgb *= vec3(${opt.tint.join(',')});
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 sl = (craters(vW.xz, 26.0, ${opt.d1.toFixed(2)}).xy + craters(vW.xz+41.0, 9.0, ${opt.d2.toFixed(2)}).xy*0.8) * ${opt.bump.toFixed(2)};
          sl += (vec2(vnoise(vW.xz*0.7), vnoise(vW.xz*0.7+31.0))-0.5)*${opt.rough.toFixed(2)};
          vec3 nw = normalize(inverseTransformDirection(normal, viewMatrix) - vec3(sl.x, 0.0, sl.y));
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }`);
  };
  mat.customProgramCacheKey = () => 'ground' + JSON.stringify(opt);
}

/** Windows and lamps glow (the kit's `mat.z` emissive id). */
function patchGlow(mat, strength) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 mat;\nvarying float vEm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEm = mat.z;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vEm;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vEm > 0.5 && vEm < 1.5) totalEmissiveRadiance += vec3(1.0,0.66,0.29) * ${strength.toFixed(2)};
        if (vEm >= 1.5) totalEmissiveRadiance += vec3(1.0,0.12,0.06) * ${strength.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => 'glow' + strength;
}

function pitUniforms(THREE, scene, pits, terrain) {
  const rc = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const at = (x, z) => { rc.set(new THREE.Vector3(x, 500, z), down); const hit = rc.intersectObjects(terrain, false)[0]; return hit ? hit.point.y : 0; };
  const uPits = [], uRim = [];
  for (let i = 0; i < 8; i++) {
    const p = pits[i];
    uPits.push(new THREE.Vector4(p?.cx ?? 0, p?.cz ?? 0, p?.R ?? 0, p?.deep ?? 1));
    let rim = 0;
    if (p) { let s = 0; for (let a = 0; a < 16; a++) s += at(p.cx + Math.cos(a * 0.3927) * (p.R + 7), p.cz + Math.sin(a * 0.3927) * (p.R + 7)); rim = s / 16; }
    uRim.push(rim);
  }
  return { uni: { uPits: { value: uPits }, uRim: { value: uRim } }, at };
}

function sunDir(THREE, list) {
  for (const o of list) { const u = o.userData.__om?.uniforms?.uLightDir; if (u) return u.value.clone().normalize(); }
  return new THREE.Vector3(0.5, 0.7, 0.4).normalize();
}

function makeRenderer(THREE, { shadows = true, type = null, exposure = 1, tone = null } = {}) {
  document.getElementById('look-canvas')?.remove();
  window.__lookR?.dispose();
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: false });
  r.setPixelRatio(1.5);
  r.setSize(window.innerWidth, window.innerHeight);
  r.shadowMap.enabled = shadows;
  r.shadowMap.type = type ?? THREE.PCFShadowMap;
  if (tone != null) { r.toneMapping = tone; r.toneMappingExposure = exposure; }
  r.localClippingEnabled = true;
  r.domElement.id = 'look-canvas';
  r.domElement.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:9999';
  document.body.appendChild(r.domElement);
  window.__lookR = r;
  return r;
}

function sunLight(THREE, scene, dir, center, { color = 0xffffff, intensity = 3, span = 260, size = 4096, radius = 1, bias = -0.0004 } = {}) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.copy(center).addScaledVector(dir, 600);
  l.target.position.copy(center);
  l.castShadow = true;
  l.shadow.mapSize.set(size, size);
  const c = l.shadow.camera;
  c.left = -span; c.right = span; c.top = span; c.bottom = -span; c.near = 100; c.far = 1200;
  l.shadow.bias = bias; l.shadow.normalBias = 0.5; l.shadow.radius = radius;
  scene.add(l, l.target);
  return l;
}

let added = [];
function reset(scene, list) {
  for (const a of added) scene.remove(a);
  added = [];
  for (const o of list) { o.material = o.userData.__om; o.visible = o.userData.__ov; o.castShadow = false; o.receiveShadow = false; }
  scene.background = window.__bg0 ?? scene.background;
  scene.environment = null;
  scene.traverse((o) => { if (o.isLight) o.visible = true; });
}

/** Put the game's own materials back and drop our overlay. */
export function restore() {
  document.getElementById('look-canvas')?.remove();
  window.__lookR?.dispose(); window.__lookR = null;
  const scene = window.__scene; if (!scene) return;
  const list = meshes(scene);
  reset(scene, list);
}

/** opts: { look, pits: [...], target: [x,y,z], night, addons } */
export async function render(THREE, opts) {
  grab(THREE);
  await nextFrames(4);
  const scene = window.__scene, cam = window.__cam;
  window.__bg0 ??= scene.background;
  const list = meshes(scene);
  reset(scene, list);
  scene.traverse((o) => { if (o.isLight) o.visible = false; });   // the game's own key and fill
  const kinds = new Map(list.map((o) => [o, classify(o)]));
  const terrain = list.filter((o) => kinds.get(o) === 'terrain');
  const { uni, at } = pitUniforms(THREE, scene, opts.pits ?? [], terrain);
  const dir0 = sunDir(THREE, list);
  const center = new THREE.Vector3(...opts.target);
  const L = LOOKS[opts.look];
  await L({ THREE, scene, cam, list, kinds, uni, at, dir0, center, opts });
  await nextFrames(3);
  return true;
}

const each = (ctx, fn) => { for (const o of ctx.list) fn(o, ctx.kinds.get(o)); };

/** A lower, raking sun from the camera's left so shadows read. */
function rakingSun(THREE, cam, elevDeg, offsetDeg) {
  const f = new THREE.Vector3(); cam.getWorldDirection(f);
  const az = Math.atan2(-f.z, -f.x) + offsetDeg * Math.PI / 180;
  const e = elevDeg * Math.PI / 180;
  return new THREE.Vector3(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e));
}

const LOOKS = {
  /* A · Rich Cel — today's palette, ink and three steps, plus hard sun shadows,
     ground detail and depth shading. No post passes. */
  async richCel(ctx) {
    const { THREE, scene, cam, center, opts } = ctx;
    const r = makeRenderer(THREE, { shadows: true, type: THREE.PCFShadowMap });
    const steps = new Uint8Array([108, 108, 160, 214, 252, 252]);
    const grad = new THREE.DataTexture(steps, steps.length, 1, THREE.RedFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
    const night = !!opts.night;
    each(ctx, (o, k) => {
      if (k === 'terrain' || k === 'road') {
        const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
        if (k === 'terrain') patchGround(m, ctx.uni, { d1: 0.52, d2: 0.36, albedo: 1.75, grain: 0.11, bump: 0.5, rough: 0.07, deep: ['0.52', '0.52', '0.66'], tint: ['0.74', '0.715', '0.685'] });
        o.material = m; o.receiveShadow = true; o.castShadow = k === 'terrain';
      } else if (k === 'building') {
        const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
        patchGlow(m, night ? 1.4 : 0.0);
        o.material = m; o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'rock') {
        o.material = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: grad }); o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'blob' || k === 'dust') o.visible = false;
    });
    const dir = rakingSun(THREE, cam, night ? 30 : 24, 74);
    const sun = sunLight(THREE, scene, dir, center, { color: night ? 0x8fa6d8 : 0xfff0d6, intensity: night ? 0.45 : 2.6, span: 240, radius: 1 });
    const hemi = new THREE.HemisphereLight(night ? 0x2a3a66 : 0xb4bed2, night ? 0x0a0c14 : 0x6b5a48, night ? 0.55 : 1.75);
    scene.add(hemi); added.push(sun, sun.target, hemi);
    scene.background = new THREE.Color(night ? 0x02030a : 0x05070d);
    r.render(scene, cam);
  },

  /* B · Hard Vacuum — physical materials, one harsh sun, black shadows, AO and bloom. */
  async vacuum(ctx) {
    const { THREE, scene, cam, center, opts } = ctx;
    const A = opts.addons;
    const r = makeRenderer(THREE, { shadows: true, type: THREE.PCFSoftShadowMap, tone: THREE.ACESFilmicToneMapping, exposure: 1.05 });
    // environment: black sky above, sunlit regolith below, for metal and glass to catch
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'varying vec3 p; void main(){ float y=normalize(p).y; vec3 g=vec3(0.20,0.185,0.17); vec3 s=vec3(0.004,0.005,0.01); gl_FragColor=vec4(mix(g,s,smoothstep(-0.05,0.12,y)),1.0); }' })));
    const earth = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.0, 3.6) }));
    earth.position.set(-30, 22, -30); env.add(earth);
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(env).texture;
    each(ctx, (o, k) => {
      if (k === 'terrain' || k === 'road') {
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
        if (k === 'terrain') patchGround(m, ctx.uni, { d1: 0.42, d2: 0.36, albedo: 0.9, grain: 0.34, bump: 0.75, rough: 0.42, deep: ['0.55', '0.55', '0.58'], tint: ['0.36', '0.35', '0.335'] });
        else m.color.setScalar(0.5);
        o.material = m; o.receiveShadow = true; o.castShadow = k === 'terrain';
      } else if (k === 'building') {
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 });
        patchGlow(m, 2.4);
        o.material = m; o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'rock') {
        o.material = new THREE.MeshStandardMaterial({ color: 0x9a948c, roughness: 0.95, flatShading: true }); o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'ink' || k === 'blob' || k === 'dust' || k === 'line' || k === 'decal') o.visible = false;
    });
    const dir = rakingSun(THREE, cam, 19, 80);
    const sun = sunLight(THREE, scene, dir, center, { color: 0xfff6e8, intensity: 5.7, span: 240, radius: 2 });
    const hemi = new THREE.HemisphereLight(0x3a4a70, 0x3a3228, 0.4);
    scene.add(hemi); added.push(sun, sun.target, hemi);
    scene.background = new THREE.Color(0x000000);
    const comp = new A.EffectComposer(r);
    comp.setPixelRatio(1.5); comp.setSize(innerWidth, innerHeight);
    comp.addPass(new A.RenderPass(scene, cam));
    const ao = new A.GTAOPass(scene, cam, innerWidth * 1.5, innerHeight * 1.5);
    ao.updateGtaoMaterial({ radius: 4, distanceExponent: 1.5, thickness: 4, scale: 1.3, samples: 16 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 8, rings: 2, samples: 16 });
    comp.addPass(ao);
    comp.addPass(new A.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.35, 1.05));
    comp.addPass(new A.OutputPass());
    comp.render();
  },

  /* C · Tabletop Diorama — the site as a model on a slab, cut sides showing the rock below. */
  async diorama(ctx) {
    const { THREE, scene, cam, center, opts } = ctx;
    const A = opts.addons;
    const r = makeRenderer(THREE, { shadows: true, type: THREE.PCFSoftShadowMap, tone: THREE.NeutralToneMapping, exposure: 1.0 });
    const [x0, x1, z0, z1] = opts.slab;
    const planes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -x0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), x1),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -z0), new THREE.Plane(new THREE.Vector3(0, 0, -1), z1)];
    const clip = (m) => { m.clippingPlanes = planes; m.clipShadows = true; return m; };
    each(ctx, (o, k) => {
      if (k === 'terrain' || k === 'road') {
        const m = clip(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
        if (k === 'terrain') patchGround(m, ctx.uni, { d1: 0.55, d2: 0.3, albedo: 1.0, grain: 0.1, bump: 0.6, rough: 0.1, deep: ['0.72', '0.62', '0.55'], tint: ['0.86', '0.77', '0.66'] });
        o.material = m; o.receiveShadow = true; o.castShadow = k === 'terrain';
      } else if (k === 'building') {
        const m = clip(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }));
        patchGlow(m, 1.1);
        o.material = m; o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'rock') {
        o.material = clip(new THREE.MeshStandardMaterial({ color: 0xc4b6a2, roughness: 0.9, flatShading: true })); o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'ink' || k === 'blob' || k === 'dust' || k === 'line' || k === 'decal') o.visible = false;
    });
    // the cut faces: strata
    const strata = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
      vertexShader: 'attribute float top; varying vec3 vW; varying float vTop; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vTop=top; gl_Position=projectionMatrix*viewMatrix*w; }',
      uniforms: { uBase: { value: 0 }, uShade: { value: 1 } },
      fragmentShader: `varying vec3 vW; varying float vTop; uniform float uShade; ${NOISE}
        void main(){
          float u = vW.x + vW.z; float d = vTop - vW.y;
          float w = (vnoise(vec2(u*0.045, 0.3))-0.5)*5.0 + (vnoise(vec2(u*0.2, 7.0))-0.5)*1.4;
          float y = d + w;
          vec3 c = vec3(0.56,0.50,0.43);                       // loose regolith
          if (y > 5.0)  c = vec3(0.30,0.23,0.19);             // old buried soil
          if (y > 6.6)  c = vec3(0.34,0.34,0.37);             // fractured basalt
          if (y > 17.0) c = vec3(0.25,0.25,0.29);             // basalt
          if (y > 27.0) c = vec3(0.55,0.33,0.16);             // ore seam
          if (y > 30.0) c = vec3(0.22,0.21,0.25);             // deep rock
          c *= 0.92 + 0.16*vnoise(vec2(u*0.6, vW.y*0.6));
          float stone = step(0.80, vnoise(vec2(u*0.33+y*0.07, vW.y*0.5))); c *= 1.0 + stone*0.16*step(y,5.0);
          if (d < 0.7) c = vec3(0.74,0.68,0.58);
          gl_FragColor = vec4(c*uShade, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const depth = 40;
    const edge = (ax, az, bx, bz, shade) => {
      const n = 160, pos = [], top = [], idx = [];
      const ymin = center.y - depth;
      for (let i = 0; i <= n; i++) {
        const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
        const h = ctx.at(Math.min(x1 - 0.05, Math.max(x0 + 0.05, x)), Math.min(z1 - 0.05, Math.max(z0 + 0.05, z)));
        pos.push(x, h + 0.02, z, x, ymin, z); top.push(h, h);
        if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('top', new THREE.Float32BufferAttribute(top, 1));
      g.setIndex(idx);
      const m = strata.clone(); m.uniforms = { uBase: { value: 0 }, uShade: { value: shade } };
      const mesh = new THREE.Mesh(g, m); scene.add(mesh); added.push(mesh);
    };
    edge(x0, z1, x1, z1, 0.82); edge(x1, z1, x1, z0, 1.08); edge(x1, z0, x0, z0, 0.82); edge(x0, z0, x0, z1, 1.08);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShadowMaterial({ opacity: 0.45 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(center.x, center.y - depth - 0.1, center.z); floor.receiveShadow = true;
    scene.add(floor); added.push(floor);
    const dir = rakingSun(THREE, cam, 40, 62);
    const sun = sunLight(THREE, scene, dir, center, { color: 0xffe3bd, intensity: 2.9, span: 200, radius: 5 });
    const hemi = new THREE.HemisphereLight(0xbfd2ff, 0x7a5c40, 1.45);
    scene.add(hemi); added.push(sun, sun.target, hemi);
    scene.background = new THREE.Color(0x141826);
    const comp = new A.EffectComposer(r);
    comp.setPixelRatio(1.5); comp.setSize(innerWidth, innerHeight);
    comp.addPass(new A.RenderPass(scene, cam));
    const ao = new A.GTAOPass(scene, cam, innerWidth * 1.5, innerHeight * 1.5);
    ao.updateGtaoMaterial({ radius: 3, distanceExponent: 1.5, thickness: 3, scale: 0.9, samples: 16 });
    comp.addPass(ao);
    comp.addPass(new A.OutputPass());
    const tilt = { uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(innerWidth * 1.5, innerHeight * 1.5) }, uDir: { value: new THREE.Vector2(1, 0) }, uFocus: { value: opts.focus ?? 0.5 } },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes, uDir; uniform float uFocus; varying vec2 vUv;
        void main(){ float d = abs(vUv.y - uFocus); float s = smoothstep(0.24, 0.52, d)*5.0;
          vec4 acc = vec4(0.0); float tot = 0.0;
          for (int i=-6;i<=6;i++){ float w = exp(-float(i*i)/18.0); acc += texture2D(tDiffuse, vUv + uDir*float(i)*s/(6.0*uRes)*2.0)*w; tot+=w; }
          gl_FragColor = acc/tot; }` };
    const h = new A.ShaderPass(tilt); comp.addPass(h);
    const v = new A.ShaderPass(tilt); v.uniforms.uDir.value = new THREE.Vector2(0, 1); comp.addPass(v);
    comp.render();
  },

  /* D · Survey Console — mission-control drawing: contour lines, a survey grid,
     dark solids edged in their family colour. Unlit, lines only: the cheapest to draw. */
  async console(ctx) {
    const { THREE, scene, cam } = ctx;
    const r = makeRenderer(THREE, { shadows: false });
    const ground = new THREE.ShaderMaterial({
      extensions: {},
      uniforms: ctx.uni,
      vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; varying vec3 vN; uniform vec4 uPits[8]; uniform float uRim[8];
        float line(float v, float w){ float f = abs(fract(v-0.5)-0.5)/fwidth(v); return 1.0 - clamp(f - w, 0.0, 1.0); }
        void main(){
          float l = dot(normalize(vN), normalize(vec3(0.5,0.75,0.4)));
          vec3 c = vec3(0.045,0.072,0.11) * (0.6 + 0.8*max(l,0.0));
          float inpit = 0.0; float k = 0.0;
          for (int i=0;i<8;i++){ vec4 P=uPits[i]; if (P.z<=0.0) continue; if (distance(vW.xz,P.xy) < P.z+4.0 && vW.y < uRim[i]-0.6) { inpit=1.0; k=clamp((uRim[i]-vW.y)/max(P.w,3.0),0.0,1.0); } }
          c = mix(c, mix(vec3(0.20,0.11,0.04), vec3(0.10,0.03,0.02), k), inpit);
          float minor = line(vW.y*1.0, 0.0), major = line(vW.y*0.2, 0.35);
          vec3 lc = mix(vec3(0.16,0.34,0.46), vec3(0.95,0.62,0.22), inpit);
          c = mix(c, lc, max(minor*0.7, major));
          float grid = max(line(vW.x/16.0, 0.0), line(vW.z/16.0, 0.0));
          c = mix(c, vec3(0.10,0.20,0.30), grid*0.7);
          gl_FragColor = vec4(c,1.0);
        }` });
    const solid = new THREE.MeshBasicMaterial({ color: 0x0c1220, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const roadM = new THREE.MeshBasicMaterial({ color: 0x1b2a3f });
    const edgeCache = new Map();
    each(ctx, (o, k) => {
      if (k === 'terrain') o.material = ground;
      else if (k === 'road') o.material = roadM;
      else if (k === 'building') {
        o.material = solid;
        if (!o.visible || !o.count) return;
        let eg = edgeCache.get(o.geometry);
        if (!eg) { eg = new THREE.EdgesGeometry(o.geometry, 32); edgeCache.set(o.geometry, eg); }
        // the family accent: the most saturated colour the geometry wears often enough
        const ca = o.geometry.attributes.color, seen = new Map();
        for (let i = 0; i < ca.count; i++) {
          const R = ca.getX(i), G = ca.getY(i), B = ca.getZ(i), mx = Math.max(R, G, B), mn = Math.min(R, G, B);
          if (mx < 0.08 || (mx - mn) / mx < 0.55) continue;
          const key = (R.toFixed(2) + ',' + G.toFixed(2) + ',' + B.toFixed(2));
          seen.set(key, (seen.get(key) || 0) + 1);
        }
        const top = [...seen.entries()].sort((a, b) => b[1] - a[1])[0];
        const col = new THREE.Color(0x9fb8cc);
        if (top) col.setRGB(...top[0].split(',').map(Number)).lerp(new THREE.Color(0x9fb8cc), 0.12);
        const lm = new THREE.LineBasicMaterial({ color: col });
        const mm = new THREE.Matrix4();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, mm);
          const ls = new THREE.LineSegments(eg, lm);
          ls.matrixAutoUpdate = false;
          ls.matrix.multiplyMatrices(o.matrixWorld, mm);
          scene.add(ls); added.push(ls);
        }
      } else if (k === 'ink' || k === 'blob' || k === 'dust' || k === 'decal' || k === 'rock') o.visible = false;
      else if (k === 'line' && o.name === 'ink:road') { o.material = new THREE.LineBasicMaterial({ color: 0x6fb6e0 }); }
    });
    scene.background = new THREE.Color(0x05080e);
    r.render(scene, cam);
  },
};
