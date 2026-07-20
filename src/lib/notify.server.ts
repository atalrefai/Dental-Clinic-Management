// Server-only email notification helper.
// Uses Resend HTTP API when RESEND_API_KEY is configured; otherwise a no-op
// that still records the intent in the notification_log table so admins
// can see which alerts would have fired. Never throws.
//
// Env:
//   RESEND_API_KEY    – Resend API key (secret)
//   NOTIFY_EMAIL_FROM – verified sender, e.g. "DCMS <alerts@clinic.com>"
//   NOTIFY_EMAIL_TO   – default recipient (comma-separated allowed)

import { exec } from "./mysql.server";

export interface NotifyPayload {
  subject: string;
  html: string;
  to?: string | string[];
  // Free-form metadata so /notifications can filter by event type / entity.
  eventType?: string;   // "claim" | "appointment" | "test" | …
  entityId?: string | number | null;
}

export interface NotifyResult { sent: boolean; reason?: string; recipient?: string | null }

async function logAttempt(
  eventType: string,
  entityId: string | number | null | undefined,
  subject: string,
  recipient: string | null,
  status: "sent" | "failed" | "not_configured",
  reason: string | null,
): Promise<void> {
  try {
    await exec(
      `INSERT INTO notification_log (event_type, entity_id, subject, recipient, status, reason)
       VALUES (?,?,?,?,?,?)`,
      [
        eventType,
        entityId != null ? String(entityId) : null,
        subject.slice(0, 250),
        recipient ? recipient.slice(0, 250) : null,
        status,
        reason ? reason.slice(0, 250) : null,
      ],
    );
  } catch { /* logging failures must not break flow */ }
}

export async function sendNotification(payload: NotifyPayload): Promise<NotifyResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFY_EMAIL_FROM;
  const defaultTo = process.env.NOTIFY_EMAIL_TO;
  const to = payload.to ?? defaultTo;
  const eventType = payload.eventType ?? "generic";
  const entityId = payload.entityId ?? null;
  const recipientStr = Array.isArray(to) ? to.join(", ") : (to ?? null);

  if (!apiKey || !from || !to) {
    const missing = [!apiKey && "RESEND_API_KEY", !from && "NOTIFY_EMAIL_FROM", !to && "NOTIFY_EMAIL_TO"]
      .filter(Boolean).join(", ");
    await logAttempt(eventType, entityId, payload.subject, recipientStr, "not_configured", `missing: ${missing}`);
    return { sent: false, reason: "email_not_configured", recipient: recipientStr };
  }

  const recipients = Array.isArray(to) ? to : String(to).split(",").map((s) => s.trim()).filter(Boolean);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from, to: recipients, subject: payload.subject, html: payload.html }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      const reason = `resend_${res.status}${body ? `: ${body.slice(0, 120)}` : ""}`;
      await logAttempt(eventType, entityId, payload.subject, recipients.join(", "), "failed", reason);
      return { sent: false, reason, recipient: recipients.join(", ") };
    }
    await logAttempt(eventType, entityId, payload.subject, recipients.join(", "), "sent", null);
    return { sent: true, recipient: recipients.join(", ") };
  } catch (e) {
    const reason = (e as Error).message;
    await logAttempt(eventType, entityId, payload.subject, recipients.join(", "), "failed", reason);
    return { sent: false, reason, recipient: recipients.join(", ") };
  }
}

export function renderNotificationHtml(title: string, lines: Array<[string, string | number | null | undefined]>): string {
  const rows = lines
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px;color:#64748b;font-size:13px">${escapeHtml(k)}</td>` +
        `<td style="padding:6px 12px;font-weight:600;color:#0f172a;font-size:14px">${escapeHtml(String(v))}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="font-family:system-ui,Segoe UI,Arial,sans-serif;background:#f8fafc;padding:24px;margin:0">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
    <div style="padding:20px 24px;background:#0ea5e9;color:#ffffff;font-weight:700;font-size:16px">${escapeHtml(title)}</div>
    <table style="width:100%;border-collapse:collapse">${rows}</table>
    <div style="padding:14px 24px;color:#94a3b8;font-size:12px;border-top:1px solid #e2e8f0">Dental Clinic Management System</div>
  </div></body></html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
