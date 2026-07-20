import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  bulkInvoiceAction, createInvoice, listInvoices, listPatients, recordPayment,
} from "@/lib/dcms.functions";
import { BillFromTreatmentsModal } from "@/components/billing/BillFromTreatmentsModal";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, PageHeader, Select, Table } from "@/components/ui-kit";
import {
  CheckSquare, CreditCard, Eye, Plus, Receipt, Search, Stethoscope, Trash2, TrendingUp, Wallet,
} from "lucide-react";

export const Route = createFileRoute("/_app/invoices/")({ component: Page });

function fmtDate(v: unknown) {
  if (v == null || v === "") return "—";
  if (typeof v === "string") return v.slice(0, 10);
  const d = v instanceof Date ? v : new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? String(v) : d.toISOString().slice(0, 10);
}

function fmtMoney(n: number) {
  return `AED ${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function statusTone(s: string): "default" | "success" | "warning" | "danger" | "info" {
  if (s === "paid") return "success";
  if (s === "partial") return "warning";
  if (s === "void") return "danger";
  if (s === "issued" || s === "draft") return "info";
  return "default";
}

const STATUS_OPTIONS = ["all", "has_balance", "issued", "partial", "paid", "void", "draft"] as const;

function StatCard({ icon: Icon, label, value, sub }: {
  icon: typeof Receipt;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <Card className="!p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary shrink-0">
          <Icon size={18} />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-lg font-semibold tabular-nums">{value}</div>
          {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
        </div>
      </div>
    </Card>
  );
}

function Page() {
  const { t } = useI18n();
  const nav = useNavigate();
  const qc = useQueryClient();
  const list = useServerFn(listInvoices);
  const listP = useServerFn(listPatients);
  const create = useServerFn(createInvoice);
  const pay = useServerFn(recordPayment);
  const bulk = useServerFn(bulkInvoiceAction);
  const [open, setOpen] = useState(false);
  const [payFor, setPayFor] = useState<any>(null);
  const [lines, setLines] = useState([{ description: "", qty: 1, unit_price: 0 }]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkConfirm, setBulkConfirm] = useState<"mark_paid" | "void" | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>("all");
  const [billOpen, setBillOpen] = useState(false);

  const { data } = useQuery({ queryKey: ["invoices"], queryFn: () => list() });
  const { data: patients } = useQuery({ queryKey: ["patients"], queryFn: () => listP() });

  const createMut = useMutation({
    mutationFn: (d: any) => create({ data: d }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoices"] });
      setOpen(false); setLines([{ description: "", qty: 1, unit_price: 0 }]);
    },
  });
  const payMut = useMutation({
    mutationFn: (d: any) => pay({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invoices"] }); setPayFor(null); },
  });
  const bulkMut = useMutation({
    mutationFn: (d: { ids: number[]; action: "mark_paid" | "mark_issued" | "void" }) => bulk({ data: d }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invoices"] }); setSelected(new Set()); },
  });

  const subtotal = lines.reduce((s, l) => s + Number(l.qty || 0) * Number(l.unit_price || 0), 0);
  const vat = +(subtotal * 0.05).toFixed(2);
  const total = +(subtotal + vat).toFixed(2);

  const stats = useMemo(() => {
    const rows = data ?? [];
    let outstanding = 0;
    let collected = 0;
    let unpaidCount = 0;
    for (const i of rows as Record<string, unknown>[]) {
      const st = String(i.status);
      const paid = Number(i.paid);
      const tot = Number(i.total);
      collected += paid;
      if (st !== "void" && st !== "paid") {
        outstanding += Math.max(0, tot - paid);
        unpaidCount++;
      }
    }
    return { count: rows.length, outstanding, collected, unpaidCount };
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((i: Record<string, unknown>) => {
      if (statusFilter === "has_balance") {
        const bal = Number(i.total) - Number(i.paid);
        if (!(bal > 0 && i.status !== "void" && i.status !== "paid")) return false;
      } else if (statusFilter !== "all" && String(i.status) !== statusFilter) return false;
      if (!q) return true;
      return (
        String(i.invoice_no).toLowerCase().includes(q)
        || String(i.patient_name).toLowerCase().includes(q)
      );
    });
  }, [data, search, statusFilter]);

  const toggle = (id: number) => setSelected((s) => {
    const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n;
  });
  const selectableIds = useMemo(
    () => (data ?? []).filter((i: any) => i.status !== "paid").map((i: any) => Number(i.id)),
    [data],
  );
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selected.has(id));
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(selectableIds));

  const runBulk = (action: "mark_paid" | "mark_issued" | "void") => {
    if (selected.size === 0) return;
    if (action === "void" || action === "mark_paid") {
      setBulkConfirm(action);
      return;
    }
    bulkMut.mutate({ ids: Array.from(selected), action });
  };

  const bulkConfirmTitle =
    bulkConfirm === "void"
      ? `Void ${selected.size} invoice(s)?`
      : bulkConfirm === "mark_paid"
        ? `Mark ${selected.size} invoice(s) as fully paid?`
        : "";

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("invoices")}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setBillOpen(true)}>
              <Stethoscope size={16} />
              {t("bill_from_treatments")}
            </Button>
            <Button onClick={() => setOpen(true)}><Plus size={16} />{t("add_invoice")}</Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={Receipt} label={t("total_invoices")} value={String(stats.count)} />
        <StatCard
          icon={Wallet}
          label={t("outstanding_balance")}
          value={fmtMoney(stats.outstanding)}
          sub={`${stats.unpaidCount} ${t("unpaid_invoices")}`}
        />
        <StatCard icon={TrendingUp} label={t("collected")} value={fmtMoney(stats.collected)} />
        <StatCard icon={CreditCard} label={t("paid_invoices")} value={String((data ?? []).filter((i: any) => i.status === "paid").length)} />
      </div>

      <Card className="!p-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              className="ps-9"
              placeholder={t("search_invoices")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            className="sm:w-44"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          >
            <option value="all">{t("all_statuses")}</option>
            <option value="has_balance">{t("has_balance")}</option>
            {STATUS_OPTIONS.filter((s) => s !== "all" && s !== "has_balance").map((s) => (
              <option key={s} value={s}>{s.replace("_", " ")}</option>
            ))}
          </Select>
        </div>
      </Card>

      {selected.size > 0 && (
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium">{selected.size} selected</span>
            <Button variant="success" onClick={() => runBulk("mark_paid")} disabled={bulkMut.isPending}>
              <Wallet size={14} /> Mark as Paid
            </Button>
            <Button variant="secondary" onClick={() => runBulk("mark_issued")} disabled={bulkMut.isPending}>
              <CheckSquare size={14} /> Approve / Issue
            </Button>
            <Button variant="danger" onClick={() => runBulk("void")} disabled={bulkMut.isPending}>
              <Trash2 size={14} /> Void
            </Button>
            <button className="text-xs text-muted-foreground underline" onClick={() => setSelected(new Set())}>Clear</button>
            {bulkMut.data && <span className="text-xs text-success">Updated {(bulkMut.data as any).affected} row(s)</span>}
          </div>
        </Card>
      )}

      {(!data || data.length === 0) ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : filtered.length === 0 ? (
        <Card><EmptyState label={t("no_matching_invoices")} /></Card>
      ) : (
        <Table head={[
          <input key="all" type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" /> as any,
          t("invoice_no"), t("patient"), t("issue_date"), t("total"), t("paid"), t("balance"), t("status"), t("actions"),
        ]}>
          {filtered.map((i: any) => {
            const isPaid = i.status === "paid";
            const balance = Number(i.total) - Number(i.paid);
            return (
              <tr
                key={i.id}
                className="hover:bg-muted/30 cursor-pointer transition-colors"
                onClick={() => nav({ to: "/invoices/$id", params: { id: String(i.id) } })}
              >
                <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selected.has(i.id)}
                    disabled={isPaid}
                    onChange={() => toggle(i.id)}
                    aria-label={`Select ${i.invoice_no}`}
                  />
                </td>
                <td className="px-4 py-2.5">
                  <Link
                    to="/invoices/$id"
                    params={{ id: String(i.id) }}
                    className="font-mono text-xs text-primary hover:underline font-medium"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {i.invoice_no}
                  </Link>
                </td>
                <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <Link
                    to="/patients/$id"
                    params={{ id: String(i.patient_id) }}
                    className="font-medium hover:text-primary hover:underline"
                  >
                    {i.patient_name}
                  </Link>
                </td>
                <td className="px-4 py-2.5">{fmtDate(i.issue_date)}</td>
                <td className="px-4 py-2.5 tabular-nums">{fmtMoney(Number(i.total))}</td>
                <td className="px-4 py-2.5 tabular-nums">{fmtMoney(Number(i.paid))}</td>
                <td className={`px-4 py-2.5 tabular-nums font-medium ${balance > 0 && i.status !== "void" ? "text-warning" : "text-muted-foreground"}`}>
                  {i.status === "void" ? "—" : fmtMoney(balance)}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={statusTone(i.status)}>{i.status}</Badge>
                </td>
                <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      onClick={() => nav({ to: "/invoices/$id", params: { id: String(i.id) } })}
                      title={t("view_details")}
                    >
                      <Eye size={14} />
                    </Button>
                    {!isPaid && i.status !== "void" && (
                      <Button variant="ghost" onClick={() => setPayFor(i)}>
                        <Wallet size={14} />{t("record_payment")}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t("add_invoice")} wide>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            createMut.mutate({
              patient_id: Number(fd.get("patient_id")),
              issue_date: String(fd.get("issue_date")),
              items: lines.map((l) => ({ description: l.description, qty: Number(l.qty), unit_price: Number(l.unit_price) })),
              vat_rate: 5,
              notes: String(fd.get("notes") || ""),
            });
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label={t("patient")}>
              <Select name="patient_id" required>
                <option value="">—</option>
                {patients?.map((p: any) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </Select>
            </Field>
            <Field label={t("issue_date")}>
              <Input type="date" name="issue_date" defaultValue={new Date().toISOString().slice(0, 10)} required />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground">
              <div className="col-span-6">{t("description")}</div>
              <div className="col-span-2">{t("qty")}</div>
              <div className="col-span-3">{t("unit_price")}</div>
              <div className="col-span-1"></div>
            </div>
            {lines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <div className="col-span-6"><Input value={l.description} onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, description: e.target.value } : x))} required /></div>
                <div className="col-span-2"><Input type="number" min="0" step="0.01" value={l.qty} onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, qty: +e.target.value } : x))} /></div>
                <div className="col-span-3"><Input type="number" min="0" step="0.01" value={l.unit_price} onChange={(e) => setLines(lines.map((x, i) => i === idx ? { ...x, unit_price: +e.target.value } : x))} /></div>
                <div className="col-span-1 flex items-center"><button type="button" onClick={() => setLines(lines.length > 1 ? lines.filter((_, i) => i !== idx) : lines)} className="text-muted-foreground hover:text-destructive"><Trash2 size={14} /></button></div>
              </div>
            ))}
            <Button type="button" variant="ghost" onClick={() => setLines([...lines, { description: "", qty: 1, unit_price: 0 }])}><Plus size={14} />{t("add_line")}</Button>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t pt-3 text-sm">
            <div><div className="text-muted-foreground text-xs">{t("subtotal")}</div><div className="font-semibold">AED {subtotal.toFixed(2)}</div></div>
            <div><div className="text-muted-foreground text-xs">{t("vat")}</div><div className="font-semibold">AED {vat.toFixed(2)}</div></div>
            <div><div className="text-muted-foreground text-xs">{t("total")}</div><div className="font-semibold text-primary">AED {total.toFixed(2)}</div></div>
          </div>

          <Field label={t("medical_notes")}><Input name="notes" /></Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button type="submit" disabled={createMut.isPending}>{t("save")}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!payFor} onClose={() => setPayFor(null)} title={t("record_payment")}>
        {payFor && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              payMut.mutate({
                id: payFor.id,
                amount: Number(fd.get("amount")),
                method: String(fd.get("method") || "cash"),
                reference: String(fd.get("reference") || "") || null,
                paid_at: String(fd.get("paid_at") || "") || null,
                notes: String(fd.get("notes") || "") || null,
              });
            }}
            className="space-y-3"
          >
            <div className="text-sm text-muted-foreground">
              {payFor.invoice_no} — {t("balance")}: AED {(payFor.total - payFor.paid).toFixed(2)}
            </div>
            <Field label={t("amount")}>
              <Input type="number" name="amount" step="0.01" min="0.01" max={payFor.total - payFor.paid} defaultValue={(payFor.total - payFor.paid).toFixed(2)} required />
            </Field>
            <Field label={t("payment_method")}>
              <Select name="method" defaultValue="cash">
                <option value="cash">{t("pay_cash")}</option>
                <option value="card">{t("pay_card")}</option>
                <option value="transfer">{t("pay_transfer")}</option>
                <option value="insurance">{t("pay_insurance")}</option>
                <option value="other">{t("pay_other")}</option>
              </Select>
            </Field>
            <Field label={t("payment_date")}>
              <Input type="datetime-local" name="paid_at" defaultValue={new Date().toISOString().slice(0, 16)} />
            </Field>
            <Field label={t("payment_reference")}>
              <Input name="reference" placeholder={t("payment_reference_placeholder")} />
            </Field>
            <Field label={t("notes")}>
              <Input name="notes" />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setPayFor(null)}>{t("cancel")}</Button>
              <Button type="submit" variant="success">{t("save")}</Button>
            </div>
          </form>
        )}
      </Modal>

      <BillFromTreatmentsModal
        open={billOpen}
        onClose={() => setBillOpen(false)}
        t={t}
        patients={(patients ?? []) as Array<{ id: number; full_name: string }>}
        onCreated={(inv) => nav({ to: "/invoices/$id", params: { id: String(inv.id) } })}
      />

      <ConfirmDialog
        open={bulkConfirm !== null}
        onClose={() => setBulkConfirm(null)}
        title={bulkConfirmTitle}
        confirmLabel={bulkConfirm === "void" ? "Void" : t("save")}
        cancelLabel={t("cancel")}
        confirming={bulkMut.isPending}
        danger={bulkConfirm === "void"}
        onConfirm={() => {
          if (!bulkConfirm) return;
          bulkMut.mutate(
            { ids: Array.from(selected), action: bulkConfirm },
            { onSettled: () => setBulkConfirm(null) },
          );
        }}
      />
    </div>
  );
}
