// Server-side CSV export for the audit log. Streams a text/csv response
// so large filtered result sets download reliably from the browser.
// Auth: same admin cookie used by the app. Same-origin required.
import { createFileRoute } from "@tanstack/react-router";
import { getCookie, getRequest } from "@tanstack/react-start/server";

function esc(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const Route = createFileRoute("/api/audit/export")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Same-origin guard (defense in depth; browser download links carry Referer).
        const req = getRequest();
        const host = req.headers.get("host");
        const origin = req.headers.get("origin");
        const referer = req.headers.get("referer");
        if (host) {
          const expected = `//${host}`;
          const ok = (origin && origin.endsWith(expected)) || (referer && referer.includes(expected));
          if (!ok) return new Response("Forbidden", { status: 403 });
        }

        // Session check — admin only.
        const sid = getCookie("dcms_sid");
        if (!sid) return new Response("Unauthorized", { status: 401 });
        const { q } = await import("@/lib/mysql.server");
        const authRows = await q<{ role: string }>(
          `SELECT u.role FROM sessions s JOIN users u ON u.id = s.user_id
           WHERE s.id = ? AND s.expires_at > NOW() AND u.active = 1 LIMIT 1`,
          [sid],
        );
        if (!authRows[0]) return new Response("Unauthorized", { status: 401 });
        if (authRows[0].role !== "admin") return new Response("Forbidden", { status: 403 });

        const url = new URL(request.url);
        const from = url.searchParams.get("from") || null;
        const to = url.searchParams.get("to") || null;
        const entity = url.searchParams.get("entity") || null;
        const action = url.searchParams.get("action") || null;
        const limit = Math.min(100_000, Math.max(1, Number(url.searchParams.get("limit") || "10000")));

        const rows = await q<any>(
          `SELECT id, created_at, user_id, username, action, entity, entity_id, ip, meta
           FROM audit_logs
           WHERE (? IS NULL OR created_at >= ?)
             AND (? IS NULL OR created_at <= DATE_ADD(?, INTERVAL 1 DAY))
             AND (? IS NULL OR entity = ?)
             AND (? IS NULL OR action = ?)
           ORDER BY id DESC LIMIT ?`,
          [from, from, to, to, entity, entity, action, action, limit],
        );

        const header = ["ID","Timestamp","UserID","User","Action","Entity","EntityID","IP","Meta"];
        const body = rows.map((r) => [
          r.id, r.created_at, r.user_id ?? "", r.username ?? "",
          r.action, r.entity, r.entity_id ?? "", r.ip ?? "",
          typeof r.meta === "string" ? r.meta : (r.meta ? JSON.stringify(r.meta) : ""),
        ]);
        const csv = [header, ...body].map((row) => row.map(esc).join(",")).join("\n");

        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
        const tag = [entity, action, from, to].filter(Boolean).join("_") || "all";
        return new Response(csv, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="audit_${tag}_${stamp}.csv"`,
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
