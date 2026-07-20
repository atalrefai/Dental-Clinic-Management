import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { listAuditLogs } from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Table } from "@/components/ui-kit";
import { Download, Search } from "lucide-react";

export const Route = createFileRoute("/_app/audit")({ component: Page });

function exportCsvUrl(filters: { from: string; to: string; entity: string; action: string; limit: number }): string {
  const params = new URLSearchParams();
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.entity) params.set("entity", filters.entity);
  if (filters.action) params.set("action", filters.action);
  // The server route allows a much larger limit than the on-screen preview.
  params.set("limit", String(Math.max(filters.limit, 10000)));
  return `/api/audit/export?${params.toString()}`;
}

const ACTION_TONE: Record<string, "default" | "info" | "warning" | "success" | "danger"> = {
  login: "success", login_failed: "danger", logout: "default",
  create: "info", update: "warning", delete: "danger",
  status_change: "warning", role_change: "danger",
  password_reset: "warning", activate: "success", deactivate: "warning",
  payment: "success", insurer_payment: "success",
};

function Page() {
  const { t } = useI18n();
  const [filters, setFilters] = useState({
    from: "", to: "", entity: "", action: "", limit: 200,
  });
  const listFn = useServerFn(listAuditLogs);
  const mut = useMutation({ mutationFn: (d: any) => listFn({ data: d }) });

  useEffect(() => {
    mut.mutate({
      from: filters.from || null, to: filters.to || null,
      entity: filters.entity || null, action: filters.action || null,
      limit: filters.limit,
    });
    // run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = () => mut.mutate({
    from: filters.from || null, to: filters.to || null,
    entity: filters.entity || null, action: filters.action || null,
    limit: filters.limit,
  });

  const set = (k: string, v: any) => setFilters((f) => ({ ...f, [k]: v }));
  const rows = mut.data ?? [];

  return (
    <div className="space-y-4">
      <PageHeader title={t("audit_log")} />
      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t("from_date")}>
            <Input type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} />
          </Field>
          <Field label={t("to_date")}>
            <Input type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} />
          </Field>
          <Field label={t("entity")}>
            <Select value={filters.entity} onChange={(e) => set("entity", e.target.value)}>
              <option value="">{t("all")}</option>
              <option value="user">user</option>
              <option value="patient">patient</option>
              <option value="appointment">appointment</option>
              <option value="invoice">invoice</option>
              <option value="treatment">treatment</option>
              <option value="claim">claim</option>
            </Select>
          </Field>
          <Field label={t("action")}>
            <Select value={filters.action} onChange={(e) => set("action", e.target.value)}>
              <option value="">{t("all")}</option>
              <option value="login">login</option>
              <option value="login_failed">login_failed</option>
              <option value="logout">logout</option>
              <option value="create">create</option>
              <option value="update">update</option>
              <option value="delete">delete</option>
              <option value="status_change">status_change</option>
              <option value="role_change">role_change</option>
              <option value="password_reset">password_reset</option>
              <option value="payment">payment</option>
            </Select>
          </Field>
          <Button onClick={run}><Search size={16} /> {t("apply_filters")}</Button>
          <a href={exportCsvUrl(filters)} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted">
            <Download size={16} /> Export CSV
          </a>
        </div>
      </Card>

      {rows.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : (
        <Table head={[t("date_time"), t("username"), t("action"), t("entity"), "ID", "IP", t("details")]}>
          {rows.map((r: any) => (
            <tr key={r.id}>
              <td className="px-4 py-2 text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
              <td className="px-4 py-2 font-medium">{r.username ?? "—"}</td>
              <td className="px-4 py-2"><Badge tone={ACTION_TONE[r.action] ?? "default"}>{r.action}</Badge></td>
              <td className="px-4 py-2">{r.entity}</td>
              <td className="px-4 py-2 font-mono text-xs">{r.entity_id ?? "—"}</td>
              <td className="px-4 py-2 font-mono text-xs">{r.ip ?? "—"}</td>
              <td className="px-4 py-2 text-xs text-muted-foreground max-w-md truncate">
                {r.meta ? (typeof r.meta === "string" ? r.meta : JSON.stringify(r.meta)) : ""}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
