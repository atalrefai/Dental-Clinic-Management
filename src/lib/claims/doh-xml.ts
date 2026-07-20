/**
 * DOH Abu Dhabi (Shafafiya) Claim.Submission XML builder.
 * Follows the HAAD/DOH e-claim structure for outpatient dental claims.
 */

export type DohDispositionFlag = "PRODUCTION" | "TEST" | "SHADOW_NOT_FOR_PAYMENT_SUBMIT";

export interface DohClinicSettings {
  facility_name: string | null;
  facility_id: string | null;
  sender_id: string | null;
  default_receiver_id: string | null;
  disposition_flag: DohDispositionFlag;
}

export interface DohDiagnosis {
  type: "Principal" | "Secondary";
  code: string;
}

export interface DohActivity {
  id: string;
  start: string;
  type: number;
  code: string;
  quantity: number;
  net: number;
  clinician: string;
  orderingClinician?: string;
  priorAuthorizationId?: string | null;
  toothNumber?: string | null;
}

export interface DohClaimData {
  id: string;
  memberId: string;
  payerId: string;
  providerId: string;
  receiverId: string;
  emiratesId: string;
  gross: number;
  patientShare: number;
  net: number;
  encounterType: number;
  encounterStart: string;
  encounterEnd?: string | null;
  patientId?: string | null;
  authorizationNo?: string | null;
  diagnoses: DohDiagnosis[];
  activities: DohActivity[];
}

export interface DohValidationIssue {
  field: string;
  message: string;
}

