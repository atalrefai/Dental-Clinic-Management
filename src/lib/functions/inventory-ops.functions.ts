import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const poItemSchema = z.object({
  inventory_item_id: z.number(),
  qty_ordered: z.number().positive(),
  unit_cost: z.number().min(0),
});

export const listPurchaseOrders = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const { ensureInventoryOpsTables } = await import("../inventory-ops.server");
  await requireUser(["admin", "inventory"]);
  await ensureInventoryOpsTables();
  return q(
    `SELECT po.*, s.name AS supplier_name,
            COUNT(poi.id) AS item_count,
            COALESCE(SUM(GREATEST(poi.qty_ordered - poi.qty_received, 0)), 0) AS pending_qty
     FROM purchase_orders po
     JOIN suppliers s ON s.id = po.supplier_id
     LEFT JOIN purchase_order_items poi ON poi.purchase_order_id = po.id
     GROUP BY po.id, s.name
     ORDER BY po.created_at DESC, po.id DESC`,
  );
});

export const createPurchaseOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      supplier_id: z.number(),
      order_date: z.string().min(8),
      expected_date: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
      items: z.array(poItemSchema).min(1),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { getPool } = await import("../mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("../auth.server");
    const { ensureInventoryOpsTables } = await import("../inventory-ops.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    await ensureInventoryOpsTables();

    const poNo = "PO-" + Date.now().toString().slice(-8);
    const subtotal = data.items.reduce((sum, item) => sum + item.qty_ordered * item.unit_cost, 0);
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      const [ins]: any = await conn.execute(
        `INSERT INTO purchase_orders (po_no, supplier_id, status, order_date, expected_date, subtotal, notes)
         VALUES (?,?, 'ordered', ?,?,?,?)`,
        [poNo, data.supplier_id, data.order_date, data.expected_date ?? null, subtotal, data.notes ?? null],
      );
      const purchaseOrderId = ins.insertId;
      for (const item of data.items) {
        await conn.execute(
          `INSERT INTO purchase_order_items
             (purchase_order_id, inventory_item_id, qty_ordered, qty_received, unit_cost, line_total)
           VALUES (?,?,?,0,?,?)`,
          [purchaseOrderId, item.inventory_item_id, item.qty_ordered, item.unit_cost, item.qty_ordered * item.unit_cost],
        );
      }
      await conn.commit();
      await logAudit("create", "purchase_order", purchaseOrderId, { po_no: poNo, supplier_id: data.supplier_id });
      return { id: purchaseOrderId, po_no: poNo };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  });

export const receivePurchaseOrderItem = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      purchase_order_item_id: z.number(),
      quantity_received: z.number().positive(),
      note: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("../auth.server");
    const { ensureInventoryOpsTables, logStockMovement } = await import("../inventory-ops.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    await ensureInventoryOpsTables();

    const [row] = await q<{
      purchase_order_id: number;
      inventory_item_id: number;
      qty_ordered: number;
      qty_received: number;
    }>(
      `SELECT purchase_order_id, inventory_item_id, qty_ordered, qty_received
       FROM purchase_order_items WHERE id=?`,
      [data.purchase_order_item_id],
    );
    if (!row) throw new Error("PO_ITEM_NOT_FOUND");

    const remaining = Math.max(0, Number(row.qty_ordered) - Number(row.qty_received));
    const received = Math.min(remaining, data.quantity_received);
    if (received <= 0) throw new Error("PO_FULLY_RECEIVED");

    await exec(
      `UPDATE purchase_order_items
       SET qty_received = LEAST(qty_ordered, qty_received + ?)
       WHERE id=?`,
      [received, data.purchase_order_item_id],
    );
    await exec(
      `UPDATE inventory_items SET quantity = quantity + ? WHERE id=?`,
      [received, row.inventory_item_id],
    );
    await logStockMovement({
      inventory_item_id: row.inventory_item_id,
      movement_type: "purchase_receipt",
      quantity_delta: received,
      reference_type: "purchase_order",
      reference_id: row.purchase_order_id,
      note: data.note ?? null,
    });

    const [summary] = await q<{ total_items: number; complete_items: number }>(
      `SELECT COUNT(*) AS total_items,
              SUM(CASE WHEN qty_received >= qty_ordered THEN 1 ELSE 0 END) AS complete_items
       FROM purchase_order_items WHERE purchase_order_id=?`,
      [row.purchase_order_id],
    );
    const status =
      Number(summary?.complete_items ?? 0) >= Number(summary?.total_items ?? 0)
        ? "received"
        : "partially_received";
    await exec("UPDATE purchase_orders SET status=? WHERE id=?", [status, row.purchase_order_id]);
    await logAudit("receive", "purchase_order", row.purchase_order_id, {
      item_id: data.purchase_order_item_id,
      qty: received,
      status,
    });
    return { ok: true, received, status };
  });

export const listPurchaseOrderItems = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ purchase_order_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { requireUser } = await import("../auth.server");
    const { ensureInventoryOpsTables } = await import("../inventory-ops.server");
    await requireUser(["admin", "inventory"]);
    await ensureInventoryOpsTables();
    return q(
      `SELECT poi.*, i.name AS item_name, i.sku, i.unit
       FROM purchase_order_items poi
       JOIN inventory_items i ON i.id = poi.inventory_item_id
       WHERE poi.purchase_order_id=?
       ORDER BY poi.id`,
      [data.purchase_order_id],
    );
  });

export const listStockMovements = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const { ensureInventoryOpsTables } = await import("../inventory-ops.server");
  await requireUser(["admin", "inventory"]);
  await ensureInventoryOpsTables();
  return q(
    `SELECT sm.*, i.name AS item_name, i.sku, i.unit
     FROM stock_movements sm
     JOIN inventory_items i ON i.id = sm.inventory_item_id
     ORDER BY sm.created_at DESC, sm.id DESC
     LIMIT 200`,
  );
});
