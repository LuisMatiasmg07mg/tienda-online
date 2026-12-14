import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { invalid, siteUrl } from "@/lib/http";
import { createOrder, InvalidCartError, OutOfStockError, setCheckoutUrl } from "@/lib/orders";
import { getPaymentProvider } from "@/lib/payments";
import { currentUser } from "@/lib/session";
import { checkoutInput } from "@/lib/validation";

/** Crea el pedido, reserva el stock y devuelve la URL donde el cliente paga. */
export async function POST(req: Request) {
  const parsed = checkoutInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  const db = await getDb();
  const provider = getPaymentProvider();
  const user = await currentUser();
  try {
    const order = await createOrder(db, parsed.data, { userId: user?.id ?? null, provider: provider.name });
    const { url } = await provider.createCheckout(order, siteUrl(req));
    await setCheckoutUrl(db, order.id, url);
    return NextResponse.json({ id: order.id, number: order.number, total: order.total, paymentUrl: url }, { status: 201 });
  } catch (err) {
    if (err instanceof OutOfStockError) {
      return NextResponse.json({ error: "Algunos productos ya no tienen stock suficiente", outOfStock: err.items }, { status: 409 });
    }
    if (err instanceof InvalidCartError) return NextResponse.json({ error: err.message }, { status: 422 });
    throw err;
  }
}