function esc(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return "";
  return String(v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** DOH date format: DD/MM/YYYY HH:mm */
export function formatDohDateTime(input: string | Date | null | undefined): string {
  if (!input) return "";
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    const m = String(input).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
    if (m) {
      const hh = m[4] ?? "00";
      const mm = m[5] ?? "00";
      return `${m[3]}/${m[2]}/${m[1]} ${hh}:${mm}`;
    }
    return String(input);
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatDohMoney(n: number): string {
  return Number(n || 0).toFixed(2);
}

export function validateDohClaim(
  settings: DohClinicSettings,
  claim: DohClaimData,
): DohValidationIssue[] {
  const issues: DohValidationIssue[] = [];
  if (!settings.sender_id?.trim()) issues.push({ field: "sender_id", message: "Sender ID (clinic) is required in Shafafiya settings" });
  if (!settings.facility_id?.trim()) issues.push({ field: "facility_id", message: "Facility ID is required in Shafafiya settings" });
  if (!claim.receiverId?.trim()) issues.push({ field: "receiver_id", message: "Receiver ID (payer) is required" });
  if (!claim.payerId?.trim()) issues.push({ field: "payer_id", message: "Payer ID is required — configure it on the insurance provider" });
  if (!claim.memberId?.trim()) issues.push({ field: "member_id", message: "Member / policy number is required" });
  if (!claim.emiratesId?.trim()) issues.push({ field: "emirates_id", message: "Patient Emirates ID is required" });
  if (!claim.diagnoses.some((d) => d.type === "Principal")) {
    issues.push({ field: "diagnosis", message: "At least one Principal ICD-10 diagnosis is required" });
  }
  if (claim.activities.length === 0) {
    issues.push({ field: "activities", message: "At least one treatment activity is required — link treatments to the claim" });
  }
  for (const a of claim.activities) {
    if (!a.code?.trim()) issues.push({ field: "activity_code", message: `Activity ${a.id}: procedure code is missing` });
    if (!a.clinician?.trim()) issues.push({ field: "clinician", message: `Activity ${a.id}: clinician DOH license is missing` });
  }
  return issues;
}

function el(tag: string, value: string | number | null | undefined, indent = 2): string {
  const pad = " ".repeat(indent);
  if (value === null || value === undefined || value === "") return "";
  return `${pad}<${tag}>${esc(value)}</${tag}>\n`;
}

function buildDiagnosis(d: DohDiagnosis, indent = 4): string {
  const pad = " ".repeat(indent);
  return `${pad}<Diagnosis>\n${el("Type", d.type, indent + 2)}${el("Code", d.code, indent + 2)}${pad}</Diagnosis>\n`;
}

function buildActivity(a: DohActivity, indent = 4): string {
  const pad = " ".repeat(indent);
  let xml = `${pad}<Activity>\n`;
  xml += el("ID", a.id, indent + 2);
  xml += el("Start", a.start, indent + 2);
  xml += el("Type", a.type, indent + 2);
  xml += el("Code", a.code, indent + 2);
  xml += el("Quantity", a.quantity, indent + 2);
  xml += el("Net", formatDohMoney(a.net), indent + 2);
  if (a.toothNumber) xml += el("ToothNumber", a.toothNumber, indent + 2);
  if (a.priorAuthorizationId) xml += el("PriorAuthorizationID", a.priorAuthorizationId, indent + 2);
  xml += el("OrderingClinician", a.orderingClinician ?? a.clinician, indent + 2);
  xml += el("Clinician", a.clinician, indent + 2);
  xml += `${pad}</Activity>\n`;
  return xml;
}

function buildClaim(claim: DohClaimData, facilityId: string, indent = 2): string {
  const pad = " ".repeat(indent);
  let xml = `${pad}<Claim>\n`;
  xml += el("ID", claim.id, indent + 2);
  xml += el("MemberID", claim.memberId, indent + 2);
  xml += el("PayerID", claim.payerId, indent + 2);
  xml += el("ProviderID", claim.providerId, indent + 2);
  xml += el("EmiratesIDNumber", claim.emiratesId, indent + 2);
  xml += el("Gross", formatDohMoney(claim.gross), indent + 2);
  xml += el("PatientShare", formatDohMoney(claim.patientShare), indent + 2);
  xml += el("Net", formatDohMoney(claim.net), indent + 2);

  xml += `${pad}  <Encounter>\n`;
  xml += el("FacilityID", facilityId, indent + 4);
  xml += el("Type", claim.encounterType, indent + 4);
  if (claim.patientId) xml += el("PatientID", claim.patientId, indent + 4);
  xml += el("Start", claim.encounterStart, indent + 4);
  if (claim.encounterEnd) xml += el("End", claim.encounterEnd, indent + 4);
  xml += el("StartType", 1, indent + 4);
  if (claim.encounterEnd) xml += el("EndType", 1, indent + 4);
  xml += `${pad}  </Encounter>\n`;

  for (const d of claim.diagnoses) xml += buildDiagnosis(d, indent + 2);
  for (const a of claim.activities) xml += buildActivity(a, indent + 2);

  xml += `${pad}</Claim>\n`;
  return xml;
}

/** Build a single Claim.Submission XML document (one or more claims). */
export function buildDohClaimSubmissionXml(
  settings: DohClinicSettings,
  claims: DohClaimData[],
  disposition?: DohDispositionFlag,
): string {
  const senderId = settings.sender_id ?? "";
  const receiverId = claims[0]?.receiverId ?? settings.default_receiver_id ?? "";
  const flag = disposition ?? settings.disposition_flag ?? "PRODUCTION";
  const facilityId = settings.facility_id ?? "";
  const providerId = settings.facility_id ?? "";
  const now = formatDohDateTime(new Date());

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<Claim.Submission xsi:noNamespaceSchemaLocation="http://www.haad.ae/DataDictionary/CommonTypes/ClaimSubmission.xsd" xmlns:tns="http://www.haad.ae/DataDictionary/CommonTypes" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n`;
  xml += `  <Header>\n`;
  xml += el("SenderID", senderId, 4);
  xml += el("ReceiverID", receiverId, 4);
  xml += el("TransactionDate", now, 4);
  xml += el("RecordCount", claims.length, 4);
  xml += el("DispositionFlag", flag, 4);
  xml += `  </Header>\n`;

  for (const c of claims) {
    xml += buildClaim({ ...c, providerId: c.providerId || providerId }, facilityId);
  }

  xml += `</Claim.Submission>\n`;
  return xml;
}

/** Dental procedure activity type per DOH (USC&LS / CDT codes). */
export const DOH_ACTIVITY_TYPE_DENTAL = 6;

/** Outpatient — no bed, no emergency room (typical dental visit). */
export const DOH_ENCOUNTER_OUTPATIENT = 1;
