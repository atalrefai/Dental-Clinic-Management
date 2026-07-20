// Server-side CSV export for the notification delivery log.
// Applies the same filters the /notifications page uses. Admin-only.
import { createFileRoute } from "@tanstack/react-router";
import { getCookie, getRequest } from "@tanstack/react-start/server";

function esc(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const SORTABLE = new Set(["id", "created_at", "event_type", "status", "recipient", "subject"]);

export const Route = createFileRoute("/api/notifications/export")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const req = getRequest();
        const host = req.headers.get("host");
        const origin = req.headers.get("origin");
        const referer = req.headers.get("referer");
        if (host) {
          const expected = `//${host}`;
          const ok = (origin && origin.endsWith(expected)) || (referer && referer.includes(expected));
          if (!ok) return new Response("Forbidden", { status: 403 });
        }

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
        const eventType = url.searchParams.get("event_type") || null;
        const status = url.searchParams.get("status") || null;
        const qStr = url.searchParams.get("q") || null;
        const sortByRaw = url.searchParams.get("sort_by") || "created_at";
        const sortBy = SORTABLE.has(sortByRaw) ? sortByRaw : "created_at";
        const sortDir = url.searchParams.get("sort_dir") === "asc" ? "ASC" : "DESC";
        const limit = Math.min(100_000, Math.max(1, Number(url.searchParams.get("limit") || "10000")));
        const search = qStr ? `%${qStr}%` : null;

        const rows = await q<any>(
          `SELECT id, created_at, event_type, entity_id, subject, recipient, status, reason
           FROM notification_log
           WHERE (? IS NULL OR created_at >= ?)
             AND (? IS NULL OR created_at <= DATE_ADD(?, INTERVAL 1 DAY))
             AND (? IS NULL OR event_type = ?)
             AND (? IS NULL OR status = ?)
             AND (? IS NULL OR subject LIKE ? OR recipient LIKE ?)
           ORDER BY ${sortBy} ${sortDir}, id DESC
           LIMIT ?`,
          [from, from, to, to, eventType, eventType, status, status, search, search, search, limit],
        );

        const header = ["ID","Timestamp","Event","EntityID","Subject","Recipient","Status","Reason"];
        const body = rows.map((r) => [
          r.id, r.created_at, r.event_type, r.entity_id ?? "",
          r.subject, r.recipient ?? "", r.status, r.reason ?? "",
        ]);
        const csv = [header, ...body].map((row) => row.map(esc).join(",")).join("\n");

        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
        const tag = [eventType, status, from, to].filter(Boolean).join("_") || "all";
        return new Response(csv, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="notifications_${tag}_${stamp}.csv"`,
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
