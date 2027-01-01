import { createHmac, timingSafeEqual } from "node:crypto";
import { environment } from "../../config/environment.js";

interface AccessClaims {
  sub: string;
  sid: string;
  exp: number;
}

const sign = (payload: string) =>
  createHmac("sha256", environment.ACCESS_TOKEN_SECRET).update(payload).digest("base64url");

export function createAccessToken(userId: string, sessionId: string): string {
  const claims: AccessClaims = {
    sub: userId,
    sid: sessionId,
    exp: Math.floor(Date.now() / 1000) + 10 * 60,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function readAccessToken(token: string): AccessClaims | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AccessClaims;
    if (
      typeof claims.sub !== "string" ||
      typeof claims.sid !== "string" ||
      !Number.isInteger(claims.exp) ||
      claims.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export function readCookie(request: { headers: { cookie?: string } }, name: string): string | null {
  const pair = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!pair) return null;
  try {
    return decodeURIComponent(pair.slice(name.length + 1));
  } catch {
    return null;
  }
}
