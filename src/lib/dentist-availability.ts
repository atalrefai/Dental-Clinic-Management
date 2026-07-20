/** Client-side dentist availability helpers (mirrors schedule.server.ts rules). */

export type AvailSchedule = {
  dentist_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  active: number;
};

export type AvailLeave = {
  dentist_id: number;
  start_date: string;
  end_date: string;
  reason?: string | null;
};

export type AvailEmployee = {
  id: number;
  status: string;
};

export type AvailabilityBundle = {
  schedules: AvailSchedule[];
  leave: AvailLeave[];
  employees: AvailEmployee[];
};

function dateStr(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toMinutes(time: string) {
  const [h, m] = String(time).slice(0, 5).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export type SlotBlockReason = "on_leave" | "no_schedule" | "outside_hours" | "inactive" | null;

export function getSlotBlockReason(
  dentistId: number,
  when: Date,
  durationMin: number,
  data: AvailabilityBundle | null | undefined,
): SlotBlockReason {
  if (!data) return null;

  const emp = data.employees.find((e) => e.id === dentistId);
  if (emp?.status === "terminated") return "inactive";
  if (emp?.status === "on_leave") return "on_leave";

  const day = dateStr(when);
  const onLeave = data.leave.some((l) => {
    if (l.dentist_id !== dentistId) return false;
    const a = String(l.start_date).slice(0, 10);
    const b = String(l.end_date).slice(0, 10);
    return day >= a && day <= b;
  });
  if (onLeave) return "on_leave";

  const dentistSchedules = data.schedules.filter(
    (s) => s.dentist_id === dentistId && Number(s.active) !== 0,
  );
  // No weekly template → open (leave already checked).
  if (dentistSchedules.length === 0) return null;

  const row = dentistSchedules.find((s) => Number(s.day_of_week) === when.getDay());
  if (!row) return "no_schedule";

  const startMin = when.getHours() * 60 + when.getMinutes();
  const endMin = startMin + durationMin;
  const workStart = toMinutes(String(row.start_time));
  const workEnd = toMinutes(String(row.end_time));
  if (startMin < workStart || endMin > workEnd) return "outside_hours";
  return null;
}

export function isDentistDayBlocked(
  dentistId: number,
  day: Date,
  data: AvailabilityBundle | null | undefined,
): SlotBlockReason {
  if (!data) return null;
  const emp = data.employees.find((e) => e.id === dentistId);
  if (emp?.status === "terminated") return "inactive";
  if (emp?.status === "on_leave") return "on_leave";

  const dayS = dateStr(day);
  const onLeave = data.leave.some((l) => {
    if (l.dentist_id !== dentistId) return false;
    const a = String(l.start_date).slice(0, 10);
    const b = String(l.end_date).slice(0, 10);
    return dayS >= a && dayS <= b;
  });
  if (onLeave) return "on_leave";

  const dentistSchedules = data.schedules.filter(
    (s) => s.dentist_id === dentistId && Number(s.active) !== 0,
  );
  if (dentistSchedules.length === 0) return null;
  const row = dentistSchedules.find((s) => Number(s.day_of_week) === day.getDay());
  return row ? null : "no_schedule";
}

export function blockReasonLabel(reason: SlotBlockReason, t: (k: string) => string) {
  if (reason === "on_leave") return t("dentist_on_leave");
  if (reason === "no_schedule") return t("dentist_no_schedule");
  if (reason === "outside_hours") return t("dentist_outside_hours");
  if (reason === "inactive") return t("dentist_inactive");
  return t("slot_unavailable");
}
