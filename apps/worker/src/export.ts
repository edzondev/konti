import { makeZip } from "client-zip";
import { strToU8, zipSync } from "fflate";
import { receiptOf, type Row } from "./receipt";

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
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRels = "http://schemas.openxmlformats.org/package/2006/relationships";
const contentTypes = "http://schemas.openxmlformats.org/package/2006/content-types";
const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml";

const escape = (value: string) =>
  value
    // Caracteres que XML no admite y que impedirían abrir el archivo.
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;");
// Como texto en línea, un nombre que empieza con "=" no se ejecuta como fórmula.
const text = (value: string | null) =>
  value ? `<c t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>` : "<c/>";
const number = (value: number | null, style: number) =>
  value === null ? "<c/>" : `<c s="${style}"><v>${value}</v></c>`;
/** Excel cuenta los días desde el 30/12/1899. */
const day = (value: string | null) =>
  number(value ? Date.parse(value) / 86_400_000 + 25_569 : null, 1);
const cents = (value: number | null) => number(value === null ? null : value / 100, 2);

/** Un libro con una hoja: fechas y montos como números, para que se puedan sumar. */
export function xlsx(rows: Row[]) {
  const lines = rows
    .map(receiptOf)
    .map((r) =>
      [
        day(r.issueDate),
        text(r.documentType),
        text(r.documentNumber),
        text(r.issuerRuc),
        text(r.issuerName),
        text(r.buyerDoc),
        text(r.currency),
        cents(r.totalCents),
        cents(r.igvCents),
      ].join(""),
    );
  const sheet = [headers.map(text).join(""), ...lines].map((line) => `<row>${line}</row>`).join("");
  const files = {
    "[Content_Types].xml": `<Types xmlns="${contentTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${mime}.styles+xml"/></Types>`,
    "_rels/.rels": `<Relationships xmlns="${packageRels}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<workbook xmlns="${main}" xmlns:r="${office}"><sheets><sheet name="Comprobantes" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships xmlns="${packageRels}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${office}/styles" Target="styles.xml"/></Relationships>`,
    // Estilo 1: dd/mm/aaaa. Estilo 2: #,##0.00.
    "xl/styles.xml": `<styleSheet xmlns="${main}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="1"><font/></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `<worksheet xmlns="${main}"><cols><col min="1" max="9" width="18" customWidth="1"/></cols><sheetData>${sheet}</sheetData></worksheet>`,
  };
  return zipSync(
    Object.fromEntries(Object.entries(files).map(([name, body]) => [name, strToU8(xml + body)])),
  );
}
export function archive(files: R2Bucket, rows: Row[], month: string) {
  async function* entries() {
    yield { name: month + ".xlsx", input: xlsx(rows) };
    const missing: string[] = [];
    for (const r of rows) {
      const name = `${r.issueDate}_${r.issuerRuc}_${r.documentNumber}_${r.id}.${r.objectKey.split(".").pop()}`;
      const file = await files.get(r.objectKey);
      if (file) yield { name, input: file.body };
      else missing.push(name);
    }
    // La respuesta ya empezó: lanzar un error aquí entregaría un ZIP corrupto con estado 200.
    if (missing.length) {
      console.error("Originales ausentes", { missing });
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
