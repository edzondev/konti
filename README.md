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
npm config set "//npm.pkg.github.com/:_authToken=$NPM_TOKEN_GOOGLE_SIGN_IN"
pnpm install --frozen-lockfile
cp apps/worker/.dev.vars.example apps/worker/.dev.vars
```

`NPM_TOKEN_GOOGLE_SIGN_IN` is the token of the [Google sign-in license](https://react-native-google-signin.github.io/docs/install). It is also a GitHub Actions secret and an EAS environment variable.

Set the Worker variables. In Google Cloud, create an Android client with the package `com.konti.app` and the SHA-1 of the key that signs the app. Use an HTTPS origin reachable from the phone.

```sh
pnpm --filter @repo/worker exec cf auth login
pnpm --filter @repo/worker db:migrate:local
pnpm --filter @repo/worker dev
```

The Worker runs on port 8787 and simulates D1 and R2 locally. AI reads still use your Cloudflare quota.

In `apps/mobile/.env.local`, set `EXPO_PUBLIC_API_URL` to the reachable Worker URL and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the same value as the Worker's `GOOGLE_WEB_CLIENT_ID`. In a second terminal, run `pnpm --filter @repo/mobile dev`.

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

Nothing deploys automatically: CI only checks the code. To publish by hand, run `pnpm --filter @repo/worker deploy:prod` for the API and `pnpm --filter @repo/landing run deploy` for the website. D1 migrations run before the new code and must work with the running version. If one fails, the deployment stops.

The Worker configuration needs an explicit `--mode` (`dev` or `prod`), so no command publishes to production by accident. Its secrets live in Cloudflare. The app published before 2.1.0 signs in through the browser, so production keeps the Google callback `https://api.konti.dev/api/auth/callback/google` and `GOOGLE_CLIENT_SECRET`.

Every pull request runs lint, format, type and test checks in [CI](.github/workflows/ci.yml). Workers Logs records every request. Failed AI reads are logged as `AI read failed`. Create the alerts under **Observability > Alerts** in Cloudflare, one for the Worker's error rate and one for that message.

For Android, set `EXPO_PUBLIC_API_URL=https://api.konti.dev`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `NPM_TOKEN_GOOGLE_SIGN_IN` in the EAS `preview` and `production` environments. App builds are started by hand. For a test APK, run `eas build --platform android --profile preview`. From `apps/mobile` use `eas build --platform android --profile production` and `eas workflow:run submit-android.yml` for the closed Google Play test. Use `eas workflow:run update-android.yml` for compatible JavaScript-only changes without a version bump.
