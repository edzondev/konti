import type { DocumentRow } from "@repo/receipt";
import { Directory, File, Paths } from "expo-file-system";
import { api, ApiError, upload, type Reading } from "../api";

/** Una foto guardada en el teléfono hasta que el servidor la reciba (ADR 0005). */
export type Pending = {
  id: string;
  userId: string;
  file: string;
  type: string;
  qr?: string;
  /** El comprobante sin leer que esta foto reemplaza. */
  replaces?: string;
  attempts: number;
  /** "rejected": el servidor no acepta el archivo, así que no se reintenta. */
  state: "pending" | "rejected";
};
export type Photo = Pick<Pending, "type" | "qr" | "replaces"> & { uri: string };

const folder = new Directory(Paths.document, "pendientes");
const list = new File(folder, "lista.json");
const draft = () => new File(folder, "lista.tmp.json");
const photo = (item: Pending) => new File(folder, item.file);

export function pending(userId?: string): Pending[] {
  // Al reemplazar la lista se borra la anterior: si la app se cerró ahí, vale el temporal.
  const source = list.exists ? list : draft();
  if (!source.exists) return [];
  try {
    const items: Pending[] = JSON.parse(source.textSync());
    return items.filter((item) => !userId || item.userId === userId);
  } catch {
    return []; // La app se cerró mientras escribía la primera lista.
  }
}
// Todo es síncrono para que dos cambios a la vez no se pisen.
function save(items: Pending[]) {
  const next = draft();
  next.writeSync(JSON.stringify(items));
  next.moveSync(list, { overwrite: true });
}
const update = (item: Pending) => save(pending().map((x) => (x.id === item.id ? item : x)));
export function discard(item: Pending) {
  save(pending().filter((x) => x.id !== item.id));
  const file = photo(item);
  if (file.exists) file.delete();
}
export const discardAll = (userId: string) => pending(userId).forEach(discard);

export async function keep({ uri, ...rest }: Photo, userId: string) {
  folder.create({ intermediates: true, idempotent: true });
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const file = id + "." + rest.type.split("/")[1];
  const item: Pending = { ...rest, id, userId, file, attempts: 0, state: "pending" };
  await new File(uri).copy(photo(item));
  save([...pending(), item]);
  return item;
}

export type Sent =
  | { kind: "saved"; row: Reading }
  | { kind: "repeated"; row: DocumentRow }
  | { kind: "rejected" }
  /** Sigue en el teléfono. `status` es 0 si no hubo respuesta. */
  | { kind: "kept"; status: number };

const sending = new Set<string>();
export async function send(item: Pending): Promise<Sent> {
  sending.add(item.id);
  try {
    const row = await upload(photo(item), item.type, item.qr);
    discard(item);
    // La foto nueva ya está guardada; si esto falla, el usuario puede eliminar la anterior.
    if (item.replaces) await api("/documents/" + item.replaces, "DELETE").catch(() => {});
    return { kind: "saved", row };
  } catch (error) {
    const { status, existing } = error instanceof ApiError ? error : { status: 0 };
    if (status === 409 && existing) {
      discard(item);
      // Un intento anterior sí llegó, aunque no se recibió la respuesta.
      if (item.attempts) return { kind: "saved", row: { ...existing, failure: null } };
      return { kind: "repeated", row: existing };
    }
    const rejected = status === 400 || status === 413;
    update({ ...item, attempts: item.attempts + 1, state: rejected ? "rejected" : "pending" });
    return rejected ? { kind: "rejected" } : { kind: "kept", status };
  } finally {
    sending.delete(item.id);
  }
}
/** Sube lo pendiente, una foto a la vez, y se detiene en la primera que no sale. */
export async function flush(userId: string) {
  for (const item of pending(userId)) {
    if (item.state === "rejected" || sending.has(item.id)) continue;
    if ((await send(item)).kind === "kept") return;
  }
}
