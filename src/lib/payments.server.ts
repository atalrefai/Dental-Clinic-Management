// Server-only payment ledger helpers.
import { exec, q } from "./mysql.server";

let ready = false;

export async function ensurePaymentsTable() {
  if (ready) return;
  await exec(
    `CREATE TABLE IF NOT EXISTS invoice_payments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      invoice_id INT NOT NULL,
      claim_id INT NULL,
      amount DECIMAL(12,2) NOT NULL,
      method ENUM('cash','card','transfer','insurance','other') DEFAULT 'cash',
      source ENUM('manual','claim','bulk') DEFAULT 'manual',
      reference VARCHAR(120) NULL,
      paid_at DATETIME NOT NULL,
      notes TEXT NULL,
      created_by_user_id INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_pay_invoice (invoice_id),
      INDEX idx_pay_paid_at (paid_at),
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
  ready = true;
}

export type ApplyPaymentInput = {
  invoiceId: number;
  amount: number;
  method?: "cash" | "card" | "transfer" | "insurance" | "other";
  source?: "manual" | "claim" | "bulk";
  claimId?: number | null;
  reference?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  userId?: number | null;
};

export async function applyInvoicePayment(input: ApplyPaymentInput): Promise<{ status: string; paid: number }> {
  await ensurePaymentsTable();
  const [row] = await q<{ total: number; paid: number; status: string }>(
    "SELECT total, paid, status FROM invoices WHERE id=?",
    [input.invoiceId],
  );
  if (!row) throw new Error("INVOICE_NOT_FOUND");
  if (row.status === "void") throw new Error("INVOICE_VOID");

  const balance = Math.max(0, Number(row.total) - Number(row.paid));
  const amount = Math.min(Number(input.amount), balance);
  if (amount <= 0) throw new Error("PAYMENT_INVALID: Nothing due on this invoice.");

  const paidAt = input.paidAt?.trim()
    ? input.paidAt.replace("T", " ").slice(0, 19)
    : new Date().toISOString().slice(0, 19).replace("T", " ");

  await exec(
    `INSERT INTO invoice_payments
       (invoice_id, claim_id, amount, method, source, reference, paid_at, notes, created_by_user_id)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [
      input.invoiceId,
      input.claimId ?? null,
      amount,
      input.method ?? "cash",
      input.source ?? "manual",
      input.reference ?? null,
      paidAt,
      input.notes ?? null,
      input.userId ?? null,
    ],
  );

  await exec("UPDATE invoices SET paid = paid + ? WHERE id=?", [amount, input.invoiceId]);
  const [updated] = await q<{ total: number; paid: number }>(
    "SELECT total, paid FROM invoices WHERE id=?",
    [input.invoiceId],
  );
  const status = updated.paid >= updated.total ? "paid" : updated.paid > 0 ? "partial" : "issued";
  await exec("UPDATE invoices SET status=? WHERE id=?", [status, input.invoiceId]);
  return { status, paid: amount };
}
