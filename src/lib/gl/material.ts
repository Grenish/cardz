import { Color, MeshPhysicalMaterial, Vector2, Vector3, type IUniform, type MeshPhysicalMaterialParameters, type Texture } from "three";
import { mix, type CardDesign, type Finish } from "@/lib/card/design";
import { stockColor } from "@/lib/card/paint/finish";
import { LIGHT_DIRS } from "./renderer";
import { grainAt, type Grain } from "./textures";

type Look = {
  grain: Grain;
  /** Tiles per centimetre. */
  per: number;
  depth: number;
  /** How much darker the hollows of the grain are. */
  crease?: number;
  params: MeshPhysicalMaterialParameters;
};

export const LOOKS: Record<Finish, Look> = {
  cotton: { grain: "fibre", per: 0.42, depth: 0.36, params: {} },
  soft: { grain: "fine", per: 0.9, depth: 0.16, params: { sheen: 0.18, sheenRoughness: 0.55, sheenColor: new Color("#ffffff") } },
  gloss: { grain: "peel", per: 0.3, depth: 0.05, params: { clearcoat: 1, clearcoatRoughness: 0.035 } },
  steel: { grain: "brushed", per: 0.2, depth: 0.5, params: { anisotropy: 0.6 } },
  holo: { grain: "peel", per: 0.3, depth: 0.05, params: { clearcoat: 0.8, clearcoatRoughness: 0.05 } },
  acrylic: { grain: "peel", per: 0.2, depth: 0.012, params: { ior: 1.49 } },
  carbon: { grain: "twill", per: 0.62, depth: 0.85, params: { clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1 } },
  leather: { grain: "pebble", per: 0.5, depth: 0.8, crease: 1, params: { specularIntensity: 0.75 } },
  wood: { grain: "timber", per: 0.3, depth: 0.2, params: { specularIntensity: 0.6 } },
  marble: { grain: "peel", per: 0.2, depth: 0.02, params: { clearcoat: 1, clearcoatRoughness: 0.03 } },
  mirror: { grain: "peel", per: 0.16, depth: 0.018, params: {} },
  glitter: { grain: "flake", per: 0.36, depth: 1, params: { roughness: 0.5, clearcoat: 0.7, clearcoatRoughness: 0.08 } },
};

/** A board is always sawn along its length. */
export const grainOf = (f: Finish, cm: { w: number; h: number }): Grain => (f === "wood" && cm.w > cm.h ? "brushed" : LOOKS[f].grain);

/** Thickness in cm, slightly heavier than life so the edge reads on screen. */
export const THICKNESS: Record<Finish, number> = {
  cotton: 0.13, soft: 0.1, gloss: 0.1, steel: 0.085, holo: 0.1, acrylic: 0.26, carbon: 0.12,
  leather: 0.17, wood: 0.18, marble: 0.22, mirror: 0.085, glitter: 0.11,
};

type Uniforms = {
  uTexel: IUniform<Vector2>;
  uRelief: IUniform<number>;
  uGlass: IUniform<Color>;
  uGlassAlpha: IUniform<number>;
  uSize: IUniform<Vector2>;
  uCrease: IUniform<number>;
  /** 1 when a hook hangs in the slot, for its shadow on the card. */
  uHook: IUniform<number>;
};
/** World-space light directions, shared by every material and turned together with the environment. */
export const lightUniform: IUniform<Vector3[]> = { value: LIGHT_DIRS.map((v) => v.clone()) };

