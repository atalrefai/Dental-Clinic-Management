import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import {
  applyTreatmentTemplate,
  createInvoiceFromTreatments,
  createTreatmentPrescription,
  deleteTreatmentPrescription,
  getTreatmentAlerts,
  getTreatmentProductivity,
  listClinicalMaterials,
  listInventory,
  listMaterialStockMaps,
  listPatientAppointments,
  listTreatmentAudit,
  listTreatmentPrescriptions,
  listTreatmentTemplates,
  listUnbilledCompletedTreatments,
  setTreatmentConsent,
  updateTreatmentPhase,
  updateTreatmentStatus,
  upsertMaterialStockMap,
} from "@/lib/dcms.functions";
import { Badge, Button, Card, EmptyState, Field, Input, Select, Table, Textarea } from "@/components/ui-kit";
import { SignaturePad, type SignaturePadHandle } from "@/components/SignaturePad";
import {
  AlertTriangle, Armchair, BarChart3, CheckCircle2, ClipboardSignature, FileText,
  Pill, Printer, Receipt, Sparkles, UserRound,
} from "lucide-react";

type TFn = (k: string) => string;

function formatTreatmentDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) {
    const s = String(value);
    return s.length >= 16 ? s.slice(0, 16).replace("T", " ") : s.slice(0, 10);
  }
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const PHASES = ["diagnosis", "consent", "execution", "follow_up"] as const;

export function TreatmentAlertsBar({
  t,
  patientId,
}: {
  t: TFn;
  patientId: number;
}) {
  const getAlerts = useServerFn(getTreatmentAlerts);
  const alerts = useQuery({
    queryKey: ["tx-alerts", patientId],
    queryFn: () => getAlerts({ data: { patient_id: patientId } }),
  });
  const a = alerts.data;
  if (!a) return null;
  const items: { key: string; count: number; tone: string }[] = [
    { key: "alert_stalled", count: a.stalled?.length ?? 0, tone: "bg-warning/15 text-warning" },
    { key: "alert_consent", count: a.pendingConsent?.length ?? 0, tone: "bg-primary/10 text-primary" },
    { key: "alert_unbilled", count: a.unbilled?.length ?? 0, tone: "bg-destructive/10 text-destructive" },
  ].filter((x) => x.count > 0);
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <span key={it.key} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${it.tone}`}>
          <AlertTriangle size={13} />
          {t(it.key)}: {it.count}
        </span>
      ))}
    </div>
  );
}

export function TreatmentFilters({
  t,
  status,
  phase,
  dentistId,
  search,
  dentists,
  onStatus,
  onPhase,
  onDentist,
  onSearch,
}: {
  t: TFn;
  status: string;
  phase: string;
  dentistId: string;
  search: string;
  dentists: { id: number; full_name: string }[];
  onStatus: (v: string) => void;
  onPhase: (v: string) => void;
  onDentist: (v: string) => void;
  onSearch: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 items-end">
      <Field label={t("search")}>
        <Input value={search} onChange={(e) => onSearch(e.target.value)} placeholder={t("tx_filter_search")} />
      </Field>
      <Field label={t("status")}>
        <Select value={status} onChange={(e) => onStatus(e.target.value)}>
          <option value="">{t("all")}</option>
          <option value="planned">{t("planned")}</option>
          <option value="in_progress">{t("in_progress")}</option>
          <option value="completed">{t("completed")}</option>
          <option value="cancelled">{t("cancelled")}</option>
        </Select>
      </Field>
      <Field label={t("phase")}>
        <Select value={phase} onChange={(e) => onPhase(e.target.value)}>
          <option value="">{t("all")}</option>
          {PHASES.map((p) => (
            <option key={p} value={p}>{t(`phase_${p}`)}</option>
          ))}
        </Select>
      </Field>
      <Field label={t("dentist")}>
        <Select value={dentistId} onChange={(e) => onDentist(e.target.value)}>
          <option value="">{t("all")}</option>
          {dentists.map((d) => (
            <option key={d.id} value={d.id}>{d.full_name}</option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

export function TreatmentModeToolbar({
  t,
  mode,
  onMode,
  onPrint,
  dentition,
  onDentition,
}: {
  t: TFn;
  mode: "clinical" | "chairside" | "patient" | "reports";
  onMode: (m: "clinical" | "chairside" | "patient" | "reports") => void;
  onPrint: () => void;
  dentition: "permanent" | "primary";
  onDentition: (d: "permanent" | "primary") => void;
}) {
  const modes = [
    { id: "clinical" as const, icon: ClipboardSignature, label: t("mode_clinical") },
    { id: "chairside" as const, icon: Armchair, label: t("mode_chairside") },
    { id: "patient" as const, icon: UserRound, label: t("mode_patient") },
    { id: "reports" as const, icon: BarChart3, label: t("mode_reports") },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-lg border overflow-hidden">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onMode(m.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === m.id ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
            }`}
          >
            <m.icon size={14} /> {m.label}
          </button>
        ))}
      </div>
      <div className="flex rounded-lg border overflow-hidden">
        <button
          type="button"
          onClick={() => onDentition("permanent")}
          className={`px-3 py-1.5 text-xs font-medium ${dentition === "permanent" ? "bg-muted font-semibold" : ""}`}
        >
          {t("dentition_permanent")}
        </button>
        <button
          type="button"
          onClick={() => onDentition("primary")}
          className={`px-3 py-1.5 text-xs font-medium ${dentition === "primary" ? "bg-muted font-semibold" : ""}`}
        >
          {t("dentition_primary")}
        </button>
      </div>
      <Button variant="secondary" className="text-xs px-2.5 py-1.5" onClick={onPrint}>
        <Printer size={14} /> {t("print_plan")}
      </Button>
    </div>
  );
}

