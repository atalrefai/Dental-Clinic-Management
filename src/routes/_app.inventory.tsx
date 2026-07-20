import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  adjustStock, createInventoryItem, deleteInventoryItem, listInventory, listSuppliers, updateInventoryItem,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import { StatCard } from "@/components/dashboard/StatCard";
import { PurchaseOrdersPanel, StockMovementsPanel } from "@/components/inventory/SupplyChainPanels";
import {
  Badge, Button, Card, Combobox, ConfirmDialog, EmptyState, Field, Input, PageHeader, Select,
  SidePanel, Table, Textarea,
} from "@/components/ui-kit";
import {
  AlertTriangle, ArrowDownUp, CalendarClock, Download, Package, Pencil, Plus, Search,
  Trash2, Truck, Warehouse, Boxes, ClipboardList,
} from "lucide-react";

export const Route = createFileRoute("/_app/inventory")({ component: Page });

type InventoryRow = {
  id: number;
  sku: string;
  name: string;
  category?: string | null;
  unit: string;
  quantity: number | string;
  reorder_level: number | string;
  cost: number | string;
  supplier_id?: number | null;
  supplier_name?: string | null;
  expiry_date?: string | null;
  created_at?: string;
};

type PanelMode = "add" | "edit" | "adjust" | null;
type InventoryTab = "items" | "orders";

const DENTAL_CATEGORIES = [
  "Consumables", "Anesthetics", "Restorative", "Endodontics", "Prosthetics",
  "Instruments", "Medications", "Orthodontics", "Preventive", "Imaging", "Other",
];

function toDateInput(v?: string | null) {
  if (!v) return "";
  return String(v).slice(0, 10);
}

function fmtDate(v?: string | null, locale = "en-GB") {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(locale);
}

function daysUntilExpiry(v?: string | null) {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - today.getTime()) / 86_400_000);
}

function stockStatus(item: InventoryRow) {
  const qty = Number(item.quantity);
  const reorder = Number(item.reorder_level);
  const days = daysUntilExpiry(item.expiry_date);
  if (days !== null && days < 0) return "expired" as const;
  if (qty <= 0) return "critical" as const;
  if (qty <= reorder * 0.5) return "critical" as const;
  if (qty <= reorder) return "low" as const;
  if (days !== null && days <= 30) return "expiring" as const;
  return "ok" as const;
}

