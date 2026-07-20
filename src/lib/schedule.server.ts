// Server-only helpers for dentist weekly hours and leave.
import { q } from "./mysql.server";
import { ensureDoctorScheduleTables } from "./schema.server";

export type DentistAvailability =
  | { ok: true }
  | { ok: false; reason: "on_leave" | "no_schedule" | "outside_hours" | "inactive" };

function parseMysqlDateTime(raw: string | Date): Date {
  if (raw instanceof Date) return raw;
  const s = String(raw).trim().replace("T", " ").slice(0, 19);
  const [datePart, timePart = "00:00:00"] = s.split(" ");
  const [y, m, d] = datePart.split("-").map(Number);
  const [hh, mm, ss] = timePart.split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0);
}

function toDateStr(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toMinutes(time: string) {
  const [h, m] = String(time).slice(0, 5).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Check whether a dentist can take an appointment at the given datetime. */
export async function checkDentistAvailability(
  dentistId: number,
  scheduledAt: string | Date,
  durationMin: number,
): Promise<DentistAvailability> {
  await ensureDoctorScheduleTables();

  const [emp] = await q<{ status: string }>(
    "SELECT status FROM employees WHERE id=?",
    [dentistId],
  );
  if (!emp) return { ok: false, reason: "inactive" };
  if (emp.status === "terminated") return { ok: false, reason: "inactive" };

  const start = parseMysqlDateTime(scheduledAt);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const dateStr = toDateStr(start);
  const startMin = start.getHours() * 60 + start.getMinutes();
  const endMin = end.getHours() * 60 + end.getMinutes() + (end.getSeconds() > 0 ? 1 : 0);

  const [leave] = await q<{ c: number }>(
    `SELECT COUNT(*) AS c FROM doctor_leave
     WHERE dentist_id = ?
       AND start_date <= ?
       AND end_date >= ?`,
    [dentistId, dateStr, dateStr],
  );
  if (Number(leave?.c ?? 0) > 0) return { ok: false, reason: "on_leave" };

  if (emp.status === "on_leave") return { ok: false, reason: "on_leave" };

  const schedules = await q<{ day_of_week: number; start_time: string; end_time: string }>(
    `SELECT day_of_week, start_time, end_time FROM doctor_schedules
     WHERE dentist_id = ? AND active = 1`,
    [dentistId],
  );

  // No weekly template configured → allow (backward compatible), leave already checked.
  if (schedules.length === 0) return { ok: true };

  const dow = start.getDay(); // 0=Sun .. 6=Sat
  const dayRow = schedules.find((s) => Number(s.day_of_week) === dow);
  if (!dayRow) return { ok: false, reason: "no_schedule" };

  const workStart = toMinutes(String(dayRow.start_time));
  const workEnd = toMinutes(String(dayRow.end_time));
  if (startMin < workStart || endMin > workEnd) {
    return { ok: false, reason: "outside_hours" };
  }
  return { ok: true };
}

export async function assertDentistAvailable(
  dentistId: number,
  scheduledAt: string | Date,
  durationMin: number,
) {
  const result = await checkDentistAvailability(dentistId, scheduledAt, durationMin);
  if (result.ok) return;
  if (result.reason === "on_leave") {
    throw new Error("DENTIST_ON_LEAVE: The selected dentist is on leave for this date.");
  }
  if (result.reason === "outside_hours") {
    throw new Error("DENTIST_OUTSIDE_HOURS: The selected time is outside the dentist's working hours.");
  }
  if (result.reason === "inactive") {
    throw new Error("DENTIST_INACTIVE: The selected dentist is not available.");
  }
  throw new Error("DENTIST_NO_SCHEDULE: The selected dentist has no working schedule for this day.");
}