export function TemplatesPanel({
  t,
  patientId,
  dentistId,
  toothNo,
  appointmentId,
  lang,
}: {
  t: TFn;
  patientId: number;
  dentistId: number | null;
  toothNo: string | null;
  appointmentId: number | null;
  lang: string;
}) {
  const qc = useQueryClient();
  const listTpl = useServerFn(listTreatmentTemplates);
  const applyTpl = useServerFn(applyTreatmentTemplate);
  const templates = useQuery({ queryKey: ["tx-templates"], queryFn: () => listTpl() });
  const mut = useMutation({
    mutationFn: (template_id: number) =>
      applyTpl({
        data: {
          patient_id: patientId,
          template_id,
          dentist_id: dentistId,
          tooth_no: toothNo,
          appointment_id: appointmentId,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["treatments", patientId] });
      qc.invalidateQueries({ queryKey: ["tx-alerts", patientId] });
    },
  });
  return (
    <Card>
      <div className="flex items-center gap-2 mb-3">
        <Sparkles size={16} className="text-primary" />
        <div className="text-sm font-medium">{t("treatment_templates")}</div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {(templates.data ?? []).map((tpl: any) => (
          <button
            key={tpl.id}
            type="button"
            disabled={mut.isPending}
            onClick={() => mut.mutate(Number(tpl.id))}
            className="text-start rounded-lg border p-3 hover:bg-muted/50 transition-colors"
          >
            <div className="text-sm font-medium">{lang === "ar" && tpl.name_ar ? tpl.name_ar : tpl.name}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{tpl.specialty}</div>
          </button>
        ))}
      </div>
    </Card>
  );
}

