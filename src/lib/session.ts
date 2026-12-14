import { cookies } from "next/headers";
import { getDb } from "./db";
import { SESSION_COOKIE, userFromSession } from "./users";

/** Cliente con sesión iniciada, para páginas y rutas del servidor. */
export async function currentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return userFromSession(await getDb(), token);
}

export const cookieOptions = (maxAgeSeconds: number) => ({
  httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: maxAgeSeconds,
});
