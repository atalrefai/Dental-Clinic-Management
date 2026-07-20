import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { generatePayroll, listPayroll, markPayrollPaid } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, SidePanel, Table } from "@/components/ui-kit";
import { Play, Check, ReceiptText, Wallet, TrendingUp } from "lucide-react";

export const Route = createFileRoute("/_app/payroll")({ component: Page });

function Page() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const list = useServerFn(listPayroll);
  const gen = useServerFn(generatePayroll);
  const pay = useServerFn(markPayrollPaid);

  const now = new Date();
  const defaultPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [period, setPeriod] = useState(defaultPeriod);
  const [selected, setSelected] = useState<any | null>(null);

  const { data } = useQuery({ queryKey: ["payroll"], queryFn: () => list() });
  const genMut = useMutation({
    mutationFn: (p: string) => gen({ data: { period: p } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payroll"] }),
  });
  const payMut = useMutation({
    mutationFn: (id: number) => pay({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payroll"] }),
  });
  const rows = (data ?? []) as any[];
  const filtered = useMemo(
    () => rows.filter((row) => !period || String(row.period).includes(period)),
    [rows, period],
  );
  const summary = useMemo(() => {
    return filtered.reduce((acc, row) => {
      acc.net += Number(row.net ?? 0);
      acc.draft += row.status === "draft" ? 1 : 0;
      acc.paid += row.status === "paid" ? 1 : 0;
      return acc;
    }, { net: 0, draft: 0, paid: 0 });
  }, [filtered]);

  return (
    <div className="space-y-4">
      <PageHeader title={t("payroll")} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card className="!p-4">
          <div className="flex items-center gap-3">
            <ReceiptText className="text-primary" size={18} />
            <div>
              <div className="text-xs text-muted-foreground">{t("payroll_summary")}</div>
              <div className="text-lg font-semibold">AED {summary.net.toFixed(2)}</div>
            </div>
          </div>
        </Card>
        <Card className="!p-4">
          <div className="flex items-center gap-3">
            <TrendingUp className="text-warning" size={18} />
            <div>
              <div className="text-xs text-muted-foreground">{t("draft_payroll")}</div>
              <div className="text-lg font-semibold">{summary.draft}</div>
            </div>
          </div>
        </Card>
        <Card className="!p-4">
          <div className="flex items-center gap-3">
            <Wallet className="text-success" size={18} />
            <div>
              <div className="text-xs text-muted-foreground">{t("paid_payroll")}</div>
              <div className="text-lg font-semibold">{summary.paid}</div>
            </div>
          </div>
        </Card>
      </div>
      <Card>
        <div className="flex items-end gap-3">
          <div className="w-40"><Field label={t("pay_period_filter")}><Input value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="2026-07" /></Field></div>
          <Button onClick={() => genMut.mutate(period)} disabled={genMut.isPending}>
            <Play size={14} />{t("generate_payroll")}
          </Button>
          {genMut.data ? <span className="text-sm text-muted-foreground">+{(genMut.data as any).created} records</span> : null}
        </div>
      </Card>

      {(!data || data.length === 0) ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : filtered.length === 0 ? (
        <Card><EmptyState label={t("no_payroll_matches")} /></Card>
      ) : (
        <Table head={[t("period"), t("full_name"), t("role"), t("basic"), t("allowances"), t("leave_encashment"), t("deductions"), t("net"), t("status"), t("actions")]}>
          {filtered.map((p: any) => (
            <tr key={p.id} className="hover:bg-muted/30 cursor-pointer" onClick={() => setSelected(p)}>
              <td className="px-4 py-2.5 font-mono text-xs">{p.period}</td>
              <td className="px-4 py-2.5 font-medium">{p.employee_name}</td>
              <td className="px-4 py-2.5">{p.role}</td>
              <td className="px-4 py-2.5">AED {Number(p.basic).toFixed(2)}</td>
              <td className="px-4 py-2.5">AED {Number(p.allowances).toFixed(2)}</td>
              <td className="px-4 py-2.5">AED {Number(p.leave_encashment ?? 0).toFixed(2)}</td>
              <td className="px-4 py-2.5">AED {Number(p.deductions).toFixed(2)}</td>
              <td className="px-4 py-2.5 font-semibold">AED {Number(p.net).toFixed(2)}</td>
              <td className="px-4 py-2.5"><Badge tone={p.status === "paid" ? "success" : "info"}>{p.status}</Badge></td>
              <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                {p.status !== "paid" && (
                  <Button variant="success" onClick={() => payMut.mutate(p.id)}><Check size={14} />{t("mark_paid")}</Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <SidePanel
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.employee_name ?? t("payroll_details")}
        widthClass="max-w-lg"
      >
        {selected && (
          <div className="space-y-4">
            <Card className="!p-4">
              <div className="text-sm font-medium mb-3">{t("payroll_breakdown")}</div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span>{t("period")}</span><span>{selected.period}</span></div>
                <div className="flex justify-between"><span>{t("basic")}</span><span>AED {Number(selected.basic).toFixed(2)}</span></div>
                <div className="flex justify-between"><span>{t("allowances")}</span><span>AED {Number(selected.allowances).toFixed(2)}</span></div>
                <div className="flex justify-between"><span>{t("leave_encashment")}</span><span>AED {Number(selected.leave_encashment ?? 0).toFixed(2)}</span></div>
                <div className="flex justify-between"><span>{t("deductions")}</span><span>AED {Number(selected.deductions).toFixed(2)}</span></div>
                <div className="flex justify-between font-semibold border-t pt-2"><span>{t("net")}</span><span>AED {Number(selected.net).toFixed(2)}</span></div>
              </div>
            </Card>
          </div>
        )}
      </SidePanel>
    </div>
  );
}
