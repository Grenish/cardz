import {
  BackSide, Color, Mesh, NeutralToneMapping, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3,
  WebGLRenderer, type Texture, type WebGLRenderTarget,
} from "three";

/**
 * One WebGL context for the whole visit. The canvas is handed from page to page,
 * so moving between the wall, a card and the studio reuses compiled shaders and
 * uploaded textures instead of rebuilding them.
 */
let shared: WebGLRenderer | null = null;
const restored = new Set<() => void>();

export function getRenderer(): WebGLRenderer {
  if (shared) return shared;
  const r = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  r.toneMapping = NeutralToneMapping;
  r.toneMappingExposure = 1;
  r.setClearColor(0x000000, 0);
  r.domElement.setAttribute("aria-hidden", "true");
  // Reading shader logs makes the page wait for the driver, which undoes compiling in the background.
  r.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  // Cached after the first call. Asked later, it would wait for every upload and compile queued before it.
  r.capabilities.getMaxAnisotropy();
  r.domElement.addEventListener("webglcontextrestored", () => {
    envs.forEach((e) => e.dispose());
    envs.clear();
    restored.forEach((f) => f());
  });
  shared = r;
  return r;
}
export const onContextRestored = (f: () => void) => { restored.add(f); return () => void restored.delete(f); };

export function hasWebGL(): boolean {
  if (shared) return true;
  try {
    return !!getRenderer();
  } catch {
    return false;
  }
}

/** Positions of the studio lights. The foil shader needs them to split light into colour. */
export const LIGHTS = [
  // High enough that a card hanging at rest doesn't mirror it; that job is the window light's.
  { at: new Vector3(-5.2, 7.2, 3.6), w: 5.6, h: 3.8, power: 9.5 },
  { at: new Vector3(6.2, 0.8, 3.4), w: 1.3, h: 7.5, power: 11 },
  { at: new Vector3(-7, -0.6, 1.2), w: 1, h: 7, power: 6 },
  { at: new Vector3(0.6, 8, -1.5), w: 8, h: 2.6, power: 6 },
] as const;
export const LIGHT_DIRS = LIGHTS.map((l) => l.at.clone().normalize());

const envs = new Map<string, WebGLRenderTarget>();

/** A photographer's setup, baked to a reflection map: key softbox, two strips, an overhead, and a graded fill behind the camera. */
export function studioEnvironment(bounce = "#c9ccd0"): Texture {
  const hit = envs.get(bounce);
  if (hit) return hit.texture;
  const scene = new Scene();
  const room = new Mesh(
    new SphereGeometry(30, 32, 24),
    new ShaderMaterial({
      side: BackSide,
      uniforms: { tint: { value: new Color(bounce) } },
      vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `varying vec3 d; uniform vec3 tint;
        void main(){
          float up = d.y * .5 + .5;
          vec3 c = mix(vec3(.10), vec3(.62), smoothstep(.08, .95, up));
          c = mix(c, tint * (.25 + up * .5), .38);
          // Graded card behind the camera: what a flat, front-facing metal surface mirrors.
          float front = smoothstep(.45, 1., d.z);
          c += front * mix(vec3(.02), vec3(.55), smoothstep(-.32, .42, d.y + d.x * .22));
          // A tall window light just left of the lens. Its edge is what slides across
          // gloss, metal and foil as the card turns.
          vec2 a = vec2(atan(d.x, d.z), asin(d.y));
          // At rest it only reaches the card's upper corner, so ink stays dark.
          vec2 q = (a - vec2(-.66, .14)) * mat2(.94, -.342, .342, .94);
          vec2 e = 1. - smoothstep(vec2(.17, .42), vec2(.235, .56), abs(q));
          c += e.x * e.y * 3.;
          gl_FragColor = vec4(c, 1.);
        }`,
    }),
  );
  scene.add(room);
  const plane = new PlaneGeometry(1, 1);
  const boxes = LIGHTS.map((l) => {
    const m = new Mesh(plane, new ShaderMaterial({
      transparent: true,
      uniforms: { power: { value: l.power } },
      vertexShader: "varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `varying vec2 u; uniform float power;
        void main(){
          vec2 e = smoothstep(vec2(0.), vec2(.16), u) * smoothstep(vec2(0.), vec2(.16), 1. - u);
          float hot = 1. - .45 * length(u - .5);
          gl_FragColor = vec4(vec3(power * hot), e.x * e.y);
        }`,
    }));
    m.position.copy(l.at);
    m.scale.set(l.w, l.h, 1);
    m.lookAt(0, 0, 0);
    scene.add(m);
    return m;
  });
  const pmrem = new PMREMGenerator(getRenderer());
  const target = pmrem.fromScene(scene, 0.015, 0.1, 60);
  pmrem.dispose();
  room.geometry.dispose();
  room.material.dispose();
  plane.dispose();
  boxes.forEach((b) => b.material.dispose());
  // Keep a couple of tints so scrubbing the backdrop picker doesn't pile up targets.
  if (envs.size > 3) {
    const [k, old] = envs.entries().next().value!;
    old.dispose();
    envs.delete(k);
  }
  envs.set(bounce, target);
  return target.texture;
}

/**
 * Render-on-demand loop. `step` returns whether anything is still moving; when
 * it isn't, the loop stops and the GPU goes idle until something calls `kick`.
 * Resolution drops a notch if the device can't hold a steady frame rate.
 */
export class Loop {
  private raf = 0;
  private last = 0;
  private slow = 0;
  private stopped = false;
  ratio = Math.min(typeof devicePixelRatio === "number" ? devicePixelRatio : 1, 2);

  constructor(private step: (dt: number) => boolean, private onRatio: () => void) {}

  kick = () => {
    if (this.raf || this.stopped) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    const ms = this.last ? now - this.last : 16;
    this.last = now;
    this.raf = 0;
    if (ms > 26 && ms < 200) this.slow++;
    else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 24 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.35);
      this.slow = 0;
      this.onRatio();
    }
    // `step` may have called `kick`; a second request would run two frames at one timestamp.
    if (this.step(Math.min(ms, 50) / 1000) && !this.stopped && !this.raf) this.raf = requestAnimationFrame(this.tick);
  };

  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
