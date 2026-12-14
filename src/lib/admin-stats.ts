import type { Db } from "./db";

/** Cifras del panel: ventas cobradas en 30 días y pedidos por estado. */
export async function adminStats(db: Db) {
  const [sales] = await db.query<{ total: number; count: number }>(
    `select coalesce(sum(total), 0)::int as total, count(*)::int as count from orders
     where status in ('pagado', 'preparando', 'enviado', 'entregado') and paid_at >= now() - interval '30 days'`);
  const rows = await db.query<{ status: string; n: number }>("select status, count(*)::int as n from orders group by status");
  const byStatus = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Record<string, number>;
  return { sales30: sales.total, paid30: sales.count, byStatus };
}