const PARS = /* glsl */ `
#include <common>
uniform vec2 uTexel;
uniform float uRelief;
uniform vec3 uGlass;
uniform float uGlassAlpha;
uniform vec2 uSize;
uniform float uHook;
uniform float uCrease;
uniform vec3 uLights[4];

vec3 spectrum(float nm) {
  vec3 d = (vec3(nm) - vec3(615., 545., 455.)) / vec3(46., 40., 30.);
  vec3 c = exp(-d * d);
  float v = (nm - 420.) / 20.;
  c.r += .3 * exp(-v * v);
  return c;
}
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
/* Reflective diffraction grating: light leaves at an angle set by its wavelength. */
vec3 diffraction(vec2 cm, mat3 frame, vec3 view) {
  // Rolled film: the grooves curve gently across the sheet, with a fine
  // stamped fleck that catches the light a touch differently.
  vec2 fleck = floor(cm * 46.);
  vec2 rnd = hash2(fleck);
  float fine = 1. - smoothstep(.25, .75, fwidth(cm.x) * 46.);
  float a = .7 + sin(cm.x * .42 + cm.y * .3) * .34 + sin(cm.y * .7 - cm.x * .25) * .16 + (rnd.x - .5) * .2 * fine;
  vec3 across = frame * vec3(cos(a), sin(a), 0.);
  vec3 along = frame * vec3(-sin(a), cos(a), 0.);
  vec3 sum = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec3 L = normalize((viewMatrix * vec4(uLights[i], 0.)).xyz);
    vec3 S = L + view;
    float u = abs(dot(S, across)) * 1500.;
    float w = dot(S, along);
    float lit = saturate(dot(L, frame[2]) * 2. + .15) * exp(-w * w * 1.6);
    sum += (spectrum(u) + spectrum(u * .5) * .75 + spectrum(u * .3333) * .45) * lit;
  }
  return sum * (1. + (rnd.y - .5) * .7 * fine);
}
float holoMask = 0.;
`;

// Sampled a little sharper than the default mip, so small print holds up at a distance.
const MAP = /* glsl */ `
#ifdef USE_MAP
  diffuseColor *= texture2D(map, vMapUv, -.6);
#endif
#ifdef ACRYLIC
  float inked = diffuseColor.a;
  diffuseColor.rgb = mix(uGlass, diffuseColor.rgb, inked);
  diffuseColor.a = mix(uGlassAlpha, .97, inked);
#endif
`;

// Blue channel: 0 = ink or paper, 0.12 = something matte stuck on top, 0.8 = metal, 1 = diffraction foil.
const METALNESS = /* glsl */ `
#include <metalnessmap_fragment>
holoMask = smoothstep(.87, .97, metalnessFactor);
metalnessFactor = clamp((metalnessFactor - .16) * 1.5625, 0., 1.);
`;

// Relief from the height channel plus the tiling grain, combined in tangent space.
const NORMAL = /* glsl */ `
{
  vec2 q = vRoughnessMapUv;
  float hx = texture2D(roughnessMap, q + vec2(uTexel.x, 0.)).r - texture2D(roughnessMap, q - vec2(uTexel.x, 0.)).r;
  float hy = texture2D(roughnessMap, q + vec2(0., uTexel.y)).r - texture2D(roughnessMap, q - vec2(0., uTexel.y)).r;
  vec4 grain = texture2D(normalMap, vNormalMapUv);
  vec3 g = grain.xyz * 2. - 1.;
  // Foil, varnish and vinyl bridge the paper's grain instead of following it.
  float over = smoothstep(.05, .09, texelRoughness.b) * (1. - smoothstep(.15, .25, texelRoughness.b));
  float bare = smoothstep(.31, .39, texelRoughness.g) * (1. - over) * .9 + .1;
  vec2 slope = g.xy / max(g.z, .2) * normalScale * bare - vec2(hx, hy) * uRelief;
  normal = normalize(tbn * vec3(slope, 1.));
  diffuseColor.rgb *= mix(1., mix(.5, 1.12, grain.a), uCrease * bare);
}
`;

const OUTPUT = /* glsl */ `
if (holoMask > .01) {
  vec3 fan = diffraction((vRoughnessMapUv - .5) * uSize, mat3(tbn[0], tbn[1], normal), normalize(vViewPosition));
  outgoingLight = mix(outgoingLight, outgoingLight * .62 + fan * .62 * diffuseColor.rgb, holoMask);
}
if (uHook > .5) {
  // Hook and wire, a few millimetres proud of the slot, with the light up and to the left.
  vec2 at = vec2((vRoughnessMapUv.x - .5) * uSize.x, (1. - vRoughnessMapUv.y) * uSize.y);
  vec2 d = at - vec2(.2, clamp(at.y, -1., .62));
  outgoingLight *= 1. - .5 * (1. - smoothstep(.06, .44, length(d)));
}
#ifdef ACRYLIC
  // Clear plastic: the body lets light through, the reflection on it does not.
  vec3 shine = max(outgoingLight - totalDiffuse, vec3(0.));
  outgoingLight = totalDiffuse * diffuseColor.a + shine;
  diffuseColor.a = max(diffuseColor.a, min(max(shine.r, max(shine.g, shine.b)), 1.));
#endif
#include <opaque_fragment>
`;

