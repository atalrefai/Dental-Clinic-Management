import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const apptStatus = z.enum(["scheduled", "confirmed", "completed", "cancelled", "no_show"]);

const recurringSchema = z.object({
  frequency: z.enum(["weekly", "biweekly", "monthly"]),
  occurrences: z.number().int().min(2).max(52),
});

const apptSchema = z.object({
  patient_id: z.number(),
  dentist_id: z.number().optional().nullable(),
  chair_id: z.number().optional().nullable(),
  scheduled_at: z.string(),
  duration_min: z.number().default(30),
  reason: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  status: apptStatus.default("scheduled"),
  recurring: recurringSchema.optional(),
});

const rescheduleSchema = z.object({
  id: z.number(),
  scheduled_at: z.string().optional(),
  duration_min: z.number().optional(),
  dentist_id: z.number().optional().nullable(),
  chair_id: z.number().optional().nullable(),
  reason: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const waitlistSchema = z.object({
  patient_id: z.number(),
  dentist_id: z.number().optional().nullable(),
  preferred_date: z.string().optional().nullable(),
  preferred_time_start: z.string().optional().nullable(),
  preferred_time_end: z.string().optional().nullable(),
  duration_min: z.number().default(30),
  reason: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

async function assertNoPatientConflict(
  patientId: number,
  scheduledAt: string,
  durationMin: number,
  excludeId?: number,
) {
  const { q } = await import("../mysql.server");
  const params: unknown[] = [patientId, scheduledAt, durationMin, scheduledAt];
  let sql = `SELECT COUNT(*) as c FROM appointments
    WHERE patient_id = ?
      AND status NOT IN ('cancelled','no_show')
      AND scheduled_at < DATE_ADD(?, INTERVAL ? MINUTE)
      AND DATE_ADD(scheduled_at, INTERVAL duration_min MINUTE) > ?`;
  if (excludeId) {
    sql += " AND id <> ?";
    params.push(excludeId);
  }
  const [row] = await q<{ c: number }>(sql, params);
  if (Number(row?.c ?? 0) > 0) {
    throw new Error("PATIENT_CONFLICT: This patient already has an appointment overlapping this time slot.");
  }
}

async function assertNoDentistConflict(
  dentistId: number,
  scheduledAt: string,
  durationMin: number,
  excludeId?: number,
) {
  const { q } = await import("../mysql.server");
  const { assertDentistAvailable } = await import("../schedule.server");
  await assertDentistAvailable(dentistId, scheduledAt, durationMin);
  const params: unknown[] = [dentistId, scheduledAt, durationMin, scheduledAt];
  let sql = `SELECT COUNT(*) as c FROM appointments
    WHERE dentist_id = ?
      AND status NOT IN ('cancelled','no_show')
      AND scheduled_at < DATE_ADD(?, INTERVAL ? MINUTE)
      AND DATE_ADD(scheduled_at, INTERVAL duration_min MINUTE) > ?`;
  if (excludeId) {
    sql += " AND id <> ?";
    params.push(excludeId);
  }
  const [row] = await q<{ c: number }>(sql, params);
  if (Number(row?.c ?? 0) > 0) {
    throw new Error("APPT_CONFLICT: The selected dentist already has an appointment overlapping this time slot.");
  }
}

async function validateBookingSlot(data: {
  patient_id: number;
  dentist_id?: number | null;
  chair_id?: number | null;
  scheduled_at: string;
  duration_min: number;
  excludeId?: number;
}) {
  const { ensureAppointmentFeatures, assertChairAvailable } = await import("../appointment-features.server");
  await ensureAppointmentFeatures();
  if (data.dentist_id) {
    await assertNoDentistConflict(data.dentist_id, data.scheduled_at, data.duration_min, data.excludeId);
  }
  await assertNoPatientConflict(data.patient_id, data.scheduled_at, data.duration_min, data.excludeId);
  if (data.chair_id) {
    await assertChairAvailable(data.chair_id, data.scheduled_at, data.duration_min, data.excludeId);
  }
}

export const listAppointments = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const { ensureAppointmentFeatures } = await import("../appointment-features.server");
  await requireUser();
  await ensureAppointmentFeatures();
  return q(
    `SELECT a.*, p.full_name AS patient_name, e.full_name AS dentist_name,
            c.name AS chair_name, c.name_ar AS chair_name_ar
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     LEFT JOIN employees e ON e.id = a.dentist_id
     LEFT JOIN treatment_chairs c ON c.id = a.chair_id
     ORDER BY a.scheduled_at DESC LIMIT 500`,
  );
});

export const listTreatmentChairs = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const { ensureAppointmentFeatures } = await import("../appointment-features.server");
  await requireUser();
  await ensureAppointmentFeatures();
  return q<{ id: number; name: string; name_ar: string | null; active: number; sort_order: number }>(
    `SELECT id, name, name_ar, active, sort_order FROM treatment_chairs
     WHERE active = 1 ORDER BY sort_order, name`,
  );
});

