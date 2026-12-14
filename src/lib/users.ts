import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Db } from "./db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export type User = { id: string; email: string; name: string };

export const SESSION_COOKIE = "tienda_sesion";
export const SESSION_DAYS = 30;

/** scrypt con sal aleatoria, guardado como "scrypt$sal$hash" en base64. */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return ["scrypt", salt.toString("base64"), hash.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await scrypt(password, Buffer.from(salt, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

export class EmailTakenError extends Error {
  constructor() { super("Ya existe una cuenta con ese email"); }
}

export async function createUser(db: Db, input: { name: string; email: string; password: string }) {
  try {
    const [user] = await db.query<User>(
      "insert into users (name, email, password_hash) values ($1, $2, $3) returning id, email, name",
      [input.name, input.email, await hashPassword(input.password)]);
    return user;
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw new EmailTakenError();
    throw err;
  }
}

// Se compara contra un hash cualquiera aunque el email no exista, para que el tiempo de respuesta no lo delate.
let dummyHash: Promise<string> | undefined;

export async function authenticate(db: Db, email: string, password: string) {
  const [row] = await db.query<User & { password_hash: string }>("select id, email, name, password_hash from users where email = $1", [email]);
  dummyHash ??= hashPassword("contraseña-que-nadie-usa");
  const ok = await verifyPassword(password, row?.password_hash ?? (await dummyHash));
  return row && ok ? { id: row.id, email: row.email, name: row.name } : null;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/** La cookie lleva un token aleatorio; en la base se guarda solo su hash, así una filtración de la tabla no sirve para entrar. */
export async function createSession(db: Db, userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.query("insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3::int))",
    [sha256(token), userId, SESSION_DAYS]);
  return token;
}

export async function userFromSession(db: Db, token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const [user] = await db.query<User>(
    "select u.id, u.email, u.name from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()", [sha256(token)]);
  return user ?? null;
}

export async function deleteSession(db: Db, token: string | undefined) {
  if (token) await db.query("delete from sessions where token_hash = $1", [sha256(token)]);
}
