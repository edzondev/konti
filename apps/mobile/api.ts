import type { DocumentRow, Failure } from "@repo/receipt";
import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { authClient } from "./core/auth-client";

const base = process.env.EXPO_PUBLIC_API_URL;
async function headers() {
  return {
    Cookie: await authClient.getCookie(),
    // Lets the Worker tell when nobody uses 2.0.0 anymore, which does not send its version.
    "X-Konti-App": Constants.expoConfig?.version ?? "",
  };
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message = "No se pudo completar la operación",
    public existing?: DocumentRow,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, method = "GET", body?: FormData | object): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(base + path, {
    method,
    credentials: "omit",
    headers: {
      ...(await headers()),
      ...(!form && body ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? body : JSON.stringify(body),
    // Reading with AI can take up to 45 seconds, on top of the upload.
    signal: AbortSignal.timeout(90_000),
  });
  if (res.status === 204) return undefined as T;
  const result = await res.json().catch(() => null);
  if (!res.ok || !result) throw new ApiError(res.status, result?.error, result?.existing);
  return result;
}

/** The receipt and, if it could not be read, why. */
export type Reading = DocumentRow & { failure: Failure | null };
export function upload(file: File, type: string, qr?: string) {
  const data = new FormData();
  // Expo's fetch does not accept { uri }: it reads the file through bytes().
  data.append("file", { name: file.name, type, bytes: () => file.bytes() } as unknown as Blob);
  if (qr) data.append("qr", qr);
  return api<Reading>("/documents", "POST", data);
}
/** Downloads the month's package and opens the share menu. */
export async function shareMonth(month: string) {
  const target = new File(Paths.cache, "Konti-" + month + ".zip");
  try {
    await File.downloadFileAsync(base + "/exports?month=" + month, target, {
      headers: await headers(),
      idempotent: true,
    });
    await shareAsync(target.uri, { mimeType: "application/zip" });
  } finally {
    if (target.exists) target.delete();
  }
}
