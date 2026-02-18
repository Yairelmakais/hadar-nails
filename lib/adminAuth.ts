import { createHmac, timingSafeEqual } from "crypto";

const ADMIN_COOKIE_NAME = "admin_session";

function getSecret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

export function getAdminCookieName() {
  return ADMIN_COOKIE_NAME;
}

export function createAdminToken() {
  const secret = getSecret();
  if (!secret) return "";
  return createHmac("sha256", secret).update("admin-auth-v1").digest("hex");
}

export function isAdminAuthorized(req: Request) {
  const expected = createAdminToken();
  if (!expected) return false;

  const cookieHeader = req.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ADMIN_COOKIE_NAME}=`));

  if (!match) return false;

  const token = decodeURIComponent(match.split("=").slice(1).join("="));

  const tokenBuf = Buffer.from(token);
  const expectedBuf = Buffer.from(expected);
  if (tokenBuf.length !== expectedBuf.length) return false;

  return timingSafeEqual(tokenBuf, expectedBuf);
}

