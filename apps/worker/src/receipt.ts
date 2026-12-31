import { date, dni, missing, parseCents, type DocumentRow, type Receipt } from "@repo/receipt";
import * as v from "valibot";
import type { documents as d } from "./schema";

export type Row = typeof d.$inferSelect;

/** Un texto o número suelto, recortado. Lo que falte o tenga otro tipo queda vacío. */
const Text = v.fallback(
  v.pipe(
    v.union([v.string(), v.number()]),
    v.transform((value) => String(value).trim().slice(0, 200)),
  ),
  "",
);
/** Textos sueltos de la IA o de la app 2.0.0 → comprobante. Lo que no se entiende queda en null. */
const LooseReceipt = v.pipe(
  v.object({
    issuerName: Text,
    issuerTaxId: Text,
    documentType: Text,
    documentNumber: Text,
    issueDate: Text,
    clientTaxId: Text,
    currencyCode: Text,
    totalAmount: Text,
    igvAmount: Text,
  }),
  v.transform((raw): Receipt => ({
    issuerName: raw.issuerName || null,
    issuerRuc: raw.issuerTaxId || null,
    // El OCR suele copiar el título completo: "BOLETA DE VENTA ELECTRÓNICA".
    documentType:
      (["boleta", "factura"] as const).find((type) =>
        raw.documentType.toLowerCase().startsWith(type),
      ) ?? "unknown",
    documentNumber: raw.documentNumber.toUpperCase().replace(/\s/g, "") || null,
    issueDate: date(raw.issueDate) ? raw.issueDate : null,
    buyerDoc: raw.clientTaxId || null,
    currency: /^(US|\$|D[OÓ]LAR)/i.test(raw.currencyCode) ? "USD" : "PEN",
    totalCents: parseCents(raw.totalAmount),
    igvCents: parseCents(raw.igvAmount),
  })),
);
export const fromText = (raw: Record<string, unknown>) => v.parse(LooseReceipt, raw);

const text = v.nullable(
  v.pipe(
    v.string(),
    v.trim(),
    v.transform((value) => value.slice(0, 200) || null),
  ),
);
const cents = v.nullable(v.pipe(v.number(), v.safeInteger(), v.minValue(0)));
/** Los campos que envía la app al corregir. Aquí solo se revisa el tipo; el valor, en `invalid`. */
export const Changes = v.partial(
  v.object({
    issuerName: text,
    issuerRuc: text,
    documentType: v.picklist(["boleta", "factura", "unknown"]),
    documentNumber: v.pipe(
      text,
      v.transform((value) => value && value.toUpperCase().replace(/\s/g, "")),
    ),
    issueDate: text,
    buyerDoc: text,
    currency: v.picklist(["PEN", "USD"]),
    totalCents: cents,
    igvCents: cents,
  }),
);
/** En una boleta el IGV es opcional: si supera el total, se vacía. En una factura se corrige. */
export function withoutBadIgv(r: Receipt): Receipt {
  const bad = r.igvCents !== null && r.totalCents !== null && r.igvCents > r.totalCents;
  return bad && r.documentType === "boleta" ? { ...r, igvCents: null } : r;
}
export function receiptOf(row: Row): Receipt {
  const { issuerName, issuerRuc, documentType, documentNumber, issueDate, buyerDoc } = row;
  const { currency, totalCents, igvCents } = row;
  return {
    issuerName,
    issuerRuc,
    documentType,
    documentNumber,
    issueDate,
    buyerDoc,
    currency: currency ?? "PEN",
    totalCents,
    igvCents,
  };
}
/** Listo = leído, completo y sin duplicado por resolver. Se calcula siempre, nunca se guarda. */
export function isReady(row: Row) {
  return row.status === "ready" && !row.duplicateOfId && !missing(receiptOf(row)).length;
}
export function view(row: Row): DocumentRow & ReturnType<typeof legacyView> {
  const receipt = receiptOf(row);
  return {
    id: row.id,
    status: row.status === "ready" ? "ready" : "failed",
    ready: isReady(row),
    missing: missing(receipt),
    duplicateOfId: row.duplicateOfId,
    mimeType: row.mimeType,
    extractionSource: row.extractionSource,
    createdAt: row.createdAt.toISOString(),
    ...receipt,
    ...legacyView(row, receipt),
  };
}

// --- App 2.0.0: montos como texto, otros nombres y `confirmed`. Se borra cuando nadie la use. ---

const amount = (cents: number | null) => (cents === null ? null : (cents / 100).toFixed(2));
/** Un DNI en clientTaxId le impediría confirmar, así que solo se le envía un RUC. */
const legacyClient = (buyerDoc: string | null) => (buyerDoc && !dni(buyerDoc) ? buyerDoc : null);
function legacyView(row: Row, r: Receipt) {
  return { ...legacyFields(r), confirmed: isReady(row) };
}
function legacyFields(r: Receipt) {
  return {
    issuerTaxId: r.issuerRuc,
    clientTaxId: legacyClient(r.buyerDoc),
    currencyCode: r.currency,
    totalAmount: amount(r.totalCents),
    igvAmount: amount(r.igvCents),
  };
}
/** Las columnas anteriores se escriben a la vez que las nuevas hasta la siguiente publicación. */
export function columns(r: Receipt) {
  return { ...r, ...legacyFields(r) };
}
/** Traduce una corrección de la 2.0.0, que siempre envía el comprobante completo. */
export function fromLegacy(body: Record<string, unknown>, row: Row): Record<string, unknown> {
  if (!("issuerTaxId" in body)) return body;
  const receipt = fromText(body);
  // No conoce el DNI: si devuelve el campo vacío, no lo está borrando.
  if (!receipt.buyerDoc && row.buyerDoc && dni(row.buyerDoc)) receipt.buyerDoc = row.buyerDoc;
  return { ...receipt };
}
