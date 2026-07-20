import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  getPatientProfile, listInsuranceProviders, updatePatient,
} from "@/lib/dcms.functions";
import { buildPatientTimeline } from "@/lib/patient-timeline";
import { useI18n } from "@/lib/i18n";
import { PatientForm, type Patient } from "@/components/PatientForm";
import { PatientTimeline } from "@/components/patients/PatientTimeline";
import { PatientFamilyPanel } from "@/components/patients/PatientFamilyPanel";
import {
  Badge, Button, Card, EmptyState, SidePanel, Table,
} from "@/components/ui-kit";
import {
  ArrowLeft, Calendar, CreditCard, Loader2, Pencil,
  Shield, Stethoscope, User,
} from "lucide-react";

export const Route = createFileRoute("/_app/patients/$id")({ component: Page });

type Tab = "overview" | "timeline" | "family" | "appointments" | "treatments" | "invoices" | "claims" | "prescriptions";

function fmtDate(v?: string | null) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString();
}

function fmtDateTime(v?: string | null) {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
}

function ageFromDob(dob?: string | null) {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age;
}

function statusTone(s: string): "default" | "success" | "warning" | "danger" | "info" {
  if (["completed", "paid", "approved"].includes(s)) return "success";
  if (["scheduled", "confirmed", "issued", "submitted", "in_progress"].includes(s)) return "info";
  if (["partial", "under_review", "draft"].includes(s)) return "warning";
  if (["cancelled", "void", "rejected", "no_show"].includes(s)) return "danger";
  return "default";
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium whitespace-pre-wrap">{value}</div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, tone }: {
  icon: typeof User;
  label: string;
  value: string | number;
  tone?: string;
}) {
  return (
    <Card className="!p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary">
          <Icon size={18} />
        </div>
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className={`text-lg font-semibold tabular-nums ${tone ?? ""}`}>{value}</div>
        </div>
      </div>
    </Card>
  );
}

