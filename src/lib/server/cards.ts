import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { customAlphabet } from "nanoid";
import { complete, type CardDesign, type CardRecord } from "@/lib/card/design";
import { notifyPublicCard } from "./indexnow";
import { db } from "./db";

const newId = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 10);
const COOKIE = "cardz_owner";
const PER_HOUR = 30;
/** Pictures live in the asset table, so this is almost all pen lines. The wall sends 15 of these at once. */
const MAX_DESIGN = 600_000;
export const PAGE_SIZE = 15;

const sha = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");

type Row = { id: string; design: CardDesign; listed: boolean; sample: boolean; created_at: Date | string };
const toRecord = (r: Row): CardRecord => ({
  id: r.id, design: complete(r.design), listed: r.listed, sample: r.sample, createdAt: new Date(r.created_at).toISOString(),
});
const COLS = "id, design, listed, sample, created_at";

/** Hash of the browser's anonymous owner token, or null before the first publish. */
export async function ownerHash(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? sha(token) : null;
}

async function ensureOwner(): Promise<string> {
  const jar = await cookies();
  let token = jar.get(COOKIE)?.value;
  if (!token) {
    token = randomBytes(24).toString("base64url");
    jar.set(COOKIE, token, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
      path: "/", maxAge: 60 * 60 * 24 * 400,
    });
  }
  return sha(token);
}

export async function listWall(cursor?: string | null, page = 1) {
  const sql = await db();
  const [at, id] = cursor?.split("_") ?? [];
  const valid = at && id && !Number.isNaN(Date.parse(at));
  const rows = await sql.query<Row>(
    `select ${COLS} from cards
     where listed ${valid ? "and (created_at, id) < ($2::timestamptz, $3)" : ""}
     order by created_at desc, id desc limit $1 ${valid ? "" : "offset $2"}`,
    valid ? [PAGE_SIZE + 1, at, id] : [PAGE_SIZE + 1, (page - 1) * PAGE_SIZE],
  );
  const cards = rows.slice(0, PAGE_SIZE).map(toRecord);
  const last = cards.at(-1);
  return { cards, next: rows.length > PAGE_SIZE && last ? `${last.createdAt}_${last.id}` : null };
}

export async function listMine() {
  const owner = await ownerHash();
  if (!owner) return [];
  const sql = await db();
  const rows = await sql.query<Row>(
    `select ${COLS} from cards where owner_hash = $1 order by created_at desc limit 100`, [owner],
  );
  return rows.map(toRecord);
}

export async function getCard(id: string) {
  if (!/^[a-z0-9]{4,16}$/.test(id)) return null;
  const sql = await db();
  const [row] = await sql.query<Row & { owner_hash: string; poster: string | null; updated_at: Date | string }>(
    `select ${COLS}, owner_hash, poster, updated_at from cards where id = $1`, [id],
  );
  return row ? { card: toRecord(row), owner: row.owner_hash, poster: row.poster, updated: new Date(row.updated_at).toISOString() } : null;
}

export async function olderCard(card: CardRecord) {
  const [row] = await (await db()).query<{ id: string }>(
    `select id from cards where listed and not sample and (created_at, id) < ($1::timestamptz, $2)
     order by created_at desc, id desc limit 1`, [card.createdAt, card.id],
  );
  return row?.id;
}

export async function latestCards() {
  return (await db()).query<Pick<CardDesign, "fields"> & { id: string; created_at: Date | string }>(
    `select id, created_at, design->'fields' as fields from cards where listed and not sample
     order by created_at desc, id desc limit $1`, [PAGE_SIZE],
  );
}

export async function publicCount() {
  const [row] = await (await db()).query<{ n: string }>("select count(*) as n from cards where listed and not sample");
  return Number(row.n);
}

/** Oldest first so a new publish doesn't shift every sitemap boundary. */
export async function listPublic(limit: number, offset: number) {
  return (await db()).query<{ id: string; poster: string | null; updated_at: Date | string }>(
    `select id, poster, updated_at from cards where listed and not sample
     order by created_at, id limit $1 offset $2`, [limit, offset],
  );
}

const MAGIC: Record<string, (b: Buffer) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  "image/webp": (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP",
};

/** A card the server won't keep, with a reason the person can act on. */
export class Refused extends Error {}

