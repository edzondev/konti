import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "konti-api",
    compatibilityDate: "2026-12-31",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "src/index.ts",
    domains: ["api.konti.dev"],
    // Todas las peticiones: con una muestra, los avisos de errores perderían casos.
    observability: { enabled: true, logs: { headSamplingRate: 1 } },
    env: {
      GOOGLE_WEB_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      // No es confidencial, pero en local .dev.vars solo sustituye a los secretos.
      BETTER_AUTH_URL: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      // Lecturas con IA por mes: por usuario según su plan y entre todos. Los topes por plan son
      // provisionales hasta tener datos reales de uso (ADR 0003).
      AI_READS_FREE: bindings.text("100"),
      AI_READS_PAID: bindings.text("500"),
      AI_READS_GLOBAL: bindings.text("1000"),
      AI: bindings.ai(),
      DB: bindings.d1({
        id: "f5822460-a9ee-4e2d-a911-58dbc7e418a8",
        name: "konti",
      }),
      FILES: bindings.r2({
        name: "app-konti",
      }),
      UPLOADS: bindings.rateLimit({
        namespace: "1001",
        simple: { limit: 30, period: 60 },
      }),
    },
  },
});
