/**
 * Server-side data assembly for DOH Shafafiya claim XML export.
 */
import { q, exec } from "../mysql.server";
import {
  buildDohClaimSubmissionXml,
  DOH_ACTIVITY_TYPE_DENTAL,
  DOH_ENCOUNTER_OUTPATIENT,
  formatDohDateTime,
  type DohClaimData,
  type DohClinicSettings,
  type DohDiagnosis,
  validateDohClaim,
} from "./doh-xml";

const DEFAULT_PRINCIPAL_ICD = "K02.1";
const DEFAULT_CLINICIAN_LICENSE = "GD16620";

/** Known UAE insurer name fragments → DOH payer/receiver IDs. */
const PAYER_ALIASES: Array<{ pattern: RegExp; payerId: string; receiverId: string }> = [
  { pattern: /daman|ضمان/i, payerId: "E001", receiverId: "D001" },
  { pattern: /oman|sukoon|عمان/i, payerId: "E002", receiverId: "D001" },
  { pattern: /\bnas\b/i, payerId: "E003", receiverId: "D001" },
  { pattern: /neuron/i, payerId: "E004", receiverId: "D001" },
  { pattern: /adnic/i, payerId: "E005", receiverId: "D001" },
  { pattern: /thiqa|ثقة/i, payerId: "E006", receiverId: "D001" },
];

export async function loadDohClinicSettings(): Promise<DohClinicSettings> {
  const { seedShafafiyaDefaults } = await import("../schema.server");
  await seedShafafiyaDefaults();
  const rows = await q<{
    facility_name: string | null;
    facility_id: string | null;
    sender_id: string | null;
    default_receiver_id: string | null;
    disposition_flag: string | null;
  }>("SELECT facility_name, facility_id, sender_id, default_receiver_id, disposition_flag FROM clinic_settings WHERE id=1");
  const s = rows[0];
  return {
    facility_name: s?.facility_name ?? null,
    facility_id: s?.facility_id ?? null,
    sender_id: s?.sender_id ?? null,
    default_receiver_id: s?.default_receiver_id ?? null,
    disposition_flag: (s?.disposition_flag as DohClinicSettings["disposition_flag"]) ?? "TEST",
  };
}

async function resolvePayerIds(
  providerName: string,
  defaultReceiver: string | null,
): Promise<{ payerId: string; receiverId: string }> {
  const trimmed = providerName?.trim() ?? "";
  if (trimmed) {
    const [exact] = await q<{ doh_payer_id: string | null; receiver_id: string | null }>(
      "SELECT doh_payer_id, receiver_id FROM insurance_providers WHERE name=? LIMIT 1",
      [trimmed],
    );
    if (exact?.doh_payer_id) {
      return {
        payerId: exact.doh_payer_id,
        receiverId: exact.receiver_id || defaultReceiver || "D001",
      };
    }
    const fuzzy = await q<{ doh_payer_id: string | null; receiver_id: string | null }>(
      `SELECT doh_payer_id, receiver_id FROM insurance_providers
       WHERE name LIKE ? OR ? LIKE CONCAT('%', name, '%')
       ORDER BY LENGTH(name) DESC LIMIT 1`,
      [`%${trimmed}%`, trimmed],
    );
    if (fuzzy[0]?.doh_payer_id) {
      return {
        payerId: fuzzy[0].doh_payer_id,
        receiverId: fuzzy[0].receiver_id || defaultReceiver || "D001",
      };
    }
    for (const alias of PAYER_ALIASES) {
      if (alias.pattern.test(trimmed)) {
        return { payerId: alias.payerId, receiverId: alias.receiverId };
      }
    }
  }
  return { payerId: "E001", receiverId: defaultReceiver || "D001" };
}

async function getDefaultClinicianLicense(): Promise<string> {
  const [row] = await q<{ doh_license_no: string | null }>(
    `SELECT doh_license_no FROM employees
     WHERE doh_license_no IS NOT NULL AND TRIM(doh_license_no) != ''
       AND LOWER(role) LIKE '%dentist%' AND status = 'active'
     ORDER BY id ASC LIMIT 1`,
  );
  return row?.doh_license_no?.trim() || DEFAULT_CLINICIAN_LICENSE;
}

