import { createHmac, timingSafeEqual } from "node:crypto";

export const hmacHex = (secret: string, message: string) => createHmac("sha256", secret).update(message).digest("hex");

export function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
