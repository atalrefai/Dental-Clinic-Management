// Server-only helpers for reading/writing the local .env file during first-time setup.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export type DbEnvConfig = {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};

export function getEnvFilePath(): string {
  return resolve(process.cwd(), ".env");
}

function escapeEnvValue(value: string): string {
  if (/^[A-Za-z0-9_./:@-]+$/.test(value)) return value;
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
}

export function readDbEnvFromProcess(): Partial<DbEnvConfig> {
  return {
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT ?? "3306"),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD ?? "",
    database: process.env.MYSQL_DATABASE,
  };
}

export function hasDbEnvConfigured(): boolean {
  const env = readDbEnvFromProcess();
  return !!(env.host && env.user && env.database);
}

export function applyDbEnvToProcess(config: DbEnvConfig): void {
  process.env.MYSQL_HOST = config.host;
  process.env.MYSQL_PORT = String(config.port);
  process.env.MYSQL_USER = config.user;
  process.env.MYSQL_PASSWORD = config.password;
  process.env.MYSQL_DATABASE = config.database;
  if (!process.env.AUTH_SESSION_DAYS) {
    process.env.AUTH_SESSION_DAYS = "14";
  }
}

export function writeEnvFile(config: DbEnvConfig): void {
  const sessionDays = process.env.AUTH_SESSION_DAYS ?? "14";
  const lines = [
    `MYSQL_HOST=${escapeEnvValue(config.host)}`,
    `MYSQL_PORT=${escapeEnvValue(String(config.port))}`,
    `MYSQL_USER=${escapeEnvValue(config.user)}`,
    `MYSQL_PASSWORD=${escapeEnvValue(config.password)}`,
    `MYSQL_DATABASE=${escapeEnvValue(config.database)}`,
    `AUTH_SESSION_DAYS=${escapeEnvValue(sessionDays)}`,
  ];

  const path = getEnvFilePath();
  const preserved: string[] = [];
  if (existsSync(path)) {
    const keepPrefixes = ["RESEND_", "NOTIFY_", "NODE_ENV"];
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const key = trimmed.split("=")[0]?.trim();
      if (!key) continue;
      if (key.startsWith("MYSQL_") || key === "AUTH_SESSION_DAYS") continue;
      if (keepPrefixes.some((p) => key.startsWith(p))) preserved.push(line);
    }
  }

  writeFileSync(path, [...lines, ...preserved].join("\n") + "\n", "utf8");
}
