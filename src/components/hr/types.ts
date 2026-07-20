export type HrTab =
  | "overview"
  | "employees"
  | "org"
  | "leave"
  | "attendance"
  | "documents"
  | "users"
  | "pages";

export type EmployeeRow = {
  id: number;
  employee_no?: string | null;
  full_name: string;
  role: string;
  department?: string | null;
  work_location?: string | null;
  specialty?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  nationality?: string | null;
  emirates_id?: string | null;
  doh_license_no?: string | null;
  passport_no?: string | null;
  passport_expiry?: string | null;
  visa_no?: string | null;
  visa_expiry?: string | null;
  bank_name?: string | null;
  bank_iban?: string | null;
  dob?: string | null;
  gender?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  notes?: string | null;
  salary: number;
  hire_date?: string | null;
  contract_type?: string | null;
  contract_end?: string | null;
  probation_end?: string | null;
  reporting_to?: number | null;
  manager_name?: string | null;
  status: string;
  login_username?: string | null;
  system_role?: string | null;
};

export function toDateInput(v?: string | null) {
  if (!v) return "";
  return String(v).slice(0, 10);
}

export function toTimeInput(v?: string | null) {
  if (!v) return "";
  return String(v).slice(0, 5);
}

export const DEPARTMENTS = [
  "Clinical",
  "Reception",
  "Administration",
  "Finance",
  "Inventory",
  "Hygiene",
  "Nursing",
] as const;

export const DOC_TYPES = [
  "Emirates ID",
  "Passport",
  "Visa / Residence",
  "Contract",
  "DOH License",
  "Certificate",
  "Other",
] as const;
