import type { Failure } from "@repo/receipt";
import { router } from "expo-router";

export type ReceiptParams = {
  id: string;
  /** Recién tomado: se abre sobre la cámara. */
  nueva?: "1";
  failure?: Failure;
  modo?: "ver" | "corregir" | "eliminar";
};
export const openReceipt = (params: ReceiptParams) =>
  router.push({ pathname: "/comprobante/[id]", params });
