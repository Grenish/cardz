import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { attachDatabasePool } from "@vercel/functions";
import { connection } from "next/server";
import type { Pool } from "pg";

/**
 * One small query interface over two Postgres drivers.
 *
 *  - DATABASE_URL set   → node-postgres pool (Neon, Supabase, RDS, …)
 *  - DATABASE_URL unset → PGlite, real Postgres embedded in this process and
 *    persisted to ./.data/pg, so the app runs with no setup.
 */
export type Sql = {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
};

const SCHEMA = [
  `create table if not exists cards (
    id          text primary key,
    owner_hash  text not null,
    ip_hash     text,
    design      jsonb not null,
    poster      text,
    assets      text[] not null default '{}',
    listed      boolean not null default true,
    sample      boolean not null default false,
    -- Milliseconds, the precision the paging cursor carries.
    created_at  timestamptz(3) not null default now(),
    updated_at  timestamptz(3) not null default now()
  )`,
  `create index if not exists cards_wall on cards (created_at desc, id desc) where listed`,
  `create index if not exists cards_public_poster on cards (poster) where listed and not sample and poster is not null`,
  `create index if not exists cards_owner on cards (owner_hash, created_at desc)`,
  `create index if not exists cards_ip on cards (ip_hash, created_at desc)`,
  `create index if not exists cards_assets on cards using gin (assets)`,
  `create table if not exists assets (
    hash  text primary key,
    mime  text not null,
    bytes bytea not null
  )`,
];

/** What SCHEMA makes, so a start can tell in one query that there is nothing to do. */
const MADE = SCHEMA.map((s) => /if not exists (\w+)/.exec(s)![1]);

async function connect(): Promise<Sql> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 5_000 });
    // A database that goes to sleep drops its idle connections. Unheard, that error ends the process.
    pool.on("error", (e) => console.warn("Idle database connection lost:", e.message));
    // On Vercel, lets idle connections close before the instance is suspended. Elsewhere it does nothing.
    attachDatabasePool(pool);
    const sql: Sql = { query: async (text, params) => (await pool.query(text, params)).rows as never };
    const [{ missing }] = await sql.query<{ missing: boolean }>(
      "select bool_or(to_regclass(n) is null) as missing from unnest($1::text[]) n", [MADE],
    );
    if (missing) await create(pool);
    return sql;
  }

  if (process.env.VERCEL) throw new Error("Set DATABASE_URL: the embedded database can't persist on serverless.");
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(process.cwd(), ".data", "pg");
  mkdirSync(dir, { recursive: true });
  const lite = await PGlite.create(dir);
  for (const s of SCHEMA) await lite.exec(s);
  const sql: Sql = { query: async (text, params) => (await lite.query(text, params)).rows as never };
  await fill(sql);
  return sql;
}

/** Make the tables. Several instances can start at once, so they take turns. */
async function create(pool: Pool) {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(727401)");
    for (const s of SCHEMA) await client.query(s);
    await fill({ query: async (text, params) => (await client.query(text, params)).rows as never });
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Sample cards for a new database: the guides link to them, and the wall isn't bare. */
async function fill(sql: Sql) {
  const [{ n }] = await sql.query<{ n: number }>("select count(*)::int as n from cards");
  if (n > 0) return;
  const { seed } = await import("./seed");
  await seed(sql);
}

// Pages and route handlers are bundled separately; share one connection.
const store = globalThis as typeof globalThis & { __cardzDb?: Promise<Sql> };

export async function db(): Promise<Sql> {
  // Anything that reads the database is per-request, never prerendered or prefetched ahead.
  await connection();
  store.__cardzDb ??= connect().catch((e) => {
    store.__cardzDb = undefined;
    throw e;
  });
  return store.__cardzDb;
}
