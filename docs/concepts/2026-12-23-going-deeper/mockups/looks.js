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
  scene.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints) { o.userData.__om ??= o.material; o.userData.__ov ??= o.visible; o.userData.__ro ??= o.renderOrder; out.push(o); } });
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

/** For a low sun. The benches are a coarse grid of facets, and any cell steeper than the
 *  sun went pitch black: hard black squares. Cut rock inside a pit is instead lit as one
 *  smooth bowl, with one smooth-edged shadow thrown by the rim. No craters on it. */
const PIT_BOWL = {
  head: /* glsl */`
uniform vec2 uSunH;
uniform float uTanSun;
float pitCut = 0.0, pitSun = 1.0, spoil = 0.0;
vec2 pitSlope = vec2(0.0);
`,
  find: /* glsl */`
{
  float mx = max(vColor.r, max(vColor.g, vColor.b)), mn = min(vColor.r, min(vColor.g, vColor.b));
  spoil = smoothstep(0.24, 0.30, (mx - mn) / max(mx, 1e-4));       // cut rock or heaped spoil
  for (int i = 0; i < 8; i++) {
    vec4 P = uPits[i]; if (P.z <= 0.0 || spoil < 0.5) continue;
    vec2 q = vW.xz - P.xy; float len = length(q), under = uRim[i] - vW.y;
    if (len > P.z + 3.0 || under < 0.3) continue;
    pitCut = 1.0;
    pitSlope = (q / max(len, 1e-3)) * min(2.4 * P.w / P.z, 0.32) * smoothstep(0.15, 0.7, len / P.z);
    float b = dot(q, uSunH), R = P.z * 0.96;
    float t = -b + sqrt(max(b * b - dot(q, q) + R * R, 0.0));      // way to the rim, toward the sun
    pitSun = smoothstep(-0.5, 0.5, t * uTanSun - under);
  }
}
`,
};

