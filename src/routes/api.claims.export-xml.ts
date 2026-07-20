// Server-side XML export for DOH Shafafiya insurance claims (Abu Dhabi).
import { createFileRoute } from "@tanstack/react-router";
import { getCookie, getRequest } from "@tanstack/react-start/server";

export const Route = createFileRoute("/api/claims/export-xml")({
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
        if (!["admin", "accountant", "receptionist"].includes(authRows[0].role)) {
          return new Response("Forbidden", { status: 403 });
        }

        const url = new URL(request.url);
        const idsParam = url.searchParams.get("ids") || url.searchParams.get("id") || "";
        const ids = idsParam.split(",").map((s) => Number(s.trim())).filter((n) => n > 0);
        if (!ids.length) return new Response("Missing claim id(s)", { status: 400 });

        try {
          const { exportClaimDohXml } = await import("@/lib/claims/doh-export.server");
          const result = await exportClaimDohXml(ids);
          if (!result.ok || !result.xml) {
            const errText = result.errors
              .map((e) => `${e.claimNo}: ${e.issues.map((i) => i.message).join("; ")}`)
              .join("\n");
            return new Response(errText || "Export validation failed", {
              status: 422,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            });
          }

          return new Response(result.xml, {
          status: 200,
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            "Content-Disposition": `attachment; filename="${result.filename}"`,
            "Cache-Control": "no-store",
          },
        });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Export failed";
          return new Response(msg, { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        }
      },
    },
  },
});
