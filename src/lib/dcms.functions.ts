import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ---------- System ----------
export const testConnection = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("./auth.server");
  await requireUser(["admin"]);
  try {
    const { ping } = await import("./schema.server");
    await ping();
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: (e as Error).message };
  }
});

// ---------- Dashboard (see ./functions/dashboard.functions.ts) ----------
export {
  getDashboardStats,
  type DashboardStats,
  type DashboardUpcoming,
  type DashboardRecentInvoice,
  type DashboardLowStockItem,
  type DashboardAlert,
  type DashboardComparison,
} from "./functions/dashboard.functions";

// ---------- Patients (see ./functions/patients.functions.ts) ----------
export {
  listPatients,
  searchPatients,
  getPatient,
  getPatientProfile,
  createPatient,
  updatePatient,
  deletePatient,
  linkPatientFamily,
  unlinkPatientFamily,
  parseEmiratesIdText,
  saveEmiratesIdScanMeta,
} from "./functions/patients.functions";

// ---------- Appointments (see ./functions/appointments.functions.ts) ----------
export {
  listAppointments,
  listTreatmentChairs,
  createAppointment,
  updateAppointmentStatus,
  updateAppointment,
  deleteAppointment,
  getDentistsAvailability,
  listAppointmentWaitlist,
  addToAppointmentWaitlist,
  removeFromAppointmentWaitlist,
  bookFromWaitlist,
  processAppointmentReminders,
} from "./functions/appointments.functions";

// ---------- Insurance providers (lookup) ----------
const insuranceProviderSchema = z.object({
  name: z.string().min(1).max(160),
  doh_payer_id: z.string().optional().nullable(),
  receiver_id: z.string().optional().nullable(),
  active: z.boolean().optional().default(true),
});

export const listInsuranceProviders = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser();
  try {
    return await q<{ id: number; name: string; active: number }>(
      "SELECT id, name, active FROM insurance_providers WHERE active=1 ORDER BY name ASC",
    );
  } catch {
    // Table may not exist until migration is run.
    return [];
  }
});

export const listAllInsuranceProviders = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureDohClaimColumns } = await import("./schema.server");
  await requireUser(["admin"]);
  await ensureDohClaimColumns();
  return q<{ id: number; name: string; doh_payer_id: string | null; receiver_id: string | null; active: number; created_at: string }>(
    "SELECT id, name, doh_payer_id, receiver_id, active, created_at FROM insurance_providers ORDER BY name ASC",
  );
});

export const createInsuranceProvider = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => insuranceProviderSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const r = await exec(
      "INSERT INTO insurance_providers (name, doh_payer_id, receiver_id, active) VALUES (?,?,?,?)",
      [data.name.trim(), data.doh_payer_id?.trim() || null, data.receiver_id?.trim() || null, data.active ? 1 : 0],
    );
    await logAudit("create", "insurance_provider", r.insertId, { name: data.name });
    return { id: r.insertId };
  });

export const updateInsuranceProvider = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => insuranceProviderSchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec(
      "UPDATE insurance_providers SET name=?, doh_payer_id=?, receiver_id=?, active=? WHERE id=?",
      [data.name.trim(), data.doh_payer_id?.trim() || null, data.receiver_id?.trim() || null, data.active ? 1 : 0, data.id],
    );
    await logAudit("update", "insurance_provider", data.id, { name: data.name });
    return { ok: true };
  });

export const deleteInsuranceProvider = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM insurance_providers WHERE id=?", [data.id]);
    await logAudit("delete", "insurance_provider", data.id);
    return { ok: true };
  });

// ---------- Job roles (lookup for employees) ----------
const jobRoleSchema = z.object({
  name: z.string().min(1).max(80),
  active: z.boolean().optional().default(true),
});

export const listJobRoles = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser();
  try {
    return await q<{ id: number; name: string; active: number }>(
      "SELECT id, name, active FROM job_roles WHERE active=1 ORDER BY name ASC",
    );
  } catch {
    return [];
  }
});

export const listAllJobRoles = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser(["admin"]);
  try {
    return await q<{ id: number; name: string; active: number; created_at: string }>(
      "SELECT id, name, active, created_at FROM job_roles ORDER BY name ASC",
    );
  } catch {
    return [];
  }
});

export const createJobRole = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => jobRoleSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const r = await exec(
      "INSERT INTO job_roles (name, active) VALUES (?,?)",
      [data.name.trim(), data.active ? 1 : 0],
    );
    await logAudit("create", "job_role", r.insertId, { name: data.name });
    return { id: r.insertId };
  });

export const updateJobRole = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => jobRoleSchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec(
      "UPDATE job_roles SET name=?, active=? WHERE id=?",
      [data.name.trim(), data.active ? 1 : 0, data.id],
    );
    await logAudit("update", "job_role", data.id, { name: data.name });
    return { ok: true };
  });

export const deleteJobRole = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM job_roles WHERE id=?", [data.id]);
    await logAudit("delete", "job_role", data.id);
    return { ok: true };
  });

// ---------- Specialties (lookup for employees) ----------
const specialtySchema = z.object({
  name: z.string().min(1).max(120),
  active: z.boolean().optional().default(true),
});

export const listSpecialties = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser();
  try {
    return await q<{ id: number; name: string; active: number }>(
      "SELECT id, name, active FROM specialties WHERE active=1 ORDER BY name ASC",
    );
  } catch {
    return [];
  }
});

export const listAllSpecialties = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser(["admin"]);
  try {
    return await q<{ id: number; name: string; active: number; created_at: string }>(
      "SELECT id, name, active, created_at FROM specialties ORDER BY name ASC",
    );
  } catch {
    return [];
  }
});

export const createSpecialty = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => specialtySchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const r = await exec(
      "INSERT INTO specialties (name, active) VALUES (?,?)",
      [data.name.trim(), data.active ? 1 : 0],
    );
    await logAudit("create", "specialty", r.insertId, { name: data.name });
    return { id: r.insertId };
  });

export const updateSpecialty = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => specialtySchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec(
      "UPDATE specialties SET name=?, active=? WHERE id=?",
      [data.name.trim(), data.active ? 1 : 0, data.id],
    );
    await logAudit("update", "specialty", data.id, { name: data.name });
    return { ok: true };
  });

export const deleteSpecialty = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM specialties WHERE id=?", [data.id]);
    await logAudit("delete", "specialty", data.id);
    return { ok: true };
  });

// ---------- Diagnoses (lookup) ----------
const diagnosisSchema = z.object({
  code: z.string().min(1).max(40),
  details: z.string().min(1),
  details_ar: z.string().optional().nullable(),
  price: z.number().min(0).optional().default(0),
  active: z.boolean().optional().default(true),
});

type DiagnosisRow = {
  id: number;
  code: string;
  details: string;
  details_ar: string | null;
  price: number;
  active: number;
  created_at?: string;
};

export const listDiagnoses = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser();
  const { ensureDiagnosesColumns, seedUaeDentalDiagnoses } = await import("./schema.server");
  try {
    await ensureDiagnosesColumns();
    await seedUaeDentalDiagnoses();
    return await q<DiagnosisRow>(
      "SELECT id, code, details, details_ar, price, active FROM diagnoses WHERE active=1 ORDER BY code ASC",
    );
  } catch {
    return [];
  }
});

export const listAllDiagnoses = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureDiagnosesColumns, seedUaeDentalDiagnoses } = await import("./schema.server");
  await requireUser(["admin"]);
  try {
    await ensureDiagnosesColumns();
    await seedUaeDentalDiagnoses();
    return await q<DiagnosisRow>(
      "SELECT id, code, details, details_ar, price, active, created_at FROM diagnoses ORDER BY code ASC",
    );
  } catch {
    return [];
  }
});

export const createDiagnosis = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => diagnosisSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDiagnosesColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureDiagnosesColumns();
    const detailsAr = data.details_ar?.trim() || null;
    const price = Number(data.price ?? 0);
    const r = await exec(
      "INSERT INTO diagnoses (code, details, details_ar, price, active) VALUES (?,?,?,?,?)",
      [data.code.trim(), data.details.trim(), detailsAr, price, data.active ? 1 : 0],
    );
    await logAudit("create", "diagnosis", r.insertId, { code: data.code });
    return { id: r.insertId };
  });

export const updateDiagnosis = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => diagnosisSchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDiagnosesColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureDiagnosesColumns();
    const detailsAr = data.details_ar?.trim() || null;
    const price = Number(data.price ?? 0);
    await exec(
      "UPDATE diagnoses SET code=?, details=?, details_ar=?, price=?, active=? WHERE id=?",
      [data.code.trim(), data.details.trim(), detailsAr, price, data.active ? 1 : 0, data.id],
    );
    await logAudit("update", "diagnosis", data.id, { code: data.code });
    return { ok: true };
  });

export const deleteDiagnosis = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM diagnoses WHERE id=?", [data.id]);
    await logAudit("delete", "diagnosis", data.id);
    return { ok: true };
  });

// ---------- Diagnosis procedures (lookup linked to a diagnosis) ----------
const diagnosisProcedureSchema = z.object({
  diagnosis_id: z.number(),
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(200),
  name_ar: z.string().max(200).optional().nullable(),
  price: z.number().min(0).optional().default(0),
  active: z.boolean().optional().default(true),
  sort_order: z.number().optional().default(0),
});

type DiagnosisProcedureRow = {
  id: number;
  diagnosis_id: number;
  code: string;
  name: string;
  name_ar: string | null;
  price: number;
  active: number;
  sort_order: number;
};

export const listDiagnosisProcedures = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ diagnosis_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureDiagnosisProceduresTable, seedUaeDentalDiagnoses } = await import("./schema.server");
    await requireUser();
    await ensureDiagnosisProceduresTable();
    await seedUaeDentalDiagnoses();
    return q<DiagnosisProcedureRow>(
      `SELECT id, diagnosis_id, code, name, name_ar, price, active, sort_order
       FROM diagnosis_procedures WHERE diagnosis_id=? ORDER BY sort_order ASC, code ASC`,
      [data.diagnosis_id],
    );
  });

/** Active diagnoses with their linked active procedures (for Clinical Charting). */
export const listDiagnosesWithProcedures = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser();
  const { ensureDiagnosesColumns, ensureDiagnosisProceduresTable, seedUaeDentalDiagnoses } = await import("./schema.server");
  try {
    await ensureDiagnosesColumns();
    await ensureDiagnosisProceduresTable();
    await seedUaeDentalDiagnoses();
    const diagnoses = await q<DiagnosisRow>(
      "SELECT id, code, details, details_ar, price, active FROM diagnoses WHERE active=1 ORDER BY code ASC",
    );
    if (diagnoses.length === 0) return [];
    const procs = await q<DiagnosisProcedureRow>(
      `SELECT id, diagnosis_id, code, name, name_ar, price, active, sort_order
       FROM diagnosis_procedures WHERE active=1 ORDER BY sort_order ASC, code ASC`,
    );
    const byDx = new Map<number, DiagnosisProcedureRow[]>();
    for (const p of procs) {
      const list = byDx.get(p.diagnosis_id) ?? [];
      list.push(p);
      byDx.set(p.diagnosis_id, list);
    }
    return diagnoses.map((d) => ({
      ...d,
      procedures: byDx.get(d.id) ?? [],
    }));
  } catch {
    return [];
  }
});

export const createDiagnosisProcedure = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => diagnosisProcedureSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDiagnosisProceduresTable } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureDiagnosisProceduresTable();
    const r = await exec(
      `INSERT INTO diagnosis_procedures (diagnosis_id, code, name, name_ar, price, active, sort_order)
       VALUES (?,?,?,?,?,?,?)`,
      [
        data.diagnosis_id,
        data.code.trim(),
        data.name.trim(),
        data.name_ar?.trim() || null,
        Number(data.price ?? 0),
        data.active ? 1 : 0,
        data.sort_order ?? 0,
      ],
    );
    await logAudit("create", "diagnosis_procedure", r.insertId, {
      diagnosis_id: data.diagnosis_id,
      code: data.code,
    });
    return { id: r.insertId };
  });

export const updateDiagnosisProcedure = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => diagnosisProcedureSchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDiagnosisProceduresTable } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureDiagnosisProceduresTable();
    await exec(
      `UPDATE diagnosis_procedures
       SET diagnosis_id=?, code=?, name=?, name_ar=?, price=?, active=?, sort_order=?
       WHERE id=?`,
      [
        data.diagnosis_id,
        data.code.trim(),
        data.name.trim(),
        data.name_ar?.trim() || null,
        Number(data.price ?? 0),
        data.active ? 1 : 0,
        data.sort_order ?? 0,
        data.id,
      ],
    );
    await logAudit("update", "diagnosis_procedure", data.id, { code: data.code });
    return { ok: true };
  });

export const deleteDiagnosisProcedure = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM diagnosis_procedures WHERE id=?", [data.id]);
    await logAudit("delete", "diagnosis_procedure", data.id);
    return { ok: true };
  });

// ---------- Clinical materials (lookup for charting) ----------
const clinicalMaterialSchema = z.object({
  name: z.string().min(1).max(200),
  name_ar: z.string().max(200).optional().nullable(),
  active: z.boolean().optional().default(true),
});

type ClinicalMaterialRow = {
  id: number;
  name: string;
  name_ar: string | null;
  active: number;
};

export const listClinicalMaterials = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser();
  const { ensureClinicalMaterialsTable, seedClinicalMaterials } = await import("./schema.server");
  try {
    await ensureClinicalMaterialsTable();
    await seedClinicalMaterials();
    return await q<ClinicalMaterialRow>(
      "SELECT id, name, name_ar, active FROM clinical_materials WHERE active=1 ORDER BY name ASC",
    );
  } catch {
    return [];
  }
});

export const listAllClinicalMaterials = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureClinicalMaterialsTable, seedClinicalMaterials } = await import("./schema.server");
  await requireUser(["admin"]);
  try {
    await ensureClinicalMaterialsTable();
    await seedClinicalMaterials();
    return await q<ClinicalMaterialRow>(
      "SELECT id, name, name_ar, active, created_at FROM clinical_materials ORDER BY name ASC",
    );
  } catch {
    return [];
  }
});

export const createClinicalMaterial = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => clinicalMaterialSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureClinicalMaterialsTable } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureClinicalMaterialsTable();
    const r = await exec(
      "INSERT INTO clinical_materials (name, name_ar, active) VALUES (?,?,?)",
      [data.name.trim(), data.name_ar?.trim() || null, data.active ? 1 : 0],
    );
    await logAudit("create", "clinical_material", r.insertId, { name: data.name });
    return { id: r.insertId };
  });

export const updateClinicalMaterial = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => clinicalMaterialSchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureClinicalMaterialsTable } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureClinicalMaterialsTable();
    await exec(
      "UPDATE clinical_materials SET name=?, name_ar=?, active=? WHERE id=?",
      [data.name.trim(), data.name_ar?.trim() || null, data.active ? 1 : 0, data.id],
    );
    await logAudit("update", "clinical_material", data.id, { name: data.name });
    return { ok: true };
  });

export const deleteClinicalMaterial = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM clinical_materials WHERE id=?", [data.id]);
    await logAudit("delete", "clinical_material", data.id);
    return { ok: true };
  });

