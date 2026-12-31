import { tz } from "@date-fns/tz";
import { format, isValid, parseISO } from "date-fns";
import * as v from "valibot";

export const fields = [
  "issuerName",
  "issuerRuc",
  "documentType",
  "documentNumber",
  "issueDate",
  "buyerDoc",
  "currency",
  "totalCents",
  "igvCents",
] as const;
export type Field = (typeof fields)[number];
/** What the receipt says. Amounts are in cents. */
export type Receipt = {
  issuerName: string | null;
  issuerRuc: string | null;
  documentType: "boleta" | "factura" | "unknown";
  documentNumber: string | null;
  issueDate: string | null; // YYYY-MM-DD
  buyerDoc: string | null; // The buyer's DNI or RUC
  currency: "PEN" | "USD";
  totalCents: number | null;
  igvCents: number | null;
};
/**
 * Why it could not be read: unreadable photo, service failure, another kind of document or monthly limit.
 * It only comes in the read response and is not stored.
 */
export type Failure = "unreadable" | "unavailable" | "not_receipt" | "limit";
export type DocumentRow = Receipt & {
  id: string;
  /** "failed" if the read did not finish. */
  status: "failed" | "ready";
  /** Complete and with no duplicate to resolve: it adds to the month and is sent. */
  ready: boolean;
  missing: Field[];
  duplicateOfId: string | null;
  mimeType: string;
  extractionSource: "qr" | "ai" | "manual" | null;
  createdAt: string;
};

/** Check digit, modulo 11. */
function checkDigit(value: string) {
  const sum = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((n, w, i) => n + w * Number(value[i]), 0);
  return (11 - (sum % 11)) % 10 === Number(value[10]);
}
const Ruc = v.pipe(v.string(), v.regex(/^(10|15|16|17|20)\d{9}$/), v.check(checkDigit));
const Dni = v.pipe(v.string(), v.regex(/^\d{8}$/));
const IsoDate = v.pipe(
  v.string(),
  v.isoDate(),
  v.check((value) => isValid(parseISO(value))),
);
export const ruc = (value: string) => v.is(Ruc, value);
export const dni = (value: string) => v.is(Dni, value);
export const date = (value: string) => v.is(IsoDate, value);
export const Email = v.pipe(v.string(), v.trim(), v.email(), v.maxLength(254));
export const email = (value: string) => v.is(Email, value);

const Cents = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const common = {
  issuerName: v.nullable(v.string()),
  issuerRuc: Ruc,
  documentType: v.picklist(["boleta", "factura"]),
  documentNumber: v.pipe(v.string(), v.regex(/^[A-Z0-9]{1,4}-\d{1,8}$/)),
  issueDate: IsoDate,
  currency: v.picklist(["PEN", "USD"]),
  totalCents: v.pipe(Cents, v.minValue(1)),
};
const igvFits = (r: { totalCents: number; igvCents: number | null }) =>
  (r.igvCents ?? 0) <= r.totalCents;
/** On a boleta, the buyer's document and the IGV are optional. */
const Boleta = v.pipe(
  v.object({
    ...common,
    buyerDoc: v.nullable(v.union([Ruc, Dni])),
    igvCents: v.nullable(Cents),
  }),
  v.forward(v.partialCheck([["totalCents"], ["igvCents"]], igvFits), ["igvCents"]),
);
const Factura = v.pipe(
  v.object({ ...common, buyerDoc: Ruc, igvCents: Cents }),
  v.forward(v.partialCheck([["totalCents"], ["igvCents"]], igvFits), ["igvCents"]),
);
/**
 * "1,234.50", "1.234,50" and "S/ 25,90" → 123450, 123450 and 2590 cents.
 * Anything ambiguous or invalid becomes null so that the user checks it.
 */
export function parseCents(raw: string | null) {
  const text = (raw ?? "").replace(/\s/g, "").replace(/^(S\/\.?|US\$|\$|PEN|USD)/i, "");
  let value = text.replace(",", ".");
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(text)) value = text.replaceAll(",", "");
  else if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(text))
    value = text.replaceAll(".", "").replace(",", ".");
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}
/** Fields whose value is not valid. An empty optional field is valid. */
export function invalid(r: Receipt): Field[] {
  const { issues } = v.safeParse(r.documentType === "factura" ? Factura : Boleta, r);
  const wrong = issues?.map((issue) => v.getDotPath(issue));
  return fields.filter((k) => wrong?.includes(k));
}
/** Required fields that are missing or invalid. A factura also requires the buyer's RUC and the IGV. */
export function missing(r: Receipt): Field[] {
  const optional: Field[] = r.documentType === "factura" ? [] : ["buyerDoc", "igvCents"];
  return invalid(r).filter((k) => !optional.includes(k));
}
export function parseQr(raw: string): Receipt | null {
  const [issuerRuc, code, series, num, igv, total, issueDate, , client] = raw
    .split("|")
    .map((p) => p.trim());
  const totalCents = parseCents(total ?? "");
  const igvCents = parseCents(igv ?? "");
  if (
    !issuerRuc ||
    !ruc(issuerRuc) ||
    !issueDate ||
    !date(issueDate) ||
    !["01", "03"].includes(code ?? "") ||
    !series ||
    !num ||
    totalCents === null ||
    igvCents === null
  )
    return null;
  return {
    issuerRuc,
    documentType: code === "01" ? "factura" : "boleta",
    documentNumber: (series + "-" + num).toUpperCase(),
    issueDate,
    igvCents,
    totalCents,
    buyerDoc: client && (dni(client) || ruc(client)) ? client : null,
    issuerName: null,
    // SUNAT's QR has no currency: soles are assumed.
    currency: "PEN",
  };
}
/** For date-fns: computes in Lima time regardless of the device's time zone. */
export const lima = tz("America/Lima");
export const monthInLima = (now = new Date()) => format(now, "yyyy-MM", { in: lima });
