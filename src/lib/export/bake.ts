import { Color } from "three";
import { mix, type CardDesign } from "@/lib/card/design";
import type { Press } from "@/lib/card/paint/press";
import { grainOf, LOOKS } from "@/lib/gl/material";
import { grainTexture, type Grain } from "@/lib/gl/textures";

/**
 * On screen the card's shader combines the printing plates with a tiling grain as it
 * draws. No other program has that shader, so here the same sums are done once per pixel
 * and written out as the ordinary colour, roughness, metalness and normal pictures that
 * every 3D program understands.
 */
export type Picture = { blob: Blob; ext: "png" | "jpg" };
export type Skin = {
  color: Picture;
  /** Tilt of the surface, green pointing up. */
  normal: Picture;
  /** Roughness in green and metalness in blue, the way glTF packs them. */
  surface?: Picture;
  /** The same two as separate grey pictures, for OBJ. */
  rough?: Picture;
  metal?: Picture;
  /** How solid each part of a see-through card is. */
  alpha?: Picture;
};

/** Let the page breathe between heavy steps. */
export const breathe = () => new Promise<void>((ok) => setTimeout(ok));

const make = (w: number, h: number) => { const el = document.createElement("canvas"); el.width = w; el.height = h; return el; };
const toBlob = (el: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((ok, no) => el.toBlob((b) => (b ? ok(b) : no(new Error("This device ran out of memory. Try the smaller picture size."))), type, q));

/** Lossless, unless it is all fine grain, where nobody could tell and it would be enormous. */
async function encode(el: HTMLCanvasElement, limit = 7e6): Promise<Picture> {
  const png = await toBlob(el, "image/png");
  if (png.size <= limit) return { blob: png, ext: "png" };
  const jpg = await toBlob(el, "image/jpeg", 0.95);
  return jpg.size < png.size * 0.7 ? { blob: jpg, ext: "jpg" } : { blob: png, ext: "png" };
}
async function encodePixels(px: ImageData, limit?: number): Promise<Picture> {
  const el = make(px.width, px.height);
  el.getContext("2d")!.putImageData(px, 0, 0);
  const out = await encode(el, limit);
  el.width = 0;
  return out;
}

const step = (lo: number, hi: number, v: number) => { const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
/** Shade a stored colour by a factor worked out in linear light. */
const dim = Float32Array.from({ length: 601 }, (_, i) => (i / 400) ** (1 / 2.2));

/** A repeating grain, read with smoothing at any point. Fills `out` with the slope across, the slope up, and the height. */
function grainReader(kind: Grain, across: number, up: number, W: number, H: number) {
  const { data, width: n } = grainTexture(kind).image as { data: Uint8Array; width: number };
  const axis = (len: number, tiles: number, flip: boolean) => {
    const lo = new Int32Array(len), hi = new Int32Array(len), f = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const at = (flip ? 1 - (i + 0.5) / len : (i + 0.5) / len) * tiles * n - 0.5, k = Math.floor(at);
      f[i] = at - k;
      lo[i] = ((k % n) + n) % n;
      hi[i] = (lo[i] + 1) % n;
    }
    return { lo, hi, f };
  };
  const X = axis(W, across, false), Y = axis(H, up, true);
  const out = { x: 0, y: 0, h: 0 };
  return (x: number, y: number) => {
    const a = (Y.lo[y] * n + X.lo[x]) * 4, b = (Y.lo[y] * n + X.hi[x]) * 4, c = (Y.hi[y] * n + X.lo[x]) * 4, d = (Y.hi[y] * n + X.hi[x]) * 4;
    const fx = X.f[x], fy = Y.f[y], wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wc = (1 - fx) * fy, wd = fx * fy;
    const at = (o: number) => (data[a + o] * wa + data[b + o] * wb + data[c + o] * wc + data[d + o] * wd) / 255;
    const z = Math.max(at(2) * 2 - 1, 0.2);
    out.x = (at(0) * 2 - 1) / z;
    out.y = (at(1) * 2 - 1) / z;
    out.h = at(3);
    return out;
  };
}
const tilt = (px: Uint8ClampedArray, i: number, sx: number, sy: number) => {
  const l = 127.5 / Math.hypot(sx, sy, 1);
  px[i] = sx * l + 127.5; px[i + 1] = sy * l + 127.5; px[i + 2] = l + 127.5; px[i + 3] = 255;
};

/** One painted side of the card. */
export async function bakeFace(p: Press, d: CardDesign, cm: { w: number; h: number }, split: boolean): Promise<Skin> {
  const W = p.color.canvas.width, H = p.color.canvas.height, look = LOOKS[d.finish];
  const color = p.color.getImageData(0, 0, W, H), surf = p.surf.getImageData(0, 0, W, H), normal = new ImageData(W, H);
  await breathe();
  const c = color.data, s = surf.data, out = normal.data;
  const grain = grainReader(grainOf(d.finish, cm), cm.w * look.per, cm.h * look.per, W, H);
  const relief = (W / cm.w) * 0.0135 / 255, crease = look.crease ?? 0, row = W * 4;
  const acrylic = d.finish === "acrylic", glass = new Color(mix(d.stock, "#000000", 0.2)).getRGB({ r: 0, g: 0, b: 0 }, "srgb");
  const tint = [glass.r * 255, glass.g * 255, glass.b * 255];
  for (let y = 0; y < H; y++) {
    if (y % 512 === 511) await breathe();
    const above = y ? -row : 0, below = y < H - 1 ? row : 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, g = grain(x, y), m = s[i + 2] / 255;
      const over = step(0.05, 0.09, m) * (1 - step(0.15, 0.25, m));
      const bare = step(0.31, 0.39, s[i + 1] / 255) * (1 - over) * 0.9 + 0.1;
      const hx = s[i + (x < W - 1 ? 4 : 0)] - s[i - (x ? 4 : 0)], hy = s[i + above] - s[i + below];
      const k = look.depth * bare;
      tilt(out, i, g.x * k - hx * relief, g.y * k - hy * relief);
      if (crease) {
        const f = dim[Math.round((1 + (0.5 + 0.62 * g.h - 1) * crease * bare) * 400)];
        c[i] *= f; c[i + 1] *= f; c[i + 2] *= f;
      }
      if (m > 0.87) {
        // Rainbow foil gets its colours from the light. Elsewhere they have to be in the picture.
        const cx = (x / W) * cm.w, cy = (y / H) * cm.h, t = (cx * 0.8 + cy * 0.55) * 0.42 + Math.sin(cx * 0.42 + cy * 0.3) * 0.34 + Math.sin(cy * 0.7 - cx * 0.25) * 0.16;
        for (let j = 0; j < 3; j++) c[i + j] *= 0.9 + 0.11 * Math.cos(6.283 * (t + j / 3));
      }
      if (acrylic) {
        const a = c[i + 3] / 255;
        for (let j = 0; j < 3; j++) c[i + j] = tint[j] * (1 - a) + c[i + j] * a;
        c[i + 3] = 255 * (0.6 + 0.37 * a);
      }
    }
  }
  // Only now are the heights, in red, finished with.
  for (let i = 0; i < s.length; i += 4) {
    s[i] = 255;
    s[i + 2] = Math.max(0, Math.min(1, (s[i + 2] / 255 - 0.16) * 1.5625)) * 255;
  }
  await breathe();
  if (!split) return { color: await encodePixels(color, 24e6), normal: await encodePixels(normal), surface: await encodePixels(surf) };
  const grey = (src: Uint8ClampedArray, channel: number) => {
    const px = new ImageData(W, H);
    // Some programs read see-through from the brightness and some from the alpha, so that one carries both.
    for (let i = 0; i < src.length; i += 4) { px.data[i] = px.data[i + 1] = px.data[i + 2] = src[i + channel]; px.data[i + 3] = channel === 3 ? src[i + 3] : 255; }
    return encodePixels(px);
  };
  const alpha = acrylic ? await grey(c, 3) : undefined;
  // How see-through it is goes in a picture of its own, or some programs apply it twice.
  if (acrylic) for (let i = 3; i < c.length; i += 4) c[i] = 255;
  return { color: await encodePixels(color, 24e6), normal: await encodePixels(normal), rough: await grey(s, 1), metal: await grey(s, 2), ...(alpha && { alpha }) };
}

/** Threads per tile are fixed, so a whole number of tiles has to fit the length the print repeats over. */
const WEAVE = 1.3;
/** Printed webbing, `long` by `wide` centimetres. */
export async function bakeCloth(el: HTMLCanvasElement, long: number, wide: number): Promise<Skin> {
  const W = el.width, H = el.height, c = el.getContext("2d")!, color = c.getImageData(0, 0, W, H), normal = new ImageData(W, H);
  const grain = grainReader("webbing", Math.max(1, Math.round(long * WEAVE)), wide * WEAVE, W, H), px = color.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, g = grain(x, y), f = dim[Math.round((0.62 + 0.48 * g.h) * 400)];
    px[i] *= f; px[i + 1] *= f; px[i + 2] *= f;
    tilt(normal.data, i, g.x * 0.85, g.y * 0.85);
  }
  return { color: await encodePixels(color), normal: await encodePixels(normal) };
}