// ---------- Employees ----------
const authRoleEnum = z.enum(["admin", "dentist", "receptionist", "accountant", "inventory"]);

const employeeSchema = z.object({
  full_name: z.string().min(1),
  role: z.string().min(1),
  department: z.string().optional().nullable(),
  work_location: z.string().optional().nullable(),
  employee_no: z.string().optional().nullable(),
  specialty: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  nationality: z.string().optional().nullable(),
  emirates_id: z.string().optional().nullable(),
  doh_license_no: z.string().optional().nullable(),
  passport_no: z.string().optional().nullable(),
  passport_expiry: z.string().optional().nullable(),
  visa_no: z.string().optional().nullable(),
  visa_expiry: z.string().optional().nullable(),
  bank_name: z.string().optional().nullable(),
  bank_iban: z.string().optional().nullable(),
  dob: z.string().optional().nullable(),
  gender: z.enum(["male", "female", "other"]).optional().nullable(),
  emergency_contact_name: z.string().optional().nullable(),
  emergency_contact_phone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  salary: z.number().default(0),
  hire_date: z.string().optional().nullable(),
  contract_type: z.enum(["permanent", "fixed_term", "part_time", "contractor"]).optional().nullable(),
  contract_end: z.string().optional().nullable(),
  probation_end: z.string().optional().nullable(),
  reporting_to: z.number().optional().nullable(),
  status: z.enum(["active", "on_leave", "terminated"]).default("active"),
  // Optional login account
  create_login: z.boolean().optional().default(false),
  username: z.string().optional().nullable(),
  password: z.string().optional().nullable(),
  system_role: authRoleEnum.optional().nullable(),
});

function nullIfEmpty(v: string | null | undefined) {
  if (v == null || v === "") return null;
  return v;
}

export const listEmployees = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const user = await requireUser();
  const { ensureEmployeeColumns, ensureHrTables } = await import("./schema.server");
  const baseFrom = `
    FROM employees e
    LEFT JOIN users u ON u.id = e.user_id
    LEFT JOIN employees m ON m.id = e.reporting_to`;
  const adminSelect = `
    SELECT e.*, u.username AS login_username, u.role AS system_role, u.active AS login_active,
           m.full_name AS manager_name`;
  const publicSelect = `SELECT ${EMPLOYEE_PUBLIC_COLUMNS}`;
  try {
    await ensureHrTables();
    await ensureEmployeeColumns();
    return await q(
      `${user.role === "admin" ? adminSelect : publicSelect} ${baseFrom} ORDER BY e.created_at DESC`,
    );
  } catch {
    if (user.role === "admin") {
      return q("SELECT * FROM employees ORDER BY created_at DESC");
    }
    return q(`${publicSelect} ${baseFrom} ORDER BY e.created_at DESC`);
  }
});

export const getHrOverview = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureHrTables } = await import("./schema.server");
  await requireUser(["admin"]);
  await ensureHrTables();

  const empty = {
    staff: { total: 0, active: 0, on_leave: 0, terminated: 0 },
    pending_leave: 0,
    attendance_today: { recorded: 0, present: 0, absent: 0, late: 0 },
    expiring_documents: [] as Array<{ id: number; employee_id: number; title: string; doc_type: string; expiry_date: string; employee_name: string }>,
    expiring_ids: [] as Array<{ id: number; full_name: string; kind: string; expiry_date: string }>,
    on_leave_now: [] as Array<{ id: number; full_name: string; start_date: string; end_date: string; leave_type: string }>,
    pending_approvals: [] as Array<{
      id: number; employee_name: string; leave_type_name: string; start_date: string; end_date: string; days: number; manager_name: string | null;
    }>,
    org_roots: 0,
    unassigned_managers: 0,
  };

  try {
    const [staff] = await q<{ total: number; active: number; on_leave: number; terminated: number }>(
      `SELECT
         COUNT(*) AS total,
         COALESCE(SUM(status='active'),0) AS active,
         COALESCE(SUM(status='on_leave'),0) AS on_leave,
         COALESCE(SUM(status='terminated'),0) AS terminated
       FROM employees`,
    );
    empty.staff = {
      total: Number(staff?.total ?? 0),
      active: Number(staff?.active ?? 0),
      on_leave: Number(staff?.on_leave ?? 0),
      terminated: Number(staff?.terminated ?? 0),
    };
  } catch { /* ignore */ }

  try {
    const [pendingLeave] = await q<{ c: number }>(
      "SELECT COUNT(*) AS c FROM leave_requests WHERE status='pending'",
    );
    empty.pending_leave = Number(pendingLeave?.c ?? 0);
  } catch { /* ignore */ }

  try {
    const today = new Date().toISOString().slice(0, 10);
    const [attToday] = await q<{ present: number; absent: number; late: number; recorded: number }>(
      `SELECT
         COUNT(*) AS recorded,
         COALESCE(SUM(status='present'),0) AS present,
         COALESCE(SUM(status='absent'),0) AS absent,
         COALESCE(SUM(status='late'),0) AS late
       FROM attendance WHERE work_date=?`,
      [today],
    );
    empty.attendance_today = {
      recorded: Number(attToday?.recorded ?? 0),
      present: Number(attToday?.present ?? 0),
      absent: Number(attToday?.absent ?? 0),
      late: Number(attToday?.late ?? 0),
    };
  } catch { /* ignore */ }

  try {
    empty.expiring_documents = await q(
      `SELECT d.id, d.employee_id, d.title, d.doc_type, d.expiry_date, e.full_name AS employee_name
       FROM employee_documents d
       JOIN employees e ON e.id = d.employee_id
       WHERE d.expiry_date IS NOT NULL
         AND d.expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 60 DAY)
       ORDER BY d.expiry_date ASC
       LIMIT 20`,
    );
  } catch { /* ignore */ }

  try {
    empty.expiring_ids = await q(
      `SELECT * FROM (
         SELECT id, full_name, 'passport' AS kind, passport_expiry AS expiry_date
         FROM employees
         WHERE passport_expiry IS NOT NULL
           AND passport_expiry BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 60 DAY)
         UNION ALL
         SELECT id, full_name, 'visa' AS kind, visa_expiry AS expiry_date
         FROM employees
         WHERE visa_expiry IS NOT NULL
           AND visa_expiry BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 60 DAY)
         UNION ALL
         SELECT id, full_name, 'contract' AS kind, contract_end AS expiry_date
         FROM employees
         WHERE contract_end IS NOT NULL
           AND contract_end BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 60 DAY)
       ) x
       ORDER BY expiry_date ASC
       LIMIT 20`,
    );
  } catch { /* ignore */ }

  try {
    empty.on_leave_now = await q(
      `SELECT e.id, e.full_name, lr.start_date, lr.end_date, lt.name AS leave_type
       FROM leave_requests lr
       JOIN employees e ON e.id = lr.employee_id
       JOIN leave_types lt ON lt.id = lr.leave_type_id
       WHERE lr.status='approved' AND CURDATE() BETWEEN lr.start_date AND lr.end_date
       ORDER BY lr.end_date ASC`,
    );
  } catch { /* ignore */ }

  try {
    empty.pending_approvals = await q(
      `SELECT lr.id, e.full_name AS employee_name, lt.name AS leave_type_name,
              lr.start_date, lr.end_date, lr.days, m.full_name AS manager_name
       FROM leave_requests lr
       JOIN employees e ON e.id = lr.employee_id
       JOIN leave_types lt ON lt.id = lr.leave_type_id
       LEFT JOIN employees m ON m.id = COALESCE(lr.approver_id, e.reporting_to)
       WHERE lr.status='pending'
       ORDER BY lr.created_at ASC
       LIMIT 30`,
    );
  } catch { /* ignore */ }

  try {
    const [org] = await q<{ roots: number; unassigned: number }>(
      `SELECT
         SUM(reporting_to IS NULL AND status<>'terminated') AS roots,
         SUM(reporting_to IS NULL AND status='active') AS unassigned
       FROM employees`,
    );
    empty.org_roots = Number(org?.roots ?? 0);
    empty.unassigned_managers = Number(org?.unassigned ?? 0);
  } catch { /* ignore */ }

  return empty;
});

