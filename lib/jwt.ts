import crypto from "crypto";

const JWT_SECRET =
  process.env.NEXTAUTH_SECRET ||
  process.env.AUTH_SECRET ||
  "school-paper-gen-secure-mobile-token-secret-2026";

function base64UrlEncode(str: string): string {
  return Buffer.from(str)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(str: string): string {
  let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) {
    b64 += "=";
  }
  return Buffer.from(b64, "base64").toString("utf8");
}

export type MobileJwtPayload = {
  sub: string;
  email: string;
  name?: string | null;
  role: "TEACHER" | "STUDENT";
  schoolId: string;
  iat?: number;
  exp?: number;
};

/**
 * Signs an HS256 JWT for mobile app sessions.
 * Valid for 30 days by default.
 */
export function signMobileToken(
  payload: Omit<MobileJwtPayload, "iat" | "exp">,
  expiresInDays = 30
): string {
  const header = { alg: "HS256", typ: "JWT" };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: MobileJwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInDays * 24 * 60 * 60,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));

  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

/**
 * Verifies an HS256 JWT and returns the parsed payload, or null if invalid/expired.
 */
export function verifyMobileToken(token: string): MobileJwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;

    const expectedSig = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest("base64")
      .replace(/=/g, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");

    if (signature !== expectedSig) return null;

    const decoded = JSON.parse(base64UrlDecode(payload)) as MobileJwtPayload;
    const now = Math.floor(Date.now() / 1000);
    if (typeof decoded.exp === "number" && decoded.exp < now) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
