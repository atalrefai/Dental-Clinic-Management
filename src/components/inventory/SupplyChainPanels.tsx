import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  createPurchaseOrder,
  listPurchaseOrderItems,
  listPurchaseOrders,
  listStockMovements,
  receivePurchaseOrderItem,
} from "@/lib/dcms.functions";
import { Badge, Button, Card, Field, Input, Modal, Select, Table } from "@/components/ui-kit";
import { Boxes, ClipboardList, Plus, Truck } from "lucide-react";

type Supplier = { id: number; name: string };
type Item = { id: number; name: string; sku: string; unit: string; supplier_id?: number | null; quantity: number | string; reorder_level: number | string };
type TFn = (key: string) => string;

const PO_TONE: Record<string, "default" | "info" | "success" | "warning" | "danger"> = {
  draft: "default",
  ordered: "info",
  partially_received: "warning",
  received: "success",
  cancelled: "danger",
};

export function PurchaseOrdersPanel({
  t,
  suppliers,
  items,
  lowStockItems,
}: {
  t: TFn;
  suppliers: Supplier[];
  items: Item[];
  lowStockItems: Item[];
}) {
  const qc = useQueryClient();
  const listPo = useServerFn(listPurchaseOrders);
  const listPoItems = useServerFn(listPurchaseOrderItems);
  const createPo = useServerFn(createPurchaseOrder);
  const receiveItem = useServerFn(receivePurchaseOrderItem);
  const [open, setOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [selectedItems, setSelectedItems] = useState<Array<{ inventory_item_id: string; qty_ordered: string; unit_cost: string }>>([]);
  const [activePo, setActivePo] = useState<number | null>(null);

  const { data: purchaseOrders = [] } = useQuery({
    queryKey: ["purchase-orders"],
    queryFn: () => listPo(),
  });
  const { data: poItems = [] } = useQuery({
    queryKey: ["purchase-order-items", activePo],
    queryFn: () => listPoItems({ data: { purchase_order_id: activePo! } }),
    enabled: activePo !== null,
  });

  const createMut = useMutation({
    mutationFn: () =>
      createPo({
        data: {
          supplier_id: Number(supplierId),
          order_date: new Date().toISOString().slice(0, 10),
          items: selectedItems.map((item) => ({
            inventory_item_id: Number(item.inventory_item_id),
            qty_ordered: Number(item.qty_ordered),
            unit_cost: Number(item.unit_cost),
          })),
        },
      }),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
      setOpen(false);
      setSelectedItems([]);
      setSupplierId("");
      setActivePo(result.id);
    },
  });
  const receiveMut = useMutation({
    mutationFn: (payload: { purchase_order_item_id: number; quantity_received: number }) =>
      receiveItem({ data: payload }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
      qc.invalidateQueries({ queryKey: ["purchase-order-items", activePo] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["stock-movements"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const supplierItems = useMemo(
    () => items.filter((item) => !supplierId || String(item.supplier_id ?? "") === supplierId),
    [items, supplierId],
  );

  const seedFromLowStock = () => {
    if (!supplierId) return;
    const rows = lowStockItems
      .filter((item) => String(item.supplier_id ?? "") === supplierId)
      .map((item) => ({
        inventory_item_id: String(item.id),
        qty_ordered: String(Math.max(1, Math.ceil(Number(item.reorder_level) * 2 - Number(item.quantity)))),
        unit_cost: "0",
      }));
    setSelectedItems(rows);
  };

  return (
    <div className="space-y-4">
      <Card className="!p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-medium"><ClipboardList size={16} />{t("purchase_orders")}</div>
            <p className="text-sm text-muted-foreground mt-1">{t("low_stock_action_hint")}</p>
          </div>
          <Button onClick={() => setOpen(true)}><Plus size={16} />{t("create_purchase_order")}</Button>
        </div>
      </Card>

      {(purchaseOrders as Array<Record<string, unknown>>).length === 0 ? (
        <Card><div className="text-sm text-muted-foreground">{t("no_purchase_orders")}</div></Card>
      ) : (
        <Card className="!p-0 overflow-hidden">
          <Table head={[t("po_no"), t("supplier"), t("order_date"), t("expected_date"), t("pending_qty"), t("status"), t("actions")]}>
            {(purchaseOrders as Array<Record<string, unknown>>).map((po) => (
              <tr key={String(po.id)}>
                <td className="px-4 py-2.5 font-mono text-xs">{String(po.po_no)}</td>
                <td className="px-4 py-2.5">{String(po.supplier_name)}</td>
                <td className="px-4 py-2.5">{String(po.order_date).slice(0, 10)}</td>
                <td className="px-4 py-2.5">{po.expected_date ? String(po.expected_date).slice(0, 10) : "—"}</td>
                <td className="px-4 py-2.5 tabular-nums">{Number(po.pending_qty ?? 0).toFixed(2)}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={PO_TONE[String(po.status)] ?? "default"}>{t(`${String(po.status)}_po`)}</Badge>
                </td>
                <td className="px-4 py-2.5">
                  <Button variant="ghost" onClick={() => setActivePo(Number(po.id))}>
                    <Truck size={14} />{t("receive_stock")}
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      {activePo && (
        <Card className="!p-4">
          <div className="flex items-center gap-2 font-medium mb-3"><Truck size={16} />{t("receive_stock")}</div>
          {(poItems as Array<Record<string, unknown>>).length === 0 ? (
            <div className="text-sm text-muted-foreground">—</div>
          ) : (
            <Table head={[t("name"), t("ordered_qty"), t("received_qty"), t("pending_qty"), t("receive_qty"), t("actions")]}>
              {(poItems as Array<Record<string, unknown>>).map((row) => {
                const pending = Math.max(0, Number(row.qty_ordered) - Number(row.qty_received));
                return (
                  <PurchaseOrderItemRow
                    key={String(row.id)}
                    row={row}
                    pending={pending}
                    t={t}
                    onReceive={(qty) => receiveMut.mutate({ purchase_order_item_id: Number(row.id), quantity_received: qty })}
                    busy={receiveMut.isPending}
                  />
                );
              })}
            </Table>
          )}
        </Card>
      )}

      <Card className="!p-4">
        <div className="flex items-center gap-2 font-medium mb-3"><Boxes size={16} />{t("low_stock_actions")}</div>
        <div className="flex flex-wrap gap-2">
          {lowStockItems.map((item) => (
            <span key={item.id} className="rounded-full border px-3 py-1 text-xs">
              {item.name} · {Number(item.quantity).toFixed(0)}/{Number(item.reorder_level).toFixed(0)}
            </span>
          ))}
        </div>
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={t("create_purchase_order")} wide>
        <div className="space-y-4">
          <Field label={t("supplier")}>
            <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">—</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
              ))}
            </Select>
          </Field>
          {supplierId && (
            <Button type="button" variant="secondary" onClick={seedFromLowStock}>
              {t("include_in_po")}
            </Button>
          )}
          <div className="space-y-2">
            {selectedItems.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <div className="col-span-6">
                  <Select
                    value={row.inventory_item_id}
                    onChange={(e) => setSelectedItems((prev) => prev.map((it, i) => i === idx ? { ...it, inventory_item_id: e.target.value } : it))}
                  >
                    <option value="">—</option>
                    {supplierItems.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-3">
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={row.qty_ordered}
                    onChange={(e) => setSelectedItems((prev) => prev.map((it, i) => i === idx ? { ...it, qty_ordered: e.target.value } : it))}
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={row.unit_cost}
                    onChange={(e) => setSelectedItems((prev) => prev.map((it, i) => i === idx ? { ...it, unit_cost: e.target.value } : it))}
                  />
                </div>
              </div>
            ))}
            <Button type="button" variant="ghost" onClick={() => setSelectedItems((prev) => [...prev, { inventory_item_id: "", qty_ordered: "1", unit_cost: "0" }])}>
              <Plus size={14} />{t("add_line")}
            </Button>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>{t("cancel")}</Button>
            <Button
              onClick={() => createMut.mutate()}
              disabled={!supplierId || selectedItems.length === 0 || selectedItems.some((row) => !row.inventory_item_id)}
            >
              {t("save")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function PurchaseOrderItemRow({
  row,
  pending,
  t,
  onReceive,
  busy,
}: {
  row: Record<string, unknown>;
  pending: number;
  t: TFn;
  onReceive: (qty: number) => void;
  busy: boolean;
}) {
  const [qty, setQty] = useState(pending > 0 ? String(pending) : "0");
  return (
    <tr>
      <td className="px-4 py-2.5">{String(row.item_name)}</td>
      <td className="px-4 py-2.5 tabular-nums">{Number(row.qty_ordered).toFixed(2)}</td>
      <td className="px-4 py-2.5 tabular-nums">{Number(row.qty_received).toFixed(2)}</td>
      <td className="px-4 py-2.5 tabular-nums">{pending.toFixed(2)}</td>
      <td className="px-4 py-2.5">
        <Input type="number" min="0.01" step="0.01" value={qty} onChange={(e) => setQty(e.target.value)} />
      </td>
      <td className="px-4 py-2.5">
        <Button variant="secondary" disabled={busy || pending <= 0} onClick={() => onReceive(Number(qty))}>
          {t("receive_stock")}
        </Button>
      </td>
    </tr>
  );
}

export function StockMovementsPanel({ t }: { t: TFn }) {
  const list = useServerFn(listStockMovements);
  const { data = [] } = useQuery({
    queryKey: ["stock-movements"],
    queryFn: () => list(),
  });

  return (
    <Card className="!p-4">
      <div className="flex items-center gap-2 font-medium mb-3"><Boxes size={16} />{t("stock_movements")}</div>
      {(data as Array<Record<string, unknown>>).length === 0 ? (
        <div className="text-sm text-muted-foreground">{t("no_stock_movements")}</div>
      ) : (
        <Table head={[t("name"), t("movement_type"), t("quantity_delta"), t("quantity_after"), t("date_time")]}>
          {(data as Array<Record<string, unknown>>).map((row) => (
            <tr key={String(row.id)}>
              <td className="px-4 py-2.5">{String(row.item_name)}</td>
              <td className="px-4 py-2.5">{String(row.movement_type)}</td>
              <td className="px-4 py-2.5 tabular-nums">{Number(row.quantity_delta).toFixed(2)}</td>
              <td className="px-4 py-2.5 tabular-nums">{Number(row.quantity_after).toFixed(2)}</td>
              <td className="px-4 py-2.5">{new Date(String(row.created_at)).toLocaleString()}</td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
