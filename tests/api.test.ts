import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "@/lib/db";
import { hmacHex } from "@/lib/payments/hmac";
import { checkout, freshDb, stockOf } from "./helpers";

// Las rutas usan la base de cada prueba y una "cookie jar" simple en lugar de la de Next.
let db: Db;
const jar = new Map<string, string>();
vi.mock("@/lib/db", async (orig) => ({ ...(await orig<typeof import("@/lib/db")>()), getDb: async () => db }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined) }) }));

const { POST: createOrderRoute } = await import("@/app/api/orders/route");
const { POST: simulatedPay } = await import("@/app/api/pago-simulado/route");
const { POST: mpWebhook } = await import("@/app/api/webhooks/mercadopago/route");
const { POST: register } = await import("@/app/api/cuenta/registro/route");
const { PATCH: patchOrder } = await import("@/app/api/admin/orders/[id]/route");
const { PATCH: patchProduct } = await import("@/app/api/admin/products/[slug]/route");
const { middleware } = await import("@/middleware");
const { ADMIN_COOKIE, sessionToken } = await import("@/lib/admin-auth");

const json = (url: string, body: unknown, method = "POST") =>
  new Request(`http://localhost${url}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function placeOrder(over = {}) {
  const res = await createOrderRoute(json("/api/orders", checkout(over)));
  return { res, body: await res.json() };
}

function payForm(orderId: string, result: "approved" | "rejected") {
  const form = new FormData();
  form.set("orderId", orderId);
  form.set("result", result);
  return new Request("http://localhost/api/pago-simulado", { method: "POST", body: form });
}

beforeEach(async () => {
  db = await freshDb();
  jar.clear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/orders", () => {
  it("crea el pedido, reserva stock y devuelve la URL de pago", async () => {
    const { res, body } = await placeOrder();
    expect(res.status).toBe(201);
    expect(body).toMatchObject({ number: 1001, total: 2 * 11990 + 2990 });
    expect(body.paymentUrl).toContain(`/pago-simulado/${body.id}`);
    expect(await stockOf(db, "colombia-huila")).toBe(38);
  });

  it("no confía en precios del cliente y rechaza datos inválidos con el detalle por campo", async () => {
    const res = await createOrderRoute(json("/api/orders", { ...checkout(), phone: "123", address: "", items: [{ slug: "colombia-huila", quantity: 1, price: 1 }] }));
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(Object.keys(body.fields)).toEqual(expect.arrayContaining(["phone", "address"]));
  });

  it("avisa qué productos no tienen stock (409) sin reservar nada", async () => {
    const { res, body } = await placeOrder({ items: [{ slug: "chemex", quantity: 5 }, { slug: "colombia-huila", quantity: 1 }] });
    expect(res.status).toBe(409);
    expect(body.outOfStock).toEqual([expect.objectContaining({ slug: "chemex", available: 4 })]);
    expect(await stockOf(db, "colombia-huila")).toBe(40);
  });

  it("asocia el pedido a la cuenta del cliente si inició sesión", async () => {
    const reg = await register(json("/api/cuenta/registro", { name: "Camila Rojas", email: "camila@example.com", password: "cafe-de-grano" }));
    expect(reg.status).toBe(201);
    jar.set("tienda_sesion", reg.cookies.get("tienda_sesion")!.value);
    const { body } = await placeOrder();
    const [row] = await db.query<{ user_id: string | null }>("select user_id from orders where id = $1", [body.id]);
    expect(row.user_id).not.toBeNull();
  });
});

describe("pago simulado", () => {
  it("aprobado: marca el pedido pagado y vuelve a la página del pedido", async () => {
    const { body } = await placeOrder();
    const res = await simulatedPay(payForm(body.id, "approved"));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`http://localhost/pedido/${body.id}?pago=approved`);
    const [row] = await db.query<{ status: string }>("select status from orders where id = $1", [body.id]);
    expect(row.status).toBe("pagado");
  });

  it("rechazado: el pedido sigue pendiente para reintentar y el stock sigue reservado", async () => {
    const { body } = await placeOrder();
    await simulatedPay(payForm(body.id, "rejected"));
    const [row] = await db.query<{ status: string }>("select status from orders where id = $1", [body.id]);
    expect(row.status).toBe("pendiente");
    expect(await stockOf(db, "colombia-huila")).toBe(38);
  });

  it("no existe cuando la tienda usa Mercado Pago", async () => {
    vi.stubEnv("MP_ACCESS_TOKEN", "TEST-token");
    vi.stubEnv("MP_WEBHOOK_SECRET", "s");
    expect((await simulatedPay(payForm("x", "approved"))).status).toBe(404);
  });
});

