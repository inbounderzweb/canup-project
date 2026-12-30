import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const sha256 = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** Constant-time string compare that is safe for unequal lengths. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export const hmacSha256Hex = (secret: string, data: string | Buffer) => createHmac("sha256", secret).update(data).digest("hex");

/** Private link token for one guest order, used in emails. Derived from the server secret, so nothing extra is stored. */
export const guestOrderToken = (orderNumber: string): string | null => (process.env.SESSION_SECRET ? createHmac("sha256", process.env.SESSION_SECRET).update(`guest-order:${orderNumber}`).digest("base64url") : null);
/** Accepts the token handed out at checkout (stored as a hash) or the one from the emails. */
export function guestTokenValid(orderNumber: string, token: string, storedHash?: string | null): boolean {
  if (!token || token.length > 128) return false;
  const mailed = guestOrderToken(orderNumber);
  return (!!storedHash && safeEqual(sha256(token), storedHash)) || (!!mailed && safeEqual(token, mailed));
}
