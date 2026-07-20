import type { PageKey } from "../page-access";

export type HelpLocaleText = { en: string; ar: string };

export type HelpFieldItem = {
  name: HelpLocaleText;
  description: HelpLocaleText;
  /** Where this control appears on the page */
  location?: HelpLocaleText;
  /** Example value or usage */
  example?: HelpLocaleText;
  /** Links to illustration callout number */
  callout?: number;
};

export type HelpActionItem = {
  label: HelpLocaleText;
  description: HelpLocaleText;
  location?: HelpLocaleText;
  steps?: HelpLocaleText[];
  callout?: number;
};

export type HelpExampleItem = {
  title: HelpLocaleText;
  context?: HelpLocaleText;
  steps: HelpLocaleText[];
  outcome?: HelpLocaleText;
};

export type HelpTipItem = {
  type: "tip" | "warning" | "error";
  title?: HelpLocaleText;
  text: HelpLocaleText;
};

export type HelpRelatedLink = {
  path: string;
  labelKey: string;
  reason?: HelpLocaleText;
};

export type HelpVisualGuide = {
  scene: string;
  title: HelpLocaleText;
  description: HelpLocaleText;
};

export type HelpWorkflow = {
  title: HelpLocaleText;
  description?: HelpLocaleText;
  steps: { label: HelpLocaleText; detail: HelpLocaleText }[];
};

export type PageHelpDoc = {
  id: string;
  pageKey?: PageKey;
  title: HelpLocaleText;
  purpose: HelpLocaleText;
  overview: HelpLocaleText;
  /** @deprecated use visuals */
  mockup?: string;
  visuals?: HelpVisualGuide[];
  workflows?: HelpWorkflow[];
  fields?: HelpFieldItem[];
  actions?: HelpActionItem[];
  examples?: HelpExampleItem[];
  tips?: HelpTipItem[];
  related?: HelpRelatedLink[];
};