let THREE_CHUNKS = null;
function patchGround(mat, uni, opt) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nwp = instanceMatrix*wp;\n#endif\nvW = (modelMatrix*wp).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\nuniform vec4 uPits[8];\nuniform float uRim[8];\n${opt.bowl ? PIT_BOWL.head : ''}${opt.tidySpoil ? 'uniform vec3 uMainPit;\n' : ''}${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 cr1 = craters(vW.xz, 26.0, ${opt.d1.toFixed(2)});
        vec3 cr2 = craters(vW.xz+41.0, 9.0, ${opt.d2.toFixed(2)});
        float grain = vnoise(vW.xz*0.9) - 0.5, patchy = vnoise(vW.xz*0.035) - 0.5;
        ${opt.bowl ? PIT_BOWL.find : ''}
        ${opt.tidySpoil ? `{ // heaps far from the main pit wear the plain ground's colour
          float mx = max(vColor.r, max(vColor.g, vColor.b)), mn = min(vColor.r, min(vColor.g, vColor.b));
          if ((mx - mn) / max(mx, 1e-4) > 0.27 && distance(vW.xz, uMainPit.xy) > uMainPit.z + 70.0) diffuseColor.rgb = vec3(0.423, 0.413, 0.381);
        }` : ''}
        diffuseColor.rgb *= 1.0 + (cr1.z*${opt.albedo.toFixed(2)} + cr2.z*${opt.albedo.toFixed(2)})${opt.bowl ? '*(1.0 - spoil)' : ''} + grain*${opt.grain.toFixed(3)}${opt.bowl ? '*(1.0 - 0.7*pitCut)' : ''} + patchy*0.16;
        // depth: the lower in a pit, the darker and cooler
        for (int i=0;i<8;i++){ vec4 P=uPits[i]; if (P.z<=0.0) continue;
          float dd = distance(vW.xz, P.xy);
          if (dd < P.z + 2.0) { float k = clamp((uRim[i]-vW.y-1.2)/max(P.w-1.2,3.0), 0.0, 1.0);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(${opt.deep.join(',')}), k); } }
        diffuseColor.rgb *= vec3(${opt.tint.join(',')});
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 sl = (craters(vW.xz, 26.0, ${opt.d1.toFixed(2)}).xy + craters(vW.xz+41.0, 9.0, ${opt.d2.toFixed(2)}).xy*0.8) * ${opt.bump.toFixed(2)}${opt.bowl ? ' * (1.0 - spoil)' : ''};
          sl += (vec2(vnoise(vW.xz*0.7), vnoise(vW.xz*0.7+31.0))-0.5)*${opt.rough.toFixed(2)};
          vec3 nw = normalize(inverseTransformDirection(normal, viewMatrix) - vec3(sl.x, 0.0, sl.y));
          ${opt.bowl ? 'if (pitCut > 0.5) nw = normalize(vec3(-pitSlope.x, 1.0, -pitSlope.y));' : ''}
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }`);
    if (opt.bowl) {
      // in the pit the bowl's own shadow replaces the shadow map's
      const find = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]';
      const chunk = THREE_CHUNKS.lights_fragment_begin;
      if (!chunk.includes(find)) throw new Error('shadow chunk changed');
      // a little light bounced off the sunlit wall, so the benches still read in the shadow
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.085, 0.085, 0.10) * pitCut;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>',
        chunk.replace(find, 'directLight.color *= pitCut > 0.5 ? pitSun : ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]'));
    }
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

function makeRenderer(THREE, { shadows = true, type = null, exposure = 1, tone = null, ratio = 1.5 } = {}) {
  document.getElementById('look-canvas')?.remove();
  window.__lookR?.dispose();
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: false });
  r.setPixelRatio(ratio);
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

function sunLight(THREE, scene, dir, center, { color = 0xffffff, intensity = 3, span = 260, size = 4096, radius = 1, bias = -0.0004, normalBias = 0.5 } = {}) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.copy(center).addScaledVector(dir, 600);
  l.target.position.copy(center);
  l.castShadow = true;
  l.shadow.mapSize.set(size, size);
  const c = l.shadow.camera;
  c.left = -span; c.right = span; c.top = span; c.bottom = -span; c.near = 100; c.far = 1200;
  l.shadow.bias = bias; l.shadow.normalBias = normalBias; l.shadow.radius = radius;
  scene.add(l, l.target);
  return l;
}

let added = [];
function reset(scene, list) {
  for (const a of added) scene.remove(a);
  added = [];
  for (const o of list) { o.material = o.userData.__om; o.visible = o.userData.__ov; o.renderOrder = o.userData.__ro; if (o.userData.__og) { o.geometry = o.userData.__og; delete o.userData.__og; } o.castShadow = false; o.receiveShadow = false; }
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

/* ── G1 Rich Cel: the game's OWN cel programs, patched. Buildings, roads, ink and
   colours stay exactly as today; the ground gains craters, grain and pit depth
   (step one), and everything can also receive sun shadows (step two). ────── */

const swap = (src, find, repl) => {
  if (!src.includes(find)) throw new Error('shader patch missed: ' + find);
  return src.replace(find, () => repl);
};

const GROUND_OUT = 'gl_FragColor = vec4( albedo * uTint * uLightFull * q + uEmit, uOpacity );';

/** Ground detail in the cel manner: hard-edged crater crescents, fine grain, and
 *  pits that get darker and cooler with depth. No craters on cut rock or spoil. */
const CEL_DETAIL = /* glsl */`
uniform vec4 uPits[8];
uniform float uRim[8];
uniform vec2 uToSun;
varying vec3 vW;
${NOISE}
// one layer of craters: x = wall in shade, y = wall facing the sun, z = tone (rim up, floor down)
void celCraters(vec2 p, float cell, float dens, float r0, float r1, float px, inout vec3 acc) {
  vec2 g = floor(p / cell);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = g + vec2(float(i), float(j));
    if (h21(c * 1.37 + 3.1) > dens) continue;
    vec2 o = (c + 0.2 + 0.6 * h22(c)) * cell;
    float u = h21(c + 9.2); float r = mix(r0, r1, u * u);
    vec2 d = p - o; float q = length(d) / r;
    if (q > 1.6) continue;
    float age = 0.45 + 0.55 * h21(c + 13.3);
    float aa = 0.8 * px / r;
    float inside = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, q);
    acc.x += age * inside * smoothstep(1.0 - aa, 1.0 + aa, length(d + uToSun * r * 0.55) / r);
    acc.y += age * inside * smoothstep(1.0 - aa, 1.0 + aa, length(d - uToSun * r * 0.40) / r);
    float rim = (1.0 - inside) * (1.0 - smoothstep(1.22 - aa, 1.22 + aa, q));
    acc.z += age * (rim * 0.075 - inside * 0.05);
  }
}
void celDetail(inout vec3 albedo, vec3 raw) {
  float mx = max(raw.r, max(raw.g, raw.b)), mn = min(raw.r, min(raw.g, raw.b));
  float cut = smoothstep(0.24, 0.30, (mx - mn) / max(mx, 1e-4));   // pit rock and spoil, not regolith
  vec2 p = vW.xz;
  float px = max(length(dFdx(p)), length(dFdy(p)));
  float broad = vnoise(p * 0.030 + 3.1) - 0.5, mid = vnoise(p * 0.13 + 11.7) - 0.5;
  float grain = (vnoise(p * 0.85) - 0.5) * 0.6 + (vnoise(p * 2.3 + 5.0) - 0.5) * 0.55;
  albedo *= 1.0 + broad * 0.17 + mid * 0.09 + grain * 0.16;
  vec3 cr = vec3(0.0);
  celCraters(p, 34.0, 0.50, 3.6, 9.0, px, cr);
  celCraters(p + 19.0, 14.0, 0.46, 1.4, 3.2, px, cr);
  celCraters(p + 7.0, 5.5, 0.32, 0.45, 1.0, px, cr);
  float k = 1.0 - cut;
  albedo *= 1.0 + k * (cr.z - 0.23 * min(cr.x, 1.0) + 0.14 * min(cr.y, 1.0));
  // depth: the lower in a pit, the darker and cooler
  float deep = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 P = uPits[i]; if (P.z <= 0.0) continue;
    if (distance(p, P.xy) < P.z + 3.0) deep = max(deep, clamp((uRim[i] - vW.y - 0.6) / max(P.w - 2.0, 2.0), 0.0, 1.0));
  }
  albedo *= mix(vec3(1.0), vec3(0.47, 0.48, 0.66), deep * cut);
}
`;

/** A copy of one of the game's cel materials. `ground` adds the detail above;
 *  `sun` (a direction) makes it receive the shadow map and turns the light there. */
function celCopy(THREE, orig, { ground = null, sun = null, mix: low = null }) {
  const n = (x) => x.toFixed(2);
  const dim = low?.ground ?? 1, wall = low?.wall ?? 0.5, shade = low?.shade ?? [0.37, 0.40, 0.53];
  const m = orig.clone();
  const u = m.uniforms;
  let vs = orig.vertexShader, fs = orig.fragmentShader;
  const building = orig.name === 'cel-building';
  if (ground) {
    Object.assign(u, ground);
    vs = swap(vs, 'void main() {', 'varying vec3 vW;\nvoid main() {');
    vs = swap(vs, 'vCol = c;', 'vCol = c;\n\tvW = ( m * vec4( position, 1.0 ) ).xyz;');
    fs = swap(fs, 'void main() {', CEL_DETAIL + '\nvoid main() {');
    fs = swap(fs, 'float ndl = dot( normalize( vN ), uLightDir );', 'celDetail( albedo, vCol );\n\tfloat ndl = dot( normalize( vN ), uLightDir );');
  }
  // lit windows by day, for the low-sun mix
  if (building && low) vs = swap(vs, 'float g = clamp( win * powered * glow, 0.0, 1.0 );', `float g = clamp( win * powered * max( glow, ${n(low.windows)} ), 0.0, 1.0 );`);
  if (sun) {
    u.uLightDir.value.copy(sun);
    Object.assign(u, THREE.UniformsUtils.clone(THREE.UniformsLib.lights));
    m.lights = true;
    const at = 'gl_Position = projectionMatrix * viewMatrix * m * vec4( position, 1.0 );';
    vs = swap(vs, 'void main() {', '#include <common>\n#include <shadowmap_pars_vertex>\nvoid main() {');
    vs = swap(vs, at, at + `
	vec4 worldPosition = m * vec4( position, 1.0 );
	vec3 transformedNormal = normalize( ( viewMatrix * vec4( vN, 0.0 ) ).xyz );
	#include <shadowmap_vertex>`);
    fs = swap(fs, 'void main() {', `#include <common>
#include <packing>
uniform bool receiveShadow;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {`);
    // a shadowed face wears a darker, cooler step; faces already turned away are left to the ramp
    const lit = 'float sunlit = mix( 1.0, getShadowMask(), smoothstep( 0.02, 0.12, ndl ) );';
    fs = building
      ? swap(fs, 'gl_FragColor = vec4( vAlb * uLightFull * q + vEmit + ',
        `${lit}\n\tvec3 face = vAlb * uLightFull;\n\tgl_FragColor = vec4( mix( face * min( q, ${n(wall)} ) * vec3( 0.92, 0.95, 1.08 ), face * q, sunlit ) + vEmit + `)
      : swap(fs, GROUND_OUT,
        `${lit}\n\tvec3 face = albedo * uTint * uLightFull * ${n(dim)};\n\tgl_FragColor = vec4( mix( face * min( q, 0.8 ) * vec3( ${shade.map(n).join(', ')} ), face * q, sunlit ) + uEmit, uOpacity );`);
  }
  m.vertexShader = vs; m.fragmentShader = fs;
  m.customProgramCacheKey = () => `g1:${orig.name}:${!!ground}:${!!sun}:${low ? 'low' : ''}`;
  m.needsUpdate = true;
  return m;
}

