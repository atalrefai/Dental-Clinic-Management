import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const patientSchema = z.object({
  full_name: z.string().min(1),
  full_name_ar: z.string().optional().nullable(),
  gender: z.enum(["male", "female", "other"]).default("other"),
  dob: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  emirates_id: z.string().optional().nullable(),
  nationality: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  medical_notes: z.string().optional().nullable(),
  insurance_provider: z.string().optional().nullable(),
  insurance_no: z.string().optional().nullable(),
  allergies: z.string().optional().nullable(),
  chronic_conditions: z.string().optional().nullable(),
  medications: z.string().optional().nullable(),
  blood_type: z.string().optional().nullable(),
  emergency_contact_name: z.string().optional().nullable(),
  emergency_contact_phone: z.string().optional().nullable(),
  occupation: z.string().optional().nullable(),
  marital_status: z.enum(["single", "married", "divorced", "widowed", "other"]).default("other"),
  preferred_language: z.string().optional().nullable(),
  referring_doctor: z.string().optional().nullable(),
});

const PATIENT_INSERT_COLS = `file_no, full_name, full_name_ar, gender, dob, phone, email, emirates_id, nationality, address, medical_notes, insurance_provider, insurance_no, allergies, chronic_conditions, medications, blood_type, emergency_contact_name, emergency_contact_phone, occupation, marital_status, preferred_language, referring_doctor`;

function patientInsertValues(data: z.infer<typeof patientSchema>, fileNo: string) {
  return [
    fileNo, data.full_name, data.full_name_ar ?? null, data.gender,
    data.dob || null, data.phone ?? null, data.email ?? null,
    data.emirates_id ?? null, data.nationality ?? null, data.address ?? null,
    data.medical_notes ?? null, data.insurance_provider ?? null, data.insurance_no ?? null,
    data.allergies ?? null, data.chronic_conditions ?? null, data.medications ?? null,
    data.blood_type ?? null, data.emergency_contact_name ?? null, data.emergency_contact_phone ?? null,
    data.occupation ?? null, data.marital_status ?? "other", data.preferred_language ?? null,
    data.referring_doctor ?? null,
  ];
}

async function resolveFamilyHeadId(patientId: number): Promise<number> {
  const { q } = await import("../mysql.server");
  const [row] = await q<{ id: number; family_head_id: number | null }>(
    "SELECT id, family_head_id FROM patients WHERE id=? LIMIT 1",
    [patientId],
  );
  if (!row) throw new Error("PATIENT_NOT_FOUND");
  return row.family_head_id ?? row.id;
}

async function loadFamilyMembers(headId: number) {
  const { q } = await import("../mysql.server");
  return q<{
    id: number;
    file_no: string;
    full_name: string;
    full_name_ar: string | null;
    phone: string | null;
    gender: string;
    dob: string | null;
    family_head_id: number | null;
    is_head: number;
  }>(
    `SELECT id, file_no, full_name, full_name_ar, phone, gender, dob, family_head_id,
            (id = ?) AS is_head
     FROM patients
     WHERE id = ? OR family_head_id = ?
     ORDER BY is_head DESC, full_name ASC`,
    [headId, headId, headId],
  );
}

export const listPatients = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("../mysql.server");
  const { requireUser } = await import("../auth.server");
  const { ensurePatientColumns } = await import("../schema.server");
  await requireUser();
  await ensurePatientColumns();
  return q(
    "SELECT id, file_no, full_name, full_name_ar, phone, insurance_provider, insurance_no FROM patients ORDER BY full_name ASC LIMIT 500",
  );
});