export const createEmployee = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => employeeSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser, hashPassword } = await import("./auth.server");
    const { assertPasswordPolicy } = await import("./password-utils");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();

    let userId: number | null = null;
    if (data.create_login) {
      const username = (data.username ?? "").trim();
      const password = data.password ?? "";
      if (username.length < 3) throw new Error("Username must be at least 3 characters");
      assertPasswordPolicy(password);
      if (!data.system_role) throw new Error("System access role is required for login");
      const [dup] = await q<{ c: number }>(
        "SELECT COUNT(*) as c FROM users WHERE username=?",
        [username],
      );
      if (Number(dup?.c) > 0) throw new Error("Username already exists");
      const hash = await hashPassword(password);
      const ur = await exec(
        "INSERT INTO users (username, password_hash, full_name, role) VALUES (?,?,?,?)",
        [username, hash, data.full_name, data.system_role],
      );
      userId = ur.insertId;
      await logAudit("create", "user", userId, { username, role: data.system_role, via: "employee" });
    }

    const empNo = nullIfEmpty(data.employee_no);
    if (empNo) {
      const [dupNo] = await q<{ c: number }>(
        "SELECT COUNT(*) as c FROM employees WHERE employee_no=?",
        [empNo],
      );
      if (Number(dupNo?.c) > 0) throw new Error("Employee number already exists");
    }

    const r = await exec(
      `INSERT INTO employees
       (employee_no, full_name, role, department, work_location, specialty, email, phone, address, nationality,
        emirates_id, doh_license_no, passport_no, passport_expiry, visa_no, visa_expiry, bank_name, bank_iban,
        dob, gender, emergency_contact_name, emergency_contact_phone, notes, salary, hire_date,
        contract_type, contract_end, probation_end, status, user_id, reporting_to)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        empNo, data.full_name, data.role, nullIfEmpty(data.department), nullIfEmpty(data.work_location),
        nullIfEmpty(data.specialty), nullIfEmpty(data.email), nullIfEmpty(data.phone),
        nullIfEmpty(data.address), nullIfEmpty(data.nationality), nullIfEmpty(data.emirates_id),
        nullIfEmpty(data.doh_license_no), nullIfEmpty(data.passport_no), nullIfEmpty(data.passport_expiry),
        nullIfEmpty(data.visa_no), nullIfEmpty(data.visa_expiry), nullIfEmpty(data.bank_name),
        nullIfEmpty(data.bank_iban), nullIfEmpty(data.dob), data.gender ?? "other",
        nullIfEmpty(data.emergency_contact_name), nullIfEmpty(data.emergency_contact_phone),
        nullIfEmpty(data.notes), data.salary, nullIfEmpty(data.hire_date),
        data.contract_type ?? "permanent", nullIfEmpty(data.contract_end), nullIfEmpty(data.probation_end),
        data.status, userId, data.reporting_to ?? null,
      ],
    );
    await logAudit("create", "employee", r.insertId, { role: data.role, user_id: userId });
    return { id: r.insertId, user_id: userId };
  });

export const updateEmployee = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => employeeSchema.extend({ id: z.number() }).omit({
    create_login: true, username: true, password: true, system_role: true,
  }).parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();

    const empNo = nullIfEmpty(data.employee_no);
    if (empNo) {
      const [dupNo] = await q<{ c: number }>(
        "SELECT COUNT(*) as c FROM employees WHERE employee_no=? AND id<>?",
        [empNo, data.id],
      );
      if (Number(dupNo?.c) > 0) throw new Error("Employee number already exists");
    }
    if (data.reporting_to === data.id) throw new Error("Employee cannot report to themselves");

    await exec(
      `UPDATE employees SET
         employee_no=?, full_name=?, role=?, department=?, work_location=?, specialty=?, email=?, phone=?,
         address=?, nationality=?, emirates_id=?, doh_license_no=?, passport_no=?, passport_expiry=?,
         visa_no=?, visa_expiry=?, bank_name=?, bank_iban=?, dob=?, gender=?,
         emergency_contact_name=?, emergency_contact_phone=?, notes=?, salary=?, hire_date=?,
         contract_type=?, contract_end=?, probation_end=?, status=?, reporting_to=?
       WHERE id=?`,
      [
        empNo, data.full_name, data.role, nullIfEmpty(data.department), nullIfEmpty(data.work_location),
        nullIfEmpty(data.specialty), nullIfEmpty(data.email), nullIfEmpty(data.phone),
        nullIfEmpty(data.address), nullIfEmpty(data.nationality), nullIfEmpty(data.emirates_id),
        nullIfEmpty(data.doh_license_no), nullIfEmpty(data.passport_no), nullIfEmpty(data.passport_expiry),
        nullIfEmpty(data.visa_no), nullIfEmpty(data.visa_expiry), nullIfEmpty(data.bank_name),
        nullIfEmpty(data.bank_iban), nullIfEmpty(data.dob), data.gender ?? "other",
        nullIfEmpty(data.emergency_contact_name), nullIfEmpty(data.emergency_contact_phone),
        nullIfEmpty(data.notes), data.salary, nullIfEmpty(data.hire_date),
        data.contract_type ?? "permanent", nullIfEmpty(data.contract_end), nullIfEmpty(data.probation_end),
        data.status, data.reporting_to ?? null, data.id,
      ],
    );
    await logAudit("update", "employee", data.id, { role: data.role });
    return { ok: true };
  });

export const deleteEmployee = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const [row] = await q<{ user_id: number | null }>(
      "SELECT user_id FROM employees WHERE id=?", [data.id],
    );
    await exec("DELETE FROM employees WHERE id=?", [data.id]);
    await logAudit("delete", "employee", data.id, { user_id: row?.user_id ?? null });
    return { ok: true };
  });

function leaveDaysInclusive(start: string, end: string) {
  const a = new Date(start + "T00:00:00");
  const b = new Date(end + "T00:00:00");
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) {
    throw new Error("Invalid leave dates");
  }
  return Math.floor((b.getTime() - a.getTime()) / 86400000) + 1;
}

export const listLeaveTypes = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureHrTables } = await import("./schema.server");
  await requireUser();
  await ensureHrTables();
  return q("SELECT * FROM leave_types WHERE active=1 ORDER BY name");
});

export const listLeaveRequests = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ status: z.enum(["pending", "approved", "rejected", "cancelled", "all"]).optional() }).optional().parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    await requireUser(["admin"]);
    await ensureHrTables();
    const status = data?.status ?? "all";
    const base = `
      SELECT lr.*, e.full_name AS employee_name, e.role AS employee_role,
             e.department AS employee_department, e.employee_no,
             lt.name AS leave_type_name, lt.days_per_year AS leave_type_default_days,
             lt.accrues_monthly AS leave_type_accrues, lt.paid AS leave_type_paid,
             lt.allow_encashment AS leave_type_encashable, lt.carry_over_max AS leave_type_carry_max,
             m.full_name AS approver_name,
             u.full_name AS reviewed_by_name
      FROM leave_requests lr
      JOIN employees e ON e.id = lr.employee_id
      JOIN leave_types lt ON lt.id = lr.leave_type_id
      LEFT JOIN employees m ON m.id = COALESCE(lr.approver_id, e.reporting_to)
      LEFT JOIN users u ON u.id = lr.reviewed_by`;
    if (status === "all") {
      return q(`${base} ORDER BY lr.created_at DESC LIMIT 300`);
    }
    return q(`${base} WHERE lr.status=? ORDER BY lr.created_at DESC LIMIT 300`, [status]);
  });

export const getLeaveBalances = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ year: z.number().optional(), employee_id: z.number().optional() }).optional().parse(d),
  )
  .handler(async ({ data }) => {
    const { requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    const { listBalancesDetailed } = await import("./leave-balance.server");
    await requireUser(["admin"]);
    await ensureHrTables();
    const year = data?.year ?? new Date().getFullYear();
    return listBalancesDetailed(year, data?.employee_id);
  });

export const getLeavePolicySettings = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("./auth.server");
  const { ensureHrTables } = await import("./schema.server");
  const { getLeavePolicy } = await import("./leave-balance.server");
  await requireUser(["admin"]);
  await ensureHrTables();
  return getLeavePolicy();
});

export const updateLeavePolicySettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      carry_over_enabled: z.boolean(),
      carry_over_max_days: z.number().min(0),
      encashment_day_divisor: z.number().int().min(1).max(365),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();
    await exec(
      `UPDATE leave_policy SET carry_over_enabled=?, carry_over_max_days=?, encashment_day_divisor=? WHERE id=1`,
      [data.carry_over_enabled ? 1 : 0, data.carry_over_max_days, data.encashment_day_divisor],
    );
    await logAudit("update", "leave_policy", 1, data as any);
    return { ok: true };
  });

export const setEmployeeLeaveEntitlement = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      employee_id: z.number(),
      leave_type_id: z.number(),
      annual_days: z.number().min(0).max(365),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();
    await exec(
      `INSERT INTO employee_leave_entitlements (employee_id, leave_type_id, annual_days)
       VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE annual_days=VALUES(annual_days)`,
      [data.employee_id, data.leave_type_id, data.annual_days],
    );
    await logAudit("entitlement", "leave", data.employee_id, data as any);
    return { ok: true, monthly_accrual: +(data.annual_days / 12).toFixed(2) };
  });

export const bulkSetLeaveEntitlement = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      leave_type_id: z.number(),
      annual_days: z.number().min(0).max(365),
      employee_ids: z.array(z.number()).optional(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();

    const [lt] = await q<{ id: number }>("SELECT id FROM leave_types WHERE id=? AND active=1", [data.leave_type_id]);
    if (!lt) throw new Error("Leave type not found");

    let ids = data.employee_ids ?? [];
    if (ids.length === 0) {
      const rows = await q<{ id: number }>("SELECT id FROM employees WHERE status <> 'terminated'");
      ids = rows.map((r) => r.id);
    } else {
      const placeholders = ids.map(() => "?").join(",");
      const valid = await q<{ id: number }>(
        `SELECT id FROM employees WHERE status <> 'terminated' AND id IN (${placeholders})`,
        ids,
      );
      ids = valid.map((r) => r.id);
    }
    if (ids.length === 0) throw new Error("No employees selected");

    for (const employeeId of ids) {
      await exec(
        `INSERT INTO employee_leave_entitlements (employee_id, leave_type_id, annual_days)
         VALUES (?,?,?)
         ON DUPLICATE KEY UPDATE annual_days=VALUES(annual_days)`,
        [employeeId, data.leave_type_id, data.annual_days],
      );
    }

    await logAudit("bulk_entitlement", "leave", data.leave_type_id, {
      annual_days: data.annual_days,
      employee_count: ids.length,
      employee_ids: ids,
    });
    return { ok: true, updated: ids.length };
  });

export const runMonthlyLeaveAccrual = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ period: z.string().regex(/^\d{4}-\d{2}$/) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    const { runMonthlyAccrual } = await import("./leave-balance.server");
    assertSameOrigin();
    const user = await requireUser(["admin"]);
    await ensureHrTables();
    const result = await runMonthlyAccrual(data.period, user.id);
    await logAudit("accrual", "leave", null, result as any);
    return result;
  });

export const runLeaveYearCarryOver = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ from_year: z.number().int().min(2020).max(2100) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    const { runCarryOver } = await import("./leave-balance.server");
    assertSameOrigin();
    const user = await requireUser(["admin"]);
    await ensureHrTables();
    const result = await runCarryOver(data.from_year, user.id);
    await logAudit("carry_over", "leave", null, result as any);
    return result;
  });

export const listLeaveEncashments = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({
      status: z.enum(["pending", "approved", "rejected", "paid", "all"]).optional(),
    }).optional().parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    await requireUser(["admin"]);
    await ensureHrTables();
    const status = data?.status ?? "all";
    const base = `
      SELECT er.*, e.full_name AS employee_name, lt.name AS leave_type_name
      FROM leave_encashment_requests er
      JOIN employees e ON e.id = er.employee_id
      JOIN leave_types lt ON lt.id = er.leave_type_id`;
    if (status === "all") {
      return q(`${base} ORDER BY er.created_at DESC LIMIT 200`);
    }
    return q(`${base} WHERE er.status=? ORDER BY er.created_at DESC LIMIT 200`, [status]);
  });

export const createLeaveEncashment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      employee_id: z.number().optional(),
      leave_type_id: z.number(),
      days: z.number().positive().max(365),
      year: z.number().int().optional(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    const {
      getOrCreateBalance, availableDays, getLeavePolicy, dailyRateFromSalary, ensureEntitlement,
    } = await import("./leave-balance.server");
    assertSameOrigin();
    const user = await requireUser();
    await ensureHrTables();

    const me = await resolveEmployeeForUser(user.id);
    const employeeId = data.employee_id ?? me?.id;
    if (!employeeId) throw new Error("No employee profile linked");
    if (user.role !== "admin" && (!me || me.id !== employeeId)) throw new Error("FORBIDDEN");

    const [lt] = await q<{ allow_encashment: number; name: string }>(
      "SELECT allow_encashment, name FROM leave_types WHERE id=?",
      [data.leave_type_id],
    );
    if (!lt || !Number(lt.allow_encashment)) {
      throw new Error("This leave type cannot be encashed");
    }

    const year = data.year ?? new Date().getFullYear();
    await ensureEntitlement(employeeId, data.leave_type_id);
    const bal = await getOrCreateBalance(employeeId, data.leave_type_id, year);
    const rem = availableDays(bal);
    if (data.days > rem + 0.001) {
      throw new Error(`Insufficient balance (${rem} available)`);
    }

    const [emp] = await q<{ salary: number }>("SELECT salary FROM employees WHERE id=?", [employeeId]);
    const policy = await getLeavePolicy();
    const daily = dailyRateFromSalary(Number(emp?.salary ?? 0), policy.encashment_day_divisor);
    const amount = +(data.days * daily).toFixed(2);

    const r = await exec(
      `INSERT INTO leave_encashment_requests
       (employee_id, leave_type_id, year, days, daily_rate, amount, status)
       VALUES (?,?,?,?,?,?,'pending')`,
      [employeeId, data.leave_type_id, year, data.days, daily, amount],
    );
    await logAudit("create", "leave_encashment", r.insertId, {
      employee_id: employeeId, days: data.days, amount,
    });
    return { id: r.insertId, amount, daily_rate: daily };
  });

export const reviewLeaveEncashment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number(),
      status: z.enum(["approved", "rejected"]),
      payroll_period: z.string().regex(/^\d{4}-\d{2}$/).optional(),
      review_notes: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    const { approveEncashment } = await import("./leave-balance.server");
    assertSameOrigin();
    const user = await requireUser(["admin"]);
    await ensureHrTables();

    if (data.status === "rejected") {
      await exec(
        `UPDATE leave_encashment_requests
         SET status='rejected', reviewed_by=?, reviewed_at=NOW(), review_notes=?
         WHERE id=? AND status='pending'`,
        [user.id, data.review_notes ?? null, data.id],
      );
      await logAudit("reject", "leave_encashment", data.id);
      return { ok: true };
    }

    const now = new Date();
    const period = data.payroll_period
      ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const result = await approveEncashment(data.id, user.id, period);
    await logAudit("approve", "leave_encashment", data.id, result as any);
    return result;
  });

async function resolveEmployeeForUser(userId: number) {
  const { q } = await import("./mysql.server");
  const [row] = await q<any>(
    `SELECT e.*, m.full_name AS manager_name
     FROM employees e
     LEFT JOIN employees m ON m.id = e.reporting_to
     WHERE e.user_id=? LIMIT 1`,
    [userId],
  );
  return row ?? null;
}

async function assertTreatmentAccess(
  user: { id: number; role: string },
  treatmentId: number,
): Promise<void> {
  const { q } = await import("./mysql.server");
  const [treatment] = await q<{ dentist_id: number | null; created_by_user_id: number | null }>(
    "SELECT dentist_id, created_by_user_id FROM treatments WHERE id=? LIMIT 1",
    [treatmentId],
  );
  if (!treatment) throw new Error("Treatment not found");
  if (user.role === "admin" || user.role === "receptionist") return;
  if (user.role === "dentist") {
    const me = await resolveEmployeeForUser(user.id);
    if (
      me &&
      (treatment.dentist_id === me.id || treatment.created_by_user_id === user.id)
    ) {
      return;
    }
  }
  throw new Error("FORBIDDEN");
}

const EMPLOYEE_PUBLIC_COLUMNS = `
  e.id, e.full_name, e.role, e.specialty, e.department, e.status, e.employee_no,
  e.hire_date, e.user_id, e.created_at,
  u.username AS login_username, u.role AS system_role, u.active AS login_active,
  m.full_name AS manager_name
`;

export const createLeaveRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      employee_id: z.number().optional(),
      leave_type_id: z.number(),
      start_date: z.string().min(1),
      end_date: z.string().min(1),
      reason: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    const user = await requireUser();
    await ensureHrTables();

    const me = await resolveEmployeeForUser(user.id);
    let employeeId = data.employee_id ?? me?.id;
    if (!employeeId) throw new Error("No employee profile linked to your account");

    // Non-admins can only request leave for themselves
    if (user.role !== "admin") {
      if (!me || me.id !== employeeId) throw new Error("FORBIDDEN");
    }

    const [emp] = await q<{ id: number; reporting_to: number | null }>(
      "SELECT id, reporting_to FROM employees WHERE id=?",
      [employeeId],
    );
    if (!emp) throw new Error("Employee not found");

    const days = leaveDaysInclusive(data.start_date, data.end_date);
    const approverId = emp.reporting_to ?? null;
    const r = await exec(
      `INSERT INTO leave_requests
       (employee_id, leave_type_id, start_date, end_date, days, reason, status, approver_id)
       VALUES (?,?,?,?,?,?, 'pending', ?)`,
      [employeeId, data.leave_type_id, data.start_date, data.end_date, days, nullIfEmpty(data.reason), approverId],
    );
    await logAudit("create", "leave_request", r.insertId, {
      employee_id: employeeId, days, approver_id: approverId,
    });
    return { id: r.insertId, days, approver_id: approverId };
  });

export const reviewLeaveRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number(),
      status: z.enum(["approved", "rejected", "cancelled"]),
      review_notes: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    const user = await requireUser();
    await ensureHrTables();

    const [row] = await q<{
      employee_id: number;
      leave_type_id: number;
      days: number;
      start_date: string;
      end_date: string;
      status: string;
      role: string;
      full_name: string;
      approver_id: number | null;
      reporting_to: number | null;
    }>(
      `SELECT lr.employee_id, lr.leave_type_id, lr.days, lr.start_date, lr.end_date, lr.status, lr.approver_id,
              e.role, e.full_name, e.reporting_to
       FROM leave_requests lr JOIN employees e ON e.id = lr.employee_id WHERE lr.id=?`,
      [data.id],
    );
    if (!row) throw new Error("Leave request not found");
    if (row.status !== "pending" && data.status !== "cancelled") {
      throw new Error("Only pending requests can be approved or rejected");
    }

    const me = await resolveEmployeeForUser(user.id);
    const assignedApprover = row.approver_id ?? row.reporting_to;
    const isLineManager = !!me && assignedApprover != null && me.id === assignedApprover;
    const isAdmin = user.role === "admin";
    const isSelfCancel = data.status === "cancelled" && me && me.id === row.employee_id;

    if (!isAdmin && !isLineManager && !isSelfCancel) {
      throw new Error("FORBIDDEN: Only the line manager or admin can review this request");
    }

    if (data.status === "approved") {
      const { applyLeaveUsage } = await import("./leave-balance.server");
      const year = Number(String(row.start_date).slice(0, 4));
      await applyLeaveUsage(row.employee_id, row.leave_type_id, year, Number(row.days), data.id);
    }

    await exec(
      `UPDATE leave_requests SET status=?, reviewed_by=?, reviewed_at=NOW(), review_notes=? WHERE id=?`,
      [data.status, user.id, nullIfEmpty(data.review_notes), data.id],
    );

    if (data.status === "approved") {
      const today = new Date().toISOString().slice(0, 10);
      if (today >= String(row.start_date).slice(0, 10) && today <= String(row.end_date).slice(0, 10)) {
        await exec("UPDATE employees SET status='on_leave' WHERE id=? AND status='active'", [row.employee_id]);
      }
      // Mark attendance as leave for the date range (best-effort)
      try {
        const start = new Date(String(row.start_date).slice(0, 10) + "T00:00:00");
        const end = new Date(String(row.end_date).slice(0, 10) + "T00:00:00");
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const day = d.toISOString().slice(0, 10);
          await exec(
            `INSERT INTO attendance (employee_id, work_date, status)
             VALUES (?,?,'leave')
             ON DUPLICATE KEY UPDATE status='leave'`,
            [row.employee_id, day],
          );
        }
      } catch { /* ignore */ }

      if (/dentist|doctor|طبيب|أسنان/i.test(row.role ?? "")) {
        try {
          await exec(
            `INSERT INTO doctor_leave (dentist_id, start_date, end_date, reason)
             VALUES (?,?,?,?)`,
            [row.employee_id, row.start_date, row.end_date, `HR leave #${data.id}`],
          );
        } catch { /* schedule tables may be missing */ }
      }
    }

    await logAudit("review", "leave_request", data.id, {
      status: data.status, by: user.id, as_manager: isLineManager,
    });
    return { ok: true };
  });

export const listAttendance = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ date: z.string().min(1) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    await requireUser(["admin"]);
    await ensureHrTables();
    return q(
      `SELECT e.id AS employee_id, e.full_name, e.role, e.department, e.status AS emp_status,
              a.id AS attendance_id, a.check_in, a.check_out, a.status, a.notes
       FROM employees e
       LEFT JOIN attendance a ON a.employee_id = e.id AND a.work_date = ?
       WHERE e.status <> 'terminated'
       ORDER BY e.full_name`,
      [data.date],
    );
  });

export const upsertAttendance = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      employee_id: z.number(),
      work_date: z.string().min(1),
      status: z.enum(["present", "absent", "late", "half_day", "holiday", "leave"]),
      check_in: z.string().optional().nullable(),
      check_out: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();
    await exec(
      `INSERT INTO attendance (employee_id, work_date, check_in, check_out, status, notes)
       VALUES (?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE check_in=VALUES(check_in), check_out=VALUES(check_out),
         status=VALUES(status), notes=VALUES(notes)`,
      [
        data.employee_id, data.work_date,
        nullIfEmpty(data.check_in), nullIfEmpty(data.check_out),
        data.status, nullIfEmpty(data.notes),
      ],
    );
    await logAudit("upsert", "attendance", data.employee_id, { date: data.work_date, status: data.status });
    return { ok: true };
  });