/** sun = false is build step one; sun = true adds step two, the sun shadows. */
function richCelLook(ctx, sunShadows, low = null) {
  const { THREE, scene, cam, center, dir0, opts } = ctx;
  // the game's own pixel ratio, so these compare one to one with today's picture
  const r = makeRenderer(THREE, { shadows: sunShadows, type: THREE.PCFShadowMap, ratio: Math.min(window.devicePixelRatio, 1.5) });
  // today's sun azimuth; the elevation is the game's typical 42 degrees (earthshine as drawn at night)
  const az = Math.atan2(dir0.z, dir0.x), el = opts.night ? Math.asin(dir0.y) : 42 * Math.PI / 180;
  const dir = low ? rakingSun(THREE, cam, low.elev, low.offset) : new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
  const toSun = new THREE.Vector2(dir.x, dir.z).normalize();
  const ground = { ...ctx.uni, uToSun: { value: toSun } };
  const sun = sunShadows ? dir : null;
  const copies = new Map();
  const copy = (o, opt) => {
    const orig = o.userData.__om;
    if (!orig.isShaderMaterial) return orig;
    if (!copies.has(orig)) copies.set(orig, celCopy(THREE, orig, { ...opt, mix: low }));
    return copies.get(orig);
  };
  each(ctx, (o, k) => {
    // the road-edge ink writes no depth: the new ground must still draw before it
    if (k === 'terrain') { o.material = copy(o, { ground, sun }); o.renderOrder = -2; }
    else if (sunShadows && (k === 'road' || k === 'building' || k === 'rock')) o.material = copy(o, { sun });
    if (!sunShadows) return;                                   // step one: today's soft blob shadows stay
    if (k === 'blob') o.visible = false;
    if (k === 'terrain' || k === 'building' || k === 'rock') {
      o.castShadow = true;
      o.material.shadowSide = THREE.DoubleSide;                // a heightfield casts from both sides
    }
    o.receiveShadow = k === 'terrain' || k === 'road' || k === 'building' || k === 'rock';
  });
  if (sunShadows) {
    const light = sunLight(THREE, scene, dir, center, { span: 190, radius: 1, bias: -0.00016, normalBias: 0.22 });
    scene.add(light, light.target); added.push(light, light.target);
  }
  r.render(scene, cam);
}