function Page() {
  const { t, lang } = useI18n();
  const locale = lang === "ar" ? "ar-AE" : "en-GB";
  const qc = useQueryClient();
  const list = useServerFn(listInventory);
  const listS = useServerFn(listSuppliers);
  const create = useServerFn(createInventoryItem);
  const update = useServerFn(updateInventoryItem);
  const remove = useServerFn(deleteInventoryItem);
  const adjust = useServerFn(adjustStock);

  const [panelMode, setPanelMode] = useState<PanelMode>(null);
  const [selected, setSelected] = useState<InventoryRow | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [expiringOnly, setExpiringOnly] = useState(false);
  const [tab, setTab] = useState<InventoryTab>("items");

  const { data, isFetching } = useQuery({ queryKey: ["inventory"], queryFn: () => list() });
  const { data: suppliers } = useQuery({ queryKey: ["suppliers"], queryFn: () => listS() });

  const items = (data ?? []) as InventoryRow[];

  const categories = useMemo(() => {
    const fromData = items.map((i) => i.category).filter(Boolean) as string[];
    return [...new Set([...DENTAL_CATEGORIES, ...fromData])].sort();
  }, [items]);

  const stats = useMemo(() => {
    let totalValue = 0;
    let lowStock = 0;
    let expiringSoon = 0;
    for (const i of items) {
      const qty = Number(i.quantity);
      const cost = Number(i.cost);
      totalValue += qty * cost;
      if (qty <= Number(i.reorder_level)) lowStock++;
      const days = daysUntilExpiry(i.expiry_date);
      if (days !== null && days >= 0 && days <= 30) expiringSoon++;
    }
    return { count: items.length, totalValue, lowStock, expiringSoon };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (q && !i.name.toLowerCase().includes(q) && !i.sku.toLowerCase().includes(q)) return false;
      if (categoryFilter && (i.category ?? "") !== categoryFilter) return false;
      if (lowStockOnly && Number(i.quantity) > Number(i.reorder_level)) return false;
      if (expiringOnly) {
        const days = daysUntilExpiry(i.expiry_date);
        if (days === null || days < 0 || days > 30) return false;
      }
      return true;
    });
  }, [items, search, categoryFilter, lowStockOnly, expiringOnly]);
  const lowStockItems = useMemo(
    () => items.filter((item) => Number(item.quantity) <= Number(item.reorder_level)),
    [items],
  );

  const closePanel = () => { setPanelMode(null); setSelected(null); };
  const openAdd = () => { setSelected(null); setPanelMode("add"); };
  const openEdit = (item: InventoryRow) => { setSelected(item); setPanelMode("edit"); };
  const openAdjust = (item: InventoryRow) => { setSelected(item); setPanelMode("adjust"); };

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["inventory"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const createMut = useMutation({
    mutationFn: (d: Record<string, unknown>) => create({ data: d as never }),
    onSuccess: () => { invalidate(); closePanel(); },
  });
  const updateMut = useMutation({
    mutationFn: (d: Record<string, unknown>) => update({ data: d as never }),
    onSuccess: () => { invalidate(); closePanel(); },
  });
  const delMut = useMutation({
    mutationFn: (id: number) => remove({ data: { id } }),
    onSuccess: () => invalidate(),
  });
  const adjMut = useMutation({
    mutationFn: (d: { id: number; delta?: number; quantity?: number }) => adjust({ data: d }),
    onSuccess: () => { invalidate(); closePanel(); },
  });

  const pending = createMut.isPending || updateMut.isPending;
  const formError = (createMut.error || updateMut.error) as Error | null;

  const exportCsv = () => {
    const header = ["SKU", "Name", "Category", "Unit", "Qty", "Reorder", "Cost", "Value", "Supplier", "Expiry", "Status"];
    const rows = filtered.map((i) => {
      const qty = Number(i.quantity);
      const cost = Number(i.cost);
      const status = stockStatus(i);
      return [
        i.sku, i.name, i.category ?? "", i.unit, qty, Number(i.reorder_level), cost,
        (qty * cost).toFixed(2), i.supplier_name ?? "", i.expiry_date ?? "", status,
      ];
    });
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusBadge = (item: InventoryRow) => {
    const s = stockStatus(item);
    const map = {
      ok: { tone: "success" as const, label: t("in_stock") },
      low: { tone: "warning" as const, label: t("low_stock_badge") },
      critical: { tone: "danger" as const, label: t("critical_stock") },
      expiring: { tone: "info" as const, label: t("expiring_soon") },
      expired: { tone: "danger" as const, label: t("expired") },
    };
    const { tone, label } = map[s];
    return <Badge tone={tone}>{label}</Badge>;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("inventory")}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border overflow-hidden text-sm">
              <button
                type="button"
                onClick={() => setTab("items")}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${tab === "items" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              >
                <Boxes size={14} />
                {t("inventory_overview")}
              </button>
              <button
                type="button"
                onClick={() => setTab("orders")}
                className={`flex items-center gap-1.5 px-3 py-1.5 ${tab === "orders" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              >
                <ClipboardList size={14} />
                {t("purchase_orders")}
              </button>
            </div>
            <Button variant="secondary" onClick={exportCsv} disabled={filtered.length === 0}>
              <Download size={16} />{t("export_inventory")}
            </Button>
            <Link to="/suppliers" className="inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium bg-secondary text-secondary-foreground hover:bg-accent transition-colors">
              <Truck size={16} />{t("view_suppliers")}
            </Link>
            <Button onClick={openAdd}><Plus size={16} />{t("add_item")}</Button>
          </div>
        }
      />

      <p className="text-sm text-muted-foreground -mt-3">{t("inventory_subtitle")}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StatCard
          label={t("total_items")}
          value={stats.count}
          icon={<Package size={22} />}
          tone="bg-primary/10 text-primary"
          loading={isFetching && !data}
        />
        <StatCard
          label={t("stock_value")}
          value={`AED ${stats.totalValue.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          icon={<Warehouse size={22} />}
          tone="bg-success/10 text-success"
          loading={isFetching && !data}
        />
        <StatCard
          label={t("low_stock")}
          value={stats.lowStock}
          icon={<AlertTriangle size={22} />}
          tone="bg-destructive/10 text-destructive"
          loading={isFetching && !data}
          subtitle={stats.lowStock > 0 ? t("show_low_stock") : undefined}
        />
        <StatCard
          label={t("expiring_items")}
          value={stats.expiringSoon}
          icon={<CalendarClock size={22} />}
          tone="bg-warning/15 text-foreground"
          loading={isFetching && !data}
        />
      </div>

      {tab === "items" && (
      <>
      <Card className="!p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[14rem]">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="ps-9"
              placeholder={t("search_inventory")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            className="w-auto min-w-[10rem]"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">{t("all_categories")}</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              className="rounded border"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
            />
            {t("low_stock_only")}
          </label>
          <label className="inline-flex items-center gap-2 text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              className="rounded border"
              checked={expiringOnly}
              onChange={(e) => setExpiringOnly(e.target.checked)}
            />
            {t("expiring_soon")}
          </label>
        </div>
      </Card>

      {items.length === 0 ? (
        <Card><EmptyState label={t("no_data")} /></Card>
      ) : filtered.length === 0 ? (
        <Card><EmptyState label={t("no_matching_items")} /></Card>
      ) : (
        <Table head={[
          t("sku"), t("name"), t("category"), t("quantity"), t("reorder_level"),
          t("cost_per_unit"), t("item_value"), t("supplier"), t("expiry_date"), t("stock_status"), t("actions"),
        ]}>
          {filtered.map((i) => {
            const qty = Number(i.quantity);
            const cost = Number(i.cost);
            const value = qty * cost;
            const rowTone = stockStatus(i);
            const rowClass =
              rowTone === "critical" || rowTone === "expired" ? "bg-destructive/5"
                : rowTone === "low" ? "bg-warning/5"
                  : rowTone === "expiring" ? "bg-primary/5" : "";
            return (
              <tr key={i.id} className={rowClass}>
                <td className="px-4 py-2.5 font-mono text-xs">{i.sku}</td>
                <td className="px-4 py-2.5 font-medium">{i.name}</td>
                <td className="px-4 py-2.5">{i.category ?? "—"}</td>
                <td className="px-4 py-2.5 tabular-nums">
                  {qty.toLocaleString(locale)} <span className="text-muted-foreground text-xs">{i.unit}</span>
                </td>
                <td className="px-4 py-2.5 tabular-nums">{Number(i.reorder_level).toLocaleString(locale)}</td>
                <td className="px-4 py-2.5 tabular-nums">{cost.toLocaleString(locale, { minimumFractionDigits: 2 })}</td>
                <td className="px-4 py-2.5 tabular-nums font-medium">
                  {value.toLocaleString(locale, { minimumFractionDigits: 2 })}
                </td>
                <td className="px-4 py-2.5">{i.supplier_name ?? "—"}</td>
                <td className="px-4 py-2.5 text-sm">{fmtDate(i.expiry_date, locale)}</td>
                <td className="px-4 py-2.5">{statusBadge(i)}</td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" title={t("adjust_stock")} onClick={() => openAdjust(i)}>
                      <ArrowDownUp size={14} />
                    </Button>
                    <Button variant="ghost" title={t("edit")} onClick={() => openEdit(i)}>
                      <Pencil size={14} />
                    </Button>
                    <Button variant="ghost" title={t("delete")} onClick={() => setDeleteId(i.id)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      <StockMovementsPanel t={t} />
      </>
      )}

      {tab === "orders" && (
        <PurchaseOrdersPanel
          t={t}
          suppliers={(suppliers ?? []) as { id: number; name: string }[]}
          items={items}
          lowStockItems={lowStockItems}
        />
      )}

      <ConfirmDialog
        open={deleteId !== null}
        onClose={() => setDeleteId(null)}
        title={t("confirm_delete")}
        description={t("delete_item_confirm")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={delMut.isPending}
        onConfirm={() => {
          if (deleteId == null) return;
          delMut.mutate(deleteId, { onSettled: () => setDeleteId(null) });
        }}
      />

      <SidePanel
        open={panelMode === "add" || panelMode === "edit"}
        onClose={closePanel}
        title={panelMode === "edit" ? t("edit_item") : t("add_item")}
        subtitle={selected ? `${selected.sku} · ${selected.name}` : t("inventory_subtitle")}
        widthClass="max-w-xl"
        flush
      >
        <InventoryItemForm
          key={selected?.id ?? "new"}
          item={panelMode === "edit" ? selected : null}
          categories={categories}
          suppliers={(suppliers ?? []) as { id: number; name: string }[]}
          pending={pending}
          error={formError?.message}
          onCancel={closePanel}
          onSubmit={(obj) => {
            if (panelMode === "edit" && selected) {
              updateMut.mutate({ ...obj, id: selected.id });
            } else {
              createMut.mutate(obj);
            }
          }}
        />
      </SidePanel>

      <SidePanel
        open={panelMode === "adjust"}
        onClose={closePanel}
        title={t("stock_adjustment")}
        subtitle={selected ? `${selected.sku} · ${selected.name}` : undefined}
        widthClass="max-w-md"
        flush
      >
        {selected && (
          <StockAdjustForm
            key={selected.id}
            item={selected}
            pending={adjMut.isPending}
            onCancel={closePanel}
            onSubmit={(payload) => adjMut.mutate({ id: selected.id, ...payload })}
          />
        )}
      </SidePanel>
    </div>
  );
}

function InventoryItemForm({
  item, categories, suppliers, pending, error, onCancel, onSubmit,
}: {
  item: InventoryRow | null;
  categories: string[];
  suppliers: { id: number; name: string }[];
  pending: boolean;
  error?: string;
  onCancel: () => void;
  onSubmit: (d: Record<string, unknown>) => void;
}) {
  const { t } = useI18n();
  const isEdit = !!item;
  const categoryOptions = categories.map((c) => ({ value: c, label: c }));

  return (
    <form
      className="flex flex-col h-full min-h-0"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const obj: Record<string, unknown> = Object.fromEntries(fd.entries());
        obj.reorder_level = Number(obj.reorder_level || 0);
        obj.cost = Number(obj.cost || 0);
        obj.supplier_id = obj.supplier_id ? Number(obj.supplier_id) : null;
        if (!isEdit) {
          obj.quantity = Number(obj.quantity || 0);
        }
        if (obj.expiry_date === "") obj.expiry_date = null;
        if (obj.category === "") obj.category = null;
        if (obj.sku === "") obj.sku = null;
        onSubmit(obj);
      }}
    >
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {error && (
          <div className="rounded-md bg-destructive/10 text-destructive text-sm px-3 py-2">{error}</div>
        )}

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("item_details")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("name")}>
              <Input name="name" required defaultValue={item?.name ?? ""} />
            </Field>
            <Field label={t("sku")}>
              <Input name="sku" defaultValue={item?.sku ?? ""} placeholder="Auto-generated if empty" />
            </Field>
            <Field label={t("category")}>
              <Combobox
                name="category"
                options={categoryOptions}
                defaultValue={item?.category ?? ""}
                placeholder={t("category")}
                allowCustom
              />
            </Field>
            <Field label={t("unit")}>
              <Input name="unit" defaultValue={item?.unit ?? "pcs"} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("stock_value")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!isEdit && (
              <Field label={t("quantity")}>
                <Input type="number" step="0.01" min="0" name="quantity" defaultValue={0} />
              </Field>
            )}
            {isEdit && (
              <Field label={t("quantity")}>
                <Input
                  type="number"
                  value={Number(item?.quantity ?? 0)}
                  disabled
                  className="bg-muted/50"
                />
              </Field>
            )}
            <Field label={t("reorder_level")}>
              <Input type="number" step="0.01" min="0" name="reorder_level" defaultValue={Number(item?.reorder_level ?? 0)} />
            </Field>
            <Field label={t("cost")}>
              <Input type="number" step="0.01" min="0" name="cost" defaultValue={Number(item?.cost ?? 0)} />
            </Field>
            <Field label={t("expiry_date")}>
              <Input type="date" name="expiry_date" defaultValue={toDateInput(item?.expiry_date)} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("supplier")}</h4>
          <Field label={t("supplier")}>
            <Select name="supplier_id" defaultValue={item?.supplier_id ? String(item.supplier_id) : ""}>
              <option value="">—</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
        </section>
      </div>

      <div className="shrink-0 border-t px-5 py-3 flex justify-end gap-2 bg-card">
        <Button type="button" variant="secondary" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={pending}>{pending ? "…" : t("save")}</Button>
      </div>
    </form>
  );
}

function StockAdjustForm({
  item, pending, onCancel, onSubmit,
}: {
  item: InventoryRow;
  pending: boolean;
  onCancel: () => void;
  onSubmit: (d: { delta?: number; quantity?: number; note?: string }) => void;
}) {
  const { t, lang } = useI18n();
  const locale = lang === "ar" ? "ar-AE" : "en-GB";
  const current = Number(item.quantity);
  const [mode, setMode] = useState<"add" | "remove" | "set">("add");
  const [amount, setAmount] = useState("1");
  const [note, setNote] = useState("");

  const parsed = Number(amount) || 0;
  const after = mode === "set" ? parsed : mode === "add" ? current + parsed : Math.max(0, current - parsed);

  return (
    <form
      className="flex flex-col h-full min-h-0"
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed <= 0 && mode !== "set") return;
        if (mode === "set") {
          onSubmit({ quantity: Math.max(0, parsed), note });
        } else {
          onSubmit({ delta: mode === "add" ? parsed : -parsed, note });
        }
      }}
    >
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t("current_quantity")}</span>
            <span className="font-semibold tabular-nums">
              {current.toLocaleString(locale)} {item.unit}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">{t("after_adjustment")}</span>
            <span className="font-semibold tabular-nums text-primary">
              {after.toLocaleString(locale)} {item.unit}
            </span>
          </div>
        </div>

        <Field label={t("adjustment_type")}>
          <Select value={mode} onChange={(e) => setMode(e.target.value as "add" | "remove" | "set")}>
            <option value="add">{t("adjust_add")}</option>
            <option value="remove">{t("adjust_remove")}</option>
            <option value="set">{t("adjust_set")}</option>
          </Select>
        </Field>

        <Field label={mode === "set" ? t("new_quantity") : t("adjustment_amount")}>
          <Input
            type="number"
            step="0.01"
            min="0"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>

        <Field label={t("adjustment_note")}>
          <Textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("adjustment_note")}
          />
        </Field>
      </div>

      <div className="shrink-0 border-t px-5 py-3 flex justify-end gap-2 bg-card">
        <Button type="button" variant="secondary" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={pending}>{pending ? "…" : t("apply_adjustment")}</Button>
      </div>
    </form>
  );
}