export const markAllPresent = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      work_date: z.string().min(1),
      check_in: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();
    const staff = await q<{ id: number }>(
      "SELECT id FROM employees WHERE status='active'",
    );
    const checkIn = nullIfEmpty(data.check_in) ?? "09:00";
    for (const s of staff) {
      await exec(
        `INSERT INTO attendance (employee_id, work_date, check_in, status)
         VALUES (?,?,?,'present')
         ON DUPLICATE KEY UPDATE check_in=IFNULL(check_in, VALUES(check_in)), status='present'`,
        [s.id, data.work_date, checkIn],
      );
    }
    return { ok: true, count: staff.length };
  });

export const listEmployeeDocuments = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ employee_id: z.number().optional() }).optional().parse(d),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    await requireUser(["admin"]);
    await ensureHrTables();
    if (data?.employee_id) {
      return q(
        `SELECT d.id, d.employee_id, d.doc_type, d.title, d.issue_date, d.expiry_date, d.notes,
                d.filename, d.mime, d.size_bytes, d.created_at, e.full_name AS employee_name,
                (d.data IS NOT NULL) AS has_file
         FROM employee_documents d
         JOIN employees e ON e.id = d.employee_id
         WHERE d.employee_id=?
         ORDER BY d.created_at DESC`,
        [data.employee_id],
      );
    }
    return q(
      `SELECT d.id, d.employee_id, d.doc_type, d.title, d.issue_date, d.expiry_date, d.notes,
              d.filename, d.mime, d.size_bytes, d.created_at, e.full_name AS employee_name,
              (d.data IS NOT NULL) AS has_file
       FROM employee_documents d
       JOIN employees e ON e.id = d.employee_id
       ORDER BY COALESCE(d.expiry_date, '9999-12-31') ASC, d.created_at DESC
       LIMIT 400`,
    );
  });

export const createEmployeeDocument = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      employee_id: z.number(),
      doc_type: z.string().min(1),
      title: z.string().min(1),
      issue_date: z.string().optional().nullable(),
      expiry_date: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
      filename: z.string().optional().nullable(),
      mime: z.string().optional().nullable(),
      /** Base64 file payload (optional, max ~4MB decoded). */
      file_base64: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();

    let buf: Buffer | null = null;
    let size = 0;
    let storedMime = data.mime ?? null;
    if (data.file_base64) {
      const raw = data.file_base64.includes(",")
        ? data.file_base64.split(",").pop()!
        : data.file_base64;
      buf = Buffer.from(raw, "base64");
      size = buf.length;
      if (size > 4 * 1024 * 1024) throw new Error("File too large (max 4MB)");
      const { assertAllowedHrDocMime } = await import("./upload-policy");
      storedMime = assertAllowedHrDocMime(data.mime);
    }

    const r = await exec(
      `INSERT INTO employee_documents
       (employee_id, doc_type, title, issue_date, expiry_date, notes, filename, mime, size_bytes, data)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        data.employee_id, data.doc_type, data.title,
        nullIfEmpty(data.issue_date), nullIfEmpty(data.expiry_date), nullIfEmpty(data.notes),
        nullIfEmpty(data.filename), storedMime, size, buf,
      ],
    );
    await logAudit("create", "employee_document", r.insertId, {
      employee_id: data.employee_id, doc_type: data.doc_type,
    });
    return { id: r.insertId };
  });

export const deleteEmployeeDocument = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM employee_documents WHERE id=?", [data.id]);
    await logAudit("delete", "employee_document", data.id);
    return { ok: true };
  });

export const getEmployeeDocumentFile = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser, logAudit } = await import("./auth.server");
    const user = await requireUser();
    const [row] = await q<{
      filename: string | null; mime: string | null; data: Buffer | null; employee_id: number;
    }>(
      "SELECT filename, mime, data, employee_id FROM employee_documents WHERE id=?",
      [data.id],
    );
    if (!row?.data) throw new Error("File not found");
    if (user.role !== "admin") {
      const me = await resolveEmployeeForUser(user.id);
      if (!me || me.id !== row.employee_id) throw new Error("FORBIDDEN");
    }
    await logAudit("download", "employee_document", data.id, { employee_id: row.employee_id });
    return {
      filename: row.filename ?? "document",
      mime: row.mime ?? "application/octet-stream",
      base64: Buffer.from(row.data).toString("base64"),
    };
  });

// ---------- Employee self-service HR portal ----------
export const getMyHrPortal = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureHrTables } = await import("./schema.server");
  const user = await requireUser();
  await ensureHrTables();
  const me = await resolveEmployeeForUser(user.id);
  if (!me) {
    return {
      linked: false as const,
      employee: null,
      balances: [],
      leave_requests: [],
      encashments: [],
      attendance: [],
      documents: [],
      pending_approvals: [],
      direct_reports: [],
    };
  }

  const year = new Date().getFullYear();
  const { listBalancesDetailed } = await import("./leave-balance.server");
  const balances = await listBalancesDetailed(year, me.id);

  const leave_requests = await q(
    `SELECT lr.*, lt.name AS leave_type_name, m.full_name AS approver_name
     FROM leave_requests lr
     JOIN leave_types lt ON lt.id = lr.leave_type_id
     LEFT JOIN employees m ON m.id = COALESCE(lr.approver_id, ?)
     WHERE lr.employee_id=?
     ORDER BY lr.created_at DESC
     LIMIT 50`,
    [me.reporting_to, me.id],
  );

  const encashments = await q(
    `SELECT er.*, lt.name AS leave_type_name
     FROM leave_encashment_requests er
     JOIN leave_types lt ON lt.id = er.leave_type_id
     WHERE er.employee_id=?
     ORDER BY er.created_at DESC
     LIMIT 30`,
    [me.id],
  );

  const attendance = await q(
    `SELECT * FROM attendance WHERE employee_id=? ORDER BY work_date DESC LIMIT 60`,
    [me.id],
  );

  const documents = await q(
    `SELECT id, employee_id, doc_type, title, issue_date, expiry_date, notes,
            filename, mime, size_bytes, created_at, (data IS NOT NULL) AS has_file
     FROM employee_documents WHERE employee_id=? ORDER BY created_at DESC`,
    [me.id],
  );

  const pending_approvals = await q(
    `SELECT lr.*, e.full_name AS employee_name, lt.name AS leave_type_name
     FROM leave_requests lr
     JOIN employees e ON e.id = lr.employee_id
     JOIN leave_types lt ON lt.id = lr.leave_type_id
     WHERE lr.status='pending'
       AND (lr.approver_id=? OR (lr.approver_id IS NULL AND e.reporting_to=?))
     ORDER BY lr.created_at ASC`,
    [me.id, me.id],
  );

  const direct_reports = await q(
    `SELECT id, full_name, role, department, status FROM employees WHERE reporting_to=? ORDER BY full_name`,
    [me.id],
  );

  return {
    linked: true as const,
    employee: me,
    balances,
    leave_requests,
    encashments,
    attendance,
    documents,
    pending_approvals,
    direct_reports,
  };
});

const myProfileSchema = z.object({
  full_name: z.string().min(1),
  email: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  nationality: z.string().optional().nullable(),
  emirates_id: z.string().optional().nullable(),
  doh_license_no: z.string().optional().nullable(),
  passport_no: z.string().optional().nullable(),
  passport_expiry: z.string().optional().nullable(),
  visa_no: z.string().optional().nullable(),
  visa_expiry: z.string().optional().nullable(),
  bank_name: z.string().optional().nullable(),
  bank_iban: z.string().optional().nullable(),
  dob: z.string().optional().nullable(),
  gender: z.enum(["male", "female", "other"]).optional().nullable(),
  emergency_contact_name: z.string().optional().nullable(),
  emergency_contact_phone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  specialty: z.string().optional().nullable(),
  work_location: z.string().optional().nullable(),
});

export const updateMyHrProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => myProfileSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    const user = await requireUser();
    await ensureHrTables();
    const me = await resolveEmployeeForUser(user.id);
    if (!me) throw new Error("No employee profile linked to your account");

    await exec(
      `UPDATE employees SET
         full_name=?, email=?, phone=?, address=?, nationality=?, emirates_id=?, doh_license_no=?,
         passport_no=?, passport_expiry=?, visa_no=?, visa_expiry=?, bank_name=?, bank_iban=?,
         dob=?, gender=?, emergency_contact_name=?, emergency_contact_phone=?, notes=?,
         specialty=?, work_location=?
       WHERE id=?`,
      [
        data.full_name,
        nullIfEmpty(data.email), nullIfEmpty(data.phone), nullIfEmpty(data.address),
        nullIfEmpty(data.nationality), nullIfEmpty(data.emirates_id), nullIfEmpty(data.doh_license_no),
        nullIfEmpty(data.passport_no), nullIfEmpty(data.passport_expiry),
        nullIfEmpty(data.visa_no), nullIfEmpty(data.visa_expiry),
        nullIfEmpty(data.bank_name), nullIfEmpty(data.bank_iban),
        nullIfEmpty(data.dob), data.gender ?? "other",
        nullIfEmpty(data.emergency_contact_name), nullIfEmpty(data.emergency_contact_phone),
        nullIfEmpty(data.notes), nullIfEmpty(data.specialty), nullIfEmpty(data.work_location),
        me.id,
      ],
    );
    await logAudit("self_update", "employee", me.id);
    return { ok: true, id: me.id };
  });

export const createMyDocument = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      doc_type: z.string().min(1),
      title: z.string().min(1),
      issue_date: z.string().optional().nullable(),
      expiry_date: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
      filename: z.string().optional().nullable(),
      mime: z.string().optional().nullable(),
      file_base64: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    const user = await requireUser();
    await ensureHrTables();
    const me = await resolveEmployeeForUser(user.id);
    if (!me) throw new Error("No employee profile linked to your account");

    let buf: Buffer | null = null;
    let size = 0;
    let storedMime = data.mime ?? null;
    if (data.file_base64) {
      const raw = data.file_base64.includes(",")
        ? data.file_base64.split(",").pop()!
        : data.file_base64;
      buf = Buffer.from(raw, "base64");
      size = buf.length;
      if (size > 4 * 1024 * 1024) throw new Error("File too large (max 4MB)");
      const { assertAllowedHrDocMime } = await import("./upload-policy");
      storedMime = assertAllowedHrDocMime(data.mime);
    }

    const r = await exec(
      `INSERT INTO employee_documents
       (employee_id, doc_type, title, issue_date, expiry_date, notes, filename, mime, size_bytes, data)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [
        me.id, data.doc_type, data.title,
        nullIfEmpty(data.issue_date), nullIfEmpty(data.expiry_date), nullIfEmpty(data.notes),
        nullIfEmpty(data.filename), storedMime, size, buf,
      ],
    );
    await logAudit("create", "employee_document", r.insertId, { employee_id: me.id, via: "self" });
    return { id: r.insertId };
  });

export const setEmployeeLineManager = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      employee_id: z.number(),
      reporting_to: z.number().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureHrTables();

    if (data.reporting_to != null) {
      if (data.reporting_to === data.employee_id) {
        throw new Error("Employee cannot report to themselves");
      }
      const [mgr] = await q<{ id: number; reporting_to: number | null }>(
        "SELECT id, reporting_to FROM employees WHERE id=?",
        [data.reporting_to],
      );
      if (!mgr) throw new Error("Manager not found");
      // Prevent simple cycles (A→B→A)
      let cursor: number | null = mgr.reporting_to;
      const seen = new Set<number>([data.employee_id, data.reporting_to]);
      while (cursor) {
        if (seen.has(cursor)) throw new Error("This assignment would create a reporting cycle");
        seen.add(cursor);
        const [next] = await q<{ reporting_to: number | null }>(
          "SELECT reporting_to FROM employees WHERE id=?",
          [cursor],
        );
        cursor = next?.reporting_to ?? null;
      }
    }

    await exec("UPDATE employees SET reporting_to=? WHERE id=?", [
      data.reporting_to, data.employee_id,
    ]);
    await logAudit("org_update", "employee", data.employee_id, {
      reporting_to: data.reporting_to,
    });
    return { ok: true };
  });

export const getOrgStructure = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureHrTables } = await import("./schema.server");
  await requireUser(["admin"]);
  await ensureHrTables();
  const rows = await q<{
    id: number; full_name: string; role: string; department: string | null;
    status: string; reporting_to: number | null; employee_no: string | null;
  }>(
    `SELECT id, full_name, role, department, status, reporting_to, employee_no
     FROM employees
     WHERE status <> 'terminated'
     ORDER BY full_name`,
  );
  return rows;
});

// ---------- Doctor schedules & leave ----------
const scheduleDaySchema = z.object({
  dentist_id: z.number(),
  day_of_week: z.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  active: z.boolean().optional().default(true),
});

const leaveSchema = z.object({
  dentist_id: z.number(),
  start_date: z.string().min(8),
  end_date: z.string().min(8),
  reason: z.string().optional().nullable(),
});

function normTime(t: string) {
  return t.length === 5 ? `${t}:00` : t;
}

export const listDoctorSchedules = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { ensureDoctorScheduleTables } = await import("./schema.server");
  await requireUserSoft();
  await ensureDoctorScheduleTables();
  return q(
    `SELECT s.*, e.full_name AS dentist_name
     FROM doctor_schedules s
     JOIN employees e ON e.id = s.dentist_id
     ORDER BY s.dentist_id, s.day_of_week`,
  );
});

export const upsertDoctorSchedule = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => scheduleDaySchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDoctorScheduleTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist"]);
    await ensureDoctorScheduleTables();
    const start = normTime(data.start_time);
    const end = normTime(data.end_time);
    if (start >= end) throw new Error("End time must be after start time");
    await exec(
      `INSERT INTO doctor_schedules (dentist_id, day_of_week, start_time, end_time, active)
       VALUES (?,?,?,?,?)
       ON DUPLICATE KEY UPDATE start_time=VALUES(start_time), end_time=VALUES(end_time), active=VALUES(active)`,
      [data.dentist_id, data.day_of_week, start, end, data.active ? 1 : 0],
    );
    await logAudit("upsert", "doctor_schedule", data.dentist_id, {
      day_of_week: data.day_of_week, start_time: start, end_time: end, active: data.active,
    });
    return { ok: true };
  });

export const deleteDoctorSchedule = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    dentist_id: z.number(),
    day_of_week: z.number().int().min(0).max(6),
  }).parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDoctorScheduleTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist"]);
    await ensureDoctorScheduleTables();
    await exec(
      "DELETE FROM doctor_schedules WHERE dentist_id=? AND day_of_week=?",
      [data.dentist_id, data.day_of_week],
    );
    await logAudit("delete", "doctor_schedule", data.dentist_id, { day_of_week: data.day_of_week });
    return { ok: true };
  });

