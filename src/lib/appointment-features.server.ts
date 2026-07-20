// Server-only appointment feature schema + shared booking helpers.
import { randomUUID } from "node:crypto";
import { exec, q } from "./mysql.server";

let ready = false;

export async function ensureAppointmentFeatures() {
  if (ready) return;

  await exec(`CREATE TABLE IF NOT EXISTS treatment_chairs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    name_ar VARCHAR(80) NULL,
    active TINYINT(1) DEFAULT 1,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_chair_active (active)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await exec(`CREATE TABLE IF NOT EXISTS appointment_waitlist (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_id INT NOT NULL,
    dentist_id INT NULL,
    preferred_date DATE NULL,
    preferred_time_start TIME NULL,
    preferred_time_end TIME NULL,
    duration_min INT DEFAULT 30,
    reason VARCHAR(200) NULL,
    notes TEXT NULL,
    status ENUM('waiting','offered','booked','expired','cancelled') DEFAULT 'waiting',
    offered_slot_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wl_status (status),
    INDEX idx_wl_date (preferred_date),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
    FOREIGN KEY (dentist_id) REFERENCES employees(id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const apptCols = await q<{ COLUMN_NAME: string }>(
    `SELECT COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments'`,
  );
  const have = new Set(apptCols.map((c) => c.COLUMN_NAME.toLowerCase()));
  const adds: Array<[string, string]> = [
    ["chair_id", "INT NULL"],
    ["recurring_group_id", "VARCHAR(36) NULL"],
    ["reminder_24h_sent", "TINYINT(1) DEFAULT 0"],
    ["reminder_2h_sent", "TINYINT(1) DEFAULT 0"],
  ];
  for (const [name, def] of adds) {
    if (!have.has(name)) await exec(`ALTER TABLE appointments ADD COLUMN ${name} ${def}`);
  }

  const [{ c: chairCount }] = await q<{ c: number }>("SELECT COUNT(*) as c FROM treatment_chairs");
  if (Number(chairCount) === 0) {
    await exec(
      `INSERT INTO treatment_chairs (name, name_ar, sort_order) VALUES
       ('Chair 1','كرسي 1',1),('Chair 2','كرسي 2',2),('Chair 3','كرسي 3',3),('Chair 4','كرسي 4',4)`,
    );
  }

  ready = true;
}

export async function assertChairAvailable(
  chairId: number,
  scheduledAt: string,
  durationMin: number,
  excludeId?: number,
): Promise<void> {
  const params: unknown[] = [chairId, scheduledAt, durationMin, scheduledAt];
  let sql = `SELECT COUNT(*) as c FROM appointments
    WHERE chair_id = ?
      AND status NOT IN ('cancelled','no_show')
      AND scheduled_at < DATE_ADD(?, INTERVAL ? MINUTE)
      AND DATE_ADD(scheduled_at, INTERVAL duration_min MINUTE) > ?`;
  if (excludeId) {
    sql += " AND id <> ?";
    params.push(excludeId);
  }
  const [row] = await q<{ c: number }>(sql, params);
  if (Number(row?.c ?? 0) > 0) {
    throw new Error("CHAIR_CONFLICT: This treatment chair is already booked for the selected time.");
  }
}

export type RecurringSpec = {
  frequency: "weekly" | "biweekly" | "monthly";
  occurrences: number;
};

export function recurringDates(
  start: Date,
  spec: RecurringSpec,
): Date[] {
  const dates: Date[] = [new Date(start)];
  let current = new Date(start);
  for (let i = 1; i < spec.occurrences; i++) {
    if (spec.frequency === "weekly") {
      current = new Date(current.getTime() + 7 * 24 * 60 * 60 * 1000);
    } else if (spec.frequency === "biweekly") {
      current = new Date(current.getTime() + 14 * 24 * 60 * 60 * 1000);
    } else {
      current = new Date(current);
      current.setMonth(current.getMonth() + 1);
    }
    dates.push(new Date(current));
  }
  return dates;
}

export function newRecurringGroupId(): string {
  return randomUUID();
}

/** Notify staff when a cancelled slot may fit waitlist patients. */
export async function notifyWaitlistForCancelledSlot(apptId: number): Promise<number> {
  const [appt] = await q<{
    scheduled_at: string;
    duration_min: number;
    dentist_id: number | null;
    patient_name: string;
  }>(
    `SELECT a.scheduled_at, a.duration_min, a.dentist_id, p.full_name AS patient_name
     FROM appointments a JOIN patients p ON p.id = a.patient_id WHERE a.id=?`,
    [apptId],
  );
  if (!appt) return 0;

  const slotDate = String(appt.scheduled_at).slice(0, 10);
  const matches = await q<{ id: number; patient_name: string }>(
    `SELECT w.id, p.full_name AS patient_name
     FROM appointment_waitlist w
     JOIN patients p ON p.id = w.patient_id
     WHERE w.status = 'waiting'
       AND (w.dentist_id IS NULL OR w.dentist_id = ?)
       AND (w.preferred_date IS NULL OR w.preferred_date = ?)
     ORDER BY w.created_at ASC LIMIT 10`,
    [appt.dentist_id, slotDate],
  );

  if (!matches.length) return 0;

  const { sendNotification, renderNotificationHtml } = await import("./notify.server");
  await sendNotification({
    subject: `Waitlist opportunity – slot opened ${slotDate}`,
    html: renderNotificationHtml("Appointment cancelled – waitlist patients", [
      ["Cancelled patient", appt.patient_name],
      ["Slot", new Date(appt.scheduled_at).toLocaleString()],
      ["Waitlist matches", matches.map((m) => m.patient_name).join(", ")],
      ["Action", "Review waitlist and book patients into the freed slot"],
    ]),
    eventType: "waitlist",
    entityId: apptId,
  });

  for (const m of matches) {
    await exec(
      `UPDATE appointment_waitlist SET status='offered', offered_slot_at=? WHERE id=?`,
      [appt.scheduled_at, m.id],
    );
  }
  return matches.length;
}

export async function processDueAppointmentReminders(): Promise<{ sent24: number; sent2: number }> {
  let sent24 = 0;
  let sent2 = 0;
  const { sendNotification, renderNotificationHtml } = await import("./notify.server");

  const due24 = await q<any>(
    `SELECT a.id, a.scheduled_at, a.reason, p.full_name AS patient_name, p.email AS patient_email,
            e.full_name AS dentist_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     LEFT JOIN employees e ON e.id = a.dentist_id
     WHERE a.status IN ('scheduled','confirmed')
       AND a.reminder_24h_sent = 0
       AND a.scheduled_at BETWEEN DATE_ADD(NOW(), INTERVAL 23 HOUR) AND DATE_ADD(NOW(), INTERVAL 25 HOUR)`,
  );

  for (const row of due24) {
    await sendNotification({
      subject: `Reminder: appointment tomorrow – ${row.patient_name}`,
      html: renderNotificationHtml("Appointment reminder (24 hours)", [
        ["Patient", row.patient_name],
        ["When", new Date(row.scheduled_at).toLocaleString()],
        ["Dentist", row.dentist_name ?? "—"],
        ["Reason", row.reason ?? "—"],
      ]),
      to: row.patient_email || undefined,
      eventType: "appointment_reminder",
      entityId: row.id,
    });
    await exec("UPDATE appointments SET reminder_24h_sent=1 WHERE id=?", [row.id]);
    sent24++;
  }

  const due2 = await q<any>(
    `SELECT a.id, a.scheduled_at, a.reason, p.full_name AS patient_name, p.email AS patient_email,
            e.full_name AS dentist_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     LEFT JOIN employees e ON e.id = a.dentist_id
     WHERE a.status IN ('scheduled','confirmed')
       AND a.reminder_2h_sent = 0
       AND a.scheduled_at BETWEEN DATE_ADD(NOW(), INTERVAL 90 MINUTE) AND DATE_ADD(NOW(), INTERVAL 150 MINUTE)`,
  );

  for (const row of due2) {
    await sendNotification({
      subject: `Reminder: appointment in 2 hours – ${row.patient_name}`,
      html: renderNotificationHtml("Appointment reminder (2 hours)", [
        ["Patient", row.patient_name],
        ["When", new Date(row.scheduled_at).toLocaleString()],
        ["Dentist", row.dentist_name ?? "—"],
      ]),
      to: row.patient_email || undefined,
      eventType: "appointment_reminder",
      entityId: row.id,
    });
    await exec("UPDATE appointments SET reminder_2h_sent=1 WHERE id=?", [row.id]);
    sent2++;
  }

  return { sent24, sent2 };
}
