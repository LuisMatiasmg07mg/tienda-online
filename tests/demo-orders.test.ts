import { describe, expect, it } from "vitest";
import { adminStats } from "@/lib/admin-stats";
import { seedDemoOrders } from "@/lib/demo-orders";
import { changeStatus, listOrders } from "@/lib/orders";
import { freshDb } from "./helpers";

describe("pedidos de ejemplo de la demo", () => {
  it("llenan el panel con pedidos coherentes en todos los estados, una sola vez", async () => {
    const db = await freshDb();
    await Promise.all([seedDemoOrders(db), seedDemoOrders(db)]);
    await seedDemoOrders(db);
    const orders = await listOrders(db, {});
    expect(orders).toHaveLength(15);
    expect(new Set(orders.map((o) => o.status))).toEqual(new Set(["pagado", "preparando", "enviado", "entregado", "cancelado", "expirado"]));
    for (const o of orders) {
      expect(o.total).toBe(o.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0) + o.shipping);
      if (o.delivery === "retiro") expect(o.shipping).toBe(0);
    }
    const stats = await adminStats(db);
    expect(stats.sales30).toBeGreaterThan(0);
    expect(stats.byStatus.pagado).toBe(2);
  });

  it("se pueden gestionar como cualquier pedido y no tocan el stock", async () => {
    const db = await freshDb();
    const [{ stock }] = await db.query<{ stock: number }>("select stock from products where slug = 'blend-espresso'");
    await seedDemoOrders(db);
    const [paid] = await listOrders(db, { status: "pagado" });
    expect((await changeStatus(db, paid.id, "preparando"))?.status).toBe("preparando");
    const [after] = await db.query<{ stock: number }>("select stock from products where slug = 'blend-espresso'");
    expect(after.stock).toBe(stock);
  });

  it("no se cargan con DEMO_ORDERS=off", async () => {
    const db = await freshDb();
    process.env.DEMO_ORDERS = "off";
    try { await seedDemoOrders(db); } finally { delete process.env.DEMO_ORDERS; }
    expect(await listOrders(db, {})).toHaveLength(0);
  });
});

it("la numeración sigue el orden de las fechas", async () => {
  const db = await freshDb();
  await seedDemoOrders(db);
  const orders = await listOrders(db, {});
  const byNumber = [...orders].sort((a, b) => a.number - b.number).map((o) => o.createdAt.getTime());
  expect(byNumber).toEqual([...byNumber].sort((a, b) => a - b));
});
