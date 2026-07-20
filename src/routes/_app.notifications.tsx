import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { listNotifications, retryNotification, sendTestNotifications } from "@/lib/dcms.functions";
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Table } from "@/components/ui-kit";
import { Bell, Send, Search, RefreshCw, RotateCw, Download, ArrowUp, ArrowDown } from "lucide-react";

export const Route = createFileRoute("/_app/notifications")({ component: Page });

const STATUS_TONE: Record<string, "success" | "danger" | "warning" | "default"> = {
  sent: "success", failed: "danger", not_configured: "warning",
};

interface Filters {
  from: string; to: string; event_type: string; status: string; q: string;
  page: number; page_size: number; sort_by: string; sort_dir: "asc" | "desc";
}

const DEFAULT_FILTERS: Filters = {
  from: "", to: "", event_type: "", status: "", q: "",
  page: 1, page_size: 25, sort_by: "created_at", sort_dir: "desc",
};

function Page() {
  const listFn = useServerFn(listNotifications);
  const testFn = useServerFn(sendTestNotifications);
  const retryFn = useServerFn(retryNotification);

  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [testTo, setTestTo] = useState("");

  const list = useMutation({ mutationFn: (d: any) => listFn({ data: d }) });
  const test = useMutation({
    mutationFn: (d: any) => testFn({ data: d }),
    onSuccess: () => {
      setFilters((f) => ({ ...f, page: 1 }));
      list.mutate(payload({ ...filters, page: 1 }));
    },
  });
  const retry = useMutation({
    mutationFn: (id: number) => retryFn({ data: { id } }),
    onSuccess: () => list.mutate(payload(filters)),
  });

  const payload = (f: Filters) => ({
    from: f.from || null, to: f.to || null,
    event_type: f.event_type || null, status: f.status || null,
    q: f.q || null,
    page: f.page, page_size: f.page_size,
    sort_by: f.sort_by, sort_dir: f.sort_dir,
  });

  // Initial load
  useEffect(() => { list.mutate(payload(filters)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  // Reload when pagination/sort changes
  useEffect(() => { list.mutate(payload(filters)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ },
    [filters.page, filters.page_size, filters.sort_by, filters.sort_dir]);

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) =>
    setFilters((f) => {
      const next = { ...f, [k]: v };
      // Any filter change resets to page 1 (but not sort/page/page_size themselves).
      if (k !== "page" && k !== "sort_by" && k !== "sort_dir" && k !== "page_size") next.page = 1;
      return next;
    });
  const apply = () => {
    const next = { ...filters, page: 1 };
    setFilters(next);
    list.mutate(payload(next));
  };

  const toggleSort = (col: string) => {
    setFilters((f) => ({
      ...f,
      sort_by: col,
      sort_dir: f.sort_by === col && f.sort_dir === "desc" ? "asc" : "desc",
    }));
  };

  const rows = list.data?.rows ?? [];
  const stats = list.data?.stats;
  const configured = list.data?.configured;
  const total = list.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.page_size));

  const exportUrl = () => {
    const p = new URLSearchParams();
    if (filters.from) p.set("from", filters.from);
    if (filters.to) p.set("to", filters.to);
    if (filters.event_type) p.set("event_type", filters.event_type);
    if (filters.status) p.set("status", filters.status);
    if (filters.q) p.set("q", filters.q);
    p.set("sort_by", filters.sort_by);
    p.set("sort_dir", filters.sort_dir);
    p.set("limit", "10000");
    return `/api/notifications/export?${p.toString()}`;
  };

  const SortableTh = ({ col, label }: { col: string; label: string }) => (
    <button type="button" onClick={() => toggleSort(col)}
      className="inline-flex items-center gap-1 hover:text-foreground">
      {label}
      {filters.sort_by === col && (filters.sort_dir === "desc" ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
    </button>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Notifications" />

      <Card>
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-lg bg-primary/10 text-primary grid place-items-center"><Bell /></div>
          <div className="flex-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="font-semibold">Send a test notification</h3>
                <p className="text-sm text-muted-foreground">
                  Fires a mock claim status change and a mock appointment update through the current email configuration.
                </p>
              </div>
              {configured !== undefined && (
                <Badge tone={configured ? "success" : "warning"}>
                  {configured ? "Email configured" : "Email not configured — attempts are logged only"}
                </Badge>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <Field label="Recipient (optional)">
                <Input type="email" placeholder="Uses NOTIFY_EMAIL_TO by default"
                  value={testTo} onChange={(e) => setTestTo(e.target.value)} />
              </Field>
              <Button onClick={() => test.mutate({ to: testTo || null })} disabled={test.isPending}>
                <Send size={14} /> Send test
              </Button>
              {test.data && (
                <div className="text-xs text-muted-foreground" data-testid="test-result">
                  claim: <b>{(test.data as any).claim.sent ? "sent" : "not sent"}</b>
                  {(test.data as any).claim.reason && ` (${(test.data as any).claim.reason})`}
                  {" · "}
                  appointment: <b>{(test.data as any).appointment.sent ? "sent" : "not sent"}</b>
                  {(test.data as any).appointment.reason && ` (${(test.data as any).appointment.reason})`}
                </div>
              )}
              {test.error && <span className="text-destructive text-sm">{(test.error as Error).message}</span>}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="From"><Input type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} /></Field>
          <Field label="To"><Input type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} /></Field>
          <Field label="Event">
            <Select value={filters.event_type} onChange={(e) => set("event_type", e.target.value)}>
              <option value="">All</option>
              <option value="claim">claim</option>
              <option value="appointment">appointment</option>
              <option value="test">test</option>
              <option value="generic">generic</option>
            </Select>
          </Field>
          <Field label="Status">
            <Select value={filters.status} onChange={(e) => set("status", e.target.value)}>
              <option value="">All</option>
              <option value="sent">sent</option>
              <option value="failed">failed</option>
              <option value="not_configured">not_configured</option>
            </Select>
          </Field>
          <Field label="Search">
            <Input placeholder="subject or recipient" value={filters.q}
              onChange={(e) => set("q", e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") apply(); }} />
          </Field>
          <Field label="Page size">
            <Select value={String(filters.page_size)} onChange={(e) => set("page_size", Number(e.target.value))}>
              {[10, 25, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
          <Button onClick={apply}><Search size={14} /> Apply</Button>
          <Button variant="ghost" onClick={() => list.mutate(payload(filters))} disabled={list.isPending}>
            <RefreshCw size={14} className={list.isPending ? "animate-spin" : ""} /> Refresh
          </Button>
          <a href={exportUrl()} download>
            <Button variant="ghost" type="button"><Download size={14} /> Export CSV</Button>
          </a>
        </div>
        {stats && (
          <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
            <Stat label="Total (filtered)" value={stats.total ?? 0} />
            <Stat label="Sent" value={stats.sent ?? 0} tone="success" />
            <Stat label="Failed" value={stats.failed ?? 0} tone="danger" />
            <Stat label="Not configured" value={stats.not_configured ?? 0} tone="warning" />
          </div>
        )}
      </Card>

      {rows.length === 0 ? (
        <Card><EmptyState label="No notifications recorded yet" /></Card>
      ) : (
        <>
          <Table head={[
            <SortableTh key="t" col="created_at" label="Time" />,
            <SortableTh key="e" col="event_type" label="Event" />,
            "Entity",
            <SortableTh key="s" col="subject" label="Subject" />,
            <SortableTh key="r" col="recipient" label="Recipient" />,
            <SortableTh key="st" col="status" label="Status" />,
            "Reason",
            "Actions",
          ] as any}>
            {rows.map((r: any) => (
              <tr key={r.id} data-notif-id={r.id} data-notif-status={r.status}>
                <td className="px-4 py-2 text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                <td className="px-4 py-2"><Badge tone="info">{r.event_type}</Badge></td>
                <td className="px-4 py-2 font-mono text-xs">{r.entity_id ?? "—"}</td>
                <td className="px-4 py-2 max-w-md truncate">{r.subject}</td>
                <td className="px-4 py-2 text-xs">{r.recipient ?? "—"}</td>
                <td className="px-4 py-2"><Badge tone={STATUS_TONE[r.status] ?? "default"}>{r.status}</Badge></td>
                <td className="px-4 py-2 text-xs text-muted-foreground max-w-sm truncate">{r.reason ?? ""}</td>
                <td className="px-4 py-2">
                  {r.status !== "sent" ? (
                    <Button variant="ghost" onClick={() => retry.mutate(r.id)}
                      disabled={retry.isPending} aria-label={`Retry notification ${r.id}`}>
                      <RotateCw size={14} /> Retry
                    </Button>
                  ) : <span className="text-xs text-muted-foreground">—</span>}
                </td>
              </tr>
            ))}
          </Table>

          <div className="flex items-center justify-between text-sm">
            <div className="text-muted-foreground">
              Showing <b>{(filters.page - 1) * filters.page_size + 1}</b>–
              <b>{Math.min(filters.page * filters.page_size, total)}</b> of <b>{total}</b>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" disabled={filters.page <= 1}
                onClick={() => set("page", filters.page - 1)}>Previous</Button>
              <span className="text-xs">Page {filters.page} / {totalPages}</span>
              <Button variant="ghost" disabled={filters.page >= totalPages}
                onClick={() => set("page", filters.page + 1)}>Next</Button>
            </div>
          </div>

          {retry.data && (
            <div className="text-xs text-muted-foreground">
              Last retry: <b>{(retry.data as any).sent ? "sent" : "not sent"}</b>
              {(retry.data as any).reason && ` (${(retry.data as any).reason})`}
            </div>
          )}
          {retry.error && <div className="text-destructive text-sm">{(retry.error as Error).message}</div>}
        </>
      )}
    </div>
  );
}

function Stat({ label, value, tone = "default" }: { label: string; value: number | string; tone?: "success" | "danger" | "warning" | "default" }) {
  const map: Record<string, string> = {
    success: "text-success", danger: "text-destructive", warning: "text-warning", default: "text-foreground",
  };
  return (
    <div className="rounded-lg border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`text-2xl font-semibold ${map[tone]}`}>{Number(value)}</div>
    </div>
  );
}
