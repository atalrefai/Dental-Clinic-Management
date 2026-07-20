import type { PageHelpDoc } from "../page-help.types";
import { dashboardDocs } from "./dashboard";
import { patientsDocs } from "./patients";
import { appointmentsDocs } from "./appointments";
import { treatmentsDocs } from "./treatments";
import { billingDocs } from "./billing";
import { inventoryDocs } from "./inventory";
import { hrDocs } from "./hr";
import { adminDocs } from "./admin";

/** All page help docs in sidebar / resolveHelpDoc order */
export const PAGE_HELP_DOCS = [
  ...dashboardDocs,
  ...patientsDocs,
  ...appointmentsDocs,
  ...adminDocs.filter((d) => d.id === "doctors-schedule"),
  ...treatmentsDocs,
  ...billingDocs,
  ...inventoryDocs,
  ...hrDocs,
  ...adminDocs.filter((d) => d.id !== "doctors-schedule"),
];

export {
  dashboardDocs,
  patientsDocs,
  appointmentsDocs,
  treatmentsDocs,
  billingDocs,
  inventoryDocs,
  hrDocs,
  adminDocs,
};
