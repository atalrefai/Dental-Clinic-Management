const DEFAULT_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">
  <rect width="32" height="32" rx="8" fill="#1e5a8a"/>
  <path d="M12 10c0-2.2 1.8-4 4-4s4 1.8 4 4v2h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2v-2z" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M14 18h4M16 16v4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

export type BrandingFaviconPayload = {
  body: Buffer;
  mime: string;
  etag: string;
};

export async function getBrandingFavicon(): Promise<BrandingFaviconPayload> {
  const { q } = await import("./mysql.server");
  const { ensureBrandingColumns } = await import("./schema.server");
  await ensureBrandingColumns();

  const rows = await q<{ logo_mime: string | null; logo_data: Buffer | null }>(
    `SELECT logo_mime, logo_data FROM clinic_settings WHERE id = 1 LIMIT 1`,
  );
  const row = rows[0];
  if (row?.logo_data?.byteLength && row.logo_mime) {
    const body = Buffer.from(row.logo_data);
    return {
      body,
      mime: row.logo_mime,
      etag: `"${body.byteLength}-${body.subarray(0, 16).toString("hex")}"`,
    };
  }

  const body = Buffer.from(DEFAULT_FAVICON_SVG, "utf8");
  return { body, mime: "image/svg+xml", etag: '"default"' };
}
