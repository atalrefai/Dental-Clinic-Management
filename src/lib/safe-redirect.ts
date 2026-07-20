/** Reject protocol-relative and external open redirects. */
export function isSafeRedirectPath(path: string | undefined | null): path is string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return false;
  if (path.includes("\\") || path.includes("\0")) return false;
  try {
    const u = new URL(path, "http://local");
    return u.pathname === path || u.pathname + u.search === path;
  } catch {
    return false;
  }
}
