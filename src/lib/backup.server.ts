// Server-only full-database backup and restore helpers.
import { getPool, q, exec } from "./mysql.server";
import { getSchemaTablesDropOrder, getSchemaTablesInsertOrder } from "./schema.server";

export const BACKUP_VERSION = 1 as const;

export type DatabaseBackup = {
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  database: string;
  tables: Record<string, Record<string, unknown>[]>;
  rowCounts: Record<string, number>;
};

type SerializedBlob = { __blob: true; base64: string };

function isSerializedBlob(v: unknown): v is SerializedBlob {
  return !!v && typeof v === "object" && (v as SerializedBlob).__blob === true
    && typeof (v as SerializedBlob).base64 === "string";
}

function serializeValue(v: unknown): unknown {
  if (Buffer.isBuffer(v)) return { __blob: true, base64: v.toString("base64") } satisfies SerializedBlob;
  if (v instanceof Date) return v.toISOString();
  return v;
}

function deserializeValue(v: unknown): unknown {
  if (isSerializedBlob(v)) return Buffer.from(v.base64, "base64");
  return v;
}

function serializeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = serializeValue(v);
  return out;
}

function deserializeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) out[k] = deserializeValue(v);
  return out;
}

const ALLOWED_TABLES = new Set(getSchemaTablesDropOrder());

function assertKnownTable(table: string): void {
  if (!ALLOWED_TABLES.has(table)) throw new Error(`Unknown table: ${table}`);
}

/** Export all DCMS tables to a portable JSON backup payload. */
export async function exportDatabaseBackup(): Promise<DatabaseBackup> {
  const database = process.env.MYSQL_DATABASE ?? "clinic";
  const tables: Record<string, Record<string, unknown>[]> = {};
  const rowCounts: Record<string, number> = {};

  for (const table of getSchemaTablesInsertOrder()) {
    assertKnownTable(table);
    const rows = await q<Record<string, unknown>>(`SELECT * FROM \`${table}\``);
    tables[table] = rows.map(serializeRow);
    rowCounts[table] = rows.length;
  }

  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    database,
    tables,
    rowCounts,
  };
}

function parseBackupPayload(raw: unknown): DatabaseBackup {
  if (!raw || typeof raw !== "object") throw new Error("Invalid backup file");
  const b = raw as DatabaseBackup;
  if (b.version !== BACKUP_VERSION) throw new Error("Unsupported backup version");
  if (!b.tables || typeof b.tables !== "object") throw new Error("Backup missing tables");
  for (const table of Object.keys(b.tables)) assertKnownTable(table);
  return b;
}

/** Replace all DCMS data with contents from a JSON backup. */
export async function importDatabaseBackup(raw: unknown): Promise<{ restored: number; tables: number }> {
  const backup = parseBackupPayload(raw);
  const conn = await getPool().getConnection();
  let restored = 0;

  try {
    await conn.beginTransaction();
    await conn.execute("SET FOREIGN_KEY_CHECKS=0");

    for (const table of getSchemaTablesDropOrder()) {
      assertKnownTable(table);
      await conn.execute(`DELETE FROM \`${table}\``);
    }

    for (const table of getSchemaTablesInsertOrder()) {
      const rows = backup.tables[table];
      if (!rows?.length) continue;

      for (const rawRow of rows) {
        const row = deserializeRow(rawRow);
        const cols = Object.keys(row);
        if (!cols.length) continue;
        const placeholders = cols.map(() => "?").join(", ");
        const colList = cols.map((c) => `\`${c}\``).join(", ");
        await conn.execute(
          `INSERT INTO \`${table}\` (${colList}) VALUES (${placeholders})`,
          cols.map((c) => row[c]),
        );
        restored++;
      }
    }

    await conn.execute("SET FOREIGN_KEY_CHECKS=1");
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  return { restored, tables: Object.keys(backup.tables).length };
}
