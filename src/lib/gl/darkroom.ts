import {
  AddEquation, CustomBlending, DirectionalLight, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OrthographicCamera, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, Scene, ShaderMaterial, ShadowMaterial, SRGBColorSpace, CanvasTexture, UnsignedByteType, Vector3, WebGLRenderTarget,
} from "three";
import { mix, SCENES, type Scene as Backdrop } from "@/lib/card/design";
import type { Area } from "@/lib/card/paint/wall";
import { lightUniform } from "./material";
import { getRenderer, LIGHT_DIRS, studioEnvironment } from "./renderer";
import { backdropMesh, ShadowUniforms } from "./shadow";

export const W = 1200, H = 630;
const half = (deg: number) => Math.tan((deg * Math.PI) / 360);
/** Evenly scattered points that stay even however many are taken. */
const scatter = (i: number, dim: number) => (0.5 + i * [0.7548776662, 0.5698402910, 0.8191725134, 0.6710436067, 0.5497004779, 0.8566748839, 0.7338918567][dim]) % 1;
const disc = (u: number, v: number, r: number) => { const a = v * Math.PI * 2, d = Math.sqrt(u) * r; return [Math.cos(a) * d, Math.sin(a) * d] as const; };

export type Exposure = {
  /** How many moments to average. More for wide-open lenses and long trails. */
  frames?: number;
  /** Radius of the lens opening, in centimetres. 0 keeps everything sharp. */
  lens?: number;
  /** The point that stays in focus. */
  focus?: Vector3;
  /** Above 1, exposures add up instead of averaging out, as they do on a dark set. */
  gain?: number;
  /** Move things to where they are at `t`, 0 to 1. */
  move?: (t: number) => void;
};

/**
 * A photograph rather than a screenshot. The picture is the average of many exposures, each
 * with the camera, the light and the subject somewhere slightly different, which is
 * what gives a real one its soft shadows, shallow focus and blur. It is developed off
 * screen, a few exposures at a time, so the page neither flickers nor stalls.
 */
