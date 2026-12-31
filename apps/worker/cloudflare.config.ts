import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "konti-api",
    compatibilityDate: "2026-12-31",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "src/index.ts",
    domains: ["api.konti.dev"],
    // Every request: with a sample, the error alerts would miss cases.
    observability: { enabled: true, logs: { headSamplingRate: 1 } },
    env: {
      GOOGLE_WEB_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      // Not confidential, but locally .dev.vars only overrides secrets.
      BETTER_AUTH_URL: bindings.secret(),
      BETTER_AUTH_SECRET: bindings.secret(),
      // AI reads per month: per user, by plan, and across all users. The limits per plan are
      // provisional until there is real usage data (ADR 0003).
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
