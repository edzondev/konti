// Formato de la app 2.0.0: montos como texto y confirmación. Se borra al migrar las pantallas (tarea 5.5).
import { date, ruc } from "./index";

export const fields = [
  "issuerName",
  "issuerTaxId",
  "documentType",
  "documentNumber",
  "issueDate",
  "clientTaxId",
  "currencyCode",
  "totalAmount",
  "igvAmount",
] as const;
export type Field = (typeof fields)[number];
export type Receipt = Record<Field, string | null>;
export type DocumentRow = Receipt & {
  id: string;
  status: "failed" | "ready" | "pending";
  confirmed: boolean;
  duplicateOfId: string | null;
  mimeType: string;
  extractionSource: string | null;
  createdAt: string;
};

function amount(value: string) {
  return /^\d{1,12}(\.\d{1,2})?$/.test(value);
}
export function invalid(d: Receipt) {
  const valid: Record<Field, boolean> = {
    issuerName: !!d.issuerName?.trim(),
    issuerTaxId: ruc(d.issuerTaxId ?? ""),
    documentType: d.documentType === "boleta" || d.documentType === "factura",
    documentNumber: /^[A-Z0-9]{1,4}-\d{1,8}$/.test(d.documentNumber ?? ""),
    issueDate: date(d.issueDate ?? ""),
    clientTaxId: d.clientTaxId ? ruc(d.clientTaxId) : d.documentType !== "factura",
    currencyCode: d.currencyCode === "PEN" || d.currencyCode === "USD",
    totalAmount: amount(d.totalAmount ?? "") && Number(d.totalAmount) > 0,
    igvAmount:
      amount(d.igvAmount ?? "") &&
      (!amount(d.totalAmount ?? "") || Number(d.igvAmount) <= Number(d.totalAmount)),
  };
  return fields.filter((k) => !valid[k]);
}
