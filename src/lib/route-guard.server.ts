// Server-only route access guard for protected app pages.
import { redirect } from "@tanstack/react-router";
import { getSessionUser } from "./auth.server";
import {
  APP_PAGES,
  defaultRolesForPage,
  pageKeyFromPath,
  type PageKey,
  type SystemRole,
} from "./page-access";
import { q } from "./mysql.server";
import { ensureRolePageAccess } from "./schema.server";

/** Resolve allowed page keys for a role (DB overrides with default fallback). */
export async function resolveUserPageKeys(role: SystemRole): Promise<Set<PageKey>> {
  try {
    await ensureRolePageAccess();
    const rows = await q<{ page_key: string; allowed: number }>(
      "SELECT page_key, allowed FROM role_page_access WHERE role=?",
      [role],
    );
    if (rows.length > 0) {
      return new Set(
        rows
          .filter((r) => Number(r.allowed) === 1)
          .map((r) => r.page_key as PageKey),
      );
    }
  } catch {
    /* fall through to defaults */
  }
  return new Set(
    APP_PAGES
      .filter((p) => defaultRolesForPage(p).includes(role))
      .map((p) => p.key),
  );
}

/** Check whether a role may access a page key. */
export async function userCanAccessPage(role: SystemRole, pageKey: PageKey): Promise<boolean> {
  const allowed = await resolveUserPageKeys(role);
  return allowed.has(pageKey);
}

/** Result of evaluating route access (no throws — safe for server RPC). */
export type RouteGuardResult =
  | { allowed: true }
  | { allowed: false; reason: "unauthenticated"; redirectTo: "/login" }
  | { allowed: false; reason: "forbidden"; redirectTo: "/dashboard"; pageKey: PageKey };

/** Evaluate whether the current session may access a path under `/_app`. */
export async function evaluateAppRoute(pathname: string): Promise<RouteGuardResult> {
  const user = await getSessionUser();
  if (!user) {
    return { allowed: false, reason: "unauthenticated", redirectTo: "/login" };
  }

  const pageKey = pageKeyFromPath(pathname);
  if (!pageKey) return { allowed: true };

  const allowed = await resolveUserPageKeys(user.role as SystemRole);
  if (!allowed.has(pageKey)) {
    return { allowed: false, reason: "forbidden", redirectTo: "/dashboard", pageKey };
  }
  return { allowed: true };
}

/**
 * Guard a path under `/_app`. Redirects to login when unauthenticated,
 * or to dashboard when the user's role lacks page access.
 */
export async function guardAppRoute(pathname: string): Promise<void> {
  const result = await evaluateAppRoute(pathname);
  if (result.allowed) return;
  if (result.reason === "forbidden") {
    throw redirect({ to: result.redirectTo, search: { denied: result.pageKey } });
  }
  throw redirect({ to: result.redirectTo, search: { redirect: pathname } });
}
