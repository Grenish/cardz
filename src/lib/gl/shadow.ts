import { Color, CustomBlending, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Vector4, type Texture } from "three";

/**
 * Soft shadows worked out in closed form. Each flat thing in front of the wall
 * (card, strap strands, the metalwork) is projected along the light onto the wall as a
 * parallelogram, whose blurred coverage is a product of error functions. No
 * shadow map, no extra pass, and the penumbra is perfectly smooth.
 */
export const SHADOW_GLSL = /* glsl */ `
uniform vec4 uQuad[6];   // centre.xy, half-axis u.xy
uniform vec4 uQuadV[6];  // half-axis v.xy, blur, strength
float erf(float x) { return sign(x) * sqrt(1. - exp(-1.2732 * x * x)); }
float cover(float t, float s) { return .5 * (erf((t + 1.) / s) - erf((t - 1.) / s)); }
float quadShadow(vec2 p, vec4 q, vec4 v) {
  vec2 d = p - q.xy;
  float det = q.z * v.y - q.w * v.x;
  float ad = max(abs(det), 1e-4) * (det < 0. ? -1. : 1.);
  float a = (d.x * v.y - d.y * v.x) / ad;
  float b = (q.z * d.y - q.w * d.x) / ad;
  float sa = v.z * length(v.xy) / abs(ad);
  float sb = v.z * length(q.zw) / abs(ad);
  return cover(a, sa) * cover(b, sb) * v.w;
}
float shade(vec2 p) {
  float card = quadShadow(p, uQuad[0], uQuadV[0]);
  float metal = quadShadow(p, uQuad[1], uQuadV[1]);
  float left = quadShadow(p, uQuad[2], uQuadV[2]);
  float right = quadShadow(p, uQuad[3], uQuadV[3]);
#ifdef BENT
  // A strand in two lengths: their soft ends add up to an unbroken one.
  left = min(1., left + quadShadow(p, uQuad[4], uQuadV[4]));
  right = min(1., right + quadShadow(p, uQuad[5], uQuadV[5]));
#endif
  return 1. - (1. - card) * (1. - metal) * (1. - left) * (1. - right);
}
`;

const LIGHT = new Vector3(-0.42, 0.78, 1).normalize();
const c = new Vector3(), u = new Vector3(), v = new Vector3();

export class ShadowUniforms {
  uQuad = { value: Array.from({ length: 6 }, () => new Vector4(0, 0, 1, 0)) };
  uQuadV = { value: Array.from({ length: 6 }, () => new Vector4(0, 1, 1, 0)) };

  /** Wall at z = `wall`. Blur grows with distance from it. */
  private set(i: number, strength: number, wall: number, softness: number) {
    const drop = (p: Vector3) => { const t = (p.z - wall) / LIGHT.z; return [p.x - LIGHT.x * t, p.y - LIGHT.y * t] as const; };
    const o = drop(c);
    const du = [u.x - (LIGHT.x * u.z) / LIGHT.z, u.y - (LIGHT.y * u.z) / LIGHT.z];
    const dv = [v.x - (LIGHT.x * v.z) / LIGHT.z, v.y - (LIGHT.y * v.z) / LIGHT.z];
    this.uQuad.value[i].set(o[0], o[1], du[0], du[1]);
    this.uQuadV.value[i].set(dv[0], dv[1], Math.max(0.12, (c.z - wall) * softness), strength);
  }

  card(m: Matrix4, w: number, h: number, wall: number, softness = 0.3, strength = 1) {
    c.setFromMatrixPosition(m);
    u.setFromMatrixColumn(m, 0).multiplyScalar(w / 2);
    v.setFromMatrixColumn(m, 1).multiplyScalar(h / 2);
    this.set(0, strength, wall, softness);
  }
  /** A length of strap (2–5: left, right, and the far half of each) or the metalwork (1), from `a` to `b`. */
  strip(i: 1 | 2 | 3 | 4 | 5, a: Vector3, b: Vector3, width: number, wall: number, softness = 0.3, strength = 0.8) {
    c.copy(a).add(b).multiplyScalar(0.5);
    v.copy(b).sub(a).multiplyScalar(0.5);
    // Flat to the light, whichever way it runs.
    const l = Math.hypot(v.x, v.y) || 1;
    u.set((v.y / l) * (width / 2), (-v.x / l) * (width / 2), 0);
    this.set(i, strength, wall, softness);
  }
  clearLanyard() { for (let i = 1; i < 6; i++) this.uQuadV.value[i].w = 0; }
}