export function ConsentBillingPanel({
  t,
  patientId,
  treatments,
  selectedIds,
  onToggle,
}: {
  t: TFn;
  patientId: number;
  treatments: any[];
  selectedIds: number[];
  onToggle: (id: number) => void;
}) {
  const qc = useQueryClient();
  const setConsent = useServerFn(setTreatmentConsent);
  const createInv = useServerFn(createInvoiceFromTreatments);
  const listUnbilled = useServerFn(listUnbilledCompletedTreatments);
  const [signer, setSigner] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [hasSignature, setHasSignature] = useState(false);
  const signatureRef = useRef<SignaturePadHandle>(null);

  const unbilled = useQuery({
    queryKey: ["tx-unbilled", patientId],
    queryFn: () => listUnbilled({ data: { patient_id: patientId } }),
  });

  const estimate = useMemo(() => {
    const rows = treatments.filter((tr) => selectedIds.includes(Number(tr.id)));
    const estimated = rows.reduce((s, r) => s + Number(r.estimated_price ?? r.price ?? 0), 0);
    const actual = rows.reduce((s, r) => s + Number(r.price ?? 0), 0);
    return { estimated, actual, count: rows.length };
  }, [treatments, selectedIds]);

  const consentMut = useMutation({
    mutationFn: (consent_status: "accepted" | "rejected" | "waived") => {
      const signature = signatureRef.current?.toDataURL() ?? null;
      return setConsent({
        data: {
          ids: selectedIds,
          consent_status,
          signer_name: signer || null,
          signature,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["treatments", patientId] });
      qc.invalidateQueries({ queryKey: ["tx-alerts", patientId] });
      signatureRef.current?.clear();
      setMsg(t("consent_saved"));
    },
  });

  const billMut = useMutation({
    mutationFn: (ids: number[]) =>
      createInv({ data: { patient_id: patientId, treatment_ids: ids, vat_rate: 5 } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["treatments", patientId] });
      qc.invalidateQueries({ queryKey: ["tx-unbilled", patientId] });
      qc.invalidateQueries({ queryKey: ["tx-alerts", patientId] });
      setMsg(`${t("invoice_created")}: ${r.invoice_no}`);
    },
    onError: (e: any) => setMsg(e?.message || t("error")),
  });


  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <div className="flex items-center gap-2 mb-3">
          <ClipboardSignature size={16} />
          <div className="text-sm font-medium">{t("patient_consent")}</div>
        </div>
        <p className="text-xs text-muted-foreground mb-3">{t("consent_hint")}</p>
        <div className="max-h-40 overflow-auto space-y-1 mb-3">
          {treatments.filter((tr) => tr.status !== "cancelled").map((tr) => (
            <label key={tr.id} className="flex items-center gap-2 text-sm py-1">
              <input
                type="checkbox"
                checked={selectedIds.includes(Number(tr.id))}
                onChange={() => onToggle(Number(tr.id))}
              />
              <span className="flex-1 truncate">{tr.procedure_name}</span>
              <Badge>{t(`consent_${tr.consent_status || "pending"}`)}</Badge>
              <span className="text-xs tabular-nums">{Number(tr.price).toFixed(0)}</span>
            </label>
          ))}
        </div>
        <div className="rounded-lg border bg-muted/30 p-3 mb-3 text-sm">
          <div className="flex justify-between"><span>{t("estimated_total")}</span><strong>{estimate.estimated.toFixed(2)}</strong></div>
          <div className="flex justify-between"><span>{t("actual_total")}</span><strong>{estimate.actual.toFixed(2)}</strong></div>
          <div className="flex justify-between text-xs text-muted-foreground mt-1"><span>{t("selected")}</span><span>{estimate.count}</span></div>
        </div>
        <Field label={t("signer_name")}>
          <Input value={signer} onChange={(e) => setSigner(e.target.value)} placeholder={t("patient_or_guardian")} />
        </Field>
        <div className="mt-2">
          <Field label={t("signature")}>
            <SignaturePad
              ref={signatureRef}
              t={t}
              height={148}
              onChange={setHasSignature}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          <Button
            disabled={!selectedIds.length || consentMut.isPending || !hasSignature}
            onClick={() => consentMut.mutate("accepted")}
          >
            <CheckCircle2 size={14} /> {t("accept_consent")}
          </Button>
          <Button variant="secondary" disabled={!selectedIds.length} onClick={() => consentMut.mutate("rejected")}>
            {t("reject_consent")}
          </Button>
          <Button variant="ghost" disabled={!selectedIds.length} onClick={() => consentMut.mutate("waived")}>
            {t("waive_consent")}
          </Button>
        </div>
      </Card>

      <Card className="min-w-0">
        <div className="flex items-center gap-2 mb-3">
          <Receipt size={16} />
          <div className="text-sm font-medium">{t("bill_from_treatments")}</div>
        </div>
        <p className="text-xs text-muted-foreground mb-3">{t("bill_hint")}</p>
        {!(unbilled.data ?? []).length ? (
          <EmptyState label={t("no_unbilled")} />
        ) : (
          <div className="w-full overflow-x-auto max-h-64 overflow-y-auto mb-3">
            <Table
              head={[
                t("procedure"),
                t("tooth"),
                t("performed_on"),
                t("created_at"),
                t("entered_by"),
                t("price"),
              ]}
            >
              {(unbilled.data ?? []).map((tr: any) => (
                <tr key={tr.id}>
                  <td className="px-3 py-2 text-xs font-medium max-w-[120px] truncate" title={tr.procedure_name}>
                    {tr.procedure_name}
                  </td>
                  <td className="px-3 py-2 text-xs font-mono whitespace-nowrap">{tr.tooth_no ?? "—"}</td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{formatTreatmentDate(tr.performed_on)}</td>
                  <td className="px-3 py-2 text-xs whitespace-nowrap">{formatTreatmentDate(tr.created_at)}</td>
                  <td className="px-3 py-2 text-xs max-w-[100px] truncate" title={tr.entered_by_name ?? undefined}>
                    {tr.entered_by_name ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-xs tabular-nums font-medium whitespace-nowrap">
                    {Number(tr.price).toFixed(2)}
                  </td>
                </tr>
              ))}
            </Table>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={!(unbilled.data ?? []).length || billMut.isPending}
            onClick={() => billMut.mutate((unbilled.data ?? []).map((r: any) => Number(r.id)))}
          >
            <Receipt size={14} /> {t("create_invoice_all_unbilled")}
          </Button>
          {selectedIds.length > 0 && (
            <Button
              variant="secondary"
              disabled={billMut.isPending}
              onClick={() => billMut.mutate(selectedIds)}
            >
              {t("bill_selected")}
            </Button>
          )}
        </div>
        {msg && <p className="text-xs text-muted-foreground mt-3">{msg}</p>}
      </Card>
    </div>
  );
}

export function AppointmentLinkField({
  t,
  patientId,
  value,
  onChange,
}: {
  t: TFn;
  patientId: number;
  value: string;
  onChange: (v: string) => void;
}) {
  const listAp = useServerFn(listPatientAppointments);
  const appts = useQuery({
    queryKey: ["patient-appts", patientId],
    queryFn: () => listAp({ data: { patient_id: patientId } }),
    enabled: !!patientId,
  });
  return (
    <Field label={t("linked_appointment")}>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t("none")}</option>
        {(appts.data ?? []).map((a: any) => (
          <option key={a.id} value={a.id}>
            {String(a.scheduled_at).slice(0, 16).replace("T", " ")} — {a.reason || a.status}
            {a.dentist_name ? ` (${a.dentist_name})` : ""}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function PhaseSelect({
  t,
  value,
  onChange,
}: {
  t: TFn;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={t("phase")}>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        {PHASES.map((p) => (
          <option key={p} value={p}>{t(`phase_${p}`)}</option>
        ))}
      </Select>
    </Field>
  );
}

export function ChairsidePanel({
  t,
  treatments,
  onStatus,
  onPhase,
}: {
  t: TFn;
  treatments: any[];
  onStatus: (id: number, status: string) => void;
  onPhase: (id: number, phase: string) => void;
}) {
  const active = treatments.filter((tr) => tr.status === "planned" || tr.status === "in_progress");
  return (
    <Card className="print:hidden">
      <div className="text-lg font-semibold mb-4">{t("mode_chairside")}</div>
      <div className="grid gap-3">
        {active.map((tr) => (
          <div key={tr.id} className="rounded-xl border p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-base font-medium">{tr.procedure_name}</div>
                <div className="text-sm text-muted-foreground">
                  {tr.tooth_no ? `${t("tooth")} ${tr.tooth_no}` : "—"} · {t(`phase_${tr.phase || "execution"}`)}
                </div>
              </div>
              <Badge>{t(tr.status)}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button className="min-h-12 min-w-[7rem] text-base" onClick={() => onStatus(Number(tr.id), "in_progress")}>
                {t("in_progress")}
              </Button>
              <Button className="min-h-12 min-w-[7rem] text-base" variant="secondary" onClick={() => onStatus(Number(tr.id), "completed")}>
                {t("completed")}
              </Button>
              <Select
                className="min-h-12"
                value={tr.phase || "execution"}
                onChange={(e) => onPhase(Number(tr.id), e.target.value)}
              >
                {PHASES.map((p) => (
                  <option key={p} value={p}>{t(`phase_${p}`)}</option>
                ))}
              </Select>
            </div>
          </div>
        ))}
        {!active.length && <div className="text-sm text-muted-foreground text-center py-8">{t("no_active_treatments")}</div>}
      </div>
    </Card>
  );
}

export function PatientViewPanel({ t, treatments, patientName }: { t: TFn; treatments: any[]; patientName?: string }) {
  const visible = treatments.filter((tr) => tr.status !== "cancelled");
  const total = visible.reduce((s, r) => s + Number(r.price || 0), 0);
  return (
    <Card>
      <div className="text-center mb-6">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{t("treatment_plan")}</div>
        <div className="text-2xl font-semibold mt-1">{patientName || t("patient")}</div>
      </div>
      <div className="space-y-3">
        {visible.map((tr) => (
          <div key={tr.id} className="flex items-center justify-between border-b pb-2">
            <div>
              <div className="font-medium">{tr.procedure_name}</div>
              <div className="text-xs text-muted-foreground">
                {tr.tooth_no ? `${t("tooth")} ${tr.tooth_no}` : ""} · {t(tr.status)}
              </div>
            </div>
            <div className="tabular-nums font-medium">{Number(tr.price).toFixed(2)} AED</div>
          </div>
        ))}
      </div>
      <div className="flex justify-between mt-6 pt-3 border-t text-lg font-semibold">
        <span>{t("total")}</span>
        <span>{total.toFixed(2)} AED</span>
      </div>
      <p className="text-xs text-muted-foreground mt-4 text-center">{t("patient_view_note")}</p>
    </Card>
  );
}

export function ProductivityPanel({ t, patientId }: { t: TFn; patientId: number | null }) {
  const getProd = useServerFn(getTreatmentProductivity);
  const prod = useQuery({
    queryKey: ["tx-productivity", patientId],
    queryFn: () => getProd({ data: { patient_id: patientId } }),
  });
  const s = prod.data?.summary;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <div className="text-sm font-medium mb-3">{t("plan_summary")}</div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Stat label={t("total_items")} value={Number(s?.total ?? 0)} />
          <Stat label={t("completed")} value={Number(s?.done ?? 0)} />
          <Stat label={t("estimated_total")} value={Number(s?.estimated ?? 0).toFixed(0)} />
          <Stat label={t("actual_total")} value={Number(s?.actual ?? 0).toFixed(0)} />
        </div>
        <div className="mt-4 space-y-1">
          {(prod.data?.statusCounts ?? []).map((r: any) => (
            <div key={r.status} className="flex justify-between text-xs">
              <span>{t(r.status)}</span>
              <span className="font-medium">{r.cnt}</span>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <div className="text-sm font-medium mb-3">{t("by_dentist")}</div>
        <div className="space-y-2 max-h-64 overflow-auto">
          {(prod.data?.byDentist ?? []).map((r: any) => (
            <div key={r.dentist_name} className="flex justify-between text-sm border-b pb-1">
              <span>{r.dentist_name}</span>
              <span className="tabular-nums">{Number(r.revenue).toFixed(0)} · {r.completed}/{r.cnt}</span>
            </div>
          ))}
        </div>
        <div className="text-sm font-medium mt-4 mb-2">{t("by_procedure")}</div>
        <div className="space-y-2 max-h-48 overflow-auto">
          {(prod.data?.byProcedure ?? []).slice(0, 12).map((r: any) => (
            <div key={r.procedure_name} className="flex justify-between text-xs">
              <span className="truncate me-2">{r.procedure_name}</span>
              <span className="tabular-nums shrink-0">{Number(r.revenue).toFixed(0)}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function PrescriptionsPanel({
  t,
  patientId,
  treatmentId,
  dentistId,
}: {
  t: TFn;
  patientId: number;
  treatmentId: number | null;
  dentistId: number | null;
}) {
  const qc = useQueryClient();
  const listRx = useServerFn(listTreatmentPrescriptions);
  const createRx = useServerFn(createTreatmentPrescription);
  const delRx = useServerFn(deleteTreatmentPrescription);
  const [form, setForm] = useState({
    medication: "",
    dosage: "",
    instructions: "",
    schedule_followup: true,
    followup_days: "7",
  });
  const list = useQuery({
    queryKey: ["tx-rx", patientId],
    queryFn: () => listRx({ data: { patient_id: patientId } }),
  });
  const mut = useMutation({
    mutationFn: () =>
      createRx({
        data: {
          patient_id: patientId,
          treatment_id: treatmentId,
          medication: form.medication,
          dosage: form.dosage || null,
          instructions: form.instructions || null,
          schedule_followup: form.schedule_followup,
          followup_days: Number(form.followup_days) || 7,
          dentist_id: dentistId,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tx-rx", patientId] });
      setForm({ medication: "", dosage: "", instructions: "", schedule_followup: true, followup_days: "7" });
    },
  });
  const delMut = useMutation({
    mutationFn: (id: number) => delRx({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tx-rx", patientId] }),
  });

  return (
    <Card>
      <div className="flex items-center gap-2 mb-3">
        <Pill size={16} />
        <div className="text-sm font-medium">{t("prescriptions")}</div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 mb-3">
        <Field label={t("medication")}>
          <Input value={form.medication} onChange={(e) => setForm({ ...form, medication: e.target.value })} />
        </Field>
        <Field label={t("dosage")}>
          <Input value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} />
        </Field>
        <Field label={t("instructions")}>
          <Textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} rows={2} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.schedule_followup}
            onChange={(e) => setForm({ ...form, schedule_followup: e.target.checked })}
          />
          {t("auto_followup_appt")}
        </label>
        <Field label={t("followup_days")}>
          <Input value={form.followup_days} onChange={(e) => setForm({ ...form, followup_days: e.target.value })} />
        </Field>
      </div>
      <Button disabled={!form.medication || mut.isPending} onClick={() => mut.mutate()}>
        {t("add_prescription")}
      </Button>
      <div className="mt-4 space-y-2">
        {(list.data ?? []).map((rx: any) => (
          <div key={rx.id} className="flex items-start justify-between gap-2 text-sm border rounded-md p-2">
            <div>
              <div className="font-medium">{rx.medication} {rx.dosage}</div>
              <div className="text-xs text-muted-foreground">{rx.instructions}</div>
            </div>
            <button type="button" className="text-xs text-destructive" onClick={() => delMut.mutate(Number(rx.id))}>
              {t("delete")}
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function AuditTrailPanel({ t, patientId }: { t: TFn; patientId: number }) {
  const listAudit = useServerFn(listTreatmentAudit);
  const rows = useQuery({
    queryKey: ["tx-audit", patientId],
    queryFn: () => listAudit({ data: { patient_id: patientId } }),
  });
  return (
    <Card>
      <div className="flex items-center gap-2 mb-3">
        <FileText size={16} />
        <div className="text-sm font-medium">{t("treatment_audit")}</div>
      </div>
      <div className="max-h-64 overflow-auto space-y-2">
        {(rows.data ?? []).map((a: any) => (
          <div key={a.id} className="text-xs border-b pb-2">
            <div className="flex justify-between gap-2">
              <span className="font-medium">{a.action}</span>
              <span className="text-muted-foreground">{String(a.created_at).slice(0, 19)}</span>
            </div>
            <div className="text-muted-foreground">#{a.entity_id} · {a.user_name || a.username || "—"}</div>
          </div>
        ))}
        {!(rows.data ?? []).length && <div className="text-sm text-muted-foreground">{t("no_data")}</div>}
      </div>
    </Card>
  );
}

export function PrintPlanDocument({
  t,
  patientName,
  treatments,
}: {
  t: TFn;
  patientName: string;
  treatments: any[];
}) {
  const total = treatments.reduce((s, r) => s + Number(r.price || 0), 0);
  return (
    <div className="hidden print:block p-8 text-black">
      <h1 className="text-2xl font-bold mb-1">{t("treatment_plan")}</h1>
      <p className="mb-6">{patientName}</p>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr>
            <th className="border p-2 text-start">{t("tooth")}</th>
            <th className="border p-2 text-start">{t("procedure")}</th>
            <th className="border p-2 text-start">{t("phase")}</th>
            <th className="border p-2 text-start">{t("status")}</th>
            <th className="border p-2 text-end">{t("price")}</th>
          </tr>
        </thead>
        <tbody>
          {treatments.map((tr) => (
            <tr key={tr.id}>
              <td className="border p-2">{tr.tooth_no || "—"}</td>
              <td className="border p-2">{tr.procedure_name}</td>
              <td className="border p-2">{t(`phase_${tr.phase || "execution"}`)}</td>
              <td className="border p-2">{t(tr.status)}</td>
              <td className="border p-2 text-end">{Number(tr.price).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={4} className="border p-2 font-semibold text-end">{t("total")}</td>
            <td className="border p-2 text-end font-semibold">{total.toFixed(2)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-8 text-xs">{t("print_footer")}</p>
    </div>
  );
}

export function usePhaseStatusMutations(patientId: number | null) {
  const qc = useQueryClient();
  const updStatus = useServerFn(updateTreatmentStatus);
  const updPhase = useServerFn(updateTreatmentPhase);
  const statusMut = useMutation({
    mutationFn: (d: { id: number; status: any }) => updStatus({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["treatments", patientId] });
      qc.invalidateQueries({ queryKey: ["tx-alerts", patientId] });
    },
  });
  const phaseMut = useMutation({
    mutationFn: (d: { id: number; phase: any }) => updPhase({ data: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["treatments", patientId] }),
  });
  return { statusMut, phaseMut };
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-muted/40 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums mt-0.5">{value}</div>
    </div>
  );
}


export function filterTreatments(
  rows: any[],
  opts: { status: string; phase: string; dentistId: string; search: string },
) {
  const q = opts.search.trim().toLowerCase();
  return rows.filter((tr) => {
    if (opts.status && tr.status !== opts.status) return false;
    if (opts.phase && (tr.phase || "execution") !== opts.phase) return false;
    if (opts.dentistId && String(tr.dentist_id) !== opts.dentistId) return false;
    if (q) {
      const hay = `${tr.procedure_name} ${tr.diagnosis ?? ""} ${tr.tooth_no ?? ""} ${tr.materials ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function MaterialStockMapPanel({ t, lang }: { t: TFn; lang: string }) {
  const qc = useQueryClient();
  const listMaps = useServerFn(listMaterialStockMaps);
  const upsert = useServerFn(upsertMaterialStockMap);
  const listMats = useServerFn(listClinicalMaterials);
  const listInv = useServerFn(listInventory);
  const maps = useQuery({ queryKey: ["mat-stock-maps"], queryFn: () => listMaps() });
  const mats = useQuery({ queryKey: ["clinical-materials"], queryFn: () => listMats() });
  const inv = useQuery({ queryKey: ["inventory"], queryFn: () => listInv() });
  const [form, setForm] = useState({ clinical_material_id: "", inventory_item_id: "", qty_per_use: "1" });
  const mut = useMutation({
    mutationFn: () =>
      upsert({
        data: {
          clinical_material_id: Number(form.clinical_material_id),
          inventory_item_id: Number(form.inventory_item_id),
          qty_per_use: Number(form.qty_per_use) || 1,
        },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mat-stock-maps"] });
      setForm({ clinical_material_id: "", inventory_item_id: "", qty_per_use: "1" });
    },
  });
  return (
    <Card>
      <div className="text-sm font-medium mb-2">{t("material_stock_map")}</div>
      <p className="text-xs text-muted-foreground mb-3">{t("material_stock_map_hint")}</p>
      <div className="grid gap-2 sm:grid-cols-3 mb-3">
        <Select value={form.clinical_material_id} onChange={(e) => setForm({ ...form, clinical_material_id: e.target.value })}>
          <option value="">{t("clinical_materials")}</option>
          {(mats.data ?? []).map((m: any) => (
            <option key={m.id} value={m.id}>{lang === "ar" && m.name_ar ? m.name_ar : m.name}</option>
          ))}
        </Select>
        <Select value={form.inventory_item_id} onChange={(e) => setForm({ ...form, inventory_item_id: e.target.value })}>
          <option value="">{t("inventory")}</option>
          {(inv.data ?? []).map((i: any) => (
            <option key={i.id} value={i.id}>{i.name} ({i.sku})</option>
          ))}
        </Select>
        <Input value={form.qty_per_use} onChange={(e) => setForm({ ...form, qty_per_use: e.target.value })} placeholder="qty" />
      </div>
      <Button
        disabled={!form.clinical_material_id || !form.inventory_item_id || mut.isPending}
        onClick={() => mut.mutate()}
      >
        {t("save")}
      </Button>
      <div className="mt-3 space-y-1 max-h-40 overflow-auto">
        {(maps.data ?? []).map((m: any) => (
          <div key={m.id} className="text-xs flex justify-between border-b py-1">
            <span>{lang === "ar" && m.material_name_ar ? m.material_name_ar : m.material_name} → {m.inventory_name}</span>
            <span>×{m.qty_per_use} (stock {m.stock_qty})</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
