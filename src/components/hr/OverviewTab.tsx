import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getHrOverview } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, EmptyState } from "@/components/ui-kit";
import {
  Users, UserCheck, ClipboardList, AlertTriangle, Wallet, FileWarning,
  Network, CheckCircle2, CalendarDays,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { HrTab } from "./types";

export function OverviewTab({ onNavigate }: { onNavigate: (tab: HrTab) => void }) {
  const { t } = useI18n();
  const overview = useServerFn(getHrOverview);
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["hr-overview"],
    queryFn: () => overview(),
    retry: 1,
  });

  if (isLoading) {
    return <Card><EmptyState label={t("loading")} /></Card>;
  }

  if (isError || !data) {
    return (
      <Card>
        <div className="space-y-3 text-center py-6">
          <p className="text-destructive text-sm">{(error as Error)?.message || t("hr_overview_error")}</p>
          <Button variant="secondary" onClick={() => refetch()} disabled={isFetching}>
            {t("retry")}
          </Button>
        </div>
      </Card>
    );
  }

  const stats = [
    { label: t("hr_total_staff"), value: data.staff.total, icon: Users, onClick: () => onNavigate("employees") },
    { label: t("active"), value: data.staff.active, icon: UserCheck, onClick: () => onNavigate("employees") },
    { label: t("hr_pending_leave"), value: data.pending_leave, icon: ClipboardList, onClick: () => onNavigate("leave") },
    { label: t("hr_org_roots"), value: data.org_roots, icon: Network, onClick: () => onNavigate("org") },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={s.onClick}
            className="card-surface p-4 text-start hover:bg-accent/40 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs text-muted-foreground">{s.label}</div>
                <div className="text-2xl font-semibold mt-1">{s.value}</div>
              </div>
              <s.icon size={18} className="text-muted-foreground mt-0.5" />
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="!p-4">
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <CalendarDays size={16} />{t("hr_attendance_today")}
          </h3>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-xl font-semibold text-success">{data.attendance_today.present}</div>
              <div className="text-xs text-muted-foreground">{t("att_present")}</div>
            </div>
            <div>
              <div className="text-xl font-semibold text-warning">{data.attendance_today.late}</div>
              <div className="text-xs text-muted-foreground">{t("att_late")}</div>
            </div>
            <div>
              <div className="text-xl font-semibold text-destructive">{data.attendance_today.absent}</div>
              <div className="text-xs text-muted-foreground">{t("att_absent")}</div>
            </div>
          </div>
          <Button variant="ghost" className="mt-3 w-full" onClick={() => onNavigate("attendance")}>
            {t("hr_open_attendance")}
          </Button>
        </Card>

        <Card className="!p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">{t("hr_quick_links")}</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => onNavigate("employees")}>{t("employees")}</Button>
            <Button variant="secondary" onClick={() => onNavigate("org")}>{t("hr_org_structure")}</Button>
            <Button variant="secondary" onClick={() => onNavigate("leave")}>{t("hr_leave")}</Button>
            <Button variant="secondary" onClick={() => onNavigate("documents")}>{t("hr_documents")}</Button>
            <Link to="/hr"><Button variant="secondary">{t("hr_portal")}</Button></Link>
            <Link to="/payroll"><Button variant="secondary"><Wallet size={14} />{t("payroll")}</Button></Link>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <CheckCircle2 size={16} />{t("hr_pending_approvals")}
          </h3>
          <Button variant="ghost" onClick={() => onNavigate("leave")}>{t("hr_leave")}</Button>
        </div>
        {data.pending_approvals.length === 0 ? (
          <EmptyState label={t("hr_no_pending_approvals")} />
        ) : (
          <ul className="divide-y">
            {data.pending_approvals.map((r) => (
              <li key={r.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium">{r.employee_name}</span>
                  <span className="text-muted-foreground"> · {r.leave_type_name}</span>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {String(r.start_date).slice(0, 10)} → {String(r.end_date).slice(0, 10)} · {Number(r.days)} {t("days")}
                    {r.manager_name ? ` · ${t("reporting_to")}: ${r.manager_name}` : ""}
                  </div>
                </div>
                <Badge tone="warning">{t("pending")}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <h3 className="font-semibold text-sm mb-3">{t("hr_on_leave_now")}</h3>
          {data.on_leave_now.length === 0 ? (
            <EmptyState label={t("hr_no_one_on_leave")} />
          ) : (
            <ul className="space-y-2">
              {data.on_leave_now.map((r) => (
                <li key={`${r.id}-${r.start_date}`} className="flex items-center justify-between text-sm gap-2">
                  <span className="font-medium truncate">{r.full_name}</span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {r.leave_type} · {String(r.start_date).slice(0, 10)} → {String(r.end_date).slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
            <AlertTriangle size={16} />{t("hr_expiring_soon")}
          </h3>
          {data.expiring_ids.length === 0 && data.expiring_documents.length === 0 ? (
            <EmptyState label={t("hr_no_expiring")} />
          ) : (
            <ul className="space-y-2">
              {data.expiring_ids.map((r) => (
                <li key={`id-${r.kind}-${r.id}`} className="flex items-center justify-between text-sm gap-2">
                  <span className="truncate">
                    <span className="font-medium">{r.full_name}</span>
                    {" "}
                    <Badge tone="warning">{t(`hr_expire_${r.kind}` as any)}</Badge>
                  </span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {String(r.expiry_date).slice(0, 10)}
                  </span>
                </li>
              ))}
              {data.expiring_documents.map((d) => (
                <li key={`doc-${d.id}`} className="flex items-center justify-between text-sm gap-2">
                  <span className="truncate flex items-center gap-1.5">
                    <FileWarning size={14} className="text-warning shrink-0" />
                    <span className="font-medium">{d.employee_name}</span>
                    <span className="text-muted-foreground">· {d.title}</span>
                  </span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {String(d.expiry_date).slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