export const setDoctorWeekSchedule = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    dentist_id: z.number(),
    days: z.array(z.object({
      day_of_week: z.number().int().min(0).max(6),
      start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
      active: z.boolean().optional().default(true),
    })),
  }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDoctorScheduleTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist"]);
    await ensureDoctorScheduleTables();
    await exec("DELETE FROM doctor_schedules WHERE dentist_id=?", [data.dentist_id]);
    for (const day of data.days) {
      if (!day.active) continue;
      const start = normTime(day.start_time);
      const end = normTime(day.end_time);
      if (start >= end) continue;
      await exec(
        `INSERT INTO doctor_schedules (dentist_id, day_of_week, start_time, end_time, active)
         VALUES (?,?,?,?,1)`,
        [data.dentist_id, day.day_of_week, start, end],
      );
    }
    await logAudit("replace", "doctor_schedule", data.dentist_id, { days: data.days.length });
    return { ok: true };
  });

export const listDoctorLeave = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { ensureDoctorScheduleTables } = await import("./schema.server");
  await requireUserSoft();
  await ensureDoctorScheduleTables();
  return q(
    `SELECT l.*, e.full_name AS dentist_name
     FROM doctor_leave l
     JOIN employees e ON e.id = l.dentist_id
     ORDER BY l.start_date DESC, l.id DESC
     LIMIT 500`,
  );
});

export const createDoctorLeave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => leaveSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDoctorScheduleTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist"]);
    await ensureDoctorScheduleTables();
    if (data.end_date < data.start_date) throw new Error("End date must be on or after start date");
    const r = await exec(
      `INSERT INTO doctor_leave (dentist_id, start_date, end_date, reason) VALUES (?,?,?,?)`,
      [data.dentist_id, data.start_date.slice(0, 10), data.end_date.slice(0, 10), data.reason ?? null],
    );
    await logAudit("create", "doctor_leave", r.insertId, {
      dentist_id: data.dentist_id, start_date: data.start_date, end_date: data.end_date,
    });
    return { id: r.insertId };
  });

export const deleteDoctorLeave = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { ensureDoctorScheduleTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist"]);
    await ensureDoctorScheduleTables();
    await exec("DELETE FROM doctor_leave WHERE id=?", [data.id]);
    await logAudit("delete", "doctor_leave", data.id, {});
    return { ok: true };
  });

async function requireUserSoft() {
  const { requireUser } = await import("./auth.server");
  await requireUser();
}

// ---------- Invoices ----------
const invoiceSchema = z.object({
  patient_id: z.number(),
  issue_date: z.string(),
  items: z.array(z.object({
    description: z.string(),
    qty: z.number().default(1),
    unit_price: z.number().default(0),
  })).min(1),
  vat_rate: z.number().default(5),
  notes: z.string().optional().nullable(),
});

export const listInvoices = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser(["admin", "accountant", "receptionist"]);
  return q(
    `SELECT i.*, p.full_name AS patient_name FROM invoices i
     JOIN patients p ON p.id=i.patient_id ORDER BY issue_date DESC, i.id DESC LIMIT 200`,
  );
});

export const createInvoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => invoiceSchema.parse(d))
  .handler(async ({ data }) => {
    const { getPool } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant", "receptionist"]);
    const subtotal = data.items.reduce((s, it) => s + it.qty * it.unit_price, 0);
    const vat = +(subtotal * (data.vat_rate / 100)).toFixed(2);
    const total = +(subtotal + vat).toFixed(2);
    const invoiceNo = "INV-" + Date.now().toString().slice(-8);
    const conn = await getPool().getConnection();
    try {
      await conn.beginTransaction();
      const [ins]: any = await conn.execute(
        `INSERT INTO invoices (patient_id, invoice_no, issue_date, subtotal, vat, total, paid, status, notes)
         VALUES (?,?,?,?,?,?,?, 'issued', ?)`,
        [data.patient_id, invoiceNo, data.issue_date, subtotal, vat, total, 0, data.notes ?? null],
      );
      const invoiceId = ins.insertId;
      for (const it of data.items) {
        await conn.execute(
          `INSERT INTO invoice_items (invoice_id, description, qty, unit_price, line_total)
           VALUES (?,?,?,?,?)`,
          [invoiceId, it.description, it.qty, it.unit_price, +(it.qty * it.unit_price).toFixed(2)],
        );
      }
      await conn.commit();
      await logAudit("create", "invoice", invoiceId, { invoice_no: invoiceNo, total });
      return { id: invoiceId, invoice_no: invoiceNo, total };
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
  });

export const recordPayment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number(),
      amount: z.number().positive(),
      method: z.enum(["cash", "card", "transfer", "insurance", "other"]).optional(),
      reference: z.string().optional().nullable(),
      paid_at: z.string().optional().nullable(),
      notes: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    const { applyInvoicePayment } = await import("./payments.server");
    assertSameOrigin();
    const user = await requireUser(["admin", "accountant", "receptionist"]);
    const result = await applyInvoicePayment({
      invoiceId: data.id,
      amount: data.amount,
      method: data.method ?? "cash",
      source: "manual",
      reference: data.reference,
      paidAt: data.paid_at,
      notes: data.notes,
      userId: user.id,
    });
    await logAudit("payment", "invoice", data.id, {
      amount: result.paid,
      status: result.status,
      method: data.method ?? "cash",
    });
    return { ok: true, status: result.status, amount: result.paid };
  });

export const getInvoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "accountant", "receptionist"]);

    const [invoice] = await q<any>(
      `SELECT i.*, p.full_name AS patient_name, p.full_name_ar, p.file_no, p.phone, p.email,
              p.address, p.emirates_id, p.insurance_provider, p.insurance_no
       FROM invoices i
       JOIN patients p ON p.id = i.patient_id
       WHERE i.id = ? LIMIT 1`,
      [data.id],
    );
    if (!invoice) return null;

    const items = await q<any>(
      `SELECT ii.*, t.procedure_name, t.tooth_no, t.status AS treatment_status, t.performed_on
       FROM invoice_items ii
       LEFT JOIN treatments t ON t.id = ii.treatment_id
       WHERE ii.invoice_id = ?
       ORDER BY ii.id`,
      [data.id],
    );

    const claims = await q<any>(
      `SELECT id, claim_no, provider, service_date, amount_claimed, amount_approved, status
       FROM insurance_claims
       WHERE invoice_id = ?
       ORDER BY id DESC`,
      [data.id],
    );

    const audit = await q<any>(
      `SELECT id, action, username, meta, created_at
       FROM audit_logs
       WHERE entity = 'invoice' AND entity_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [String(data.id)],
    );

    const { ensurePaymentsTable } = await import("./payments.server");
    await ensurePaymentsTable();
    const payments = await q<any>(
      `SELECT p.*, u.full_name AS created_by_name
       FROM invoice_payments p
       LEFT JOIN users u ON u.id = p.created_by_user_id
       WHERE p.invoice_id=?
       ORDER BY p.paid_at DESC, p.id DESC`,
      [data.id],
    );

    return { invoice, items, claims, audit, payments };
  });

// ---------- Inventory / Suppliers ----------
const supplierSchema = z.object({
  name: z.string().min(1),
  contact_person: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  trn: z.string().optional().nullable(),
});

export const listSuppliers = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser(["admin", "inventory"]);
  return q("SELECT * FROM suppliers ORDER BY name");
});

export const searchSuppliers = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    q: z.string().optional().nullable(),
    page: z.number().int().min(1).default(1),
    page_size: z.number().int().min(1).max(100).default(30),
  }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "inventory"]);
    const pageSize = data.page_size;
    const offset = (data.page - 1) * pageSize;
    const search = data.q?.trim() ? `%${data.q.trim()}%` : null;
    const where = search
      ? `WHERE s.name LIKE ? OR s.contact_person LIKE ? OR s.phone LIKE ? OR s.email LIKE ? OR s.trn LIKE ? OR s.address LIKE ?`
      : "";
    const params = search ? [search, search, search, search, search, search] : [];
    const [countRow] = await q<{ c: number }>(
      `SELECT COUNT(*) as c FROM suppliers s ${where}`,
      params,
    );
    const rows = await q(
      `SELECT s.*,
        (SELECT COUNT(*) FROM inventory_items i WHERE i.supplier_id = s.id) AS item_count,
        (SELECT COALESCE(SUM(i.quantity * i.cost), 0) FROM inventory_items i WHERE i.supplier_id = s.id) AS inventory_value
       FROM suppliers s ${where}
       ORDER BY s.name
       LIMIT ${pageSize} OFFSET ${offset}`,
      params,
    );
    const [statsRow] = await q<{ total: number; with_trn: number; linked_items: number }>(
      `SELECT
         (SELECT COUNT(*) FROM suppliers) AS total,
         (SELECT COUNT(*) FROM suppliers WHERE trn IS NOT NULL AND trn <> '') AS with_trn,
         (SELECT COUNT(*) FROM inventory_items WHERE supplier_id IS NOT NULL) AS linked_items`,
    );
    return {
      rows,
      total: Number(countRow?.c ?? 0),
      page: data.page,
      page_size: pageSize,
      stats: {
        total: Number(statsRow?.total ?? 0),
        with_trn: Number(statsRow?.with_trn ?? 0),
        linked_items: Number(statsRow?.linked_items ?? 0),
      },
    };
  });

export const getSupplierDetails = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "inventory"]);
    const [supplier] = await q("SELECT * FROM suppliers WHERE id=?", [data.id]);
    if (!supplier) throw new Error("Supplier not found");
    const items = await q(
      `SELECT id, sku, name, category, quantity, reorder_level, cost, unit, expiry_date
       FROM inventory_items WHERE supplier_id=? ORDER BY name`,
      [data.id],
    );
    return { supplier, items };
  });

export const createSupplier = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => supplierSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    const r = await exec(
      `INSERT INTO suppliers (name, contact_person, phone, email, address, trn) VALUES (?,?,?,?,?,?)`,
      [data.name, data.contact_person ?? null, data.phone ?? null, data.email ?? null, data.address ?? null, data.trn ?? null],
    );
    return { id: r.insertId };
  });

export const updateSupplier = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => supplierSchema.extend({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    await exec(
      `UPDATE suppliers SET name=?, contact_person=?, phone=?, email=?, address=?, trn=? WHERE id=?`,
      [data.name, data.contact_person ?? null, data.phone ?? null, data.email ?? null, data.address ?? null, data.trn ?? null, data.id],
    );
    return { ok: true };
  });

export const deleteSupplier = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    const [row] = await q<{ c: number }>(
      "SELECT COUNT(*) AS c FROM inventory_items WHERE supplier_id=?", [data.id],
    );
    const itemCount = Number(row?.c ?? 0);
    await exec("DELETE FROM suppliers WHERE id=?", [data.id]);
    return { ok: true, unlinked_items: itemCount };
  });

export const listInventory = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureInventoryOpsTables } = await import("./inventory-ops.server");
  await requireUser(["admin", "inventory", "dentist"]);
  await ensureInventoryOpsTables();
  return q(
    `SELECT i.*, s.name AS supplier_name FROM inventory_items i
     LEFT JOIN suppliers s ON s.id=i.supplier_id ORDER BY i.name`,
  );
});

export const createInventoryItem = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    sku: z.string().optional().nullable(),
    name: z.string().min(1),
    category: z.string().optional().nullable(),
    unit: z.string().default("pcs"),
    quantity: z.number().default(0),
    reorder_level: z.number().default(0),
    cost: z.number().default(0),
    supplier_id: z.number().optional().nullable(),
    expiry_date: z.string().optional().nullable(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    const sku = data.sku || "SKU" + Date.now().toString().slice(-6);
    const r = await exec(
      `INSERT INTO inventory_items (sku, name, category, unit, quantity, reorder_level, cost, supplier_id, expiry_date)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [sku, data.name, data.category ?? null, data.unit, data.quantity,
       data.reorder_level, data.cost, data.supplier_id ?? null, data.expiry_date || null],
    );
    return { id: r.insertId };
  });

export const updateInventoryItem = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    id: z.number(),
    sku: z.string().optional().nullable(),
    name: z.string().min(1),
    category: z.string().optional().nullable(),
    unit: z.string().default("pcs"),
    reorder_level: z.number().default(0),
    cost: z.number().default(0),
    supplier_id: z.number().optional().nullable(),
    expiry_date: z.string().optional().nullable(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    await exec(
      `UPDATE inventory_items SET sku=?, name=?, category=?, unit=?, reorder_level=?, cost=?, supplier_id=?, expiry_date=?
       WHERE id=?`,
      [
        data.sku || null, data.name, data.category ?? null, data.unit,
        data.reorder_level, data.cost, data.supplier_id ?? null, data.expiry_date || null,
        data.id,
      ],
    );
    return { ok: true };
  });

export const deleteInventoryItem = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    await exec("DELETE FROM inventory_items WHERE id = ?", [data.id]);
    return { ok: true };
  });

export const adjustStock = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    id: z.number(),
    delta: z.number().optional(),
    quantity: z.number().optional(),
    note: z.string().optional().nullable(),
  }).refine((v) => v.delta !== undefined || v.quantity !== undefined, {
    message: "Provide delta or quantity",
  }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureInventoryOpsTables, logStockMovement } = await import("./inventory-ops.server");
    assertSameOrigin();
    await requireUser(["admin", "inventory"]);
    await ensureInventoryOpsTables();
    const [before] = await q<{ quantity: number }>("SELECT quantity FROM inventory_items WHERE id=?", [data.id]);
    let delta = 0;
    if (data.quantity !== undefined) {
      await exec("UPDATE inventory_items SET quantity = GREATEST(0, ?) WHERE id = ?", [data.quantity, data.id]);
      delta = Number(data.quantity) - Number(before?.quantity ?? 0);
    } else {
      await exec("UPDATE inventory_items SET quantity = GREATEST(0, quantity + ?) WHERE id = ?", [data.delta, data.id]);
      delta = Number(data.delta ?? 0);
    }
    await logStockMovement({
      inventory_item_id: data.id,
      movement_type: "adjustment",
      quantity_delta: data.quantity !== undefined ? delta : delta,
      reference_type: "inventory_item",
      reference_id: data.id,
      note: data.note ?? null,
    });
    await logAudit("adjust_stock", "inventory_item", data.id, { delta: data.delta, quantity: data.quantity, note: data.note });
    return { ok: true };
  });

// ---------- Payroll ----------
export const listPayroll = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureHrTables } = await import("./schema.server");
  await requireUser(["admin", "accountant"]);
  await ensureHrTables();
  return q(
    `SELECT p.*, e.full_name AS employee_name, e.role
     FROM payroll p JOIN employees e ON e.id=p.employee_id
     ORDER BY p.period DESC, e.full_name`,
  );
});

export const generatePayroll = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ period: z.string().regex(/^\d{4}-\d{2}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { q, exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    const { ensureHrTables } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant"]);
    await ensureHrTables();
    const emps = await q<{ id: number; salary: number }>(
      "SELECT id, salary FROM employees WHERE status='active'",
    );
    let created = 0;
    for (const e of emps) {
      const basic = Number(e.salary) || 0;
      const allowances = +(basic * 0.1).toFixed(2);
      const deductions = +(basic * 0.05).toFixed(2);
      // Include already-approved encashments for this period
      const [enc] = await q<{ total: number }>(
        `SELECT COALESCE(SUM(amount),0) AS total FROM leave_encashment_requests
         WHERE employee_id=? AND payroll_period=? AND status IN ('approved','paid')`,
        [e.id, data.period],
      );
      const leaveEnc = Number(enc?.total ?? 0);
      const net = +(basic + allowances + leaveEnc - deductions).toFixed(2);
      try {
        await exec(
          `INSERT INTO payroll (employee_id, period, basic, allowances, leave_encashment, deductions, net, status)
           VALUES (?,?,?,?,?,?,?, 'draft')`,
          [e.id, data.period, basic, allowances, leaveEnc, deductions, net],
        );
        created++;
      } catch { /* duplicate key -> already generated */ }
    }
    await logAudit("generate", "payroll", null, { period: data.period, created });
    return { created, period: data.period };
  });

