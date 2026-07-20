import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  createLeaveEncashment, createLeaveRequest, createMyDocument, getEmployeeDocumentFile, getMyHrPortal,
  listLeaveTypes, reviewLeaveRequest, updateMyHrProfile,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Table, Textarea,
} from "@/components/ui-kit";
import { Check, Download, Plus, X, Banknote } from "lucide-react";
import { toast } from "sonner";
import { DOC_TYPES, toDateInput, toTimeInput } from "@/components/hr/types";

export const Route = createFileRoute("/_app/hr")({
  validateSearch: (s: Record<string, unknown>): { tab: string } => ({
    tab: typeof s.tab === "string" ? s.tab : "home",
  }),
  component: Page,
});

type PortalTab = "home" | "profile" | "leave" | "attendance" | "documents" | "approvals";

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
        active
          ? "border-primary text-primary"
          : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Page() {
  const { t } = useI18n();
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const tab = (["home", "profile", "leave", "attendance", "documents", "approvals"].includes(search.tab)
    ? search.tab
    : "home") as PortalTab;
  const setTab = (next: PortalTab) => navigate({ search: { tab: next }, resetScroll: false });

  const portalFn = useServerFn(getMyHrPortal);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["my-hr-portal"],
    queryFn: () => portalFn(),
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("hr_portal")} />
        <Card><EmptyState label={t("loading")} /></Card>
      </div>
    );
  }

  if (!data.linked || !data.employee) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("hr_portal")} />
        <Card>
          <div className="py-8 text-center space-y-2">
            <p className="font-medium">{t("hr_no_linked_profile")}</p>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">{t("hr_no_linked_profile_hint")}</p>
          </div>
        </Card>
      </div>
    );
  }

  const emp = data.employee;
  const tabs: { id: PortalTab; label: string; badge?: number }[] = [
    { id: "home", label: t("hr_overview") },
    { id: "profile", label: t("hr_my_profile") },
    { id: "leave", label: t("hr_leave") },
    { id: "attendance", label: t("hr_attendance") },
    { id: "documents", label: t("hr_documents") },
    {
      id: "approvals",
      label: t("hr_pending_approvals"),
      badge: data.pending_approvals.length || undefined,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title={t("hr_portal")} />
      <Card className="!p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-lg">{emp.full_name}</div>
            <div className="text-sm text-muted-foreground">
              {emp.role}
              {emp.department ? ` · ${emp.department}` : ""}
              {emp.manager_name ? ` · ${t("reporting_to")}: ${emp.manager_name}` : ""}
            </div>
          </div>
          <Badge tone={emp.status === "active" ? "success" : emp.status === "on_leave" ? "warning" : "danger"}>
            {t(emp.status as any)}
          </Badge>
        </div>
      </Card>

      <div className="flex flex-wrap gap-1 border-b">
        {tabs.map((tb) => (
          <TabBtn key={tb.id} active={tab === tb.id} onClick={() => setTab(tb.id)}>
            {tb.label}
            {tb.badge ? (
              <span className="ms-1.5 inline-flex items-center justify-center rounded-full bg-warning/30 text-[10px] px-1.5 min-w-5">
                {tb.badge}
              </span>
            ) : null}
          </TabBtn>
        ))}
      </div>

      {tab === "home" && (
        <HomeSection
          data={data}
          t={t}
          onNavigate={setTab}
        />
      )}
      {tab === "profile" && (
        <ProfileSection employee={emp} onSaved={() => refetch()} />
      )}
      {tab === "leave" && (
        <LeaveSection
          balances={data.balances as any[]}
          requests={data.leave_requests as any[]}
          encashments={(data as any).encashments ?? []}
          onChanged={() => refetch()}
        />
      )}
      {tab === "attendance" && (
        <AttendanceSection rows={data.attendance as any[]} />
      )}
      {tab === "documents" && (
        <DocumentsSection docs={data.documents as any[]} onChanged={() => refetch()} />
      )}
      {tab === "approvals" && (
        <ApprovalsSection rows={data.pending_approvals as any[]} onChanged={() => refetch()} />
      )}
    </div>
  );
}