/** Store a data URL by content hash. Same picture twice costs one row. */
async function storeImage(dataUrl: string): Promise<string> {
  const [, mime, b64] = /^data:(image\/\w+);base64,(.+)$/.exec(dataUrl) ?? [];
  const bytes = Buffer.from(b64 ?? "", "base64");
  if (!mime || !MAGIC[mime]?.(bytes)) throw new Refused("That picture couldn't be read. Use a PNG, JPEG or WebP.");
  const hash = sha(bytes);
  await (await db()).query(
    "insert into assets (hash, mime, bytes) values ($1, $2, $3) on conflict (hash) do nothing", [hash, mime, bytes],
  );
  return hash;
}

/** Move embedded pictures into the asset table so wall payloads stay small. */
async function detachImages(design: CardDesign) {
  const hashes = new Set<string>();
  const swap = async (src: string) => {
    if (src.startsWith("data:")) src = `a:${await storeImage(src)}`;
    if (src.startsWith("a:")) hashes.add(src.slice(2));
    return src;
  };
  const photo = design.photo ? await swap(design.photo) : null;
  const items = [];
  for (const it of design.back.items) items.push(it.t === "sticker" ? { ...it, src: await swap(it.src) } : it);
  const slim = { ...design, photo, back: { ...design.back, items } };
  const json = JSON.stringify(slim);
  if (json.length > MAX_DESIGN) throw new Refused("There's more drawn on the back than a card can hold. Erase a few lines and try again.");
  return { json, hashes };
}

async function dropOrphans(hashes: string[]) {
  if (!hashes.length) return;
  await (await db()).query(
    `delete from assets a where a.hash = any($1::text[])
     and not exists (select 1 from cards c where c.assets @> array[a.hash])`, [hashes],
  );
}

export type SaveResult = { ok: true; id: string } | { ok: false; status: number; error: string };
type SaveInput = { design: CardDesign; listed: boolean; poster?: string | null };

export async function createCard(input: SaveInput): Promise<SaveResult> {
  const sql = await db();
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const ipHash = sha(`cardz:${ip}`);
  const [{ n }] = await sql.query<{ n: number }>(
    "select count(*)::int as n from cards where ip_hash = $1 and created_at > now() - interval '1 hour'", [ipHash],
  );
  if (n >= PER_HOUR) return { ok: false, status: 429, error: "That's a lot of cards for one hour. Try again later." };

  const { json, hashes } = await detachImages(input.design);
  const poster = input.poster ? await storeImage(input.poster) : null;
  if (poster) hashes.add(poster);
  const owner = await ensureOwner();
  const id = newId();
  await sql.query(
    `insert into cards (id, owner_hash, ip_hash, design, poster, assets, listed)
     values ($1, $2, $3, $4::jsonb, $5, $6::text[], $7)`,
    [id, owner, ipHash, json, poster, [...hashes], input.listed],
  );
  if (input.listed) notifyPublicCard(id);
  return { ok: true, id };
}

export async function updateCard(id: string, input: SaveInput): Promise<SaveResult> {
  const sql = await db();
  const owner = await ownerHash();
  const [row] = await sql.query<{ assets: string[]; sample: boolean }>(
    "select assets, sample from cards where id = $1 and owner_hash = $2", [id, owner ?? ""],
  );
  if (!row) return { ok: false, status: 404, error: "This card isn't yours to change, or it was deleted." };
  const { json, hashes } = await detachImages(input.design);
  // Without a new picture there is none: the old one could still show details that were just taken off.
  const poster = input.poster ? await storeImage(input.poster) : null;
  if (poster) hashes.add(poster);
  await sql.query(
    `update cards set design = $3::jsonb, poster = $4, assets = $5::text[], listed = $6, updated_at = now()
     where id = $1 and owner_hash = $2`,
    [id, owner, json, poster, [...hashes], input.listed],
  );
  await dropOrphans(row.assets.filter((h) => !hashes.has(h)));
  if (input.listed && !row.sample) notifyPublicCard(id);
  return { ok: true, id };
}

export async function deleteCard(id: string): Promise<boolean> {
  const owner = await ownerHash();
  if (!owner) return false;
  const [row] = await (await db()).query<{ assets: string[]; listed: boolean; sample: boolean }>(
    "delete from cards where id = $1 and owner_hash = $2 returning assets, listed, sample", [id, owner],
  );
  if (!row) return false;
  await dropOrphans(row.assets);
  if (row.listed && !row.sample) notifyPublicCard(id);
  return true;
}

export async function getAsset(hash: string) {
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;
  const [row] = await (await db()).query<{ mime: string; bytes: Uint8Array; searchable: boolean }>(
    `select mime, bytes, exists(select 1 from cards where listed and not sample and poster = $1) as searchable
     from assets where hash = $1`, [hash],
  );
  return row ?? null;
}
