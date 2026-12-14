import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/lib/db";
import { applyPayment, changeStatus, createOrder, expireStaleOrders, getOrder, InvalidCartError, InvalidTransitionError, normalizeCart, OutOfStockError } from "@/lib/orders";
import { shippingCost } from "@/lib/store";
import { checkout, freshDb, stockOf } from "./helpers";

const opts = { userId: null, provider: "simulado" };
let db: Db;
beforeEach(async () => { db = await freshDb(); });

describe("despacho", () => {
  it("cobra por zona y es gratis desde $40.000 o con retiro", () => {
    expect(shippingCost("zona-1", 20000)).toBe(2990);
    expect(shippingCost("zona-2", 39999)).toBe(3990);
    expect(shippingCost("zona-2", 40000)).toBe(0);
    expect(shippingCost("retiro", 1000)).toBe(0);
  });
});

describe("crear pedido", () => {
  it("usa los precios de la base de datos y reserva el stock", async () => {
    const before = await stockOf(db, "colombia-huila");
    const order = await createOrder(db, checkout({ items: [{ slug: "colombia-huila", quantity: 2 }, { slug: "taza-ceramica", quantity: 1 }] }), opts);
    expect(order).toMatchObject({ subtotal: 2 * 11990 + 8990, shipping: 2990, total: 2 * 11990 + 8990 + 2990, status: "pendiente" });
    expect(order.number).toBeGreaterThanOrEqual(1001);
    expect(order.items.map((i) => [i.productSlug, i.unitPrice, i.quantity])).toEqual([["colombia-huila", 11990, 2], ["taza-ceramica", 8990, 1]]);
    expect(await stockOf(db, "colombia-huila")).toBe(before - 2);
  });

  it("junta productos repetidos y rechaza cantidades inválidas", () => {
    expect(normalizeCart([{ slug: "a", quantity: 1 }, { slug: "a", quantity: 2 }])).toEqual([["a", 3]]);
    expect(() => normalizeCart([])).toThrow(InvalidCartError);
    expect(() => normalizeCart([{ slug: "a", quantity: 0 }])).toThrow(InvalidCartError);
    expect(() => normalizeCart([{ slug: "a", quantity: 15 }, { slug: "a", quantity: 15 }])).toThrow(InvalidCartError);
  });

  it("no vende lo que no hay y no descuenta nada si falta un producto", async () => {
    const huila = await stockOf(db, "colombia-huila");
    await expect(createOrder(db, checkout({ items: [{ slug: "colombia-huila", quantity: 1 }, { slug: "descafeinado", quantity: 1 }] }), opts))
      .rejects.toMatchObject({ items: [{ slug: "descafeinado", available: 0 }] });
    expect(await stockOf(db, "colombia-huila")).toBe(huila);
    await expect(createOrder(db, checkout({ items: [{ slug: "no-existe", quantity: 1 }] }), opts)).rejects.toBeInstanceOf(InvalidCartError);
  });

  it("dos compras simultáneas de las últimas unidades: solo una pasa", async () => {
    // La Chemex tiene 4 unidades; cada pedido quiere 3.
    const results = await Promise.allSettled([1, 2, 3].map(() => createOrder(db, checkout({ items: [{ slug: "chemex", quantity: 3 }] }), opts)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected").every((r) => (r as PromiseRejectedResult).reason instanceof OutOfStockError)).toBe(true);
    expect(await stockOf(db, "chemex")).toBe(1);
  });
});

describe("pagos", () => {
  const pay = (orderId: string, status: "approved" | "rejected", amount: number, id = "pago-1") => applyPayment(db, { id, orderId, status, amount });

  it("un pago aprobado por el monto correcto marca el pedido como pagado", async () => {
    const order = await createOrder(db, checkout(), opts);
    const r = await pay(order.id, "approved", order.total);
    expect(r).toMatchObject({ changed: true, duplicate: false });
    expect(r.order).toMatchObject({ status: "pagado", paymentId: "pago-1", paymentStatus: "approved" });
    expect(r.order.paidAt).toBeInstanceOf(Date);
  });

  it("la misma notificación repetida se aplica una sola vez", async () => {
    const order = await createOrder(db, checkout(), opts);
    await pay(order.id, "approved", order.total);
    const again = await Promise.all([pay(order.id, "approved", order.total), pay(order.id, "approved", order.total)]);
    expect(again.every((r) => r.duplicate)).toBe(true);
    expect((await db.query("select * from payment_events")).length).toBe(1);
  });

  it("un rechazo deja el pedido pendiente para reintentar con otra tarjeta", async () => {
    const order = await createOrder(db, checkout(), opts);
    expect((await pay(order.id, "rejected", order.total, "p-rech")).order).toMatchObject({ status: "pendiente", paymentStatus: "rejected" });
    expect((await pay(order.id, "approved", order.total, "p-ok")).order.status).toBe("pagado");
  });

  it("si el monto no coincide, no se marca como pagado y queda una nota", async () => {
    const order = await createOrder(db, checkout(), opts);
    const r = await pay(order.id, "approved", 100);
    expect(r.order.status).toBe("pendiente");
    expect(r.order.paymentStatus).toBe("monto_distinto");
    expect(r.order.adminNote).toMatch(/Revisar/);
  });

  it("un pedido sin pagar a tiempo expira y devuelve el stock", async () => {
    const before = await stockOf(db, "colombia-huila");
    const order = await createOrder(db, checkout(), opts);
    expect(await expireStaleOrders(db, new Date(Date.now() + 31 * 60_000))).toBe(1);
    expect((await getOrder(db, order.id))?.status).toBe("expirado");
    expect(await stockOf(db, "colombia-huila")).toBe(before);
  });

  it("si el pago llega después de expirar, vuelve a reservar o deja una nota si ya no hay stock", async () => {
    const a = await createOrder(db, checkout({ items: [{ slug: "maquina-espresso", quantity: 2 }] }), opts);
    await expireStaleOrders(db, new Date(Date.now() + 31 * 60_000));
    expect(await stockOf(db, "maquina-espresso")).toBe(2);
    const b = await createOrder(db, checkout({ items: [{ slug: "maquina-espresso", quantity: 1 }] }), opts);
    const late = await pay(a.id, "approved", a.total, "tarde");
    expect(late.order.status).toBe("pagado");
    expect(late.order.adminNote).toMatch(/sin stock/);
    expect(await stockOf(db, "maquina-espresso")).toBe(1);
    expect((await pay(b.id, "approved", b.total, "b")).order.adminNote).toBe("");
  });

  it("rechaza pagos de pedidos inexistentes", async () => {
    await expect(pay("no-es-uuid", "approved", 1)).rejects.toBeInstanceOf(InvalidCartError);
    await expect(pay("00000000-0000-4000-8000-000000000000", "approved", 1)).rejects.toBeInstanceOf(InvalidCartError);
  });
});

describe("estados del pedido", () => {
  it("sigue el flujo pagado → preparando → enviado → entregado", async () => {
    const order = await createOrder(db, checkout(), opts);
    await applyPayment(db, { id: "p", orderId: order.id, status: "approved", amount: order.total });
    for (const s of ["preparando", "enviado", "entregado"] as const) expect((await changeStatus(db, order.id, s))?.status).toBe(s);
    await expect(changeStatus(db, order.id, "cancelado")).rejects.toBeInstanceOf(InvalidTransitionError);
  });

  it("cancelar devuelve el stock; no se puede saltar a enviado sin pagar", async () => {
    const before = await stockOf(db, "colombia-huila");
    const order = await createOrder(db, checkout(), opts);
    await expect(changeStatus(db, order.id, "enviado")).rejects.toBeInstanceOf(InvalidTransitionError);
    await changeStatus(db, order.id, "cancelado");
    expect(await stockOf(db, "colombia-huila")).toBe(before);
  });
});
