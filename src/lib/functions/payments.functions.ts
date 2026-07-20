import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const listInvoicePayments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ invoice_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { requireUser } = await import("../auth.server");
    const { ensurePaymentsTable } = await import("../payments.server");
    await requireUser(["admin", "accountant", "receptionist"]);
    await ensurePaymentsTable();
    return q(
      `SELECT p.*, u.full_name AS created_by_name
       FROM invoice_payments p
       LEFT JOIN users u ON u.id = p.created_by_user_id
       WHERE p.invoice_id=?
       ORDER BY p.paid_at DESC, p.id DESC`,
      [data.invoice_id],
    );
  });
