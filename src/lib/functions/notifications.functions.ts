import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ============================================================
// NOTIFICATIONS (test + delivery log)
// ============================================================
export const sendTestNotifications = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ to: z.string().email().optional().nullable() }).parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const { assertSameOrigin, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const { sendNotification, renderNotificationHtml } = await import("../notify.server");
    const to = data.to || undefined;
    const stamp = new Date().toLocaleString();
    const claim = await sendNotification({
      subject: `[TEST] Claim status change`,
      html: renderNotificationHtml("Test – claim status change", [
        ["Claim #", "CLM-TEST01"],
        ["Patient", "Test Patient"],
        ["Provider", "Test Insurer"],
        ["Previous status", "submitted"],
        ["New status", "approved"],
        ["Timestamp", stamp],
      ]),
      to,
      eventType: "test",
      entityId: "claim-test",
    });
    const appointment = await sendNotification({
      subject: `[TEST] Appointment update`,
      html: renderNotificationHtml("Test – appointment update", [
        ["Patient", "Test Patient"],
        ["When", stamp],
        ["Dentist", "Dr. Test"],
        ["New status", "confirmed"],
      ]),
      to,
      eventType: "test",
      entityId: "appt-test",
    });
    return { claim, appointment };
  });

const SORTABLE_NOTIF_COLUMNS = new Set([
  "id", "created_at", "event_type", "status", "recipient", "subject",
]);

export const listNotifications = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      from: z.string().optional().nullable(),
      to: z.string().optional().nullable(),
      event_type: z.string().optional().nullable(),
      status: z.string().optional().nullable(),
      q: z.string().optional().nullable(),
      page: z.number().int().min(1).default(1),
      page_size: z.number().int().min(1).max(200).default(25),
      sort_by: z.string().default("created_at"),
      sort_dir: z.enum(["asc", "desc"]).default("desc"),
    }).parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { requireUser } = await import("../auth.server");
    await requireUser(["admin"]);

    const sortCol = SORTABLE_NOTIF_COLUMNS.has(data.sort_by) ? data.sort_by : "created_at";
    const sortDir = data.sort_dir === "asc" ? "ASC" : "DESC";
    const offset = (data.page - 1) * data.page_size;
    const search = data.q ? `%${data.q}%` : null;

    const filterParams = [
      data.from || null, data.from || null,
      data.to || null, data.to || null,
      data.event_type || null, data.event_type || null,
      data.status || null, data.status || null,
      search, search, search,
    ];
    const whereSql = `
      WHERE (? IS NULL OR created_at >= ?)
        AND (? IS NULL OR created_at <= DATE_ADD(?, INTERVAL 1 DAY))
        AND (? IS NULL OR event_type = ?)
        AND (? IS NULL OR status = ?)
        AND (? IS NULL OR subject LIKE ? OR recipient LIKE ?)`;

    const rows = await q<any>(
      `SELECT id, event_type, entity_id, subject, recipient, status, reason, created_at
       FROM notification_log
       ${whereSql}
       ORDER BY ${sortCol} ${sortDir}, id DESC
       LIMIT ${data.page_size} OFFSET ${offset}`,
      filterParams,
    );
    const [countRow] = await q<{ c: number }>(
      `SELECT COUNT(*) AS c FROM notification_log ${whereSql}`,
      filterParams,
    );
    const [stats] = await q<any>(
      `SELECT
        SUM(status='sent') AS sent,
        SUM(status='failed') AS failed,
        SUM(status='not_configured') AS not_configured,
        COUNT(*) AS total
       FROM notification_log ${whereSql}`,
      filterParams,
    );
    const configured = !!(process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL_FROM && process.env.NOTIFY_EMAIL_TO);
    return {
      rows, stats, configured,
      total: Number(countRow?.c ?? 0),
      page: data.page, page_size: data.page_size,
      sort_by: sortCol, sort_dir: data.sort_dir,
    };
  });

export const retryNotification = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number().int() }).parse(d))
  .handler(async ({ data }) => {
    const { assertSameOrigin, requireUser, logAudit } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const { q } = await import("../mysql.server");
    const [row] = await q<any>(
      `SELECT id, event_type, entity_id, subject, recipient, status
       FROM notification_log WHERE id = ? LIMIT 1`,
      [data.id],
    );
    if (!row) throw new Error("NOTIF_NOT_FOUND");
    if (row.status === "sent") throw new Error("NOTIF_ALREADY_SENT");

    const { sendNotification, renderNotificationHtml } = await import("../notify.server");
    const html = renderNotificationHtml(`Retry: ${row.subject}`, [
      ["Original notification #", row.id],
      ["Event", row.event_type],
      ["Entity", row.entity_id ?? "—"],
      ["Retried at", new Date().toLocaleString()],
    ]);
    const result = await sendNotification({
      subject: `[RETRY] ${row.subject}`,
      html,
      to: row.recipient || undefined,
      eventType: row.event_type,
      entityId: row.entity_id,
    });
    await logAudit("retry", "notification", row.id, {
      sent: result.sent, reason: result.reason ?? null,
    });
    return result;
  });
