import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// ============================================================
// SYSTEM: MIGRATION / SEED / ROLLBACK / BACKUP
// ============================================================
export const getSchemaStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { getMigrationStatus, ping } = await import("../schema.server");
  await ping();
  return getMigrationStatus();
});

export const runFullMigration = createServerFn({ method: "POST" }).handler(async () => {
  const { assertSameOrigin, requireUser, logAudit } = await import("../auth.server");
  assertSameOrigin();
  try {
    await requireUser(["admin"]);
  } catch {
    const { q } = await import("../mysql.server");
    const [row] = await q<{ c: number }>(
      "SELECT COUNT(*) as c FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='users'",
    );
    if (Number(row?.c ?? 0) > 0) throw new Error("UNAUTHORIZED");
  }
  const { initSchema } = await import("../schema.server");
  const r = await initSchema();
  await logAudit("migrate", "system", null, { tables: r.tables, seeded: !!r.seeded }).catch(() => {});
  return r;
});

export const seedDemoData = createServerFn({ method: "POST" }).handler(async () => {
  const { assertSameOrigin, requireUser, logAudit } = await import("../auth.server");
  assertSameOrigin();
  await requireUser(["admin"]);
  const { seedDemo } = await import("../schema.server");
  const r = await seedDemo();
  await logAudit("seed_demo", "system", null, r);
  return r;
});

export const rollbackAllTables = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ confirm: z.literal("DROP ALL DATA") }).parse(d))
  .handler(async ({ data: _data }) => {
    const { assertSameOrigin, requireUser, logAudit } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    await logAudit("rollback", "system", null, { note: "dropping all DCMS tables" }).catch(() => {});
    const { rollbackSchema } = await import("../schema.server");
    return rollbackSchema();
  });

export const exportDatabaseBackupFn = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser, logAudit } = await import("../auth.server");
  await requireUser(["admin"]);
  const { exportDatabaseBackup } = await import("../backup.server");
  const backup = await exportDatabaseBackup();
  await logAudit("backup_export", "system", null, {
    tables: Object.keys(backup.tables).length,
    rows: Object.values(backup.rowCounts).reduce((a, b) => a + b, 0),
  }).catch(() => {});
  return backup;
});

export const importDatabaseBackupFn = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({
      confirm: z.literal("RESTORE BACKUP"),
      backup: z.record(z.array(z.record(z.unknown()))),
    }).parse(d),
  )
  .handler(async ({ data }) => {
    const { assertSameOrigin, requireUser, logAudit } = await import("../auth.server");
    assertSameOrigin();
    await requireUser(["admin"]);
    const { importDatabaseBackup, BACKUP_VERSION } = await import("../backup.server");
    const payload = {
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      database: process.env.MYSQL_DATABASE ?? "clinic",
      tables: data.backup,
      rowCounts: Object.fromEntries(
        Object.entries(data.backup).map(([k, v]) => [k, v.length]),
      ),
    };
    const r = await importDatabaseBackup(payload);
    await logAudit("backup_restore", "system", null, r).catch(() => {});
    return r;
  });

export const getSchemaSqlExport = createServerFn({ method: "GET" }).handler(async () => {
  const { requireUser } = await import("../auth.server");
  await requireUser(["admin"]);
  const { exportSchemaSqlDocument } = await import("../schema.server");
  return { sql: exportSchemaSqlDocument() };
});