export const searchPatients = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    q: z.string().optional().nullable(),
    page: z.number().int().min(1).default(1),
    page_size: z.number().int().min(1).max(100).default(30),
    exclude_family_of: z.number().optional().nullable(),
  }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { requireUser } = await import("../auth.server");
    const { ensurePatientColumns } = await import("../schema.server");
    await requireUser();
    await ensurePatientColumns();
    const pageSize = data.page_size;
    const offset = (data.page - 1) * pageSize;
    const search = data.q?.trim() ? `%${data.q.trim()}%` : null;
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (search) {
      clauses.push("(p.full_name LIKE ? OR p.full_name_ar LIKE ? OR p.file_no LIKE ? OR p.phone LIKE ? OR p.emirates_id LIKE ?)");
      params.push(search, search, search, search, search);
    }
    if (data.exclude_family_of) {
      const headId = await resolveFamilyHeadId(data.exclude_family_of);
      clauses.push("p.id NOT IN (SELECT id FROM patients WHERE id = ? OR family_head_id = ?)");
      params.push(headId, headId);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const [countRow] = await q<{ c: number }>(
      `SELECT COUNT(*) as c FROM patients p ${where}`,
      params,
    );
    const rows = await q(
      `SELECT p.*,
        (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id) AS appt_count,
        (SELECT COUNT(*) FROM treatments t WHERE t.patient_id = p.id) AS treatment_count,
        (SELECT MAX(a.scheduled_at) FROM appointments a WHERE a.patient_id = p.id AND a.status = 'completed') AS last_visit,
        (SELECT COUNT(*) FROM patients fm
          WHERE fm.id = COALESCE(p.family_head_id, p.id) OR fm.family_head_id = COALESCE(p.family_head_id, p.id)
        ) AS family_size
       FROM patients p ${where} ORDER BY p.created_at DESC LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    return {
      rows,
      total: Number(countRow?.c ?? 0),
      page: data.page,
      page_size: pageSize,
    };
  });

export const getPatient = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { requireUser } = await import("../auth.server");
    const { ensurePatientColumns } = await import("../schema.server");
    await requireUser();
    await ensurePatientColumns();
    const [row] = await q("SELECT * FROM patients WHERE id=? LIMIT 1", [data.id]);
    return row ?? null;
  });

export const getPatientProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("../mysql.server");
    const { requireUser } = await import("../auth.server");
    const { ensurePatientColumns, ensureTreatmentColumns } = await import("../schema.server");
    await requireUser();
    await ensurePatientColumns();
    await ensureTreatmentColumns();

    const [patient] = await q("SELECT * FROM patients WHERE id=? LIMIT 1", [data.id]);
    if (!patient) return null;

    const headId = (patient as { family_head_id?: number | null }).family_head_id ?? data.id;
    const familyMembers = await loadFamilyMembers(headId);

    const [stats] = await q<{
      appointments_count: number;
      treatments_count: number;
      invoices_count: number;
      claims_count: number;
      prescriptions_count: number;
      outstanding_balance: number;
      last_visit: string | null;
      upcoming_appointment: string | null;
    }>(
      `SELECT
        (SELECT COUNT(*) FROM appointments WHERE patient_id=?) AS appointments_count,
        (SELECT COUNT(*) FROM treatments WHERE patient_id=?) AS treatments_count,
        (SELECT COUNT(*) FROM invoices WHERE patient_id=?) AS invoices_count,
        (SELECT COUNT(*) FROM insurance_claims WHERE patient_id=?) AS claims_count,
        (SELECT COUNT(*) FROM treatment_prescriptions WHERE patient_id=?) AS prescriptions_count,
        (SELECT COALESCE(SUM(total - paid), 0) FROM invoices WHERE patient_id=? AND status NOT IN ('void','draft')) AS outstanding_balance,
        (SELECT MAX(scheduled_at) FROM appointments WHERE patient_id=? AND status='completed') AS last_visit,
        (SELECT MIN(scheduled_at) FROM appointments WHERE patient_id=? AND status IN ('scheduled','confirmed') AND scheduled_at >= NOW()) AS upcoming_appointment`,
      [data.id, data.id, data.id, data.id, data.id, data.id, data.id, data.id],
    );

    const appointments = await q(
      `SELECT a.*, e.full_name AS dentist_name
       FROM appointments a
       LEFT JOIN employees e ON e.id = a.dentist_id
       WHERE a.patient_id=? ORDER BY a.scheduled_at DESC LIMIT 500`,
      [data.id],
    );

    const treatments = await q(
      `SELECT t.*, e.full_name AS dentist_name
       FROM treatments t LEFT JOIN employees e ON e.id=t.dentist_id
       WHERE t.patient_id=? ORDER BY t.sort_order ASC, COALESCE(t.performed_on, t.created_at) DESC, t.id DESC LIMIT 500`,
      [data.id],
    );

    const invoices = await q(
      `SELECT * FROM invoices WHERE patient_id=? ORDER BY issue_date DESC, id DESC LIMIT 500`,
      [data.id],
    );

    const claims = await q(
      `SELECT c.*, i.invoice_no
       FROM insurance_claims c LEFT JOIN invoices i ON i.id=c.invoice_id
       WHERE c.patient_id=? ORDER BY c.created_at DESC LIMIT 500`,
      [data.id],
    );

    const prescriptions = await q(
      `SELECT * FROM treatment_prescriptions WHERE patient_id=?
       ORDER BY COALESCE(prescribed_on, created_at) DESC, id DESC LIMIT 500`,
      [data.id],
    );

    return {
      patient,
      familyHeadId: headId,
      familyMembers,
      stats: {
        appointments_count: Number(stats?.appointments_count ?? 0),
        treatments_count: Number(stats?.treatments_count ?? 0),
        invoices_count: Number(stats?.invoices_count ?? 0),
        claims_count: Number(stats?.claims_count ?? 0),
        prescriptions_count: Number(stats?.prescriptions_count ?? 0),
        outstanding_balance: Number(stats?.outstanding_balance ?? 0),
        last_visit: stats?.last_visit ?? null,
        upcoming_appointment: stats?.upcoming_appointment ?? null,
      },
      appointments,
      treatments,
      invoices: invoices.map((r: Record<string, unknown>) => ({
        ...r,
        subtotal: Number(r.subtotal),
        vat: Number(r.vat),
        total: Number(r.total),
        paid: Number(r.paid),
      })),
      claims: claims.map((r: Record<string, unknown>) => ({
        ...r,
        amount_claimed: Number(r.amount_claimed),
        amount_approved: Number(r.amount_approved),
      })),
      prescriptions,
    };
  });

export const createPatient = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => patientSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { ensurePatientColumns } = await import("../schema.server");
    assertSameOrigin();
    await requireUser();
    await ensurePatientColumns();
    const fileNo = "P" + Date.now().toString().slice(-8);
    const placeholders = patientInsertValues(data, fileNo).map(() => "?").join(",");
    const r = await exec(
      `INSERT INTO patients (${PATIENT_INSERT_COLS}) VALUES (${placeholders})`,
      patientInsertValues(data, fileNo),
    );
    await logAudit("create", "patient", r.insertId, { file_no: fileNo, full_name: data.full_name });
    return { id: r.insertId, file_no: fileNo };
  });

export const updatePatient = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => patientSchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { ensurePatientColumns } = await import("../schema.server");
    assertSameOrigin();
    await requireUser();
    await ensurePatientColumns();
    await exec(
      `UPDATE patients SET full_name=?, full_name_ar=?, gender=?, dob=?, phone=?, email=?,
         emirates_id=?, nationality=?, address=?, medical_notes=?, insurance_provider=?, insurance_no=?,
         allergies=?, chronic_conditions=?, medications=?, blood_type=?,
         emergency_contact_name=?, emergency_contact_phone=?, occupation=?, marital_status=?,
         preferred_language=?, referring_doctor=?
       WHERE id=?`,
      [
        data.full_name, data.full_name_ar ?? null, data.gender, data.dob || null,
        data.phone ?? null, data.email ?? null, data.emirates_id ?? null,
        data.nationality ?? null, data.address ?? null, data.medical_notes ?? null,
        data.insurance_provider ?? null, data.insurance_no ?? null,
        data.allergies ?? null, data.chronic_conditions ?? null, data.medications ?? null,
        data.blood_type ?? null, data.emergency_contact_name ?? null, data.emergency_contact_phone ?? null,
        data.occupation ?? null, data.marital_status ?? "other", data.preferred_language ?? null,
        data.referring_doctor ?? null, data.id,
      ],
    );
    await logAudit("update", "patient", data.id, { fields: Object.keys(data) });
    return { ok: true };
  });

export const deletePatient = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM patients WHERE id=?", [data.id]);
    await logAudit("delete", "patient", data.id);
    return { ok: true };
  });

export const linkPatientFamily = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ patient_id: z.number(), head_patient_id: z.number() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { ensurePatientColumns } = await import("../schema.server");
    assertSameOrigin();
    await requireUser();
    await ensurePatientColumns();
    if (data.patient_id === data.head_patient_id) throw new Error("Cannot link patient to themselves");
    const headId = await resolveFamilyHeadId(data.head_patient_id);
    const [member] = await q<{ id: number }>("SELECT id FROM patients WHERE id=? LIMIT 1", [data.patient_id]);
    if (!member) throw new Error("PATIENT_NOT_FOUND");
    if (headId === data.patient_id) throw new Error("Patient is already the family head");
    await exec("UPDATE patients SET family_head_id=? WHERE id=?", [headId, data.patient_id]);
    await logAudit("family_link", "patient", data.patient_id, { head_id: headId });
    return { ok: true, head_id: headId };
  });

export const unlinkPatientFamily = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ patient_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("../auth.server");
    const { ensurePatientColumns } = await import("../schema.server");
    assertSameOrigin();
    await requireUser();
    await ensurePatientColumns();
    await exec("UPDATE patients SET family_head_id=NULL WHERE id=?", [data.patient_id]);
    await logAudit("family_unlink", "patient", data.patient_id);
    return { ok: true };
  });

export const parseEmiratesIdText = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ text: z.string().min(1).max(500) }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser } = await import("../auth.server");
    await requireUser();
    const { extractEmiratesIdFromText, parseEmiratesIdFields } = await import("../emirates-id");
    const token = extractEmiratesIdFromText(data.text) ?? data.text.trim();
    const fields = parseEmiratesIdFields(token);
    if (!fields) return { ok: false as const, error: "Invalid Emirates ID format" };
    return { ok: true as const, fields };
  });

export const saveEmiratesIdScanMeta = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      patient_id: z.number().optional().nullable(),
      filename: z.string().max(255),
      parsed_text: z.string().max(500).optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("../mysql.server");
    const { assertSameOrigin, requireUser } = await import("../auth.server");
    const { ensurePatientColumns } = await import("../schema.server");
    const { extractEmiratesIdFromText, parseEmiratesIdFields } = await import("../emirates-id");
    assertSameOrigin();
    await requireUser();
    await ensurePatientColumns();

    const parsedFromText = data.parsed_text
      ? parseEmiratesIdFields(extractEmiratesIdFromText(data.parsed_text) ?? data.parsed_text)
      : null;

    const meta = {
      last_scan_at: new Date().toISOString(),
      filename: data.filename,
      ocr_ready: true,
      parsed_fields: parsedFromText,
    };

    if (data.patient_id) {
      await exec(
        "UPDATE patients SET id_scan_metadata=? WHERE id=?",
        [JSON.stringify(meta), data.patient_id],
      );
    }

    return { ok: true as const, meta, fields: parsedFromText };
  });
