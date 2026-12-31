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
/** Lo que dice el comprobante. Los montos van en céntimos. */
export type Receipt = {
  issuerName: string | null;
  issuerRuc: string | null;
  documentType: "boleta" | "factura" | "unknown";
  documentNumber: string | null;
  issueDate: string | null; // AAAA-MM-DD
  buyerDoc: string | null; // DNI o RUC del cliente
  currency: "PEN" | "USD";
  totalCents: number | null;
  igvCents: number | null;
};
/**
 * Por qué no se pudo leer: foto ilegible, falla del servicio, otro tipo de documento o tope del mes.
 * Solo llega en la respuesta de la lectura, no se guarda.
 */
export type Failure = "unreadable" | "unavailable" | "not_receipt" | "limit";
export type DocumentRow = Receipt & {
  id: string;
  /** "failed" si la lectura no terminó. */
  status: "failed" | "ready";
  /** Completo y sin duplicado por resolver: suma en el mes y se envía. */
  ready: boolean;
  missing: Field[];
  duplicateOfId: string | null;
  mimeType: string;
  extractionSource: "qr" | "ai" | "manual" | null;
  createdAt: string;
};

export function ruc(value: string) {
  if (!/^(10|15|16|17|20)\d{9}$/.test(value)) return false;
  const sum = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((n, w, i) => n + w * Number(value[i]), 0);
  return (11 - (sum % 11)) % 10 === Number(value[10]);
}
export const dni = (value: string) => /^\d{8}$/.test(value);
export function date(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !isNaN(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  );
}
/**
 * "1,234.50", "1.234,50" y "S/ 25,90" → 123450, 123450 y 2590 céntimos.
 * Lo ambiguo o inválido queda en null para que el usuario lo revise.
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
/** Campos cuyo valor no es válido. Un campo opcional vacío sí lo es. */
export function invalid(r: Receipt): Field[] {
  const invoice = r.documentType === "factura";
  const valid: Record<Field, boolean> = {
    issuerName: true,
    issuerRuc: ruc(r.issuerRuc ?? ""),
    documentType: r.documentType !== "unknown",
    documentNumber: /^[A-Z0-9]{1,4}-\d{1,8}$/.test(r.documentNumber ?? ""),
    issueDate: date(r.issueDate ?? ""),
    buyerDoc: r.buyerDoc ? ruc(r.buyerDoc) || (!invoice && dni(r.buyerDoc)) : !invoice,
    currency: true,
    totalCents: (r.totalCents ?? 0) > 0,
    igvCents: r.igvCents === null ? !invoice : r.totalCents === null || r.igvCents <= r.totalCents,
  };
  return fields.filter((k) => !valid[k]);
}
/** Datos obligatorios que faltan o no son válidos. La factura exige además RUC del cliente e IGV. */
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
    // El QR de SUNAT no trae la moneda: se asume soles.
    currency: "PEN",
  };
}
export function monthInLima(now = new Date()) {
  return new Date(now.getTime() - 5 * 3600000).toISOString().slice(0, 7);
}
