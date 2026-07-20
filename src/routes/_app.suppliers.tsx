import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  createSupplier, deleteSupplier, getSupplierDetails, searchSuppliers, updateSupplier,
} from "@/lib/dcms.functions";
import { useI18n } from "@/lib/i18n";
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, PageHeader, Select,
  SidePanel, Table, Textarea,
} from "@/components/ui-kit";
import {
  Building2, ChevronLeft, ChevronRight, Eye, Mail, Package, Pencil, Phone, Plus, Search, Trash2, Truck,
} from "lucide-react";

export const Route = createFileRoute("/_app/suppliers")({ component: Page });

type SupplierRow = {
  id: number;
  name: string;
  contact_person?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  trn?: string | null;
  created_at?: string | null;
  item_count?: number;
  inventory_value?: number;
};

type InventoryItemRow = {
  id: number;
  sku: string;
  name: string;
  category?: string | null;
  quantity: number;
  reorder_level: number;
  cost: number;
  unit: string;
  expiry_date?: string | null;
};

function fmtAed(v: number) {
  return `AED ${Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function Page() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const searchFn = useServerFn(searchSuppliers);
  const create = useServerFn(createSupplier);
  const update = useServerFn(updateSupplier);
  const remove = useServerFn(deleteSupplier);
  const getDetails = useServerFn(getSupplierDetails);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [viewId, setViewId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupplierRow | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(30);

  useEffect(() => {
    const id = setTimeout(() => {
      setQ(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [searchInput]);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: ["suppliers-search", q, page, pageSize],
    queryFn: () => searchFn({ data: { q: q || null, page, page_size: pageSize } }),
    placeholderData: (prev) => prev,
  });

  const { data: detailData, isFetching: detailLoading } = useQuery({
    queryKey: ["supplier-details", viewId],
    queryFn: () => getDetails({ data: { id: viewId! } }),
    enabled: viewId != null,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["suppliers-search"] });
    qc.invalidateQueries({ queryKey: ["suppliers"] });
    if (viewId != null) qc.invalidateQueries({ queryKey: ["supplier-details", viewId] });
  };

  const closePanel = () => { setOpen(false); setEditing(null); };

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
    onSuccess: () => {
      invalidate();
      if (viewId != null) setViewId(null);
    },
  });

  const pending = createMut.isPending || updateMut.isPending;
  const formError = (createMut.error || updateMut.error) as Error | null;

  const rows = (data?.rows ?? []) as SupplierRow[];
  const stats = data?.stats ?? { total: 0, with_trn: 0, linked_items: 0 };
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const viewing = detailData?.supplier as SupplierRow | undefined;
  const linkedItems = (detailData?.items ?? []) as InventoryItemRow[];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("suppliers")}
        action={
          <Button onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus size={16} />{t("add_supplier")}
          </Button>
        }
      />

      <p className="text-sm text-muted-foreground -mt-2">{t("suppliers_subtitle")}</p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="!p-4 flex items-center gap-3">
          <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Truck size={20} className="text-primary" />
          </div>
          <div>
            <div className="text-2xl font-semibold leading-none">{stats.total}</div>
            <div className="text-xs text-muted-foreground mt-1">{t("total_suppliers")}</div>
          </div>
        </Card>
        <Card className="!p-4 flex items-center gap-3">
          <div className="size-10 rounded-lg bg-success/15 flex items-center justify-center shrink-0">
            <Package size={20} className="text-success" />
          </div>
          <div>
            <div className="text-2xl font-semibold leading-none">{stats.linked_items}</div>
            <div className="text-xs text-muted-foreground mt-1">{t("linked_inventory_items")}</div>
          </div>
        </Card>
        <Card className="!p-4 flex items-center gap-3">
          <div className="size-10 rounded-lg bg-warning/20 flex items-center justify-center shrink-0">
            <Building2 size={20} className="text-foreground" />
          </div>
          <div>
            <div className="text-2xl font-semibold leading-none">{stats.with_trn}</div>
            <div className="text-xs text-muted-foreground mt-1">{t("suppliers_with_trn")}</div>
          </div>
        </Card>
      </div>

      <Card className="!p-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[14rem]">
            <Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="ps-9"
              placeholder={t("search_suppliers")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground whitespace-nowrap">{t("per_page")}</span>
            <Select
              value={String(pageSize)}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              className="w-24"
            >
              <option value="30">30</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </Select>
          </div>
        </div>
      </Card>

      {isError ? (
        <Card>
          <p className="text-destructive text-sm">{(error as Error)?.message ?? "Failed to load suppliers"}</p>
        </Card>
      ) : rows.length === 0 && !isFetching ? (
        <Card><EmptyState label={q ? t("no_matching_suppliers") : t("no_data")} /></Card>
      ) : (
        <>
          <Table head={[
            t("name"), t("contact_person"), t("phone"), t("trn"), t("inventory"), t("actions"),
          ]}>
            {rows.map((s) => (
              <tr key={s.id} className="hover:bg-muted/40">
                <td className="px-4 py-2.5">
                  <button
                    type="button"
                    className="font-medium text-primary hover:underline text-start"
                    onClick={() => setViewId(s.id)}
                  >
                    {s.name}
                  </button>
                  {s.address && (
                    <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{s.address}</div>
                  )}
                </td>
                <td className="px-4 py-2.5">{s.contact_person ?? "—"}</td>
                <td className="px-4 py-2.5">
                  <div className="space-y-0.5">
                    {s.phone ? (
                      <div className="flex items-center gap-1.5 text-sm">
                        <Phone size={12} className="text-muted-foreground shrink-0" />
                        {s.phone}
                      </div>
                    ) : null}
                    {s.email ? (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Mail size={12} className="shrink-0" />
                        {s.email}
                      </div>
                    ) : null}
                    {!s.phone && !s.email && "—"}
                  </div>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">{s.trn ?? "—"}</td>
                <td className="px-4 py-2.5">
                  <div className="flex flex-col gap-0.5">
                    <Badge tone={Number(s.item_count) > 0 ? "info" : "default"}>
                      {Number(s.item_count ?? 0)} {t("items_short")}
                    </Badge>
                    {Number(s.inventory_value) > 0 && (
                      <span className="text-xs text-muted-foreground">{fmtAed(Number(s.inventory_value))}</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" title={t("view_details")} onClick={() => setViewId(s.id)}>
                      <Eye size={14} />
                    </Button>
                    <Button variant="ghost" title={t("edit")} onClick={() => { setEditing(s); setOpen(true); }}>
                      <Pencil size={14} />
                    </Button>
                    <Button variant="ghost" title={t("delete")} onClick={() => setDeleteTarget(s)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>

          {total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                {t("showing")} {from}–{to} {t("of")} {total}
              </span>
              <div className="flex items-center gap-2">
                <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft size={16} />{t("prev")}
                </Button>
                <span className="text-muted-foreground px-1">{page} / {totalPages}</span>
                <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  {t("next")}<ChevronRight size={16} />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t("confirm_delete")}
        description={
          deleteTarget && Number(deleteTarget.item_count) > 0
            ? t("supplier_delete_unlink").replace("{n}", String(deleteTarget.item_count))
            : undefined
        }
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        confirming={delMut.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          delMut.mutate(deleteTarget.id, { onSettled: () => setDeleteTarget(null) });
        }}
      />

      <SidePanel
        open={open}
        onClose={closePanel}
        title={editing ? t("edit_supplier") : t("add_supplier")}
        subtitle={editing ? editing.name : t("supplier_form_hint")}
        widthClass="max-w-xl"
        flush
      >
        <SupplierForm
          key={editing?.id ?? "new"}
          supplier={editing}
          pending={pending}
          error={formError?.message}
          onCancel={closePanel}
          onSubmit={(obj) => {
            if (editing) updateMut.mutate({ ...obj, id: editing.id });
            else createMut.mutate(obj);
          }}
        />
      </SidePanel>

      <SidePanel
        open={viewId !== null}
        onClose={() => setViewId(null)}
        title={viewing?.name ?? t("supplier_details")}
        subtitle={viewing?.contact_person ?? undefined}
        widthClass="max-w-2xl"
      >
        {detailLoading ? (
          <p className="text-sm text-muted-foreground">{t("loading")}…</p>
        ) : viewing ? (
          <div className="space-y-5">
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs text-muted-foreground mb-0.5">{t("contact_person")}</div>
                <div>{viewing.contact_person ?? "—"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-0.5">{t("trn")}</div>
                <div className="font-mono">{viewing.trn ?? "—"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-0.5">{t("phone")}</div>
                <div>{viewing.phone ?? "—"}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground mb-0.5">{t("email")}</div>
                <div>{viewing.email ?? "—"}</div>
              </div>
              {viewing.address && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-muted-foreground mb-0.5">{t("address")}</div>
                  <div>{viewing.address}</div>
                </div>
              )}
            </section>

            <div className="flex items-center justify-between gap-2 border-t pt-4">
              <h4 className="text-sm font-semibold">{t("linked_inventory")}</h4>
              <Button variant="secondary" onClick={() => { setViewId(null); setEditing(viewing); setOpen(true); }}>
                <Pencil size={14} />{t("edit")}
              </Button>
            </div>

            {linkedItems.length === 0 ? (
              <EmptyState label={t("no_linked_items")} />
            ) : (
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground">
                      <th className="text-start py-2 pe-3 font-medium">{t("sku")}</th>
                      <th className="text-start py-2 pe-3 font-medium">{t("name")}</th>
                      <th className="text-start py-2 pe-3 font-medium">{t("quantity")}</th>
                      <th className="text-start py-2 font-medium">{t("cost")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {linkedItems.map((item) => {
                      const low = Number(item.quantity) <= Number(item.reorder_level);
                      return (
                        <tr key={item.id} className="border-b last:border-0">
                          <td className="py-2 pe-3 font-mono text-xs">{item.sku}</td>
                          <td className="py-2 pe-3">
                            <div className="font-medium">{item.name}</div>
                            {item.category && <div className="text-xs text-muted-foreground">{item.category}</div>}
                          </td>
                          <td className="py-2 pe-3">
                            {Number(item.quantity)} {item.unit}
                            {low && <Badge tone="danger" >{t("low_stock_badge")}</Badge>}
                          </td>
                          <td className="py-2">{fmtAed(Number(item.cost))}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </SidePanel>
    </div>
  );
}

function SupplierForm({
  supplier, pending, error, onCancel, onSubmit,
}: {
  supplier: SupplierRow | null;
  pending: boolean;
  error?: string;
  onCancel: () => void;
  onSubmit: (d: Record<string, unknown>) => void;
}) {
  const { t } = useI18n();

  return (
    <form
      className="flex flex-col h-full min-h-0"
      onSubmit={(e) => {
        e.preventDefault();
        const obj: Record<string, unknown> = Object.fromEntries(new FormData(e.currentTarget).entries());
        for (const k of ["contact_person", "phone", "email", "address", "trn"]) {
          if (obj[k] === "") obj[k] = null;
        }
        onSubmit(obj);
      }}
    >
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("supplier_section_company")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Field label={t("name")}>
                <Input name="name" required defaultValue={supplier?.name ?? ""} placeholder={t("supplier_name_placeholder")} />
              </Field>
            </div>
            <Field label={t("trn")}>
              <Input name="trn" defaultValue={supplier?.trn ?? ""} placeholder={t("trn_placeholder")} />
            </Field>
            <Field label={t("contact_person")}>
              <Input name="contact_person" defaultValue={supplier?.contact_person ?? ""} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h4 className="text-sm font-semibold text-muted-foreground">{t("supplier_section_contact")}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("phone")}>
              <Input name="phone" type="tel" defaultValue={supplier?.phone ?? ""} />
            </Field>
            <Field label={t("email")}>
              <Input name="email" type="email" defaultValue={supplier?.email ?? ""} />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("address")}>
                <Textarea name="address" rows={3} defaultValue={supplier?.address ?? ""} placeholder={t("address_placeholder")} />
              </Field>
            </div>
          </div>
        </section>

        {error && <p className="text-destructive text-sm">{error}</p>}
      </div>

      <div className="shrink-0 border-t px-5 py-3 flex justify-end gap-2 bg-card">
        <Button type="button" variant="secondary" onClick={onCancel}>{t("cancel")}</Button>
        <Button type="submit" disabled={pending}>{t("save")}</Button>
      </div>
    </form>
  );
}
