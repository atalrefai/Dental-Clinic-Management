import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const planStatus = z.enum(["draft", "active", "approved", "completed", "cancelled"]);

const planSchema = z.object({
  patient_id: z.number(),
  dentist_id: z.number().optional().nullable(),
  name: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  status: planStatus.optional().default("draft"),
});

export const listTreatmentPlans = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ patient_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { requireUser } = await import("../auth.server");
    const { ensureTreatmentColumns } = await import("../schema.server");
    await requireUser();
    await ensureTreatmentColumns();
    return q(
      `SELECT p.*, e.full_name AS dentist_name,
              (SELECT COUNT(*) FROM treatments t WHERE t.plan_id = p.id) AS treatment_count,
              (SELECT COALESCE(SUM(COALESCE(t.estimated_price, t.price)), 0)
               FROM treatments t WHERE t.plan_id = p.id) AS computed_total
       FROM treatment_plans p
       LEFT JOIN employees e ON e.id = p.dentist_id
       WHERE p.patient_id=?
       ORDER BY p.created_at DESC, p.id DESC`,
      [data.patient_id],
    );
  });

export const createTreatmentPlan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => planSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { ensureTreatmentColumns } = await import("../schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    const r = await exec(
      `INSERT INTO treatment_plans (patient_id, dentist_id, name, description, status)
       VALUES (?,?,?,?,?)`,
      [data.patient_id, data.dentist_id ?? null, data.name, data.description ?? null, data.status ?? "draft"],
    );
    await logAudit("create", "treatment_plan", r.insertId, { patient_id: data.patient_id, name: data.name });
    return { id: r.insertId };
  });

export const updateTreatmentPlan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number(),
      name: z.string().min(1).max(200).optional(),
      description: z.string().optional().nullable(),
      status: planStatus.optional(),
      dentist_id: z.number().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    const [row] = await q<{ status: string }>("SELECT status FROM treatment_plans WHERE id=?", [data.id]);
    if (!row) throw new Error("PLAN_NOT_FOUND");
    const status = data.status ?? row.status;
    const approvedAt = status === "approved" ? new Date().toISOString().slice(0, 19).replace("T", " ") : null;
    await exec(
      `UPDATE treatment_plans SET
         name = COALESCE(?, name),
         description = COALESCE(?, description),
         status = ?,
         dentist_id = COALESCE(?, dentist_id),
         approved_at = CASE WHEN ? = 'approved' THEN COALESCE(approved_at, NOW()) ELSE approved_at END
       WHERE id=?`,
      [data.name ?? null, data.description ?? null, status, data.dentist_id ?? null, status, data.id],
    );
    if (approvedAt && status === "approved") {
      await exec(
        `UPDATE treatment_plans SET total_estimated = (
           SELECT COALESCE(SUM(COALESCE(t.estimated_price, t.price)), 0)
           FROM treatments t WHERE t.plan_id = ?
         ) WHERE id=?`,
        [data.id, data.id],
      );
    }
    await logAudit("update", "treatment_plan", data.id, { status });
    return { ok: true };
  });

export const assignTreatmentsToPlan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      plan_id: z.number(),
      treatment_ids: z.array(z.number()).min(1),
      patient_id: z.number(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    const [plan] = await q<{ patient_id: number }>(
      "SELECT patient_id FROM treatment_plans WHERE id=?",
      [data.plan_id],
    );
    if (!plan || plan.patient_id !== data.patient_id) throw new Error("PLAN_NOT_FOUND");
    const placeholders = data.treatment_ids.map(() => "?").join(",");
    await exec(
      `UPDATE treatments SET plan_id=? WHERE patient_id=? AND id IN (${placeholders})`,
      [data.plan_id, data.patient_id, ...data.treatment_ids],
    );
    await exec(
      `UPDATE treatment_plans SET total_estimated = (
         SELECT COALESCE(SUM(COALESCE(t.estimated_price, t.price)), 0)
         FROM treatments t WHERE t.plan_id = ?
       ) WHERE id=?`,
      [data.plan_id, data.plan_id],
    );
    await logAudit("assign", "treatment_plan", data.plan_id, { treatment_ids: data.treatment_ids });
    return { ok: true };
  });

export const unlinkTreatmentsFromPlan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ treatment_ids: z.array(z.number()).min(1), patient_id: z.number() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    const placeholders = data.treatment_ids.map(() => "?").join(",");
    await exec(
      `UPDATE treatments SET plan_id=NULL WHERE patient_id=? AND id IN (${placeholders})`,
      [data.patient_id, ...data.treatment_ids],
    );
    await logAudit("unlink", "treatment_plan", 0, { treatment_ids: data.treatment_ids });
    return { ok: true };
  });