function Page() {
  const { id } = useParams({ from: "/_app/patients/$id" });
  const patientId = Number(id);
  const { t } = useI18n();
  const nav = useNavigate();
  const qc = useQueryClient();
  const profileFn = useServerFn(getPatientProfile);
  const update = useServerFn(updatePatient);
  const listIns = useServerFn(listInsuranceProviders);

  const [tab, setTab] = useState<Tab>("overview");
  const [editOpen, setEditOpen] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ["patient-profile", patientId],
    queryFn: () => profileFn({ data: { id: patientId } }),
    enabled: Number.isFinite(patientId) && patientId > 0,
  });

  const { data: insurers } = useQuery({
    queryKey: ["insurance-providers"],
    queryFn: () => listIns(),
  });

  const insuranceOptions = (insurers ?? []).map((p: { name: string }) => ({
    value: p.name,
    label: p.name,
  }));

  const updateMut = useMutation({
    mutationFn: (d: Record<string, unknown>) => update({ data: d as never }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["patient-profile", patientId] });
      qc.invalidateQueries({ queryKey: ["patients-search"] });
      qc.invalidateQueries({ queryKey: ["patients"] });
      setEditOpen(false);
    },
  });

  const p = data?.patient as Patient | undefined;

  useEffect(() => {
    if (p?.full_name) {
      document.title = `${p.full_name} — ${t("full_history")}`;
    }
  }, [p?.full_name, t]);

  const timeline = useMemo(() => {
    if (!data) return [];
    return buildPatientTimeline(
      {
        patient: data.patient as Patient & { created_at?: string },
        appointments: data.appointments as Record<string, unknown>[],
        treatments: data.treatments as Record<string, unknown>[],
        invoices: data.invoices as Record<string, unknown>[],
        claims: data.claims as Record<string, unknown>[],
        prescriptions: (data.prescriptions ?? []) as Record<string, unknown>[],
      },
      t,
    );
  }, [data, t]);

  if (isLoading) {
    return (
      <div className="grid place-items-center h-64">
        <Loader2 className="animate-spin text-muted-foreground" size={32} />
      </div>
    );
  }

  if (error || !data || !p) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => nav({ to: "/patients" })}>
          <ArrowLeft size={16} />{t("back_to_patients")}
        </Button>
        <Card><p className="text-destructive text-sm">{t("patient_not_found")}</p></Card>
      </div>
    );
  }

  const { stats, appointments, treatments, invoices, claims, prescriptions, familyMembers, familyHeadId } = data;
  const age = ageFromDob(p.dob);

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: "overview", label: t("overview") },
    { key: "timeline", label: t("timeline"), count: timeline.length },
    { key: "family", label: t("family"), count: familyMembers?.length ?? 0 },
    { key: "appointments", label: t("appointments"), count: stats.appointments_count },
    { key: "treatments", label: t("treatments"), count: stats.treatments_count },
    { key: "invoices", label: t("invoices"), count: stats.invoices_count },
    { key: "claims", label: t("claims"), count: stats.claims_count },
    { key: "prescriptions", label: t("prescriptions"), count: stats.prescriptions_count ?? 0 },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" onClick={() => nav({ to: "/patients" })}>
          <ArrowLeft size={16} />{t("back_to_patients")}
        </Button>
        <div className="flex-1" />
        <Link to="/appointments">
          <Button variant="secondary"><Calendar size={16} />{t("book_appointment")}</Button>
        </Link>
        <Link to="/treatments" search={{ patient: String(patientId) }}>
          <Button variant="secondary"><Stethoscope size={16} />{t("view_treatments")}</Button>
        </Link>
        <Button onClick={() => setEditOpen(true)}><Pencil size={16} />{t("edit_patient")}</Button>
      </div>

      <Card>
        <div className="flex flex-wrap gap-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <User size={32} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold">{p.full_name}</h1>
              {p.full_name_ar && <span className="text-muted-foreground" dir="rtl">{p.full_name_ar}</span>}
              <Badge tone="info">{p.file_no}</Badge>
              {p.gender && <Badge>{t(p.gender as "male" | "female" | "other")}</Badge>}
              {age != null && <Badge>{age} {t("years_old")}</Badge>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
              {p.phone && <span>{p.phone}</span>}
              {p.email && <span>{p.email}</span>}
              {p.emirates_id && <span>{t("emirates_id")}: {p.emirates_id}</span>}
              {p.insurance_provider && <span>{p.insurance_provider}</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {(p as Patient & { created_at?: string }).created_at && (
                <span>{t("registered_on")}: {fmtDateTime((p as Patient & { created_at?: string }).created_at)}</span>
              )}
              {stats.last_visit && (
                <span>{t("last_visit")}: {fmtDateTime(stats.last_visit)}</span>
              )}
              {stats.upcoming_appointment && (
                <span className="text-primary font-medium">
                  {t("next_appointment")}: {fmtDateTime(stats.upcoming_appointment)}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Calendar} label={t("appointments")} value={stats.appointments_count} />
        <StatCard icon={Stethoscope} label={t("treatments")} value={stats.treatments_count} />
        <StatCard icon={CreditCard} label={t("invoices")} value={stats.invoices_count} />
        <StatCard
          icon={Shield}
          label={t("outstanding")}
          value={`${stats.outstanding_balance.toFixed(2)} AED`}
          tone={stats.outstanding_balance > 0 ? "text-warning" : ""}
        />
      </div>

      <div className="flex flex-wrap gap-1 border-b pb-px">
        {tabs.map((tb) => (
          <button
            key={tb.key}
            type="button"
            onClick={() => setTab(tb.key)}
            className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${
              tab === tb.key
                ? "bg-card border border-b-0 text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            {tb.label}
            {tb.count != null && tb.count > 0 && (
              <span className="ms-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs tabular-nums">{tb.count}</span>
            )}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <h3 className="font-semibold mb-3">{t("personal_info")}</h3>
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label={t("dob")} value={fmtDate(p.dob)} />
              <InfoRow label={t("nationality")} value={p.nationality} />
              <InfoRow label={t("occupation")} value={p.occupation} />
              <InfoRow label={t("marital_status")} value={p.marital_status ? t(p.marital_status as "single") : null} />
              <InfoRow label={t("blood_type")} value={p.blood_type} />
              <InfoRow label={t("preferred_language")} value={p.preferred_language} />
              <InfoRow label={t("address")} value={p.address} />
            </div>
          </Card>

          <Card>
            <h3 className="font-semibold mb-3">{t("contact_info")}</h3>
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label={t("phone")} value={p.phone} />
              <InfoRow label={t("email")} value={p.email} />
              <InfoRow label={t("emirates_id")} value={p.emirates_id} />
              <InfoRow label={t("emergency_contact_name")} value={p.emergency_contact_name} />
              <InfoRow label={t("emergency_contact_phone")} value={p.emergency_contact_phone} />
            </div>
          </Card>

          <Card>
            <h3 className="font-semibold mb-3">{t("insurance_info")}</h3>
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label={t("insurance_provider")} value={p.insurance_provider} />
              <InfoRow label={t("insurance_no")} value={p.insurance_no} />
              <InfoRow label={t("referring_doctor")} value={p.referring_doctor} />
            </div>
          </Card>

          <Card>
            <h3 className="font-semibold mb-3">{t("medical_history")}</h3>
            <div className="space-y-3">
              {p.allergies && (
                <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
                  <div className="text-xs font-semibold text-destructive mb-1">{t("allergies")}</div>
                  <div className="text-sm whitespace-pre-wrap">{p.allergies}</div>
                </div>
              )}
              <InfoRow label={t("chronic_conditions")} value={p.chronic_conditions} />
              <InfoRow label={t("medications")} value={p.medications} />
              <InfoRow label={t("medical_notes")} value={p.medical_notes} />
              {!p.allergies && !p.chronic_conditions && !p.medications && !p.medical_notes && (
                <p className="text-sm text-muted-foreground">{t("no_medical_history")}</p>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === "overview" && timeline.length > 0 && (
        <PatientTimeline items={timeline} limit={5} title={t("recent_activity")} compact />
      )}

      {tab === "overview" && (familyMembers?.length ?? 0) > 1 && (
        <PatientFamilyPanel
          patientId={patientId}
          familyHeadId={familyHeadId ?? patientId}
          members={familyMembers as Parameters<typeof PatientFamilyPanel>[0]["members"]}
        />
      )}

      {tab === "family" && (
        <PatientFamilyPanel
          patientId={patientId}
          familyHeadId={familyHeadId ?? patientId}
          members={(familyMembers ?? [{ id: patientId, file_no: p.file_no, full_name: p.full_name, full_name_ar: p.full_name_ar ?? null, phone: p.phone ?? null, gender: p.gender ?? "other", is_head: 1 }]) as Parameters<typeof PatientFamilyPanel>[0]["members"]}
        />
      )}

      {tab === "timeline" && (
        <PatientTimeline items={timeline} showFilters title={t("full_history")} />
      )}

      {tab === "appointments" && (
        appointments.length === 0 ? (
          <Card><EmptyState label={t("no_appointments_patient")} /></Card>
        ) : (
          <Table head={[t("date_time"), t("dentist"), t("reason"), t("duration"), t("status"), t("details")]}>
            {(appointments as Record<string, unknown>[]).map((a) => (
              <tr key={String(a.id)}>
                <td className="px-4 py-2.5">{fmtDateTime(a.scheduled_at as string)}</td>
                <td className="px-4 py-2.5">{String(a.dentist_name ?? "—")}</td>
                <td className="px-4 py-2.5">{String(a.reason ?? "—")}</td>
                <td className="px-4 py-2.5">{String(a.duration_min)} {t("mins")}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={statusTone(String(a.status))}>{String(a.status)}</Badge>
                </td>
                <td className="px-4 py-2.5 text-sm text-muted-foreground max-w-xs truncate">
                  {String(a.notes ?? "—")}
                </td>
              </tr>
            ))}
          </Table>
        )
      )}

      {tab === "treatments" && (
        treatments.length === 0 ? (
          <Card><EmptyState label={t("no_treatments_patient")} /></Card>
        ) : (
          <>
            <div className="flex justify-end mb-2">
              <Link to="/treatments" search={{ patient: String(patientId) }}>
                <Button variant="secondary" className="!h-8 !text-xs">
                  <Stethoscope size={14} />
                  {t("open_treatment_chart")}
                </Button>
              </Link>
            </div>
            <Table head={[t("date_time"), t("tooth"), t("procedure"), t("dentist"), t("status"), t("total"), t("details")]}>
            {(treatments as Record<string, unknown>[]).map((tx) => (
              <tr key={String(tx.id)}>
                <td className="px-4 py-2.5">{fmtDate((tx.performed_on as string) ?? (tx.created_at as string))}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{String(tx.tooth_no ?? "—")}</td>
                <td className="px-4 py-2.5">{String(tx.procedure_name)}</td>
                <td className="px-4 py-2.5">{String(tx.dentist_name ?? "—")}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={statusTone(String(tx.status))}>{String(tx.status)}</Badge>
                </td>
                <td className="px-4 py-2.5 tabular-nums">{Number(tx.price).toFixed(2)}</td>
                <td className="px-4 py-2.5 text-sm text-muted-foreground max-w-xs truncate">
                  {String(tx.diagnosis || tx.treatment_notes || "—")}
                </td>
              </tr>
            ))}
          </Table>
          </>
        )
      )}

      {tab === "invoices" && (
        invoices.length === 0 ? (
          <Card><EmptyState label={t("no_invoices_patient")} /></Card>
        ) : (
          <Table head={[t("invoice_no"), t("issue_date"), t("total"), t("paid"), t("balance"), t("status"), t("actions")]}>
            {(invoices as Record<string, unknown>[]).map((inv) => {
              const balance = Number(inv.total) - Number(inv.paid);
              return (
                <tr key={String(inv.id)} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5">
                    <Link
                      to="/invoices/$id"
                      params={{ id: String(inv.id) }}
                      className="font-mono text-xs text-primary hover:underline font-medium"
                    >
                      {String(inv.invoice_no)}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{fmtDate(inv.issue_date as string)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{Number(inv.total).toFixed(2)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{Number(inv.paid).toFixed(2)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{balance.toFixed(2)}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={statusTone(String(inv.status))}>{String(inv.status)}</Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <Link
                      to="/invoices/$id"
                      params={{ id: String(inv.id) }}
                      className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                    >
                      {t("view_details")}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </Table>
        )
      )}

      {tab === "claims" && (
        claims.length === 0 ? (
          <Card><EmptyState label={t("no_claims_patient")} /></Card>
        ) : (
          <Table head={[t("claim_no"), t("provider"), t("service_date"), t("amount_claimed"), t("amount_approved"), t("status")]}>
            {(claims as Record<string, unknown>[]).map((c) => (
              <tr key={String(c.id)}>
                <td className="px-4 py-2.5 font-mono text-xs">{String(c.claim_no)}</td>
                <td className="px-4 py-2.5">{String(c.provider)}</td>
                <td className="px-4 py-2.5">{fmtDate(c.service_date as string)}</td>
                <td className="px-4 py-2.5 tabular-nums">{Number(c.amount_claimed).toFixed(2)}</td>
                <td className="px-4 py-2.5 tabular-nums">{Number(c.amount_approved).toFixed(2)}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={statusTone(String(c.status))}>{String(c.status).replace("_", " ")}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        )
      )}

      {tab === "prescriptions" && (
        (prescriptions ?? []).length === 0 ? (
          <Card><EmptyState label={t("no_prescriptions_patient")} /></Card>
        ) : (
          <Table head={[t("date"), t("prescriptions"), t("dosage"), t("details")]}>
            {(prescriptions as Record<string, unknown>[]).map((rx) => (
              <tr key={String(rx.id)}>
                <td className="px-4 py-2.5">{fmtDate((rx.prescribed_on as string) ?? (rx.created_at as string))}</td>
                <td className="px-4 py-2.5 font-medium">{String(rx.medication)}</td>
                <td className="px-4 py-2.5">{String(rx.dosage ?? "—")}</td>
                <td className="px-4 py-2.5 text-sm text-muted-foreground max-w-xs truncate">
                  {String(rx.instructions ?? "—")}
                </td>
              </tr>
            ))}
          </Table>
        )
      )}

      <SidePanel
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={t("edit_patient")}
        widthClass="max-w-lg"
      >
        <PatientForm
          patient={p}
          insuranceOptions={insuranceOptions}
          pending={updateMut.isPending}
          onCancel={() => setEditOpen(false)}
          onSubmit={(obj) => {
            updateMut.mutate({
              ...obj,
              id: p.id,
              gender: obj.gender || "other",
              marital_status: obj.marital_status || "other",
            });
          }}
        />
      </SidePanel>
    </div>
  );
}
