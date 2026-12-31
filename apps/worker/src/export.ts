import { makeZip } from "client-zip";
import writeExcelFile from "write-excel-file/universal-single-thread";
import { receiptOf, type Row } from "./receipt";

const text = (value: string | null) => ({ type: String, value: value ?? undefined });
const amount = (cents: number | null) => ({
  type: Number,
  value: cents === null ? undefined : cents / 100,
  format: "#,##0.00",
});
const headers = [
  "Fecha",
  "Tipo",
  "Serie-correlativo",
  "RUC emisor",
  "Emisor",
  "DNI o RUC cliente",
  "Moneda",
  "Total",
  "IGV",
];
/** A workbook with one sheet: dates and amounts are numbers, so they can be added up. */
export function xlsx(rows: Row[]) {
  const lines = rows
    .map(receiptOf)
    .map((r) => [
      { type: Date, value: r.issueDate ? new Date(r.issueDate) : undefined, format: "dd/mm/yyyy" },
      text(r.documentType),
      text(r.documentNumber),
      text(r.issuerRuc),
      text(r.issuerName),
      text(r.buyerDoc),
      text(r.currency),
      amount(r.totalCents),
      amount(r.igvCents),
    ]);
  return writeExcelFile([headers.map(text), ...lines], {
    sheet: "Comprobantes",
    columns: headers.map(() => ({ width: 18 })),
  }).toArrayBuffer();
}
export function archive(files: R2Bucket, rows: Row[], month: string) {
  async function* entries() {
    yield { name: month + ".xlsx", input: await xlsx(rows) };
    const missing: string[] = [];
    for (const r of rows) {
      const name = `${r.issueDate}_${r.issuerRuc}_${r.documentNumber}_${r.id}.${r.objectKey.split(".").pop()}`;
      const file = await files.get(r.objectKey);
      if (file) yield { name, input: file.body };
      else missing.push(name);
    }
    // The response has already started: throwing here would deliver a corrupt ZIP with status 200.
    if (missing.length) {
      console.error("Missing originals", { missing });
      yield { name: "ORIGINALES-AUSENTES.txt", input: missing.join("\r\n") };
    }
  }
  return new Response(makeZip(entries()), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="Konti-' + month + '.zip"',
      "Cache-Control": "private, no-store",
    },
  });
}
