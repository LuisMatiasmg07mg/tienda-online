import type { Db } from "./db";
import { shippingCost, STORE, type DeliveryId } from "./store";
import type { Order, OrderItem, OrderStatus, PaymentInfo } from "./types";

export class OutOfStockError extends Error {
  constructor(public items: { slug: string; name: string; available: number }[]) {
    super(`Sin stock suficiente: ${items.map((i) => i.name).join(", ")}`);
  }
}
export class InvalidCartError extends Error {}

export type CheckoutInput = {
  items: { slug: string; quantity: number }[];
  name: string; email: string; phone: string; delivery: DeliveryId; address: string; notes: string;
};

type OrderRow = {
  id: string; number: number; user_id: string | null; email: string; name: string; phone: string; delivery: string;
  address: string; notes: string; subtotal: number; shipping: number; total: number; status: OrderStatus; provider: string;
  checkout_url: string | null; payment_id: string | null; payment_status: string | null; admin_note: string;
  created_at: Date; paid_at: Date | null;
};

const toOrder = (r: OrderRow, items: OrderItem[]): Order => ({
  id: r.id, number: r.number, userId: r.user_id, email: r.email, name: r.name, phone: r.phone, delivery: r.delivery,
  address: r.address, notes: r.notes, subtotal: r.subtotal, shipping: r.shipping, total: r.total, status: r.status,
  provider: r.provider, checkoutUrl: r.checkout_url, paymentId: r.payment_id, paymentStatus: r.payment_status,
  adminNote: r.admin_note, createdAt: new Date(r.created_at), paidAt: r.paid_at ? new Date(r.paid_at) : null, items,
});

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

async function itemsFor(db: Db, orderIds: string[]) {
  if (orderIds.length === 0) return new Map<string, OrderItem[]>();
  const rows = await db.query<{ order_id: string; product_slug: string; name: string; unit_price: number; quantity: number }>(
    "select * from order_items where order_id = any($1::uuid[]) order by name", [orderIds]);
  const map = new Map<string, OrderItem[]>();
  for (const r of rows) {
    const list = map.get(r.order_id) ?? [];
    list.push({ productSlug: r.product_slug, name: r.name, unitPrice: r.unit_price, quantity: r.quantity });
    map.set(r.order_id, list);
  }
  return map;
}

async function withItems(db: Db, rows: OrderRow[]) {
  const items = await itemsFor(db, rows.map((r) => r.id));
  return rows.map((r) => toOrder(r, items.get(r.id) ?? []));
}

export async function getOrder(db: Db, id: string) {
  if (!isUuid(id)) return null;
  const rows = await db.query<OrderRow>("select * from orders where id = $1", [id]);
  return rows.length ? (await withItems(db, rows))[0] : null;
}

export async function listOrders(db: Db, opts: { userId?: string; status?: OrderStatus; limit?: number } = {}) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.userId) { params.push(opts.userId); where.push(`user_id = $${params.length}`); }
  if (opts.status) { params.push(opts.status); where.push(`status = $${params.length}`); }
  params.push(opts.limit ?? 200);
  const rows = await db.query<OrderRow>(
    `select * from orders ${where.length ? `where ${where.join(" and ")}` : ""} order by created_at desc limit $${params.length}`, params);
  return withItems(db, rows);
}

/** Junta cantidades del mismo producto y descarta las que no tienen sentido. */
export function normalizeCart(items: CheckoutInput["items"]) {
  const merged = new Map<string, number>();
  for (const { slug, quantity } of items) merged.set(slug, (merged.get(slug) ?? 0) + quantity);
  if (merged.size === 0) throw new InvalidCartError("El carrito está vacío");
  for (const [slug, q] of merged) {
    if (!Number.isInteger(q) || q < 1 || q > STORE.maxPerProduct) throw new InvalidCartError(`Cantidad no válida para ${slug}`);
  }
  return [...merged.entries()].sort(([a], [b]) => a.localeCompare(b));
}

/**
 * Crea el pedido y reserva el stock en una sola transacción.
 * Los precios salen de la base de datos, nunca del navegador. Las filas de productos quedan bloqueadas
 * mientras tanto (for update), así que dos compras simultáneas del último producto no pueden pasar las dos.
 */
export async function createOrder(db: Db, input: CheckoutInput, opts: { userId: string | null; provider: string }) {
  const cart = normalizeCart(input.items);
  await expireStaleOrders(db);
  return db.transaction(async (tx) => {
    const slugs = cart.map(([slug]) => slug);
    const products = await tx.query<{ slug: string; name: string; price: number; stock: number }>(
      "select slug, name, price, stock from products where slug = any($1::text[]) and active order by slug for update", [slugs]);
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    const missing = slugs.filter((s) => !bySlug.has(s));
    if (missing.length) throw new InvalidCartError(`Productos no disponibles: ${missing.join(", ")}`);

    const short = cart.filter(([slug, q]) => bySlug.get(slug)!.stock < q)
      .map(([slug]) => ({ slug, name: bySlug.get(slug)!.name, available: bySlug.get(slug)!.stock }));
    if (short.length) throw new OutOfStockError(short);

    const subtotal = cart.reduce((sum, [slug, q]) => sum + bySlug.get(slug)!.price * q, 0);
    const shipping = shippingCost(input.delivery, subtotal);
    for (const [slug, q] of cart) await tx.query("update products set stock = stock - $2 where slug = $1", [slug, q]);

    const [row] = await tx.query<OrderRow>(
      `insert into orders (user_id, email, name, phone, delivery, address, notes, subtotal, shipping, total, provider)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning *`,
      [opts.userId, input.email, input.name, input.phone, input.delivery, input.address, input.notes, subtotal, shipping, subtotal + shipping, opts.provider]);
    const items: OrderItem[] = [];
    for (const [slug, q] of cart) {
      const p = bySlug.get(slug)!;
      await tx.query("insert into order_items (order_id, product_slug, name, unit_price, quantity) values ($1, $2, $3, $4, $5)", [row.id, slug, p.name, p.price, q]);
      items.push({ productSlug: slug, name: p.name, unitPrice: p.price, quantity: q });
    }
    return toOrder(row, items.sort((a, b) => a.name.localeCompare(b.name)));
  });
}

