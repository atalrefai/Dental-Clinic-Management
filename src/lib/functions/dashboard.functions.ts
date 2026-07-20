import { createServerFn } from "@tanstack/react-start";
import type { Role } from "../auth.server";

export type DashboardUpcoming = {
  id: number;
  scheduled_at: string;
  patient_name: string;
  reason: string | null;
  status: string;
  duration_min: number;
  dentist_name: string | null;
};

export type DashboardRecentInvoice = {
  id: number;
  invoice_no: string;
  issue_date: string;
  total: number;
  paid: number;
  status: string;
  patient_name: string;
};

export type DashboardLowStockItem = {
  id: number;
  name: string;
  sku: string | null;
  quantity: number;
  reorder_level: number;
  unit: string | null;
};

export type DashboardAlert = {
  id: string;
  type: "appointment" | "stock" | "claim" | "leave";
  severity: "info" | "warning" | "danger";
  titleKey: string;
  message: string;
  href: string;
  count?: number;
};

export type DashboardComparison = {
  current: number;
  previous: number;
  changePct: number | null;
};

export type DashboardStats = {
  role: Role;
  employeeId: number | null;
  patients: number;
  employees: number;
  todayAppointments: number;
  yesterdayAppointments: number;
  monthAppointments: number;
  lastMonthAppointments: number;
  monthRevenue: number;
  lastMonthRevenue: number;
  newPatientsMonth: number;
  lastMonthNewPatients: number;
  outstanding: number;
  pendingClaims: number;
  rejectedClaims: number;
  lowStock: number;
  pendingLeave: number;
  myTodayAppointments: number;
  myInProgressTreatments: number;
  revenueTrend: { day: string; revenue: number }[];
  appointmentTrend: { day: string; count: number }[];
  todayByStatus: Record<string, number>;
  upcoming: DashboardUpcoming[];
  recentInvoices: DashboardRecentInvoice[];
  lowStockItems: DashboardLowStockItem[];
  alerts: DashboardAlert[];
  comparisons: {
    revenue: DashboardComparison;
    appointments: DashboardComparison;
    patients: DashboardComparison;
  };
};

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return current > 0 ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
}

function comp(current: number, previous: number): DashboardComparison {
  return { current, previous, changePct: pctChange(current, previous) };
}