/** A copy of the ground with one small mound levelled off to the slope round it. */
function levelMound(THREE, mesh, [mx, mz], r) {
  mesh.updateMatrixWorld(true);
  const g = mesh.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  const inside = [], S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], t = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    const dx = v.x - mx, dz = v.z - mz, d = Math.hypot(dx, dz);
    if (d <= r) inside.push([i, dx, dz]);
    else if (d < r + 4) {                                   // fit a plane to the ring of ground round it
      const q = [1, dx, dz];
      for (let a = 0; a < 3; a++) { t[a] += q[a] * v.y; for (let b = 0; b < 3; b++) S[a][b] += q[a] * q[b]; }
    }
  }
  if (!inside.length) return;
  const sol = new THREE.Vector3(...t).applyMatrix3(new THREE.Matrix3().set(...S.flat()).invert());
  const back = mesh.matrixWorld.clone().invert(), up = new THREE.Vector3(-sol.y, 1, -sol.z).normalize();
  for (const [i, dx, dz] of inside) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    v.y = sol.x + sol.y * dx + sol.z * dz;
    v.applyMatrix4(back); p.setXYZ(i, v.x, v.y, v.z);
    if (n) n.setXYZ(i, up.x, up.y, up.z);
  }
  g.computeBoundingSphere();
  mesh.userData.__og = mesh.geometry; mesh.geometry = g;
}

