import { enUS } from "./en-us";
import { ptBR } from "./pt-br";
import { esES } from "./es-es";
import type { LocaleCode, SiteCopy } from "./types";

export const LOCALES: Record<LocaleCode, SiteCopy> = {
  "en-us": enUS,
  "pt-br": ptBR,
  "es-es": esES
};

export const LOCALE_LIST: SiteCopy[] = [enUS, ptBR, esES];

export type { LocaleCode, SiteCopy };