export const createAppointment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => apptSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { recurringDates, newRecurringGroupId } = await import("../appointment-features.server");
    assertSameOrigin();
    await requireUser();

    const dates = data.recurring
      ? recurringDates(new Date(data.scheduled_at.replace(" ", "T")), data.recurring)
      : [new Date(data.scheduled_at.replace(" ", "T"))];
    const groupId = data.recurring ? newRecurringGroupId() : null;
    const ids: number[] = [];

    for (const dt of dates) {
      const pad = (n: number) => String(n).padStart(2, "0");
      const scheduledAt = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
      await validateBookingSlot({
        patient_id: data.patient_id,
        dentist_id: data.dentist_id,
        chair_id: data.chair_id,
        scheduled_at: scheduledAt,
        duration_min: data.duration_min,
      });
      const r = await exec(
        `INSERT INTO appointments (patient_id, dentist_id, chair_id, scheduled_at, duration_min, reason, notes, status, recurring_group_id)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [
          data.patient_id, data.dentist_id ?? null, data.chair_id ?? null, scheduledAt, data.duration_min,
          data.reason ?? null, data.notes ?? null, data.status, groupId,
        ],
      );
      ids.push(r.insertId);
      await logAudit("create", "appointment", r.insertId, {
        patient_id: data.patient_id, dentist_id: data.dentist_id, scheduled_at: scheduledAt, recurring_group_id: groupId,
      });
    }

    return { id: ids[0], ids, recurring_group_id: groupId };
  });

export const updateAppointmentStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ id: z.number(), status: apptStatus }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { notifyWaitlistForCancelledSlot } = await import("../appointment-features.server");
    assertSameOrigin();
    await requireUser();
    await exec("UPDATE appointments SET status=? WHERE id=?", [data.status, data.id]);
    await logAudit("status_change", "appointment", data.id, { status: data.status });

    if (data.status === "cancelled") {
      try {
        await notifyWaitlistForCancelledSlot(data.id);
      } catch { /* non-blocking */ }
    }

    try {
      const [row] = await q<any>(
        `SELECT a.scheduled_at, a.reason, p.full_name AS patient_name, p.email AS patient_email,
                e.full_name AS dentist_name
         FROM appointments a JOIN patients p ON p.id=a.patient_id
         LEFT JOIN employees e ON e.id=a.dentist_id WHERE a.id=?`,
        [data.id],
      );
      if (row) {
        const { sendNotification, renderNotificationHtml } = await import("../notify.server");
        await sendNotification({
          subject: `Appointment ${data.status.toUpperCase()} – ${row.patient_name}`,
          html: renderNotificationHtml(`Appointment ${data.status}`, [
            ["Patient", row.patient_name],
            ["When", new Date(row.scheduled_at).toLocaleString()],
            ["Dentist", row.dentist_name],
            ["Reason", row.reason],
            ["New status", data.status],
          ]),
          eventType: "appointment",
          entityId: data.id,
        });
      }
    } catch { /* notifications never block */ }
    return { ok: true };
  });

export const updateAppointment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => rescheduleSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser();

    const [existing] = await q<{
      patient_id: number;
      dentist_id: number | null;
      chair_id: number | null;
      duration_min: number;
      status: string;
      scheduled_at: string;
      reason: string | null;
      notes: string | null;
    }>(
      "SELECT patient_id, dentist_id, chair_id, duration_min, status, scheduled_at, reason, notes FROM appointments WHERE id=?",
      [data.id],
    );
    if (!existing) throw new Error("Appointment not found");

    const dentistId = data.dentist_id !== undefined ? data.dentist_id : existing.dentist_id;
    const chairId = data.chair_id !== undefined ? data.chair_id : existing.chair_id;
    const duration = data.duration_min ?? existing.duration_min ?? 30;
    const reason = data.reason !== undefined ? data.reason : existing.reason;
    const notes = data.notes !== undefined ? data.notes : existing.notes;
    let scheduledAt = data.scheduled_at;
    if (!scheduledAt) {
      const raw = existing.scheduled_at as string | Date;
      if (raw instanceof Date) {
        const pad = (n: number) => String(n).padStart(2, "0");
        scheduledAt = `${raw.getFullYear()}-${pad(raw.getMonth() + 1)}-${pad(raw.getDate())} ${pad(raw.getHours())}:${pad(raw.getMinutes())}:${pad(raw.getSeconds())}`;
      } else {
        scheduledAt = String(raw).replace("T", " ").slice(0, 19);
      }
    }

    await validateBookingSlot({
      patient_id: existing.patient_id,
      dentist_id: dentistId,
      chair_id: chairId,
      scheduled_at: scheduledAt,
      duration_min: duration,
      excludeId: data.id,
    });

    await exec(
      `UPDATE appointments SET scheduled_at=?, duration_min=?, dentist_id=?, chair_id=?, reason=?, notes=? WHERE id=?`,
      [scheduledAt, duration, dentistId ?? null, chairId ?? null, reason ?? null, notes ?? null, data.id],
    );
    await logAudit("update", "appointment", data.id, {
      scheduled_at: scheduledAt, duration_min: duration, dentist_id: dentistId, chair_id: chairId, reason, notes,
    });
    return { ok: true };
  });

export const deleteAppointment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { notifyWaitlistForCancelledSlot } = await import("../appointment-features.server");
    assertSameOrigin();
    await requireUser();
    await notifyWaitlistForCancelledSlot(data.id);
    await exec("DELETE FROM appointments WHERE id=?", [data.id]);
    await logAudit("delete", "appointment", data.id, {});
    return { ok: true };
  });

export const getDentistsAvailability = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    from: z.string().min(8),
    to: z.string().min(8),
  }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { ensureDoctorScheduleTables } = await import("../schema.server");
    const { requireUser } = await import("../auth.server");
    await requireUser();
    await ensureDoctorScheduleTables();
    const schedules = await q<{
      dentist_id: number; day_of_week: number; start_time: string; end_time: string; active: number;
    }>(
      `SELECT dentist_id, day_of_week, start_time, end_time, active
       FROM doctor_schedules WHERE active = 1`,
    );
    const leave = await q<{
      dentist_id: number; start_date: string; end_date: string; reason: string | null;
    }>(
      `SELECT dentist_id, start_date, end_date, reason FROM doctor_leave
       WHERE end_date >= ? AND start_date <= ?`,
      [data.from.slice(0, 10), data.to.slice(0, 10)],
    );
    const employees = await q<{ id: number; status: string }>(
      `SELECT id, status FROM employees`,
    );
    return { schedules, leave, employees };
  });

export const listAppointmentWaitlist = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const { ensureAppointmentFeatures } = await import("../appointment-features.server");
  await requireUser();
  await ensureAppointmentFeatures();
  return q(
    `SELECT w.*, p.full_name AS patient_name, p.phone AS patient_phone,
            e.full_name AS dentist_name
     FROM appointment_waitlist w
     JOIN patients p ON p.id = w.patient_id
     LEFT JOIN employees e ON e.id = w.dentist_id
     WHERE w.status IN ('waiting','offered')
     ORDER BY w.created_at ASC LIMIT 200`,
  );
});

export const addToAppointmentWaitlist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => waitlistSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { ensureAppointmentFeatures } = await import("../appointment-features.server");
    assertSameOrigin();
    await requireUser();
    await ensureAppointmentFeatures();
    const r = await exec(
      `INSERT INTO appointment_waitlist
       (patient_id, dentist_id, preferred_date, preferred_time_start, preferred_time_end, duration_min, reason, notes)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        data.patient_id, data.dentist_id ?? null, data.preferred_date ?? null,
        data.preferred_time_start ?? null, data.preferred_time_end ?? null,
        data.duration_min, data.reason ?? null, data.notes ?? null,
      ],
    );
    await logAudit("create", "appointment_waitlist", r.insertId, { patient_id: data.patient_id });
    return { id: r.insertId };
  });