async function autoLinkTreatments(claimId: number, patientId: number, serviceDate: string) {
  const [{ c }] = await q<{ c: number }>(
    "SELECT COUNT(*) AS c FROM claim_treatments WHERE claim_id=?",
    [claimId],
  );
  if (Number(c) > 0) return;

  const treatments = await q<{ id: number }>(
    `SELECT t.id FROM treatments t
     WHERE t.patient_id=?
       AND (
         DATE(t.performed_on) = ?
         OR (t.performed_on IS NULL AND DATE(t.created_at) = ?)
         OR t.performed_on >= DATE_SUB(?, INTERVAL 90 DAY)
         OR t.created_at >= DATE_SUB(?, INTERVAL 90 DAY)
       )
     ORDER BY
       CASE WHEN DATE(COALESCE(t.performed_on, t.created_at)) = ? THEN 0 ELSE 1 END,
       t.created_at DESC
     LIMIT 20`,
    [patientId, serviceDate, serviceDate, serviceDate, serviceDate, serviceDate],
  );
  for (const t of treatments) {
    await exec(
      "INSERT IGNORE INTO claim_treatments (claim_id, treatment_id) VALUES (?,?)",
      [claimId, t.id],
    );
  }
}

/** Fill missing claim fields from patient / defaults before XML export. */
export async function prepareClaimForDohExport(claimId: number) {
  const [claim] = await q<any>(
    `SELECT c.*, p.insurance_no, p.emirates_id
     FROM insurance_claims c
     JOIN patients p ON p.id = c.patient_id
     WHERE c.id=?`,
    [claimId],
  );
  if (!claim) return;

  const policyNo = claim.policy_no?.trim() || claim.insurance_no?.trim() || null;
  const principalCode =
    claim.principal_diagnosis_code?.trim()
    || extractIcdFromText(claim.diagnosis)
    || DEFAULT_PRINCIPAL_ICD;

  if (policyNo !== claim.policy_no || principalCode !== claim.principal_diagnosis_code) {
    await exec(
      `UPDATE insurance_claims
       SET policy_no = COALESCE(?, policy_no),
           principal_diagnosis_code = COALESCE(?, principal_diagnosis_code)
       WHERE id=?`,
      [policyNo, principalCode, claimId],
    );
  }

  await autoLinkTreatments(claimId, claim.patient_id, claim.service_date);
}

async function loadTreatmentsForClaim(claimId: number, patientId: number, serviceDate: string) {
  const baseSelect = `
    SELECT t.*, dp.code AS procedure_code, d.code AS icd_code, d.details AS icd_details,
           e.doh_license_no AS dentist_license
    FROM treatments t
    LEFT JOIN diagnosis_procedures dp ON dp.id = t.procedure_id
    LEFT JOIN diagnoses d ON d.id = t.diagnosis_id
    LEFT JOIN employees e ON e.id = t.dentist_id`;

  const linked = await q<any>(
    `${baseSelect}
     JOIN claim_treatments ct ON ct.treatment_id = t.id
     WHERE ct.claim_id=?
     ORDER BY t.sort_order, t.created_at`,
    [claimId],
  );
  if (linked.length) return linked;

  const onDate = await q<any>(
    `${baseSelect}
     WHERE t.patient_id=?
       AND (DATE(t.performed_on) = ? OR (t.performed_on IS NULL AND DATE(t.created_at)=?))
     ORDER BY t.sort_order, t.created_at`,
    [patientId, serviceDate, serviceDate],
  );
  if (onDate.length) return onDate;

  return q<any>(
    `${baseSelect}
     WHERE t.patient_id=?
     ORDER BY COALESCE(t.performed_on, t.created_at) DESC
     LIMIT 10`,
    [patientId],
  );
}

