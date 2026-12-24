import type { Tone } from "../design";
import { isLibrarySticker, stickerUrl } from "../stickers";

const url = (src: string) =>
  isLibrarySticker(src) ? stickerUrl(src) : src.startsWith("a:") ? `/api/assets/${src.slice(2)}` : src;

const loaded = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();

/** Fetch and decode off the main thread, so painting never blocks on a decode. */
export function loadImage(src: string): Promise<void> {
  if (loaded.has(src)) return Promise.resolve();
  let p = loading.get(src);
  if (!p) {
    const img = new Image();
    img.src = url(src);
    p = img.decode().then(
      () => { loaded.set(src, img); },
      () => { /* a missing picture leaves a gap; it must not take the card down */ },
    ).finally(() => loading.delete(src));
    loading.set(src, p);
  }
  return p;
}
export const imageFor = (src: string) => loaded.get(src) ?? null;

type Rgb = [number, number, number];
const rgbOf = (hex: string): Rgb => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const light = (c: ArrayLike<number>, i = 0) => (c[i] * 0.299 + c[i + 1] * 0.587 + c[i + 2] * 0.114) / 255;
const treated = new Map<string, HTMLCanvasElement>();

/**
 * The photo cropped to `w` × `h` pixels and printed in the chosen way. The two inks are
 * put in order, so faces never come out as negatives.
 */
export function treatedPhoto(src: string, w: number, h: number, tone: Tone, inks: [string, string]): HTMLCanvasElement | null {
  const img = loaded.get(src);
  if (!img) return null;
  w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
  const [dark, pale] = inks.map(rgbOf).sort((a, b) => light(a) - light(b));
  const key = `${src.length > 80 ? src.slice(-60) + src.length : src}|${w}x${h}|${tone}|${tone === "colour" || tone === "mono" ? "" : `${dark}|${pale}`}`;
  const hit = treated.get(key);
  if (hit) return hit;
  const el = document.createElement("canvas");
  el.width = w; el.height = h;
  const c = el.getContext("2d", { willReadFrequently: tone !== "colour" })!;
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
  c.fillStyle = "#888";
  c.fillRect(0, 0, w, h);
  c.imageSmoothingQuality = "high";
  // Faces sit high in most photos, so crop from slightly above centre.
  c.drawImage(img, (w - iw) / 2, (h - ih) * 0.38, iw, ih);
  if (tone !== "colour") {
    const data = c.getImageData(0, 0, w, h), px = data.data;
    // Stretch the contrast to the photo's own darkest and lightest parts.
    const count = new Uint32Array(256);
    for (let i = 0; i < px.length; i += 16) count[Math.round(light(px, i) * 255)]++;
    const cut = px.length / 16 / 60;
    let lo = 0, hi = 255;
    for (let n = 0; lo < 200 && (n += count[lo]) < cut; lo++);
    for (let n = 0; hi > lo + 40 && (n += count[hi]) < cut; hi--);
    const level = (i: number) => Math.max(0, Math.min(1, (light(px, i) * 255 - lo) / (hi - lo)));
    if (tone === "dots") {
      const g = Math.max(4, w / 62), ang = 0.6, cs = Math.cos(ang), sn = Math.sin(ang), n = Math.ceil(Math.hypot(w, h) / g / 2) + 1;
      const dots = new Path2D();
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
        const x = w / 2 + (i * cs - j * sn) * g, y = h / 2 + (i * sn + j * cs) * g;
        if (x < -g || y < -g || x > w + g || y > h + g) continue;
        const at = (Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x)))) * 4;
        const r = Math.sqrt(1 - level(at)) * g * 0.74;
        if (r > g * 0.09) { dots.moveTo(x + r, y); dots.arc(x, y, r, 0, 7); }
      }
      c.fillStyle = `rgb(${pale})`;
      c.fillRect(0, 0, w, h);
      c.fillStyle = `rgb(${dark})`;
      c.fill(dots);
    } else {
      const a: Rgb = tone === "mono" ? [14, 15, 17] : dark, b: Rgb = tone === "mono" ? [246, 246, 244] : pale;
      for (let i = 0; i < px.length; i += 4) {
        const v = level(i);
        for (let k = 0; k < 3; k++) px[i + k] = a[k] + (b[k] - a[k]) * v;
      }
      c.putImageData(data, 0, 0);
    }
  }
  if (treated.size > 10) treated.delete(treated.keys().next().value!);
  treated.set(key, el);
  return el;
}