export const removeFromAppointmentWaitlist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser();
    await exec("UPDATE appointment_waitlist SET status='cancelled' WHERE id=?", [data.id]);
    await logAudit("cancel", "appointment_waitlist", data.id, {});
    return { ok: true };
  });

export const bookFromWaitlist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    waitlist_id: z.number(),
    scheduled_at: z.string(),
    dentist_id: z.number().optional().nullable(),
    chair_id: z.number().optional().nullable(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser();
    const [row] = await q<{
      patient_id: number;
      duration_min: number;
      reason: string | null;
      notes: string | null;
      dentist_id: number | null;
    }>(
      "SELECT patient_id, duration_min, reason, notes, dentist_id FROM appointment_waitlist WHERE id=? AND status IN ('waiting','offered')",
      [data.waitlist_id],
    );
    if (!row) throw new Error("WAITLIST_NOT_FOUND");
    const dentistId = data.dentist_id ?? row.dentist_id;
    await validateBookingSlot({
      patient_id: row.patient_id,
      dentist_id: dentistId,
      chair_id: data.chair_id,
      scheduled_at: data.scheduled_at,
      duration_min: row.duration_min,
    });
    const r = await exec(
      `INSERT INTO appointments (patient_id, dentist_id, chair_id, scheduled_at, duration_min, reason, notes, status)
       VALUES (?,?,?,?,?,?,?, 'scheduled')`,
      [
        row.patient_id, dentistId ?? null, data.chair_id ?? null, data.scheduled_at,
        row.duration_min, row.reason, row.notes,
      ],
    );
    await exec("UPDATE appointment_waitlist SET status='booked' WHERE id=?", [data.waitlist_id]);
    await logAudit("book_from_waitlist", "appointment", r.insertId, { waitlist_id: data.waitlist_id });
    return { id: r.insertId };
  });

export const processAppointmentReminders = createServerFn({ method: "POST" }).handler(async () => {
  const { assertSameOrigin, requireUser } = await import("../auth.server");
  const { ensureAppointmentFeatures, processDueAppointmentReminders } = await import("../appointment-features.server");
  assertSameOrigin();
  await requireUser();
  await ensureAppointmentFeatures();
  return processDueAppointmentReminders();
});
