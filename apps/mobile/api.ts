import type { DocumentRow, Failure } from "@repo/receipt";
import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { authClient } from "./core/auth-client";

const base = process.env.EXPO_PUBLIC_API_URL;
async function headers() {
  return {
    Cookie: await authClient.getCookie(),
    // Permite saber desde el Worker cuándo ya nadie usa la 2.0.0, que no envía la versión.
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
    // La lectura con IA puede tardar hasta 45 segundos, además de la subida.
    signal: AbortSignal.timeout(90_000),
  });
  if (res.status === 204) return undefined as T;
  const result = await res.json().catch(() => null);
  if (!res.ok || !result) throw new ApiError(res.status, result?.error, result?.existing);
  return result;
}

/** El comprobante y, si no se pudo leer, por qué. */
export type Reading = DocumentRow & { failure: Failure | null };
export function upload(file: File, type: string, qr?: string) {
  const data = new FormData();
  // El fetch de Expo no acepta { uri }: lee el archivo con bytes().
  data.append("file", { name: file.name, type, bytes: () => file.bytes() } as unknown as Blob);
  if (qr) data.append("qr", qr);
  return api<Reading>("/documents", "POST", data);
}
/** Descarga el paquete del mes y abre el menú de compartir. */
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
