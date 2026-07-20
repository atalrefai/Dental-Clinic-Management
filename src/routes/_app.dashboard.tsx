import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import {
  Users, Calendar, Wallet, AlertTriangle, UserCog, Receipt,
  UserPlus, CalendarPlus, FilePlus, Package, ShieldCheck,
  ArrowRight, Clock, Stethoscope, Activity, Settings2, Briefcase,
} from "lucide-react";
import { getDashboardStats, currentUser } from "@/lib/dcms.functions";
import type { DashboardStats } from "@/lib/functions/dashboard.functions";
import type { DashboardWidgetId } from "@/lib/dashboard-widgets";
import type { SystemRole } from "@/lib/page-access";
import { useDashboardLayout } from "@/hooks/use-dashboard-layout";
import { useI18n } from "@/lib/i18n";
import { Badge, Card, EmptyState } from "@/components/ui-kit";
import { StatCard } from "@/components/dashboard/StatCard";
import { RevenueChart, AppointmentsChart } from "@/components/dashboard/DashboardCharts";
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton";
import { DashboardAlerts } from "@/components/dashboard/DashboardAlerts";
import { ComparisonPanel } from "@/components/dashboard/ComparisonPanel";
import { WidgetCustomizer } from "@/components/dashboard/WidgetCustomizer";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function pctChange(current: number, previous: number): number | undefined {
  if (previous === 0) return current > 0 ? 100 : undefined;
  return Math.round(((current - previous) / previous) * 100);
}

const STATUS_TONE: Record<string, "default" | "success" | "warning" | "danger" | "info"> = {
  scheduled: "info",
  confirmed: "success",
  completed: "success",
  cancelled: "danger",
  no_show: "warning",
  draft: "default",
  issued: "info",
  paid: "success",
  partial: "warning",
  void: "danger",
};

const INVOICE_STATUS_KEYS: Record<string, string> = {
  draft: "planned",
  issued: "scheduled",
  paid: "completed",
  partial: "partial",
  void: "cancelled",
};

const ROLE_SUBTITLE: Record<SystemRole, string> = {
  admin: "dash_subtitle_admin",
  dentist: "dash_subtitle_dentist",
  receptionist: "dash_subtitle_receptionist",
  accountant: "dash_subtitle_accountant",
  inventory: "dash_subtitle_inventory",
};

function quickActionsForRole(role: SystemRole, t: (k: string) => string) {
  const all = {
    patients: { to: "/patients" as const, label: t("add_patient"), icon: <UserPlus size={16} /> },
    appointments: { to: "/appointments" as const, label: t("add_appointment"), icon: <CalendarPlus size={16} /> },
    invoices: { to: "/invoices" as const, label: t("add_invoice"), icon: <FilePlus size={16} /> },
    inventory: { to: "/inventory" as const, label: t("inventory"), icon: <Package size={16} /> },
    treatments: { to: "/treatments" as const, label: t("treatments"), icon: <Activity size={16} /> },
    claims: { to: "/claims" as const, label: t("claims"), icon: <ShieldCheck size={16} /> },
    reports: { to: "/reports" as const, label: t("reports"), icon: <Receipt size={16} /> },
    suppliers: { to: "/suppliers" as const, label: t("suppliers"), icon: <Package size={16} /> },
  };
  const map: Record<SystemRole, (keyof typeof all)[]> = {
    admin: ["patients", "appointments", "invoices", "inventory"],
    dentist: ["appointments", "treatments", "patients"],
    receptionist: ["patients", "appointments", "invoices"],
    accountant: ["invoices", "claims", "reports"],
    inventory: ["inventory", "suppliers"],
  };
  return map[role].map((k) => all[k]);
}

