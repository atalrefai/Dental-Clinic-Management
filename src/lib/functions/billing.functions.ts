import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const linkClaimToInvoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ claim_id: z.number(), invoice_id: z.number() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant", "receptionist"]);
    const [claim] = await q<{ patient_id: number }>(
      "SELECT patient_id FROM insurance_claims WHERE id=?",
      [data.claim_id],
    );
    const [invoice] = await q<{ patient_id: number }>(
      "SELECT patient_id FROM invoices WHERE id=?",
      [data.invoice_id],
    );
    if (!claim || !invoice) throw new Error("LINK_NOT_FOUND");
    if (claim.patient_id !== invoice.patient_id) {
      throw new Error("PATIENT_MISMATCH: Claim and invoice must belong to the same patient.");
    }
    await exec("UPDATE insurance_claims SET invoice_id=? WHERE id=?", [data.invoice_id, data.claim_id]);
    await logAudit("link", "claim", data.claim_id, { invoice_id: data.invoice_id });
    return { ok: true };
  });

export const createClaimFromInvoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      invoice_id: z.number(),
      provider: z.string().min(1),
      service_date: z.string().min(8),
      amount_claimed: z.number().optional(),
      diagnosis: z.string().optional().nullable(),
      principal_diagnosis_code: z.string().optional().nullable(),
      authorization_no: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { ensureDohClaimColumns, seedShafafiyaDefaults } = await import("../schema.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant", "receptionist"]);
    await ensureDohClaimColumns();
    await seedShafafiyaDefaults();

    const [invoice] = await q<{
      patient_id: number;
      total: number;
      paid: number;
      issue_date: string;
    }>(
      "SELECT patient_id, total, paid, issue_date FROM invoices WHERE id=?",
      [data.invoice_id],
    );
    if (!invoice) throw new Error("INVOICE_NOT_FOUND");

    const items = await q<{ treatment_id: number | null }>(
      "SELECT treatment_id FROM invoice_items WHERE invoice_id=? AND treatment_id IS NOT NULL",
      [data.invoice_id],
    );
    const treatmentIds = items.map((i) => Number(i.treatment_id)).filter(Boolean);

    let policyNo: string | null = null;
    let principalCode = data.principal_diagnosis_code?.trim() || null;
    const [patient] = await q<{ insurance_no: string | null; insurance_provider: string | null }>(
      "SELECT insurance_no, insurance_provider FROM patients WHERE id=?",
      [invoice.patient_id],
    );
    if (patient?.insurance_no) policyNo = patient.insurance_no.trim();
    if (!principalCode) {
      const m = data.diagnosis?.match(/\b([A-Z]\d{2}(?:\.\d{1,4})?)\b/i);
      principalCode = m ? m[1].toUpperCase() : "K02.1";
    }

    const balance = Math.max(0, Number(invoice.total) - Number(invoice.paid));
    const amountClaimed = data.amount_claimed ?? (balance || Number(invoice.total));
    const claimNo = "CLM-" + Date.now().toString().slice(-8);

    const r = await exec(
      `INSERT INTO insurance_claims
       (claim_no, patient_id, invoice_id, provider, policy_no, service_date, diagnosis,
        principal_diagnosis_code, authorization_no, encounter_type, amount_claimed, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        claimNo, invoice.patient_id, data.invoice_id, data.provider,
        policyNo, data.service_date, data.diagnosis ?? null,
        principalCode, data.authorization_no ?? null, 1, amountClaimed, data.notes ?? null,
      ],
    );

    if (treatmentIds.length) {
      const { ensureTreatmentColumns } = await import("../schema.server");
      await ensureTreatmentColumns();
      for (const tid of treatmentIds) {
        await exec("INSERT INTO claim_treatments (claim_id, treatment_id) VALUES (?,?)", [
          r.insertId, tid,
        ]);
      }
    }

    const { prepareClaimForDohExport } = await import("../claims/doh-export.server");
    await prepareClaimForDohExport(r.insertId);

    await logAudit("create", "claim", r.insertId, {
      claim_no: claimNo,
      from_invoice: data.invoice_id,
      amount_claimed: amountClaimed,
    });
    return { id: r.insertId, claim_no: claimNo };
  });