export type FaceMaterial = MeshPhysicalMaterial & { uniformsRef: Uniforms };

export function faceMaterial(finish: Finish, color: Texture, surface: Texture, cm: { w: number; h: number }, tex: { w: number; h: number }): FaceMaterial {
  const look = LOOKS[finish];
  const acrylic = finish === "acrylic";
  const m = new MeshPhysicalMaterial({
    map: color, roughnessMap: surface, metalnessMap: surface, roughness: 1, metalness: 1,
    normalMap: grainAt(grainOf(finish, cm), cm.w * look.per, cm.h * look.per),
    normalScale: new Vector2(look.depth, look.depth),
    ...look.params,
  }) as FaceMaterial;
  if (acrylic) {
    m.transparent = true;
    m.premultipliedAlpha = true;
    m.depthWrite = false;
    m.defines = { ...m.defines, ACRYLIC: "" };
  }
  const u: Uniforms = {
    uTexel: { value: new Vector2(1 / tex.w, 1 / tex.h) },
    // Slope is per texel, so scale with resolution to keep the same physical depth.
    uRelief: { value: (tex.w / cm.w) * 0.0135 },
    uGlass: { value: new Color("#ffffff") },
    uGlassAlpha: { value: 0.2 },
    uSize: { value: new Vector2(cm.w, cm.h) },
    uCrease: { value: look.crease ?? 0 },
    uHook: { value: 0 },
  };
  m.uniformsRef = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uLights: lightUniform });
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", PARS)
      .replace("#include <map_fragment>", MAP)
      .replace("#include <metalnessmap_fragment>", METALNESS)
      .replace("#include <normal_fragment_maps>", NORMAL)
      .replace("#include <opaque_fragment>", OUTPUT);
    if (acrylic) s.fragmentShader = s.fragmentShader.replace("#include <premultiplied_alpha_fragment>", "");
  };
  m.customProgramCacheKey = () => (acrylic ? "card-acrylic" : "card");
  return m;
}

/** Retint without recompiling. */
export function tintGlass(m: FaceMaterial, hex: string) {
  // Tinted sheet absorbs light, so it sits a little darker than its swatch.
  m.uniformsRef.uGlass.value.set(mix(hex, "#000000", 0.2));
  m.uniformsRef.uGlassAlpha.value = 0.6;
}

/** Materials whose edge is painted in a colour of its own, rather than showing what the card is made of. */
export const paintedEdge = (f: Finish) => f === "cotton" || f === "soft" || f === "gloss" || f === "leather" || f === "glitter";

export function edgeMaterial(d: CardDesign): MeshPhysicalMaterial {
  switch (d.finish) {
    case "wood": return new MeshPhysicalMaterial({ color: mix(stockColor("wood", d.stock)!, "#2a1608", 0.3), roughness: 0.66 });
    case "marble": return new MeshPhysicalMaterial({ color: d.stock, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04 });
    case "mirror":
    case "steel": return new MeshPhysicalMaterial({ color: mix(d.stock, "#c9ccd1", 0.4), metalness: 1, roughness: 0.22 });
    case "holo": return new MeshPhysicalMaterial({ color: "#eef0f5", metalness: 0.2, roughness: 0.3, clearcoat: 1 });
    case "carbon": return new MeshPhysicalMaterial({ color: "#101114", roughness: 0.32, clearcoat: 1 });
    case "acrylic":
      // Cut acrylic edges collect light, so they glow a little brighter than the sheet.
      return new MeshPhysicalMaterial({
        color: mix(d.stock, "#ffffff", 0.35), roughness: 0.12, transparent: true, opacity: 0.72,
        emissive: new Color(d.stock), emissiveIntensity: 0.22,
      });
    default:
      return new MeshPhysicalMaterial({ color: d.edge, roughness: d.finish === "cotton" ? 0.9 : d.finish === "leather" ? 0.55 : 0.42 });
  }
}
