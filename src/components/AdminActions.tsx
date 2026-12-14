"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { STATUS_LABEL } from "@/lib/order-labels";
import type { OrderStatus, Product } from "@/lib/types";

const ACTION: Partial<Record<OrderStatus, string>> = {
  preparando: "Marcar en preparación", enviado: "Marcar enviado / listo para retiro", entregado: "Marcar entregado", cancelado: "Cancelar pedido",
};

export function StatusButtons({ orderId, next }: { orderId: string; next: OrderStatus[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go(status: OrderStatus) {
    if (status === "cancelado" && !confirm("¿Cancelar el pedido? El stock vuelve a quedar disponible.")) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/admin/orders/${orderId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    setBusy(false);
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "No se pudo cambiar el estado");
    router.refresh();
  }
  if (next.length === 0) return <p className="muted">No hay más acciones para este pedido.</p>;
  return (
    <div className="form">
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {next.map((s) => (
          <button key={s} type="button" className={`btn ${s === "cancelado" ? "btn-secondary" : "btn-primary"}`} disabled={busy} onClick={() => go(s)}>
            {ACTION[s] ?? STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </div>
  );
}

export function ProductRow({ product }: { product: Pick<Product, "slug" | "name" | "price" | "stock" | "active"> }) {
  const router = useRouter();
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(String(product.stock));
  const [active, setActive] = useState(product.active);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const dirty = price !== String(product.price) || stock !== String(product.stock) || active !== product.active;

  async function save() {
    setState("saving");
    const res = await fetch(`/api/admin/products/${product.slug}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ price: Number(price), stock: Number(stock), active }),
    });
    setState(res.ok ? "saved" : "error");
    if (res.ok) router.refresh();
  }

  return (
    <tr>
      <td><strong>{product.name}</strong></td>
      <td className="num"><label className="sr-only" htmlFor={`p-${product.slug}`}>Precio de {product.name}</label>
        <input id={`p-${product.slug}`} className="inline-input num" type="number" min={1} value={price} onChange={(e) => { setPrice(e.target.value); setState("idle"); }} /></td>
      <td className="num"><label className="sr-only" htmlFor={`s-${product.slug}`}>Stock de {product.name}</label>
        <input id={`s-${product.slug}`} className="inline-input num" type="number" min={0} value={stock} onChange={(e) => { setStock(e.target.value); setState("idle"); }} /></td>
      <td><label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" style={{ width: 18, minHeight: 0, height: 18 }} checked={active} onChange={(e) => { setActive(e.target.checked); setState("idle"); }} /> Visible</label></td>
      <td>
        <button type="button" className="btn btn-primary btn-small" disabled={!dirty || state === "saving"} onClick={save}>{state === "saving" ? "Guardando…" : "Guardar"}</button>
        <span role="status" className="small" style={{ marginLeft: 8, color: state === "error" ? "var(--danger)" : "var(--good)" }}>
          {state === "saved" ? "Guardado" : state === "error" ? "Revisa los valores" : ""}
        </span>
      </td>
    </tr>
  );
}

export function AdminLogout() {
  return (
    <button type="button" className="icon-btn" style={{ color: "#c9bdb1" }} onClick={async () => { await fetch("/api/admin/logout", { method: "POST" }); window.location.assign("/admin/ingresar"); }}>
      Cerrar sesión
    </button>
  );
}
