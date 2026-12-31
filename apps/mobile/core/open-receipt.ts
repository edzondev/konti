import type { Failure } from "@repo/receipt";
import { router } from "expo-router";

export type ReceiptParams = {
  id: string;
  /** Just taken: it opens over the camera. */
  justTaken?: "1";
  failure?: Failure;
  mode?: "view" | "correct" | "remove";
};
export const openReceipt = (params: ReceiptParams) =>
  router.push({ pathname: "/receipt/[id]", params });
