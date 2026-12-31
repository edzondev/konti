<p align="center">
  <img src="apps/landing/public/favicon.svg" width="104" alt="Konti" />
</p>

<h1 align="center">Konti</h1>

<p align="center">
  <strong>Send your accountant one ZIP at the end of the month.</strong><br>
  Photograph a receipt, check the details and keep the original with the numbers.
</p>

<p align="center">
  <a href="https://konti.dev/">Website</a> ·
  <a href="#local-development">Local development</a> ·
  <a href="README.es.md">Leer en español</a>
</p>

<p align="center">
  <img src="demo.svg" width="1000" alt="Sample month with two confirmed receipts. The ZIP includes both originals and an Excel file." /><br>
  <sub>Sample month with two confirmed receipts. The ZIP includes both originals and an Excel file.</sub>
</p>

A paper receipt from lunch and a supplier’s invoice belong in the same monthly report. Konti reads Peruvian receipts and invoices, lets you fix the details and includes only complete documents.

## From receipt to ZIP

1. **Capture.** Take a photo or choose one from the gallery. It stays on the phone until the server receives it, so nothing is lost without a connection.
2. **Check the details.** A valid QR skips the AI. Otherwise Workers AI reads the image. Check the currency and merchant carefully. The QR omits both, so Konti starts with soles and can reuse a name from an earlier receipt with the same RUC.
3. **Export.** Complete what is missing and review possible duplicates. Share the ZIP for the current month with an Excel file and the originals. A missing original appears in `ORIGINALES-AUSENTES.txt`.

The issue date determines the month. Until Konti reads it, the app uses the capture date in Lima. A receipt can move to a different month after processing.

## Local development

Use Node.js 24, pnpm 12.4.1 and an Expo SDK 58 development build. To work on the [public site](apps/landing) alone, install dependencies and run `pnpm --filter @repo/landing dev`.

```sh
git clone https://github.com/edzondev/konti.git
cd konti
pnpm install --frozen-lockfile
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
```

Set the Worker variables. Register the Google callback at `<BETTER_AUTH_URL>/api/auth/callback/google`. Use an HTTPS origin reachable from the phone.

```sh
pnpm --filter @repo/worker exec cf auth login
pnpm --filter @repo/worker db:migrate:local
pnpm --filter @repo/worker dev
```

The Worker runs on port 8787 and simulates D1 and R2 locally. AI reads still use your Cloudflare quota.

Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local` to the reachable Worker URL. In a second terminal, run `pnpm --filter @repo/mobile dev`.

`pnpm check` runs lint, formatting checks, type checks, tests and builds. The mobile build exports JavaScript bundles for Android and iOS. Worker tests use local D1.

## Inside the Worker

[Better Auth](apps/worker/src/index.ts) handles Google and Expo under `/api/auth`. Document, export and account routes require a session. Amounts are stored as integer cents. Whether a document is ready (read, complete and without an unresolved duplicate) is always calculated with the rules in [`packages/receipt`](packages/receipt/index.ts), never stored. Responses also carry the fields that app 2.0.0 expects, with amounts as text.

| Request                                            | Result                                                                                                                |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `POST /documents`                                  | Upload `file` and optional `qr` as multipart data. Reads it in the same request and returns `failure` if it could not |
| `GET /documents?month=YYYY-MM`                     | List that month’s documents                                                                                           |
| `GET /documents/pending`                           | List what still needs attention in any month, with the `missing` fields                                               |
| `GET /documents/:id` or `GET /documents/:id/image` | Read details or retrieve the original                                                                                 |
| `PATCH /documents/:id`                             | Correct fields. Only what changes is validated. `allowDuplicate: true` accepts a possible duplicate                   |
| `POST /documents/:id/retry`                        | Retry a failed read, with an optional `qr` in the JSON body                                                           |
| `GET /exports?month=YYYY-MM`                       | [Download a ZIP](apps/worker/src/export.ts) with the Excel file and the originals                                     |
| `GET /sends?month=YYYY-MM` or `POST /sends`        | List or record the packages shared with the accountant                                                                |
| `GET /me` or `PATCH /me`                           | Read the plan and the accountant’s email, or change the email                                                         |
| `DELETE /documents/:id` or `DELETE /me`            | Delete one document or the account and its originals                                                                  |

Uploads and retries share a limit of 30 per minute per user. `AI_READS_FREE` and `AI_READS_PAID` cap monthly AI reads per user and `AI_READS_GLOBAL` caps them across all users. When they run out, you can still enter details manually.

## Releases

GitHub Actions deploys everything. Disconnect Cloudflare Workers Builds from `konti-api` so nothing else publishes it.

| When                      | What deploys                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Push to `master`          | The API to `konti-api-develop`, with its own database and files ([CI develop](.github/workflows/ci-develop.yml)) |
| `v*` tag or a run by hand | The API to `api.konti.dev` and the website ([Deploy production](.github/workflows/deploy-production.yml))        |

In production, D1 migrations run before the new code and must work with the running version. A failed migration stops the deployment.

Set these in the repository, under **Settings > Environments**. The API token needs permission to edit Workers, D1 and R2, and routes for `konti.dev` in production.

| Environment  | Secrets                                                                                                               | Variables         |
| ------------ | --------------------------------------------------------------------------------------------------------------------- | ----------------- |
| `develop`    | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `BETTER_AUTH_SECRET`, `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `BETTER_AUTH_URL` |
| `production` | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`                                                                       |                   |

The production Worker keeps its own secrets in Cloudflare. Register `<BETTER_AUTH_URL>/api/auth/callback/google` with Google for each environment.

Every pull request runs lint, format, type and test checks in [CI](.github/workflows/ci-develop.yml). Workers Logs records every request. Failed AI reads are logged as `AI read failed`. Create the alerts under **Observability > Alerts** in Cloudflare, one for the Worker's error rate and one for that message.

For Android, set `EXPO_PUBLIC_API_URL=https://api.konti.dev` in the EAS `production` environment. The `preview` profile already points to the develop API. App builds are started by hand. For a test APK, run `eas build --platform android --profile preview`. From `apps/mobile` use `eas build --platform android --profile production` and `eas workflow:run submit-android.yml` for the closed Google Play test. Use `eas workflow:run update-android.yml` for compatible JavaScript-only changes without a version bump.