/** The game camera's own direction, pulled back until the whole block sits in the frame, centred. */
function frameBlock(THREE, cam, [x0, x1, z0, z1], yBottom, at) {
  const v = cam.clone(), fwd = new THREE.Vector3();
  cam.getWorldDirection(fwd);
  const corners = [];
  for (const x of [x0, x1]) for (const z of [z0, z1]) {
    const top = at(x + (x === x0 ? 0.05 : -0.05), z + (z === z0 ? 0.05 : -0.05));
    corners.push(new THREE.Vector3(x, top, z), new THREE.Vector3(x, yBottom, z));
  }
  const target = new THREE.Vector3((x0 + x1) / 2, yBottom + 20, (z0 + z1) / 2);
  const tan = Math.tan((v.fov * Math.PI) / 360);
  let dist = 500;
  for (let n = 0; n < 16; n++) {
    v.position.copy(target).addScaledVector(fwd, -dist);
    v.lookAt(target); v.updateMatrixWorld(true);
    const box = new THREE.Box2();
    for (const c of corners) { const q = c.clone().project(v); box.expandByPoint(new THREE.Vector2(q.x, q.y)); }
    const mid = box.getCenter(new THREE.Vector2()), size = box.getSize(new THREE.Vector2());
    target.addScaledVector(new THREE.Vector3().setFromMatrixColumn(v.matrixWorld, 0), mid.x * tan * v.aspect * dist)
      .addScaledVector(new THREE.Vector3().setFromMatrixColumn(v.matrixWorld, 1), mid.y * tan * dist);
    dist *= Math.max(size.x, size.y) / 2 / 0.9;      // a tenth of the frame left clear round it
  }
  v.position.copy(target).addScaledVector(fwd, -dist);
  v.lookAt(target); v.updateMatrixWorld(true);
  return v;
}

