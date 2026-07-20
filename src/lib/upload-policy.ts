/** Allowed MIME types for HR employee documents (admin + self-service). */
export const ALLOWED_HR_DOC_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function normalizeMime(mime: string | null | undefined): string {
  return (mime ?? "application/octet-stream").toLowerCase().split(";")[0].trim();
}

export function assertAllowedHrDocMime(mime: string | null | undefined): string {
  const normalized = normalizeMime(mime);
  if (!ALLOWED_HR_DOC_MIMES.has(normalized)) {
    throw new Error("Unsupported file type. Use PDF, JPEG, PNG, or WebP.");
  }
  return normalized;
}
