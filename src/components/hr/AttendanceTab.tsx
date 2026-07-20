import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { listAttendance, markAllPresent, upsertAttendance } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, EmptyState, Field, Input, Select, Table } from "@/components/ui-kit";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { toTimeInput } from "./types";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function AttendanceTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const list = useServerFn(listAttendance);
  const upsert = useServerFn(upsertAttendance);
  const markAll = useServerFn(markAllPresent);
  const [date, setDate] = useState(todayStr());

  const { data, isLoading } = useQuery({
    queryKey: ["attendance", date],
    queryFn: () => list({ data: { date } }),
  });

  const upsertMut = useMutation({
    mutationFn: (d: any) => upsert({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", date] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const markAllMut = useMutation({
    mutationFn: () => markAll({ data: { work_date: date, check_in: "09:00" } }),
    onSuccess: (r: any) => {
      qc.invalidateQueries({ queryKey: ["attendance", date] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      toast.success(t("att_marked_all").replace("{n}", String(r.count ?? 0)));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusTone = (s?: string | null) => {
    if (s === "present") return "success" as const;
    if (s === "late" || s === "half_day") return "warning" as const;
    if (s === "absent") return "danger" as const;
    if (s === "leave" || s === "holiday") return "info" as const;
    return "default" as const;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-end sm:justify-between">
        <div className="w-48">
          <Field label={t("date")}>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Button
          variant="secondary"
          onClick={() => markAllMut.mutate()}
          disabled={markAllMut.isPending}
        >
          <Users size={14} />{t("att_mark_all_present")}
        </Button>
      </div>

      {isLoading || !data ? (
        <Card><EmptyState label={t("loading")} /></Card>
      ) : data.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[
          t("full_name"), t("role"), t("department"), t("status"),
          t("att_check_in"), t("att_check_out"), t("actions"),
        ]}>
          {(data as any[]).map((row) => (
            <tr key={row.employee_id}>
              <td className="px-4 py-2.5 font-medium">
                {row.full_name}
                {row.emp_status === "on_leave" && (
                  <Badge tone="warning"> {t("on_leave")}</Badge>
                )}
              </td>
              <td className="px-4 py-2.5">{row.role}</td>
              <td className="px-4 py-2.5">{row.department ?? "—"}</td>
              <td className="px-4 py-2.5">
                {row.status ? (
                  <Badge tone={statusTone(row.status)}>{t(`att_${row.status}` as any)}</Badge>
                ) : (
                  <span className="text-muted-foreground text-xs">{t("att_not_recorded")}</span>
                )}
              </td>
              <td className="px-4 py-2.5 font-mono text-xs">{toTimeInput(row.check_in) || "—"}</td>
              <td className="px-4 py-2.5 font-mono text-xs">{toTimeInput(row.check_out) || "—"}</td>
              <td className="px-4 py-2.5">
                <div className="flex flex-wrap gap-1 items-center">
                  <Select
                    className="h-8 w-28"
                    value={row.status ?? ""}
                    onChange={(e) => {
                      const status = e.target.value as any;
                      if (!status) return;
                      upsertMut.mutate({
                        employee_id: row.employee_id,
                        work_date: date,
                        status,
                        check_in: status === "present" || status === "late"
                          ? (toTimeInput(row.check_in) || "09:00")
                          : null,
                        check_out: toTimeInput(row.check_out) || null,
                      });
                    }}
                  >
                    <option value="" disabled>{t("select")}</option>
                    <option value="present">{t("att_present")}</option>
                    <option value="late">{t("att_late")}</option>
                    <option value="half_day">{t("att_half_day")}</option>
                    <option value="absent">{t("att_absent")}</option>
                    <option value="leave">{t("att_leave")}</option>
                    <option value="holiday">{t("att_holiday")}</option>
                  </Select>
                  <Input
                    type="time"
                    className="h-8 w-[7.5rem]"
                    defaultValue={toTimeInput(row.check_in)}
                    key={`in-${row.employee_id}-${row.check_in ?? ""}`}
                    onBlur={(e) => {
                      if (!row.status && !e.target.value) return;
                      upsertMut.mutate({
                        employee_id: row.employee_id,
                        work_date: date,
                        status: row.status || "present",
                        check_in: e.target.value || null,
                        check_out: toTimeInput(row.check_out) || null,
                      });
                    }}
                  />
                  <Input
                    type="time"
                    className="h-8 w-[7.5rem]"
                    defaultValue={toTimeInput(row.check_out)}
                    key={`out-${row.employee_id}-${row.check_out ?? ""}`}
                    onBlur={(e) => {
                      if (!row.status && !e.target.value) return;
                      upsertMut.mutate({
                        employee_id: row.employee_id,
                        work_date: date,
                        status: row.status || "present",
                        check_in: toTimeInput(row.check_in) || null,
                        check_out: e.target.value || null,
                      });
                    }}
                  />
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
