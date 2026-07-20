import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  createDoctorLeave,
  deleteDoctorLeave,
  listDoctorLeave,
  listDoctorSchedules,
  listEmployees,
  setDoctorWeekSchedule,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, PageHeader, Select,
  SidePanel, Table, Textarea,
} from "@/components/ui-kit";
import {
  addDays, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth,
  isToday, startOfMonth, startOfWeek,
} from "date-fns";
import { ar, enGB } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/doctors-schedule")({ component: Page });

type Dentist = { id: number; full_name: string; role: string; status: string };
type ScheduleRow = {
  id: number;
  dentist_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  active: number;
  dentist_name?: string;
};
type LeaveRow = {
  id: number;
  dentist_id: number;
  start_date: string;
  end_date: string;
  reason: string | null;
  dentist_name?: string;
};

type ViewMode = "week" | "month";

const DEFAULT_START = "08:00";
const DEFAULT_END = "20:00";
const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

function timeInput(v: string) {
  return String(v).slice(0, 5);
}

function dateInput(v: string) {
  return String(v).slice(0, 10);
}

function isDentistRole(role: string) {
  return /dentist|doctor|طبيب|أسنان/i.test(role || "");
}

function Page() {
  const { t, lang } = useI18n();
  const locale = lang === "ar" ? ar : enGB;
  const qc = useQueryClient();

  const listEmp = useServerFn(listEmployees);
  const listSched = useServerFn(listDoctorSchedules);
  const listLeave = useServerFn(listDoctorLeave);
  const setWeek = useServerFn(setDoctorWeekSchedule);
  const createLeave = useServerFn(createDoctorLeave);
  const removeLeave = useServerFn(deleteDoctorLeave);

  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [anchor, setAnchor] = useState(() => new Date());
  const [selectedDentistId, setSelectedDentistId] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [deleteLeaveId, setDeleteLeaveId] = useState<number | null>(null);

  // Editable week hours: index 0-6
  const [dayEnabled, setDayEnabled] = useState<boolean[]>(() => Array(7).fill(false));
  const [dayStart, setDayStart] = useState<string[]>(() => Array(7).fill(DEFAULT_START));
  const [dayEnd, setDayEnd] = useState<string[]>(() => Array(7).fill(DEFAULT_END));

  const [leaveDentistId, setLeaveDentistId] = useState("");
  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [leaveReason, setLeaveReason] = useState("");

  const { data: employees } = useQuery({ queryKey: ["employees"], queryFn: () => listEmp() });
  const { data: schedules } = useQuery({ queryKey: ["doctor-schedules"], queryFn: () => listSched() });
  const { data: leaveRows } = useQuery({ queryKey: ["doctor-leave"], queryFn: () => listLeave() });

  const dentists = useMemo(() => {
    const list = (employees ?? []) as Dentist[];
    const matched = list.filter((e) => isDentistRole(e.role) && e.status !== "terminated");
    return (matched.length > 0 ? matched : list.filter((e) => e.status !== "terminated"))
      .slice()
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }, [employees]);

  const scheduleList = (schedules ?? []) as ScheduleRow[];
  const leaveList = (leaveRows ?? []) as LeaveRow[];

  const schedulesByDentist = useMemo(() => {
    const map = new Map<number, ScheduleRow[]>();
    for (const s of scheduleList) {
      const list = map.get(s.dentist_id) ?? [];
      list.push(s);
      map.set(s.dentist_id, list);
    }
    return map;
  }, [scheduleList]);

  const weekStart = startOfWeek(anchor, { weekStartsOn: 1 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: endOfWeek(anchor, { weekStartsOn: 1 }) });
  const monthStart = startOfMonth(anchor);
  const monthGridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const monthGridEnd = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
  const monthDays = eachDayOfInterval({ start: monthGridStart, end: monthGridEnd });

  const setWeekMut = useMutation({
    mutationFn: (d: {
      dentist_id: number;
      days: Array<{ day_of_week: number; start_time: string; end_time: string; active: boolean }>;
    }) => setWeek({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["doctor-schedules"] });
      qc.invalidateQueries({ queryKey: ["dentists-availability"] });
      setEditOpen(false);
      toast.success(t("schedule_saved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const createLeaveMut = useMutation({
    mutationFn: (d: { dentist_id: number; start_date: string; end_date: string; reason: string | null }) =>
      createLeave({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["doctor-leave"] });
      qc.invalidateQueries({ queryKey: ["dentists-availability"] });
      setLeaveOpen(false);
      setLeaveReason("");
      toast.success(t("leave_saved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteLeaveMut = useMutation({
    mutationFn: (id: number) => removeLeave({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["doctor-leave"] });
      qc.invalidateQueries({ queryKey: ["dentists-availability"] });
      setDeleteLeaveId(null);
      toast.success(t("leave_deleted"));
    },
  });

  function openEdit(dentistId: number) {
    setSelectedDentistId(dentistId);
    const rows = schedulesByDentist.get(dentistId) ?? [];
    const enabled = Array(7).fill(false) as boolean[];
    const starts = Array(7).fill(DEFAULT_START) as string[];
    const ends = Array(7).fill(DEFAULT_END) as string[];
    for (const r of rows) {
      const d = Number(r.day_of_week);
      if (d < 0 || d > 6) continue;
      enabled[d] = Number(r.active) !== 0;
      starts[d] = timeInput(String(r.start_time));
      ends[d] = timeInput(String(r.end_time));
    }
    // Sensible default: Mon–Fri if nothing configured yet
    if (rows.length === 0) {
      for (let i = 1; i <= 5; i++) enabled[i] = true;
    }
    setDayEnabled(enabled);
    setDayStart(starts);
    setDayEnd(ends);
    setEditOpen(true);
  }

  function saveWeek() {
    if (!selectedDentistId) return;
    const days = WEEKDAY_KEYS.map((_, i) => ({
      day_of_week: i,
      start_time: dayStart[i],
      end_time: dayEnd[i],
      active: dayEnabled[i],
    }));
    setWeekMut.mutate({ dentist_id: selectedDentistId, days });
  }

  function applyPreset(kind: "weekdays" | "all" | "clear") {
    const enabled = Array(7).fill(false) as boolean[];
    if (kind === "weekdays") for (let i = 1; i <= 5; i++) enabled[i] = true;
    if (kind === "all") enabled.fill(true);
    setDayEnabled(enabled);
    setDayStart(Array(7).fill(DEFAULT_START));
    setDayEnd(Array(7).fill(DEFAULT_END));
  }

  function dayStatus(dentistId: number, day: Date): "working" | "off" | "leave" | "unset" {
    const dateStr = format(day, "yyyy-MM-dd");
    const onLeave = leaveList.some((l) => {
      if (l.dentist_id !== dentistId) return false;
      const a = dateInput(l.start_date);
      const b = dateInput(l.end_date);
      return dateStr >= a && dateStr <= b;
    });
    if (onLeave) return "leave";
    const dentist = dentists.find((d) => d.id === dentistId);
    if (dentist?.status === "on_leave") return "leave";
    const rows = schedulesByDentist.get(dentistId) ?? [];
    if (rows.length === 0) return "unset";
    const row = rows.find((r) => Number(r.day_of_week) === day.getDay() && Number(r.active) !== 0);
    return row ? "working" : "off";
  }

  function hoursLabel(dentistId: number, day: Date) {
    const rows = schedulesByDentist.get(dentistId) ?? [];
    const row = rows.find((r) => Number(r.day_of_week) === day.getDay() && Number(r.active) !== 0);
    if (!row) return null;
    return `${timeInput(String(row.start_time))}–${timeInput(String(row.end_time))}`;
  }

  const selectedDentist = dentists.find((d) => d.id === selectedDentistId);
  const upcomingLeave = leaveList
    .filter((l) => dateInput(l.end_date) >= format(new Date(), "yyyy-MM-dd"))
    .slice(0, 40);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("doctors_schedule")}
        action={
          <Button type="button" onClick={() => {
            setLeaveDentistId(dentists[0] ? String(dentists[0].id) : "");
            setLeaveStart(format(new Date(), "yyyy-MM-dd"));
            setLeaveEnd(format(new Date(), "yyyy-MM-dd"));
            setLeaveReason("");
            setLeaveOpen(true);
          }}>
            <Plus size={16} />
            {t("add_leave")}
          </Button>
        }
      />
      <p className="text-sm text-muted-foreground -mt-3">{t("doctors_schedule_hint")}</p>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border p-0.5 bg-muted/30">
          <button
            type="button"
            className={`px-3 py-1.5 text-sm rounded-md ${viewMode === "week" ? "bg-card shadow-sm font-medium" : "text-muted-foreground"}`}
            onClick={() => setViewMode("week")}
          >
            {t("weekly_view")}
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 text-sm rounded-md ${viewMode === "month" ? "bg-card shadow-sm font-medium" : "text-muted-foreground"}`}
            onClick={() => setViewMode("month")}
          >
            {t("monthly_view")}
          </button>
        </div>
        <div className="flex items-center gap-1 ms-auto">
          <Button
            type="button"
            variant="secondary"
            className="!h-8 !px-2"
            onClick={() => setAnchor((d) => viewMode === "month" ? new Date(d.getFullYear(), d.getMonth() - 1, 1) : addDays(d, -7))}
          >
            <ChevronLeft size={16} />
          </Button>
          <Button type="button" variant="secondary" className="!h-8" onClick={() => setAnchor(new Date())}>
            {t("today")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="!h-8 !px-2"
            onClick={() => setAnchor((d) => viewMode === "month" ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : addDays(d, 7))}
          >
            <ChevronRight size={16} />
          </Button>
          <span className="text-sm font-medium ms-2 min-w-[10rem]">
            {viewMode === "month"
              ? format(anchor, "MMMM yyyy", { locale })
              : `${format(weekStart, "d MMM", { locale })} – ${format(weekDays[6], "d MMM yyyy", { locale })}`}
          </span>
        </div>
      </div>

      {dentists.length === 0 ? (
        <Card>
          <EmptyState label={t("no_dentists")} />
        </Card>
      ) : viewMode === "week" ? (
        <Card className="overflow-hidden !p-0">
          <div className="overflow-auto">
            <table className="w-full min-w-[800px] border-collapse text-sm">
              <thead>
                <tr className="bg-muted/40">
                  <th className="px-3 py-2.5 text-start border-b sticky start-0 bg-muted/40 z-[1] min-w-[160px]">
                    {t("dentist")}
                  </th>
                  {weekDays.map((d) => (
                    <th key={d.toISOString()} className={`px-2 py-2.5 text-center border-b min-w-[110px] ${isToday(d) ? "bg-primary/5" : ""}`}>
                      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        {format(d, "EEE", { locale })}
                      </div>
                      <div className="font-semibold">{format(d, "d MMM", { locale })}</div>
                    </th>
                  ))}
                  <th className="px-2 py-2.5 border-b w-24" />
                </tr>
              </thead>
              <tbody>
                {dentists.map((dentist) => (
                  <tr key={dentist.id} className="hover:bg-accent/20">
                    <td className="px-3 py-2 border-b sticky start-0 bg-card z-[1]">
                      <div className="font-medium">{t("dr_prefix")} {dentist.full_name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {(schedulesByDentist.get(dentist.id)?.length ?? 0) === 0
                          ? t("no_weekly_schedule")
                          : t("schedule_configured")}
                      </div>
                    </td>
                    {weekDays.map((d) => {
                      const st = dayStatus(dentist.id, d);
                      const hours = hoursLabel(dentist.id, d);
                      return (
                        <td key={d.toISOString()} className={`px-1.5 py-1.5 border-b text-center align-middle ${isToday(d) ? "bg-primary/[0.03]" : ""}`}>
                          {st === "leave" && <Badge tone="warning">{t("on_leave")}</Badge>}
                          {st === "off" && <Badge tone="default">{t("day_off")}</Badge>}
                          {st === "unset" && <span className="text-[11px] text-muted-foreground">{t("open_booking")}</span>}
                          {st === "working" && (
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <Badge tone="success">{t("working")}</Badge>
                              {hours && (
                                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                  <Clock size={10} />{hours}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-2 py-2 border-b text-center">
                      <Button type="button" variant="secondary" className="!h-8 !text-xs" onClick={() => openEdit(dentist.id)}>
                        {t("edit_hours")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="p-3">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {weekDays.map((d) => (
                <div key={d.toISOString()} className="text-center text-[11px] font-medium text-muted-foreground uppercase py-1">
                  {format(d, "EEE", { locale })}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {monthDays.map((d) => {
                const inMonth = isSameMonth(d, anchor);
                const leaveCount = dentists.filter((den) => dayStatus(den.id, d) === "leave").length;
                const workingCount = dentists.filter((den) => dayStatus(den.id, d) === "working").length;
                const offCount = dentists.filter((den) => dayStatus(den.id, d) === "off").length;
                return (
                  <div
                    key={d.toISOString()}
                    className={`min-h-[88px] rounded-lg border p-1.5 ${
                      isToday(d) ? "border-primary/50 bg-primary/5" : "border-border/60"
                    } ${inMonth ? "" : "opacity-40"}`}
                  >
                    <div className="text-xs font-semibold mb-1">{format(d, "d")}</div>
                    <div className="space-y-0.5 text-[10px] leading-tight">
                      {workingCount > 0 && (
                        <div className="text-emerald-700 dark:text-emerald-400">
                          {workingCount} {t("working")}
                        </div>
                      )}
                      {leaveCount > 0 && (
                        <div className="text-amber-700 dark:text-amber-400">
                          {leaveCount} {t("on_leave")}
                        </div>
                      )}
                      {offCount > 0 && (
                        <div className="text-muted-foreground">
                          {offCount} {t("day_off")}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b font-medium flex items-center gap-2">
              <CalendarDays size={16} />
              {t("dentists")} — {format(anchor, "MMMM yyyy", { locale })}
            </div>
            <div className="divide-y">
              {dentists.map((dentist) => {
                const daysInMonth = eachDayOfInterval({ start: monthStart, end: endOfMonth(anchor) });
                const leaveDays = daysInMonth.filter((d) => dayStatus(dentist.id, d) === "leave").length;
                const workDays = daysInMonth.filter((d) => dayStatus(dentist.id, d) === "working").length;
                const offDays = daysInMonth.filter((d) => dayStatus(dentist.id, d) === "off").length;
                const unset = (schedulesByDentist.get(dentist.id)?.length ?? 0) === 0;
                return (
                  <div key={dentist.id} className="px-4 py-3 flex flex-wrap items-center gap-3 justify-between">
                    <div>
                      <div className="font-medium">{t("dr_prefix")} {dentist.full_name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {unset
                          ? t("no_weekly_schedule")
                          : `${workDays} ${t("working")} · ${offDays} ${t("day_off")} · ${leaveDays} ${t("on_leave")}`}
                      </div>
                    </div>
                    <Button type="button" variant="secondary" className="!h-8 !text-xs" onClick={() => openEdit(dentist.id)}>
                      {t("edit_hours")}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      <div>
        <div className="px-4 py-3 border-b font-medium card-surface rounded-t-xl border border-b-0">{t("leave_list")}</div>
        {upcomingLeave.length === 0 ? (
          <Card className="!rounded-t-none">
            <EmptyState label={t("no_leave_records")} />
          </Card>
        ) : (
          <div className="[&_.card-surface]:rounded-t-none">
            <Table head={[t("dentist"), t("date_from"), t("date_to"), t("reason"), ""]}>
              {upcomingLeave.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5">{t("dr_prefix")} {l.dentist_name}</td>
                  <td className="px-4 py-2.5">{format(new Date(dateInput(l.start_date) + "T12:00:00"), "d MMM yyyy", { locale })}</td>
                  <td className="px-4 py-2.5">{format(new Date(dateInput(l.end_date) + "T12:00:00"), "d MMM yyyy", { locale })}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{l.reason || "—"}</td>
                  <td className="px-4 py-2.5 text-end">
                    <Button type="button" variant="ghost" className="!h-8 !px-2 text-destructive" onClick={() => setDeleteLeaveId(l.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </div>

      <SidePanel
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={selectedDentist ? `${t("edit_hours")} — ${t("dr_prefix")} ${selectedDentist.full_name}` : t("edit_hours")}
        subtitle={t("edit_hours_hint")}
        widthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" className="!h-8 !text-xs" onClick={() => applyPreset("weekdays")}>
              {t("preset_weekdays")}
            </Button>
            <Button type="button" variant="secondary" className="!h-8 !text-xs" onClick={() => applyPreset("all")}>
              {t("preset_all_days")}
            </Button>
            <Button type="button" variant="ghost" className="!h-8 !text-xs" onClick={() => applyPreset("clear")}>
              {t("clear_schedule")}
            </Button>
          </div>

          <div className="space-y-2">
            {WEEKDAY_KEYS.map((key, i) => (
              <div key={key} className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border bg-muted/20">
                <label className="flex items-center gap-2 min-w-[6.5rem] text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={dayEnabled[i]}
                    onChange={(e) => {
                      const next = [...dayEnabled];
                      next[i] = e.target.checked;
                      setDayEnabled(next);
                    }}
                  />
                  {t(key)}
                </label>
                <Input
                  type="time"
                  className="!h-8 w-[7.5rem]"
                  disabled={!dayEnabled[i]}
                  value={dayStart[i]}
                  onChange={(e) => {
                    const next = [...dayStart];
                    next[i] = e.target.value;
                    setDayStart(next);
                  }}
                />
                <span className="text-muted-foreground text-xs">{t("date_to")}</span>
                <Input
                  type="time"
                  className="!h-8 w-[7.5rem]"
                  disabled={!dayEnabled[i]}
                  value={dayEnd[i]}
                  onChange={(e) => {
                    const next = [...dayEnd];
                    next[i] = e.target.value;
                    setDayEnd(next);
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setEditOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" className="flex-1" disabled={setWeekMut.isPending} onClick={saveWeek}>
              {t("save")}
            </Button>
          </div>
        </div>
      </SidePanel>

      <SidePanel open={leaveOpen} onClose={() => setLeaveOpen(false)} title={t("add_leave")} widthClass="max-w-md">
        <div className="space-y-4">
          <Field label={t("dentist")}>
            <Select value={leaveDentistId} onChange={(e) => setLeaveDentistId(e.target.value)}>
              <option value="">—</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>{t("dr_prefix")} {d.full_name}</option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("date_from")}>
              <Input type="date" value={leaveStart} onChange={(e) => setLeaveStart(e.target.value)} />
            </Field>
            <Field label={t("date_to")}>
              <Input type="date" value={leaveEnd} onChange={(e) => setLeaveEnd(e.target.value)} />
            </Field>
          </div>
          <Field label={t("reason")}>
            <Textarea rows={3} value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} />
          </Field>
          <div className="flex gap-2 pt-2 border-t">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setLeaveOpen(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="button"
              className="flex-1"
              disabled={!leaveDentistId || !leaveStart || !leaveEnd || createLeaveMut.isPending}
              onClick={() =>
                createLeaveMut.mutate({
                  dentist_id: Number(leaveDentistId),
                  start_date: leaveStart,
                  end_date: leaveEnd,
                  reason: leaveReason || null,
                })
              }
            >
              {t("save")}
            </Button>
          </div>
        </div>
      </SidePanel>

      <ConfirmDialog
        open={deleteLeaveId != null}
        onClose={() => setDeleteLeaveId(null)}
        title={t("confirm_delete")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={deleteLeaveMut.isPending}
        onConfirm={() => {
          if (deleteLeaveId != null) deleteLeaveMut.mutate(deleteLeaveId);
        }}
      />
    </div>
  );
}