export type Cut = { color: HTMLCanvasElement; shape: HTMLCanvasElement; aspect: number };
const cuts = new Map<string, Cut>();
const RES = 420;

/** Give a picture a white vinyl border by sweeping its silhouette round a circle, or cut it to its own edge. */
export function dieCut(src: string, bare = false): Cut | null {
  const key = bare ? `bare|${src}` : src;
  const hit = cuts.get(key);
  if (hit) return hit;
  const img = loaded.get(src);
  if (!img) return null;
  const border = bare ? 0 : RES * 0.034;
  const inner = RES - border * 2 - 2;
  const s = inner / Math.max(img.naturalWidth, img.naturalHeight);
  const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
  const make = () => {
    const el = document.createElement("canvas");
    el.width = el.height = RES;
    return el.getContext("2d")!;
  };
  const x = (RES - iw) / 2, y = (RES - ih) / 2;
  const shape = make();
  const sweep = bare ? 1 : 28;
  for (let i = 0; i < sweep; i++) {
    const a = (i / sweep) * Math.PI * 2;
    shape.drawImage(img, x + Math.cos(a) * border, y + Math.sin(a) * border, iw, ih);
  }
  shape.globalCompositeOperation = "source-in";
  shape.fillStyle = "#fff";
  shape.fillRect(0, 0, RES, RES);
  const color = make();
  if (!bare) color.drawImage(shape.canvas, 0, 0);
  color.drawImage(img, x, y, iw, ih);
  const cut = { color: color.canvas, shape: shape.canvas, aspect: iw / ih };
  if (cuts.size > 80) cuts.delete(cuts.keys().next().value!);
  cuts.set(key, cut);
  return cut;
}

/** A silhouette flooded with one colour or texture, for the surface plate. `name` tells fills apart. */
const tints = new Map<string, HTMLCanvasElement>();
export function tinted(src: string, cut: Cut, name: string, fill: (c: CanvasRenderingContext2D) => string | CanvasPattern): HTMLCanvasElement {
  const key = `${src.length > 80 ? src.slice(-60) + src.length : src}|${name}`;
  const hit = tints.get(key);
  if (hit) return hit;
  const el = document.createElement("canvas");
  el.width = el.height = RES;
  const c = el.getContext("2d")!;
  c.drawImage(cut.shape, 0, 0);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = fill(c);
  c.fillRect(0, 0, RES, RES);
  if (tints.size > 80) tints.delete(tints.keys().next().value!);
  tints.set(key, el);
  return el;
}

/** Shrink a picked file in the browser: smaller uploads, and EXIF (location) is dropped. */
export async function shrink(file: File, max: number, opaque: boolean): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const el = document.createElement("canvas");
  el.width = Math.max(1, Math.round(bmp.width * s));
  el.height = Math.max(1, Math.round(bmp.height * s));
  const c = el.getContext("2d")!;
  if (opaque) { c.fillStyle = "#fff"; c.fillRect(0, 0, el.width, el.height); }
  c.imageSmoothingQuality = "high";
  c.drawImage(bmp, 0, 0, el.width, el.height);
  bmp.close();
  const webp = el.toDataURL("image/webp", 0.84);
  // Safari can't encode WebP and quietly returns PNG, which is far too big for photos.
  return webp.startsWith("data:image/webp") || !opaque ? webp : el.toDataURL("image/jpeg", 0.84);
}
