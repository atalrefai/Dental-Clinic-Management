import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { exportSchemaSqlDocument } from "../src/lib/schema.server.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, "docs/mysql-schema.sql");

writeFileSync(out, exportSchemaSqlDocument(), "utf8");
console.log(`Synced ${out}`);
