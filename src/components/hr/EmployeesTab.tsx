import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  createEmployee, deleteEmployee, listEmployees, listJobRoles, listSpecialties, updateEmployee,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Select,
  SidePanel, Table, Textarea,
} from "@/components/ui-kit";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DEPARTMENTS, toDateInput, type EmployeeRow } from "./types";

export function EmployeesTab() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const list = useServerFn(listEmployees);
  const listRoles = useServerFn(listJobRoles);
  const listSpecs = useServerFn(listSpecialties);
  const create = useServerFn(createEmployee);
  const update = useServerFn(updateEmployee);
  const remove = useServerFn(deleteEmployee);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeRow | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data } = useQuery({ queryKey: ["employees"], queryFn: () => list() });
  const { data: roles } = useQuery({ queryKey: ["job-roles"], queryFn: () => listRoles() });
  const { data: specialties } = useQuery({ queryKey: ["specialties"], queryFn: () => listSpecs() });

  const filtered = useMemo(() => {
    const rows = (data ?? []) as EmployeeRow[];
    const term = q.trim().toLowerCase();
    return rows.filter((e) => {
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      if (!term) return true;
      return [
        e.full_name, e.role, e.department, e.employee_no, e.phone, e.email, e.login_username,
      ].some((v) => String(v ?? "").toLowerCase().includes(term));
    });
  }, [data, q, statusFilter]);

  const closePanel = () => { setOpen(false); setEditing(null); };

  const createMut = useMutation({
    mutationFn: (d: any) => create({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["users"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      toast.success(t("employee_saved"));
      closePanel();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const updateMut = useMutation({
    mutationFn: (d: any) => update({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      toast.success(t("employee_saved"));
      closePanel();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const delMut = useMutation({
    mutationFn: (id: number) => remove({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      toast.success(t("deleted"));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pending = createMut.isPending || updateMut.isPending;
  const formError = (createMut.error || updateMut.error) as Error | null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
        <div className="flex flex-1 gap-2 items-center">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="ps-8"
              placeholder={t("search")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select className="w-36" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">{t("all")}</option>
            <option value="active">{t("active")}</option>
            <option value="on_leave">{t("on_leave")}</option>
            <option value="terminated">{t("terminated")}</option>
          </Select>
        </div>
        <Button onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus size={16} />{t("add_employee")}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[
          t("employee_no"), t("full_name"), t("role"), t("department"), t("phone"),
          t("username"), t("salary"), t("status"), t("actions"),
        ]}>
          {filtered.map((e) => (
            <tr key={e.id}>
              <td className="px-4 py-2.5 font-mono text-xs">{e.employee_no ?? "—"}</td>
              <td className="px-4 py-2.5 font-medium">{e.full_name}</td>
              <td className="px-4 py-2.5">{e.role}</td>
              <td className="px-4 py-2.5">{e.department ?? "—"}</td>
              <td className="px-4 py-2.5">{e.phone ?? "—"}</td>
              <td className="px-4 py-2.5 font-mono text-sm">{e.login_username ?? "—"}</td>
              <td className="px-4 py-2.5">AED {Number(e.salary).toLocaleString()}</td>
              <td className="px-4 py-2.5">
                <Badge tone={e.status === "active" ? "success" : e.status === "on_leave" ? "warning" : "danger"}>
                  {t(e.status as any)}
                </Badge>
              </td>
              <td className="px-4 py-2.5 flex gap-1">
                <Button variant="ghost" onClick={() => { setEditing(e); setOpen(true); }}>
                  <Pencil size={14} />
                </Button>
                <Button variant="ghost" onClick={() => setDeleteId(e.id)}>
                  <Trash2 size={14} />
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <ConfirmDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title={t("confirm_delete")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={delMut.isPending}
        onConfirm={() => {
          if (deleteId == null) return;
          delMut.mutate(deleteId, { onSettled: () => setDeleteId(null) });
        }}
      />

      <SidePanel
        open={open}
        onClose={closePanel}
        title={editing ? t("edit_employee") : t("add_employee")}
        widthClass="max-w-2xl"
        flush
      >
        <EmployeeForm
          key={editing?.id ?? "new"}
          employee={editing}
          allEmployees={(data ?? []) as EmployeeRow[]}
          roles={(roles ?? []) as { id: number; name: string }[]}
          specialties={(specialties ?? []) as { id: number; name: string }[]}
          pending={pending}
          error={formError?.message}
          onCancel={closePanel}
          onSubmit={(obj) => {
            if (editing) updateMut.mutate({ ...obj, id: editing.id });
            else createMut.mutate(obj);
          }}
        />
      </SidePanel>
    </div>
  );
}

function EmployeeForm({
  employee, allEmployees, roles, specialties, pending, error, onCancel, onSubmit,
}: {
  employee: EmployeeRow | null;
  allEmployees: EmployeeRow[];
  roles: { id: number; name: string }[];
  specialties: { id: number; name: string }[];
  pending: boolean;
  error?: string;
  onCancel: () => void;
  onSubmit: (d: any) => void;
}) {
  const { t } = useI18n();
  const [createLogin, setCreateLogin] = useState(false);
  const isEdit = !!employee;
  const defaultRole = employee?.role ?? (roles[0]?.name ?? "");
  const managers = allEmployees.filter((e) => e.id !== employee?.id && e.status !== "terminated");

  return (
    <form
      className="flex flex-col h-full min-h-0"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const obj: any = Object.fromEntries(fd.entries());
        obj.salary = Number(obj.salary || 0);
        obj.reporting_to = obj.reporting_to ? Number(obj.reporting_to) : null;
        obj.create_login = !isEdit && createLogin;
        if (!obj.create_login) {
          delete obj.username;
          delete obj.password;
          delete obj.system_role;
        }
        for (const k of [
          "employee_no", "department", "work_location", "specialty", "email", "phone", "address",
          "nationality", "emirates_id", "doh_license_no", "passport_no", "passport_expiry",
          "visa_no", "visa_expiry", "bank_name", "bank_iban", "dob", "emergency_contact_name",
          "emergency_contact_phone", "notes", "hire_date", "contract_end", "probation_end",
        ]) {
          if (obj[k] === "") obj[k] = null;
        }
        onSubmit(obj);
      }}
    >
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("employee_section_basic")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("employee_no")}>
              <Input name="employee_no" defaultValue={employee?.employee_no ?? ""} placeholder="EMP-001" />
            </Field>
            <Field label={t("full_name")}>
              <Input name="full_name" required defaultValue={employee?.full_name ?? ""} />
            </Field>
            <Field label={t("role")}>
              <Select name="role" required defaultValue={defaultRole}>
                {roles.length === 0 ? (
                  <option value="">{t("no_roles_configured")}</option>
                ) : (
                  roles.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)
                )}
                {employee?.role && !roles.some((r) => r.name === employee.role) && (
                  <option value={employee.role}>{employee.role}</option>
                )}
              </Select>
            </Field>
            <Field label={t("department")}>
              <Select name="department" defaultValue={employee?.department ?? ""}>
                <option value="">{t("select")}</option>
                {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                {employee?.department && !(DEPARTMENTS as readonly string[]).includes(employee.department) && (
                  <option value={employee.department}>{employee.department}</option>
                )}
              </Select>
            </Field>
            <Field label={t("work_location")}>
              <Input name="work_location" defaultValue={employee?.work_location ?? ""} />
            </Field>
            <Field label={t("specialty")}>
              <Select name="specialty" defaultValue={employee?.specialty ?? ""}>
                <option value="">
                  {specialties.length === 0 ? t("no_specialties_configured") : t("select_specialty")}
                </option>
                {specialties.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                {employee?.specialty && !specialties.some((s) => s.name === employee.specialty) && (
                  <option value={employee.specialty}>{employee.specialty}</option>
                )}
              </Select>
            </Field>
            <Field label={t("gender")}>
              <Select name="gender" defaultValue={employee?.gender ?? "other"}>
                <option value="male">{t("male")}</option>
                <option value="female">{t("female")}</option>
                <option value="other">{t("other")}</option>
              </Select>
            </Field>
            <Field label={t("dob")}>
              <Input type="date" name="dob" defaultValue={toDateInput(employee?.dob)} />
            </Field>
            <Field label={t("nationality")}>
              <Input name="nationality" defaultValue={employee?.nationality ?? ""} />
            </Field>
            <Field label={t("reporting_to")}>
              <Select name="reporting_to" defaultValue={employee?.reporting_to ? String(employee.reporting_to) : ""}>
                <option value="">{t("none")}</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>{m.full_name}</option>
                ))}
              </Select>
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("employee_section_ids")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("emirates_id")}>
              <Input name="emirates_id" defaultValue={employee?.emirates_id ?? ""} />
            </Field>
            <Field label={t("doh_license_no")}>
              <Input name="doh_license_no" defaultValue={employee?.doh_license_no ?? ""} placeholder="GD16620" />
            </Field>
            <Field label={t("passport_no")}>
              <Input name="passport_no" defaultValue={employee?.passport_no ?? ""} />
            </Field>
            <Field label={t("passport_expiry")}>
              <Input type="date" name="passport_expiry" defaultValue={toDateInput(employee?.passport_expiry)} />
            </Field>
            <Field label={t("visa_no")}>
              <Input name="visa_no" defaultValue={employee?.visa_no ?? ""} />
            </Field>
            <Field label={t("visa_expiry")}>
              <Input type="date" name="visa_expiry" defaultValue={toDateInput(employee?.visa_expiry)} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("employee_section_contact")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("phone")}>
              <Input name="phone" defaultValue={employee?.phone ?? ""} />
            </Field>
            <Field label={t("email")}>
              <Input type="email" name="email" defaultValue={employee?.email ?? ""} />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("address")}>
                <Textarea name="address" rows={2} defaultValue={employee?.address ?? ""} />
              </Field>
            </div>
            <Field label={t("emergency_contact_name")}>
              <Input name="emergency_contact_name" defaultValue={employee?.emergency_contact_name ?? ""} />
            </Field>
            <Field label={t("emergency_contact_phone")}>
              <Input name="emergency_contact_phone" defaultValue={employee?.emergency_contact_phone ?? ""} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("employee_section_employment")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("salary")}>
              <Input type="number" step="0.01" name="salary" defaultValue={employee?.salary ?? 0} />
            </Field>
            <Field label={t("hire_date")}>
              <Input type="date" name="hire_date" defaultValue={toDateInput(employee?.hire_date)} />
            </Field>
            <Field label={t("contract_type")}>
              <Select name="contract_type" defaultValue={employee?.contract_type ?? "permanent"}>
                <option value="permanent">{t("contract_permanent")}</option>
                <option value="fixed_term">{t("contract_fixed_term")}</option>
                <option value="part_time">{t("contract_part_time")}</option>
                <option value="contractor">{t("contract_contractor")}</option>
              </Select>
            </Field>
            <Field label={t("contract_end")}>
              <Input type="date" name="contract_end" defaultValue={toDateInput(employee?.contract_end)} />
            </Field>
            <Field label={t("probation_end")}>
              <Input type="date" name="probation_end" defaultValue={toDateInput(employee?.probation_end)} />
            </Field>
            <Field label={t("status")}>
              <Select name="status" defaultValue={employee?.status ?? "active"}>
                <option value="active">{t("active")}</option>
                <option value="on_leave">{t("on_leave")}</option>
                <option value="terminated">{t("terminated")}</option>
              </Select>
            </Field>
            <Field label={t("bank_name")}>
              <Input name="bank_name" defaultValue={employee?.bank_name ?? ""} />
            </Field>
            <Field label={t("bank_iban")}>
              <Input name="bank_iban" defaultValue={employee?.bank_iban ?? ""} />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("notes")}>
                <Textarea name="notes" rows={3} placeholder={t("employee_notes_placeholder")} defaultValue={employee?.notes ?? ""} />
              </Field>
            </div>
          </div>
        </section>

        {!isEdit && (
          <section className="space-y-3 border-t pt-4">
            <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={createLogin}
                onChange={(e) => setCreateLogin(e.target.checked)}
                className="size-4 rounded border"
              />
              {t("create_login_account")}
            </label>
            <p className="text-xs text-muted-foreground">{t("create_login_account_hint")}</p>
            {createLogin && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("username")}>
                  <Input name="username" minLength={3} required={createLogin} autoComplete="off" />
                </Field>
                <Field label={t("password")}>
                  <Input name="password" type="password" minLength={6} required={createLogin} autoComplete="new-password" />
                </Field>
                <Field label={t("system_access_role")}>
                  <Select name="system_role" defaultValue="receptionist" required={createLogin}>
                    <option value="admin">{t("admin")}</option>
                    <option value="dentist">{t("dentist_role")}</option>
                    <option value="receptionist">{t("receptionist")}</option>
                    <option value="accountant">{t("accountant")}</option>
                    <option value="inventory">{t("inventory_manager")}</option>
                  </Select>
                </Field>
              </div>
            )}
          </section>
        )}

        {isEdit && employee?.login_username && (
          <p className="text-sm text-muted-foreground border-t pt-3">
            {t("linked_login")}: <span className="font-mono text-foreground">{employee.login_username}</span>
            {employee.system_role ? ` (${employee.system_role})` : ""}
            {employee.manager_name ? ` · ${t("reporting_to")}: ${employee.manager_name}` : ""}
          </p>
        )}

        {error && <p className="text-destructive text-sm">{error}</p>}
      </div>

      <div className="shrink-0 border-t px-5 py-3 flex justify-end gap-2 bg-card">
        <Button type="button" variant="secondary" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={pending || (!isEdit && roles.length === 0)}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
