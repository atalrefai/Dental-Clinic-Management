export type TimelineKind =
  | "appointment"
  | "treatment"
  | "invoice"
  | "claim"
  | "prescription"
  | "registered";

export type PatientTimelineItem = {
  key: string;
  at: number;
  kind: TimelineKind;
  title: string;
  detail?: string;
  status?: string;
  href?: string;
  entityId?: number;
};

type TFn = (key: string) => string;

export function buildPatientTimeline(
  data: {
    patient: { id?: number; created_at?: string; file_no?: string };
    appointments: Record<string, unknown>[];
    treatments: Record<string, unknown>[];
    invoices: Record<string, unknown>[];
    claims: Record<string, unknown>[];
    prescriptions?: Record<string, unknown>[];
  },
  t: TFn,
): PatientTimelineItem[] {
  const items: PatientTimelineItem[] = [];
  const patient = data.patient;
  const patientId = patient.id;

  if (patient.created_at) {
    items.push({
      key: "registered",
      at: new Date(patient.created_at).getTime(),
      kind: "registered",
      title: t("registered_on"),
      detail: patient.file_no,
    });
  }

  for (const a of data.appointments) {
    items.push({
      key: `appt-${a.id}`,
      at: new Date(String(a.scheduled_at)).getTime(),
      kind: "appointment",
      title: t("history_event_appointment"),
      detail: [a.reason, a.dentist_name].filter(Boolean).join(" · ") || undefined,
      status: String(a.status),
      href: "/appointments",
      entityId: Number(a.id),
    });
  }

  for (const tx of data.treatments) {
    const when = tx.performed_on || tx.created_at;
    items.push({
      key: `tx-${tx.id}`,
      at: new Date(String(when)).getTime(),
      kind: "treatment",
      title: String(tx.procedure_name),
      detail: [tx.tooth_no ? `${t("tooth")}: ${tx.tooth_no}` : null, tx.dentist_name, tx.diagnosis]
        .filter(Boolean)
        .join(" · ") || undefined,
      status: String(tx.status),
      href: patientId ? `/treatments?patient=${patientId}` : "/treatments",
      entityId: Number(tx.id),
    });
  }

  for (const inv of data.invoices) {
    items.push({
      key: `inv-${inv.id}`,
      at: new Date(String(inv.issue_date || inv.created_at)).getTime(),
      kind: "invoice",
      title: `${t("history_event_invoice")} ${inv.invoice_no}`,
      detail: `${Number(inv.total).toFixed(2)} AED · ${t("paid")}: ${Number(inv.paid).toFixed(2)}`,
      status: String(inv.status),
      href: `/invoices/${inv.id}`,
      entityId: Number(inv.id),
    });
  }

  for (const c of data.claims) {
    items.push({
      key: `claim-${c.id}`,
      at: new Date(String(c.service_date || c.created_at)).getTime(),
      kind: "claim",
      title: `${t("history_event_claim")} ${c.claim_no}`,
      detail: `${c.provider} · ${Number(c.amount_claimed).toFixed(2)} AED`,
      status: String(c.status),
      href: "/claims",
      entityId: Number(c.id),
    });
  }

  for (const rx of data.prescriptions ?? []) {
    const when = rx.prescribed_on || rx.created_at;
    items.push({
      key: `rx-${rx.id}`,
      at: new Date(String(when)).getTime(),
      kind: "prescription",
      title: String(rx.medication),
      detail: [rx.dosage, rx.instructions].filter(Boolean).join(" · ") || undefined,
      href: "/treatments",
    });
  }

  return items
    .filter((i) => Number.isFinite(i.at))
    .sort((a, b) => b.at - a.at);
}
