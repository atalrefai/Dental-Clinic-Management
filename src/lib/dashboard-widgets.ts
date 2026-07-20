import type { SystemRole } from "./page-access";

/** Dashboard widget identifiers. */
export type DashboardWidgetId =
  | "alerts"
  | "kpis"
  | "comparison"
  | "revenue_chart"
  | "appointments_chart"
  | "upcoming"
  | "recent_invoices"
  | "today_schedule"
  | "low_stock"
  | "pending_leave"
  | "my_treatments";

export const ALL_DASHBOARD_WIDGETS: DashboardWidgetId[] = [
  "alerts",
  "kpis",
  "comparison",
  "revenue_chart",
  "appointments_chart",
  "upcoming",
  "recent_invoices",
  "today_schedule",
  "low_stock",
  "pending_leave",
  "my_treatments",
];

/** Default visible widgets per role (hero is always shown). */
export const DEFAULT_WIDGETS_BY_ROLE: Record<SystemRole, DashboardWidgetId[]> = {
  admin: [
    "alerts",
    "kpis",
    "comparison",
    "revenue_chart",
    "appointments_chart",
    "upcoming",
    "recent_invoices",
    "today_schedule",
    "low_stock",
    "pending_leave",
  ],
  dentist: [
    "alerts",
    "kpis",
    "upcoming",
    "today_schedule",
    "my_treatments",
    "appointments_chart",
  ],
  receptionist: [
    "alerts",
    "kpis",
    "upcoming",
    "today_schedule",
    "appointments_chart",
  ],
  accountant: [
    "alerts",
    "kpis",
    "comparison",
    "revenue_chart",
    "recent_invoices",
  ],
  inventory: [
    "alerts",
    "kpis",
    "low_stock",
  ],
};

export const WIDGET_LABEL_KEYS: Record<DashboardWidgetId, string> = {
  alerts: "dash_widget_alerts",
  kpis: "dash_widget_kpis",
  comparison: "dash_widget_comparison",
  revenue_chart: "dash_widget_revenue_chart",
  appointments_chart: "dash_widget_appointments_chart",
  upcoming: "dash_widget_upcoming",
  recent_invoices: "dash_widget_recent_invoices",
  today_schedule: "dash_widget_today_schedule",
  low_stock: "dash_widget_low_stock",
  pending_leave: "dash_widget_pending_leave",
  my_treatments: "dash_widget_my_treatments",
};

export function normalizeWidgetLayout(
  role: SystemRole,
  saved: DashboardWidgetId[] | null | undefined,
): DashboardWidgetId[] {
  const defaults = DEFAULT_WIDGETS_BY_ROLE[role];
  if (!saved?.length) return [...defaults];
  const allowed = new Set(ALL_DASHBOARD_WIDGETS);
  const roleDefault = new Set(defaults);
  const filtered = saved.filter((w) => allowed.has(w) && roleDefault.has(w));
  const missing = defaults.filter((w) => !filtered.includes(w));
  return [...filtered, ...missing];
}

const STORAGE_PREFIX = "dcms-dashboard-layout:";

export function loadDashboardLayout(userId: number, role: SystemRole): DashboardWidgetId[] {
  if (typeof window === "undefined") return DEFAULT_WIDGETS_BY_ROLE[role];
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return DEFAULT_WIDGETS_BY_ROLE[role];
    return normalizeWidgetLayout(role, JSON.parse(raw) as DashboardWidgetId[]);
  } catch {
    return DEFAULT_WIDGETS_BY_ROLE[role];
  }
}

export function saveDashboardLayout(userId: number, layout: DashboardWidgetId[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(layout));
}

export function resetDashboardLayout(userId: number, role: SystemRole): DashboardWidgetId[] {
  const layout = [...DEFAULT_WIDGETS_BY_ROLE[role]];
  saveDashboardLayout(userId, layout);
  return layout;
}
