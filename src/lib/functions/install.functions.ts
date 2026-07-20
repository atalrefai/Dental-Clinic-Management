import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dbConfigSchema = z.object({
  host: z.string().min(1).max(255),
  port: z.coerce.number().int().min(1).max(65535),
  user: z.string().min(1).max(128),
  password: z.string(),
  database: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_]+$/),
});

export const getInstallStatusFn = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { getInstallStatus } = await import("../install.server");
    const status = await getInstallStatus();
    return {
      needsInstall: status.needsInstall,
      dbConfigured: status.dbConfigured,
      defaults: {
        host: status.defaults.host,
        port: status.defaults.port,
        user: status.defaults.user,
        password: "",
        database: status.defaults.database,
      },
    };
  } catch {
    return {
      needsInstall: true,
      dbConfigured: false,
      defaults: {
        host: "localhost",
        port: 3306,
        user: "root",
        password: "",
        database: "clinic",
      },
    };
  }
});

const completeInstallSchema = z
  .object({
    db: dbConfigSchema,
    adminPassword: z.string().min(10).max(128),
    confirmPassword: z.string().min(10).max(128),
  })
  .refine((v) => v.adminPassword === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const testInstallConnectionFn = createServerFn({ method: "POST" })
  .validator(dbConfigSchema)
  .handler(async ({ data }) => {
    const { assertSameOrigin, assertInstallAllowed, assertInstallRateLimit } = await import("../auth.server");
    const { testDbConnection } = await import("../install.server");
    assertSameOrigin();
    assertInstallRateLimit();
    await assertInstallAllowed();
    return testDbConnection(data);
  });

export const completeInstallFn = createServerFn({ method: "POST" })
  .validator(completeInstallSchema)
  .handler(async ({ data }) => {
    const { assertSameOrigin, assertInstallAllowed, assertInstallRateLimit } = await import("../auth.server");
    const { assertPasswordPolicy } = await import("../password-utils");
    const { runInstallation } = await import("../install.server");
    assertSameOrigin();
    assertInstallRateLimit();
    assertPasswordPolicy(data.adminPassword);
    await assertInstallAllowed();
    return runInstallation(data.db, data.adminPassword);
  });
