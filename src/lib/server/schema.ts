import "server-only";
import { z } from "zod";
import {
  BLENDS, BORDERS, CROPS, DEFAULT_DESIGN, FACES, FINISHES, HANDS, HOOKS, JOINS, LAYOUTS, LONG, METALS, PAPERS, PATTERNS, PENS, PRINTS, SCENES, SHOTS,
  SHAPES, SLIPS, STICKERS, STRAPS, TONES, VINYLS, WIDTHS,
  type CardDesign,
} from "@/lib/card/design";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i).transform((s) => s.toLowerCase());
const line = (max: number) =>
  z.string().max(max).transform((s) => s.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim());
const id = z.string().regex(/^[\w-]{1,24}$/);
/** Uploaded pictures arrive as data URLs and leave as `a:<sha256>` references. */
const image = z.union([
  z.string().regex(/^a:[0-9a-f]{64}$/),
  z.string().max(400_000).regex(/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$/),
]);
const at = z.number().finite().min(-LONG).max(LONG * 2).transform((n) => Math.round(n * 10) / 10);
const rot = z.number().finite().min(-720).max(720);

const stroke = z.object({
  id, t: z.literal("stroke"), pen: z.enum(PENS), color: hex,
  size: z.number().min(1).max(160),
  pts: z.array(z.number().finite().min(-400).max(LONG + 400).transform(Math.round))
    .min(2).max(6000).refine((p) => p.length % 2 === 0),
});
const sticker = z.object({
  id, t: z.literal("sticker"), src: z.union([z.enum(STICKERS), image]),
  x: at, y: at, size: z.number().min(40).max(1600), rot,
  holo: z.boolean().optional(), vinyl: z.enum(VINYLS).optional(), bare: z.boolean().optional(),
});
const note = z.object({
  id, t: z.literal("note"),
  text: z.string().max(280).transform((s) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")),
  hand: z.enum(HANDS), color: hex, x: at, y: at, size: z.number().min(16).max(600), rot,
  slip: z.enum(SLIPS).optional(), slipColor: hex.optional(),
});
const qr = z.object({
  id, t: z.literal("qr"), data: line(300).refine(Boolean), color: hex,
  x: at, y: at, size: z.number().min(80).max(1000), rot,
});

export const designSchema = z.object({
  v: z.literal(1),
  fields: z.object({
    name: line(60), initials: line(4), role: line(60), company: line(60),
    email: line(80), phone: line(40), website: line(80), extra: line(60).default(""),
  }),
  photo: image.nullable(),
  crop: z.enum(CROPS).default("frame"), tone: z.enum(TONES).default("colour"),
  layout: z.enum(LAYOUTS),
  landscape: z.boolean(),
  face: z.enum(FACES),
  stock: hex, ink: hex, accent: hex, edge: hex,
  stock2: hex.default(DEFAULT_DESIGN.stock2), blend: z.enum(BLENDS).default("flat"),
  pattern: z.enum(PATTERNS),
  // Defaults cover a page that was open before these choices existed.
  seed: z.number().int().min(0).max(0xffffffff).default(DEFAULT_DESIGN.seed),
  finish: z.enum(FINISHES),
  print: z.enum(PRINTS),
  corner: z.number().min(0).max(1),
  shape: z.enum(SHAPES).default("round"), border: z.enum(BORDERS).default("none"),
  back: z.object({
    color: hex, paper: z.enum(PAPERS),
    items: z.array(z.discriminatedUnion("t", [stroke, sticker, note, qr])).max(400),
  }),
  lanyard: z.object({
    on: z.boolean(), color: hex, color2: hex, pattern: z.enum(STRAPS), text: line(32), metal: z.enum(METALS),
    width: z.enum(WIDTHS).default("regular"), join: z.enum(JOINS).default("stitched"), hook: z.enum(HOOKS).default("claw"),
  }),
  backdrop: hex, scene: z.enum(SCENES).default("plain"), shot: z.enum(SHOTS).optional(),
}) satisfies z.ZodType<CardDesign, unknown>;

export const publishSchema = z.object({
  design: designSchema.refine((d) => d.fields.name || d.fields.initials || d.fields.company, {
    message: "Add a name, initials or company first.",
  }),
  listed: z.boolean(),
  poster: z.string().max(700_000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/).nullish(),
});
