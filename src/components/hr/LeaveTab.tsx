import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  createLeaveRequest, getLeaveBalances, getLeavePolicySettings, listEmployees,
  listLeaveEncashments, listLeaveRequests, listLeaveTypes, reviewLeaveEncashment,
  reviewLeaveRequest, runLeaveYearCarryOver, runMonthlyLeaveAccrual,
  setEmployeeLeaveEntitlement, bulkSetLeaveEntitlement, updateLeavePolicySettings,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Table, Textarea,
} from "@/components/ui-kit";
import { Check, Plus, X, Play, ArrowRightLeft, Banknote, Users } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";

type LeaveView = "requests" | "balances" | "encashment" | "policy";

type LeaveRequestRow = {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_role?: string;
  employee_department?: string | null;
  employee_no?: string | null;
  leave_type_id: number;
  leave_type_name: string;
  leave_type_default_days?: number;
  leave_type_accrues?: number;
  leave_type_paid?: number;
  leave_type_encashable?: number;
  leave_type_carry_max?: number | null;
  start_date: string;
  end_date: string;
  days: number;
  reason?: string | null;
  status: string;
  approver_name?: string | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  created_at?: string;
};

type BalanceRow = {
  employee_id: number;
  employee_name: string;
  leave_type_id: number;
  leave_type_name: string;
  annual_days: number;
  monthly_accrual: number;
  opening: number;
  accrued: number;
  used: number;
  encashed: number;
  remaining: number;
  accrues_monthly?: number;
};

type EmployeeBalanceSummary = {
  employee_id: number;
  employee_name: string;
  rows: BalanceRow[];
  totalRemaining: number;
  typeCount: number;
};

function groupBalancesByEmployee(rows: BalanceRow[]): EmployeeBalanceSummary[] {
  const map = new Map<number, EmployeeBalanceSummary>();
  for (const b of rows) {
    let group = map.get(b.employee_id);
    if (!group) {
      group = {
        employee_id: b.employee_id,
        employee_name: b.employee_name,
        rows: [],
        totalRemaining: 0,
        typeCount: 0,
      };
      map.set(b.employee_id, group);
    }
    group.rows.push(b);
    group.totalRemaining += Number(b.remaining ?? 0);
    group.typeCount += 1;
  }
  for (const g of map.values()) {
    g.rows.sort((a, b) => a.leave_type_name.localeCompare(b.leave_type_name));
  }
  return Array.from(map.values()).sort((a, b) => a.employee_name.localeCompare(b.employee_name));
}

function fmtDate(v: string | null | undefined) {
  if (!v) return "—";
  return String(v).slice(0, 10);
}

function fmtDateTime(v: string | null | undefined) {
  if (!v) return "—";
  const s = String(v);
  return s.length > 16 ? s.slice(0, 16).replace("T", " ") : s.replace("T", " ");
}

function EmployeeNameButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="font-medium text-primary hover:underline text-start"
    >
      {name}
    </button>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-0.5 sm:gap-3 py-1.5 border-b border-border/60 last:border-0">
      <dt className="text-xs text-muted-foreground sm:w-36 shrink-0">{label}</dt>
      <dd className="text-sm flex-1">{value ?? "—"}</dd>
    </div>
  );
}

