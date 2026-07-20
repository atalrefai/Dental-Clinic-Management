// Server-only MySQL connection pool. NEVER import from client code.
import mysql from "mysql2/promise";

const POOL_KEY = Symbol.for("dcms.mysql.pool");

type PoolHost = typeof globalThis & { [POOL_KEY]?: mysql.Pool };

/** Close and discard the current pool (used after updating DB credentials). */
export async function resetPool(): Promise<void> {
  const host = globalThis as PoolHost;
  if (host[POOL_KEY]) {
    await host[POOL_KEY].end();
    delete host[POOL_KEY];
  }
}

/** Reuse one pool across Vite HMR reloads — each reload used to orphan open connections. */
export function getPool(): mysql.Pool {
  const host = globalThis as PoolHost;
  if (host[POOL_KEY]) return host[POOL_KEY]!;

  const mysqlHost = process.env.MYSQL_HOST;
  const user = process.env.MYSQL_USER;
  const password = process.env.MYSQL_PASSWORD;
  const database = process.env.MYSQL_DATABASE;
  const port = Number(process.env.MYSQL_PORT ?? "3306");
  if (!mysqlHost || !user || !database) {
    throw new Error("MySQL environment variables are not fully configured.");
  }
  host[POOL_KEY] = mysql.createPool({
    host: mysqlHost,
    port,
    user,
    password: password ?? "",
    database,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    maxIdle: 2,
    idleTimeout: 60_000,
    charset: "utf8mb4",
  });
  return host[POOL_KEY]!;
}

export async function q<T = Record<string, any>>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const [rows] = await getPool().execute(sql, params as never);
  return rows as T[];
}

export async function exec(
  sql: string,
  params: unknown[] = [],
): Promise<mysql.ResultSetHeader> {
  const [res] = await getPool().execute(sql, params as never);
  return res as mysql.ResultSetHeader;
}
