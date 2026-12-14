import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { invalid } from "@/lib/http";
import { changeStatus, InvalidTransitionError } from "@/lib/orders";
import { statusInput } from "@/lib/validation";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = statusInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const order = await changeStatus(await getDb(), (await params).id, parsed.data.status);
    return order ? NextResponse.json(order) : NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  } catch (err) {
    if (err instanceof InvalidTransitionError) return NextResponse.json({ error: err.message }, { status: 409 });
    throw err;
  }
}