describe("webhook de Mercado Pago", () => {
  const SECRET = "clave-webhook";
  function signed(dataId: string, secret = SECRET) {
    const ts = "1704908010";
    const v1 = hmacHex(secret, `id:${dataId};request-id:req-1;ts:${ts};`);
    return new Request(`http://localhost/api/webhooks/mercadopago?data.id=${dataId}&type=payment`, {
      method: "POST", headers: { "x-signature": `ts=${ts},v1=${v1}`, "x-request-id": "req-1" }, body: "{}",
    });
  }

  beforeEach(() => {
    vi.stubEnv("MP_ACCESS_TOKEN", "TEST-token");
    vi.stubEnv("MP_WEBHOOK_SECRET", SECRET);
  });

  it("verifica la firma, consulta el pago a la API y lo aplica una sola vez", async () => {
    vi.unstubAllEnvs();
    const { body: order } = await placeOrder();
    vi.stubEnv("MP_ACCESS_TOKEN", "TEST-token");
    vi.stubEnv("MP_WEBHOOK_SECRET", SECRET);
    const api = vi.fn(async () => Response.json({ id: 987, status: "approved", external_reference: order.id, transaction_amount: order.total }));
    vi.stubGlobal("fetch", api);

    const first = await mpWebhook(signed("987"));
    expect(await first.json()).toMatchObject({ ok: true, status: "pagado", duplicate: false });
    expect((api.mock.calls[0] as unknown as [string])[0]).toBe("https://api.mercadopago.com/v1/payments/987");
    const again = await mpWebhook(signed("987"));
    expect(await again.json()).toMatchObject({ status: "pagado", duplicate: true });
  });

  it("rechaza firmas falsas sin consultar nada (401)", async () => {
    const api = vi.fn();
    vi.stubGlobal("fetch", api);
    expect((await mpWebhook(signed("987", "otra-clave"))).status).toBe(401);
    expect(api).not.toHaveBeenCalled();
  });

  it("si la API de Mercado Pago falla responde 502 para que reintente", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    expect((await mpWebhook(signed("987"))).status).toBe(502);
  });
});

describe("panel", () => {
  it("cambia estados en orden y rechaza saltos (409)", async () => {
    const { body } = await placeOrder();
    await simulatedPay(payForm(body.id, "approved"));
    const ctx = { params: Promise.resolve({ id: body.id }) };
    expect((await patchOrder(json("", { status: "entregado" }, "PATCH"), ctx)).status).toBe(409);
    const ok = await patchOrder(json("", { status: "preparando" }, "PATCH"), ctx);
    expect(ok.status).toBe(200);
    expect((await ok.json()).status).toBe("preparando");
  });

  it("edita precio y stock de un producto", async () => {
    const res = await patchProduct(json("", { price: 12990, stock: 15, active: true }, "PATCH"), { params: Promise.resolve({ slug: "colombia-huila" }) });
    expect(res.status).toBe(200);
    expect(await stockOf(db, "colombia-huila")).toBe(15);
  });

  it("el middleware protege el panel y su API", async () => {
    const page = await middleware(new NextRequest("http://localhost/admin/pedidos/1"));
    expect(page.headers.get("location")).toBe("http://localhost/admin/ingresar?next=%2Fadmin%2Fpedidos%2F1");
    expect((await middleware(new NextRequest("http://localhost/api/admin/orders/1", { method: "PATCH" }))).status).toBe(401);
    const authed = new NextRequest("http://localhost/admin", { headers: { cookie: `${ADMIN_COOKIE}=${await sessionToken()}` } });
    expect((await middleware(authed)).headers.get("x-middleware-next")).toBe("1");
  });
});