export const markPayrollPaid = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { assertSameOrigin, requireUser, logAudit } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant"]);
    await exec("UPDATE payroll SET status='paid', paid_on=CURDATE() WHERE id=?", [data.id]);
    await logAudit("mark_paid", "payroll", data.id);
    return { ok: true };
  });

// ============================================================
// AUTH — see ./functions/auth.functions.ts
// ============================================================
export {
  login,
  logout,
  currentUser,
  listUsers,
  createUser,
  setUserActive,
  updateUserRole,
  resetUserPassword,
  listRolePageAccess,
  setRolePageAccess,
  getMyPageAccess,
} from "./functions/auth.functions";

// ============================================================
// TREATMENTS (Treatment planning + tooth chart)
// ============================================================
const TOOTH_SURFACES = [
  "occlusal", "buccal", "lingual", "mesial", "distal",
  "crown", "root", "whole",
] as const;

const treatmentSchema = z.object({
  patient_id: z.number(),
  dentist_id: z.number().optional().nullable(),
  appointment_id: z.number().optional().nullable(),
  plan_id: z.number().optional().nullable(),
  diagnosis_id: z.number().optional().nullable(),
  procedure_id: z.number().optional().nullable(),
  tooth_no: z.string().optional().nullable(),
  tooth_surface: z.enum(TOOTH_SURFACES).optional().nullable(),
  /** Comma-separated anatomical part ids (e.g. "root_palatal", "cusp_mesiobuccal"). */
  tooth_parts: z.string().max(255).optional().nullable(),
  procedure_name: z.string().min(1),
  diagnosis: z.string().optional().nullable(),
  materials: z.string().optional().nullable(),
  treatment_notes: z.string().optional().nullable(),
  follow_up_plan: z.string().optional().nullable(),
  price: z.number().default(0),
  estimated_price: z.number().optional().nullable(),
  duration_min: z.number().optional().nullable(),
  phase: z.enum(["diagnosis", "consent", "execution", "follow_up"]).default("execution"),
  consent_status: z.enum(["pending", "accepted", "rejected", "waived"]).optional(),
  dentition: z.enum(["permanent", "primary"]).default("permanent"),
  status: z.enum(["planned", "in_progress", "completed", "cancelled"]).default("planned"),
  performed_on: z.string().optional().nullable(),
});

/** Normalize client datetime (datetime-local / ISO) to MySQL DATETIME, defaulting to now. */
function normalizePerformedOn(value: string | null | undefined): string {
  const raw = (value ?? "").trim();
  const pad = (n: number) => String(n).padStart(2, "0");
  const nowMysql = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };
  if (!raw) return nowMysql();

  // datetime-local: YYYY-MM-DDTHH:mm(+optional :ss)
  const localMatch = raw.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/);
  if (localMatch) {
    return `${localMatch[1]} ${localMatch[2]}:${localMatch[3] ?? "00"}`;
  }
  // Date only
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw} 00:00:00`;
  return nowMysql();
}

export const listTreatments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ patient_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    await requireUser();
    await ensureTreatmentColumns();
    return q(
      `SELECT t.*, e.full_name AS dentist_name,
              a.scheduled_at AS appointment_at, a.status AS appointment_status,
              tp.name AS plan_name, tp.status AS plan_status,
              (SELECT COUNT(*) FROM treatment_files tf WHERE tf.treatment_id = t.id) AS attachment_count,
              EXISTS(SELECT 1 FROM invoice_items ii WHERE ii.treatment_id = t.id) AS is_invoiced,
              EXISTS(SELECT 1 FROM claim_treatments ct WHERE ct.treatment_id = t.id) AS is_on_claim
       FROM treatments t
       LEFT JOIN employees e ON e.id=t.dentist_id
       LEFT JOIN appointments a ON a.id=t.appointment_id
       LEFT JOIN treatment_plans tp ON tp.id=t.plan_id
       WHERE t.patient_id=?
       ORDER BY t.sort_order ASC, COALESCE(t.performed_on, t.created_at) DESC, t.id DESC`,
      [data.patient_id],
    );
  });

export const createTreatment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => treatmentSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    const user = await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    const performedOn = normalizePerformedOn(data.performed_on);
    const [maxRow] = await q<{ m: number | null }>(
      "SELECT MAX(sort_order) AS m FROM treatments WHERE patient_id=?",
      [data.patient_id],
    );
    const sortOrder = Number(maxRow?.m ?? -1) + 1;
    const r = await exec(
      `INSERT INTO treatments
         (patient_id, dentist_id, appointment_id, plan_id, diagnosis_id, procedure_id,
          tooth_no, tooth_surface, tooth_parts, procedure_name, diagnosis, materials,
          treatment_notes, follow_up_plan, price, estimated_price, duration_min, phase,
          consent_status, dentition, status, performed_on, sort_order, created_by_user_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        data.patient_id,
        data.dentist_id ?? null,
        data.appointment_id ?? null,
        data.plan_id ?? null,
        data.diagnosis_id ?? null,
        data.procedure_id ?? null,
        data.tooth_no ?? null,
        data.tooth_surface ?? null,
        data.tooth_parts ?? null,
        data.procedure_name,
        data.diagnosis ?? null,
        data.materials ?? null,
        data.treatment_notes ?? null,
        data.follow_up_plan ?? null,
        data.price,
        data.estimated_price ?? data.price,
        data.duration_min ?? null,
        data.phase ?? "execution",
        data.consent_status ?? "pending",
        data.dentition ?? "permanent",
        data.status,
        performedOn,
        sortOrder,
        user.id,
      ],
    );
    if (data.status === "completed") {
      const { deductInventoryForTreatment } = await import("./treatments.advanced.functions");
      await deductInventoryForTreatment(r.insertId);
    }
    await logAudit("create", "treatment", r.insertId, {
      patient_id: data.patient_id,
      tooth: data.tooth_no,
      surface: data.tooth_surface,
      parts: data.tooth_parts,
      procedure: data.procedure_name,
      appointment_id: data.appointment_id,
      diagnosis_id: data.diagnosis_id,
      procedure_id: data.procedure_id,
    });
    return { id: r.insertId };
  });

export const reorderTreatments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      patient_id: z.number(),
      ordered_ids: z.array(z.number()).min(1),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();

    const existing = await q<{ id: number }>(
      "SELECT id FROM treatments WHERE patient_id=?",
      [data.patient_id],
    );
    const allowed = new Set(existing.map((r) => Number(r.id)));
    const ordered = data.ordered_ids.map(Number).filter((id) => allowed.has(id));
    if (ordered.length === 0) throw new Error("No treatments to reorder");

    for (let i = 0; i < ordered.length; i++) {
      await exec(
        "UPDATE treatments SET sort_order=? WHERE id=? AND patient_id=?",
        [i, ordered[i], data.patient_id],
      );
    }
    await logAudit("reorder", "treatment", data.patient_id, { count: ordered.length });
    return { ok: true };
  });

export const updateTreatmentStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number(),
      status: z.enum(["planned", "in_progress", "completed", "cancelled"]),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    await exec("UPDATE treatments SET status=? WHERE id=?", [data.status, data.id]);
    if (data.status === "completed") {
      const { deductInventoryForTreatment } = await import("./treatments.advanced.functions");
      await deductInventoryForTreatment(data.id);
    }
    await logAudit("status_change", "treatment", data.id, { status: data.status });
    return { ok: true };
  });

const updateTreatmentSchema = treatmentSchema.omit({ patient_id: true }).extend({
  id: z.number(),
});

export const updateTreatment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => updateTreatmentSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    const performedOn = normalizePerformedOn(data.performed_on);
    await exec(
      `UPDATE treatments SET
         dentist_id=?, appointment_id=?, plan_id=?, diagnosis_id=?, procedure_id=?,
         tooth_no=?, tooth_surface=?, tooth_parts=?,
         procedure_name=?, diagnosis=?, materials=?, treatment_notes=?,
         follow_up_plan=?, price=?, estimated_price=?, duration_min=?, phase=?,
         dentition=?, status=?, performed_on=?
       WHERE id=?`,
      [
        data.dentist_id ?? null,
        data.appointment_id ?? null,
        data.plan_id ?? null,
        data.diagnosis_id ?? null,
        data.procedure_id ?? null,
        data.tooth_no ?? null,
        data.tooth_surface ?? null,
        data.tooth_parts ?? null,
        data.procedure_name,
        data.diagnosis ?? null,
        data.materials ?? null,
        data.treatment_notes ?? null,
        data.follow_up_plan ?? null,
        data.price,
        data.estimated_price ?? data.price,
        data.duration_min ?? null,
        data.phase ?? "execution",
        data.dentition ?? "permanent",
        data.status,
        performedOn,
        data.id,
      ],
    );
    if (data.status === "completed") {
      const { deductInventoryForTreatment } = await import("./treatments.advanced.functions");
      await deductInventoryForTreatment(data.id);
    }
    await logAudit("update", "treatment", data.id, {
      tooth: data.tooth_no,
      procedure: data.procedure_name,
      status: data.status,
    });
    return { ok: true };
  });

export const deleteTreatment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await exec("DELETE FROM treatments WHERE id=?", [data.id]);
    await logAudit("delete", "treatment", data.id);
    return { ok: true };
  });

// ---------- Treatment attachments (clinical photos / X-rays) ----------
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TREATMENT_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "application/dicom",
  "application/dicom+json",
]);

export const listTreatmentFiles = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ treatment_id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    const user = await requireUser();
    await ensureTreatmentColumns();
    await assertTreatmentAccess(user, data.treatment_id);
    return q(
      `SELECT id, treatment_id, kind, filename, mime, size_bytes, note, created_at,
              storage_url, compare_role
       FROM treatment_files WHERE treatment_id=? ORDER BY created_at DESC`,
      [data.treatment_id],
    );
  });

export const getTreatmentFile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser, logAudit } = await import("./auth.server");
    const user = await requireUser();
    const [row] = await q<{ id: number; treatment_id: number; filename: string; mime: string; data: Buffer }>(
      "SELECT id, treatment_id, filename, mime, data FROM treatment_files WHERE id=? LIMIT 1",
      [data.id],
    );
    if (!row) return null;
    await assertTreatmentAccess(user, row.treatment_id);
    await logAudit("download", "treatment_file", row.id, { treatment_id: row.treatment_id });
    return {
      id: row.id,
      filename: row.filename,
      mime: row.mime,
      data_base64: Buffer.from(row.data).toString("base64"),
    };
  });

export const uploadTreatmentFile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      treatment_id: z.number(),
      kind: z.enum(["photo", "xray", "document", "dicom"]).default("photo"),
      filename: z.string().min(1).max(255),
      mime: z.string().min(1).max(100),
      note: z.string().max(255).optional().nullable(),
      data_base64: z.string().min(1),
      storage_url: z.string().max(500).optional().nullable(),
      compare_role: z.enum(["none", "before", "after"]).optional(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureTreatmentColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await ensureTreatmentColumns();
    const mime = data.mime.toLowerCase().split(";")[0].trim();
    if (!ALLOWED_TREATMENT_MIMES.has(mime)) {
      throw new Error("Unsupported file type");
    }
    const buf = Buffer.from(data.data_base64, "base64");
    if (buf.byteLength === 0 || buf.byteLength > MAX_FILE_BYTES) {
      throw new Error(`File too large (max ${MAX_FILE_BYTES / 1024 / 1024} MB)`);
    }
    const r = await exec(
      `INSERT INTO treatment_files (treatment_id, kind, filename, mime, size_bytes, note, data, storage_url, compare_role)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [
        data.treatment_id,
        data.kind,
        data.filename,
        mime,
        buf.byteLength,
        data.note ?? null,
        buf,
        data.storage_url ?? null,
        data.compare_role ?? "none",
      ],
    );
    await logAudit("create", "treatment_file", r.insertId, {
      treatment_id: data.treatment_id,
      filename: data.filename,
      kind: data.kind,
    });
    return { id: r.insertId };
  });

export const deleteTreatmentFile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "dentist"]);
    await exec("DELETE FROM treatment_files WHERE id=?", [data.id]);
    await logAudit("delete", "treatment_file", data.id);
    return { ok: true };
  });

// ============================================================
// INSURANCE CLAIMS
// ============================================================
const claimSchema = z.object({
  patient_id: z.number(),
  invoice_id: z.number().optional().nullable(),
  provider: z.string().min(1),
  policy_no: z.string().optional().nullable(),
  service_date: z.string(),
  diagnosis: z.string().optional().nullable(),
  principal_diagnosis_code: z.string().optional().nullable(),
  authorization_no: z.string().optional().nullable(),
  encounter_type: z.number().optional().default(1),
  amount_claimed: z.number().default(0),
  notes: z.string().optional().nullable(),
});

export const listClaims = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  await requireUser();
  return q(
    `SELECT c.*, p.full_name AS patient_name, i.invoice_no
     FROM insurance_claims c
     JOIN patients p ON p.id=c.patient_id
     LEFT JOIN invoices i ON i.id=c.invoice_id
     ORDER BY c.created_at DESC LIMIT 300`,
  );
});

export const createClaim = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => claimSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist", "accountant"]);
    const { ensureDohClaimColumns, seedShafafiyaDefaults } = await import("./schema.server");
    await ensureDohClaimColumns();
    await seedShafafiyaDefaults();

    let policyNo = data.policy_no?.trim() || null;
    let principalCode = data.principal_diagnosis_code?.trim() || null;
    if (!policyNo || !principalCode) {
      const [patient] = await q<{ insurance_no: string | null }>(
        "SELECT insurance_no FROM patients WHERE id=?",
        [data.patient_id],
      );
      if (!policyNo && patient?.insurance_no) policyNo = patient.insurance_no.trim();
    }
    if (!principalCode) {
      const m = data.diagnosis?.match(/\b([A-Z]\d{2}(?:\.\d{1,4})?)\b/i);
      principalCode = m ? m[1].toUpperCase() : "K02.1";
    }

    const claimNo = "CLM-" + Date.now().toString().slice(-8);
    const r = await exec(
      `INSERT INTO insurance_claims
       (claim_no, patient_id, invoice_id, provider, policy_no, service_date, diagnosis,
        principal_diagnosis_code, authorization_no, encounter_type, amount_claimed, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [claimNo, data.patient_id, data.invoice_id ?? null, data.provider,
       policyNo, data.service_date, data.diagnosis ?? null,
       principalCode, data.authorization_no ?? null,
       data.encounter_type ?? 1, data.amount_claimed, data.notes ?? null],
    );

    const { prepareClaimForDohExport } = await import("./claims/doh-export.server");
    await prepareClaimForDohExport(r.insertId);

    await logAudit("create", "claim", r.insertId, {
      claim_no: claimNo, patient_id: data.patient_id, provider: data.provider,
      amount_claimed: data.amount_claimed,
    });
    return { id: r.insertId, claim_no: claimNo };
  });

