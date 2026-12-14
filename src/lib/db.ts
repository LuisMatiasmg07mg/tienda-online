import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { PRODUCTS } from "./catalog-data";
import { seedDemoOrders } from "./demo-orders";

/** Lo mínimo que la app necesita de una base de datos. Lo cumplen Postgres real y PGlite (Postgres en WebAssembly). */
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}

function fromPostgres(sql: postgres.Sql | postgres.TransactionSql): Db {
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await sql.unsafe(text, params as postgres.ParameterOrJSON<never>[])) as unknown as T[],
    transaction: async <T,>(fn: (tx: Db) => Promise<T>) =>
      "begin" in sql
        ? ((await (sql as postgres.Sql).begin((tx: postgres.TransactionSql) => fn(fromPostgres(tx)))) as T)
        : fn(fromPostgres(sql)),
  };
}

type PGliteLike = {
  query<T>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
  transaction<T>(fn: (tx: { query<R>(text: string, params?: unknown[]): Promise<{ rows: R[] }> }) => Promise<T>): Promise<T>;
  exec(text: string): Promise<unknown>;
};

function fromPGlite(pg: PGliteLike | Parameters<Parameters<PGliteLike["transaction"]>[0]>[0], inTx = false): Db {
  return {
    query: async <T,>(text: string, params: unknown[] = []) => (await pg.query<T>(text, params)).rows,
    transaction: async <T,>(fn: (tx: Db) => Promise<T>) =>
      inTx ? fn(fromPGlite(pg, true)) : (pg as PGliteLike).transaction((tx) => fn(fromPGlite(tx, true))),
  };
}

export const schemaSql = () => readFileSync(path.join(process.cwd(), "db/schema.sql"), "utf8");

/** Carga el catálogo si la tabla está vacía. Es seguro aunque dos instancias lo hagan a la vez. */
export async function seedProducts(db: Db) {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from products");
  if (n > 0) return;
  for (const p of PRODUCTS) {
    await db.query(
      `insert into products (slug, name, category, summary, description, details, price, stock, image, position)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (slug) do nothing`,
      [p.slug, p.name, p.category, p.summary, p.description, JSON.stringify(p.details), p.price, p.stock, p.image, p.position],
    );
  }
}

/** Base de datos en memoria con PGlite: la usan la demo sin DATABASE_URL y las pruebas. */
export async function createMemoryDb(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = (await PGlite.create()) as unknown as PGliteLike;
  await pg.exec(schemaSql());
  const db = fromPGlite(pg);
  await seedProducts(db);
  return db;
}

export function createPostgresDb(url: string): Db {
  return fromPostgres(postgres(url, { max: 5, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require", onnotice: () => {} }));
}

const globalForDb = globalThis as unknown as { db?: Promise<Db> };

export function getDb(): Promise<Db> {
  globalForDb.db ??= (async () => {
    const url = process.env.DATABASE_URL;
    const db = url ? createPostgresDb(url) : await createMemoryDb();
    await seedProducts(db);
    await seedDemoOrders(db);
    return db;
  })().catch((err) => { globalForDb.db = undefined; throw err; });
  return globalForDb.db;
}

export const isDemoDb = () => !process.env.DATABASE_URL;