function Dashboard() {
  const { t, lang } = useI18n();
  const fetchStats = useServerFn(getDashboardStats);
  const getUser = useServerFn(currentUser);
  const { data: user } = useQuery({ queryKey: ["currentUser"], queryFn: () => getUser() });
  const role = (user?.role ?? "receptionist") as SystemRole;
  const layout = useDashboardLayout(user?.id, role);
  const [showCustomize, setShowCustomize] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", role],
    queryFn: () => fetchStats(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const locale = lang === "ar" ? "ar-AE" : "en-GB";
  const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  const fmtDateTime = (d: string) =>
    new Date(d).toLocaleString(locale, {
      weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    });

  if (error) {
    return (
      <Card>
        <div className="text-destructive font-medium">Database not initialized</div>
        <p className="text-sm text-muted-foreground mt-1">
          Go to <a className="text-primary underline" href="/setup">System Setup</a> to initialize the database schema, or complete <a className="text-primary underline" href="/install">first-time setup</a> if this is a new installation.
        </p>
      </Card>
    );
  }

  if (isLoading && !data) return <DashboardSkeleton />;

  const revenueTrend = pctChange(data?.monthRevenue ?? 0, data?.lastMonthRevenue ?? 0);
  const apptTrend = pctChange(data?.todayAppointments ?? 0, data?.yesterdayAppointments ?? 0);
  const quickActions = quickActionsForRole(role, t);

  const renderWidget = (id: DashboardWidgetId) => {
    if (!data || !layout.isVisible(id)) return null;
    switch (id) {
      case "alerts":
        return <DashboardAlerts key={id} alerts={data.alerts} />;
      case "comparison":
        return (
          <ComparisonPanel
            key={id}
            items={[
              { labelKey: "month_revenue", comparison: data.comparisons.revenue, format: (n) => `AED ${n.toLocaleString()}` },
              { labelKey: "dash_month_appts", comparison: data.comparisons.appointments },
              { labelKey: "new_patients_month", comparison: data.comparisons.patients },
            ]}
          />
        );
      case "kpis":
        return <KpiGrid key={id} data={data} role={role} isLoading={isLoading} revenueTrend={revenueTrend} apptTrend={apptTrend} t={t} />;
      case "revenue_chart":
        return <RevenueChart key={id} data={data.revenueTrend} title={t("revenue_trend")} loading={isLoading} />;
      case "appointments_chart":
        return <AppointmentsChart key={id} data={data.appointmentTrend} title={t("appointments_overview")} loading={isLoading} />;
      case "upcoming":
        return <UpcomingPanel key={id} data={data} t={t} fmtDateTime={fmtDateTime} />;
      case "recent_invoices":
        return <RecentInvoicesPanel key={id} data={data} t={t} fmtDate={fmtDate} />;
      case "today_schedule":
        return <TodaySchedulePanel key={id} data={data} t={t} />;
      case "low_stock":
        return <LowStockPanel key={id} data={data} t={t} />;
      case "pending_leave":
        return (
          <Card key={id}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2">
                <Briefcase size={18} className="text-warning" />
                {t("dash_widget_pending_leave")}
              </h3>
              <Link to="/employees" search={{ tab: "leave" }} className="text-xs text-primary hover:underline">
                {t("view_all")}
              </Link>
            </div>
            <div className="mt-4 text-3xl font-bold tabular-nums">{data.pendingLeave}</div>
            <p className="text-sm text-muted-foreground mt-1">{t("dash_pending_leave_hint")}</p>
          </Card>
        );
      case "my_treatments":
        return (
          <Card key={id}>
            <h3 className="font-semibold flex items-center gap-2 mb-4">
              <Activity size={18} className="text-primary" />
              {t("dash_widget_my_treatments")}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border p-4 text-center bg-muted/20">
                <div className="text-2xl font-bold">{data.myTodayAppointments}</div>
                <div className="text-xs text-muted-foreground mt-1">{t("dash_my_today_appts")}</div>
              </div>
              <div className="rounded-lg border p-4 text-center bg-muted/20">
                <div className="text-2xl font-bold">{data.myInProgressTreatments}</div>
                <div className="text-xs text-muted-foreground mt-1">{t("dash_active_treatments")}</div>
              </div>
            </div>
            <Link to="/treatments" className="mt-3 inline-flex text-sm text-primary hover:underline items-center gap-1">
              {t("view_all")} <ArrowRight size={12} />
            </Link>
          </Card>
        );
      default:
        return null;
    }
  };

  const chartWidgets = layout.widgets.filter((w) => w === "revenue_chart" || w === "appointments_chart");
  const panelWidgets = layout.widgets.filter(
    (w) => !["alerts", "kpis", "comparison", "revenue_chart", "appointments_chart"].includes(w),
  );
  const mainWidgets = layout.widgets.filter((w) =>
    ["alerts", "kpis", "comparison"].includes(w),
  );

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-deep via-brand to-primary p-6 sm:p-8 text-white shadow-lg">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(255,255,255,0.12),_transparent_60%)]" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-white/70 text-sm font-medium">{t("dashboard_welcome")}</p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1 tracking-tight">{user?.full_name ?? "—"}</h2>
            <p className="text-white/75 text-sm mt-2 max-w-lg">{t(ROLE_SUBTITLE[role] as "dashboard_subtitle")}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustomize((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-medium transition-colors"
            >
              <Settings2 size={14} />
              {t("dash_customize_widgets")}
            </button>
            <div className="flex flex-wrap gap-2 justify-end">
              {quickActions.map((a) => (
                <Link
                  key={a.to}
                  to={a.to}
                  className="inline-flex items-center gap-2 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur px-3.5 py-2 text-sm font-medium transition-colors"
                >
                  {a.icon}
                  {a.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {showCustomize && layout.ready && (
        <WidgetCustomizer
          role={role}
          widgets={layout.widgets}
          onToggle={layout.toggleWidget}
          onMove={layout.moveWidget}
          onReset={layout.reset}
        />
      )}

      {role === "admin" && data ? <AdminHealthPanel data={data} t={t} /> : null}

      {mainWidgets.map((w) => renderWidget(w))}

      {chartWidgets.length > 0 && (
        <div className={`grid grid-cols-1 ${chartWidgets.length > 1 ? "lg:grid-cols-2" : ""} gap-4`}>
          {chartWidgets.map((w) => renderWidget(w))}
        </div>
      )}

      {panelWidgets.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {panelWidgets.map((w) => (
            <div key={w} className={w === "upcoming" || w === "recent_invoices" ? "lg:col-span-1" : ""}>
              {renderWidget(w)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AdminHealthPanel({ data, t }: { data: DashboardStats; t: (k: string) => string }) {
  const items = [
    { label: t("outstanding_balance"), value: `AED ${Number(data.outstanding).toLocaleString()}`, to: "/invoices" as const },
    { label: t("dash_rejected_claims"), value: String(data.rejectedClaims), to: "/claims" as const },
    { label: t("pending_leave"), value: String(data.pendingLeave), to: "/employees" as const },
    { label: t("low_stock"), value: String(data.lowStock), to: "/inventory" as const },
  ];
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">{t("operations_summary")}</h3>
          <p className="text-sm text-muted-foreground">{t("operations_highlights")}</p>
        </div>
        <Link to="/reports" className="text-sm text-primary hover:underline">{t("reports")}</Link>
      </div>
      <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => (
          <Link key={item.label} to={item.to} className="rounded-lg border p-3 bg-muted/20 hover:bg-muted/40 transition-colors">
            <div className="text-xs text-muted-foreground">{item.label}</div>
            <div className="text-lg font-semibold mt-1">{item.value}</div>
          </Link>
        ))}
      </div>
    </Card>
  );
}

function KpiGrid({
  data, role, isLoading, revenueTrend, apptTrend, t,
}: {
  data: DashboardStats;
  role: SystemRole;
  isLoading: boolean;
  revenueTrend?: number;
  apptTrend?: number;
  t: (k: string) => string;
}) {
  const cards: ReactNode[] = [];

  const add = (node: ReactNode) => { cards.push(node); };

  if (role === "dentist") {
    add(<StatCard key="my-appts" label={t("dash_my_today_appts")} value={data.myTodayAppointments} icon={<Calendar size={22} />} tone="bg-accent text-brand-deep" href="/appointments" loading={isLoading} trend={apptTrend !== undefined ? { value: apptTrend, label: t("vs_yesterday") } : undefined} />);
    add(<StatCard key="my-tx" label={t("dash_active_treatments")} value={data.myInProgressTreatments} icon={<Activity size={22} />} tone="bg-primary/10 text-primary" href="/treatments" loading={isLoading} />);
    add(<StatCard key="today" label={t("today_appointments")} value={data.todayAppointments} icon={<Calendar size={22} />} tone="bg-success/10 text-success" href="/appointments" loading={isLoading} />);
    add(<StatCard key="patients" label={t("total_patients")} value={data.patients.toLocaleString()} icon={<Users size={22} />} tone="bg-primary/10 text-primary" href="/patients" loading={isLoading} />);
  } else if (role === "accountant") {
    add(<StatCard key="rev" label={t("month_revenue")} value={`AED ${data.monthRevenue.toLocaleString()}`} icon={<Wallet size={22} />} tone="bg-warning/20 text-foreground" href="/reports" loading={isLoading} trend={revenueTrend !== undefined ? { value: revenueTrend, label: t("vs_last_month") } : undefined} />);
    add(<StatCard key="out" label={t("outstanding_balance")} value={`AED ${data.outstanding.toLocaleString()}`} icon={<Receipt size={22} />} tone="bg-destructive/10 text-destructive" href="/invoices" loading={isLoading} />);
    add(<StatCard key="claims" label={t("pending_claims")} value={data.pendingClaims} icon={<ShieldCheck size={22} />} tone="bg-primary/10 text-primary" href="/claims" loading={isLoading} />);
    add(<StatCard key="rejected" label={t("dash_rejected_claims")} value={data.rejectedClaims} icon={<ShieldCheck size={22} />} tone="bg-destructive/10 text-destructive" href="/claims" loading={isLoading} />);
  } else if (role === "inventory") {
    add(<StatCard key="stock" label={t("low_stock")} value={data.lowStock} icon={<AlertTriangle size={22} />} tone="bg-destructive/10 text-destructive" href="/inventory" loading={isLoading} />);
    add(<StatCard key="patients" label={t("total_patients")} value={data.patients.toLocaleString()} icon={<Users size={22} />} tone="bg-primary/10 text-primary" href="/patients" loading={isLoading} />);
  } else if (role === "receptionist") {
    add(<StatCard key="today" label={t("today_appointments")} value={data.todayAppointments} icon={<Calendar size={22} />} tone="bg-accent text-brand-deep" href="/appointments" loading={isLoading} trend={apptTrend !== undefined ? { value: apptTrend, label: t("vs_yesterday") } : undefined} />);
    add(<StatCard key="patients" label={t("total_patients")} value={data.patients.toLocaleString()} icon={<Users size={22} />} tone="bg-primary/10 text-primary" href="/patients" loading={isLoading} subtitle={`+${data.newPatientsMonth} ${t("new_patients_month").toLowerCase()}`} />);
    add(<StatCard key="new" label={t("new_patients_month")} value={data.newPatientsMonth} icon={<UserPlus size={22} />} tone="bg-success/10 text-success" href="/patients" loading={isLoading} />);
    add(<StatCard key="staff" label={t("active_staff")} value={data.employees} icon={<UserCog size={22} />} tone="bg-success/10 text-success" href="/employees" loading={isLoading} />);
  } else {
    add(<StatCard key="patients" label={t("total_patients")} value={data.patients.toLocaleString()} icon={<Users size={22} />} tone="bg-primary/10 text-primary" href="/patients" loading={isLoading} subtitle={`+${data.newPatientsMonth} ${t("new_patients_month").toLowerCase()}`} />);
    add(<StatCard key="today" label={t("today_appointments")} value={data.todayAppointments} icon={<Calendar size={22} />} tone="bg-accent text-brand-deep" href="/appointments" loading={isLoading} trend={apptTrend !== undefined ? { value: apptTrend, label: t("vs_yesterday") } : undefined} />);
    add(<StatCard key="rev" label={t("month_revenue")} value={`AED ${data.monthRevenue.toLocaleString()}`} icon={<Wallet size={22} />} tone="bg-warning/20 text-foreground" href="/reports" loading={isLoading} trend={revenueTrend !== undefined ? { value: revenueTrend, label: t("vs_last_month") } : undefined} />);
    add(<StatCard key="out" label={t("outstanding_balance")} value={`AED ${data.outstanding.toLocaleString()}`} icon={<Receipt size={22} />} tone="bg-destructive/10 text-destructive" href="/invoices" loading={isLoading} />);
    add(<StatCard key="staff" label={t("active_staff")} value={data.employees} icon={<UserCog size={22} />} tone="bg-success/10 text-success" href="/employees" loading={isLoading} />);
    add(<StatCard key="stock" label={t("low_stock")} value={data.lowStock} icon={<AlertTriangle size={22} />} tone="bg-destructive/10 text-destructive" href="/inventory" loading={isLoading} />);
    add(<StatCard key="claims" label={t("pending_claims")} value={data.pendingClaims} icon={<ShieldCheck size={22} />} tone="bg-primary/10 text-primary" href="/claims" loading={isLoading} />);
    add(<StatCard key="new" label={t("new_patients_month")} value={data.newPatientsMonth} icon={<UserPlus size={22} />} tone="bg-success/10 text-success" href="/patients" loading={isLoading} />);
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">
        {t("clinic_overview")}
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">{cards}</div>
    </div>
  );
}

function UpcomingPanel({
  data, t, fmtDateTime,
}: { data: DashboardStats; t: (k: string) => string; fmtDateTime: (d: string) => string }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Calendar size={18} className="text-primary" />
          {t("upcoming_appointments")}
        </h3>
        <Link to="/appointments" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
          {t("view_all")} <ArrowRight size={12} />
        </Link>
      </div>
      {data.upcoming.length === 0 ? (
        <EmptyState label={t("no_upcoming")} />
      ) : (
        <ul className="space-y-3">
          {data.upcoming.map((a) => (
            <li key={a.id} className="flex gap-3 p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors">
              <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center shrink-0">
                <Stethoscope size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm truncate">{a.patient_name}</span>
                  <Badge tone={STATUS_TONE[a.status] ?? "default"}>{t(a.status as "scheduled")}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5 truncate">
                  {a.reason ?? "—"}
                  {a.dentist_name && ` · ${t("dr_prefix")} ${a.dentist_name}`}
                </div>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <Clock size={11} />
                  {fmtDateTime(a.scheduled_at)}
                  <span className="opacity-60">· {a.duration_min} {t("mins")}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RecentInvoicesPanel({
  data, t, fmtDate,
}: { data: DashboardStats; t: (k: string) => string; fmtDate: (d: string) => string }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Receipt size={18} className="text-primary" />
          {t("recent_invoices")}
        </h3>
        <Link to="/invoices" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
          {t("view_all")} <ArrowRight size={12} />
        </Link>
      </div>
      {data.recentInvoices.length === 0 ? (
        <EmptyState label={t("no_data")} />
      ) : (
        <ul className="divide-y">
          {data.recentInvoices.map((inv) => (
            <li key={inv.id}>
              <Link
                to="/invoices/$id"
                params={{ id: String(inv.id) }}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 hover:bg-muted/30 -mx-2 px-2 rounded-md transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-medium text-sm">{inv.invoice_no}</div>
                  <div className="text-xs text-muted-foreground truncate">{inv.patient_name}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">{fmtDate(inv.issue_date)}</div>
                </div>
                <div className="text-end shrink-0">
                  <div className="font-semibold text-sm tabular-nums">AED {inv.total.toLocaleString()}</div>
                  <Badge tone={STATUS_TONE[inv.status] ?? "default"}>
                    {t((INVOICE_STATUS_KEYS[inv.status] ?? inv.status) as "scheduled")}
                  </Badge>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function TodaySchedulePanel({ data, t }: { data: DashboardStats; t: (k: string) => string }) {
  const todayStatuses = [
    { key: "scheduled", tone: "info" as const },
    { key: "confirmed", tone: "success" as const },
    { key: "completed", tone: "success" as const },
    { key: "cancelled", tone: "danger" as const },
    { key: "no_show", tone: "warning" as const },
  ];
  return (
    <Card>
      <h3 className="font-semibold flex items-center gap-2 mb-4">
        <Calendar size={18} className="text-primary" />
        {t("today_schedule")}
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {todayStatuses.map(({ key, tone }) => (
          <div key={key} className="rounded-lg border p-3 text-center bg-muted/20">
            <div className="text-2xl font-bold tabular-nums">{data.todayByStatus[key] ?? 0}</div>
            <Badge tone={tone}>{t(key as "scheduled")}</Badge>
          </div>
        ))}
      </div>
    </Card>
  );
}

function LowStockPanel({ data, t }: { data: DashboardStats; t: (k: string) => string }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <AlertTriangle size={18} className="text-destructive" />
          {t("low_stock_items")}
        </h3>
        <Link to="/inventory" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
          {t("view_all")} <ArrowRight size={12} />
        </Link>
      </div>
      {data.lowStockItems.length === 0 ? (
        <EmptyState label={t("no_data")} />
      ) : (
        <ul className="space-y-2">
          {data.lowStockItems.map((item) => {
            const pct = item.reorder_level > 0 ? Math.round((item.quantity / item.reorder_level) * 100) : 0;
            return (
              <li key={item.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <div className="font-medium truncate">{item.name}</div>
                  <div className="text-xs text-muted-foreground">{item.sku ?? "—"}</div>
                </div>
                <div className="text-end shrink-0">
                  <div className="font-semibold tabular-nums">{item.quantity} {item.unit ?? ""}</div>
                  {pct <= 50 && <Badge tone="danger">{t("stock_critical")}</Badge>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
