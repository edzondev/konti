# Konti · baseline 5825c8b (2026-12-16)

## Inventory

- Local master matches edzondev/konti-app despite origin's old alias.
- pnpm 12.4.1 and Node 24.22.1 install the frozen lockfile across five projects.
- Turbo coordinates local scripts, with no versioned CI workflows.
- packages/typescript-config provides shared options, but three generations of TypeScript coexist.
- apps/api authenticates with Google and Better Auth, stores data in Postgres with Drizzle and uploads objects over S3.
- apps/mobile combines Expo Router, a local cache, the native camera, review and the month's queries.
- apps/landing generates three Astro pages and a demo with the previous product's messages.

## Running it

- The API and the website build; mobile has no build script.
- Typecheck passes one project at a time; in parallel the compiler loses the declarations in dist (TS6053).
- 86 server tests and 82 mobile tests pass, with simulated warnings for failed requests, QR and timeout.
- The linter reports 136 errors, 94 warnings (including non-null assertions) and one informational notice.
- Metro responds on 8081 after rebuilding an empty cache, with no device connected to validate screens.
- The API aborts because TYPESAFE_API_KEY is missing, although there is a Mistral key.
- Knip 6.56 detects two unused devDependencies, one undeclared reference, 17 exports and three types with no external consumers.

## Remove

- The previous server, HTTP adapter, external multipart, S3 SDK and previous deployment, once the Worker's tests pass.
- The local limit, server telemetry and queueless extraction, because they do not survive a request's life cycle.
- The second OCR provider, field arbitration and classification, because QR, one AI model and human review are enough.
- The summary, spending suggestions, manual classification and tax calculations, because they fall outside the monthly delivery.
- The initial dashboard, device management, future options and JSON download, because they duplicate or distract from the main flow.
- The full editor and the heuristic that sorts QR amounts, because they hide reading errors.
- The mau CLI, source-map-support, the reference to expo-system-ui and the internal exports of the demo, date helpers, queries and schemas flagged by Knip.
- Versioned incremental metadata, end-to-end tests, extra font weights and the previous formatter's configuration.
- Both editor configurations and the Maestro scenario were already deleted locally before starting.
- Keep historical migrations and earlier data for compatibility, without publishing obsolete fields.
