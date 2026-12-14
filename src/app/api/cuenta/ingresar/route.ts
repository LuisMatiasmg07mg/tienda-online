import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { invalid } from "@/lib/http";
import { cookieOptions } from "@/lib/session";
import { authenticate, createSession, SESSION_COOKIE, SESSION_DAYS } from "@/lib/users";
import { loginInput } from "@/lib/validation";

export async function POST(req: Request) {
  const parsed = loginInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  const db = await getDb();
  const user = await authenticate(db, parsed.data.email, parsed.data.password);
  // El mismo mensaje para email desconocido y contraseña incorrecta: no revela qué emails tienen cuenta.
  if (!user) return NextResponse.json({ error: "Email o contraseña incorrectos" }, { status: 401 });
  const res = NextResponse.json({ ok: true, name: user.name });
  res.cookies.set(SESSION_COOKIE, await createSession(db, user.id), cookieOptions(SESSION_DAYS * 86_400));
  return res;
}
