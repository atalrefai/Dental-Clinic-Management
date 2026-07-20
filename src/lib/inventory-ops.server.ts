import { exec, q } from "./mysql.server";

let ready = false;

export async function ensureInventoryOpsTables() {
  if (ready) return;

  await exec(
    `CREATE TABLE IF NOT EXISTS purchase_orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      po_no VARCHAR(32) UNIQUE NOT NULL,
      supplier_id INT NOT NULL,
      status ENUM('draft','ordered','partially_received','received','cancelled') DEFAULT 'draft',
      order_date DATE NOT NULL,
      expected_date DATE NULL,
      subtotal DECIMAL(12,2) DEFAULT 0,
      notes TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_po_supplier (supplier_id),
      INDEX idx_po_status (status),
      FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );

  await exec(
    `CREATE TABLE IF NOT EXISTS purchase_order_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      purchase_order_id INT NOT NULL,
      inventory_item_id INT NOT NULL,
      qty_ordered DECIMAL(12,2) DEFAULT 0,
      qty_received DECIMAL(12,2) DEFAULT 0,
      unit_cost DECIMAL(12,2) DEFAULT 0,
      line_total DECIMAL(12,2) DEFAULT 0,
      INDEX idx_poi_order (purchase_order_id),
      INDEX idx_poi_item (inventory_item_id),
      FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );

  await exec(
    `CREATE TABLE IF NOT EXISTS stock_movements (
      id INT AUTO_INCREMENT PRIMARY KEY,
      inventory_item_id INT NOT NULL,
      movement_type ENUM('adjustment','purchase_receipt','treatment_usage','manual_issue') DEFAULT 'adjustment',
      quantity_delta DECIMAL(12,2) NOT NULL,
      quantity_after DECIMAL(12,2) NOT NULL,
      reference_type VARCHAR(40) NULL,
      reference_id INT NULL,
      note VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sm_item (inventory_item_id),
      INDEX idx_sm_time (created_at),
      FOREIGN KEY (inventory_item_id) REFERENCES inventory_items(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );

  ready = true;
}

export async function logStockMovement(input: {
  inventory_item_id: number;
  movement_type: "adjustment" | "purchase_receipt" | "treatment_usage" | "manual_issue";
  quantity_delta: number;
  reference_type?: string | null;
  reference_id?: number | null;
  note?: string | null;
}) {
  await ensureInventoryOpsTables();
  const [item] = await q<{ quantity: number }>(
    "SELECT quantity FROM inventory_items WHERE id=?",
    [input.inventory_item_id],
  );
  if (!item) return;
  await exec(
    `INSERT INTO stock_movements
       (inventory_item_id, movement_type, quantity_delta, quantity_after, reference_type, reference_id, note)
     VALUES (?,?,?,?,?,?,?)`,
    [
      input.inventory_item_id,
      input.movement_type,
      input.quantity_delta,
      Number(item.quantity ?? 0),
      input.reference_type ?? null,
      input.reference_id ?? null,
      input.note ?? null,
    ],
  );
}
