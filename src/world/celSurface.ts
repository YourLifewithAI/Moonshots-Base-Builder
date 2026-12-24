/** The cel ground program (docs/19, S1a): the one small ShaderMaterial the
 *  terrain chunks, the horizon ring, berms, boulders, roads and the placement
 *  ghost share. It keeps what the stock Lambert gave them — vertex colours
 *  (or the boulders' instance colours) and the faceted geometry's face
 *  normals — and swaps the smooth light for a ramp of two steps: a face wears
 *  the top step, and the shaded step (`GROUND_RAMP.shade`) once it turns from
 *  the key light by more than `GROUND_RAMP.drop`, measured from level ground's
 *  own n·l. Plains stay one tone; crater walls, berms, pit cuts and the far
 *  side of a boulder read as bands. Per fragment, no derivatives, no
 *  extensions, no loops. (The placement ghost takes the buildings' own
 *  three-step ramp instead — `ramp: 'building'` — so a form reads like the
 *  structure it will become.)
 *
 *  The terrain's own material also wears the fine detail the grid cannot hold
 *  (`detail`: craters and grain, terrain/groundDetail.ts): two texture lookups
 *  a pixel, and the sun-side crater wall cut from the stored offsets, so it
 *  turns with the key light. A vertex with `aBare` 1 wears none (cut rock,
 *  spoil, ink); every geometry drawn with that material carries the attribute.
 *
 *  Every material made here shares the program's source (three compiles it
 *  once per set of options), so the ground costs one or two programs. The
 *  `#define MBB_CEL` marker makes a compile error in it the cel programs'
 *  own fault: game.ts falls back to stock Lambert for all of them
 *  (materials.replaceCustom). */
import * as THREE from 'three';
import { BROAD, FINE, REACH, groundDetail } from '../terrain/groundDetail';
import { celLightUniforms } from './celLighting';

/** the fine layer is turned by this (cos, sin), so its repeats do not line up with the broad one's */
const TURN: readonly [number, number] = [0.8, 0.6];
/** how sharp a crater's edges are: 1 / the width of the step, in radii² */
const EDGE = 12;

/** 1: craters are drawn (0 only when a test or a probe asks: debug `groundCraters`) */
export const groundCraters = { value: 1 };

/** a number as a GLSL float */
const num = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

const VERT = /* glsl */`
#define MBB_CEL
varying vec3 vCol;
varying vec3 vN;
#ifdef CEL_DETAIL
	uniform vec2 uDetailSun;
	attribute float aBare;
	varying float vBare;
	// where each layer's texture is read (xy broad, zw fine), and the way to the sun in each one's frame
	varying vec4 vDetailUv;
	varying vec4 vDetailSun;
#endif
void main() {
	vec3 c = vec3( 1.0 );
	#ifdef USE_COLOR
		c = color;
	#endif
	vec3 n = normal;
	mat4 m = modelMatrix;
	#ifdef USE_INSTANCING_COLOR
		c *= instanceColor;
	#endif
	#ifdef USE_INSTANCING
		// the normal matrix of a squashed boulder: as three's own Lambert does it
		mat3 im = mat3( instanceMatrix );
		n /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
		n = im * n;
		m = modelMatrix * instanceMatrix;
	#endif
	vN = normalize( mat3( modelMatrix ) * n );
	vCol = c;
	#ifdef CEL_DETAIL
		vec2 p = ( m * vec4( position, 1.0 ) ).xz;
		const mat2 turn = mat2( ${num(TURN[0])}, ${num(TURN[1])}, ${num(-TURN[1])}, ${num(TURN[0])} );
		vDetailUv = vec4( p / ${num(BROAD.tile)}, ( turn * p ) / ${num(FINE.tile)} );
		vDetailSun = vec4( uDetailSun, turn * uDetailSun );
		vBare = aBare;
	#endif
	gl_Position = projectionMatrix * viewMatrix * m * vec4( position, 1.0 );
}
`;

/** the ground's tone steps: linear brightness per step (about 6% of the
 *  mare's own tone; no logarithms, which software GL pays for), and the soft
 *  share of each step's edge (a linear ramp from 0.4 to 0.6 of the step) */
const POSTER_STEP = 0.014, POSTER_EDGE = ['0.4', '5.0'];

