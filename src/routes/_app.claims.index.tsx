import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  createClaim, deleteClaim, exportClaimsDohXml, listClaims, listInvoices, listPatients, updateClaim, validateClaimDoh,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, Select, Table, Textarea,
} from "@/components/ui-kit";
import { Plus, Trash2, Send, FileDown, FileCode2, Calendar, ShieldCheck } from "lucide-react";

type PeriodFilter = "all" | "daily" | "monthly";

export const Route = createFileRoute("/_app/claims/")({ component: Page });

function fmtDate(v: unknown) {
  if (v == null || v === "") return "—";
  if (typeof v === "string") return v.slice(0, 10);
  const d = v instanceof Date ? v : new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? String(v) : d.toISOString().slice(0, 10);
}

function triggerXmlDownload(xml: string, filename: string) {
  const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

function formatExportErrors(errors: Array<{ claimNo: string; issues: Array<{ message: string }> }>) {
  return errors.map((e) => `${e.claimNo}: ${e.issues.map((i) => i.message).join("; ")}`).join("\n");
}

function Page() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const listC = useServerFn(listClaims);
  const listP = useServerFn(listPatients);
  const listI = useServerFn(listInvoices);
  const createC = useServerFn(createClaim);
  const updC = useServerFn(updateClaim);
  const delC = useServerFn(deleteClaim);
  const exportXml = useServerFn(exportClaimsDohXml);
  const validateDoh = useServerFn(validateClaimDoh);
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [exportError, setExportError] = useState<string | null>(null);
  const [validateMsg, setValidateMsg] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodFilter>("all");
  const [filterDate, setFilterDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [filterMonth, setFilterMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const claims = useQuery({ queryKey: ["claims"], queryFn: () => listC() });
  const patients = useQuery({ queryKey: ["patients"], queryFn: () => listP() });
  const invoices = useQuery({ queryKey: ["invoices"], queryFn: () => listI() });

  const createMut = useMutation({
    mutationFn: (d: any) => createC({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["claims"] }); setOpen(false); },
  });
  const updMut = useMutation({
    mutationFn: (d: any) => updC({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["claims"] }),
  });
  const delMut = useMutation({
    mutationFn: (id: number) => delC({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["claims"] }),
  });

  const handleExportResult = (result: Awaited<ReturnType<typeof exportClaimsDohXml>>) => {
    if (result.ok && result.xml) {
      triggerXmlDownload(result.xml, result.filename);
      setExportError(result.errors?.length ? formatExportErrors(result.errors) : null);
      qc.invalidateQueries({ queryKey: ["claims"] });
      return;
    }
    if (result.errors?.length) {
      setExportError(formatExportErrors(result.errors));
    } else {
      setExportError(t("doh_export_errors"));
    }
  };

  const exportMut = useMutation({
    mutationFn: (ids: number[]) => exportXml({ data: { ids } }),
    onSuccess: handleExportResult,
    onError: (err) => setExportError((err as Error).message || t("doh_export_errors")),
  });

  const downloadXml = (id: number) => {
    setExportError(null);
    exportMut.mutate([id]);
  };

  const validateMut = useMutation({
    mutationFn: (id: number) => validateDoh({ data: { id } }),
    onSuccess: (r) => {
      if (r.valid) setValidateMsg(t("doh_valid_ok"));
      else setValidateMsg(r.issues?.map((i: { message: string }) => i.message).join("\n") || t("doh_export_errors"));
    },
    onError: (e: Error) => setValidateMsg(e.message),
  });

  const toggleSelect = (id: number) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const filteredClaims = useMemo(() => {
    const rows = claims.data ?? [];
    if (period === "all") return rows;
    if (period === "daily") {
      return rows.filter((c: any) => fmtDate(c.service_date) === filterDate);
    }
    if (period === "monthly") {
      return rows.filter((c: any) => fmtDate(c.service_date).startsWith(filterMonth));
    }
    return rows;
  }, [claims.data, period, filterDate, filterMonth]);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("claims")}
        action={
          <div className="flex gap-2">
            {selected.length > 0 && (
              <Button
                variant="secondary"
                onClick={() => { setExportError(null); exportMut.mutate(selected); }}
                disabled={exportMut.isPending}
              >
                <FileCode2 size={16} />{t("export_doh_xml_batch")} ({selected.length})
              </Button>
            )}
            <Button onClick={() => setOpen(true)}><Plus size={16} />{t("add_claim")}</Button>
          </div>
        }
      />
      {validateMsg && (
        <Card className="border-primary/30 bg-primary/5">
          <p className="text-sm font-medium">{t("doh_validation_result")}</p>
          <pre className="text-xs mt-1 whitespace-pre-wrap">{validateMsg}</pre>
        </Card>
      )}
      {exportError && (
        <Card className="border-destructive/50 bg-destructive/5">
          <p className="text-sm font-medium text-destructive">{t("doh_export_errors")}</p>
          <pre className="text-xs mt-1 whitespace-pre-wrap text-destructive/90">{exportError}</pre>
          <p className="text-xs text-muted-foreground mt-2">{t("doh_validation_hint")}</p>
        </Card>
      )}

      <Card className="!p-3">
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
          <div className="sm:w-44">
            <Field label={t("claims_filter_period")}>
              <Select
                value={period}
                onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
              >
                <option value="all">{t("claims_period_all")}</option>
                <option value="daily">{t("claims_period_daily")}</option>
                <option value="monthly">{t("claims_period_monthly")}</option>
              </Select>
            </Field>
          </div>
          {period === "daily" && (
            <div className="sm:w-44">
              <Field label={t("claims_filter_date")}>
                <Input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                />
              </Field>
            </div>
          )}
          {period === "monthly" && (
            <div className="sm:w-44">
              <Field label={t("claims_filter_month")}>
                <Input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                />
              </Field>
            </div>
          )}
          {period !== "all" && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground pb-2">
              <Calendar size={14} />
              <span>{filteredClaims.length} {t("claims_filtered_count")}</span>
            </div>
          )}
        </div>
      </Card>

      {(!claims.data || claims.data.length === 0) ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : filteredClaims.length === 0 ? (
        <Card><EmptyState label={t("claims_no_matches")} /></Card>
      ) : (
        <Table head={["", t("claim_no"), t("patient"), t("provider"), t("service_date"), t("amount_claimed"), t("amount_approved"), t("status"), t("actions")]}>
          {filteredClaims.map((c: any) => (
            <tr key={c.id}>
              <td className="px-2 py-2.5">
                <input
                  type="checkbox"
                  checked={selected.includes(c.id)}
                  onChange={() => toggleSelect(c.id)}
                  className="rounded"
                />
              </td>
              <td className="px-4 py-2.5 font-mono text-xs">{c.claim_no}</td>
              <td className="px-4 py-2.5 font-medium">{c.patient_name}<div className="text-xs text-muted-foreground">{c.invoice_no ?? ""}</div></td>
              <td className="px-4 py-2.5">{c.provider}<div className="text-xs text-muted-foreground">{c.policy_no}</div></td>
              <td className="px-4 py-2.5">{fmtDate(c.service_date)}</td>
              <td className="px-4 py-2.5">{Number(c.amount_claimed).toFixed(2)}</td>
              <td className="px-4 py-2.5">
                <Input
                  className="h-8 max-w-[110px]"
                  type="number" step="0.01"
                  defaultValue={c.amount_approved}
                  onBlur={(e) => {
                    const v = Number(e.currentTarget.value);
                    if (v !== Number(c.amount_approved)) updMut.mutate({ id: c.id, status: c.status, amount_approved: v });
                  }}
                />
              </td>
              <td className="px-4 py-2.5">
                <Select
                  className="h-8 text-xs w-[130px]"
                  value={c.status}
                  onChange={(e) => updMut.mutate({ id: c.id, status: e.target.value })}
                >
                  <option value="draft">{t("draft" as any) || "Draft"}</option>
                  <option value="submitted">{t("submitted")}</option>
                  <option value="under_review">{t("under_review")}</option>
                  <option value="approved">{t("approved")}</option>
                  <option value="partial">{t("partial")}</option>
                  <option value="rejected">{t("rejected")}</option>
                  <option value="paid">{t("paid")}</option>
                </Select>
              </td>
              <td className="px-4 py-2.5 flex gap-1 flex-wrap">
                <Link
                  to="/claims/pack/$id"
                  params={{ id: String(c.id) }}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-accent"
                  title={t("claim_pack")}
                >
                  <FileDown size={14} /> PDF
                </Link>
                <button
                  type="button"
                  onClick={() => { setValidateMsg(null); validateMut.mutate(c.id); }}
                  disabled={validateMut.isPending}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
                  title={t("validate_doh")}
                >
                  <ShieldCheck size={14} /> {t("validate")}
                </button>
                <button
                  type="button"
                  onClick={() => downloadXml(c.id)}
                  disabled={exportMut.isPending}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
                  title={t("export_doh_xml")}
                >
                  <FileCode2 size={14} /> XML
                </button>
                {c.status === "draft" && (
                  <Button variant="secondary" onClick={() => updMut.mutate({ id: c.id, status: "submitted" })}>
                    <Send size={14} /> {t("submit_claim")}
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setDeleteId(c.id)}>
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

      <Modal open={open} onClose={() => setOpen(false)} title={t("add_claim")} wide>
        <ClaimForm
          patients={patients.data ?? []}
          invoices={invoices.data ?? []}
          onCancel={() => setOpen(false)}
          onSubmit={(d: any) => createMut.mutate(d)}
          submitting={createMut.isPending}
          t={t}
        />
      </Modal>
    </div>
  );
}

function ClaimForm({ patients, invoices, onCancel, onSubmit, submitting, t }: any) {
  const [f, setF] = useState({
    patient_id: "", invoice_id: "", provider: "", policy_no: "",
    service_date: new Date().toISOString().slice(0, 10),
    diagnosis: "", principal_diagnosis_code: "", authorization_no: "",
    amount_claimed: "", notes: "",
  });
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));
  const onPatient = (id: string) => {
    set("patient_id", id);
    const p = patients.find((x: any) => String(x.id) === id);
    if (p) { set("provider", p.insurance_provider ?? ""); set("policy_no", p.insurance_no ?? ""); }
  };
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          patient_id: Number(f.patient_id),
          invoice_id: f.invoice_id ? Number(f.invoice_id) : null,
          provider: f.provider,
          policy_no: f.policy_no || null,
          service_date: f.service_date,
          diagnosis: f.diagnosis || null,
          principal_diagnosis_code: f.principal_diagnosis_code || null,
          authorization_no: f.authorization_no || null,
          amount_claimed: Number(f.amount_claimed || 0),
          notes: f.notes || null,
        });
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("patient")}>
          <Select required value={f.patient_id} onChange={(e) => onPatient(e.target.value)}>
            <option value="">—</option>
            {patients.map((p: any) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select>
        </Field>
        <Field label={t("invoice_no")}>
          <Select value={f.invoice_id} onChange={(e) => set("invoice_id", e.target.value)}>
            <option value="">—</option>
            {invoices.filter((i: any) => !f.patient_id || String(i.patient_id) === f.patient_id).map((i: any) => (
              <option key={i.id} value={i.id}>{i.invoice_no} · {Number(i.total).toFixed(2)}</option>
            ))}
          </Select>
        </Field>
        <Field label={t("provider")}><Input required value={f.provider} onChange={(e) => set("provider", e.target.value)} /></Field>
        <Field label={t("policy_no")}><Input value={f.policy_no} onChange={(e) => set("policy_no", e.target.value)} /></Field>
        <Field label={t("service_date")}><Input required type="date" value={f.service_date} onChange={(e) => set("service_date", e.target.value)} /></Field>
        <Field label={t("amount_claimed")}><Input required type="number" step="0.01" value={f.amount_claimed} onChange={(e) => set("amount_claimed", e.target.value)} /></Field>
        <Field label={t("principal_diagnosis_code")}><Input value={f.principal_diagnosis_code} onChange={(e) => set("principal_diagnosis_code", e.target.value)} placeholder="K02.1" /></Field>
        <Field label={t("authorization_no")}><Input value={f.authorization_no} onChange={(e) => set("authorization_no", e.target.value)} /></Field>
      </div>
      <Field label={t("diagnosis")}><Textarea rows={2} value={f.diagnosis} onChange={(e) => set("diagnosis", e.target.value)} /></Field>
      <Field label={t("medical_notes")}><Textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={submitting}>{t("save")}</Button>
      </div>
    </form>
  );
}
