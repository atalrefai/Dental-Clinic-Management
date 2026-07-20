import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const PHASES = ["diagnosis", "consent", "execution", "follow_up"] as const;
const CONSENT = ["pending", "accepted", "rejected", "waived"] as const;

async function deductInventoryForTreatment(treatmentId: number) {
  const { exec, q } = await import("./mysql.server");
  const [row] = await q<{ materials: string | null; inventory_deducted: number }>(
    "SELECT materials, inventory_deducted FROM treatments WHERE id=?",
    [treatmentId],
  );
  if (!row || Number(row.inventory_deducted)) return { deducted: false, reason: "already_done" as const };
  const names = (row.materials ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!names.length) {
    await exec("UPDATE treatments SET inventory_deducted=1 WHERE id=?", [treatmentId]);
    return { deducted: false, reason: "no_materials" as const };
  }
  for (const name of names) {
    const maps = await q<{ inventory_item_id: number; qty_per_use: number }>(
      `SELECT m.inventory_item_id, m.qty_per_use
       FROM clinical_material_stock_map m
       JOIN clinical_materials cm ON cm.id = m.clinical_material_id
       WHERE cm.name = ? OR cm.name_ar = ?`,
      [name, name],
    );
    for (const m of maps) {
      await exec("UPDATE inventory_items SET quantity = GREATEST(0, quantity - ?) WHERE id=?", [
        Number(m.qty_per_use) || 1,
        m.inventory_item_id,
      ]);
    }
  }
  await exec("UPDATE treatments SET inventory_deducted=1 WHERE id=?", [treatmentId]);
  return { deducted: true as const };
}

export const listPatientAppointments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ patient_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser();
    return q(
      `SELECT a.id, a.scheduled_at, a.duration_min, a.status, a.reason,
              e.full_name AS dentist_name
       FROM appointments a
       LEFT JOIN employees e ON e.id = a.dentist_id
       WHERE a.patient_id=?
       ORDER BY a.scheduled_at DESC
       LIMIT 100`,
      [data.patient_id],
    );
  });

export const listTreatmentTemplates = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureTreatmentColumns } = await import("./schema.server");
  await requireUser();
  await ensureTreatmentColumns();
  return q("SELECT * FROM treatment_templates WHERE active=1 ORDER BY name");
});

export const applyTreatmentTemplate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        patient_id: z.number(),
        template_id: z.number(),
        dentist_id: z.number().optional().nullable(),
        tooth_no: z.string().optional().nullable(),
        appointment_id: z.number().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    const [tpl] = await q<{ items_json: string | object }>(
      "SELECT items_json FROM treatment_templates WHERE id=? AND active=1",
      [data.template_id],
    );
    if (!tpl) throw new Error("Template not found");
    const items = typeof tpl.items_json === "string" ? JSON.parse(tpl.items_json) : tpl.items_json;
    if (!Array.isArray(items) || !items.length) throw new Error("Template has no items");
    const [maxRow] = await q<{ m: number | null }>(
      "SELECT MAX(sort_order) AS m FROM treatments WHERE patient_id=?",
      [data.patient_id],
    );
    let sortOrder = Number(maxRow?.m ?? -1) + 1;
    const ids: number[] = [];
    for (const it of items) {
      const phase = PHASES.includes(it.phase) ? it.phase : "execution";
      const r = await exec(
        `INSERT INTO treatments
           (patient_id, dentist_id, appointment_id, tooth_no, procedure_name, price, estimated_price,
            duration_min, phase, status, performed_on, sort_order, consent_status)
         VALUES (?,?,?,?,?,?,?,?,?,'planned',NOW(),?,'pending')`,
        [
          data.patient_id,
          data.dentist_id ?? null,
          data.appointment_id ?? null,
          data.tooth_no ?? null,
          it.procedure_name || "Procedure",
          Number(it.price) || 0,
          Number(it.price) || 0,
          it.duration_min ?? null,
          phase,
          sortOrder++,
        ],
      );
      ids.push(r.insertId);
    }
    await logAudit("apply_template", "treatment", data.patient_id, {
      template_id: data.template_id,
      count: ids.length,
    });
    return { ids };
  });

