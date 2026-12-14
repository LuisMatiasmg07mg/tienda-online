import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { adminStats } from "@/lib/admin-stats";
import { getDb } from "@/lib/db";
import { clp, dateTime } from "@/lib/format";
import { deliveryLabel, STATUS_LABEL } from "@/lib/order-labels";
import { expireStaleOrders, listOrders } from "@/lib/orders";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";

export const metadata = { title: "Pedidos" };

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const { estado } = await searchParams;
  const status = ORDER_STATUSES.includes(estado as OrderStatus) ? (estado as OrderStatus) : undefined;
  const db = await getDb();
  await expireStaleOrders(db);
  const [orders, stats] = await Promise.all([listOrders(db, { status }), adminStats(db)]);
  const tabs: (OrderStatus | undefined)[] = [undefined, "pagado", "preparando", "enviado", "pendiente", "entregado", "expirado", "cancelado"];

  return (
    <>
      <h1 style={{ fontSize: "2rem", marginBottom: 20 }}>Pedidos</h1>
      <dl className="kpis">
        <div className="kpi"><dt>Ventas cobradas (30 días)</dt><dd>{clp(stats.sales30)}</dd></div>
        <div className="kpi"><dt>Por preparar</dt><dd>{stats.byStatus.pagado ?? 0}</dd></div>
        <div className="kpi"><dt>En preparación</dt><dd>{stats.byStatus.preparando ?? 0}</dd></div>
        <div className="kpi"><dt>Esperando pago</dt><dd>{stats.byStatus.pendiente ?? 0}</dd></div>
      </dl>
      <nav className="tabs" aria-label="Filtrar por estado">
        {tabs.map((t) => (
          <Link key={t ?? "todos"} href={t ? `/admin?estado=${t}` : "/admin"} aria-current={t === status ? "page" : undefined}>
            {t ? STATUS_LABEL[t] : "Todos"}{t && stats.byStatus[t] ? ` (${stats.byStatus[t]})` : ""}
          </Link>
        ))}
      </nav>
      <section className="panel" style={{ padding: 0 }}>
        {orders.length === 0 ? <p className="empty">No hay pedidos {status ? `con estado “${STATUS_LABEL[status].toLowerCase()}”` : "todavía"}. Haz una compra en la tienda para verla aquí.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>N.º</th><th>Fecha</th><th>Cliente</th><th>Entrega</th><th className="num">Total</th><th>Estado</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td><Link href={`/admin/pedidos/${o.id}`} className="link">{o.number}</Link>{o.adminNote && <CircleAlert size={15} aria-label="Tiene una nota" style={{ marginLeft: 6, color: "var(--warn)", verticalAlign: "-2px" }} />}</td>
                    <td>{dateTime(o.createdAt)}</td>
                    <td>{o.name}<span className="muted small" style={{ display: "block" }}>{o.email}</span></td>
                    <td className="small">{deliveryLabel(o)}</td>
                    <td className="num">{clp(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
