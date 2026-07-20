import type { PageHelpDoc } from "./page-help.types";
import { PAGE_HELP_DOCS } from "./docs";

const DOC_BY_ID = new Map(PAGE_HELP_DOCS.map((d) => [d.id, d]));

export { PAGE_HELP_DOCS };

export function resolveHelpDoc(pathname: string) {
  if (/^\/patients\/\d+/.test(pathname)) return DOC_BY_ID.get("patients-detail") ?? DOC_BY_ID.get("patients");
  if (/^\/invoices\/\d+/.test(pathname)) return DOC_BY_ID.get("invoices-detail") ?? DOC_BY_ID.get("invoices");
  const segment = pathname.split("/").filter(Boolean)[0] ?? "dashboard";
  const byPage = PAGE_HELP_DOCS.find((d) => d.pageKey === segment || d.id === segment);
  return byPage ?? DOC_BY_ID.get("dashboard");
}

export function getHelpDocById(id: string) {
  return DOC_BY_ID.get(id);
}

export type { PageHelpDoc };
