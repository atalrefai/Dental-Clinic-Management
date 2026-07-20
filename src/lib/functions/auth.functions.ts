import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ============================================================
// AUTH & USERS & PAGE ACCESS
// ============================================================
export const login = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ username: z.string().min(1), password: z.string().min(1) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const {
      verifyPassword, createSession, assertSameOrigin, logAudit,
      assertLoginRateLimit, clearLoginRateLimit,
    } = await import("../auth.server");
    assertSameOrigin();
    assertLoginRateLimit();
    const username = data.username.trim();
    const rows = await q<{ id: number; password_hash: string; full_name: string; role: string; active: number }>(
      "SELECT id, password_hash, full_name, role, active FROM users WHERE username=? LIMIT 1",
      [username],
    );
    const u = rows[0];
    if (!u || Number(u.active) !== 1) {
      await logAudit("login_failed", "user", null, { username, reason: "inactive_or_missing" });
      return { ok: false as const, error: "Invalid credentials" };
    }
    const ok = await verifyPassword(data.password, u.password_hash);
    if (!ok) {
      await logAudit("login_failed", "user", u.id, { username });
      return { ok: false as const, error: "Invalid credentials" };
    }
    await createSession(u.id);
    clearLoginRateLimit();
    await logAudit("login", "user", u.id, { username, role: u.role });
    return { ok: true as const, user: { id: u.id, full_name: u.full_name, role: u.role } };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  const { destroySession, logAudit, assertSameOrigin } = await import("../auth.server");
  assertSameOrigin();
  await logAudit("logout", "user", null);
  await destroySession();
  return { ok: true };
});

export const currentUser = createServerFn({ method: "GET" }).handler(async () => {
  const { getSessionUser } = await import("../auth.server");
  return await getSessionUser();
});

export const listUsers = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  await requireUser(["admin"]);
  return q("SELECT id, username, full_name, role, active, created_at FROM users ORDER BY created_at DESC");
});

export const createUser = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      username: z.string().min(3),
      password: z.string().min(10),
      full_name: z.string().min(1),
      role: z.enum(["admin", "dentist", "receptionist", "accountant", "inventory"]),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { requireUser, hashPassword, assertSameOrigin, logAudit } = await import("../auth.server");
    const { assertPasswordPolicy } = await import("../password-utils");
    const { ensureAdminEmployeeProfiles, ensureHrTables } = await import("../schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    assertPasswordPolicy(data.password);
    const hash = await hashPassword(data.password);
    const r = await exec(
      "INSERT INTO users (username, password_hash, full_name, role) VALUES (?,?,?,?)",
      [data.username, hash, data.full_name, data.role],
    );
    await logAudit("create", "user", r.insertId, { username: data.username, role: data.role });
    if (data.role === "admin") {
      await ensureHrTables();
      await ensureAdminEmployeeProfiles();
    }
    return { id: r.insertId };
  });

export const setUserActive = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number(), active: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { requireUser, assertSameOrigin, logAudit, invalidateAllUserSessions } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("UPDATE users SET active=? WHERE id=?", [data.active ? 1 : 0, data.id]);
    if (!data.active) await invalidateAllUserSessions(data.id);
    await logAudit(data.active ? "activate" : "deactivate", "user", data.id);
    return { ok: true };
  });

export const updateUserRole = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number(),
      role: z.enum(["admin", "dentist", "receptionist", "accountant", "inventory"]),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const [prev] = await q<{ role: string; username: string }>(
      "SELECT role, username FROM users WHERE id=?", [data.id],
    );
    await exec("UPDATE users SET role=? WHERE id=?", [data.role, data.id]);
    await logAudit("role_change", "user", data.id, {
      username: prev?.username, from: prev?.role, to: data.role,
    });
    return { ok: true };
  });

export const resetUserPassword = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ id: z.number(), password: z.string().min(10) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { requireUser, hashPassword, assertSameOrigin, logAudit, invalidateAllUserSessions } = await import("../auth.server");
    const { assertPasswordPolicy } = await import("../password-utils");
    assertSameOrigin();
    await requireUser(["admin"]);
    assertPasswordPolicy(data.password);
    const hash = await hashPassword(data.password);
    await exec("UPDATE users SET password_hash=? WHERE id=?", [hash, data.id]);
    await invalidateAllUserSessions(data.id);
    await logAudit("password_reset", "user", data.id);
    return { ok: true };
  });

export const listRolePageAccess = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const { ensureRolePageAccess } = await import("../schema.server");
  const { APP_PAGES, SYSTEM_ROLES } = await import("../page-access");
  await requireUser(["admin"]);
  await ensureRolePageAccess();
  const rows = await q<{ role: string; page_key: string; allowed: number }>(
    "SELECT role, page_key, allowed FROM role_page_access",
  );
  const byKey = new Map(rows.map((r) => [`${r.role}:${r.page_key}`, Number(r.allowed) === 1]));
  return {
    roles: [...SYSTEM_ROLES],
    pages: APP_PAGES.map((p) => ({
      key: p.key,
      labelKey: p.labelKey,
      access: Object.fromEntries(
        SYSTEM_ROLES.map((role) => [role, byKey.get(`${role}:${p.key}`) ?? false]),
      ) as Record<(typeof SYSTEM_ROLES)[number], boolean>,
    })),
  };
});

export const setRolePageAccess = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      role: z.enum(["admin", "dentist", "receptionist", "accountant", "inventory"]),
      page_key: z.string().min(1).max(64),
      allowed: z.boolean(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("../auth.server");
    const { ensureRolePageAccess } = await import("../schema.server");
    const { APP_PAGES } = await import("../page-access");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureRolePageAccess();

    if (!APP_PAGES.some((p) => p.key === data.page_key)) {
      throw new Error("Unknown page");
    }
    if (
      data.role === "admin" &&
      !data.allowed &&
      (data.page_key === "employees" || data.page_key === "setup")
    ) {
      throw new Error("Admin access to Employees and Setup cannot be removed");
    }

    await exec(
      `INSERT INTO role_page_access (role, page_key, allowed) VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE allowed=VALUES(allowed)`,
      [data.role, data.page_key, data.allowed ? 1 : 0],
    );
    await logAudit("page_access_change", "role_page_access", null, {
      role: data.role,
      page_key: data.page_key,
      allowed: data.allowed,
    });
    return { ok: true };
  });

export const getMyPageAccess = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("../auth.server");
  const { resolveUserPageKeys } = await import("../route-guard.server");
  const pageAccess = await import("../page-access");
  const user = await requireUser();
  const allowed = await resolveUserPageKeys(user.role as (typeof pageAccess.SYSTEM_ROLES)[number]);
  return [...allowed];
});