export const updateClaim = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      id: z.number(),
      status: z.enum(["draft", "submitted", "under_review", "approved", "partial", "rejected", "paid"]),
      amount_approved: z.number().optional(),
      notes: z.string().optional().nullable(),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "receptionist", "accountant"]);
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");
    const submittedAt = data.status === "submitted" ? now : null;
    const decisionAt = ["approved", "partial", "rejected", "paid"].includes(data.status) ? now : null;
    const [prev] = await q<{ status: string; invoice_id: number | null; amount_approved: number }>(
      "SELECT status, invoice_id, amount_approved FROM insurance_claims WHERE id=?", [data.id],
    );
    await exec(
      `UPDATE insurance_claims
       SET status=?, amount_approved=COALESCE(?, amount_approved), notes=COALESCE(?, notes),
           submitted_at=COALESCE(submitted_at, ?), decision_at=COALESCE(?, decision_at)
       WHERE id=?`,
      [data.status, data.amount_approved ?? null, data.notes ?? null,
       submittedAt, decisionAt, data.id],
    );
    await logAudit("update", "claim", data.id, {
      from: prev?.status, to: data.status, amount_approved: data.amount_approved,
    });
    // Billing workflow: on 'paid' status, auto-record insurer payment against linked invoice.
    if (data.status === "paid" && prev?.invoice_id) {
      const approved = Number(data.amount_approved ?? prev.amount_approved ?? 0);
      if (approved > 0) {
        const { applyInvoicePayment } = await import("./payments.server");
        await applyInvoicePayment({
          invoiceId: prev.invoice_id,
          amount: approved,
          method: "insurance",
          source: "claim",
          claimId: data.id,
          reference: `Claim #${data.id}`,
        });
        await logAudit("insurer_payment", "invoice", prev.invoice_id, {
          claim_id: data.id, amount: approved,
        });
      }
    }
    // Notify on status change.
    if (prev?.status !== data.status) {
      try {
        const [row] = await q<any>(
          `SELECT c.claim_no, c.provider, c.amount_claimed, c.amount_approved, c.service_date,
                  p.full_name AS patient_name
           FROM insurance_claims c JOIN patients p ON p.id=c.patient_id WHERE c.id=?`,
          [data.id],
        );
        if (row) {
          const { sendNotification, renderNotificationHtml } = await import("./notify.server");
          await sendNotification({
            subject: `Claim ${row.claim_no} → ${data.status.toUpperCase()}`,
            html: renderNotificationHtml(`Claim status: ${data.status}`, [
              ["Claim #", row.claim_no],
              ["Patient", row.patient_name],
              ["Provider", row.provider],
              ["Service date", row.service_date],
              ["Amount claimed", row.amount_claimed],
              ["Amount approved", data.amount_approved ?? row.amount_approved],
              ["Previous status", prev?.status ?? "—"],
              ["New status", data.status],
            ]),
            eventType: "claim",
            entityId: data.id,
          });
        }
      } catch { /* notifications never block */ }
    }
    return { ok: true };
  });

export const deleteClaim = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await exec("DELETE FROM insurance_claims WHERE id=?", [data.id]);
    await logAudit("delete", "claim", data.id);
    return { ok: true };
  });

// Full claim pack for PDF export: patient, visit summary, invoice line items,
// timeline, and current submission status.
export const getClaimPack = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "receptionist", "accountant"]);
    const [claim] = await q<any>(
      `SELECT c.*, p.full_name AS patient_name, p.full_name_ar, p.file_no, p.dob, p.gender,
              p.phone, p.email, p.emirates_id, p.nationality, p.address,
              p.insurance_provider AS patient_provider, p.insurance_no AS patient_policy
       FROM insurance_claims c JOIN patients p ON p.id=c.patient_id WHERE c.id=?`,
      [data.id],
    );
    if (!claim) throw new Error("Claim not found");
    const invoice = claim.invoice_id
      ? (await q<any>("SELECT * FROM invoices WHERE id=?", [claim.invoice_id]))[0] ?? null
      : null;
    const items = claim.invoice_id
      ? await q<any>("SELECT * FROM invoice_items WHERE invoice_id=? ORDER BY id", [claim.invoice_id])
      : [];
    const treatmentsLinked = await q<any>(
      `SELECT t.* FROM treatments t
       JOIN claim_treatments ct ON ct.treatment_id = t.id
       WHERE ct.claim_id=?
       ORDER BY t.created_at`,
      [data.id],
    );
    const treatments = treatmentsLinked.length
      ? treatmentsLinked
      : await q<any>(
          `SELECT t.* FROM treatments t
           WHERE t.patient_id=? AND (DATE(t.performed_on) = ? OR (t.performed_on IS NULL AND DATE(t.created_at)=?))
           ORDER BY t.created_at`,
          [claim.patient_id, claim.service_date, claim.service_date],
        );
    return { claim, invoice, items, treatments };
  });

// ============================================================
// DOH SHAFAFIYA (Abu Dhabi) CLAIM XML EXPORT
// ============================================================
const dohClinicSettingsSchema = z.object({
  facility_name: z.string().optional().nullable(),
  facility_id: z.string().optional().nullable(),
  sender_id: z.string().optional().nullable(),
  default_receiver_id: z.string().optional().nullable(),
  disposition_flag: z.enum(["PRODUCTION", "TEST", "SHADOW_NOT_FOR_PAYMENT_SUBMIT"]).optional().default("PRODUCTION"),
});

export const getDohClinicSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("./auth.server");
  const { ensureDohClaimColumns } = await import("./schema.server");
  const { loadDohClinicSettings } = await import("./claims/doh-export.server");
  await requireUser(["admin", "accountant", "receptionist"]);
  await ensureDohClaimColumns();
  return loadDohClinicSettings();
});

export const updateDohClinicSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => dohClinicSettingsSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureDohClaimColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureDohClaimColumns();
    await exec(
      `INSERT INTO clinic_settings (id, facility_name, facility_id, sender_id, default_receiver_id, disposition_flag)
       VALUES (1,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE
         facility_name=VALUES(facility_name),
         facility_id=VALUES(facility_id),
         sender_id=VALUES(sender_id),
         default_receiver_id=VALUES(default_receiver_id),
         disposition_flag=VALUES(disposition_flag)`,
      [
        data.facility_name ?? null, data.facility_id ?? null,
        data.sender_id ?? null, data.default_receiver_id ?? null,
        data.disposition_flag ?? "PRODUCTION",
      ],
    );
    await logAudit("update", "clinic_settings", 1, data);
    return { ok: true };
  });

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

const brandingSettingsSchema = z.object({
  app_name_en: z.string().max(200).optional().nullable(),
  app_name_ar: z.string().max(200).optional().nullable(),
  app_tagline_en: z.string().max(300).optional().nullable(),
  app_tagline_ar: z.string().max(300).optional().nullable(),
  logo_base64: z.string().optional().nullable(),
  logo_mime: z.string().max(100).optional().nullable(),
  remove_logo: z.boolean().optional(),
});

const clinicProfileSchema = z.object({
  legal_name: z.string().max(200).optional().nullable(),
  phone: z.string().max(50).optional().nullable(),
  email: z.string().max(160).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  trn: z.string().max(80).optional().nullable(),
});

export const getBrandingSettings = createServerFn({ method: "GET" }).handler(async () => {
  const empty = {
    app_name_en: null,
    app_name_ar: null,
    app_tagline_en: null,
    app_tagline_ar: null,
    logo_mime: null,
    logo_base64: null,
  };

  try {
    const { q } = await import("./mysql.server");
    const { ensureBrandingColumns } = await import("./schema.server");
    await ensureBrandingColumns();
    const rows = await q<{
      app_name_en: string | null;
      app_name_ar: string | null;
      app_tagline_en: string | null;
      app_tagline_ar: string | null;
      logo_mime: string | null;
      logo_data: Buffer | null;
    }>(
      `SELECT app_name_en, app_name_ar, app_tagline_en, app_tagline_ar, logo_mime, logo_data
       FROM clinic_settings WHERE id = 1 LIMIT 1`,
    );
    const row = rows[0];
    if (!row) return empty;

    return {
      app_name_en: row.app_name_en,
      app_name_ar: row.app_name_ar,
      app_tagline_en: row.app_tagline_en,
      app_tagline_ar: row.app_tagline_ar,
      logo_mime: row.logo_mime,
      logo_base64: row.logo_data ? Buffer.from(row.logo_data).toString("base64") : null,
    };
  } catch {
    return empty;
  }
});

export const updateBrandingSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => brandingSettingsSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureBrandingColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureBrandingColumns();

    let logoBuf: Buffer | null | undefined;
    if (data.remove_logo) {
      logoBuf = null;
    } else if (data.logo_base64) {
      const raw = data.logo_base64.includes(",")
        ? data.logo_base64.split(",").pop()!
        : data.logo_base64;
      logoBuf = Buffer.from(raw, "base64");
      if (logoBuf.byteLength === 0 || logoBuf.byteLength > MAX_LOGO_BYTES) {
        throw new Error(`Logo too large (max ${MAX_LOGO_BYTES / 1024 / 1024} MB)`);
      }
      const mime = data.logo_mime ?? "image/png";
      if (!ALLOWED_LOGO_MIMES.has(mime)) {
        throw new Error("Unsupported image type. Use PNG, JPEG, or WebP.");
      }
    }

    const hasLogoUpdate = data.remove_logo || data.logo_base64;
    if (hasLogoUpdate) {
      await exec(
        `INSERT INTO clinic_settings (id, app_name_en, app_name_ar, app_tagline_en, app_tagline_ar, logo_mime, logo_data)
         VALUES (1,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE
           app_name_en=VALUES(app_name_en),
           app_name_ar=VALUES(app_name_ar),
           app_tagline_en=VALUES(app_tagline_en),
           app_tagline_ar=VALUES(app_tagline_ar),
           logo_mime=${data.remove_logo ? "NULL" : "VALUES(logo_mime)"},
           logo_data=${data.remove_logo ? "NULL" : "VALUES(logo_data)"}`,
        [
          data.app_name_en ?? null,
          data.app_name_ar ?? null,
          data.app_tagline_en ?? null,
          data.app_tagline_ar ?? null,
          data.remove_logo ? null : (data.logo_mime ?? "image/png"),
          logoBuf,
        ],
      );
    } else {
      await exec(
        `INSERT INTO clinic_settings (id, app_name_en, app_name_ar, app_tagline_en, app_tagline_ar)
         VALUES (1,?,?,?,?)
         ON DUPLICATE KEY UPDATE
           app_name_en=VALUES(app_name_en),
           app_name_ar=VALUES(app_name_ar),
           app_tagline_en=VALUES(app_tagline_en),
           app_tagline_ar=VALUES(app_tagline_ar)`,
        [
          data.app_name_en ?? null,
          data.app_name_ar ?? null,
          data.app_tagline_en ?? null,
          data.app_tagline_ar ?? null,
        ],
      );
    }

    await logAudit("update", "clinic_settings", 1, {
      app_name_en: data.app_name_en,
      app_name_ar: data.app_name_ar,
      logo_updated: !!hasLogoUpdate,
    });
    return { ok: true };
  });

export const getClinicProfileSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { q } = await import("./mysql.server");
  const { requireUser } = await import("./auth.server");
  const { ensureBrandingColumns } = await import("./schema.server");
  await requireUser();
  await ensureBrandingColumns();
  const [row] = await q<{
    legal_name: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    trn: string | null;
  }>(`SELECT legal_name, phone, email, address, trn FROM clinic_settings WHERE id = 1 LIMIT 1`);
  return row ?? { legal_name: null, phone: null, email: null, address: null, trn: null };
});

export const updateClinicProfileSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => clinicProfileSchema.parse(d))
  .handler(async ({ data }) => {
    const { exec } = await import("./mysql.server");
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { ensureBrandingColumns } = await import("./schema.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await ensureBrandingColumns();
    await exec(
      `INSERT INTO clinic_settings (id, legal_name, phone, email, address, trn)
       VALUES (1,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE
         legal_name=VALUES(legal_name),
         phone=VALUES(phone),
         email=VALUES(email),
         address=VALUES(address),
         trn=VALUES(trn)`,
      [data.legal_name ?? null, data.phone ?? null, data.email ?? null, data.address ?? null, data.trn ?? null],
    );
    await logAudit("update", "clinic_settings", 1, { clinic_profile: true });
    return { ok: true };
  });

export const validateClaimDoh = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id: z.number() }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser } = await import("./auth.server");
    const { validateClaimForDoh } = await import("./claims/doh-export.server");
    await requireUser(["admin", "accountant", "receptionist"]);
    return validateClaimForDoh(data.id);
  });

export const exportClaimsDohXml = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.number()).min(1) }).parse(d))
  .handler(async ({ data }) => {
    const { requireUser, assertSameOrigin, logAudit } = await import("./auth.server");
    const { exportClaimDohXml } = await import("./claims/doh-export.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant", "receptionist"]);
    const result = await exportClaimDohXml(data.ids);
    if (result.ok) {
      await logAudit("export", "claim_doh_xml", data.ids[0], {
        claim_ids: data.ids, count: result.claimCount, filename: result.filename,
      });
    }
    return result;
  });

// ============================================================
// REPORTS (CSV / print-friendly data)
// ============================================================
function toCsv(headers: string[], rows: (string | number | null)[][]): string {
  const esc = (v: string | number | null) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}

const reportRange = z.object({
  from: z.string().optional().nullable(),
  to: z.string().optional().nullable(),
  status: z.string().optional().nullable(),
  patient_id: z.number().optional().nullable(),
  dentist_id: z.number().optional().nullable(),
  provider: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  low_stock_only: z.boolean().optional().nullable(),
});

export const reportInvoices = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => reportRange.parse(d ?? {}))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "accountant", "receptionist"]);
    const rows = await q<any>(
      `SELECT i.invoice_no, i.issue_date, p.full_name AS patient, i.subtotal, i.vat, i.total, i.paid, i.status
       FROM invoices i JOIN patients p ON p.id=i.patient_id
       WHERE (? IS NULL OR i.issue_date >= ?)
         AND (? IS NULL OR i.issue_date <= ?)
         AND (? IS NULL OR i.status = ?)
         AND (? IS NULL OR i.patient_id = ?)
       ORDER BY i.issue_date DESC`,
      [
        data.from || null, data.from || null,
        data.to || null, data.to || null,
        data.status || null, data.status || null,
        data.patient_id ?? null, data.patient_id ?? null,
      ],
    );
    const csv = toCsv(
      ["Invoice", "Date", "Patient", "Subtotal", "VAT", "Total", "Paid", "Status"],
      rows.map((r) => [r.invoice_no, r.issue_date, r.patient, r.subtotal, r.vat, r.total, r.paid, r.status]),
    );
    const totals = rows.reduce(
      (a, r) => ({
        subtotal: a.subtotal + Number(r.subtotal),
        vat: a.vat + Number(r.vat),
        total: a.total + Number(r.total),
        paid: a.paid + Number(r.paid),
        outstanding: a.outstanding + (Number(r.total) - Number(r.paid)),
      }),
      { subtotal: 0, vat: 0, total: 0, paid: 0, outstanding: 0 },
    );
    return { rows, csv, totals, count: rows.length };
  });

