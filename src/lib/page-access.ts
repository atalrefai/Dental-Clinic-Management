/** Shared page-access catalog (sidebar keys + default role grants). */

export const SYSTEM_ROLES = [
  "admin",
  "dentist",
  "receptionist",
  "accountant",
  "inventory",
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];

export type PageKey =
  | "dashboard"
  | "patients"
  | "appointments"
  | "doctors-schedule"
  | "treatments"
  | "invoices"
  | "claims"
  | "inventory"
  | "suppliers"
  | "hr"
  | "employees"
  | "payroll"
  | "reports"
  | "audit"
  | "notifications"
  | "setup";

export interface PageDef {
  key: PageKey;
  /** Route path used by the sidebar Link */
  path: `/${string}`;
  /** Translation key for the label */
  labelKey: string;
  /** Roles that can see this page by default (before DB overrides) */
  defaultRoles: SystemRole[] | "all";
}

export const APP_PAGES: PageDef[] = [
  { key: "dashboard", path: "/dashboard", labelKey: "dashboard", defaultRoles: "all" },
  { key: "patients", path: "/patients", labelKey: "patients", defaultRoles: "all" },
  { key: "appointments", path: "/appointments", labelKey: "appointments", defaultRoles: "all" },
  {
    key: "doctors-schedule",
    path: "/doctors-schedule",
    labelKey: "doctors_schedule",
    defaultRoles: ["admin", "receptionist", "dentist"],
  },
  {
    key: "treatments",
    path: "/treatments",
    labelKey: "treatments",
    defaultRoles: ["admin", "dentist", "receptionist"],
  },
  {
    key: "invoices",
    path: "/invoices",
    labelKey: "invoices",
    defaultRoles: ["admin", "accountant", "receptionist"],
  },
  {
    key: "claims",
    path: "/claims",
    labelKey: "claims",
    defaultRoles: ["admin", "accountant", "receptionist"],
  },
  {
    key: "inventory",
    path: "/inventory",
    labelKey: "inventory",
    defaultRoles: ["admin", "inventory", "dentist"],
  },
  {
    key: "suppliers",
    path: "/suppliers",
    labelKey: "suppliers",
    defaultRoles: ["admin", "inventory"],
  },
  /** Employee self-service HR portal */
  { key: "hr", path: "/hr", labelKey: "hr_portal", defaultRoles: "all" },
  /** Admin HR management */
  { key: "employees", path: "/employees", labelKey: "employees_access", defaultRoles: ["admin"] },
  {
    key: "payroll",
    path: "/payroll",
    labelKey: "payroll",
    defaultRoles: ["admin", "accountant"],
  },
  { key: "reports", path: "/reports", labelKey: "reports", defaultRoles: "all" },
  { key: "audit", path: "/audit", labelKey: "audit_log", defaultRoles: ["admin"] },
  {
    key: "notifications",
    path: "/notifications",
    labelKey: "notifications",
    defaultRoles: ["admin"],
  },
  { key: "setup", path: "/setup", labelKey: "setup", defaultRoles: ["admin"] },
];

export { generateRandomPassword } from "./password-utils";

export function defaultRolesForPage(page: PageDef): SystemRole[] {
  return page.defaultRoles === "all" ? [...SYSTEM_ROLES] : [...page.defaultRoles];
}

/** Build the full default matrix: role → set of page keys */
export function buildDefaultAccessMatrix(): Record<SystemRole, PageKey[]> {
  const matrix = Object.fromEntries(SYSTEM_ROLES.map((r) => [r, [] as PageKey[]])) as Record<
    SystemRole,
    PageKey[]
  >;
  for (const page of APP_PAGES) {
    for (const role of defaultRolesForPage(page)) {
      matrix[role].push(page.key);
    }
  }
  return matrix;
}

export function pageKeyFromPath(pathname: string): PageKey | null {
  const match = APP_PAGES.find(
    (p) => pathname === p.path || pathname.startsWith(p.path + "/"),
  );
  return match?.key ?? null;
}
