import type { HelpLocaleText } from "./page-help.types";
import type { Lang } from "../translations";

export const T = (en: string, ar: string): HelpLocaleText => ({ en, ar });

export function pick(text: HelpLocaleText, lang: Lang) {
  return lang === "ar" ? text.ar : text.en;
}