export const updateTreatmentPhase = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ id: z.number(), phase: z.enum(PHASES) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    await exec("UPDATE treatments SET phase=? WHERE id=?", [data.phase, data.id]);
    await logAudit("phase_change", "treatment", data.id, { phase: data.phase });
    return { ok: true };
  });

export const setTreatmentConsent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        ids: z.array(z.number()).min(1),
        consent_status: z.enum(CONSENT),
        signer_name: z.string().optional().nullable(),
        signature: z.string().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist", "receptionist"]);
    await ensureTreatmentColumns();
    const now =
      data.consent_status === "accepted" || data.consent_status === "waived"
        ? new Date().toISOString().slice(0, 19).replace("T", " ")
        : null;
    for (const id of data.ids) {
      await exec(
        `UPDATE treatments SET consent_status=?, consented_at=?, consent_signer_name=?, consent_signature=?
         WHERE id=?`,
        [data.consent_status, now, data.signer_name ?? null, data.signature ?? null, id],
      );
      await logAudit("consent", "treatment", id, { status: data.consent_status });
    }
    return { ok: true, count: data.ids.length };
  });

export const createInvoiceFromTreatments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        patient_id: z.number(),
        treatment_ids: z.array(z.number()).min(1),
        vat_rate: z.number().default(5),
        notes: z.string().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { getPool, q } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant", "receptionist", "dentist"]);
    await ensureTreatmentColumns();

    const placeholders = data.treatment_ids.map(() => "?").join(",");
    const rows = await q<{
      id: number;
      procedure_name: string;
      price: number;
      tooth_no: string | null;
      patient_id: number;
    }>(
      `SELECT id, procedure_name, price, tooth_no, patient_id FROM treatments
       WHERE id IN (${placeholders}) AND patient_id=? AND status='completed'`,
      [...data.treatment_ids, data.patient_id],
    );
    if (!rows.length) throw new Error("No completed treatments to bill");

    // Skip already invoiced
    const already = await q<{ treatment_id: number }>(
      `SELECT treatment_id FROM invoice_items
       WHERE treatment_id IN (${placeholders}) AND treatment_id IS NOT NULL`,
      data.treatment_ids,
    );
    const billed = new Set(already.map((r) => Number(r.treatment_id)));
    const billable = rows.filter((r) => !billed.has(Number(r.id)));
    if (!billable.length) throw new Error("Selected treatments are already invoiced");

    const items = billable.map((r) => ({
      treatment_id: Number(r.id),
      description: r.tooth_no
        ? `${r.procedure_name} (tooth ${r.tooth_no})`
        : r.procedure_name,
      qty: 1,
      unit_price: Number(r.price) || 0,
    }));
    const subtotal = items.reduce((s, it) => s + it.qty * it.unit_price, 0);
    const vat = +(subtotal * (data.vat_rate / 100)).toFixed(2);
    const total = +(subtotal + vat).toFixed(2);
    const invoiceNo = "INV-" + Date.now().toString().slice(-8);
    const issueDate = new Date().toISOString().slice(0, 10);

    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      const [ins]: any = await conn.execute(
        `INSERT INTO invoices (patient_id, invoice_no, issue_date, subtotal, vat, total, paid, status, notes)
         VALUES (?,?,?,?,?,?,0,'issued',?)`,
        [data.patient_id, invoiceNo, issueDate, subtotal, vat, total, data.notes ?? null],
      );
      const invoiceId = ins.insertId;
      for (const it of items) {
        await conn.execute(
          `INSERT INTO invoice_items (invoice_id, treatment_id, description, qty, unit_price, line_total)
           VALUES (?,?,?,?,?,?)`,
          [invoiceId, it.treatment_id, it.description, it.qty, it.unit_price, +(it.qty * it.unit_price).toFixed(2)],
        );
      }
      await conn.commit();
      await logAudit("create", "invoice", invoiceId, {
        from_treatments: true,
        invoice_no: invoiceNo,
        total,
        count: items.length,
      });
      return { id: invoiceId, invoice_no: invoiceNo, total, count: items.length };
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  });