function LeaveRequestDetailModal({
  request, open, onClose, t,
}: {
  request: LeaveRequestRow | null;
  open: boolean;
  onClose: () => void;
  t: (k: string) => string;
}) {
  if (!request) return null;

  return (
    <Modal open={open} onClose={onClose} title={t("leave_request_details")}>
      <div className="space-y-4">
        <section>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
            {t("employees")}
          </h4>
          <dl>
            <DetailRow label={t("full_name")} value={request.employee_name} />
            <DetailRow label={t("role")} value={request.employee_role} />
            <DetailRow label={t("department")} value={request.employee_department} />
            {request.employee_no && (
              <DetailRow label="#" value={request.employee_no} />
            )}
          </dl>
        </section>

        <section>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
            {t("leave_type_details")}
          </h4>
          <dl>
            <DetailRow label={t("hr_leave_type")} value={request.leave_type_name} />
            <DetailRow
              label={t("leave_type_default_days")}
              value={request.leave_type_default_days != null ? Number(request.leave_type_default_days) : "—"}
            />
            <DetailRow
              label={t("leave_accrues")}
              value={Number(request.leave_type_accrues) ? t("yes") : "—"}
            />
            <DetailRow
              label={t("paid")}
              value={Number(request.leave_type_paid) ? t("yes") : "—"}
            />
            <DetailRow
              label={t("leave_allow_encashment")}
              value={Number(request.leave_type_encashable) ? t("yes") : "—"}
            />
            {request.leave_type_carry_max != null && (
              <DetailRow
                label={t("leave_type_carry_max")}
                value={Number(request.leave_type_carry_max)}
              />
            )}
          </dl>
        </section>

        <section>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
            {t("hr_leave_requests")}
          </h4>
          <dl>
            <DetailRow label={t("from_date")} value={fmtDate(request.start_date)} />
            <DetailRow label={t("to_date")} value={fmtDate(request.end_date)} />
            <DetailRow label={t("days")} value={Number(request.days)} />
            <DetailRow label={t("reason")} value={request.reason || "—"} />
            <DetailRow label={t("reporting_to")} value={request.approver_name} />
            <DetailRow
              label={t("status")}
              value={
                <Badge tone={
                  request.status === "approved" ? "success"
                    : request.status === "rejected" ? "danger"
                      : request.status === "pending" ? "warning" : "default"
                }>
                  {t(request.status as any)}
                </Badge>
              }
            />
            <DetailRow label={t("created_at")} value={fmtDateTime(request.created_at)} />
            {request.reviewed_at && (
              <DetailRow label={t("reviewed_at")} value={fmtDateTime(request.reviewed_at)} />
            )}
            {request.reviewed_by_name && (
              <DetailRow label={t("reviewed_by")} value={request.reviewed_by_name} />
            )}
            {request.review_notes && (
              <DetailRow label={t("review_notes")} value={request.review_notes} />
            )}
          </dl>
        </section>
      </div>
    </Modal>
  );
}

function EmployeeBalancesModal({
  employeeId, employeeName, balances, open, onClose, onSaveEntitlement, saving, t,
}: {
  employeeId: number | null;
  employeeName: string;
  balances: BalanceRow[];
  open: boolean;
  onClose: () => void;
  onSaveEntitlement: (d: { employee_id: number; leave_type_id: number; annual_days: number }) => void;
  saving: boolean;
  t: (k: string) => string;
}) {
  const rows = useMemo(
    () => (employeeId ? balances.filter((b) => b.employee_id === employeeId) : []),
    [balances, employeeId],
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t("leave_employee_balances")}
      widthClass="max-w-[min(96vw,80rem)]"
    >
      <p className="text-base font-semibold mb-1">{employeeName}</p>
      <p className="text-sm text-muted-foreground mb-4">{t("leave_edit_entitlement_hint")}</p>
      {rows.length === 0 ? (
        <EmptyState label={t("no_data")} />
      ) : (
        <div className="overflow-x-auto -mx-1">
          <Table head={[
            t("hr_leave_type"), t("leave_annual"), t("leave_monthly"), t("leave_opening"),
            t("leave_accrued"), t("hr_used"), t("leave_encashed"), t("hr_remaining"),
          ]}>
            {rows.map((b) => (
              <tr key={b.leave_type_id}>
                <td className="px-4 py-3 font-medium min-w-[140px]">
                  <div className="text-sm">{b.leave_type_name}</div>
                  {Number(b.accrues_monthly) ? (
                    <span className="inline-block mt-1.5"><Badge tone="info">{t("leave_accrues")}</Badge></span>
                  ) : null}
                </td>
                <td className="px-4 py-3 min-w-[88px]">
                  <Input
                    type="number"
                    step="0.5"
                    className="h-9 w-24 text-sm"
                    defaultValue={Number(b.annual_days)}
                    key={`modal-ent-${b.employee_id}-${b.leave_type_id}-${b.annual_days}`}
                    disabled={saving}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isNaN(v) || v === Number(b.annual_days)) return;
                      onSaveEntitlement({
                        employee_id: b.employee_id,
                        leave_type_id: b.leave_type_id,
                        annual_days: v,
                      });
                    }}
                  />
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{Number(b.monthly_accrual).toFixed(2)}</td>
                <td className="px-4 py-3 text-sm whitespace-nowrap">{Number(b.opening ?? 0).toFixed(1)}</td>
                <td className="px-4 py-3 text-sm whitespace-nowrap">{Number(b.accrued ?? 0).toFixed(1)}</td>
                <td className="px-4 py-3 text-sm whitespace-nowrap">{Number(b.used ?? 0).toFixed(1)}</td>
                <td className="px-4 py-3 text-sm whitespace-nowrap">{Number(b.encashed ?? 0).toFixed(1)}</td>
                <td className="px-4 py-3 text-sm font-semibold whitespace-nowrap">{Number(b.remaining ?? 0).toFixed(1)}</td>
              </tr>
            ))}
          </Table>
        </div>
      )}
    </Modal>
  );
}

