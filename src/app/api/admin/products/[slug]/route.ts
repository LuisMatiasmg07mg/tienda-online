import { NextResponse } from "next/server";
import { updateProductAdmin } from "@/lib/catalog";
import { getDb } from "@/lib/db";
import { invalid } from "@/lib/http";
import { productAdminInput } from "@/lib/validation";

export async function PATCH(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const parsed = productAdminInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  const product = await updateProductAdmin(await getDb(), (await params).slug, parsed.data);
  return product ? NextResponse.json(product) : NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
}