function HomeSection({
  data, t, onNavigate,
}: {
  data: any;
  t: (k: string) => string;
  onNavigate: (tab: PortalTab) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(data.balances as any[]).slice(0, 4).map((b) => {
          const remaining = Number(b.remaining ?? 0);
          return (
            <Card key={b.leave_type_id} className="!p-4">
              <div className="text-xs text-muted-foreground">{b.leave_type_name}</div>
              <div className="text-2xl font-semibold mt-1">{remaining.toFixed(1)}</div>
              <div className="text-[11px] text-muted-foreground">
                {t("hr_remaining")} · {t("leave_accrued")} {Number(b.accrued ?? 0).toFixed(1)}
              </div>
            </Card>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onNavigate("leave")}><Plus size={14} />{t("hr_request_leave")}</Button>
        <Button variant="secondary" onClick={() => onNavigate("profile")}>{t("hr_my_profile")}</Button>
        <Button variant="secondary" onClick={() => onNavigate("documents")}>{t("hr_documents")}</Button>
        {data.pending_approvals.length > 0 && (
          <Button variant="secondary" onClick={() => onNavigate("approvals")}>
            {t("hr_pending_approvals")} ({data.pending_approvals.length})
          </Button>
        )}
      </div>
      {data.direct_reports.length > 0 && (
        <Card>
          <h3 className="font-semibold text-sm mb-2">{t("hr_direct_reports")}</h3>
          <ul className="text-sm space-y-1">
            {data.direct_reports.map((r: any) => (
              <li key={r.id} className="flex justify-between gap-2">
                <span>{r.full_name}</span>
                <span className="text-muted-foreground">{r.role}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function ProfileSection({ employee, onSaved }: { employee: any; onSaved: () => void }) {
  const { t } = useI18n();
  const update = useServerFn(updateMyHrProfile);
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: (d: any) => update({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-hr-portal"] });
      qc.invalidateQueries({ queryKey: ["employees"] });
      toast.success(t("employee_saved"));
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const obj: any = Object.fromEntries(fd.entries());
          for (const k of Object.keys(obj)) {
            if (obj[k] === "") obj[k] = null;
          }
          mut.mutate(obj);
        }}
      >
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("employee_section_basic")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("full_name")}>
              <Input name="full_name" required defaultValue={employee.full_name ?? ""} />
            </Field>
            <Field label={t("specialty")}>
              <Input name="specialty" defaultValue={employee.specialty ?? ""} />
            </Field>
            <Field label={t("work_location")}>
              <Input name="work_location" defaultValue={employee.work_location ?? ""} />
            </Field>
            <Field label={t("gender")}>
              <Select name="gender" defaultValue={employee.gender ?? "other"}>
                <option value="male">{t("male")}</option>
                <option value="female">{t("female")}</option>
                <option value="other">{t("other")}</option>
              </Select>
            </Field>
            <Field label={t("dob")}>
              <Input type="date" name="dob" defaultValue={toDateInput(employee.dob)} />
            </Field>
            <Field label={t("nationality")}>
              <Input name="nationality" defaultValue={employee.nationality ?? ""} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("employee_section_ids")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("emirates_id")}>
              <Input name="emirates_id" defaultValue={employee.emirates_id ?? ""} />
            </Field>
            <Field label={t("doh_license_no")}>
              <Input name="doh_license_no" defaultValue={employee.doh_license_no ?? ""} />
            </Field>
            <Field label={t("passport_no")}>
              <Input name="passport_no" defaultValue={employee.passport_no ?? ""} />
            </Field>
            <Field label={t("passport_expiry")}>
              <Input type="date" name="passport_expiry" defaultValue={toDateInput(employee.passport_expiry)} />
            </Field>
            <Field label={t("visa_no")}>
              <Input name="visa_no" defaultValue={employee.visa_no ?? ""} />
            </Field>
            <Field label={t("visa_expiry")}>
              <Input type="date" name="visa_expiry" defaultValue={toDateInput(employee.visa_expiry)} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("employee_section_contact")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("phone")}>
              <Input name="phone" defaultValue={employee.phone ?? ""} />
            </Field>
            <Field label={t("email")}>
              <Input type="email" name="email" defaultValue={employee.email ?? ""} />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("address")}>
                <Textarea name="address" rows={2} defaultValue={employee.address ?? ""} />
              </Field>
            </div>
            <Field label={t("emergency_contact_name")}>
              <Input name="emergency_contact_name" defaultValue={employee.emergency_contact_name ?? ""} />
            </Field>
            <Field label={t("emergency_contact_phone")}>
              <Input name="emergency_contact_phone" defaultValue={employee.emergency_contact_phone ?? ""} />
            </Field>
            <Field label={t("bank_name")}>
              <Input name="bank_name" defaultValue={employee.bank_name ?? ""} />
            </Field>
            <Field label={t("bank_iban")}>
              <Input name="bank_iban" defaultValue={employee.bank_iban ?? ""} />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("notes")}>
                <Textarea name="notes" rows={2} defaultValue={employee.notes ?? ""} />
              </Field>
            </div>
          </div>
        </section>

        <p className="text-xs text-muted-foreground">{t("hr_profile_readonly_hint")}</p>
        <div className="flex justify-end">
          <Button type="submit" disabled={mut.isPending}>{t("save")}</Button>
        </div>
      </form>
    </Card>
  );
}

function LeaveSection({
  balances, requests, encashments, onChanged,
}: {
  balances: any[];
  requests: any[];
  encashments: any[];
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [encOpen, setEncOpen] = useState(false);
  const listTypes = useServerFn(listLeaveTypes);
  const create = useServerFn(createLeaveRequest);
  const createEnc = useServerFn(createLeaveEncashment);
  const { data: types } = useQuery({ queryKey: ["leave-types"], queryFn: () => listTypes() });
  const qc = useQueryClient();

  const createMut = useMutation({
    mutationFn: (d: any) => create({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-hr-portal"] });
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      setOpen(false);
      toast.success(t("leave_request_created"));
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const encMut = useMutation({
    mutationFn: (d: any) => createEnc({ data: d }),
    onSuccess: (r: any) => {
      qc.invalidateQueries({ queryKey: ["my-hr-portal"] });
      setEncOpen(false);
      toast.success(t("leave_encash_requested").replace("{amount}", Number(r.amount).toFixed(2)));
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const encashable = balances.filter((b) => Number(b.allow_encashment) && Number(b.remaining) > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h3 className="font-semibold text-sm">{t("hr_leave_balances")}</h3>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setEncOpen(true)} disabled={encashable.length === 0}>
            <Banknote size={14} />{t("leave_request_encash")}
          </Button>
          <Button onClick={() => setOpen(true)}><Plus size={14} />{t("hr_request_leave")}</Button>
        </div>
      </div>
      <Table head={[
        t("hr_leave_type"), t("leave_annual"), t("leave_opening"), t("leave_accrued"),
        t("hr_used"), t("leave_encashed"), t("hr_remaining"),
      ]}>
        {balances.map((b) => (
          <tr key={b.leave_type_id}>
            <td className="px-4 py-2.5 font-medium">{b.leave_type_name}</td>
            <td className="px-4 py-2.5">{Number(b.annual_days ?? 0).toFixed(1)}</td>
            <td className="px-4 py-2.5">{Number(b.opening ?? 0).toFixed(1)}</td>
            <td className="px-4 py-2.5">{Number(b.accrued ?? 0).toFixed(1)}</td>
            <td className="px-4 py-2.5">{Number(b.used ?? 0).toFixed(1)}</td>
            <td className="px-4 py-2.5">{Number(b.encashed ?? 0).toFixed(1)}</td>
            <td className="px-4 py-2.5 font-semibold">{Number(b.remaining ?? 0).toFixed(1)}</td>
          </tr>
        ))}
      </Table>

      <h3 className="font-semibold text-sm">{t("hr_leave_requests")}</h3>
      {requests.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("hr_leave_type"), t("from_date"), t("to_date"), t("days"), t("reporting_to"), t("status")]}>
          {requests.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-2.5">{r.leave_type_name}</td>
              <td className="px-4 py-2.5">{String(r.start_date).slice(0, 10)}</td>
              <td className="px-4 py-2.5">{String(r.end_date).slice(0, 10)}</td>
              <td className="px-4 py-2.5">{Number(r.days)}</td>
              <td className="px-4 py-2.5">{r.approver_name ?? "—"}</td>
              <td className="px-4 py-2.5">
                <Badge tone={
                  r.status === "approved" ? "success"
                    : r.status === "rejected" ? "danger"
                      : r.status === "pending" ? "warning" : "default"
                }>
                  {t(r.status as any)}
                </Badge>
              </td>
            </tr>
          ))}
        </Table>
      )}

      <h3 className="font-semibold text-sm">{t("leave_encashment")}</h3>
      {encashments.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("hr_leave_type"), t("days"), t("amount"), t("status"), t("leave_payroll_period")]}>
          {encashments.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-2.5">{r.leave_type_name}</td>
              <td className="px-4 py-2.5">{Number(r.days)}</td>
              <td className="px-4 py-2.5">AED {Number(r.amount).toFixed(2)}</td>
              <td className="px-4 py-2.5">
                <Badge tone={
                  r.status === "approved" || r.status === "paid" ? "success"
                    : r.status === "rejected" ? "danger" : "warning"
                }>
                  {t(r.status as any)}
                </Badge>
              </td>
              <td className="px-4 py-2.5 font-mono text-xs">{r.payroll_period ?? "—"}</td>
            </tr>
          ))}
        </Table>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t("hr_request_leave")}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            createMut.mutate({
              leave_type_id: Number(fd.get("leave_type_id")),
              start_date: String(fd.get("start_date")),
              end_date: String(fd.get("end_date")),
              reason: String(fd.get("reason") || "") || null,
            });
          }}
        >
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
          <p className="text-xs text-muted-foreground">{t("hr_leave_goes_to_manager")}</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button type="submit" disabled={createMut.isPending}>{t("save")}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={encOpen} onClose={() => setEncOpen(false)} title={t("leave_request_encash")}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            encMut.mutate({
              leave_type_id: Number(fd.get("leave_type_id")),
              days: Number(fd.get("days")),
            });
          }}
        >
          <Field label={t("hr_leave_type")}>
            <Select name="leave_type_id" required defaultValue={encashable[0]?.leave_type_id ?? ""}>
              {encashable.map((b) => (
                <option key={b.leave_type_id} value={b.leave_type_id}>
                  {b.leave_type_name} ({Number(b.remaining).toFixed(1)} {t("hr_remaining")})
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("days")}>
            <Input type="number" name="days" min={0.5} step={0.5} required />
          </Field>
          <p className="text-xs text-muted-foreground">{t("leave_encash_employee_hint")}</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEncOpen(false)}>{t("cancel")}</Button>
            <Button type="submit" disabled={encMut.isPending}>{t("save")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function AttendanceSection({ rows }: { rows: any[] }) {
  const { t } = useI18n();
  if (rows.length === 0) return <Card><EmptyState label={t("no_data")} /></Card>;
  return (
    <Table head={[t("date"), t("status"), t("att_check_in"), t("att_check_out"), t("notes")]}>
      {rows.map((r) => (
        <tr key={r.id}>
          <td className="px-4 py-2.5">{String(r.work_date).slice(0, 10)}</td>
          <td className="px-4 py-2.5">
            <Badge tone={r.status === "present" ? "success" : r.status === "absent" ? "danger" : "warning"}>
              {t(`att_${r.status}` as any)}
            </Badge>
          </td>
          <td className="px-4 py-2.5 font-mono text-xs">{toTimeInput(r.check_in) || "—"}</td>
          <td className="px-4 py-2.5 font-mono text-xs">{toTimeInput(r.check_out) || "—"}</td>
          <td className="px-4 py-2.5">{r.notes ?? "—"}</td>
        </tr>
      ))}
    </Table>
  );
}

function DocumentsSection({ docs, onChanged }: { docs: any[]; onChanged: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const create = useServerFn(createMyDocument);
  const getFile = useServerFn(getEmployeeDocumentFile);
  const qc = useQueryClient();
  const [fileMeta, setFileMeta] = useState<{ name: string; mime: string; base64: string } | null>(null);

  const mut = useMutation({
    mutationFn: (d: any) => create({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-hr-portal"] });
      qc.invalidateQueries({ queryKey: ["employee-documents"] });
      setOpen(false);
      setFileMeta(null);
      toast.success(t("document_saved"));
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const download = async (id: number) => {
    try {
      const file = await getFile({ data: { id } });
      const bin = atob(file.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: file.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      toast.error(e.message ?? t("error"));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setOpen(true)}><Plus size={14} />{t("hr_add_document")}</Button>
      </div>
      {docs.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("hr_doc_type"), t("title"), t("expiry_date"), t("file"), t("actions")]}>
          {docs.map((d) => (
            <tr key={d.id}>
              <td className="px-4 py-2.5">{d.doc_type}</td>
              <td className="px-4 py-2.5">{d.title}</td>
              <td className="px-4 py-2.5">{d.expiry_date ? String(d.expiry_date).slice(0, 10) : "—"}</td>
              <td className="px-4 py-2.5 text-xs">{d.has_file ? (d.filename ?? t("yes")) : "—"}</td>
              <td className="px-4 py-2.5">
                {!!d.has_file && (
                  <Button variant="ghost" onClick={() => download(d.id)}><Download size={14} /></Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t("hr_add_document")}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            mut.mutate({
              doc_type: String(fd.get("doc_type")),
              title: String(fd.get("title")),
              issue_date: String(fd.get("issue_date") || "") || null,
              expiry_date: String(fd.get("expiry_date") || "") || null,
              notes: String(fd.get("notes") || "") || null,
              filename: fileMeta?.name ?? null,
              mime: fileMeta?.mime ?? null,
              file_base64: fileMeta?.base64 ?? null,
            });
          }}
        >
          <Field label={t("hr_doc_type")}>
            <Select name="doc_type" required defaultValue={DOC_TYPES[0]}>
              {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
          </Field>
          <Field label={t("title")}>
            <Input name="title" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("issue_date")}><Input type="date" name="issue_date" /></Field>
            <Field label={t("expiry_date")}><Input type="date" name="expiry_date" /></Field>
          </div>
          <Field label={t("notes")}><Textarea name="notes" rows={2} /></Field>
          <Field label={t("file")}>
            <Input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) { setFileMeta(null); return; }
                if (f.size > 4 * 1024 * 1024) {
                  toast.error(t("file_too_large"));
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => setFileMeta({
                  name: f.name,
                  mime: f.type || "application/octet-stream",
                  base64: String(reader.result),
                });
                reader.readAsDataURL(f);
              }}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button type="submit" disabled={mut.isPending}>{t("save")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ApprovalsSection({ rows, onChanged }: { rows: any[]; onChanged: () => void }) {
  const { t } = useI18n();
  const review = useServerFn(reviewLeaveRequest);
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: (d: { id: number; status: "approved" | "rejected" }) => review({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-hr-portal"] });
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      qc.invalidateQueries({ queryKey: ["employees"] });
      qc.invalidateQueries({ queryKey: ["hr-overview"] });
      toast.success(t("leave_reviewed"));
      onChanged();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (rows.length === 0) {
    return <Card><EmptyState label={t("hr_no_pending_approvals")} /></Card>;
  }

  return (
    <Table head={[t("full_name"), t("hr_leave_type"), t("from_date"), t("to_date"), t("days"), t("actions")]}>
      {rows.map((r) => (
        <tr key={r.id}>
          <td className="px-4 py-2.5 font-medium">{r.employee_name}</td>
          <td className="px-4 py-2.5">{r.leave_type_name}</td>
          <td className="px-4 py-2.5">{String(r.start_date).slice(0, 10)}</td>
          <td className="px-4 py-2.5">{String(r.end_date).slice(0, 10)}</td>
          <td className="px-4 py-2.5">{Number(r.days)}</td>
          <td className="px-4 py-2.5 flex gap-1">
            <Button
              variant="success"
              disabled={mut.isPending}
              onClick={() => mut.mutate({ id: r.id, status: "approved" })}
            >
              <Check size={14} />{t("approve")}
            </Button>
            <Button
              variant="danger"
              disabled={mut.isPending}
              onClick={() => mut.mutate({ id: r.id, status: "rejected" })}
            >
              <X size={14} />{t("reject")}
            </Button>
          </td>
        </tr>
      ))}
    </Table>
  );
}
