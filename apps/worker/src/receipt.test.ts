import { describe, it, expect } from "vitest";
import {
  date,
  invalid,
  missing,
  monthInLima,
  parseCents,
  parseQr,
  ruc,
  type Receipt,
} from "@repo/receipt";
import { strFromU8, unzipSync } from "fflate";
import { fromText, withoutBadIgv, type Row } from "./receipt";
import { xlsx } from "./export";

const invoice: Receipt = {
  issuerName: 'Café "Lima", SAC',
  issuerRuc: "20100070970",
  documentType: "factura",
  documentNumber: "F001-000017",
  issueDate: "2024-02-29",
  buyerDoc: "10412345679",
  currency: "PEN",
  totalCents: 11800,
  igvCents: 1800,
};
const receipt: Receipt = { ...invoice, documentType: "boleta", buyerDoc: null, igvCents: null };

describe("QR de comprobantes", () => {
  it("respeta posiciones, ceros y RUC del adquirente", () => {
    expect(
      parseQr("20100070970|01|F001|000017|18.00|118.00|2024-02-29|6|10412345679|hash|"),
    ).toEqual({ ...invoice, issuerName: null });
  });
  it("conserva el DNI de una boleta sin IGV", () => {
    expect(parseQr("20100070970|03|B012|25|0.00|12.00|2026-12-02|1|12345678")).toMatchObject({
      documentType: "boleta",
      buyerDoc: "12345678",
      igvCents: 0,
    });
  });
  it.each([
    "https://example.org",
    "20100070970|01|F001|1||50.00|2026-01-01",
    "20100070970|07|F001|1|9|50|2026-01-01",
  ])("deriva a la IA si no puede interpretar %s", (raw) => expect(parseQr(raw)).toBeNull());
});
it("normaliza los textos de la IA sin convertir faltantes en cero", () => {
  expect(
    fromText({
      issuerName: invoice.issuerName,
      issuerTaxId: invoice.issuerRuc,
      documentType: "factura",
      documentNumber: " f001 - 12 ",
      issueDate: "2026-02-29",
      clientTaxId: invoice.buyerDoc,
      currencyCode: "PEN",
      totalAmount: "118,00",
      igvAmount: 0,
    }),
  ).toEqual({ ...invoice, igvCents: 0, documentNumber: "F001-12", issueDate: null });
  expect(fromText({ totalAmount: "??" })).toMatchObject({
    totalCents: null,
    documentType: "unknown",
    igvCents: null,
  });
});
it.each([
  ["1,234.50", 123450],
  ["1.234,50", 123450],
  ["12,345,678.9", 1234567890],
  ["1,234", 123400],
  ["S/ 25,90", 2590],
  ["0.07", 7],
  ["US$ 10", 1000],
  ["1.234", null],
  ["1,23,456.00", null],
  ["-5.00", null],
  ["1e4", null],
  ["23.234", null],
  ["1234567890123.00", null],
  ["", null],
  [null, null],
])("interpreta el monto %s como %s", (raw, value) => expect(parseCents(raw)).toBe(value));
it.each([
  ["BOLETA DE VENTA ELECTRÓNICA", "boleta"],
  ["Factura electrónica", "factura"],
  ["Nota de crédito de la factura F001-1", "unknown"],
])("clasifica %s como %s", (documentType, expected) =>
  expect(fromText({ documentType }).documentType).toBe(expected),
);
it("en una boleta solo exige tipo, RUC, número, fecha y total", () => {
  expect(missing({ ...receipt, issuerName: null })).toEqual([]);
  expect(
    missing({
      ...receipt,
      documentType: "unknown",
      issuerRuc: null,
      documentNumber: null,
      issueDate: null,
      totalCents: 0,
    }),
  ).toEqual(["issuerRuc", "documentType", "documentNumber", "issueDate", "totalCents"]);
});
it("en una factura exige además el RUC del cliente y el IGV", () => {
  expect(missing(invoice)).toEqual([]);
  expect(missing({ ...invoice, buyerDoc: null, igvCents: null })).toEqual(["buyerDoc", "igvCents"]);
  expect(missing({ ...invoice, buyerDoc: "12345678" })).toEqual(["buyerDoc"]);
});
it("admite DNI o RUC en una boleta y rechaza otra cosa sin exigirlo", () => {
  expect(invalid({ ...receipt, buyerDoc: "12345678" })).toEqual([]);
  expect(invalid({ ...receipt, buyerDoc: "10412345679" })).toEqual([]);
  expect(invalid({ ...receipt, buyerDoc: "123" })).toEqual(["buyerDoc"]);
  expect(missing({ ...receipt, buyerDoc: "123" })).toEqual([]);
});
it("rechaza un dígito verificador incorrecto o longitud inválida", () => {
  expect(ruc("20100070971")).toBe(false);
  expect(ruc("2010007097")).toBe(false);
});
it.each(["2026-02-29", "2025-13-01", "2026-04-31", "01-01-2026"])("rechaza %s", (value) =>
  expect(date(value)).toBe(false),
);
it("si el IGV supera el total, lo vacía en la boleta y lo pide en la factura", () => {
  expect(withoutBadIgv({ ...receipt, igvCents: 11801 })).toEqual(receipt);
  const wrong = { ...invoice, igvCents: 11801 };
  expect(withoutBadIgv(wrong)).toEqual(wrong);
  expect(missing(wrong)).toEqual(["igvCents"]);
});
it("usa el último día de Lima aunque haya cambiado el año UTC", () =>
  expect(monthInLima(new Date("2026-01-01T04:59:59Z"))).toBe("2025-12"));
describe("Excel", () => {
  async function parts(r: Receipt) {
    const files = unzipSync(new Uint8Array(await xlsx([r as Row])));
    const read = (name: string) => strFromU8(files[name]!);
    return { sheet: read("xl/worksheets/sheet1.xml"), strings: read("xl/sharedStrings.xml") };
  }
  it("escribe fecha y montos como números y el resto como texto", async () => {
    const { sheet, strings } = await parts(invoice);
    // 45351 es el 29/02/2024 en Excel.
    for (const value of [45351, 118, 18])
      expect(sheet).toMatch(new RegExp(`<c r="..?" s="\\d"><v>${value}</v>`));
    expect(strings).toContain("Lima");
    expect(strings).toContain(">20100070970<");
  });
  it("no convierte un nombre en fórmula ni deja caracteres que impidan abrirlo", async () => {
    const { sheet, strings } = await parts({ ...invoice, issuerName: "=A1&<b>\u0001" });
    expect(strings).toContain("<t>=A1&amp;&lt;b&gt;</t>");
    expect(sheet).not.toContain("<f>");
  });
});
