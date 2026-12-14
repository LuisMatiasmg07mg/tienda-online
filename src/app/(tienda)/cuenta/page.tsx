import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutCustomer } from "@/components/LogoutCustomer";
import { StatusBadge } from "@/components/StatusBadge";
import { getDb } from "@/lib/db";
import { clp, dateTime, plural } from "@/lib/format";
import { listOrders } from "@/lib/orders";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/cuenta/ingresar");
  const orders = await listOrders(await getDb(), { userId: user.id });
  return (
    <div className="narrow" style={{ paddingBottom: 72 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
        <div><h1 className="page-title" style={{ paddingBottom: 4 }}>Hola, {user.name.split(" ")[0]}</h1><p className="muted" style={{ marginBottom: 24 }}>{user.email}</p></div>
        <div style={{ marginBottom: 24 }}><LogoutCustomer /></div>
      </div>
      <h2 style={{ fontSize: "1.5rem", marginBottom: 14 }}>Mis pedidos</h2>
      {orders.length === 0 ? (
        <div className="panel empty"><p>Todavía no tienes pedidos con esta cuenta.</p><Link href="/#tienda" className="btn btn-primary">Ir a la tienda</Link></div>
      ) : (
        <ul className="orders-list">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/pedido/${o.id}`} className="order-row">
                <span>
                  <strong>Pedido N.º {o.number}</strong>
                  <span className="muted small" style={{ display: "block" }}>{dateTime(o.createdAt)} · {plural(o.items.reduce((s, i) => s + i.quantity, 0), "producto")} · {clp(o.total)}</span>
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}><StatusBadge status={o.status} /><ChevronRight size={18} aria-hidden /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