export const listUnbilledCompletedTreatments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ patient_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    await requireUser();
    await ensureTreatmentColumns();
    return q(
      `SELECT t.id, t.procedure_name, t.tooth_no, t.price, t.performed_on, t.created_at, t.status,
              e.full_name AS dentist_name,
              u.full_name AS entered_by_name
       FROM treatments t
       LEFT JOIN employees e ON e.id = t.dentist_id
       LEFT JOIN users u ON u.id = t.created_by_user_id
       WHERE t.patient_id=? AND t.status='completed'
         AND NOT EXISTS (
           SELECT 1 FROM invoice_items ii WHERE ii.treatment_id = t.id
         )
       ORDER BY COALESCE(t.performed_on, t.created_at) DESC`,
      [data.patient_id],
    );
  });

export const listToothHistory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ patient_id: z.number(), tooth_no: z.string() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser();
    return q(
      `SELECT t.*, e.full_name AS dentist_name
       FROM treatments t LEFT JOIN employees e ON e.id=t.dentist_id
       WHERE t.patient_id=? AND t.tooth_no=?
       ORDER BY COALESCE(t.performed_on, t.created_at) ASC, t.id ASC`,
      [data.patient_id, data.tooth_no],
    );
  });

export const listTreatmentPrescriptions = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        patient_id: z.number().optional().nullable(),
        treatment_id: z.number().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    await requireUser();
    await ensureTreatmentColumns();
    return q(
      `SELECT * FROM treatment_prescriptions
       WHERE (? IS NULL OR patient_id=?) AND (? IS NULL OR treatment_id=?)
       ORDER BY COALESCE(prescribed_on, created_at) DESC, id DESC`,
      [data.patient_id ?? null, data.patient_id ?? null, data.treatment_id ?? null, data.treatment_id ?? null],
    );
  });

export const createTreatmentPrescription = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        patient_id: z.number(),
        treatment_id: z.number().optional().nullable(),
        medication: z.string().min(1),
        dosage: z.string().optional().nullable(),
        instructions: z.string().optional().nullable(),
        prescribed_on: z.string().optional().nullable(),
        schedule_followup: z.boolean().optional(),
        followup_days: z.number().optional(),
        dentist_id: z.number().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    const date = data.prescribed_on || new Date().toISOString().slice(0, 10);
    const r = await exec(
      `INSERT INTO treatment_prescriptions
         (treatment_id, patient_id, medication, dosage, instructions, prescribed_on)
       VALUES (?,?,?,?,?,?)`,
      [
        data.treatment_id ?? null,
        data.patient_id,
        data.medication,
        data.dosage ?? null,
        data.instructions ?? null,
        date,
      ],
    );
    let appointment_id: number | null = null;
    if (data.schedule_followup) {
      const days = data.followup_days ?? 7;
      const when = new Date();
      when.setDate(when.getDate() + days);
      when.setHours(10, 0, 0, 0);
      const mysql = when.toISOString().slice(0, 19).replace("T", " ");
      const ap = await exec(
        `INSERT INTO appointments (patient_id, dentist_id, scheduled_at, duration_min, status, reason, notes)
         VALUES (?,?,?,30,'scheduled',?,?)`,
        [
          data.patient_id,
          data.dentist_id ?? null,
          mysql,
          "Follow-up after treatment",
          `Auto-scheduled from prescription #${r.insertId}`,
        ],
      );
      appointment_id = ap.insertId;
    }
    await logAudit("create", "treatment_prescription", r.insertId, {
      patient_id: data.patient_id,
      appointment_id,
    });
    return { id: r.insertId, appointment_id };
  });

