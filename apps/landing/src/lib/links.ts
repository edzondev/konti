import { legalEntity } from "./legal-entity";

/** Google Play listing. The button stays disabled until `launch.available`. */
export const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.konti.app";

export const CONTACT_EMAIL = legalEntity.contactEmail;

/** Paths with trailing slash (matches `trailingSlash: 'always'`). */
export const routes = {
  home: "/",
  terms: "/terminos/",
  privacy: "/privacidad/",
  howItWorks: "/#como-funciona",
  whyKonti: "/#por-que-konti",
  faq: "/#preguntas",
  download: "/#descargar",
} as const;
