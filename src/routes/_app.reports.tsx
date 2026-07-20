import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  listPatients, listEmployees,
  reportAppointments, reportClaims, reportInventory, reportInvoices, reportOperationsSummary,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Button, Card, EmptyState, Field, Input, PageHeader, Select, Table } from "@/components/ui-kit";
import { Download, Printer, FileText } from "lucide-react";

export const Route = createFileRoute("/_app/reports")({ component: Page });

type Kind = "operations" | "invoices" | "appointments" | "claims" | "inventory";

function fmtDate(v: unknown) {
  if (v == null || v === "") return "—";
  if (typeof v === "string") return v.slice(0, 10);
  const d = v instanceof Date ? v : new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? String(v) : d.toISOString().slice(0, 10);
}

function fmtDateTime(v: unknown) {
  if (v == null || v === "") return "—";
  const d = v instanceof Date ? v : new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
}

function downloadCsv(name: string, csv: string) {
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function Page() {
  const { t } = useI18n();
  const [kind, setKind] = useState<Kind>("invoices");
  const [filters, setFilters] = useState<any>({
    from: "", to: "", status: "", patient_id: "", dentist_id: "",
    provider: "", category: "", low_stock_only: false,
  });
  const set = (k: string, v: any) => setFilters((f: any) => ({ ...f, [k]: v }));

  const invF = useServerFn(reportInvoices);
  const appF = useServerFn(reportAppointments);
  const claimF = useServerFn(reportClaims);
  const invenF = useServerFn(reportInventory);
  const opsF = useServerFn(reportOperationsSummary);
  const patientsQ = useQuery({ queryKey: ["patients"], queryFn: useServerFn(listPatients) });
  const empQ = useQuery({ queryKey: ["employees"], queryFn: useServerFn(listEmployees) });

  const invMut = useMutation({ mutationFn: (d: any) => invF({ data: d }) });
  const appMut = useMutation({ mutationFn: (d: any) => appF({ data: d }) });
  const claimMut = useMutation({ mutationFn: (d: any) => claimF({ data: d }) });
  const invenMut = useMutation({ mutationFn: (d: any) => invenF({ data: d }) });
  const opsMut = useMutation({ mutationFn: (d: any) => opsF({ data: d }) });

  const active =
    kind === "operations" ? opsMut.data :
    kind === "invoices" ? invMut.data :
    kind === "appointments" ? appMut.data :
    kind === "claims" ? claimMut.data :
    invenMut.data;

  const run = () => {
    const base = {
      from: filters.from || null,
      to: filters.to || null,
      status: filters.status || null,
      patient_id: filters.patient_id ? Number(filters.patient_id) : null,
      dentist_id: filters.dentist_id ? Number(filters.dentist_id) : null,
      provider: filters.provider || null,
      category: filters.category || null,
      low_stock_only: !!filters.low_stock_only,
    };
    if (kind === "operations") opsMut.mutate(base);
    else if (kind === "invoices") invMut.mutate(base);
    else if (kind === "appointments") appMut.mutate(base);
    else if (kind === "claims") claimMut.mutate(base);
    else invenMut.mutate(base);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("reports")}
        action={
          <div className="flex gap-2">
            {active && (
              <>
                <Button variant="secondary" onClick={() => downloadCsv(`${kind}-report.csv`, (active as any).csv)}>
                  <Download size={16} /> {t("export_csv")}
                </Button>
                <Button variant="secondary" onClick={() => window.print()}>
                  <Printer size={16} /> {t("print_pdf")}
                </Button>
              </>
            )}
          </div>
        }
      />

      <Card>
        <div className="flex gap-2 print:hidden mb-3">
          <TabBtn active={kind === "operations"} onClick={() => setKind("operations")}>{t("operations_summary")}</TabBtn>
          <TabBtn active={kind === "invoices"} onClick={() => setKind("invoices")}>{t("invoice_report")}</TabBtn>
          <TabBtn active={kind === "appointments"} onClick={() => setKind("appointments")}>{t("appointment_report")}</TabBtn>
          <TabBtn active={kind === "claims"} onClick={() => setKind("claims")}>{t("claims_report")}</TabBtn>
          <TabBtn active={kind === "inventory"} onClick={() => setKind("inventory")}>{t("inventory_report")}</TabBtn>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 print:hidden">
          {kind !== "inventory" && (
            <>
              <Field label={t("from_date")}>
                <Input type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />
              </Field>
              <Field label={t("to_date")}>
                <Input type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />
              </Field>
              {kind !== "operations" && (
              <Field label={t("patient")}>
                <Select value={filters.patient_id} onChange={(e) => set("patient_id", e.target.value)}>
                  <option value="">{t("all")}</option>
                  {patientsQ.data?.map((p: any) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </Select>
              </Field>
              )}
              {kind !== "operations" && (
              <Field label={t("status")}>
                <Select value={filters.status} onChange={(e) => set("status", e.target.value)}>
                  <option value="">{t("all")}</option>
                  {kind === "invoices" && ["draft", "issued", "paid", "partial", "void"].map((s) => <option key={s} value={s}>{s}</option>)}
                  {kind === "appointments" && ["scheduled", "confirmed", "completed", "cancelled", "no_show"].map((s) => <option key={s} value={s}>{s}</option>)}
                  {kind === "claims" && ["draft", "submitted", "under_review", "approved", "partial", "rejected", "paid"].map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              </Field>
              )}
            </>
          )}
          {kind === "appointments" && (
            <Field label={t("dentist")}>
              <Select value={filters.dentist_id} onChange={(e) => set("dentist_id", e.target.value)}>
                <option value="">{t("all")}</option>
                {empQ.data?.filter((e: any) => /dentist|doctor|طبيب/i.test(e.role))
                  .map((e: any) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
              </Select>
            </Field>
          )}
          {kind === "claims" && (
            <Field label={t("provider")}>
              <Input value={filters.provider} onChange={(e) => set("provider", e.target.value)} placeholder="e.g. Daman" />
            </Field>
          )}
          {kind === "inventory" && (
            <>
              <Field label={t("category")}>
                <Input value={filters.category} onChange={(e) => set("category", e.target.value)} />
              </Field>
              <Field label={t("low_stock_only")}>
                <label className="inline-flex items-center h-10 gap-2 text-sm">
                  <input type="checkbox" checked={filters.low_stock_only}
                    onChange={(e) => set("low_stock_only", e.target.checked)} />
                  {t("show_low_stock")}
                </label>
              </Field>
            </>
          )}
          <div className="flex items-end">
            <Button onClick={run}><FileText size={16} /> {t("generate")}</Button>
          </div>
        </div>
      </Card>

      {kind === "invoices" && invMut.data && <InvoicesView data={invMut.data} t={t} />}
      {kind === "operations" && opsMut.data && <OperationsView data={opsMut.data} t={t} />}
      {kind === "appointments" && appMut.data && <AppointmentsView data={appMut.data} t={t} />}
      {kind === "claims" && claimMut.data && <ClaimsView data={claimMut.data} t={t} />}
      {kind === "inventory" && invenMut.data && <InventoryView data={invenMut.data} t={t} />}
      {!active && <Card><EmptyState label={t("no_data")} /></Card>}
    </div>
  );
}

function OperationsView({ data, t }: any) {
  const s = data.summary;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI label={t("appointments")} value={String(s.appointments.total)} />
        <KPI label={t("collected")} value={Number(s.invoices.collected).toFixed(2)} />
        <KPI label={t("outstanding_balance")} value={Number(s.invoices.outstanding).toFixed(2)} />
        <KPI label={t("claims")} value={String(s.claims.total)} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <h3 className="font-semibold mb-3">{t("operations_summary")}</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border p-3"><div className="text-muted-foreground text-xs">{t("appointments_completed")}</div><div className="font-semibold">{s.appointments.completed}</div></div>
            <div className="rounded-lg border p-3"><div className="text-muted-foreground text-xs">{t("no_show")}</div><div className="font-semibold">{s.appointments.noShow}</div></div>
            <div className="rounded-lg border p-3"><div className="text-muted-foreground text-xs">{t("claims_under_review")}</div><div className="font-semibold">{s.claims.underReview}</div></div>
            <div className="rounded-lg border p-3"><div className="text-muted-foreground text-xs">{t("dash_rejected_claims")}</div><div className="font-semibold">{s.claims.rejected}</div></div>
            <div className="rounded-lg border p-3"><div className="text-muted-foreground text-xs">{t("pending_leave")}</div><div className="font-semibold">{s.hr.pendingLeave}</div></div>
            <div className="rounded-lg border p-3"><div className="text-muted-foreground text-xs">{t("expiring_items")}</div><div className="font-semibold">{s.inventory.expiring}</div></div>
          </div>
        </Card>
        <Card>
          <h3 className="font-semibold mb-3">{t("operations_highlights")}</h3>
          <div className="space-y-2 text-sm">
            <div className="rounded-lg border p-3 flex justify-between"><span>{t("low_stock")}</span><strong>{s.inventory.lowStock}</strong></div>
            <div className="rounded-lg border p-3 flex justify-between"><span>{t("stock_value")}</span><strong>{Number(s.inventory.stockValue).toFixed(2)}</strong></div>
            <div className="rounded-lg border p-3 flex justify-between"><span>{t("expiring_docs")}</span><strong>{s.hr.expiringDocs}</strong></div>
            <div className="rounded-lg border p-3 flex justify-between"><span>{t("absences")}</span><strong>{s.hr.absences}</strong></div>
          </div>
        </Card>
      </div>
      <Card>
        <h3 className="font-semibold mb-3">{t("top_outstanding_invoices")}</h3>
        {!s.topOutstanding?.length ? (
          <EmptyState label={t("no_data")} />
        ) : (
          <Table head={[t("invoice_no"), t("patient"), t("balance")]}>
            {s.topOutstanding.map((r: any) => (
              <tr key={r.invoice_no}>
                <td className="px-4 py-2 font-mono text-xs">{r.invoice_no}</td>
                <td className="px-4 py-2">{r.patient}</td>
                <td className="px-4 py-2 font-medium">{Number(r.balance).toFixed(2)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: any }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-md text-sm border transition ${active ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-accent"}`}
    >
      {children}
    </button>
  );
}

function KPI({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3 bg-card">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

function InvoicesView({ data, t }: any) {
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <KPI label={t("count")} value={String(data.rows.length)} />
        <KPI label={t("subtotal")} value={Number(data.totals.subtotal).toFixed(2)} />
        <KPI label={t("vat")} value={Number(data.totals.vat).toFixed(2)} />
        <KPI label={t("total")} value={Number(data.totals.total).toFixed(2)} />
        <KPI label={t("outstanding")} value={Number(data.totals.outstanding).toFixed(2)} />
      </div>
      <Table head={[t("invoice_no"), t("issue_date"), t("patient"), t("subtotal"), t("vat"), t("total"), t("paid"), t("status")]}>
        {data.rows.map((r: any) => (
          <tr key={r.invoice_no}>
            <td className="px-4 py-2 font-mono text-xs">{r.invoice_no}</td>
            <td className="px-4 py-2">{fmtDate(r.issue_date)}</td>
            <td className="px-4 py-2">{r.patient}</td>
            <td className="px-4 py-2">{Number(r.subtotal).toFixed(2)}</td>
            <td className="px-4 py-2">{Number(r.vat).toFixed(2)}</td>
            <td className="px-4 py-2 font-medium">{Number(r.total).toFixed(2)}</td>
            <td className="px-4 py-2">{Number(r.paid).toFixed(2)}</td>
            <td className="px-4 py-2 capitalize">{r.status}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function AppointmentsView({ data, t }: any) {
  const byStatus = data.byStatus ?? {};
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <KPI label={t("count")} value={String(data.count)} />
        {Object.entries(byStatus).map(([k, v]) => (
          <KPI key={k} label={k} value={String(v)} />
        ))}
      </div>
      <Table head={[t("date_time"), t("patient"), t("dentist"), t("reason"), t("status"), t("duration")]}>
        {data.rows.map((r: any, i: number) => (
          <tr key={i}>
            <td className="px-4 py-2">{fmtDateTime(r.scheduled_at)}</td>
            <td className="px-4 py-2">{r.patient}</td>
            <td className="px-4 py-2">{r.dentist ?? "—"}</td>
            <td className="px-4 py-2">{r.reason ?? "—"}</td>
            <td className="px-4 py-2 capitalize">{r.status}</td>
            <td className="px-4 py-2">{r.duration_min}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function ClaimsView({ data, t }: any) {
  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KPI label={t("count")} value={String(data.count)} />
        <KPI label={t("amount_claimed")} value={Number(data.totals.claimed).toFixed(2)} />
        <KPI label={t("amount_approved")} value={Number(data.totals.approved).toFixed(2)} />
        <KPI label={t("approval_rate")} value={
          data.totals.claimed > 0
            ? `${((data.totals.approved / data.totals.claimed) * 100).toFixed(1)}%`
            : "—"
        } />
      </div>
      <Table head={[t("claim_no"), t("service_date"), t("patient"), t("provider"), t("amount_claimed"), t("amount_approved"), t("status")]}>
        {data.rows.map((r: any) => (
          <tr key={r.claim_no}>
            <td className="px-4 py-2 font-mono text-xs">{r.claim_no}</td>
            <td className="px-4 py-2">{fmtDate(r.service_date)}</td>
            <td className="px-4 py-2">{r.patient}</td>
            <td className="px-4 py-2">{r.provider}</td>
            <td className="px-4 py-2">{Number(r.amount_claimed).toFixed(2)}</td>
            <td className="px-4 py-2">{Number(r.amount_approved).toFixed(2)}</td>
            <td className="px-4 py-2 capitalize">{r.status.replace("_", " ")}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

function InventoryView({ data, t }: any) {
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <KPI label={t("count")} value={String(data.rows.length)} />
        <KPI label={t("stock_value")} value={Number(data.totalValue).toFixed(2)} />
        <KPI label={t("low_stock")} value={String(data.lowStock)} />
      </div>
      <Table head={[t("sku"), t("name"), t("category"), t("quantity"), t("reorder_level"), t("cost"), t("stock_value"), t("supplier")]}>
        {data.rows.map((r: any) => (
          <tr key={r.sku} className={Number(r.quantity) <= Number(r.reorder_level) ? "bg-destructive/5" : ""}>
            <td className="px-4 py-2 font-mono text-xs">{r.sku}</td>
            <td className="px-4 py-2 font-medium">{r.name}</td>
            <td className="px-4 py-2">{r.category ?? "—"}</td>
            <td className="px-4 py-2">{r.quantity}</td>
            <td className="px-4 py-2">{r.reorder_level}</td>
            <td className="px-4 py-2">{Number(r.cost).toFixed(2)}</td>
            <td className="px-4 py-2 font-medium">{Number(r.value).toFixed(2)}</td>
            <td className="px-4 py-2">{r.supplier ?? "—"}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