export const reportAppointments = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => reportRange.parse(d ?? {}))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser();
    const rows = await q<any>(
      `SELECT a.scheduled_at, p.full_name AS patient, e.full_name AS dentist, a.reason, a.status, a.duration_min
       FROM appointments a JOIN patients p ON p.id=a.patient_id
       LEFT JOIN employees e ON e.id=a.dentist_id
       WHERE (? IS NULL OR DATE(a.scheduled_at) >= ?)
         AND (? IS NULL OR DATE(a.scheduled_at) <= ?)
         AND (? IS NULL OR a.status = ?)
         AND (? IS NULL OR a.dentist_id = ?)
         AND (? IS NULL OR a.patient_id = ?)
       ORDER BY a.scheduled_at DESC`,
      [
        data.from || null, data.from || null,
        data.to || null, data.to || null,
        data.status || null, data.status || null,
        data.dentist_id ?? null, data.dentist_id ?? null,
        data.patient_id ?? null, data.patient_id ?? null,
      ],
    );
    const csv = toCsv(
      ["Date/Time", "Patient", "Dentist", "Reason", "Status", "Duration"],
      rows.map((r) => [r.scheduled_at, r.patient, r.dentist ?? "", r.reason ?? "", r.status, r.duration_min]),
    );
    const byStatus: Record<string, number> = {};
    for (const r of rows) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    return { rows, csv, count: rows.length, byStatus };
  });

export const reportClaims = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => reportRange.parse(d ?? {}))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "accountant", "receptionist"]);
    const rows = await q<any>(
      `SELECT c.claim_no, c.service_date, p.full_name AS patient, c.provider, c.policy_no,
              c.amount_claimed, c.amount_approved, c.status, c.submitted_at, c.decision_at
       FROM insurance_claims c JOIN patients p ON p.id=c.patient_id
       WHERE (? IS NULL OR c.service_date >= ?)
         AND (? IS NULL OR c.service_date <= ?)
         AND (? IS NULL OR c.status = ?)
         AND (? IS NULL OR c.provider = ?)
         AND (? IS NULL OR c.patient_id = ?)
       ORDER BY c.service_date DESC`,
      [
        data.from || null, data.from || null,
        data.to || null, data.to || null,
        data.status || null, data.status || null,
        data.provider || null, data.provider || null,
        data.patient_id ?? null, data.patient_id ?? null,
      ],
    );
    const csv = toCsv(
      ["Claim", "Service Date", "Patient", "Provider", "Policy", "Claimed", "Approved", "Status"],
      rows.map((r) => [r.claim_no, r.service_date, r.patient, r.provider, r.policy_no ?? "", r.amount_claimed, r.amount_approved, r.status]),
    );
    const totals = rows.reduce(
      (a, r) => ({
        claimed: a.claimed + Number(r.amount_claimed),
        approved: a.approved + Number(r.amount_approved),
      }),
      { claimed: 0, approved: 0 },
    );
    const byStatus: Record<string, number> = {};
    for (const r of rows) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    return { rows, csv, totals, byStatus, count: rows.length };
  });

export const reportInventory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => reportRange.parse(d ?? {}))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser();
    const rows = await q<any>(
      `SELECT i.sku, i.name, i.category, i.unit, i.quantity, i.reorder_level, i.cost, s.name AS supplier,
              (i.quantity * i.cost) AS value, i.expiry_date
       FROM inventory_items i LEFT JOIN suppliers s ON s.id=i.supplier_id
       WHERE (? IS NULL OR i.category = ?)
         AND (? = 0 OR i.quantity <= i.reorder_level)
       ORDER BY i.name`,
      [
        data.category || null, data.category || null,
        data.low_stock_only ? 1 : 0,
      ],
    );
    const csv = toCsv(
      ["SKU", "Name", "Category", "Unit", "Qty", "Reorder", "Cost", "Value", "Supplier", "Expiry"],
      rows.map((r) => [r.sku, r.name, r.category ?? "", r.unit, r.quantity, r.reorder_level, r.cost, r.value, r.supplier ?? "", r.expiry_date ?? ""]),
    );
    const totalValue = rows.reduce((s, r) => s + Number(r.value ?? 0), 0);
    const lowStock = rows.filter((r) => Number(r.quantity) <= Number(r.reorder_level)).length;
    return { rows, csv, totalValue, lowStock, count: rows.length };
  });

export const reportOperationsSummary = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => reportRange.parse(d ?? {}))
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin", "accountant", "receptionist", "inventory"]);

    const from = data.from || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);
    const to = data.to || new Date().toISOString().slice(0, 10);
    const start = `${from} 00:00:00`;
    const end = `${to} 23:59:59`;
    const diffDays = Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1);
    const prevFrom = new Date(new Date(from).getTime() - diffDays * 86400000).toISOString().slice(0, 10);
    const prevTo = new Date(new Date(to).getTime() - diffDays * 86400000).toISOString().slice(0, 10);

    const [appt] = await q<any>(
      `SELECT COUNT(*) AS total, SUM(status='completed') AS completed, SUM(status='no_show') AS no_show
       FROM appointments WHERE scheduled_at BETWEEN ? AND ?`,
      [start, end],
    );
    const [apptPrev] = await q<any>(
      `SELECT COUNT(*) AS total FROM appointments WHERE scheduled_at BETWEEN ? AND ?`,
      [`${prevFrom} 00:00:00`, `${prevTo} 23:59:59`],
    );
    const [inv] = await q<any>(
      `SELECT COALESCE(SUM(total),0) AS total, COALESCE(SUM(paid),0) AS collected,
              COALESCE(SUM(GREATEST(total-paid,0)),0) AS outstanding
       FROM invoices WHERE issue_date BETWEEN ? AND ?`,
      [from, to],
    );
    const [invPrev] = await q<any>(
      `SELECT COALESCE(SUM(paid),0) AS collected FROM invoices WHERE issue_date BETWEEN ? AND ?`,
      [prevFrom, prevTo],
    );
    const [claims] = await q<any>(
      `SELECT COUNT(*) AS total, SUM(status='rejected') AS rejected, SUM(status='under_review') AS under_review,
              COALESCE(SUM(amount_approved),0) AS approved
       FROM insurance_claims WHERE service_date BETWEEN ? AND ?`,
      [from, to],
    );
    const [stock] = await q<any>(
      `SELECT COUNT(*) AS low_stock,
              SUM(CASE WHEN expiry_date IS NOT NULL AND expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY) THEN 1 ELSE 0 END) AS expiring,
              COALESCE(SUM(quantity * cost),0) AS stock_value
       FROM inventory_items`,
    );
    const [hr] = await q<any>(
      `SELECT
          (SELECT COUNT(*) FROM leave_requests WHERE status='pending') AS pending_leave,
          (SELECT COUNT(*) FROM attendance WHERE date BETWEEN ? AND ? AND status='absent') AS absences,
          (SELECT COUNT(*) FROM employee_documents WHERE expiry_date IS NOT NULL AND expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)) AS expiring_docs`,
      [from, to],
    );
    const topOutstanding = await q<any>(
      `SELECT i.invoice_no, p.full_name AS patient, GREATEST(i.total-i.paid,0) AS balance
       FROM invoices i
       JOIN patients p ON p.id=i.patient_id
       WHERE i.status IN ('issued','partial')
       ORDER BY balance DESC LIMIT 5`,
    );
    const criticalStock = await q<any>(
      `SELECT name, quantity, reorder_level FROM inventory_items
       WHERE quantity <= reorder_level
       ORDER BY (quantity / GREATEST(reorder_level,1)) ASC LIMIT 5`,
    );

    const rows = [
      ["appointments_total", Number(appt?.total ?? 0)],
      ["appointments_completed", Number(appt?.completed ?? 0)],
      ["appointments_no_show", Number(appt?.no_show ?? 0)],
      ["invoice_total", Number(inv?.total ?? 0)],
      ["invoice_collected", Number(inv?.collected ?? 0)],
      ["invoice_outstanding", Number(inv?.outstanding ?? 0)],
      ["claims_total", Number(claims?.total ?? 0)],
      ["claims_rejected", Number(claims?.rejected ?? 0)],
      ["claims_under_review", Number(claims?.under_review ?? 0)],
      ["claims_approved", Number(claims?.approved ?? 0)],
      ["low_stock", Number(stock?.low_stock ?? 0)],
      ["expiring_items", Number(stock?.expiring ?? 0)],
      ["stock_value", Number(stock?.stock_value ?? 0)],
      ["pending_leave", Number(hr?.pending_leave ?? 0)],
      ["absences", Number(hr?.absences ?? 0)],
      ["expiring_docs", Number(hr?.expiring_docs ?? 0)],
    ];
    const csv = toCsv(["Metric", "Value"], rows);

    return {
      rows,
      csv,
      count: rows.length,
      range: { from, to, prevFrom, prevTo },
      summary: {
        appointments: {
          total: Number(appt?.total ?? 0),
          completed: Number(appt?.completed ?? 0),
          noShow: Number(appt?.no_show ?? 0),
          previous: Number(apptPrev?.total ?? 0),
        },
        invoices: {
          total: Number(inv?.total ?? 0),
          collected: Number(inv?.collected ?? 0),
          outstanding: Number(inv?.outstanding ?? 0),
          previousCollected: Number(invPrev?.collected ?? 0),
        },
        claims: {
          total: Number(claims?.total ?? 0),
          rejected: Number(claims?.rejected ?? 0),
          underReview: Number(claims?.under_review ?? 0),
          approved: Number(claims?.approved ?? 0),
        },
        inventory: {
          lowStock: Number(stock?.low_stock ?? 0),
          expiring: Number(stock?.expiring ?? 0),
          stockValue: Number(stock?.stock_value ?? 0),
          criticalItems: criticalStock,
        },
        hr: {
          pendingLeave: Number(hr?.pending_leave ?? 0),
          absences: Number(hr?.absences ?? 0),
          expiringDocs: Number(hr?.expiring_docs ?? 0),
        },
        topOutstanding,
      },
    };
  });

// ============================================================
// AUDIT LOG
// ============================================================
export const listAuditLogs = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      from: z.string().optional().nullable(),
      to: z.string().optional().nullable(),
      entity: z.string().optional().nullable(),
      action: z.string().optional().nullable(),
      user_id: z.number().optional().nullable(),
      limit: z.number().default(200),
    }).parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const { q } = await import("./mysql.server");
    const { requireUser } = await import("./auth.server");
    await requireUser(["admin"]);
    const limit = Math.min(1000, Math.max(1, data.limit));
    const rows = await q<any>(
      `SELECT a.id, a.created_at, a.user_id, a.username, a.action, a.entity, a.entity_id, a.ip, a.meta
       FROM audit_logs a
       WHERE (? IS NULL OR a.created_at >= ?)
         AND (? IS NULL OR a.created_at <= DATE_ADD(?, INTERVAL 1 DAY))
         AND (? IS NULL OR a.entity = ?)
         AND (? IS NULL OR a.action = ?)
         AND (? IS NULL OR a.user_id = ?)
       ORDER BY a.id DESC
       LIMIT ${limit}`,
      [
        data.from || null, data.from || null,
        data.to || null, data.to || null,
        data.entity || null, data.entity || null,
        data.action || null, data.action || null,
        data.user_id ?? null, data.user_id ?? null,
      ],
    );
    return rows;
  });


// ============================================================
// BULK INVOICE ACTIONS
// ============================================================
export const bulkInvoiceAction = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      ids: z.array(z.number()).min(1).max(500),
      action: z.enum(["mark_paid", "mark_issued", "void"]),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { exec, q } = await import("./mysql.server");
    const { assertSameOrigin, logAudit, requireUser } = await import("./auth.server");
    assertSameOrigin();
    await requireUser(["admin", "accountant"]);
    const placeholders = data.ids.map(() => "?").join(",");
    let affected = 0;
    if (data.action === "mark_paid") {
      // Set paid = total and status = 'paid' for selected invoices.
      const rows = await q<{ id: number; total: number; paid: number }>(
        `SELECT id, total, paid FROM invoices WHERE id IN (${placeholders})`,
        data.ids,
      );
      for (const r of rows) {
        const remaining = Number(r.total) - Number(r.paid);
        if (remaining <= 0) continue;
        await exec("UPDATE invoices SET paid = total, status = 'paid' WHERE id = ?", [r.id]);
        await logAudit("bulk_payment", "invoice", r.id, { amount: remaining, via: "bulk_mark_paid" });
        affected++;
      }
    } else if (data.action === "mark_issued") {
      const r = await exec(
        `UPDATE invoices SET status='issued' WHERE id IN (${placeholders}) AND status IN ('draft')`,
        data.ids,
      );
      affected = (r as any).affectedRows ?? 0;
      await logAudit("bulk_status_change", "invoice", null, { action: "mark_issued", ids: data.ids, affected });
    } else if (data.action === "void") {
      const r = await exec(
        `UPDATE invoices SET status='void' WHERE id IN (${placeholders}) AND status <> 'paid'`,
        data.ids,
      );
      affected = (r as any).affectedRows ?? 0;
      await logAudit("bulk_status_change", "invoice", null, { action: "void", ids: data.ids, affected });
    }
    return { ok: true, affected };
  });

// ============================================================
// MIGRATION / SEED / ROLLBACK / BACKUP — see ./functions/system.functions.ts
// NOTIFICATIONS — see ./functions/notifications.functions.ts
// INSTALL — see ./functions/install.functions.ts
// ============================================================
export {
  getInstallStatusFn,
  testInstallConnectionFn,
  completeInstallFn,
} from "./functions/install.functions";

export {
  getSchemaStatus,
  runFullMigration,
  seedDemoData,
  rollbackAllTables,
  exportDatabaseBackupFn,
  importDatabaseBackupFn,
  getSchemaSqlExport,
} from "./functions/system.functions";

export {
  sendTestNotifications,
  listNotifications,
  retryNotification,
} from "./functions/notifications.functions";

// Re-export advanced treatment APIs for a single import surface
export {
  applyTreatmentTemplate,
  createInvoiceFromTreatments,
  createTreatmentPrescription,
  deleteTreatmentPrescription,
  getTreatmentAlerts,
  getTreatmentProductivity,
  linkClaimTreatments,
  listMaterialStockMaps,
  listPatientAppointments,
  listToothHistory,
  listTreatmentAudit,
  listTreatmentPrescriptions,
  listTreatmentTemplates,
  listUnbilledCompletedTreatments,
  setAttachmentCompareRole,
  setTreatmentConsent,
  updateTreatmentPhase,
  upsertMaterialStockMap,
} from "./treatments.advanced.functions";

// ---------- Treatment plans ----------
export {
  listTreatmentPlans,
  createTreatmentPlan,
  updateTreatmentPlan,
  assignTreatmentsToPlan,
  unlinkTreatmentsFromPlan,
} from "./functions/treatment-plans.functions";

export { listInvoicePayments } from "./functions/payments.functions";

export {
  linkClaimToInvoice,
  createClaimFromInvoice,
} from "./functions/billing.functions";

export {
  listPurchaseOrders,
  createPurchaseOrder,
  receivePurchaseOrderItem,
  listPurchaseOrderItems,
  listStockMovements,
} from "./functions/inventory-ops.functions";
