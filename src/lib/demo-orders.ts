import { PRODUCTS } from "./catalog-data";
import type { Db } from "./db";
import { shippingCost, type DeliveryId } from "./store";
import type { OrderStatus } from "./types";

type Sample = {
  name: string; phone: string; delivery: DeliveryId; address: string; daysAgo: number; hour: number;
  status: OrderStatus; items: [slug: string, quantity: number][]; notes?: string;
};

/** Pedidos de ejemplo para que el panel de la demo muestre ventas y pedidos en todos los estados. */
const SAMPLES: Sample[] = [
  { name: "Valentina Muñoz", phone: "+56 9 6123 4471", delivery: "zona-1", address: "Av. Irarrázaval 2840, depto 304, Ñuñoa", daysAgo: 24, hour: 10, status: "entregado", items: [["colombia-huila", 2], ["etiopia-yirgacheffe", 1]] },
  { name: "Matías González", phone: "+56 9 7788 1203", delivery: "retiro", address: "", daysAgo: 21, hour: 18, status: "entregado", items: [["blend-espresso", 3]] },
  { name: "Francisca Soto", phone: "+56 9 5402 9917", delivery: "zona-2", address: "Los Aromos 455, Maipú", daysAgo: 18, hour: 12, status: "entregado", items: [["kit-v60", 1], ["brasil-cerrado", 2]], notes: "Molido para V60, por favor" },
  { name: "Benjamín Rojas", phone: "+56 9 8230 5566", delivery: "zona-1", address: "Pedro de Valdivia 1980, Providencia", daysAgo: 15, hour: 9, status: "entregado", items: [["chemex", 1], ["etiopia-yirgacheffe", 2]] },
  { name: "Catalina Díaz", phone: "+56 9 9011 3482", delivery: "zona-1", address: "Simón Bolívar 3220, Ñuñoa", daysAgo: 12, hour: 20, status: "cancelado", items: [["taza-ceramica", 2]] },
  { name: "Tomás Fuentes", phone: "+56 9 6677 2019", delivery: "zona-1", address: "Apoquindo 5400, of. 1202, Las Condes", daysAgo: 10, hour: 11, status: "entregado", items: [["blend-espresso", 4], ["peru-cajamarca", 1]] },
  { name: "Isidora Contreras", phone: "+56 9 5120 8834", delivery: "retiro", address: "", daysAgo: 7, hour: 17, status: "entregado", items: [["colombia-huila", 1], ["taza-ceramica", 2]] },
  { name: "Joaquín Pérez", phone: "+56 9 7345 6650", delivery: "zona-2", address: "Av. La Florida 9100, La Florida", daysAgo: 5, hour: 13, status: "entregado", items: [["brasil-cerrado", 3]] },
  { name: "Antonia Silva", phone: "+56 9 8456 1192", delivery: "zona-1", address: "Av. Italia 1350, Providencia", daysAgo: 3, hour: 10, status: "enviado", items: [["etiopia-yirgacheffe", 2], ["kit-v60", 1]] },
  { name: "Vicente Morales", phone: "+56 9 6201 7745", delivery: "zona-1", address: "Vicuña Mackenna 3900, Macul", daysAgo: 2, hour: 19, status: "enviado", items: [["blend-espresso", 2]] },
  { name: "Florencia Castro", phone: "+56 9 9314 2280", delivery: "retiro", address: "", daysAgo: 1, hour: 12, status: "preparando", items: [["peru-cajamarca", 1], ["colombia-huila", 1]], notes: "Paso a buscarlo el jueves en la tarde" },
  { name: "Agustín Herrera", phone: "+56 9 5873 4401", delivery: "zona-2", address: "Gran Avenida 6100, San Miguel", daysAgo: 1, hour: 16, status: "preparando", items: [["blend-espresso", 2], ["taza-ceramica", 1]] },
  { name: "Martina Vargas", phone: "+56 9 7650 9932", delivery: "zona-1", address: "Manuel Montt 1120, Providencia", daysAgo: 0, hour: -3, status: "pagado", items: [["etiopia-yirgacheffe", 1], ["brasil-cerrado", 1]] },
  { name: "Lucas Navarro", phone: "+56 9 8102 3378", delivery: "zona-1", address: "José Domingo Cañas 1550, Ñuñoa", daysAgo: 0, hour: -1, status: "pagado", items: [["chemex", 1], ["colombia-huila", 2]] },
  { name: "Emilia Reyes", phone: "+56 9 6345 0091", delivery: "zona-2", address: "Av. Pajaritos 2300, Maipú", daysAgo: 0, hour: -5, status: "expirado", items: [["kit-v60", 1]] },
];

const PAID: OrderStatus[] = ["pagado", "preparando", "enviado", "entregado"];

/** Fecha del pedido: días atrás a cierta hora de Santiago, o horas atrás si es de hoy (hour negativo). */
function createdAt(s: Sample, now: Date) {
  if (s.daysAgo === 0) return new Date(now.getTime() + s.hour * 3_600_000);
  const d = new Date(now.getTime() - s.daysAgo * 86_400_000);
  d.setUTCHours(s.hour + 3, 17 * (s.daysAgo % 3), 0, 0); // Santiago es UTC-3 en verano
  return d;
}

/**
 * Carga los pedidos de ejemplo una sola vez, cuando la tienda todavía no tiene ninguno.
 * Un bloqueo de Postgres evita duplicarlos si dos servidores arrancan a la vez.
 * Se puede desactivar con DEMO_ORDERS=off.
 */
export async function seedDemoOrders(db: Db, now = new Date()) {
  if (process.env.DEMO_ORDERS?.trim().toLowerCase() === "off") return;
  await db.transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(7311001)");
    const [{ n }] = await tx.query<{ n: number }>("select count(*)::int as n from orders");
    if (n > 0) return;
    // En orden cronológico, para que la numeración de pedidos siga las fechas.
    const ordered = [...SAMPLES].sort((a, b) => createdAt(a, now).getTime() - createdAt(b, now).getTime());
    for (const s of ordered) {
      const items = s.items.map(([slug, quantity]) => {
        const p = PRODUCTS.find((x) => x.slug === slug);
        if (!p) throw new Error(`Producto de ejemplo desconocido: ${slug}`);
        return { slug, name: p.name, price: p.price, quantity };
      });
      const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const shipping = shippingCost(s.delivery, subtotal);
      const created = createdAt(s, now);
      const paid = PAID.includes(s.status) || s.status === "cancelado";
      const first = s.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      const [order] = await tx.query<{ id: string }>(
        `insert into orders (email, name, phone, delivery, address, notes, subtotal, shipping, total, status, provider,
                             payment_id, payment_status, created_at, paid_at, updated_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'simulado', $11, $12, $13, $14, $13) returning id`,
        [`${first}@example.com`, s.name, s.phone, s.delivery, s.address, s.notes ?? "", subtotal, shipping, subtotal + shipping,
         s.status, paid ? `ejemplo-${created.getTime()}` : null, paid ? "approved" : null, created,
         paid ? new Date(created.getTime() + 4 * 60_000) : null],
      );
      for (const i of items) {
        await tx.query("insert into order_items (order_id, product_slug, name, unit_price, quantity) values ($1, $2, $3, $4, $5)",
          [order.id, i.slug, i.name, i.price, i.quantity]);
      }
    }
  });
}