const FRAG = /* glsl */`
#define MBB_CEL
uniform vec3 uLightDir;
uniform vec3 uLightFull;
uniform vec2 uGroundRamp;
uniform vec3 uRamp;
uniform vec2 uRampEdge;
uniform float uRampSoft;
uniform vec3 uTint;
uniform vec3 uEmit;
uniform float uOpacity;
varying vec3 vCol;
varying vec3 vN;
#ifdef CEL_DETAIL
	uniform sampler2D uDetailBroad;
	uniform sampler2D uDetailFine;
	uniform float uCraters;
	varying float vBare;
	varying vec4 vDetailUv;
	varying vec4 vDetailSun;
	// one layer: the tone noise, and a crater from its offset d (radii): a pale rim, a darker
	// floor, the wall toward the sun in shade and the far wall lit
	float detailLayer( vec4 t, vec2 sun ) {
		vec2 d = ( t.rg - 0.5 ) * ${num(2 * REACH)};
		float q = dot( d, d );
		float along = dot( d, sun );
		float inside = clamp( ( 1.0 - q ) * ${num(EDGE)} + 0.5, 0.0, 1.0 );
		float rim = clamp( ( 1.49 - q ) * ${num(EDGE)} + 0.5, 0.0, 1.0 ) - inside;
		float shade = clamp( ( q + 1.1 * along - 0.7 ) * ${num(EDGE)} + 0.5, 0.0, 1.0 );
		float lit = clamp( ( q - 0.8 * along - 0.84 ) * ${num(EDGE)} + 0.5, 0.0, 1.0 );
		return t.a - 0.5 + uCraters * t.b * ( 0.075 * rim + inside * ( 0.14 * lit - 0.23 * shade - 0.05 ) );
	}
#endif
void main() {
	vec3 albedo = vCol;
	#ifdef CEL_POSTER
		// the ground's own tone in flat patches, not a smear: brightness in steps
		// of about ${POSTER_STEP} (linear, the hue left alone), each edge a hair soft
		float lum = max( dot( albedo, vec3( 0.3, 0.59, 0.11 ) ), 0.0001 );
		float t = lum * ${(1 / POSTER_STEP).toFixed(2)};
		float r = fract( t );
		albedo *= ( t - r + clamp( ( r - ${POSTER_EDGE[0]} ) * ${POSTER_EDGE[1]}, 0.0, 1.0 ) ) / t;
	#endif
	#ifdef CEL_DETAIL
		albedo *= 1.0 + ( 1.0 - vBare ) * ( detailLayer( texture2D( uDetailBroad, vDetailUv.xy ), vDetailSun.xy )
			+ detailLayer( texture2D( uDetailFine, vDetailUv.zw ), vDetailSun.zw ) );
	#endif
	float ndl = dot( normalize( vN ), uLightDir );
	#ifdef CEL_BUILDING_RAMP
		float s0 = smoothstep( uRampEdge.x - uRampSoft, uRampEdge.x + uRampSoft, ndl );
		float s1 = smoothstep( uRampEdge.y - uRampSoft, uRampEdge.y + uRampSoft, ndl );
		float q = mix( mix( uRamp.z, uRamp.y, s1 ), uRamp.x, s0 );
	#else
		// n·l against level ground's own: 0 on the flat, negative turned from the light
		float d = ndl - uLightDir.y;
		float s = smoothstep( -uGroundRamp.y - uRampSoft, -uGroundRamp.y + uRampSoft, d );
		float q = mix( uGroundRamp.x, 1.0, s );
	#endif
	gl_FragColor = vec4( albedo * uTint * uLightFull * q + uEmit, uOpacity );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}
`;

/** A ground material: vertex colours and/or instance colours, `tint` a flat
 *  multiplier (1 = none), the rest as any three material's parameters. */
export function celSurface(name: string, params: {
  vertexColors?: boolean; tint?: THREE.ColorRepresentation; emit?: THREE.ColorRepresentation; opacity?: number;
  /** 'ground' (default): two steps; 'building': the buildings' ramp */
  ramp?: 'ground' | 'building';
  /** the vertex colours' brightness in flat steps (the terrain and the horizon ring) */
  poster?: boolean;
  /** craters and grain (the terrain's material: its geometry carries `aBare`) */
  detail?: boolean;
  transparent?: boolean; depthWrite?: boolean;
  polygonOffset?: boolean; polygonOffsetFactor?: number; polygonOffsetUnits?: number;
} = {}): THREE.ShaderMaterial {
  const { tint = 0xffffff, emit = 0x000000, opacity = 1, ramp = 'ground', poster = false, detail = false, ...rest } = params;
  const textures = detail ? groundDetail() : null;
  const mat = new THREE.ShaderMaterial({
    name,
    vertexShader: VERT,
    fragmentShader: FRAG,
    ...rest,
    defines: { ...(ramp === 'building' ? { CEL_BUILDING_RAMP: 1 } : {}), ...(poster ? { CEL_POSTER: 1 } : {}), ...(detail ? { CEL_DETAIL: 1 } : {}) },
    transparent: rest.transparent ?? opacity < 1,
    uniforms: {
      uLightDir: celLightUniforms.uLightDir,
      uLightFull: celLightUniforms.uLightFull,
      uGroundRamp: celLightUniforms.uGroundRamp,
      uRamp: celLightUniforms.uRamp,
      uRampEdge: celLightUniforms.uRampEdge,
      uRampSoft: celLightUniforms.uRampSoft,
      uTint: { value: new THREE.Color(tint) },
      uEmit: { value: new THREE.Color(emit) },
      uOpacity: { value: opacity },
      ...(textures ? { uDetailBroad: { value: textures.broad }, uDetailFine: { value: textures.fine },
        uDetailSun: celLightUniforms.uDetailSun, uCraters: groundCraters } : {}),
    },
  });
  mat.opacity = opacity; // (safe mode's unlit twin copies it)
  return mat;
}

/** Stock Lambert in the same colours: the fallback when the ground program
 *  does not compile on a GPU. */
export function celSurfaceFallback(params: { vertexColors?: boolean } = {}): THREE.Material {
  return new THREE.MeshLambertMaterial(params);
}
