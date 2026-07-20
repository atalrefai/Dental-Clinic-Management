import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { bulkInvoiceAction, createClaimFromInvoice, getInvoice, linkClaimToInvoice, listClaims, recordPayment } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, Modal, Select } from "@/components/ui-kit";
import {
  ArrowLeft, CreditCard, FileText, Loader2, Printer, Receipt, Shield, Trash2, User, Wallet,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/invoices/$id")({ component: Page });

function fmtDate(v: unknown) {
  if (v == null || v === "") return "—";
  const d = v instanceof Date ? v : new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString();
}

function fmtDateTime(v: unknown) {
  if (v == null || v === "") return "—";
  const d = v instanceof Date ? v : new Date(v as string | number);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString();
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

function auditLabel(action: string, meta: unknown, t: (k: string) => string): string {
  const m = (meta && typeof meta === "object" ? meta : {}) as Record<string, unknown>;
  if (action === "create") return t("invoice_audit_created");
  if (action === "payment" || action === "bulk_payment") {
    const amt = m.amount != null ? fmtMoney(Number(m.amount)) : "";
    return `${t("invoice_audit_payment")}${amt ? ` — ${amt}` : ""}`;
  }
  if (action === "bulk_status_change") {
    const a = String(m.action ?? action);
    if (a === "void") return t("invoice_audit_void");
    if (a === "mark_issued") return t("invoice_audit_issued");
    return t("invoice_audit_status");
  }
  return action.replace(/_/g, " ");
}

function StatCard({ icon: Icon, label, value, tone }: {
  icon: typeof Receipt;
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <Card className="!p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary shrink-0">
          <Icon size={18} />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className={`text-lg font-semibold tabular-nums truncate ${tone ?? ""}`}>{value}</div>
        </div>
      </div>
    </Card>
  );
}

function Page() {
  const { id } = useParams({ from: "/_app/invoices/$id" });
  const invoiceId = Number(id);
  const { t } = useI18n();
  const nav = useNavigate();
  const qc = useQueryClient();
  const getFn = useServerFn(getInvoice);
  const payFn = useServerFn(recordPayment);
  const bulkFn = useServerFn(bulkInvoiceAction);
  const createClaimFn = useServerFn(createClaimFromInvoice);
  const linkClaimFn = useServerFn(linkClaimToInvoice);
  const listClaimsFn = useServerFn(listClaims);

  const [payOpen, setPayOpen] = useState(false);
  const [voidConfirm, setVoidConfirm] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [linkClaimOpen, setLinkClaimOpen] = useState(false);
  const [claimProvider, setClaimProvider] = useState("");
  const [linkClaimId, setLinkClaimId] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["invoice", invoiceId],
    queryFn: () => getFn({ data: { id: invoiceId } }),
    enabled: Number.isFinite(invoiceId) && invoiceId > 0,
  });
  const { data: allClaims = [] } = useQuery({
    queryKey: ["claims"],
    queryFn: () => listClaimsFn(),
  });

  const payMut = useMutation({
    mutationFn: (payload: {
      amount: number;
      method?: string;
      reference?: string | null;
      paid_at?: string | null;
      notes?: string | null;
    }) => payFn({ data: { id: invoiceId, ...payload } as never }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoice", invoiceId] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      setPayOpen(false);
      toast.success(t("payment_recorded"));
    },
  });

  const voidMut = useMutation({
    mutationFn: () => bulkFn({ data: { ids: [invoiceId], action: "void" } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoice", invoiceId] });
      qc.invalidateQueries({ queryKey: ["invoices"] });
      setVoidConfirm(false);
      toast.success(t("invoice_voided"));
    },
  });

  const inv = data?.invoice;
  const balance = inv ? Math.max(0, Number(inv.total) - Number(inv.paid)) : 0;
  const canPay = inv && inv.status !== "paid" && inv.status !== "void" && balance > 0;
  const canVoid = inv && inv.status !== "paid" && inv.status !== "void";

  const claimMut = useMutation({
    mutationFn: () => createClaimFn({
      data: {
        invoice_id: invoiceId,
        provider: claimProvider,
        service_date: String(inv?.issue_date ?? new Date().toISOString().slice(0, 10)),
        amount_claimed: balance,
      },
    }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["invoice", invoiceId] });
      qc.invalidateQueries({ queryKey: ["claims"] });
      setClaimOpen(false);
      toast.success(`${t("claim_created")}: ${r.claim_no}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const linkClaimMut = useMutation({
    mutationFn: () => linkClaimFn({ data: { claim_id: Number(linkClaimId), invoice_id: invoiceId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invoice", invoiceId] });
      qc.invalidateQueries({ queryKey: ["claims"] });
      setLinkClaimOpen(false);
      toast.success(t("claim_linked"));
    },
  });

  const unlinkableClaims = (allClaims as Array<Record<string, unknown>>).filter(
    (c) => Number(c.patient_id) === Number(inv?.patient_id) && !c.invoice_id,
  );

  useEffect(() => {
    if (inv?.invoice_no) document.title = `${inv.invoice_no} — ${t("invoices")}`;
  }, [inv?.invoice_no, t]);

  if (isLoading) {
    return (
      <div className="grid place-items-center h-64">
        <Loader2 className="animate-spin text-muted-foreground" size={32} />
      </div>
    );
  }

  if (error || !data || !inv) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => nav({ to: "/invoices" })}>
          <ArrowLeft size={16} /> {t("back_to_invoices")}
        </Button>
        <Card>
          <EmptyState label={t("invoice_not_found")} />
        </Card>
      </div>
    );
  }

  const { items, claims, audit, payments = [] } = data;

  return (
    <>
    <div className="space-y-4 print:hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" onClick={() => nav({ to: "/invoices" })}>
          <ArrowLeft size={16} /> {t("back_to_invoices")}
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {canPay && (
            <Button variant="success" onClick={() => setPayOpen(true)}>
              <Wallet size={16} /> {t("record_payment")}
            </Button>
          )}
          {canVoid && (
            <Button variant="danger" onClick={() => setVoidConfirm(true)} disabled={voidMut.isPending}>
              <Trash2 size={16} /> {t("void_invoice")}
            </Button>
          )}
          <Button variant="secondary" onClick={() => {
            setClaimProvider(String(inv.insurance_provider || ""));
            setClaimOpen(true);
          }}>
            <Shield size={16} /> {t("create_claim")}
          </Button>
          {unlinkableClaims.length > 0 && (
            <Button variant="secondary" onClick={() => setLinkClaimOpen(true)}>
              {t("link_claim")}
            </Button>
          )}
          <Button onClick={() => window.print()}>
            <Printer size={16} /> {t("print_invoice")}
          </Button>
        </div>
      </div>

      {/* Summary header */}
      <Card className="print:hidden">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Receipt size={20} className="text-primary" />
              <h2 className="text-xl font-semibold font-mono">{inv.invoice_no}</h2>
              <Badge tone={statusTone(String(inv.status))}>{String(inv.status)}</Badge>
            </div>
            <div className="text-sm text-muted-foreground">
              {t("issue_date")}: {fmtDate(inv.issue_date)}
              {inv.created_at && (
                <span className="ms-3">{t("created_at")}: {fmtDateTime(inv.created_at)}</span>
              )}
            </div>
          </div>
          <Link
            to="/patients/$id"
            params={{ id: String(inv.patient_id) }}
            className="flex items-center gap-3 rounded-lg border p-3 hover:bg-accent/50 transition-colors min-w-[220px]"
          >
            <div className="rounded-full bg-primary/10 p-2 text-primary">
              <User size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">{t("patient")}</div>
              <div className="font-medium truncate">{inv.patient_name}</div>
              {inv.file_no && <div className="text-xs text-muted-foreground font-mono">{inv.file_no}</div>}
            </div>
          </Link>
        </div>
      </Card>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 print:hidden">
        <StatCard icon={FileText} label={t("subtotal")} value={fmtMoney(Number(inv.subtotal))} />
        <StatCard icon={Receipt} label={t("vat")} value={fmtMoney(Number(inv.vat))} />
        <StatCard icon={CreditCard} label={t("total")} value={fmtMoney(Number(inv.total))} />
        <StatCard icon={Wallet} label={t("paid")} value={fmtMoney(Number(inv.paid))} tone="text-success" />
        <StatCard
          icon={CreditCard}
          label={t("balance")}
          value={fmtMoney(balance)}
          tone={balance > 0 ? "text-warning" : "text-success"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Line items + print document */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="print:hidden">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <FileText size={16} className="text-primary" />
              {t("line_items")}
            </h3>
            {items.length === 0 ? (
              <EmptyState label={t("no_line_items")} />
            ) : (
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="pb-2 pe-3 font-medium">#</th>
                      <th className="pb-2 pe-3 font-medium">{t("description")}</th>
                      <th className="pb-2 pe-3 font-medium text-right">{t("qty")}</th>
                      <th className="pb-2 pe-3 font-medium text-right">{t("unit_price")}</th>
                      <th className="pb-2 font-medium text-right">{t("total")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it: Record<string, unknown>, idx: number) => (
                      <tr key={String(it.id)} className="border-b last:border-0">
                        <td className="py-2.5 pe-3 text-muted-foreground tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 pe-3">
                          <div>{String(it.description)}</div>
                          {Boolean(it.procedure_name) && (
                            <div className="text-xs text-muted-foreground mt-0.5">
                              {it.tooth_no ? `#${String(it.tooth_no)} · ` : ""}
                              {String(it.procedure_name)}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pe-3 text-right tabular-nums">{Number(it.qty)}</td>
                        <td className="py-2.5 pe-3 text-right tabular-nums">{Number(it.unit_price).toFixed(2)}</td>
                        <td className="py-2.5 text-right tabular-nums font-medium">{Number(it.line_total).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="text-sm">
                      <td colSpan={4} className="pt-3 text-right text-muted-foreground">{t("subtotal")}</td>
                      <td className="pt-3 text-right tabular-nums">{Number(inv.subtotal).toFixed(2)}</td>
                    </tr>
                    <tr className="text-sm">
                      <td colSpan={4} className="pt-1 text-right text-muted-foreground">{t("vat")}</td>
                      <td className="pt-1 text-right tabular-nums">{Number(inv.vat).toFixed(2)}</td>
                    </tr>
                    <tr className="text-sm font-semibold">
                      <td colSpan={4} className="pt-1 text-right">{t("total")}</td>
                      <td className="pt-1 text-right tabular-nums text-primary">{Number(inv.total).toFixed(2)}</td>
                    </tr>
                    <tr className="text-sm">
                      <td colSpan={4} className="pt-1 text-right text-muted-foreground">{t("paid")}</td>
                      <td className="pt-1 text-right tabular-nums text-success">{Number(inv.paid).toFixed(2)}</td>
                    </tr>
                    <tr className="text-sm font-semibold">
                      <td colSpan={4} className="pt-1 text-right">{t("balance")}</td>
                      <td className={`pt-1 text-right tabular-nums ${balance > 0 ? "text-warning" : "text-success"}`}>
                        {balance.toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>

          {inv.notes && (
            <Card>
              <h3 className="font-semibold mb-2">{t("medical_notes")}</h3>
              <p className="text-sm whitespace-pre-wrap text-muted-foreground">{String(inv.notes)}</p>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4 print:hidden">
          <Card>
            <h3 className="font-semibold mb-3">{t("bill_to")}</h3>
            <div className="space-y-2 text-sm">
              <InfoRow label={t("full_name")} value={inv.patient_name} />
              <InfoRow label={t("phone")} value={inv.phone} />
              <InfoRow label={t("email")} value={inv.email} />
              <InfoRow label={t("emirates_id")} value={inv.emirates_id} />
              <InfoRow label={t("address")} value={inv.address} />
              {inv.insurance_provider && (
                <>
                  <div className="border-t pt-2 mt-2" />
                  <InfoRow label={t("insurance_provider")} value={inv.insurance_provider} />
                  <InfoRow label={t("insurance_no")} value={inv.insurance_no} />
                </>
              )}
            </div>
          </Card>

          {claims.length > 0 && (
            <Card>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Shield size={16} className="text-primary" />
                {t("linked_claims")}
              </h3>
              <ul className="space-y-2">
                {claims.map((c: Record<string, unknown>) => (
                  <li key={String(c.id)} className="rounded-md border p-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to="/claims/pack/$id"
                        params={{ id: String(c.id) }}
                        className="font-mono text-xs text-primary hover:underline"
                      >
                        {String(c.claim_no)}
                      </Link>
                      <Badge tone={statusTone(String(c.status))}>{String(c.status).replace("_", " ")}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{String(c.provider)}</div>
                    <div className="text-xs tabular-nums mt-0.5">
                      {fmtMoney(Number(c.amount_claimed))}
                      {Number(c.amount_approved) > 0 && (
                        <span className="text-success ms-2">→ {fmtMoney(Number(c.amount_approved))}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Wallet size={16} className="text-primary" />
              {t("payment_history")}
            </h3>
            {payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("no_payments")}</p>
            ) : (
              <ul className="space-y-2">
                {payments.map((p: Record<string, unknown>) => (
                  <li key={String(p.id)} className="rounded-md border p-2.5 text-sm flex justify-between gap-2">
                    <div>
                      <div className="font-medium tabular-nums">{fmtMoney(Number(p.amount))}</div>
                      <div className="text-xs text-muted-foreground">
                        {t(`pay_${p.method}` as any) || String(p.method)} · {fmtDateTime(p.paid_at)}
                      </div>
                      {Boolean(p.reference) && (
                        <div className="text-xs text-muted-foreground">{String(p.reference)}</div>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground text-end">
                      {String(p.source)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h3 className="font-semibold mb-3">{t("activity_log")}</h3>
            {audit.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("no_activity")}</p>
            ) : (
              <ol className="relative space-y-0 border-s-2 border-muted ms-2">
                {audit.map((a: Record<string, unknown>) => (
                  <li key={String(a.id)} className="relative ps-5 pb-4 last:pb-0">
                    <span className="absolute -start-[7px] top-1.5 h-3 w-3 rounded-full bg-primary ring-4 ring-background" />
                    <div className="text-xs text-muted-foreground tabular-nums">{fmtDateTime(a.created_at)}</div>
                    <div className="text-sm font-medium mt-0.5">
                      {auditLabel(String(a.action), a.meta, t)}
                    </div>
                    {Boolean(a.username) && (
                      <div className="text-xs text-muted-foreground">{String(a.username)}</div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title={t("record_payment")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            payMut.mutate({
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
            {inv.invoice_no} — {t("balance")}: {fmtMoney(balance)}
          </div>
          <Field label={t("amount")}>
            <Input
              type="number"
              name="amount"
              step="0.01"
              min="0.01"
              max={balance}
              defaultValue={balance.toFixed(2)}
              required
            />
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
            <Button type="button" variant="secondary" onClick={() => setPayOpen(false)}>{t("cancel")}</Button>
            <Button type="submit" variant="success" disabled={payMut.isPending}>{t("save")}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={claimOpen} onClose={() => setClaimOpen(false)} title={t("create_claim")}>
        <div className="space-y-3">
          <Field label={t("provider")}>
            <Input value={claimProvider} onChange={(e) => setClaimProvider(e.target.value)} required />
          </Field>
          <div className="text-sm text-muted-foreground">
            {t("amount_claimed")}: {fmtMoney(balance || Number(inv.total))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setClaimOpen(false)}>{t("cancel")}</Button>
            <Button disabled={!claimProvider.trim() || claimMut.isPending} onClick={() => claimMut.mutate()}>
              {t("create_claim")}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={linkClaimOpen} onClose={() => setLinkClaimOpen(false)} title={t("link_claim")}>
        <div className="space-y-3">
          <Field label={t("claim_no")}>
            <Select value={linkClaimId} onChange={(e) => setLinkClaimId(e.target.value)}>
              <option value="">—</option>
              {unlinkableClaims.map((c) => (
                <option key={String(c.id)} value={String(c.id)}>
                  {String(c.claim_no)} — {Number(c.amount_claimed).toFixed(2)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setLinkClaimOpen(false)}>{t("cancel")}</Button>
            <Button disabled={!linkClaimId || linkClaimMut.isPending} onClick={() => linkClaimMut.mutate()}>
              {t("link_claim")}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={voidConfirm}
        onClose={() => setVoidConfirm(false)}
        title={t("void_invoice_confirm")}
        confirmLabel={t("void_invoice")}
        cancelLabel={t("cancel")}
        confirming={voidMut.isPending}
        danger
        onConfirm={() => voidMut.mutate()}
      />
    </div>

    <div className="hidden print:block bg-white text-black p-10">
      <PrintDocument inv={inv} items={items} balance={balance} t={t} />
    </div>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value?: unknown }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{String(value)}</div>
    </div>
  );
}

function PrintDocument({
  inv, items, balance, t,
}: {
  inv: Record<string, unknown>;
  items: Record<string, unknown>[];
  balance: number;
  t: (k: string) => string;
}) {
  return (
    <>
      <header className="flex justify-between items-start border-b pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("tax_invoice")}</h1>
          <div className="text-sm text-gray-600 mt-1">{t("app_name")}</div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase text-gray-500">{t("invoice_no")}</div>
          <div className="text-xl font-mono font-semibold">{String(inv.invoice_no)}</div>
          <div className="text-sm text-gray-600 mt-1">{fmtDate(inv.issue_date)}</div>
          <div className="mt-2 inline-block px-3 py-1 rounded-full text-xs font-semibold uppercase bg-gray-100 border">
            {String(inv.status)}
          </div>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-semibold uppercase text-gray-500 mb-2">{t("bill_to")}</h2>
          <div className="text-sm space-y-0.5">
            <div className="font-semibold">{String(inv.patient_name)}</div>
            {Boolean(inv.file_no) && <div className="font-mono text-gray-600">{String(inv.file_no)}</div>}
            {Boolean(inv.phone) && <div>{String(inv.phone)}</div>}
            {Boolean(inv.email) && <div>{String(inv.email)}</div>}
            {Boolean(inv.address) && <div className="text-gray-600">{String(inv.address)}</div>}
          </div>
        </div>
        <div className="text-right text-sm">
          {Boolean(inv.emirates_id) && (
            <div><span className="text-gray-500">{t("emirates_id")}: </span>{String(inv.emirates_id)}</div>
          )}
        </div>
      </section>

      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="bg-gray-100 text-left">
            <th className="border px-3 py-1.5">#</th>
            <th className="border px-3 py-1.5">{t("description")}</th>
            <th className="border px-3 py-1.5 text-right">{t("qty")}</th>
            <th className="border px-3 py-1.5 text-right">{t("unit_price")}</th>
            <th className="border px-3 py-1.5 text-right">{t("total")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, idx) => (
            <tr key={String(it.id)}>
              <td className="border px-3 py-1.5">{idx + 1}</td>
              <td className="border px-3 py-1.5">{String(it.description)}</td>
              <td className="border px-3 py-1.5 text-right">{Number(it.qty)}</td>
              <td className="border px-3 py-1.5 text-right">{Number(it.unit_price).toFixed(2)}</td>
              <td className="border px-3 py-1.5 text-right">{Number(it.line_total).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={4} className="border px-3 py-1.5 text-right">{t("subtotal")}</td><td className="border px-3 py-1.5 text-right">{Number(inv.subtotal).toFixed(2)}</td></tr>
          <tr><td colSpan={4} className="border px-3 py-1.5 text-right">{t("vat")}</td><td className="border px-3 py-1.5 text-right">{Number(inv.vat).toFixed(2)}</td></tr>
          <tr><td colSpan={4} className="border px-3 py-1.5 text-right font-semibold">{t("total")}</td><td className="border px-3 py-1.5 text-right font-semibold">{Number(inv.total).toFixed(2)}</td></tr>
          <tr><td colSpan={4} className="border px-3 py-1.5 text-right">{t("paid")}</td><td className="border px-3 py-1.5 text-right">{Number(inv.paid).toFixed(2)}</td></tr>
          <tr><td colSpan={4} className="border px-3 py-1.5 text-right font-semibold">{t("balance")}</td><td className="border px-3 py-1.5 text-right font-semibold">{balance.toFixed(2)}</td></tr>
        </tfoot>
      </table>

      {inv.notes && (
        <section>
          <h2 className="text-sm font-semibold uppercase text-gray-500 mb-1">{t("medical_notes")}</h2>
          <p className="text-sm whitespace-pre-wrap">{String(inv.notes)}</p>
        </section>
      )}

      <footer className="text-[10px] text-gray-400 border-t pt-2">
        {t("invoice_print_footer")} · {new Date().toLocaleString()}
      </footer>
    </>
  );
}