export const deleteTreatmentPrescription = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await exec("DELETE FROM treatment_prescriptions WHERE id=?", [data.id]);
    await logAudit("delete", "treatment_prescription", data.id);
    return { ok: true };
  });

export const setAttachmentCompareRole = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.number(),
        compare_role: z.enum(["none", "before", "after"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    if (data.compare_role !== "none") {
      const [file] = await q<{ treatment_id: number }>(
        "SELECT treatment_id FROM treatment_files WHERE id=?",
        [data.id],
      );
      if (file) {
        await exec(
          "UPDATE treatment_files SET compare_role='none' WHERE treatment_id=? AND compare_role=?",
          [file.treatment_id, data.compare_role],
        );
      }
    }
    await exec("UPDATE treatment_files SET compare_role=? WHERE id=?", [data.compare_role, data.id]);
    await logAudit("compare_role", "treatment_file", data.id, { role: data.compare_role });
    return { ok: true };
  });

export const listMaterialStockMaps = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureTreatmentColumns } = await import("./schema.server");
  await requireUser();
  await ensureTreatmentColumns();
  return q(
    `SELECT m.*, cm.name AS material_name, cm.name_ar AS material_name_ar,
            i.name AS inventory_name, i.sku, i.quantity AS stock_qty
     FROM clinical_material_stock_map m
     JOIN clinical_materials cm ON cm.id = m.clinical_material_id
     JOIN inventory_items i ON i.id = m.inventory_item_id
     ORDER BY cm.name`,
  );
});

export const upsertMaterialStockMap = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        clinical_material_id: z.number(),
        inventory_item_id: z.number(),
        qty_per_use: z.number().default(1),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory", "dentist"]);
    await ensureTreatmentColumns();
    await exec(
      `INSERT INTO clinical_material_stock_map (clinical_material_id, inventory_item_id, qty_per_use)
       VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE qty_per_use=VALUES(qty_per_use)`,
      [data.clinical_material_id, data.inventory_item_id, data.qty_per_use],
    );
    await logAudit("upsert", "material_stock_map", data.clinical_material_id, data);
    return { ok: true };
  });

export const linkClaimTreatments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ claim_id: z.number(), treatment_ids: z.array(z.number()) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist", "accountant"]);
    await ensureTreatmentColumns();
    await exec("DELETE FROM claim_treatments WHERE claim_id=?", [data.claim_id]);
    for (const tid of data.treatment_ids) {
      await exec("INSERT INTO claim_treatments (claim_id, treatment_id) VALUES (?,?)", [
        data.claim_id,
        tid,
      ]);
    }
    await logAudit("link_treatments", "insurance_claim", data.claim_id, {
      count: data.treatment_ids.length,
    });
    return { ok: true };
  });

export const getTreatmentAlerts = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ patient_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    await requireUser();
    await ensureTreatmentColumns();
    const stalled = await q<{ id: number; procedure_name: string; status: string; performed_on: string }>(
      `SELECT id, procedure_name, status, performed_on FROM treatments
       WHERE patient_id=? AND status IN ('planned','in_progress')
         AND COALESCE(performed_on, created_at) < DATE_SUB(NOW(), INTERVAL 14 DAY)
       ORDER BY performed_on ASC LIMIT 20`,
      [data.patient_id],
    );
    const pendingConsent = await q<{ id: number; procedure_name: string; price: number }>(
      `SELECT id, procedure_name, price FROM treatments
       WHERE patient_id=? AND consent_status='pending' AND status NOT IN ('cancelled','completed')
       LIMIT 50`,
      [data.patient_id],
    );
    const unbilled = await q<{ id: number; procedure_name: string; price: number }>(
      `SELECT t.id, t.procedure_name, t.price FROM treatments t
       WHERE t.patient_id=? AND t.status='completed'
         AND NOT EXISTS (SELECT 1 FROM invoice_items ii WHERE ii.treatment_id=t.id)
       LIMIT 50`,
      [data.patient_id],
    );
    return { stalled, pendingConsent, unbilled };
  });

