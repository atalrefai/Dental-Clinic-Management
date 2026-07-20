import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { getClaimPack, exportClaimsDohXml, linkClaimTreatments, listTreatments } from "@/lib/dcms.functions";
import { Button } from "@/components/ui-kit";
import { Loader2, Printer, ArrowLeft, Link2, FileCode2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/_app/claims/pack/$id")({ component: Page });

function Page() {
  const { id } = useParams({ from: "/_app/claims/pack/$id" });
  const { t } = useI18n();
  const nav = useNavigate();
  const qc = useQueryClient();
  const fn = useServerFn(getClaimPack);
  const listT = useServerFn(listTreatments);
  const linkFn = useServerFn(linkClaimTreatments);
  const exportXml = useServerFn(exportClaimsDohXml);
  const [exportError, setExportError] = useState<string | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ["claim-pack", id],
    queryFn: () => fn({ data: { id: Number(id) } }),
  });
  const [selected, setSelected] = useState<number[]>([]);

  useEffect(() => {
    if (data) document.title = `Claim ${(data as any).claim.claim_no} — Claim Pack`;
  }, [data]);

  const patientTreatments = useQuery({
    queryKey: ["claim-patient-tx", (data as any)?.claim?.patient_id],
    queryFn: () => listT({ data: { patient_id: Number((data as any).claim.patient_id) } }),
    enabled: !!(data as any)?.claim?.patient_id,
  });

  const linkMut = useMutation({
    mutationFn: () => linkFn({ data: { claim_id: Number(id), treatment_ids: selected } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["claim-pack", id] }),
  });

  const exportMut = useMutation({
    mutationFn: () => exportXml({ data: { ids: [Number(id)] } }),
    onSuccess: (result) => {
      if (result.ok && result.xml) {
        const blob = new Blob([result.xml], { type: "application/xml;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = result.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(a.href);
        setExportError(result.errors?.length
          ? result.errors.map((e: any) => `${e.claimNo}: ${e.issues.map((i: any) => i.message).join("; ")}`).join("\n")
          : null);
      } else if (result.errors?.length) {
        setExportError(result.errors.map((e: any) => `${e.claimNo}: ${e.issues.map((i: any) => i.message).join("; ")}`).join("\n"));
      }
    },
    onError: (err) => setExportError((err as Error).message),
  });

  if (isLoading) {
    return <div className="grid place-items-center h-64"><Loader2 className="animate-spin text-muted-foreground" /></div>;
  }
  if (error || !data) {
    return <div className="p-6 text-destructive">Failed to load claim.</div>;
  }
  const { claim, invoice, items, treatments } = data as any;

  return (
    <div className="max-w-4xl mx-auto">
      {exportError && (
        <div className="mb-4 rounded-lg border border-destructive/50 bg-destructive/5 p-3 print:hidden">
          <p className="text-sm font-medium text-destructive">{t("doh_export_errors")}</p>
          <pre className="text-xs mt-1 whitespace-pre-wrap text-destructive/90">{exportError}</pre>
        </div>
      )}
      <div className="flex items-center justify-between mb-4 print:hidden">
        <Button variant="ghost" onClick={() => nav({ to: "/claims" })}>
          <ArrowLeft size={16} /> Back
        </Button>
        <Button onClick={() => window.print()}>
          <Printer size={16} /> Print / Save as PDF
        </Button>
        <Button variant="secondary" onClick={() => { setExportError(null); exportMut.mutate(); }} disabled={exportMut.isPending}>
          <FileCode2 size={16} /> {t("export_doh_xml")}
        </Button>
      </div>

      <div className="mb-4 rounded-lg border p-4 print:hidden space-y-2">
        <div className="text-sm font-medium flex items-center gap-2"><Link2 size={14} /> Link treatments to this claim</div>
        <div className="max-h-40 overflow-auto space-y-1">
          {(patientTreatments.data ?? []).map((tr: any) => (
            <label key={tr.id} className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={selected.includes(Number(tr.id))}
                onChange={() =>
                  setSelected((prev) =>
                    prev.includes(Number(tr.id))
                      ? prev.filter((x) => x !== Number(tr.id))
                      : [...prev, Number(tr.id)],
                  )
                }
              />
              <span className="font-mono">{tr.tooth_no || "—"}</span>
              <span className="truncate flex-1">{tr.procedure_name}</span>
              <span>{Number(tr.price).toFixed(0)}</span>
            </label>
          ))}
        </div>
        <Button disabled={!selected.length || linkMut.isPending} onClick={() => linkMut.mutate()}>
          Save treatment links
        </Button>
      </div>

      <div className="bg-white text-black p-10 rounded-lg border shadow-sm print:shadow-none print:border-0 print:p-0 space-y-6">
        {/* Header */}
        <header className="flex justify-between items-start border-b pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Insurance Claim Pack</h1>
            <div className="text-sm text-gray-600 mt-1">
              DOH Abu Dhabi · Shafafiya e-Claim · Confidential Medical Document
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs uppercase text-gray-500">Claim No.</div>
            <div className="text-xl font-mono font-semibold">{claim.claim_no}</div>
            <div className="mt-2 inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase bg-gray-100 border">
              {claim.status.replace("_", " ")}
            </div>
          </div>
        </header>

        {/* Patient */}
        <section>
          <h2 className="text-sm font-semibold uppercase text-gray-500 mb-2">Patient</h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <Field label="Full Name" value={claim.patient_name} />
            <Field label="File No." value={claim.file_no} />
            <Field label="Gender" value={claim.gender} />
            <Field label="Date of Birth" value={fmtDate(claim.dob)} />
            <Field label="Phone" value={claim.phone} />
            <Field label="Email" value={claim.email} />
            <Field label="Emirates ID" value={claim.emirates_id} />
            <Field label="Nationality" value={claim.nationality} />
            <Field label="Address" value={claim.address} full />
          </div>
        </section>

        {/* Insurance */}
        <section>
          <h2 className="text-sm font-semibold uppercase text-gray-500 mb-2">Insurance & Service</h2>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <Field label="Provider" value={claim.provider} />
            <Field label="Policy No." value={claim.policy_no} />
            <Field label="Service Date" value={fmtDate(claim.service_date)} />
            <Field label="Submitted" value={fmtDateTime(claim.submitted_at)} />
            <Field label="Decision" value={fmtDateTime(claim.decision_at)} />
            <Field label="Diagnosis" value={claim.diagnosis} full />
            <Field label="Principal ICD-10" value={claim.principal_diagnosis_code} />
            <Field label="Authorization No." value={claim.authorization_no} />
            {claim.xml_exported_at && <Field label="XML Exported" value={fmtDateTime(claim.xml_exported_at)} />}
          </div>
        </section>

        {/* Visit / Treatments */}
        {treatments.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold uppercase text-gray-500 mb-2">Visit Details</h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="border px-3 py-1.5">Tooth</th>
                  <th className="border px-3 py-1.5">Procedure</th>
                  <th className="border px-3 py-1.5">Diagnosis</th>
                  <th className="border px-3 py-1.5">Status</th>
                  <th className="border px-3 py-1.5 text-right">Price</th>
                </tr>
              </thead>
              <tbody>
                {treatments.map((t: any) => (
                  <tr key={t.id}>
                    <td className="border px-3 py-1.5 font-mono">{t.tooth_no ?? "—"}</td>
                    <td className="border px-3 py-1.5">{t.procedure_name}</td>
                    <td className="border px-3 py-1.5">{t.diagnosis ?? "—"}</td>
                    <td className="border px-3 py-1.5 capitalize">{t.status}</td>
                    <td className="border px-3 py-1.5 text-right">{Number(t.price).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Line Items */}
        {invoice && (
          <section>
            <h2 className="text-sm font-semibold uppercase text-gray-500 mb-2">
              Invoice {invoice.invoice_no} · {fmtDate(invoice.issue_date)}
            </h2>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="border px-3 py-1.5">Description</th>
                  <th className="border px-3 py-1.5 text-right">Qty</th>
                  <th className="border px-3 py-1.5 text-right">Unit</th>
                  <th className="border px-3 py-1.5 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it: any) => (
                  <tr key={it.id}>
                    <td className="border px-3 py-1.5">{it.description}</td>
                    <td className="border px-3 py-1.5 text-right">{it.qty}</td>
                    <td className="border px-3 py-1.5 text-right">{Number(it.unit_price).toFixed(2)}</td>
                    <td className="border px-3 py-1.5 text-right">{Number(it.line_total).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={3} className="border px-3 py-1.5 text-right">Subtotal</td><td className="border px-3 py-1.5 text-right">{Number(invoice.subtotal).toFixed(2)}</td></tr>
                <tr><td colSpan={3} className="border px-3 py-1.5 text-right">VAT</td><td className="border px-3 py-1.5 text-right">{Number(invoice.vat).toFixed(2)}</td></tr>
                <tr><td colSpan={3} className="border px-3 py-1.5 text-right font-semibold">Total</td><td className="border px-3 py-1.5 text-right font-semibold">{Number(invoice.total).toFixed(2)}</td></tr>
                <tr><td colSpan={3} className="border px-3 py-1.5 text-right">Paid</td><td className="border px-3 py-1.5 text-right">{Number(invoice.paid).toFixed(2)}</td></tr>
              </tfoot>
            </table>
          </section>
        )}

        {/* Amounts */}
        <section className="grid grid-cols-2 gap-4">
          <div className="rounded-md border p-3">
            <div className="text-xs uppercase text-gray-500">Amount Claimed</div>
            <div className="text-xl font-semibold">{Number(claim.amount_claimed).toFixed(2)}</div>
          </div>
          <div className="rounded-md border p-3">
            <div className="text-xs uppercase text-gray-500">Amount Approved</div>
            <div className="text-xl font-semibold">{Number(claim.amount_approved).toFixed(2)}</div>
          </div>
        </section>

        {claim.notes && (
          <section>
            <h2 className="text-sm font-semibold uppercase text-gray-500 mb-1">Notes</h2>
            <p className="text-sm whitespace-pre-wrap">{claim.notes}</p>
          </section>
        )}

        {/* Signatures */}
        <section className="grid grid-cols-2 gap-8 pt-8">
          <SignatureBlock label="Attending Dentist" />
          <SignatureBlock label="Authorized Signatory" />
        </section>

        <footer className="text-[10px] text-gray-400 border-t pt-2">
          Generated {new Date().toLocaleString()} · This document contains confidential patient health information.
        </footer>
      </div>
    </div>
  );
}

function Field({ label, value, full = false }: { label: string; value: any; full?: boolean }) {
  return (
    <div className={full ? "col-span-2" : ""}>
      <div className="text-[11px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className="text-sm">{value ?? "—"}</div>
    </div>
  );
}

function SignatureBlock({ label }: { label: string }) {
  return (
    <div>
      <div className="border-b border-gray-400 h-12" />
      <div className="text-xs text-gray-600 mt-1">{label}</div>
    </div>
  );
}

function fmtDate(v: any): string {
  if (!v) return "—";
  try {
    return new Date(v).toISOString().slice(0, 10);
  } catch { return String(v); }
}
function fmtDateTime(v: any): string {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleString();
  } catch { return String(v); }
}
