import { createMemoryDb, createPostgresDb, schemaSql, seedProducts, type Db } from "@/lib/db";
import type { CheckoutInput } from "@/lib/orders";

/** Con DATABASE_URL las pruebas corren contra Postgres real (como en CI); si no, contra PGlite en memoria. */
let shared: Promise<Db> | undefined;

export async function freshDb(): Promise<Db> {
  shared ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (!url) return createMemoryDb();
    const db = createPostgresDb(url);
    await db.query("drop table if exists payment_events, order_items, orders, sessions, users, products cascade");
    await db.query(schemaSql());
    return db;
  })();
  const db = await shared;
  // Cada prueba parte de cero: tablas vacías, numeración de pedidos desde 1001 y el catálogo original.
  await db.query("truncate payment_events, order_items, orders, sessions, users, products restart identity cascade");
  await seedProducts(db);
  return db;
}

export const checkout = (over: Partial<CheckoutInput> = {}): CheckoutInput => ({
  items: [{ slug: "colombia-huila", quantity: 2 }],
  name: "Camila Rojas", email: "camila@example.com", phone: "+56 9 1234 5678",
  delivery: "zona-1", address: "Av. Grecia 1234, Ñuñoa", notes: "", ...over,
});

export const stockOf = async (db: Db, slug: string) =>
  (await db.query<{ stock: number }>("select stock from products where slug = $1", [slug]))[0].stock;
