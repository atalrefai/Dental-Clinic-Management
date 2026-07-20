// Server-only auth helpers: password hashing + session cookies + CSRF + audit.
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import {
  getCookie, setCookie, deleteCookie, getRequest,
} from "@tanstack/react-start/server";
import { q, exec } from "./mysql.server";

const scryptAsync = promisify(scrypt) as (
  password: string, salt: Buffer, keylen: number,
) => Promise<Buffer>;

const COOKIE = "dcms_sid";
// Configurable session lifetime; default 14 days, min 1, max 90.
const SESSION_DAYS = Math.min(
  90,
  Math.max(1, Number(process.env.AUTH_SESSION_DAYS ?? "14") || 14),
);
const COOKIE_SECURE = process.env.NODE_ENV === "production";

export async function hashPassword(password: string): Promise<string> {
  // scrypt with 16-byte random salt + 64-byte key (memory-hard KDF).
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `s1$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [ver, saltHex, keyHex] = stored.split("$");
  if (ver !== "s1" || !saltHex || !keyHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(keyHex, "hex");
  const got = await scryptAsync(password, salt, expected.length);
  return got.length === expected.length && timingSafeEqual(got, expected);
}

export type Role = "admin" | "dentist" | "receptionist" | "accountant" | "inventory";
export interface SessionUser {
  id: number; username: string; full_name: string; role: Role;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const sid = getCookie(COOKIE);
  if (!sid) return null;
  const rows = await q<SessionUser & { expires_at: string }>(
    `SELECT u.id, u.username, u.full_name, u.role, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > NOW() AND u.active = 1 LIMIT 1`,
    [sid],
  );
  const row = rows[0];
  if (!row) return null;
  return { id: row.id, username: row.username, full_name: row.full_name, role: row.role };
}

export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw new Error("UNAUTHORIZED");
  if (roles && roles.length && !roles.includes(u.role)) throw new Error("FORBIDDEN");
  return u;
}

export async function createSession(userId: number): Promise<string> {
  const sid = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await exec(
    `INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`,
    [sid, userId, expires.toISOString().slice(0, 19).replace("T", " ")],
  );
  setCookie(COOKIE, sid, {
    httpOnly: true,
    sameSite: "strict",
    secure: COOKIE_SECURE,
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  return sid;
}

export async function destroySession(): Promise<void> {
  const sid = getCookie(COOKIE);
  if (sid) await exec("DELETE FROM sessions WHERE id = ?", [sid]);
  deleteCookie(COOKIE, { path: "/" });
}

/**
 * CSRF mitigation: for every mutating server function, verify the request's
 * Origin (or Referer) header matches the request Host. Browsers always send
 * Origin on cross-origin POSTs; combined with SameSite=strict session cookies
 * this blocks cross-site request forgery without a token round-trip.
 */
export function assertSameOrigin(): void {
  const req = getRequest();
  const host = req.headers.get("host");
  if (!host) throw new Error("CSRF_NO_HOST");
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");
  const expected = `//${host}`;
  const originOk = origin ? origin.endsWith(expected) : false;
  const refererOk = referer ? referer.includes(expected) : false;
  if (!originOk && !refererOk) throw new Error("CSRF_ORIGIN_MISMATCH");
}

/**
 * Append a row to the audit log. Never throws – auditing must not block a
 * legitimate business action if the log table is momentarily unavailable.
 */
export async function logAudit(
  action: string,
  entity: string,
  entityId: number | string | null,
  meta?: Record<string, unknown>,
): Promise<void> {
  try {
    const user = await getSessionUser().catch(() => null);
    let ip: string | null = null;
    try {
      const req = getRequest();
      ip =
        req.headers.get("cf-connecting-ip") ||
        req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
        null;
    } catch { /* no request context */ }
    await exec(
      `INSERT INTO audit_logs (user_id, username, action, entity, entity_id, ip, meta)
       VALUES (?,?,?,?,?,?,?)`,
      [
        user?.id ?? null,
        user?.username ?? null,
        action,
        entity,
        entityId != null ? String(entityId) : null,
        ip,
        meta ? JSON.stringify(meta) : null,
      ],
    );
  } catch {
    // Swallow – audit failures must never break user flows.
  }
}
