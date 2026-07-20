/** UAE Emirates ID helpers — OCR-ready parsing (regex / format validation). */

const EID_RE = /^784-?\d{4}-?\d{7}-?\d$/;

export function normalizeEmiratesId(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 15 || !digits.startsWith("784")) return raw.trim();
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 14)}-${digits.slice(14)}`;
}

export function isValidEmiratesId(raw: string): boolean {
  return EID_RE.test(normalizeEmiratesId(raw));
}

/** Birth year hint from Emirates ID (positions 4–7 after country code 784). */
export function birthYearFromEmiratesId(raw: string): number | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 7 || !digits.startsWith("784")) return null;
  const year = Number(digits.slice(3, 7));
  return year >= 1900 && year <= new Date().getFullYear() ? year : null;
}

export type EmiratesIdParsed = {
  emirates_id: string;
  dob?: string;
  nationality?: string;
};

/**
 * Parse structured fields from a formatted Emirates ID string.
 * Full OCR integration can call this after text extraction.
 */
export function parseEmiratesIdFields(raw: string): EmiratesIdParsed | null {
  const emirates_id = normalizeEmiratesId(raw);
  if (!isValidEmiratesId(emirates_id)) return null;
  const year = birthYearFromEmiratesId(emirates_id);
  return {
    emirates_id,
    nationality: "AE",
    ...(year ? { dob: `${year}-01-01` } : {}),
  };
}

/** Extract Emirates ID-like token from free text (e.g. OCR output). */
export function extractEmiratesIdFromText(text: string): string | null {
  const m = text.match(/784[\s-]?\d{4}[\s-]?\d{7}[\s-]?\d/);
  return m ? normalizeEmiratesId(m[0]) : null;
}
