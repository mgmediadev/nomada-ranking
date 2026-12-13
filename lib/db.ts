import "server-only";
import postgres from "postgres";

type Query = <T = any>(text: string, params?: unknown[]) => Promise<T[]>;

const SCHEMA = [
  `create table if not exists members (
    id serial primary key,
    email text not null unique,
    name text not null,
    password_hash text not null,
    gender text not null check (gender in ('h', 'm')),
    birth_year int not null,
    failed_logins int not null default 0,
    locked_until timestamptz,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists runs (
    id serial primary key,
    member_id int not null references members(id) on delete cascade,
    started_at timestamptz not null,
    name text not null,
    meters int not null,
    seconds int not null,
    best_5 int, best_10 int, best_21 int, best_42 int,
    unique (member_id, started_at)
  )`,
  `create table if not exists marks (
    member_id int not null references members(id) on delete cascade,
    distance text not null check (distance in ('5', '10', '21', '42')),
    seconds int not null,
    updated_at timestamptz not null default now(),
    primary key (member_id, distance)
  )`,
  `create table if not exists captures (
    member_id int primary key references members(id) on delete cascade,
    image bytea not null,
    uploaded_at timestamptz not null default now()
  )`,
];

async function connect(): Promise<Query> {
  let query: Query;
  const url = process.env.DATABASE_URL;
  if (url) {
    const sql = postgres(url, { max: 3, prepare: false });
    query = async (text, params = []) => (await sql.unsafe(text, params as any[])) as any;
  } else {
    if (process.env.VERCEL) throw new Error("Falta DATABASE_URL: en producción se necesita Postgres.");
    const { PGlite } = await import("@electric-sql/pglite");
    const { mkdirSync } = await import("node:fs");
    mkdirSync(".data", { recursive: true });
    const db = new PGlite(".data/pg");
    query = async (text, params = []) => (await db.query(text, params as any[])).rows as any;
  }
  for (const statement of SCHEMA) await query(statement);
  return query;
}

const store = globalThis as unknown as { nomadaDb?: Promise<Query> };

export async function q<T = any>(text: string, params: unknown[] = []): Promise<T[]> {
  store.nomadaDb ??= connect().catch((e) => {
    store.nomadaDb = undefined;
    throw e;
  });
  return (await store.nomadaDb)<T>(text, params);
}
