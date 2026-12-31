import { date, dni, missing, parseCents, type DocumentRow, type Receipt } from "@repo/receipt";
import type { documents as d } from "./schema";

export type Row = typeof d.$inferSelect;

const types = ["boleta", "factura"] as const;
/** Textos sueltos de la IA o de la app 2.0.0 → comprobante. Lo que no se entiende queda en null. */
export function fromText(raw: Record<string, unknown>): Receipt {
  const text = (key: string) => {
    const v = raw[key];
    return (typeof v === "number" || typeof v === "string" ? String(v).trim() : "").slice(0, 200);
  };
  const issueDate = text("issueDate");
  // El OCR suele copiar el título completo: "BOLETA DE VENTA ELECTRÓNICA".
  const title = text("documentType").toLowerCase();
  return {
    issuerName: text("issuerName") || null,
    issuerRuc: text("issuerTaxId") || null,
    documentType: types.find((type) => title.startsWith(type)) ?? "unknown",
    documentNumber: text("documentNumber").toUpperCase().replace(/\s/g, "") || null,
    issueDate: date(issueDate) ? issueDate : null,
    buyerDoc: text("clientTaxId") || null,
    currency: /^(US|\$|D[OÓ]LAR)/i.test(text("currencyCode")) ? "USD" : "PEN",
    totalCents: parseCents(text("totalAmount")),
    igvCents: parseCents(text("igvAmount")),
  };
}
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