export class Darkroom {
  readonly scene = new Scene();
  readonly cam = new PerspectiveCamera(24, W / H, 0.3, 600);
  readonly paper = backdropMesh(new ShadowUniforms());
  readonly key = new DirectionalLight(0xffffff, 2.5);
  /** How far shadows on the wall go towards black. */
  readonly shade = new ShadowMaterial({ opacity: 0.62, toneMapped: false });
  private floor = new Mesh(new PlaneGeometry(400, 400), this.shade);
  /** Turns the key light down, for scenes with a light of their own. */
  dim = 1;
  private aim = new Vector3(-0.42, 0.78, 1).normalize();
  private spread = 0.13;
  private gl = getRenderer();
  private bin: { dispose(): void }[] = [this.shade, this.floor.geometry, this.paper.mesh.geometry, this.paper.mesh.material];
  private frame = target(HalfFloatType);
  private sum = target(HalfFloatType);
  private bright = target(HalfFloatType, 2);
  private print = target(UnsignedByteType);
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private add = new ShaderMaterial({
    depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    uniforms: { map: { value: this.frame.texture }, k: { value: 1 } }, vertexShader: FULL,
    // A glint far brighter than white would leave a speckle for every exposure it lands in.
    fragmentShader: "varying vec2 u; uniform sampler2D map; uniform float k; void main(){ vec3 c = texture2D(map, u).rgb; gl_FragColor = vec4(min(max(c, 0.), vec3(4.)) * k, 1.); }",
  });
  private glare = new ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { map: { value: this.sum.texture } }, vertexShader: FULL,
    fragmentShader: "varying vec2 u; uniform sampler2D map; void main(){ vec3 c = texture2D(map, u).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * max(l - 1.4, 0.) / max(l, .001), 1.); }",
  });
  private develop = new ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { map: { value: this.sum.texture }, bright: { value: this.bright.texture } }, vertexShader: FULL,
    fragmentShader: `varying vec2 u; uniform sampler2D map, bright;
      vec3 neutral(vec3 c){
        float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o;
        float p = max(c.r, max(c.g, c.b)); if (p < .76) return c;
        float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p;
        return mix(c, vec3(n), 1. - 1. / (.15 * (p - n) + 1.));
      }
      void main(){
        vec3 c = texture2D(map, u).rgb;
        // Light spills a little from anything brighter than the paper. Each step is twice as wide and half as strong.
        vec2 px = 1. / vec2(textureSize(bright, 0));
        for (int l = 1; l <= 6; l++) {
          float f = float(l), step = exp2(f) * .75;
          vec3 g = vec3(0.);
          for (int i = 0; i < 9; i++) g += textureLod(bright, u + vec2(i % 3 - 1, i / 3 - 1) * step * px, f).rgb;
          c += g / 9. * .13;
        }
        vec2 v = (u - .5) * vec2(1., .62);
        c = neutral(c * (1. - dot(v, v) * .4));
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c));
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        gl_FragColor = vec4(c + (n - .5) / 255., 1.);
      }`,
  });

  /** `backdrop` is the studio's own, so both reflect the same room and share one copy of it. */
  constructor(backdrop: string) {
    this.scene.environment = studioEnvironment(mix(backdrop, "#d0d2d4", 0.35));
    this.floor.renderOrder = -9;
    this.floor.receiveShadow = true;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.035;
    this.quad.frustumCulled = false;
    this.scene.add(this.paper.mesh, this.floor, this.key, this.key.target);
    this.reach(14);
    this.wall(-2);
  }

  own<T extends { dispose(): void }>(x: T): T { this.bin.push(x); return x; }

  /** Colour the wall and set its distance. `art` covers `area` of it. */
  wall(z: number, color = "#b9c8d6", scene: Backdrop = "plain", art?: HTMLCanvasElement, area?: Area) {
    this.paper.mesh.position.z = z;
    this.floor.position.z = z + 0.004;
    this.paper.color.set(color);
    this.shade.color.set(mix(color, "#05070c", 0.86));
    this.paper.scene.value = SCENES.indexOf(scene);
    if (art && area) {
      const t = this.own(new CanvasTexture(art));
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      t.generateMipmaps = true;
      this.paper.art.value = t;
      this.paper.artBox.set((area.l + area.r) / 2, (area.t + area.b) / 2, (area.r - area.l) / 2, (area.t - area.b) / 2);
    }
  }

  /** Where the light comes from, how big it is, and how far out things may cast shadows. */
  light(x: number, y: number, z: number, spread = 0.13) { this.aim.set(x, y, z).normalize(); this.spread = spread; }
  reach(r: number, x = 0, y = 0) {
    const s = this.key.shadow.camera;
    s.left = -r; s.right = r; s.top = r; s.bottom = -r; s.near = 1; s.far = 120;
    s.updateProjectionMatrix();
    this.key.target.position.set(x, y, 0);
  }

  /** Square on to the wall, `span` centimetres from top to bottom at the card, looking at (x, y). */
  front(span: number, x = 0, y = 0, fov = 24) { this.look([x, y, span / 2 / half(fov)], [x, y, 0], fov); }
  /** Walk round to one side of (x, y), keeping it where it was in the frame. */
  orbit(angle: number, x: number, y: number, z = 0) {
    const c = new Vector3(x, y, z), p = this.cam.position.clone().sub(c).applyAxisAngle(UP, angle).add(c);
    this.cam.position.copy(p);
    this.cam.rotateOnWorldAxis(UP, angle);
    this.cam.updateMatrixWorld();
  }
  look(from: [number, number, number], to: [number, number, number], fov = 24, roll = 0) {
    this.cam.fov = fov;
    this.cam.position.set(...from);
    this.cam.up.set(Math.sin(roll), Math.cos(roll), 0);
    this.cam.lookAt(...to);
    this.cam.updateMatrixWorld();
    this.cam.updateProjectionMatrix();
  }
  /** Where the wall at depth `z` shows up at a point on the picture, from -1 to 1 each way. */
  spot(x: number, y: number, z: number): Vector3 { return this.beyond(new Vector3(x, y, 0.5).unproject(this.cam), z); }
  /** What is on the wall behind a point, as the lens sees it. */
  beyond(p: Vector3, z: number): Vector3 {
    const from = this.cam.position, ray = p.clone().sub(from);
    return ray.multiplyScalar((z - from.z) / ray.z).add(from);
  }
  /** All of the wall that is in the picture, and `pad` more. */
  seen(z: number, pad = 0): Area {
    const c = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => this.spot(x, y, z)), xs = c.map((p) => p.x), ys = c.map((p) => p.y);
    return { l: Math.min(...xs) - pad, r: Math.max(...xs) + pad, t: Math.max(...ys) + pad, b: Math.min(...ys) - pad };
  }

  async expose({ frames = 40, lens = 0, gain = 1, focus, move }: Exposure = {}): Promise<string> {
    const { gl, scene, cam } = this;
    this.scene.traverse((o) => { if ((o as Mesh).isMesh && o !== this.floor && o !== this.paper.mesh) { o.castShadow = o.receiveShadow = true; } });
    const home = cam.position.clone(), right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const ahead = cam.getWorldDirection(new Vector3());
    const far = focus ? focus.clone().sub(home).dot(ahead) : home.length();
    const px = H / 2 / (far * half(cam.fov));
    this.paper.raw.value = 1 / gain;
    // Compiled against the off-screen target: the same material drawn to the page is a different program.
    await this.with(() => { move?.(0); gl.setRenderTarget(this.frame); return gl.compileAsync(scene, cam); });
    this.with(() => { gl.setRenderTarget(this.sum); gl.setClearColor(0, 1); gl.clear(); gl.setClearColor(0, 0); });

    const beams = LIGHT_DIRS.map((v) => v.clone());
    for (let i = 0; i < frames;) {
      this.with(() => {
        const until = performance.now() + 9;
        // At least two a turn, so a slow machine still gets there.
        for (let n = 0; i < frames && (n < 2 || performance.now() < until); n++, i++) {
          move?.((i + 0.5) / frames);
          // Every fourth exposure is lit from somewhere else in the room and only darkens the wall: that is the soft contact shade.
          const sky = i % 4 === 3, [lx, ly] = sky ? disc(scatter(i, 0), scatter(i, 1), 1.25) : disc(scatter(i, 0), scatter(i, 1), this.spread);
          dir.copy(this.aim);
          if (sky) dir.set(lx, ly + 0.25, 1); else { dir.x += lx; dir.y += ly; }
          this.key.position.copy(dir.normalize()).multiplyScalar(60).add(this.key.target.position);
          this.key.intensity = sky ? 0 : 2 * this.dim;
          lightUniform.value.forEach((v, k) => v.copy(beams[k]));

          const [ax, ay] = disc(scatter(i, 2), scatter(i, 3), lens);
          cam.position.copy(home).addScaledVector(right, ax).addScaledVector(up, ay);
          cam.setViewOffset(W, H, scatter(i, 4) - 0.5 - ax * px, scatter(i, 5) - 0.5 + ay * px, W, H);
          cam.updateMatrixWorld();
          gl.setRenderTarget(this.frame);
          gl.render(scene, cam);
          this.add.uniforms.k.value = gain / frames;
          this.pass(this.add, this.sum);
        }
      });
      await new Promise((r) => setTimeout(r));
    }
    cam.position.copy(home);
    cam.clearViewOffset();

    const bytes = new Uint8Array(W * H * 4);
    this.with(() => { this.pass(this.glare, this.bright); this.pass(this.develop, this.print); });
    await gl.readRenderTargetPixelsAsync(this.print, 0, 0, W, H, bytes);
    const out = document.createElement("canvas"), c = out.getContext("2d")!;
    out.width = W; out.height = H;
    const img = c.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(bytes.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    c.putImageData(img, 0, 0);
    // Some apps ignore link pictures over 300 KB.
    let url = "", q = 0.9;
    do { url = out.toDataURL("image/jpeg", q); q -= 0.07; } while (url.length > 395_000 && q > 0.5);
    return url;
  }

  private pass(m: ShaderMaterial, to: WebGLRenderTarget) {
    const { gl } = this, clear = gl.autoClear;
    this.quad.material = m;
    gl.autoClear = false;
    gl.setRenderTarget(to);
    gl.render(this.quad, this.flat);
    gl.autoClear = clear;
  }

  /** The page's own scene is drawn by the same renderer in between, so leave no trace. */
  private with<T>(run: () => T): T {
    const { gl } = this, on = gl.shadowMap.enabled, scissor = gl.getScissorTest(), clear = gl.autoClear, beams = lightUniform.value.map((v) => v.clone());
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    gl.setScissorTest(false);
    gl.autoClear = true;
    try { return run(); } finally {
      gl.setRenderTarget(null);
      gl.shadowMap.enabled = on;
      gl.setScissorTest(scissor);
      gl.autoClear = clear;
      lightUniform.value.forEach((v, i) => v.copy(beams[i]));
    }
  }

  dispose() {
    for (const x of [...this.bin, this.frame, this.sum, this.bright, this.print, this.quad.geometry, this.add, this.glare, this.develop, this.key]) x.dispose();
  }
}
const dir = new Vector3(), UP = new Vector3(0, 1, 0);
const FULL = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }";
function target(type: typeof HalfFloatType | typeof UnsignedByteType, shrink = 1) {
  const small = shrink > 1;
  return new WebGLRenderTarget(W / shrink, H / shrink, { type, minFilter: small ? LinearMipmapLinearFilter : LinearFilter, magFilter: LinearFilter, generateMipmaps: small, depthBuffer: type === HalfFloatType && !small });
}
