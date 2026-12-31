import { date, dni, missing, parseCents, type DocumentRow, type Receipt } from "@repo/receipt";
import * as v from "valibot";
import type { documents as d } from "./schema";

export type Row = typeof d.$inferSelect;

/** A loose text or number, trimmed. Anything missing or of another type becomes empty. */
const Text = v.fallback(
  v.pipe(
    v.union([v.string(), v.number()]),
    v.transform((value) => String(value).trim().slice(0, 200)),
  ),
  "",
);
/** Loose texts from the AI or app 2.0.0 → receipt. Whatever cannot be understood becomes null. */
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
    // OCR tends to copy the whole title: "BOLETA DE VENTA ELECTRÓNICA".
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
/** The fields the app sends when correcting. Only types are checked here; values, in `invalid`. */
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
/** On a boleta the IGV is optional: above the total, it is cleared. On a factura it is corrected. */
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
/** Ready = read, complete and with no duplicate to resolve. Always computed, never stored. */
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

// --- App 2.0.0: amounts as text, other names and `confirmed`. Remove once nobody uses it. ---

const amount = (cents: number | null) => (cents === null ? null : (cents / 100).toFixed(2));
/** A DNI in clientTaxId would prevent it from confirming, so it only gets a RUC. */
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
/** The old columns are written along with the new ones until the next release. */
export function columns(r: Receipt) {
  return { ...r, ...legacyFields(r) };
}
/** Translates a correction from 2.0.0, which always sends the whole receipt. */
export function fromLegacy(body: Record<string, unknown>, row: Row): Record<string, unknown> {
  if (!("issuerTaxId" in body)) return body;
  const receipt = fromText(body);
  // It does not know about the DNI: sending the field empty does not mean deleting it.
  if (!receipt.buyerDoc && row.buyerDoc && dni(row.buyerDoc)) receipt.buyerDoc = row.buyerDoc;
  return { ...receipt };
}
