import {
  focusManager,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { monthInLima, parseQr, type DocumentRow } from "@repo/receipt";
import { scanFromURLAsync } from "expo-camera";
import { useEffect } from "react";
import { AppState } from "react-native";
import { api, shareMonth, type Reading } from "../api";
import { useUser } from "./account";
import { discard, flush, keep, pending, send, type Pending, type Photo } from "./outbox";

const path = (id: string) => "/documents/" + id;
const refresh = (cache: QueryClient) =>
  Promise.all(["documents", "outbox"].map((key) => cache.invalidateQueries({ queryKey: [key] })));
function remember(cache: QueryClient, row: DocumentRow) {
  cache.setQueryData(["document", row.id], row);
  return refresh(cache);
}

export const useMonth = (month = monthInLima()) =>
  useQuery({
    queryKey: ["documents", month],
    queryFn: () => api<DocumentRow[]>("/documents?month=" + month),
  });
/** Los meses que tienen comprobantes, y cuántos están listos en cada uno. */
export const useMonths = () =>
  useQuery({
    queryKey: ["documents", "months"],
    queryFn: () => api<{ month: string; ready: number }[]>("/documents/months"),
  });
export const usePending = () =>
  useQuery({
    queryKey: ["documents", "pending"],
    queryFn: () => api<DocumentRow[]>("/documents/pending"),
  });
export const useDocument = (id: string) =>
  useQuery({ queryKey: ["document", id], queryFn: () => api<DocumentRow>(path(id)) });

export function useRetry() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ id, qr }: { id: string; qr?: string }) =>
      api<Reading>(path(id) + "/retry", "POST", { qr }),
    onSuccess: (row) => remember(cache, row),
  });
}
type Changes = Partial<DocumentRow> & { allowDuplicate?: boolean };
export function useCorrect(id: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (changes: Changes) => api<DocumentRow>(path(id), "PATCH", changes),
    onSuccess: (row) => remember(cache, row),
  });
}
export function useRemove(id: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: () => api(path(id), "DELETE"),
    onSuccess: () => refresh(cache),
  });
}

async function findQr(uri: string) {
  const codes = await scanFromURLAsync(uri, ["qr"]).catch(() => []);
  return codes.find((code) => parseQr(code.data))?.data;
}
/** Guarda la foto en el teléfono y la sube. */
export function useCapture() {
  const cache = useQueryClient();
  const user = useUser();
  return useMutation({
    mutationFn: async (photo: Photo) =>
      send(await keep({ ...photo, qr: photo.qr ?? (await findQr(photo.uri)) }, user!.id)),
    onSuccess: (sent) => ("row" in sent ? remember(cache, sent.row) : refresh(cache)),
  });
}
/** Las fotos de este usuario que siguen en el teléfono. */
export function useOutbox() {
  const cache = useQueryClient();
  const user = useUser();
  const { data = [] } = useQuery({
    queryKey: ["outbox"],
    queryFn: () => (user ? pending(user.id) : []),
  });
  return {
    waiting: data.filter((item) => item.state === "pending").length,
    rejected: data.find((item) => item.state === "rejected"),
    discard(item: Pending) {
      discard(item);
      void refresh(cache);
    },
  };
}
/** Al abrir la app y al volver a ella: sube lo pendiente y refresca las consultas. */
export function useResume() {
  const cache = useQueryClient();
  const userId = useUser()?.id;
  useEffect(() => {
    if (!userId) return;
    const upload = () => {
      if (pending(userId).length) void flush(userId).then(() => refresh(cache));
    };
    upload();
    const listener = AppState.addEventListener("change", (state) => {
      focusManager.setFocused(state === "active");
      if (state === "active") upload();
    });
    return () => listener.remove();
  }, [cache, userId]);
}

const lastSend = (month: string) =>
  api<{ sentAt: string }[]>("/sends?month=" + month).then(([last]) => last?.sentAt ?? null);
export const useLastSend = (month = monthInLima()) =>
  useQuery({ queryKey: ["sends", month], queryFn: () => lastSend(month) });
export function useShareMonth(month: string) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await shareMonth(month);
      // El paquete ya salió del teléfono: si no se pudo anotar, no es un error para el usuario.
      await api("/sends", "POST", { month }).catch(() => {});
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: ["sends", month] }),
  });
}
/** El total de lo que está listo, sin mezclar soles con dólares. */
export function totals(rows: DocumentRow[]) {
  const ready = rows.filter((row) => row.ready);
  const sum = (currency: DocumentRow["currency"]) =>
    ready.reduce((n, row) => n + (row.currency === currency ? (row.totalCents ?? 0) : 0), 0);
  return { ready, soles: sum("PEN"), dollars: sum("USD") };
}