export const getDashboardStats = createServerFn({ method: "GET" }).handler(async (): Promise<DashboardStats> => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const user = await requireUser();
  const role = user.role;

  const [empRow] = await q<{ id: number }>(
    "SELECT id FROM employees WHERE user_id=? LIMIT 1",
    [user.id],
  );
  const employeeId = empRow?.id ?? null;
  const dentistFilter = role === "dentist" && employeeId ? " AND a.dentist_id=?" : "";
  const dentistParams = role === "dentist" && employeeId ? [employeeId] : [];

  const [patients] = await q<{ c: number }>("SELECT COUNT(*) as c FROM patients");
  const [employees] = await q<{ c: number }>(
    "SELECT COUNT(*) as c FROM employees WHERE status='active'",
  );
  const [todayAppts] = await q<{ c: number }>(
    `SELECT COUNT(*) as c FROM appointments a WHERE DATE(a.scheduled_at)=CURDATE()${dentistFilter}`,
    dentistParams,
  );
  const [yesterdayAppts] = await q<{ c: number }>(
    `SELECT COUNT(*) as c FROM appointments a WHERE DATE(a.scheduled_at)=DATE_SUB(CURDATE(), INTERVAL 1 DAY)${dentistFilter}`,
    dentistParams,
  );
  const [monthAppts] = await q<{ c: number }>(
    `SELECT COUNT(*) as c FROM appointments a
     WHERE MONTH(a.scheduled_at)=MONTH(CURDATE()) AND YEAR(a.scheduled_at)=YEAR(CURDATE())${dentistFilter}`,
    dentistParams,
  );
  const [lastMonthAppts] = await q<{ c: number }>(
    `SELECT COUNT(*) as c FROM appointments a
     WHERE MONTH(a.scheduled_at)=MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))
       AND YEAR(a.scheduled_at)=YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))${dentistFilter}`,
    dentistParams,
  );
  const [revenue] = await q<{ s: string | null }>(
    "SELECT COALESCE(SUM(paid),0) as s FROM invoices WHERE MONTH(issue_date)=MONTH(CURDATE()) AND YEAR(issue_date)=YEAR(CURDATE())",
  );
  const [lastMonthRevenue] = await q<{ s: string | null }>(
    `SELECT COALESCE(SUM(paid),0) as s FROM invoices
     WHERE MONTH(issue_date)=MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))
       AND YEAR(issue_date)=YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))`,
  );
  const [newPatientsMonth] = await q<{ c: number }>(
    "SELECT COUNT(*) as c FROM patients WHERE MONTH(created_at)=MONTH(CURDATE()) AND YEAR(created_at)=YEAR(CURDATE())",
  );
  const [lastMonthNewPatients] = await q<{ c: number }>(
    `SELECT COUNT(*) as c FROM patients
     WHERE MONTH(created_at)=MONTH(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))
       AND YEAR(created_at)=YEAR(DATE_SUB(CURDATE(), INTERVAL 1 MONTH))`,
  );
  const [outstanding] = await q<{ s: string | null }>(
    "SELECT COALESCE(SUM(total - paid),0) as s FROM invoices WHERE status IN ('issued','partial')",
  );
  const [pendingClaims] = await q<{ c: number }>(
    "SELECT COUNT(*) as c FROM insurance_claims WHERE status IN ('draft','submitted','under_review')",
  );
  const [rejectedClaims] = await q<{ c: number }>(
    "SELECT COUNT(*) as c FROM insurance_claims WHERE status='rejected'",
  );
  const [lowStock] = await q<{ c: number }>(
    "SELECT COUNT(*) as c FROM inventory_items WHERE quantity <= reorder_level",
  );
  const [pendingLeave] = await q<{ c: number }>(
    "SELECT COUNT(*) as c FROM leave_requests WHERE status='pending'",
  );

  let myTodayAppointments = 0;
  let myInProgressTreatments = 0;
  if (employeeId) {
    const [myToday] = await q<{ c: number }>(
      "SELECT COUNT(*) as c FROM appointments WHERE dentist_id=? AND DATE(scheduled_at)=CURDATE()",
      [employeeId],
    );
    myTodayAppointments = Number(myToday?.c ?? 0);
    const [myTx] = await q<{ c: number }>(
      "SELECT COUNT(*) as c FROM treatments WHERE dentist_id=? AND status IN ('planned','in_progress')",
      [employeeId],
    );
    myInProgressTreatments = Number(myTx?.c ?? 0);
  }

  const revenueTrend = await q<{ day: string; revenue: string }>(
    `SELECT DATE(issue_date) as day, COALESCE(SUM(paid),0) as revenue
     FROM invoices
     WHERE issue_date >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
     GROUP BY DATE(issue_date)
     ORDER BY day ASC`,
  );
  const appointmentTrend = await q<{ day: string; count: number }>(
    `SELECT DATE(scheduled_at) as day, COUNT(*) as count
     FROM appointments
     WHERE DATE(scheduled_at) >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)${role === "dentist" && employeeId ? " AND dentist_id=?" : ""}
     GROUP BY DATE(scheduled_at)
     ORDER BY day ASC`,
    role === "dentist" && employeeId ? [employeeId] : [],
  );
  const todayByStatus = await q<{ status: string; c: number }>(
    `SELECT status, COUNT(*) as c FROM appointments a
     WHERE DATE(a.scheduled_at)=CURDATE()${dentistFilter}
     GROUP BY status`,
    dentistParams,
  );

  const upcoming = await q<DashboardUpcoming>(
    `SELECT a.id, a.scheduled_at, a.reason, a.status, a.duration_min,
            p.full_name as patient_name, e.full_name as dentist_name
     FROM appointments a JOIN patients p ON p.id=a.patient_id
     LEFT JOIN employees e ON e.id=a.dentist_id
     WHERE a.scheduled_at >= NOW()${dentistFilter}
     ORDER BY a.scheduled_at ASC LIMIT 8`,
    dentistParams,
  );
  const recentInvoices = await q<DashboardRecentInvoice>(
    `SELECT i.id, i.invoice_no, i.issue_date, i.total, i.paid, i.status, p.full_name as patient_name
     FROM invoices i JOIN patients p ON p.id=i.patient_id
     ORDER BY i.issue_date DESC, i.id DESC LIMIT 5`,
  );
  const lowStockItems = await q<DashboardLowStockItem>(
    `SELECT id, name, sku, quantity, reorder_level, unit
     FROM inventory_items
     WHERE quantity <= reorder_level
     ORDER BY (quantity / GREATEST(reorder_level, 1)) ASC
     LIMIT 5`,
  );

  const alerts: DashboardAlert[] = [];
  const todayCount = Number(todayAppts?.c ?? 0);
  if (todayCount > 0) {
    alerts.push({
      id: "today-appts",
      type: "appointment",
      severity: "info",
      titleKey: "dash_alert_today_appts",
      message: String(todayCount),
      href: "/appointments",
      count: todayCount,
    });
  }
  const stockCount = Number(lowStock?.c ?? 0);
  if (stockCount > 0) {
    alerts.push({
      id: "low-stock",
      type: "stock",
      severity: stockCount >= 5 ? "danger" : "warning",
      titleKey: "dash_alert_low_stock",
      message: String(stockCount),
      href: "/inventory",
      count: stockCount,
    });
  }
  const rejectedCount = Number(rejectedClaims?.c ?? 0);
  if (rejectedCount > 0) {
    alerts.push({
      id: "rejected-claims",
      type: "claim",
      severity: "danger",
      titleKey: "dash_alert_rejected_claims",
      message: String(rejectedCount),
      href: "/claims",
      count: rejectedCount,
    });
  }
  const leaveCount = Number(pendingLeave?.c ?? 0);
  if (leaveCount > 0 && (role === "admin" || role === "receptionist")) {
    alerts.push({
      id: "pending-leave",
      type: "leave",
      severity: "warning",
      titleKey: "dash_alert_pending_leave",
      message: String(leaveCount),
      href: "/employees",
      count: leaveCount,
    });
  }
  const outstandingAmt = Number(outstanding?.s ?? 0);
  if (outstandingAmt > 0 && (role === "admin" || role === "accountant")) {
    alerts.push({
      id: "outstanding",
      type: "claim",
      severity: "warning",
      titleKey: "dash_alert_outstanding",
      message: `AED ${outstandingAmt.toLocaleString()}`,
      href: "/invoices",
    });
  }

  const monthRev = Number(revenue?.s ?? 0);
  const lastRev = Number(lastMonthRevenue?.s ?? 0);
  const monthAppt = Number(monthAppts?.c ?? 0);
  const lastAppt = Number(lastMonthAppts?.c ?? 0);
  const newPts = Number(newPatientsMonth?.c ?? 0);
  const lastPts = Number(lastMonthNewPatients?.c ?? 0);

  return {
    role,
    employeeId,
    patients: Number(patients?.c ?? 0),
    employees: Number(employees?.c ?? 0),
    todayAppointments: todayCount,
    yesterdayAppointments: Number(yesterdayAppts?.c ?? 0),
    monthAppointments: monthAppt,
    lastMonthAppointments: lastAppt,
    monthRevenue: monthRev,
    lastMonthRevenue: lastRev,
    newPatientsMonth: newPts,
    lastMonthNewPatients: lastPts,
    outstanding: outstandingAmt,
    pendingClaims: Number(pendingClaims?.c ?? 0),
    rejectedClaims: rejectedCount,
    lowStock: stockCount,
    pendingLeave: leaveCount,
    myTodayAppointments,
    myInProgressTreatments,
    revenueTrend: revenueTrend.map((r) => ({
      day: r.day,
      revenue: Number(r.revenue),
    })),
    appointmentTrend: appointmentTrend.map((r) => ({
      day: r.day,
      count: Number(r.count),
    })),
    todayByStatus: Object.fromEntries(
      todayByStatus.map((r) => [r.status, Number(r.c)]),
    ) as Record<string, number>,
    upcoming,
    recentInvoices: recentInvoices.map((r) => ({
      ...r,
      total: Number(r.total),
      paid: Number(r.paid),
    })),
    lowStockItems: lowStockItems.map((r) => ({
      ...r,
      quantity: Number(r.quantity),
      reorder_level: Number(r.reorder_level),
    })),
    alerts,
    comparisons: {
      revenue: comp(monthRev, lastRev),
      appointments: comp(monthAppt, lastAppt),
      patients: comp(newPts, lastPts),
    },
  };
});