export const getTreatmentProductivity = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        from: z.string().optional().nullable(),
        to: z.string().optional().nullable(),
        patient_id: z.number().optional().nullable(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "dentist", "accountant", "receptionist"]);
    const byDentist = await q<{ dentist_name: string; cnt: number; revenue: number; completed: number }>(
      `SELECT COALESCE(e.full_name, 'Unassigned') AS dentist_name,
              COUNT(*) AS cnt,
              SUM(t.price) AS revenue,
              SUM(CASE WHEN t.status='completed' THEN 1 ELSE 0 END) AS completed
       FROM treatments t
       LEFT JOIN employees e ON e.id=t.dentist_id
       WHERE (? IS NULL OR DATE(COALESCE(t.performed_on,t.created_at)) >= ?)
         AND (? IS NULL OR DATE(COALESCE(t.performed_on,t.created_at)) <= ?)
         AND (? IS NULL OR t.patient_id = ?)
       GROUP BY e.full_name
       ORDER BY revenue DESC`,
      [
        data.from || null, data.from || null,
        data.to || null, data.to || null,
        data.patient_id ?? null, data.patient_id ?? null,
      ],
    );
    const byProcedure = await q<{ procedure_name: string; cnt: number; revenue: number }>(
      `SELECT t.procedure_name, COUNT(*) AS cnt, SUM(t.price) AS revenue
       FROM treatments t
       WHERE (? IS NULL OR DATE(COALESCE(t.performed_on,t.created_at)) >= ?)
         AND (? IS NULL OR DATE(COALESCE(t.performed_on,t.created_at)) <= ?)
         AND (? IS NULL OR t.patient_id = ?)
       GROUP BY t.procedure_name
       ORDER BY revenue DESC
       LIMIT 30`,
      [
        data.from || null, data.from || null,
        data.to || null, data.to || null,
        data.patient_id ?? null, data.patient_id ?? null,
      ],
    );
    const statusCounts = await q<{ status: string; cnt: number }>(
      `SELECT status, COUNT(*) AS cnt FROM treatments t
       WHERE (? IS NULL OR t.patient_id = ?)
       GROUP BY status`,
      [data.patient_id ?? null, data.patient_id ?? null],
    );
    const completion = await q<{ total: number; done: number; estimated: number; actual: number }>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS done,
              SUM(COALESCE(estimated_price, price)) AS estimated,
              SUM(CASE WHEN status='completed' THEN price ELSE 0 END) AS actual
       FROM treatments
       WHERE (? IS NULL OR patient_id = ?)`,
      [data.patient_id ?? null, data.patient_id ?? null],
    );
    return {
      byDentist,
      byProcedure,
      statusCounts,
      summary: completion[0] ?? { total: 0, done: 0, estimated: 0, actual: 0 },
    };
  });

export const listTreatmentAudit = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ treatment_id: z.number().optional(), patient_id: z.number().optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "dentist"]);
    if (data.treatment_id) {
      return q(
        `SELECT * FROM audit_logs
         WHERE entity='treatment' AND entity_id=?
         ORDER BY created_at DESC LIMIT 50`,
        [String(data.treatment_id)],
      );
    }
    if (data.patient_id) {
      return q(
        `SELECT a.* FROM audit_logs a
         WHERE a.entity='treatment'
           AND (
             a.entity_id IN (SELECT CAST(id AS CHAR) FROM treatments WHERE patient_id=?)
             OR JSON_EXTRACT(a.meta, '$.patient_id') = ?
           )
         ORDER BY a.created_at DESC LIMIT 80`,
        [data.patient_id, data.patient_id],
      );
    }
    return [];
  });

export { deductInventoryForTreatment };
