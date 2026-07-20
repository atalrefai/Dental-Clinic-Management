// Server-only first-time installation helpers.
import mysql from "mysql2/promise";
import {
  applyDbEnvToProcess,
  hasDbEnvConfigured,
  readDbEnvFromProcess,
  writeEnvFile,
  type DbEnvConfig,
} from "./env.server";
import { resetPool } from "./mysql.server";

export type InstallStatus = {
  needsInstall: boolean;
  dbConfigured: boolean;
  defaults: DbEnvConfig;
};

function defaultDbConfig(): DbEnvConfig {
  const fromEnv = readDbEnvFromProcess();
  return {
    host: fromEnv.host || "localhost",
    port: fromEnv.port || 3306,
    user: fromEnv.user || "root",
    password: fromEnv.password ?? "",
    database: fromEnv.database || "clinic",
  };
}

function sanitizeDatabaseName(name: string): string {
  return name.replace(/`/g, "``");
}

export async function testDbConnection(
  config: DbEnvConfig,
): Promise<{ ok: true } | { ok: false; error: string }> {
  let conn: mysql.Connection | undefined;
  try {
    conn = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      charset: "utf8mb4",
      connectTimeout: 10_000,
    });
    await conn.ping();
    await conn.execute(
      `CREATE DATABASE IF NOT EXISTS \`${sanitizeDatabaseName(config.database)}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  } finally {
    await conn?.end();
  }
}

async function hasAdminUser(): Promise<boolean> {
  try {
    const { q } = await import("./mysql.server");
    const [row] = await q<{ c: number }>("SELECT COUNT(*) as c FROM users");
    return Number(row?.c ?? 0) > 0;
  } catch {
    return false;
  }
}

export async function getInstallStatus(): Promise<InstallStatus> {
  const defaults = defaultDbConfig();

  if (!hasDbEnvConfigured()) {
    return { needsInstall: true, dbConfigured: false, defaults };
  }

  try {
    const { ping, getMigrationStatus } = await import("./schema.server");
    await ping();
    const migration = await getMigrationStatus();
    const adminExists = await hasAdminUser();
    const needsInstall = !migration.initialized || !adminExists;
    return { needsInstall, dbConfigured: true, defaults };
  } catch {
    return { needsInstall: true, dbConfigured: true, defaults };
  }
}

export async function runInstallation(
  config: DbEnvConfig,
  adminPassword: string,
): Promise<{ ok: true; username: string }> {
  const status = await getInstallStatus();
  if (!status.needsInstall) {
    throw new Error("Application is already installed");
  }

  const test = await testDbConnection(config);
  if (!test.ok) {
    throw new Error(test.error);
  }

  try {
    writeEnvFile(config);
  } catch (e) {
    // Continue with in-memory env if the filesystem is read-only (e.g. some containers).
    console.warn("Could not write .env file:", (e as Error).message);
  }

  applyDbEnvToProcess(config);
  await resetPool();

  const { initSchema, ping } = await import("./schema.server");
  await ping();
  await initSchema({ adminPassword });

  const installed = await hasAdminUser();
  if (!installed) {
    throw new Error("Installation failed: admin user was not created");
  }

  return { ok: true, username: "admin" };
}
