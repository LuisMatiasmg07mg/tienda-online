import { NextResponse } from "next/server";
import type { z } from "zod";
import { fieldErrors } from "./validation";

export const invalid = (error: z.ZodError) =>
  NextResponse.json({ error: "Revisa los datos marcados", fields: fieldErrors(error) }, { status: 422 });

/** URL pública del sitio: SITE_URL si está definida, si no la del request (Vercel la entrega en las cabeceras). */
export function siteUrl(req: Request) {
  const fixed = process.env.SITE_URL?.trim().replace(/\/$/, "");
  if (fixed) return fixed;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}` : new URL(req.url).origin;
}
