import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, isValidSession } from "@/lib/admin-auth";

/** El panel del negocio exige su propia contraseña; la tienda y las cuentas de clientes no pasan por aquí. */
export async function middleware(req: NextRequest) {
  if (await isValidSession(req.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const login = new URL("/admin/ingresar", req.url);
  login.searchParams.set("next", req.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/admin", "/admin/((?!ingresar).*)", "/api/admin/((?!login).*)"] };