/** Seamless-paper backdrop for the studio: lit from upper left, shadow included. */
export function backdropMesh(shadow: ShadowUniforms) {
  const uColor = { value: new Color("#b9c8d6") };
  // Which of SCENES to draw. All one program, so switching never compiles anything.
  const uScene = { value: 0 };
  // Something painted on the wall, and where: centre, then half its width and height.
  const uArt = { value: null as Texture | null }, uArtBox = { value: new Vector4() };
  // For pictures developed later: no grain yet, and a little brighter, to survive being toned with the card.
  const uRaw = { value: 0 };
  const mat = new ShaderMaterial({
    depthWrite: false, toneMapped: false, defines: { BENT: "" },
    uniforms: { uColor, uScene, uArt, uArtBox, uRaw, uQuad: shadow.uQuad, uQuadV: shadow.uQuadV },
    vertexShader: "varying vec2 p; void main(){ p = (modelMatrix * vec4(position,1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `varying vec2 p; uniform vec3 uColor; uniform int uScene; uniform sampler2D uArt; uniform vec4 uArtBox; uniform float uRaw; ${SHADOW_GLSL}
      float grain(vec2 q){ return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); }
      // Coverage of a line \`w\` wide every \`every\` centimetres, softened to a pixel.
      float rule(float x, float every, float w){
        float d = abs(fract(x / every - .5) - .5) * every, px = fwidth(x);
        return 1. - smoothstep(w * .5 - px * .5, w * .5 + px * .5 + 1e-5, d);
      }
      void main(){
        vec2 s = p;
        // Past its edges the painting carries on as it left off.
        vec3 base = uArtBox.z > 0. ? texture2D(uArt, (p - uArtBox.xy) / uArtBox.zw * .5 + .5).rgb : uColor;
        float pool = exp(-dot(s - vec2(-3., 4.), s - vec2(-3., 4.)) / 260.);
        vec3 paper = base, dark = base * .34;
        float lamp = 1.;
        if (uScene == 1) {
          // One lamp in a dim room.
          float d = length((s - vec2(-1., 1.6)) * vec2(1., .86));
          lamp = mix(.24, 1.16, smoothstep(17., 2., d));
        } else if (uScene == 2) paper = mix(base * .36, base * 1.05 + .07, smoothstep(-11., 11., s.y + s.x * .12));
        else if (uScene == 3) {
          float fine = max(rule(s.x, 1., .035), rule(s.y, 1., .035)), bold = max(rule(s.x, 5., .075), rule(s.y, 5., .075));
          paper = mix(paper, paper * .5 + vec3(.5), fine * .3 + bold * .34);
        } else if (uScene == 4) {
          vec2 q = (fract(s / 2.2) - .5) * 2.2;
          float px = fwidth(s.x), hole = 1. - smoothstep(.3 - px, .3 + px, length(q));
          // The lower lip of each hole catches the light.
          float lip = 1. - smoothstep(.3 - px, .34 + px, length(q + vec2(-.03, .045)));
          paper = mix(paper, paper * .55 + vec3(.45), (lip - hole * lip) * .8);
          paper = mix(paper, dark * .55, hole * .92);
        } else if (uScene == 5) paper = mix(paper, paper * .8, rule((s.x + s.y) * .7071, 3.2, 1.6));
        vec3 col = paper * lamp * mix(.7, 1.1, uScene == 1 ? 1. : pool);
        // Shadows on coloured paper keep the paper's hue: light bounces around under the card.
        col *= mix(vec3(1.), uColor * .42 + .2, shade(p) * .82);
        gl_FragColor = vec4(col + uRaw * .04, 1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 160. * (1. - uRaw);
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(400, 400), mat);
  mesh.renderOrder = -10;
  return { mesh, color: uColor.value, scene: uScene, art: uArt, artBox: uArtBox.value, raw: uRaw };
}

/** Shadow alone, for the gallery, where the paper is the page's own background. */
export function shadowMesh(shadow: ShadowUniforms, geometry: PlaneGeometry) {
  const uSize = { value: new Vector2(1, 1) };
  const mat = new ShaderMaterial({
    // Drawn first and without depth, in the opaque pass: a wide card swings back past
    // the wall as it turns, and must never end up underneath its own shadow.
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uSize, uTint: { value: new Color("#000") }, uQuad: shadow.uQuad, uQuadV: shadow.uQuadV },
    // Works in the card's own frame, before the tile is placed on the page.
    vertexShader: "varying vec2 p; uniform vec2 uSize; void main(){ p = position.xy * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, position.z, 1.); }",
    fragmentShader: `varying vec2 p; uniform vec3 uTint; ${SHADOW_GLSL}
      void main(){ float a = shade(p) * .46; gl_FragColor = vec4(uTint * a, a); }`,
  });
  const mesh = new Mesh(geometry, mat);
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  return { mesh, size: uSize.value, tint: mat.uniforms.uTint.value as Color };
}
