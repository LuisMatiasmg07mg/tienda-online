import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/lib/db";
import { authenticate, createSession, createUser, deleteSession, EmailTakenError, hashPassword, userFromSession, verifyPassword } from "@/lib/users";
import { freshDb } from "./helpers";

let db: Db;
beforeEach(async () => { db = await freshDb(); });

describe("contraseñas", () => {
  it("se guardan con sal: el mismo texto da hashes distintos", async () => {
    const [a, b] = await Promise.all([hashPassword("clave-segura"), hashPassword("clave-segura")]);
    expect(a).not.toBe(b);
    expect(a.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("clave-segura", a)).toBe(true);
    expect(await verifyPassword("clave-mala", a)).toBe(false);
    expect(await verifyPassword("x", "formato-raro")).toBe(false);
  });
});

describe("cuentas y sesiones", () => {
  it("registra, ingresa y cierra sesión", async () => {
    const user = await createUser(db, { name: "Diego", email: "diego@example.com", password: "clave-segura" });
    await expect(createUser(db, { name: "Otro", email: "diego@example.com", password: "otra-clave" })).rejects.toBeInstanceOf(EmailTakenError);
    expect(await authenticate(db, "diego@example.com", "mala")).toBeNull();
    expect(await authenticate(db, "nadie@example.com", "clave-segura")).toBeNull();
    expect(await authenticate(db, "diego@example.com", "clave-segura")).toEqual(user);

    const token = await createSession(db, user.id);
    expect(await userFromSession(db, token)).toEqual(user);
    const [row] = await db.query<{ token_hash: string }>("select token_hash from sessions");
    expect(row.token_hash).not.toContain(token);
    await deleteSession(db, token);
    expect(await userFromSession(db, token)).toBeNull();
    expect(await userFromSession(db, undefined)).toBeNull();
  });

  it("una sesión vencida no sirve", async () => {
    const user = await createUser(db, { name: "Vale", email: "vale@example.com", password: "clave-segura" });
    const token = await createSession(db, user.id);
    await db.query("update sessions set expires_at = now() - interval '1 minute'");
    expect(await userFromSession(db, token)).toBeNull();
  });
});
