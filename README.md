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
  <img src="demo.svg" width="1000" alt="Sample month with two confirmed receipts. The ZIP includes both originals and a CSV." /><br>
  <sub>Sample month with two confirmed receipts. The ZIP includes both originals and a CSV.</sub>
</p>

A paper receipt from lunch and a supplier’s PDF belong in the same monthly report. Konti reads Peruvian receipts and invoices, lets you fix the details and includes only complete documents.

## From receipt to ZIP

1. **Capture or import.** Take a photo or share a JPG, PNG, WebP or PDF up to 10 MiB with the mobile app.
2. **Check the details.** A valid QR skips the AI. Otherwise Workers AI reads the image or the text in the PDF. Enter scanned PDFs without readable text by hand. Check the currency and merchant carefully. The QR omits both, so Konti starts with soles and can reuse a name from an earlier receipt with the same RUC.
3. **Export.** Complete what is missing and review possible duplicates. Select a month and share the ZIP with an Excel file and the originals. A missing original appears in `ORIGINALES-AUSENTES.txt`.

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
pnpm --filter @repo/worker db:migrate --local
pnpm --filter @repo/worker dev
```

**Keep `--local` on the migration command. Omitting it targets production.** The Worker runs on port 8787 and simulates D1 and R2 locally. AI reads still use your Cloudflare quota.

Set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local` to the reachable Worker URL. In a second terminal, run `pnpm --filter @repo/mobile dev`. Rebuild the native client after changing file sharing support.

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
| `POST /documents/:id/retry`                        | Retry a failed read                                                                                                   |
| `GET /exports?month=YYYY-MM`                       | [Download a ZIP](apps/worker/src/export.ts) with the Excel file and the originals                                     |
| `GET /sends?month=YYYY-MM` or `POST /sends`        | List or record the packages shared with the accountant                                                                |
| `GET /me` or `PATCH /me`                           | Read the plan and the accountant’s email, or change the email                                                         |
| `DELETE /documents/:id` or `DELETE /me`            | Delete one document or the account and its originals                                                                  |

Uploads and retries share a limit of 30 per minute per user. `AI_READS_FREE` and `AI_READS_PAID` cap monthly AI reads per user and `AI_READS_GLOBAL` caps them across all users. When they run out, you can still enter details manually.

## Releases

Worker changes on `master` deploy to `api.konti.dev` through Cloudflare Workers Builds. D1 migrations run before the new code and must work with the running version. A failed migration stops deployment. Configure the secrets from the example in the Worker settings and register `https://api.konti.dev/api/auth/callback/google` with Google.

For Android, set `EXPO_PUBLIC_API_URL=https://api.konti.dev` in EAS. From `apps/mobile` use `eas build --platform android --profile production` and `eas workflow:run submit-android.yml` for the closed Google Play test. Use `eas workflow:run update-android.yml` for compatible JavaScript-only changes without a version bump.