async function loadInvoiceActivities(claimId: number, invoiceId: number | null, claimNo: string, serviceDate: string) {
  if (!invoiceId) return [];
  const items = await q<any>(
    "SELECT * FROM invoice_items WHERE invoice_id=? ORDER BY id",
    [invoiceId],
  );
  const defaultClinician = await getDefaultClinicianLicense();
  return items.map((it: any, i: number) => ({
    id: `${claimNo}_inv_${i + 1}`,
    start: formatDohDateTime(`${serviceDate}T09:00:00`),
    type: DOH_ACTIVITY_TYPE_DENTAL,
    code: guessDentalCode(it.description),
    quantity: Number(it.qty ?? 1),
    net: Number(it.line_total ?? it.unit_price ?? 0),
    clinician: defaultClinician,
    orderingClinician: defaultClinician,
    toothNumber: null,
    icd_code: null,
  }));
}

function parsePrincipalDiagnosis(
  principalCode: string | null,
  freeText: string | null,
  treatments: Array<{ icd_code?: string | null }>,
): DohDiagnosis[] {
  const diagnoses: DohDiagnosis[] = [];
  const principal = principalCode?.trim()
    || treatments.find((t) => t.icd_code)?.icd_code?.trim()
    || extractIcdFromText(freeText)
    || DEFAULT_PRINCIPAL_ICD;
  diagnoses.push({ type: "Principal", code: principal });

  const seen = new Set([principal]);
  for (const t of treatments) {
    const code = t.icd_code?.trim();
    if (code && !seen.has(code)) {
      diagnoses.push({ type: "Secondary", code });
      seen.add(code);
    }
  }
  return diagnoses;
}

function extractIcdFromText(text: string | null): string | null {
  if (!text) return null;
  const m = text.match(/\b([A-Z]\d{2}(?:\.\d{1,4})?)\b/i);
  return m ? m[1].toUpperCase() : null;
}

export async function assembleDohClaimData(claimId: number): Promise<DohClaimData | null> {
  const [claim] = await q<any>(
    `SELECT c.*, p.emirates_id, p.file_no, p.insurance_no
     FROM insurance_claims c
     JOIN patients p ON p.id = c.patient_id
     WHERE c.id=?`,
    [claimId],
  );
  if (!claim) return null;

  const settings = await loadDohClinicSettings();
  const payer = await resolvePayerIds(claim.provider, settings.default_receiver_id);
  const defaultClinician = await getDefaultClinicianLicense();
  let treatments = await loadTreatmentsForClaim(claim.id, claim.patient_id, claim.service_date);

  const serviceStart = formatDohDateTime(
    claim.service_date ? `${claim.service_date}T09:00:00` : new Date(),
  );

  let activities = treatments.map((t: any, i: number) => ({
    id: `${claim.claim_no}_${i + 1}`,
    start: formatDohDateTime(t.performed_on ?? `${claim.service_date}T09:00:00`),
    type: DOH_ACTIVITY_TYPE_DENTAL,
    code: t.procedure_code || guessDentalCode(t.procedure_name),
    quantity: 1,
    net: Number(t.price ?? 0),
    clinician: t.dentist_license?.trim() || defaultClinician,
    orderingClinician: t.dentist_license?.trim() || defaultClinician,
    priorAuthorizationId: claim.authorization_no ?? null,
    toothNumber: t.tooth_no ?? null,
  }));

  if (activities.length === 0) {
    const invoiceActs = await loadInvoiceActivities(
      claim.id, claim.invoice_id, claim.claim_no, claim.service_date,
    );
    activities = invoiceActs;
  }

  if (activities.length === 0 && Number(claim.amount_claimed) > 0) {
    activities = [{
      id: `${claim.claim_no}_1`,
      start: serviceStart,
      type: DOH_ACTIVITY_TYPE_DENTAL,
      code: "D0120",
      quantity: 1,
      net: Number(claim.amount_claimed),
      clinician: defaultClinician,
      orderingClinician: defaultClinician,
      priorAuthorizationId: claim.authorization_no ?? null,
      toothNumber: null,
    }];
  }

  const net = activities.reduce((s, a) => s + a.net, 0) || Number(claim.amount_claimed ?? 0);
  const diagnoses = parsePrincipalDiagnosis(
    claim.principal_diagnosis_code,
    claim.diagnosis,
    treatments,
  );

  const memberId =
    claim.policy_no?.trim()
    || claim.insurance_no?.trim()
    || `M${claim.patient_id}`;

  return {
    id: claim.claim_no,
    memberId,
    payerId: payer.payerId,
    providerId: settings.facility_id ?? "",
    receiverId: payer.receiverId || settings.default_receiver_id || "D001",
    emiratesId: claim.emirates_id ?? "",
    gross: net,
    patientShare: 0,
    net,
    encounterType: Number(claim.encounter_type ?? DOH_ENCOUNTER_OUTPATIENT),
    encounterStart: serviceStart,
    encounterEnd: serviceStart,
    patientId: claim.file_no ?? String(claim.patient_id),
    authorizationNo: claim.authorization_no ?? null,
    diagnoses,
    activities,
  };
}

