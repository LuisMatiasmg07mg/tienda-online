import type { Db } from "./db";
import type { Product } from "./types";

type Row = Omit<Product, "details"> & { details: [string, string][] | string };
const toProduct = (r: Row): Product => ({ ...r, details: typeof r.details === "string" ? JSON.parse(r.details) : r.details });

export async function listProducts(db: Db, opts: { includeInactive?: boolean } = {}) {
  const rows = await db.query<Row>(`select * from products ${opts.includeInactive ? "" : "where active"} order by position, name`);
  return rows.map(toProduct);
}

export async function getProduct(db: Db, slug: string) {
  const [row] = await db.query<Row>("select * from products where slug = $1 and active", [slug]);
  return row ? toProduct(row) : null;
}

export async function updateProductAdmin(db: Db, slug: string, fields: { price: number; stock: number; active: boolean }) {
  const [row] = await db.query<Row>(
    "update products set price = $2, stock = $3, active = $4 where slug = $1 returning *", [slug, fields.price, fields.stock, fields.active]);
  return row ? toProduct(row) : null;
}
