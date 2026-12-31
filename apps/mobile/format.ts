import { lima, monthInLima, type DocumentRow } from "@repo/receipt";
import { addMonths, format, parseISO } from "date-fns";
import { es } from "date-fns/locale/es";

type Currency = DocumentRow["currency"];
/** 123450 → ["S/ ", "1,234", ".50"] */
export function split(cents: number, currency: Currency = "PEN") {
  const [whole, rest] = (cents / 100).toFixed(2).split(".") as [string, string];
  return [
    currency === "USD" ? "US$\u00a0" : "S/\u00a0",
    whole.replace(/\B(?=(\d{3})+$)/g, ","),
    "." + rest,
  ] as const;
}
export const money = (cents: number, currency?: Currency) => split(cents, currency).join("");
export const count = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const spanish = { locale: es, in: lima };
/** "2025-01" → "enero", sin decir el año. */
export const monthOnly = (iso: string) => format(parseISO(iso), "MMMM", { locale: es });
/** El mes de "2026-12" o "2026-12-20" → "diciembre". Si no es de este año: "enero de 2025". */
export function monthName(iso = monthInLima(), join = " de ") {
  const [year] = iso.split("-");
  return monthOnly(iso) + (monthInLima().startsWith(year!) ? "" : join + year);
}
/** Para títulos: "Diciembre" o "Enero 2025". */
export const monthTitle = (iso?: string) => capital(monthName(iso, " "));
export const nextMonthName = () => format(addMonths(new Date(), 1, { in: lima }), "MMMM", spanish);
/** "miércoles 30 de diciembre", en hora de Lima. */
export const today = () => format(new Date(), "EEEE d 'de' MMMM", spanish);
/** "2026-12-20" → "20 dic" */
export const shortDate = (iso: string) => format(parseISO(iso), "d MMM", { locale: es });
/** "2026-12-20" → "20/12/2026" */
export const slashed = (iso: string) => format(parseISO(iso), "dd/MM/yyyy");

const types = { boleta: "Boleta", factura: "Factura", unknown: "Comprobante" };
export const typeName = (row: Pick<DocumentRow, "documentType">) => types[row.documentType];
export const title = (row: DocumentRow) =>
  row.issuerName ?? [typeName(row), row.documentNumber].filter(Boolean).join(" ");
/** Lo que el usuario debe buscar en su comprobante. */
const lacks = {
  issuerName: "el comercio",
  issuerRuc: "el RUC",
  documentType: "el tipo",
  documentNumber: "el número",
  issueDate: "la fecha",
  buyerDoc: "el RUC del cliente",
  currency: "la moneda",
  totalCents: "el total",
  igvCents: "el IGV",
};
export const whatIsMissing = ({ missing }: DocumentRow) =>
  missing.length > 1 ? `faltan ${missing.length} datos` : "falta " + lacks[missing[0]!];