const LOOKS = {
  /* A · Rich Cel — today's palette, ink and steps; ground detail, depth and hard sun
     shadows. No post passes. */
  async richCel(ctx) { richCelLook(ctx, true); },
  /* A, step one only: ground detail and depth, no sun shadows. */
  async richCelFlat(ctx) { richCelLook(ctx, false); },
  /* A middle way between A and B: Rich Cel's colours and ink under B's low sun, with longer
     and deeper shadows, a darker ground and windows lit by day. */
  async richCelLow(ctx) { richCelLook(ctx, true, { elev: 20, offset: 80, ground: 0.70, wall: 0.40, shade: [0.24, 0.26, 0.38], windows: 0.85 }); },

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
    const dir = rakingSun(THREE, cam, 19, 80);
    THREE_CHUNKS = THREE.ShaderChunk;
    const bowl = { ...ctx.uni, uSunH: { value: new THREE.Vector2(dir.x, dir.z).normalize() }, uTanSun: { value: dir.y / Math.hypot(dir.x, dir.z) } };
    each(ctx, (o, k) => {
      if (k === 'terrain' || k === 'road') {
        const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 });
        if (k === 'terrain') patchGround(m, bowl, { bowl: true, d1: 0.42, d2: 0.36, albedo: 0.9, grain: 0.34, bump: 0.75, rough: 0.42, deep: ['0.55', '0.55', '0.58'], tint: ['0.36', '0.35', '0.335'] });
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
    const big = opts.pits.reduce((a, b) => (b.R > a.R ? b : a));
    const spoilUni = { ...ctx.uni, uMainPit: { value: new THREE.Vector3(big.cx, big.cz, big.R) } };
    each(ctx, (o, k) => {
      if (k === 'terrain' || k === 'road') {
        const m = clip(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
        if (k === 'terrain') levelMound(THREE, o, [42, -110], 13);      // the small dig's heap, seed 42
        if (k === 'terrain') patchGround(m, spoilUni, { tidySpoil: true, d1: 0.55, d2: 0.3, albedo: 1.0, grain: 0.1, bump: 0.6, rough: 0.1, deep: ['0.72', '0.62', '0.55'], tint: ['0.86', '0.77', '0.66'] });
        o.material = m; o.receiveShadow = true; o.castShadow = k === 'terrain';
      } else if (k === 'building') {
        const m = clip(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 }));
        patchGlow(m, 1.1);
        o.material = m; o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'rock') {
        o.material = clip(new THREE.MeshStandardMaterial({ color: 0xc4b6a2, roughness: 0.9, flatShading: true })); o.castShadow = true; o.receiveShadow = true;
      } else if (k === 'ink' || k === 'blob' || k === 'dust' || k === 'line' || k === 'decal') o.visible = false;
      else o.material = clip(o.userData.__om.clone());        // nothing shows outside the block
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
    const view = frameBlock(THREE, cam, opts.slab, center.y - depth, ctx.at);
    const sun = sunLight(THREE, scene, dir, new THREE.Vector3((x0 + x1) / 2, center.y, (z0 + z1) / 2), { color: 0xffe3bd, intensity: 2.9, span: 200, radius: 5 });
    const hemi = new THREE.HemisphereLight(0xbfd2ff, 0x7a5c40, 1.45);
    scene.add(hemi); added.push(sun, sun.target, hemi);
    scene.background = new THREE.Color(0x141826);
    const comp = new A.EffectComposer(r);
    comp.setPixelRatio(1.5); comp.setSize(innerWidth, innerHeight);
    comp.addPass(new A.RenderPass(scene, view));
    // no occlusion pass here: it left grey ghosts of clipped things and blacked out the cut faces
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
    // the game bakes exact palette colours into the cells a pit has cut: the fill goes on those only
    const { PALETTE } = await import('/src/terrain/pitLook.ts');
    const tone = (t) => ({ value: new THREE.Vector3(...t) });
    const ground = new THREE.ShaderMaterial({
      vertexColors: true,
      uniforms: { ...ctx.uni, uOchre: tone(PALETTE.ochre), uDark: tone(PALETTE.dark), uFloor: tone(PALETTE.floor),
        uTread: tone(PALETTE.tread), uContour: tone(PALETTE.contour), uArrow: tone(PALETTE.arrow) },
      vertexShader: 'varying vec3 vW; varying vec3 vN; varying vec3 vCol; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vCol=color; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; varying vec3 vN; varying vec3 vCol; uniform vec4 uPits[8]; uniform float uRim[8];
        uniform vec3 uOchre, uDark, uFloor, uTread, uContour, uArrow;
        float is(vec3 t){ return step(distance(vCol, t), 0.006); }
        float line(float v, float w){ float f = abs(fract(v-0.5)-0.5)/fwidth(v); return 1.0 - clamp(f - w, 0.0, 1.0); }
        void main(){
          float l = dot(normalize(vN), normalize(vec3(0.5,0.75,0.4)));
          vec3 c = vec3(0.045,0.072,0.11) * (0.6 + 0.8*max(l,0.0));
          float inpit = min(1.0, is(uOchre) + is(uDark) + is(uFloor) + is(uTread) + is(uContour) + is(uArrow)); float k = 0.0;
          for (int i=0;i<8;i++){ vec4 P=uPits[i]; if (P.z<=0.0) continue; if (distance(vW.xz,P.xy) < P.z+4.0) k=clamp((uRim[i]-vW.y)/max(P.w,3.0),0.0,1.0); }
          c = mix(c, mix(vec3(0.20,0.11,0.04), vec3(0.10,0.03,0.02), k), inpit);
          float minor = line(vW.y*1.0, 0.0), major = line(vW.y*0.2, 0.35);
          // one line for each metre of height, heavier every 5 m: blue outside the pit, orange on its cut cells
          vec3 lc = mix(vec3(0.16,0.34,0.46), vec3(0.95,0.62,0.22), inpit);
          c = mix(c, lc, max(minor*0.7, major));
          float grid = max(line(vW.x/16.0, 0.0), line(vW.z/16.0, 0.0));
          c = mix(c, vec3(0.10,0.20,0.30), grid*0.7);
          c = mix(c, vec3(0.95,0.62,0.22), is(uArrow));                        // the ramp arrow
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