function BulkEntitlementModal({
  open, onClose, types, employees, onApply, pending, t,
}: {
  open: boolean;
  onClose: () => void;
  types: any[];
  employees: any[];
  onApply: (d: { leave_type_id: number; annual_days: number; employee_ids?: number[] }) => void;
  pending: boolean;
  t: (k: string) => string;
}) {
  const [scope, setScope] = useState<"all" | "selected">("all");
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(employees.map((e) => e.id)));
  const clearAll = () => setSelected(new Set());

  return (
    <Modal open={open} onClose={onClose} title={t("leave_bulk_entitlement")}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const leave_type_id = Number(fd.get("leave_type_id"));
          const annual_days = Number(fd.get("annual_days"));
          if (!leave_type_id || Number.isNaN(annual_days)) return;
          onApply({
            leave_type_id,
            annual_days,
            employee_ids: scope === "all" ? undefined : Array.from(selected),
          });
        }}
      >
        <p className="text-xs text-muted-foreground">{t("leave_bulk_hint")}</p>
        <Field label={t("hr_leave_type")}>
          <Select name="leave_type_id" required defaultValue={types[0]?.id ?? ""}>
            {types.map((lt) => (
              <option key={lt.id} value={lt.id}>{lt.name}</option>
            ))}
          </Select>
        </Field>
        <Field label={t("leave_annual")}>
          <Input type="number" name="annual_days" step="0.5" min={0} max={365} required defaultValue={30} />
        </Field>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="scope"
              checked={scope === "all"}
              onChange={() => setScope("all")}
              className="size-4"
            />
            {t("leave_bulk_all_staff")} ({employees.length})
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="scope"
              checked={scope === "selected"}
              onChange={() => setScope("selected")}
              className="size-4"
            />
            {t("leave_bulk_selected")}
          </label>
        </div>

        {scope === "selected" && (
          <div className="border rounded-lg p-3 max-h-48 overflow-y-auto space-y-1">
            <div className="flex gap-2 mb-2">
              <Button type="button" variant="ghost" onClick={selectAll}>{t("select_all")}</Button>
              <Button type="button" variant="ghost" onClick={clearAll}>{t("clear_selection")}</Button>
            </div>
            {employees.map((e) => (
              <label key={e.id} className="flex items-center gap-2 text-sm py-0.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.has(e.id)}
                  onChange={() => toggle(e.id)}
                  className="size-4"
                />
                {e.full_name}
                {e.department ? <span className="text-muted-foreground text-xs">· {e.department}</span> : null}
              </label>
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>{t("cancel")}</Button>
          <Button
            type="submit"
            disabled={pending || (scope === "selected" && selected.size === 0)}
          >
            {t("leave_bulk_apply")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function LeaveTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listReq = useServerFn(listLeaveRequests);
  const listTypes = useServerFn(listLeaveTypes);
  const listEmp = useServerFn(listEmployees);
  const balancesFn = useServerFn(getLeaveBalances);
  const create = useServerFn(createLeaveRequest);
  const review = useServerFn(reviewLeaveRequest);
  const listEnc = useServerFn(listLeaveEncashments);
  const reviewEnc = useServerFn(reviewLeaveEncashment);
  const runAccrual = useServerFn(runMonthlyLeaveAccrual);
  const runCarry = useServerFn(runLeaveYearCarryOver);
  const setEnt = useServerFn(setEmployeeLeaveEntitlement);
  const bulkEnt = useServerFn(bulkSetLeaveEntitlement);
  const getPol = useServerFn(getLeavePolicySettings);
  const setPol = useServerFn(updateLeavePolicySettings);

  const [open, setOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [detailRequest, setDetailRequest] = useState<LeaveRequestRow | null>(null);
  const [detailEmployee, setDetailEmployee] = useState<{ id: number; name: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("pending");
  const [view, setView] = useState<LeaveView>("requests");
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [accrualPeriod, setAccrualPeriod] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
  );
  const [encPeriod, setEncPeriod] = useState(accrualPeriod);

  const { data: requests } = useQuery({
    queryKey: ["leave-requests", statusFilter],
    queryFn: () => listReq({ data: { status: statusFilter } }),
    enabled: view === "requests",
  });
  const { data: types } = useQuery({ queryKey: ["leave-types"], queryFn: () => listTypes() });
  const { data: employees } = useQuery({ queryKey: ["employees"], queryFn: () => listEmp() });
  const { data: balances } = useQuery({
    queryKey: ["leave-balances", year],
    queryFn: () => balancesFn({ data: { year } }),
    enabled: view === "balances" || !!detailEmployee,
  });
  const { data: encashments } = useQuery({
    queryKey: ["leave-encashments"],
    queryFn: () => listEnc({ data: { status: "all" } }),
    enabled: view === "encashment",
  });
  const { data: policy } = useQuery({
    queryKey: ["leave-policy"],
    queryFn: () => getPol(),
    enabled: view === "policy",
  });

  const invalidateLeave = () => {
    qc.invalidateQueries({ queryKey: ["leave-requests"] });
    qc.invalidateQueries({ queryKey: ["leave-balances"] });
    qc.invalidateQueries({ queryKey: ["leave-encashments"] });
    qc.invalidateQueries({ queryKey: ["hr-overview"] });
    qc.invalidateQueries({ queryKey: ["my-hr-portal"] });
    qc.invalidateQueries({ queryKey: ["payroll"] });
  };

  const createMut = useMutation({
    mutationFn: (d: any) => create({ data: d }),
    onSuccess: () => { invalidateLeave(); setOpen(false); toast.success(t("leave_request_created")); },
    onError: (e: Error) => toast.error(e.message),
  });
  const reviewMut = useMutation({
    mutationFn: (d: { id: number; status: "approved" | "rejected" | "cancelled" }) => review({ data: d }),
    onSuccess: () => { invalidateLeave(); toast.success(t("leave_reviewed")); },
    onError: (e: Error) => toast.error(e.message),
  });
  const accrualMut = useMutation({
    mutationFn: (period: string) => runAccrual({ data: { period } }),
    onSuccess: (r: any) => {
      invalidateLeave();
      toast.success(t("leave_accrual_done").replace("{n}", String(r.accrued)).replace("{s}", String(r.skipped)));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const carryMut = useMutation({
    mutationFn: (from_year: number) => runCarry({ data: { from_year } }),
    onSuccess: (r: any) => {
      invalidateLeave();
      toast.success(t("leave_carry_done").replace("{n}", String(r.carried)).replace("{y}", String(r.toYear)));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const encMut = useMutation({
    mutationFn: (d: { id: number; status: "approved" | "rejected"; payroll_period?: string }) =>
      reviewEnc({ data: d }),
    onSuccess: (r: any) => {
      invalidateLeave();
      if (r.amount != null) {
        toast.success(t("leave_encash_approved").replace("{amount}", Number(r.amount).toFixed(2)));
      } else {
        toast.success(t("leave_reviewed"));
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const entMut = useMutation({
    mutationFn: (d: { employee_id: number; leave_type_id: number; annual_days: number }) =>
      setEnt({ data: d }),
    onSuccess: () => { invalidateLeave(); toast.success(t("leave_entitlement_saved")); },
    onError: (e: Error) => toast.error(e.message),
  });
  const bulkMut = useMutation({
    mutationFn: (d: { leave_type_id: number; annual_days: number; employee_ids?: number[] }) =>
      bulkEnt({ data: d }),
    onSuccess: (r: any) => {
      invalidateLeave();
      setBulkOpen(false);
      toast.success(t("leave_bulk_done").replace("{n}", String(r.updated)));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const polMut = useMutation({
    mutationFn: (d: any) => setPol({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-policy"] });
      toast.success(t("leave_policy_saved"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const activeStaff = ((employees ?? []) as any[]).filter((e) => e.status !== "terminated");
  const balanceRows = (balances ?? []) as BalanceRow[];
  const employeeBalances = useMemo(() => groupBalancesByEmployee(balanceRows), [balanceRows]);
  const views: { id: LeaveView; label: string }[] = [
    { id: "requests", label: t("hr_leave_requests") },
    { id: "balances", label: t("hr_leave_balances") },
    { id: "encashment", label: t("leave_encashment") },
    { id: "policy", label: t("leave_policy") },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {views.map((v) => (
            <Button key={v.id} variant={view === v.id ? "primary" : "secondary"} onClick={() => setView(v.id)}>
              {v.label}
            </Button>
          ))}
        </div>
        <Button onClick={() => setOpen(true)}><Plus size={16} />{t("hr_request_leave")}</Button>
      </div>

      {view === "balances" && (
        <div className="space-y-3">
          <Card className="!p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-28">
                <Field label={t("year")}>
                  <Input type="number" value={year} onChange={(e) => setYear(Number(e.target.value) || year)} />
                </Field>
              </div>
              <div className="w-36">
                <Field label={t("leave_accrual_period")}>
                  <Input value={accrualPeriod} onChange={(e) => setAccrualPeriod(e.target.value)} placeholder="2026-07" />
                </Field>
              </div>
              <Button
                onClick={() => accrualMut.mutate(accrualPeriod)}
                disabled={accrualMut.isPending}
              >
                <Play size={14} />{t("leave_run_accrual")}
              </Button>
              <Button
                variant="secondary"
                onClick={() => carryMut.mutate(year)}
                disabled={carryMut.isPending}
              >
                <ArrowRightLeft size={14} />{t("leave_run_carry").replace("{y}", String(year))}
              </Button>
              <Button variant="secondary" onClick={() => setBulkOpen(true)}>
                <Users size={14} />{t("leave_bulk_entitlement")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">{t("leave_accrual_hint")}</p>
          </Card>

          {employeeBalances.length === 0 ? (
            <Card><EmptyState label={t("no_data")} /></Card>
          ) : (
            <Table head={[
              t("full_name"), t("hr_leave_type"), t("hr_remaining"), t("actions"),
            ]}>
              {employeeBalances.map((emp) => (
                <tr
                  key={emp.employee_id}
                  className="cursor-pointer hover:bg-accent/40"
                  onClick={() => setDetailEmployee({ id: emp.employee_id, name: emp.employee_name })}
                >
                  <td className="px-4 py-2.5">
                    <EmployeeNameButton
                      name={emp.employee_name}
                      onClick={() => setDetailEmployee({ id: emp.employee_id, name: emp.employee_name })}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {t("leave_types_count").replace("{n}", String(emp.typeCount))}
                  </td>
                  <td className="px-4 py-2.5 font-semibold">{emp.totalRemaining.toFixed(1)}</td>
                  <td className="px-4 py-2.5">
                    <Button
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailEmployee({ id: emp.employee_id, name: emp.employee_name });
                      }}
                    >
                      {t("view_details")}
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {view === "requests" && (
        <>
          <Select className="w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)}>
            <option value="pending">{t("pending")}</option>
            <option value="approved">{t("approved")}</option>
            <option value="rejected">{t("rejected")}</option>
            <option value="all">{t("all")}</option>
          </Select>
          {(!requests || requests.length === 0) ? (
            <Card><EmptyState label={t("no_data")} /></Card>
          ) : (
            <Table head={[
              t("full_name"), t("hr_leave_type"), t("from_date"), t("to_date"), t("days"),
              t("reporting_to"), t("reason"), t("status"), t("actions"),
            ]}>
              {(requests as LeaveRequestRow[]).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5">
                    <EmployeeNameButton
                      name={r.employee_name}
                      onClick={() => setDetailRequest(r)}
                    />
                  </td>
                  <td className="px-4 py-2.5">{r.leave_type_name}</td>
                  <td className="px-4 py-2.5">{fmtDate(r.start_date)}</td>
                  <td className="px-4 py-2.5">{fmtDate(r.end_date)}</td>
                  <td className="px-4 py-2.5">{Number(r.days)}</td>
                  <td className="px-4 py-2.5">{r.approver_name ?? "—"}</td>
                  <td className="px-4 py-2.5 max-w-[160px] truncate">{r.reason ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={
                      r.status === "approved" ? "success"
                        : r.status === "rejected" ? "danger"
                          : r.status === "pending" ? "warning" : "default"
                    }>
                      {t(r.status as any)}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex gap-1">
                      <Button variant="ghost" onClick={() => setDetailRequest(r)}>
                        {t("view_details")}
                      </Button>
                      {r.status === "pending" && (
                        <>
                          <Button variant="success" disabled={reviewMut.isPending}
                            onClick={() => reviewMut.mutate({ id: r.id, status: "approved" })}>
                            <Check size={14} />
                          </Button>
                          <Button variant="danger" disabled={reviewMut.isPending}
                            onClick={() => reviewMut.mutate({ id: r.id, status: "rejected" })}>
                            <X size={14} />
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </>
      )}

      {view === "encashment" && (
        <div className="space-y-3">
          <Card className="!p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-36">
                <Field label={t("leave_payroll_period")}>
                  <Input value={encPeriod} onChange={(e) => setEncPeriod(e.target.value)} />
                </Field>
              </div>
              <p className="text-xs text-muted-foreground pb-2">{t("leave_encash_payroll_hint")}</p>
              <Link to="/payroll"><Button variant="secondary"><Banknote size={14} />{t("payroll")}</Button></Link>
            </div>
          </Card>
          {(!encashments || encashments.length === 0) ? (
            <Card><EmptyState label={t("no_data")} /></Card>
          ) : (
            <Table head={[
              t("full_name"), t("hr_leave_type"), t("days"), t("leave_daily_rate"),
              t("amount"), t("status"), t("leave_payroll_period"), t("actions"),
            ]}>
              {(encashments as any[]).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-medium">{r.employee_name}</td>
                  <td className="px-4 py-2.5">{r.leave_type_name}</td>
                  <td className="px-4 py-2.5">{Number(r.days)}</td>
                  <td className="px-4 py-2.5">AED {Number(r.daily_rate).toFixed(2)}</td>
                  <td className="px-4 py-2.5 font-semibold">AED {Number(r.amount).toFixed(2)}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={
                      r.status === "approved" || r.status === "paid" ? "success"
                        : r.status === "rejected" ? "danger" : "warning"
                    }>
                      {t(r.status as any)}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{r.payroll_period ?? "—"}</td>
                  <td className="px-4 py-2.5">
                    {r.status === "pending" && (
                      <div className="flex gap-1">
                        <Button
                          variant="success"
                          disabled={encMut.isPending}
                          onClick={() => encMut.mutate({
                            id: r.id, status: "approved", payroll_period: encPeriod,
                          })}
                        >
                          <Check size={14} />{t("approve")}
                        </Button>
                        <Button
                          variant="danger"
                          disabled={encMut.isPending}
                          onClick={() => encMut.mutate({ id: r.id, status: "rejected" })}
                        >
                          <X size={14} />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      )}

      {view === "policy" && policy && (
        <Card className="max-w-lg space-y-3">
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              polMut.mutate({
                carry_over_enabled: fd.get("carry_over_enabled") === "on",
                carry_over_max_days: Number(fd.get("carry_over_max_days")),
                encashment_day_divisor: Number(fd.get("encashment_day_divisor")),
              });
            }}
          >
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="carry_over_enabled"
                defaultChecked={policy.carry_over_enabled}
                className="size-4"
              />
              {t("leave_carry_enabled")}
            </label>
            <Field label={t("leave_carry_max")}>
              <Input
                type="number"
                step="0.5"
                name="carry_over_max_days"
                defaultValue={policy.carry_over_max_days}
              />
            </Field>
            <Field label={t("leave_day_divisor")}>
              <Input
                type="number"
                name="encashment_day_divisor"
                defaultValue={policy.encashment_day_divisor}
              />
            </Field>
            <p className="text-xs text-muted-foreground">{t("leave_day_divisor_hint")}</p>
            <Button type="submit" disabled={polMut.isPending}>{t("save")}</Button>
          </form>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t("hr_request_leave")}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            createMut.mutate({
              employee_id: Number(fd.get("employee_id")),
              leave_type_id: Number(fd.get("leave_type_id")),
              start_date: String(fd.get("start_date")),
              end_date: String(fd.get("end_date")),
              reason: String(fd.get("reason") || "") || null,
            });
          }}
        >
          <Field label={t("employees")}>
            <Select name="employee_id" required defaultValue="">
              <option value="" disabled>{t("select")}</option>
              {activeStaff.map((e) => (
                <option key={e.id} value={e.id}>{e.full_name}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("hr_leave_type")}>
            <Select name="leave_type_id" required defaultValue={(types as any[])?.[0]?.id ?? ""}>
              {((types ?? []) as any[]).map((lt) => (
                <option key={lt.id} value={lt.id}>{lt.name}</option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("from_date")}><Input type="date" name="start_date" required /></Field>
            <Field label={t("to_date")}><Input type="date" name="end_date" required /></Field>
          </div>
          <Field label={t("reason")}><Textarea name="reason" rows={2} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button type="submit" disabled={createMut.isPending}>{t("save")}</Button>
          </div>
        </form>
      </Modal>

      <LeaveRequestDetailModal
        request={detailRequest}
        open={!!detailRequest}
        onClose={() => setDetailRequest(null)}
        t={t}
      />

      <EmployeeBalancesModal
        employeeId={detailEmployee?.id ?? null}
        employeeName={detailEmployee?.name ?? ""}
        balances={balanceRows}
        open={!!detailEmployee}
        onClose={() => setDetailEmployee(null)}
        onSaveEntitlement={(d) => entMut.mutate(d)}
        saving={entMut.isPending}
        t={t}
      />

      <BulkEntitlementModal
        key={bulkOpen ? "open" : "closed"}
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        types={(types ?? []) as any[]}
        employees={activeStaff}
        onApply={(d) => bulkMut.mutate(d)}
        pending={bulkMut.isPending}
        t={t}
      />
    </div>
  );
}
