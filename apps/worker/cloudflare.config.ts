import assert from "node:assert/strict";
import { bindings, defineConfig } from "cf/config";

const databases = {
  // Only names the simulated database: `pnpm db:migrate:local` uses the same ID.
  dev: { id: "7071e577-d93e-4a77-ad40-b64d0de58fc1" },
  // The first deploy creates it by name, and the bucket too.
  develop: { name: "konti-develop" },
  prod: { id: "f5822460-a9ee-4e2d-a911-58dbc7e418a8", name: "konti" },
};

export default defineConfig(({ mode }) => {
  // Without a mode nothing is deployed: production has to be asked for by name.
  assert(mode === "dev" || mode === "develop" || mode === "prod", "Use --mode develop or prod.");
  const prod = mode === "prod";
  return {
    worker: {
      name: prod ? "konti-api" : "konti-api-develop",
      compatibilityDate: "2026-12-30",
      compatibilityFlags: ["nodejs_compat"],
      entrypoint: "src/index.ts",
      domains: prod ? ["api.konti.dev"] : [],
      workersDev: !prod,
      previewUrls: false,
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
        DB: bindings.d1(databases[mode]),
        FILES: bindings.r2({ name: prod ? "app-konti" : "konti-develop" }),
        UPLOADS: bindings.rateLimit({
          namespace: prod ? "1001" : "1002",
          simple: { limit: 30, period: 60 },
        }),
      },
    },
  };
});