function guessDentalCode(procedureName: string | null): string {
  if (!procedureName) return "D0999";
  const lower = procedureName.toLowerCase();
  if (lower.includes("exam") || lower.includes("consult")) return "D0120";
  if (lower.includes("filling") || lower.includes("composite") || lower.includes("restoration")) return "D2140";
  if (lower.includes("extraction")) return "D7140";
  if (lower.includes("root canal") || lower.includes("rct")) return "D3310";
  if (lower.includes("crown")) return "D2740";
  if (lower.includes("cleaning") || lower.includes("prophylaxis")) return "D1110";
  return "D0999";
}

export async function exportClaimDohXml(claimIds: number[]) {
  const { ensureDohClaimColumns, ensureEmployeeColumns, seedShafafiyaDefaults } = await import("../schema.server");
  await ensureDohClaimColumns();
  await ensureEmployeeColumns();
  await seedShafafiyaDefaults();

  for (const id of claimIds) {
    await prepareClaimForDohExport(id);
  }

  const settings = await loadDohClinicSettings();
  const claims: DohClaimData[] = [];
  const allIssues: Array<{ claimId: number; claimNo: string; issues: ReturnType<typeof validateDohClaim> }> = [];

  for (const id of claimIds) {
    const data = await assembleDohClaimData(id);
    if (!data) continue;
    const issues = validateDohClaim(settings, data);
    if (issues.length) {
      const [row] = await q<{ claim_no: string }>("SELECT claim_no FROM insurance_claims WHERE id=?", [id]);
      allIssues.push({ claimId: id, claimNo: row?.claim_no ?? String(id), issues });
      continue;
    }
    claims.push(data);
  }

  if (claims.length === 0) {
    return { ok: false as const, xml: null, errors: allIssues };
  }

  const xml = buildDohClaimSubmissionXml(settings, claims);
  const now = new Date().toISOString().slice(0, 19).replace("T", " ");
  for (const id of claimIds) {
    await exec("UPDATE insurance_claims SET xml_exported_at=? WHERE id=?", [now, id]);
  }

  const filename = claims.length === 1
    ? `DOH_Claim_${claims[0].id}_${new Date().toISOString().slice(0, 10)}.xml`
    : `DOH_Claims_Batch_${new Date().toISOString().slice(0, 10)}.xml`;

  return { ok: true as const, xml, filename, claimCount: claims.length, errors: allIssues };
}

export async function validateClaimForDoh(claimId: number) {
  const { ensureDohClaimColumns, ensureEmployeeColumns, seedShafafiyaDefaults } = await import("../schema.server");
  await ensureDohClaimColumns();
  await ensureEmployeeColumns();
  await seedShafafiyaDefaults();
  await prepareClaimForDohExport(claimId);
  const settings = await loadDohClinicSettings();
  const data = await assembleDohClaimData(claimId);
  if (!data) return { valid: false, issues: [{ field: "claim", message: "Claim not found" }] };
  const issues = validateDohClaim(settings, data);
  return { valid: issues.length === 0, issues, preview: data };
}