export async function setCheckoutUrl(db: Db, orderId: string, url: string) {
  await db.query("update orders set checkout_url = $2, updated_at = now() where id = $1", [orderId, url]);
}

async function restoreStock(tx: Db, orderId: string) {
  await tx.query(
    `update products p set stock = p.stock + i.quantity from order_items i where i.order_id = $1 and i.product_slug = p.slug`, [orderId]);
}

/** Devuelve el stock de los pedidos que no se pagaron a tiempo. */
export async function expireStaleOrders(db: Db, now = new Date()) {
  const cutoff = new Date(now.getTime() - STORE.reservationMinutes * 60_000);
  return db.transaction(async (tx) => {
    const stale = await tx.query<{ id: string }>(
      "select id from orders where status = 'pendiente' and created_at < $1 for update skip locked", [cutoff]);
    for (const { id } of stale) {
      await restoreStock(tx, id);
      await tx.query("update orders set status = 'expirado', updated_at = now() where id = $1", [id]);
    }
    return stale.length;
  });
}

export type ApplyResult = { order: Order; changed: boolean; duplicate: boolean };

/**
 * Aplica un pago ya verificado con el medio de pago. Es idempotente: la misma notificación
 * (pago + estado) se registra una sola vez, aunque llegue repetida o desde el webhook y el retorno a la vez.
 */
export async function applyPayment(db: Db, payment: PaymentInfo): Promise<ApplyResult> {
  if (!isUuid(payment.orderId)) throw new InvalidCartError("Pago sin pedido asociado");
  const result = await db.transaction(async (tx) => {
    const [order] = await tx.query<OrderRow>("select * from orders where id = $1 for update", [payment.orderId]);
    if (!order) throw new InvalidCartError("Pago de un pedido que no existe");
    const inserted = await tx.query(
      `insert into payment_events (id, order_id, payment_id, status, amount) values ($1, $2, $3, $4, $5)
       on conflict (id) do nothing returning id`,
      [`${order.provider}:${payment.id}:${payment.status}`, order.id, payment.id, payment.status, payment.amount]);
    if (inserted.length === 0) return { changed: false, duplicate: true };

    if (payment.status !== "approved") {
      // Un rechazo no cancela el pedido: en el checkout se puede reintentar con otra tarjeta mientras dure la reserva.
      if (order.status === "pendiente") {
        await tx.query("update orders set payment_status = $2, payment_id = $3, updated_at = now() where id = $1", [order.id, payment.status, payment.id]);
      }
      return { changed: order.status === "pendiente", duplicate: false };
    }

    if (payment.amount !== order.total) {
      await tx.query("update orders set payment_status = 'monto_distinto', admin_note = $2, updated_at = now() where id = $1",
        [order.id, `Pago ${payment.id} por ${payment.amount}, pero el pedido es por ${order.total}. Revisar antes de despachar.`]);
      return { changed: true, duplicate: false };
    }
    if (order.status !== "pendiente" && order.status !== "expirado") return { changed: false, duplicate: false };

    let note = "";
    if (order.status === "expirado") {
      // El pago llegó tarde: se intenta volver a reservar. Si ya no hay stock, se deja anotado para el equipo.
      const short = await tx.query<{ slug: string }>(
        `select p.slug from order_items i join products p on p.slug = i.product_slug
         where i.order_id = $1 and p.stock < i.quantity for update of p`, [order.id]);
      if (short.length === 0) {
        await tx.query(`update products p set stock = p.stock - i.quantity from order_items i where i.order_id = $1 and i.product_slug = p.slug`, [order.id]);
      } else {
        note = `Pagado después de expirar la reserva y sin stock de: ${short.map((s) => s.slug).join(", ")}. Contactar al cliente.`;
      }
    }
    await tx.query(
      `update orders set status = 'pagado', payment_status = 'approved', payment_id = $2, paid_at = now(),
         admin_note = $3, updated_at = now() where id = $1`, [order.id, payment.id, note]);
    return { changed: true, duplicate: false };
  });
  return { ...result, order: (await getOrder(db, payment.orderId))! };
}

/** Estados a los que el panel puede mover un pedido. */
export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  pendiente: ["cancelado"],
  pagado: ["preparando", "cancelado"],
  preparando: ["enviado", "cancelado"],
  enviado: ["entregado"],
};

export class InvalidTransitionError extends Error {}

export async function changeStatus(db: Db, orderId: string, to: OrderStatus) {
  if (!isUuid(orderId)) return null;
  await db.transaction(async (tx) => {
    const [order] = await tx.query<OrderRow>("select * from orders where id = $1 for update", [orderId]);
    if (!order) return;
    if (!NEXT_STATUS[order.status]?.includes(to)) throw new InvalidTransitionError(`No se puede pasar de ${order.status} a ${to}`);
    if (to === "cancelado") await restoreStock(tx, orderId);
    await tx.query("update orders set status = $2, updated_at = now() where id = $1", [orderId, to]);
  });
  return getOrder(db, orderId);
}
