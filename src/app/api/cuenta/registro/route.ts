import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { invalid } from "@/lib/http";
import { cookieOptions } from "@/lib/session";
import { createSession, createUser, EmailTakenError, SESSION_COOKIE, SESSION_DAYS } from "@/lib/users";
import { registerInput } from "@/lib/validation";

export async function POST(req: Request) {
  const parsed = registerInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  const db = await getDb();
  try {
    const user = await createUser(db, parsed.data);
    const res = NextResponse.json({ ok: true, name: user.name }, { status: 201 });
    res.cookies.set(SESSION_COOKIE, await createSession(db, user.id), cookieOptions(SESSION_DAYS * 86_400));
    return res;
  } catch (err) {
    if (err instanceof EmailTakenError) return NextResponse.json({ error: err.message, fields: { email: [err.message] } }, { status: 409 });
    throw err;
  }
}
